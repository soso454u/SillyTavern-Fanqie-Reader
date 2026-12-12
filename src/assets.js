/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

const DB = 'fanqie-reader-assets';
// 复用同一连接；版本升级、浏览器关闭连接或打开失败后丢弃缓存，下次操作重新打开。
let dbPromise = null, activeOps = 0, closeWhenIdle = false;
function forgetDatabase(promise = dbPromise) {
  if (!promise) return;
  if (dbPromise === promise) dbPromise = null;
  promise.then(db => { try { db.close(); } catch {} }, () => {});
}
function database() {
  if (dbPromise) return dbPromise;
  const promise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 5);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
      if (!db.objectStoreNames.contains('fonts')) db.createObjectStore('fonts', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('fontMetadata')) {
        const metadata = db.createObjectStore('fontMetadata', { keyPath: 'id' });
        const cursor = request.transaction.objectStore('fonts').openCursor();
        cursor.onsuccess = () => { const row = cursor.result; if (!row) return; const font = row.value; metadata.put({ id: font.id, name: font.name, source: font.source ?? 'upload', url: font.url, family: font.family, bytes: font.blob?.size ?? 0 }); row.continue(); };
      }
      if (!db.objectStoreNames.contains('metadata')) {
        const metadata = db.createObjectStore('metadata', { keyPath: 'id' });
        const legacy = request.transaction.objectStore('images').get('custom');
        legacy.onsuccess = () => {
          const data = legacy.result;
          if (data?.blob) metadata.put({ id: 'custom', name: '原有背景', bytes: data.blob.size + (data.thumb?.size ?? 0), createdAt: 0 });
        };
      }
      if (!db.objectStoreNames.contains('chatData')) db.createObjectStore('chatData', { keyPath: 'key' });
    };
    request.onerror = () => reject(request.error ?? new Error('无法打开本机资源数据库'));
    request.onsuccess = () => {
      const db = request.result;
      // 其他页面升级数据库时立即让出连接，避免阻塞对方。
      db.onversionchange = () => { if (dbPromise === promise) dbPromise = null; db.close(); };
      db.onclose = () => { if (dbPromise === promise) dbPromise = null; };
      resolve(db);
    };
  });
  dbPromise = promise;
  promise.catch(() => { if (dbPromise === promise) dbPromise = null; });
  return promise;
}
// 事务在 oncomplete 后才返回；连接已失效（InvalidStateError）时重新打开并重试一次。
async function withTransaction(stores, mode, body) {
  activeOps++;
  try {
    for (let attempt = 0; ; attempt++) {
      const promise = database(), db = await promise;
      let tx;
      try { tx = db.transaction(stores, mode); }
      catch (error) {
        if (attempt === 0 && error?.name === 'InvalidStateError') { forgetDatabase(promise); continue; }
        throw error;
      }
      return await body(tx);
    }
  } finally {
    if (--activeOps === 0 && closeWhenIdle) { closeWhenIdle = false; forgetDatabase(); }
  }
}
// 停用插件时释放连接；仍有读写时等其完成后再关闭，之后的读写会自动重新连接。
export function closeAssetDatabase() {
  if (activeOps > 0) { closeWhenIdle = true; return; }
  closeWhenIdle = false; forgetDatabase();
}
export async function imageStore(action, value, id) {
  const key = id ?? (action === 'put' ? `img-${Date.now().toString(36)}-${Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('-')}` : 'custom');
  const writing = action === 'put' || action === 'delete';
  return withTransaction(['images', 'metadata'], writing ? 'readwrite' : 'readonly', tx => new Promise((resolve, reject) => {
    const images = tx.objectStore('images'), metadata = tx.objectStore('metadata');
    let result, failure;
    if (action === 'put') {
      const check = metadata.getAll();
      check.onsuccess = () => {
        const bytes = value.blob.size + (value.thumb?.size ?? 0);
        const entries = check.result;
        if (entries.length >= 128 || entries.reduce((sum, entry) => sum + entry.bytes, 0) + bytes > 50 * 1024 * 1024) {
          failure = new Error('背景图库已达 128 张或 50 MB，请手动删除不需要的图片；不会覆盖旧图。');
          tx.abort(); return;
        }
        // 每次 add 新 ID；即使调用方误用旧 ID，也拒绝覆盖旧图片。
        images.add(value, key);
        metadata.add({ id: key, name: String(value.name ?? '自定义背景').slice(0, 60), bytes, width: value.width, height: value.height, createdAt: Date.now() });
        result = key;
      };
    } else if (action === 'delete') {
      images.delete(key); metadata.delete(key);
    } else if (action === 'thumbs') {
      // 一次事务读取全部缩略图；Blob 只是句柄，不会整体载入原图。
      result = new Map();
      const cursor = images.openCursor();
      cursor.onsuccess = () => { const row = cursor.result; if (!row) return; if (row.value?.thumb) result.set(row.key, row.value.thumb); row.continue(); };
    } else {
      const request = action === 'list' ? metadata.getAll() : images.get(key);
      request.onsuccess = () => { result = request.result; };
    }
    tx.oncomplete = () => resolve(action === 'list' ? result.sort((a, b) => b.createdAt - a.createdAt) : result);
    tx.onerror = () => reject(failure ?? tx.error);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('图片保存已取消'));
  }));
}const IMAGE_TARGET = 1280 * 1024;
const IMAGE_MAX = 2 * 1024 * 1024;

