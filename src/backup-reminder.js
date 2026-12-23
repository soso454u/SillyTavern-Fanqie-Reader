/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 备份时间只对当前浏览器有意义，因此存 localStorage，不进酒馆设置，也不随备份导出。
const BACKUP_STATE_KEY = 'fq_backup_state_v1';
const BACKUP_DAY = 86400000;
const BACKUP_SNOOZE = 3 * BACKUP_DAY;

export function readBackupState() {
  try {
    const saved = JSON.parse(localStorage.getItem(BACKUP_STATE_KEY));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch { return {}; }
}
export function saveBackupState(patch) {
  try { localStorage.setItem(BACKUP_STATE_KEY, JSON.stringify({ ...readBackupState(), ...patch })); } catch { /* 存不下时下次照常提醒。 */ }
}

// 只统计丢了就找不回来的内容。阅读进度每次翻页都会变，不算新增数据。
export function personalData({ chats = {}, notebook = [], comments = {}, editorial = {} } = {}) {
  let count = notebook.length + Object.keys(comments).length;
  const parts = [notebook.map(entry => [entry.id, entry.updatedAt ?? 0, entry.note ?? '']), comments];
  for (const key of Object.keys(chats).sort()) {
    const { record, annotations = [] } = chats[key], bookmarks = record?.bookmarks ?? [], titles = record?.titles ?? {};
    const own = annotations.length + bookmarks.length + Object.keys(titles).length;
    if (!own) continue;
    count += own;
    parts.push([key, annotations, bookmarks, titles]);
  }
  for (const name of ['shelfTags', 'lore', 'replacer', 'epigraphs']) {
    const store = editorial[name];
    if (!Object.values(store ?? {}).some(value => value && Object.keys(value).length)) continue;
    count++;
    parts.push([name, store]);
  }
  let hash = 2166136261;
  for (const char of JSON.stringify(parts)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return { count, sign: `${count}:${hash.toString(36)}` };
}

const backupDays = (at, now) => Math.floor((now - at) / BACKUP_DAY);
// 先看日期，未到期就不必读取全部聊天数据。
export function backupDue(saved, interval, now = Date.now()) {
  if (!Number(interval)) return false;
  if (saved.remindedAt && now - saved.remindedAt < BACKUP_SNOOZE) return false;
  return !saved.at || backupDays(saved.at, now) >= Number(interval);
}
export function backupNotice(saved, data, now = Date.now()) {
  if (!data.count || (saved.at && saved.sign === data.sign)) return '';
  return saved.at ? `已有 ${backupDays(saved.at, now)} 天没备份阅读数据` : '摘录和手账还没备份过';
}
export function backupAgeText(saved, now = Date.now()) {
  if (!saved.at) return '没有备份记录';
  const days = backupDays(saved.at, now);
  return `${days < 1 ? '24 小时内' : `${days} 天前`} · ${new Date(saved.at).toLocaleDateString()}`;
}

export async function storagePersistence() {
  if (typeof navigator.storage?.persisted !== 'function') return 'unsupported';
  try { return await navigator.storage.persisted() ? 'granted' : 'prompt'; } catch { return 'unsupported'; }
}
// Firefox 会弹出权限询问，只在用户主动点按钮时申请；其他浏览器静默决定。
export async function requestStoragePersistence(manual = false) {
  const state = await storagePersistence();
  if (state !== 'prompt' || typeof navigator.storage.persist !== 'function') return state;
  if (!manual && /Firefox/i.test(navigator.userAgent)) return state;
  try { return await navigator.storage.persist() ? 'granted' : 'prompt'; } catch { return state; }
}