// 先读图片头，避免在超大像素图片解码后才发现超过限制。
async function headerDimensions(file) {
  const bytes = new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47) return [view.getUint32(16), view.getUint32(20)];
  if (bytes.length >= 30 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') {
    const kind = String.fromCharCode(...bytes.slice(12, 16));
    const le24 = p => bytes[p] | bytes[p + 1] << 8 | bytes[p + 2] << 16;
    if (kind === 'VP8X') return [1 + le24(24), 1 + le24(27)];
    if (kind === 'VP8 ') return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
    if (kind === 'VP8L' && bytes[20] === 0x2f) return [1 + (bytes[21] | (bytes[22] & 0x3f) << 8), 1 + (bytes[22] >> 6 | bytes[23] << 2 | (bytes[24] & 0xf) << 10)];
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let p = 2;
    while (p + 8 < bytes.length) {
      if (bytes[p++] !== 0xff) break;
      while (bytes[p] === 0xff) p++;
      const marker = bytes[p++];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd7) continue;
      if (p + 7 >= bytes.length) break;
      const length = view.getUint16(p);
      if (length < 2) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) return [view.getUint16(p + 5), view.getUint16(p + 3)];
      p += length;
    }
  }
  return null;
}
export async function prepareImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('请上传 JPG、PNG 或 WebP 图片。');
  if (file.size > 20 * 1024 * 1024) throw new Error('原图不能超过 20 MB。');
  const header = await headerDimensions(file);
  if (header && header[0] * header[1] > 32_000_000) throw new Error('图片像素不能超过 3200 万，请先缩小。');
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 32_000_000) throw new Error('图片像素不能超过 3200 万，请先缩小。');
    async function scale(max, quality) {
      const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      const dimensions = { width: canvas.width, height: canvas.height };
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      try {
        const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('图片处理失败')), 'image/webp', quality));
        return { blob, ...dimensions };
      } finally { canvas.width = canvas.height = 0; }
    }
    const thumb = (await scale(180, .84)).blob;
    // 足够小的静态图片保留原文件，避免再次有损编码；动画 WebP 则转为静态背景。
    const bytes = new Uint8Array(await file.slice(0, 24).arrayBuffer());
    const animated = file.type === 'image/webp' && bytes.length >= 21 && String.fromCharCode(...bytes.slice(12, 16)) === 'VP8X' && Boolean(bytes[20] & 2);
    if (!animated && file.size <= IMAGE_TARGET && Math.max(bitmap.width, bitmap.height) <= 2560) {
      return { blob: file, thumb, width: bitmap.width, height: bitmap.height, originalBytes: file.size, optimized: false };
    }
    let best;
    const sizes = [...new Set([2560, 2048, 1600, 1280].map(size => Math.min(size, Math.max(bitmap.width, bitmap.height))))];
    for (const size of sizes) {
      // 优先 0.92 清晰度；先用温和的质量调整，再逐步缩小分辨率。
      for (const quality of [.92, .88, .84]) {
        const candidate = await scale(size, quality);
        if (!best || candidate.blob.size < best.blob.size) best = candidate;
        if (candidate.blob.size <= IMAGE_TARGET) return { ...candidate, thumb, originalBytes: file.size, optimized: true };
      }
    }
    if (best.blob.size > IMAGE_MAX) throw new Error('此浏览器未能将图片压缩到合适体积，请更换图片或浏览器。');
    return { ...best, thumb, originalBytes: file.size, optimized: true };
  } finally { bitmap.close(); }
}
export function assetURL(name, thumb = false) {
  const extension = !thumb && ['piano-shadow', 'rain-moon', 'velvet-rose'].includes(name) ? 'webp' : 'jpg';
  return new URL(`assets/${name}${thumb ? '-thumb' : ''}.${extension}`, import.meta.url).href;
}
export function stickerURL(name) { return new URL(`assets/${name}.png`, import.meta.url).href; }

// 字体独立存放，不把二进制塞进酒馆设置；只在用户选择时解码。
export async function fontStore(action, value, id) {
  const writing = ['put', 'delete'].includes(action);
  return withTransaction(['fonts', 'fontMetadata'], writing ? 'readwrite' : 'readonly', tx => new Promise((resolve, reject) => {
    const store = tx.objectStore('fonts'), metadata = tx.objectStore('fontMetadata'); let result;
    let request;
    if (action === 'list') request = metadata.getAll();
    else if (action === 'get') request = store.get(id);
    else if (action === 'delete') { request = store.delete(id); metadata.delete(id); }
    else {
      request = store.put(value);
      metadata.put({ id: value.id, name: value.name, source: value.source ?? 'upload', url: value.url, family: value.family, bytes: value.blob?.size ?? 0 });
    }
    request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error('字体保存失败'));
  }));
}

// 不限聊天数量的阅读记录、自定义章节名与划线批注持久化存储。
export async function chatDataStore(action, key, value) {
  const writing = ['put', 'delete', 'bulkPut'].includes(action);
  return withTransaction(['chatData'], writing ? 'readwrite' : 'readonly', tx => new Promise((resolve, reject) => {
    const store = tx.objectStore('chatData');
    let result;
    if (action === 'list') {
      const req = store.getAll();
      req.onsuccess = () => { result = req.result ?? []; };
    } else if (action === 'get') {
      const req = store.get(key);
      req.onsuccess = () => { result = req.result ?? null; };
    } else if (action === 'getMany' && Array.isArray(key)) {
      const rows = []; let remaining = key.length;
      if (!remaining) result = rows;
      for (const chatKey of key) {
        const req = store.get(chatKey);
        req.onsuccess = () => { if (req.result) rows.push(req.result); if (--remaining === 0) result = rows; };
      }
    } else if (action === 'delete') {
      store.delete(key);
    } else if (action === 'bulkPut' && Array.isArray(value)) {
      for (const item of value) if (typeof item?.key === 'string' && item.key.length > 0 && item.key.length <= 512) store.put({ ...item, updatedAt: item.updatedAt ?? Date.now() });
    } else if (action === 'put' && key) {
      store.put({ key, record: value?.record ?? null, annotations: value?.annotations ?? [], updatedAt: value?.updatedAt ?? Date.now() });
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('阅读数据保存失败'));
  }));
}
