/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { perfStart, perfEnd } from './perf.js';
import { topIconMap } from './top-icons.js';
import { element } from './ui.js';
import { mountDailyExcerpt } from './daily-excerpt.js';
import { EDITORIAL_KEYS, readEditorialStore, saveEditorialStore, openEditorialDialog, editorialField, editorialButton } from './editorial-common.js';

// 存档列表返回文件名，原生打开接口使用 file_id。只去掉文件本身的一层扩展名。
export function shelfFileId(row) {
  return String(row?.file_id || String(row?.file_name ?? '').replace(/\.jsonl$/i, ''));
}
export function shelfHasGroup(id) { return id != null && id !== '' && id !== false; }
export function shelfContextFile(c) {
  const id = String(c.getCurrentChatId?.() ?? c.chatId ?? '');
  if (!/\.jsonl$/i.test(id)) return id;
  // 原生 ID 本身也可能以 .jsonl 结尾（对应 .jsonl.jsonl 文件）。
  const exact = shelfHasGroup(c.groupId)
    ? c.groups?.find(g => String(g.id) === String(c.groupId))?.chats?.includes(id)
    : c.characters?.[c.characterId]?.chat === id;
  return exact ? id : shelfFileId({ file_name: id });
}
export async function readShelfHistory(host, id) {
  const start = perfStart();
  try { return await (host.core?.getPastCharacterChats ?? host.context().getPastCharacterChats)(id); }
  finally { perfEnd('shelf.history', start); }
}
export async function readShelfRecent(host, signal) {
  const start = perfStart();
  try {
    const context = host.context();
    const headers = context.getRequestHeaders ?? host.core?.getRequestHeaders;
    if (!headers) throw new Error('当前酒馆缺少最近聊天读取接口。');
    const response = await fetch('/api/chats/recent', {
      method: 'POST', headers: headers(), signal, cache: 'no-cache',
      body: JSON.stringify({ max: 15, pinned: [] }),
    });
    if (!response.ok) throw new Error('读取酒馆最近聊天失败，请稍后重试。');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('酒馆返回的最近聊天格式无效。');
    return rows;
  } finally { perfEnd('shelf.recent', start); }
}

// 适配 v2.3 补丁；角色用头像文件名标识，避免排序后 characterId 指向其他人。
function allShelfBooks() {
  const rows = readEditorialStore(EDITORIAL_KEYS.shelf, []);
  return (Array.isArray(rows) ? rows : []).filter(x => x && typeof x.bookKey === 'string' && typeof x.title === 'string').slice(-500).sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned) || (b.lastReadAt || 0)-(a.lastReadAt || 0));
}
// 仅在当前窗口复用只读快照。比较原始值也能识别其他标签页的写入。
function createShelfReader() {
  let raw, books;
  return () => {
    let next;
    try { next = localStorage.getItem(EDITORIAL_KEYS.shelf); } catch { return []; }
    if (!books || next !== raw) {
      books = allShelfBooks();
      raw = next;
    }
    return books;
  };
}
export function listShelfBooks() { return allShelfBooks().filter(x => !x.removed); }
export function upsertShelfBook(book, force = false, read = true) {
  if (!book?.bookKey) return;
  const rows = allShelfBooks(), old = rows.find(x => x.bookKey === book.bookKey) || {};
  if (old.removed && !force) return old;
  const next = {
    ...old, ...book, removed: false, pinned: !!(book.pinned ?? old.pinned),
    customCoverUrl: old.customCoverUrl || '',
    customTitle: book.customTitle ?? old.customTitle ?? '',
    note: book.note ?? old.note ?? '',
    lastReadAt: read ? Date.now() : book.lastReadAt || old.lastReadAt || 0,
  };
  saveEditorialStore(EDITORIAL_KEYS.shelf, [next, ...rows.filter(x => x.bookKey !== book.bookKey)].slice(0, 500)); return next;
}
function editShelfBook(key, edit) { saveEditorialStore(EDITORIAL_KEYS.shelf, allShelfBooks().map(x => x.bookKey === key ? edit(x) : x)); }
export function toggleShelfBookPin(key) { editShelfBook(key, x => ({ ...x, pinned: !x.pinned })); }
export function setShelfBookMeta(key, { customTitle = '', note = '' } = {}, fallbackBook = null) {
  if (!key) return null;
  const cleanTitle = String(customTitle ?? '').trim().slice(0, 60);
  const cleanNote = String(note ?? '').trim().slice(0, 120);
  const rows = allShelfBooks();
  if (!rows.some(x => x.bookKey === key && !x.removed) && fallbackBook?.bookKey === key) {
    upsertShelfBook({ ...fallbackBook, customTitle: cleanTitle, note: cleanNote }, true, false);
    return { customTitle: cleanTitle, note: cleanNote };
  }
  saveEditorialStore(EDITORIAL_KEYS.shelf, rows.map(x => x.bookKey === key ? { ...x, customTitle: cleanTitle, note: cleanNote } : x));
  return { customTitle: cleanTitle, note: cleanNote };
}
export function shelfBookHeading(item, savedBook = null, inOwner = false) {
  const custom = String(savedBook?.customTitle || item?.customTitle || '').trim();
  if (custom) return custom;
  const { name, when } = chatLabel(item?.chatFile || item?.title);
  return inOwner ? when : (item?.characterName || name || when);
}
function openShelfMetaDialog({ book, saved, signal, onSaved, onToast }) {
  const editor = openEditorialDialog({ id: 'fq-shelf-meta-dialog', title: '书名与分支备注', signal, onToast });
  const titleInput = element('input', { type: 'text', maxlength: '60', value: saved?.customTitle || book?.customTitle || '', placeholder: '留空恢复默认文件名 / 时间' });
  const noteInput = element('input', { type: 'text', maxlength: '120', value: saved?.note || book?.note || '', placeholder: '例如：主线完结 / 校园 IF 线' });
  const save = editorialButton('保存', () => editor.run(() => {
    const result = setShelfBookMeta(book.bookKey, { customTitle: titleInput.value, note: noteInput.value }, book);
    onSaved?.(result);
    editor.close();
  }));
  save.classList.add('fq-primary');
  editor.body.append(
    element('p', { class: 'fq-note', text: '仅保存在本机书架，不修改酒馆原聊天文件名。书架搜索支持按备注名检索。' }),
    editorialField('自定义书名', titleInput),
    editorialField('分支备注', noteInput),
    save,
  );
  queueMicrotask(() => titleInput.focus({ preventScroll: true }));
}
export function setShelfBookCover(key, value) {
  const url = String(value || '').trim();
  if (url) { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('封面请使用 HTTP(S) 图片链接。'); }
  editShelfBook(key, x => ({ ...x, customCoverUrl: url.slice(0, 2048) }));
}
export function removeShelfBook(key) { editShelfBook(key, x => ({ ...x, removed: true })); }
export function restoreShelfBook(key) { editShelfBook(key, x => ({ ...x, removed: false })); }
// 书架与进度条共用原生 mesid，只有显示楼层才从 1 开始计数。
export function readingProgressInfo(id, ratio, total, endAt) {
  const count = Math.max(0, Number(total) || 0);
  const index = Math.min(Math.max(0, count - 1), Math.max(0, Number(id) || 0));
  const finished = count > 0 && endAt === count;
  const floor = finished ? count : count ? index + 1 : 0;
  const fraction = finished ? 1 : count ? (index + Math.min(1, Math.max(0, Number(ratio) || 0))) / count : 0;
  return { floor, fraction, percent: fraction === 1 ? 100 : Math.min(99, Math.round(fraction * 100)), remaining: count - floor };
}
function shelfPercent(book) { return readingProgressInfo(book.currentId, book.ratio, book.totalChapters, book.endAt).percent; }
function progressText(book) {
  const floor = book.totalChapters ? readingProgressInfo(book.currentId, book.ratio, book.totalChapters, book.endAt).floor : Number(book.currentId) + 1;
  return [book.currentId != null ? `读至第 ${floor} 层` : '', book.totalChapters ? `共 ${book.totalChapters} 层` : ''].filter(Boolean).join(' / ');
}
function shelfTimestamp(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const numeric = Number(text);
  if (Number.isFinite(numeric)) return numeric;
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : 0;
}
let shelfClock;
function shelfTime(at) {
  if (!Number.isFinite(at) || at <= 0) return '';
  const date = new Date(at), now = new Date(), day = 86400000;
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / day);
  if (days > 1) return days < 7 ? `${days} 天前` : date.toLocaleDateString();
  shelfClock ??= new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' });
  const clock = shelfClock.format(date);
  return days <= 0 ? `今天 ${clock}` : `昨天 ${clock}`;
}
// 书名搜不到时，可以把同一个词拿去搜全部聊天的正文。
export function crossSearchEntry(query, open) {
  const entry = element('button', { type: 'button', class: 'fq-cross-entry' }, [element('span', { text: `在所有聊天正文里搜「${query}」` })]);
  entry.addEventListener('click', open);
  return entry;
}
export function openBookshelfDialog({ signal, onOpenBook, onAddCurrent, onRemoved, onToast, loadStats, onUndo, excerpts, onCrossSearch }) {
  const dialog = openEditorialDialog({ id: 'fq-bookshelf-dialog', title: '我的书架', signal, onToast });
  const search = element('input', { type: 'search', placeholder: '搜索书名或角色', 'aria-label': '搜索书架' });
  const list = element('div', { class: 'fq-shelf-grid' });
  const errorLine = element('div', { role: 'alert' });
  dialog.report = text => { errorLine.textContent = text; errorLine.scrollIntoView({ block: 'nearest' }); };
  dialog.body.append(errorLine);
  const resume = element('div', { class: 'fq-shelf-resume', hidden: '' });
  const filters = element('div', { class: 'fq-shelf-filters', role: 'group', 'aria-label': '书架筛选' }, [['all', '全部'], ['recent', '最近阅读'], ['marked', '有收藏或摘录']].map(([id, text]) => element('button', { type: 'button', class: 'fq-button', 'data-shelf-filter': id, 'aria-pressed': String(id === 'all'), text })));
  let filter = 'all', stats = new Map(), statsKey = '';
  const open = (book, button) => dialog.run(async () => { button.disabled = true; try { await onOpenBook(book, dialog); } finally { button.disabled = false; } });
  const refreshStats = books => {
    const key = books.map(book => book.bookKey).join('\u0001');
    if (!loadStats || key === statsKey) return;
    statsKey = key;
    loadStats(books.map(book => book.bookKey)).then(map => { if (!dialog.signal.aborted && statsKey === key) { stats = map; render(false); } }, () => {});
  };
  const readShelf = createShelfReader(), cards = new WeakMap();
  let resumed, lastDay;
  const render = (reloadStats = true) => {
    const all = readShelf().filter(x => !x.removed);
    const latest = all.reduce((prev, book) => book.lastReadAt && (!prev || Number(book.lastReadAt) > Number(prev.lastReadAt)) ? book : prev, null);
    const day = new Date().toDateString();
    resume.hidden = !latest;
    if (latest && (resumed !== latest || lastDay !== day)) {
      resumed = latest;
      lastDay = day;
      const button = element('button', { type: 'button', class: 'fq-button fq-primary', text: '继续阅读' });
      button.addEventListener('click', () => open(latest, button));
      resume.replaceChildren(element('div', { class: 'fq-shelf-resume-text' }, [
        element('small', { text: `最近阅读${latest.lastReadAt ? ' · ' + shelfTime(latest.lastReadAt) : ''}` }),
        element('strong', { text: latest.title }),
        element('span', { text: `${progressText(latest)} · ${shelfPercent(latest)}%` }),
      ]), button);
    }
    const term = search.value.trim().toLowerCase();
    let books = term ? all.filter(x => `${x.customTitle || ''} ${x.note || ''} ${x.title} ${x.characterName || ''}`.toLowerCase().includes(term)) : all;
    if (filter === 'recent') books = books.filter(x => x.lastReadAt).sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0)).slice(0, 12);
    if (filter === 'marked') books = books.filter(book => { const s = stats.get(book.bookKey); return s && (s.bookmarks > 0 || s.marks > 0); });
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.shelfFilter === filter));
    if (reloadStats) refreshStats(all);
    const next = [];
    for (const book of books) {
      const counts = stats.get(book.bookKey), cached = cards.get(book);
      if (cached && cached.counts === counts && cached.day === day) {
        next.push(cached.node);
        continue;
      }
      const pct = shelfPercent(book);
      const displayName = book.customTitle || book.title;
      const cover = element('button', { type: 'button', class: 'fq-shelf-cover', 'aria-label': `继续阅读：${displayName}，已读 ${pct}%` }, [bookCover(book.customCoverUrl || book.coverUrl, book.characterName || displayName, pct, book.bookKey)]);
      cover.addEventListener('click', () => open(book, cover));
      const tools = element('div', { class: 'fq-shelf-tools' }, [
        editorialButton(book.pinned ? '取消置顶' : '置顶', () => dialog.run(() => { toggleShelfBookPin(book.bookKey); render(); })),
        editorialButton('备注', () => openShelfMetaDialog({ book, saved: book, signal: dialog.signal, onToast, onSaved: () => render() })),
        editorialButton('换封面', () => {
          const editor = openEditorialDialog({ id: 'fq-shelf-cover-dialog', title: '更换封面', signal: dialog.signal, onToast });
          const input = element('input', { type: 'url', value: book.customCoverUrl || '', placeholder: '图片链接，留空恢复角色头像' });
          editor.body.append(editorialField('封面图片 URL', input), editorialButton('保存', () => editor.run(() => { setShelfBookCover(book.bookKey, input.value); render(); editor.close(); })));
        }),
        editorialButton('移出', () => dialog.run(() => {
          removeShelfBook(book.bookKey); onRemoved?.(book); render();
          onUndo?.(`已移出「${displayName}」`, () => { restoreShelfBook(book.bookKey); if (!dialog.signal.aborted) render(); });
        })),
      ]);
      const meta = [book.note || '', counts ? `收藏 ${counts.bookmarks} · 摘录 ${counts.marks}` : '', shelfTime(book.lastReadAt)].filter(Boolean).join(' · ');
      const node = element('article', { class: 'fq-shelf-book' }, [cover, element('strong', { text: `${book.pinned ? '★ ' : ''}${displayName}` }), element('small', { text: `${progressText(book)} · ${pct}%` }), ...(meta ? [element('small', { class: 'fq-shelf-meta', text: meta })] : []), tools]);
      cards.set(book, { node, counts, day });
      next.push(node);
    }
    // 只移动发生变化的卡片，保留仍匹配的封面与按钮。
    const wanted = new Set(next);
    for (const child of [...list.children]) if (!wanted.has(child)) child.remove();
    let before = list.firstChild;
    for (const node of next) {
      if (node === before) before = before.nextSibling;
      else list.insertBefore(node, before);
    }
    if (!books.length) list.append(emptyArt(), element('p', { class: 'fq-note', text: filter === 'marked' ? '还没有带收藏或摘录的书。' : '书架暂无匹配项，可加入当前聊天；开启自动记录后，读过的聊天会自动上架。' }));
  };
  const crossSlot = element('div', { class: 'fq-cross-slot' });
  search.addEventListener('input', () => {
    const query = search.value.trim();
    crossSlot.replaceChildren(...(query ? [crossSearchEntry(query, () => onCrossSearch(query, dialog))] : []));
    render(false);
  });
  filters.addEventListener('click', event => { const button = event.target.closest('[data-shelf-filter]'); if (button) { filter = button.dataset.shelfFilter; render(false); } });
  const daily = mountDailyExcerpt({ load: excerpts.load, onShare: excerpts.share, onOpen: item => excerpts.open(item, dialog), run: dialog.run, signal: dialog.signal });
  dialog.body.append(resume, daily.host, element('div', { class: 'fq-shelf-toolbar' }, [search, editorialButton('加入当前聊天', () => dialog.run(() => { onAddCurrent(); render(); }))]), crossSlot, filters, list); render(); daily.refresh(); return dialog;
}

// 角色列表只读宿主内存。进入角色后才请求该角色的存档元数据。
const SHELF_VIEWS = ['角色', '群聊', '最近', '收藏'];
const SHELF_SORTS = [['default', '默认排序'], ['recent', '最近在读'], ['name', '按名称']];
export const READER_TOP_SHORTCUTS = Object.freeze([
  { key: 'reader:directory', label: '章节目录', icon: 'fa-solid fa-list-ul', action: 'directory' },
  { key: 'reader:night', label: '日夜切换', icon: 'fa-solid fa-circle-half-stroke', action: 'night' },
  { key: 'reader:listen', label: '听书朗读', icon: 'fa-solid fa-headphones', action: 'listen' },
  { key: 'reader:notebook', label: '名场面手账', icon: 'fa-solid fa-book-bookmark', action: 'notebook' },
  { key: 'reader:share', label: '分享本章', icon: 'fa-solid fa-image', action: 'share' },
  { key: 'reader:recap', label: '前情定位', icon: 'fa-solid fa-clock-rotate-left', action: 'recap' },
]);
function runReaderShortcut(editorial, action) {
  const r = editorial.reader;
  if (action === 'night') { r.toggleNight(); return; }
  if (action === 'listen') { r.toggleListening(); return; }
  if (action === 'recap') return r.action('reading-recap');
  if (action === 'notebook') return r.action('notebook');
  if (action === 'share') return r.action('share');
  if (action === 'directory') return r.openDirectory();
}
export function chatLabel(file) {
  const match = String(file || '').match(/^(.*?) - (\d{4})-(\d\d)-(\d\d)@(\d\d)h(\d\d)m/);
  if (!match) return { name: '', when: String(file || '') };
  const [, name, year, month, day, hour, minute] = match;
  return { name, when: `${Number(year) === new Date().getFullYear() ? '' : `${year}年`}${Number(month)}月${Number(day)}日 ${hour}:${minute}` };
}
function coverHue(text) {
  let hue = 0;
  for (const char of String(text)) hue = (hue * 31 + char.codePointAt(0)) % 360;
  return hue;
}
// 同一本书始终落在同一款封面；键取书架 bookKey 或角色头像文件名。
function coverTemplate(key) {
  let hash = 2166136261;
  for (const char of String(key)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash % 5 + 1;
}
function emptyArt() {
  const art = element('span', { class: 'fq-empty-art', 'aria-hidden': 'true' });
  art.innerHTML = '<svg viewBox="0 0 160 108" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M80 42C68 33 52 30 34 31v46c18-1 34 2 46 11 12-9 28-12 46-11V31c-18-1-34 2-46 11ZM80 42v46"/><path d="M44 43c9 0 17 2 25 6M44 54c9 0 17 2 25 6M116 43c-9 0-17 2-25 6" opacity=".45"/><path d="M104 32v17l5-4 5 4V31" class="fq-empty-accent"/><path d="M20 96h120M30 88v8M130 88v8" opacity=".6"/><path d="M122 12a8 8 0 1 0 8 10 7 7 0 0 1-8-10Z" class="fq-empty-accent"/><path d="M42 14v6M39 17h6M88 16v4M86 18h4" opacity=".55"/></svg>';
  return art;
}
// 无图或图片失败时露出底层的书名封面，图片只叠在上方。
function bookCover(url, title, percent = null, key = title) {
  const cover = element('span', { class: `fq-book-cover fq-cover-tpl-${coverTemplate(key)}`, style: `--fq-cover-hue:${coverHue(title)}` }, [element('span', { class: 'fq-book-cover-title', text: String(title || '未命名').slice(0, 8) })]);
  if (url) {
    const image = element('img', { src: url, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    image.addEventListener('error', () => image.remove(), { once: true });
    cover.append(image);
  }
  if (percent != null) cover.append(element('span', { class: 'fq-book-progress', 'aria-hidden': 'true' }, [element('i', { style: `width:${percent}%` })]));
  return cover;
}
function durationParts(seconds) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  if (minutes < 60) return [String(minutes), '分钟'];
  return [(minutes / 60).toFixed(minutes < 600 ? 1 : 0).replace(/\.0$/, ''), '小时'];
}
// 「我的」按顶栏实际抽屉生成入口，第三方扩展加入的抽屉也会出现。
const SHORTCUT_STORE = 'fanqie_reader_top_shortcuts';
function shortcutPositions(context) {
  const saved = context.extensionSettings?.[SHORTCUT_STORE];
  return new Map(Object.entries(saved ?? {}).filter(([, side]) => side === 'left' || side === 'right'));
}
function nativeTools(images = {}) {
  return [...document.querySelectorAll('#top-settings-holder > .drawer')].flatMap(drawer => {
    const toggle = drawer.querySelector(':scope > .drawer-toggle'), icon = toggle?.querySelector('.drawer-icon');
    if (drawer.id === 'fq-reader-drawer' || !toggle || !drawer.querySelector(':scope > .drawer-content') || getComputedStyle(drawer).display === 'none') return [];
    const label = (icon?.getAttribute('title') || toggle.getAttribute('title') || '').trim();
    const glyph = [...(icon?.classList || [])].filter(name => name.startsWith('fa-') && name !== 'fa-fw').join(' ');
    const key = drawer.id || icon?.id;
    return [{ key, drawer, label: label || drawer.id || '酒馆工具', icon: glyph ? `fa-solid ${glyph}` : 'fa-solid fa-toolbox', image: images[key] || '' }];
  });
}
function toolIcon(icon, image) {
  return image ? element('img', { class: 'fq-mine-icon', src: image, alt: '', 'aria-hidden': 'true' })
    : element('i', { class: `fq-mine-icon ${icon}`, 'aria-hidden': 'true' });
}
function openTool(editorial, tool, origin) {
  return tool.drawer.id === 'rightNavHolder' ? editorial.openCharacters(origin) : editorial.openNativeTool(tool.drawer, origin);
}
export function renderLibraryShortcuts(editorial) {
  if (!editorial.library) return;
  const reader = editorial.reader, context = reader.host.context();
  const positions = shortcutPositions(context);
  const left = reader.readerTop.querySelector('.fq-shortcuts-left'), right = reader.readerTop.querySelector('.fq-shortcuts-right');
  left.replaceChildren(); right.replaceChildren();
  if (!positions.size) return;
  for (const item of READER_TOP_SHORTCUTS) {
    const side = positions.get(item.key);
    if (!side) continue;
    const button = element('button', { type: 'button', title: item.label, 'aria-label': item.label, 'data-shortcut': item.key }, [toolIcon(item.icon, '')]);
    button.addEventListener('click', () => Promise.resolve(runReaderShortcut(editorial, item.action)).catch(error => reader.notice(error.message)));
    (side === 'left' ? left : right).append(button);
  }
  for (const tool of nativeTools(topIconMap(context))) {
    const side = positions.get(tool.key);
    if (!side) continue;
    const button = element('button', { type: 'button', title: tool.label, 'aria-label': tool.label, 'data-shortcut': tool.key }, [toolIcon(tool.icon, tool.image)]);
    button.addEventListener('click', () => openTool(editorial, tool, '阅读').catch(error => reader.notice(error.message)));
    (side === 'left' ? left : right).append(button);
  }
}

// 按头像文件名关联本机标签，角色排序变化不影响归属。
function readShelfTags() {
  const data = readEditorialStore(EDITORIAL_KEYS.shelfTags, {});
  return new Map(Object.entries(data).filter(([, tags]) => Array.isArray(tags))
    .map(([avatar, tags]) => [avatar, [...new Set(tags.filter(tag => typeof tag === 'string' && tag.trim()))]]));
}
function editShelfTags(signal, avatars, onSaved) {
  const tags = readShelfTags();
  const editor = openEditorialDialog({ id: 'fq-shelf-tag-editor', title: `整理 ${avatars.length} 位角色的标签`, signal });
  const input = element('input', { type: 'text', placeholder: '古风，日常，待阅读', autocomplete: 'off' });
  const choices = element('div', { class: 'fq-tag-choices' });
  const changes = new Map();
  for (const name of new Set([...tags.values()].flat())) {
    const count = avatars.filter(key => tags.get(key)?.includes(name)).length;
    const initial = count === avatars.length ? 'true' : count ? 'mixed' : 'false';
    const chip = editorialButton(name, () => {
      const current = chip.getAttribute('aria-pressed');
      const next = current === 'true' ? 'false' : current === 'false' && initial === 'mixed' ? 'mixed' : 'true';
      chip.setAttribute('aria-pressed', next);
      if (next === initial) changes.delete(name); else changes.set(name, next === 'true');
    });
    chip.setAttribute('aria-pressed', initial);
    choices.append(chip);
  }
  const error = element('div', { role: 'alert' });
  const save = editorialButton('保存标签', () => {
    const added = input.value.split(/[,，、]/).map(x => x.trim()).filter(Boolean);
    if (added.some(name => name.length > 24)) { error.textContent = '每个标签最多 24 个字符。'; return; }
    const next = new Map(tags);
    for (const avatar of avatars) {
      const values = new Set(tags.get(avatar));
      for (const [name, include] of changes) { if (include) values.add(name); else values.delete(name); }
      for (const name of added) values.add(name);
      if (values.size) next.set(avatar, [...values]); else next.delete(avatar);
    }
    try { saveEditorialStore(EDITORIAL_KEYS.shelfTags, Object.fromEntries(next)); }
    catch (e) { error.textContent = e.message; return; }
    editor.close(); onSaved(next);
  });
  save.classList.add('fq-primary');
  if (choices.childElementCount) editor.body.append(choices, element('small', { text: '✓ 全部已添加　− 部分已添加　取消选中可移除' }));
  editor.body.append(editorialField('新标签（多个用逗号分隔）', input), error, save);
}
export function openLibraryHome(editorial, initialTab = '书架') {
  const r = editorial.reader;
  const homepage = editorial.isLibraryHomepage();
  const dialog = openEditorialDialog({ id: 'fq-library-home', title: '书架', signal: editorial.signal, page: homepage });
  if (homepage) dialog.overlay.classList.add('fq-library-page');
  const head = dialog.card.querySelector('.fq-ebook-head');
  const heading = element('h1', { class: 'fq-lib-title' });
  const subheading = element('small', { class: 'fq-lib-subtitle' });
  head.replaceChildren(element('div', { class: 'fq-lib-heading' }, [heading, subheading]));
  const tabbar = element('nav', { class: 'fq-lib-tabbar', 'aria-label': '书籍模式导航' });
  dialog.card.append(tabbar);
  const button = (text, action) => editorialButton(text, () => {
    Promise.resolve().then(action).catch(error => dialog.report(error.message));
  });
  const search = element('input', { type: 'search', placeholder: '搜索角色', 'aria-label': '搜索角色或聊天', enterkeyhint: 'search' });
  const crossSlot = element('div', { class: 'fq-cross-slot' });
  const hero = element('div', { class: 'fq-lib-hero-slot' });
  const daily = mountDailyExcerpt({
    load: () => editorial.loadExcerpts(), onShare: item => editorial.shareExcerpt(item), onOpen: item => editorial.openExcerpt(item, dialog),
    run: task => Promise.resolve().then(task).catch(error => dialog.report(error.message)), signal: dialog.signal,
  });
  const views = element('div', { class: 'fq-lib-views', role: 'group', 'aria-label': '书架分类' });
  const sortButton = element('button', { type: 'button', class: 'fq-lib-sort', text: '默认排序', title: '切换角色排序' });
  const favoriteFilter = element('button', { type: 'button', class: 'fq-lib-filter', 'aria-pressed': 'false', text: '只看收藏角色' });
  const crumb = element('div', { class: 'fq-lib-crumb', hidden: '' });
  const status = element('div', { class: 'fq-library-status', role: 'status' });
  const retry = button('重新加载', () => loadView(selected?.isGroup ? '群聊' : '角色', selected));
  retry.hidden = true;
  const grid = element('div', { class: 'fq-library-grid' });
  const tagFilters = element('div', { class: 'fq-tag-choices', role: 'group', 'aria-label': '角色标签筛选' });
  const currentOwnerBtn = button('当前在读 ›', () => {
    const c = r.host.context();
    if (shelfHasGroup(c.groupId)) {
      const g = c.groups?.find(x => String(x.id) === String(c.groupId));
      if (g) return loadView('群聊', { isGroup: true, id: g.id, name: g.name || '未命名群组', group: g });
    }
    const card = c.characters?.[c.characterId];
    if (card?.avatar) return loadView('角色', card);
  });
  currentOwnerBtn.className = 'fq-lib-current-owner';
  currentOwnerBtn.hidden = true;
  const organize = button('整理', () => { organizing = !organizing; picked.clear(); updateSelection(); });
  const pickAll = button('全选', () => {
    if (picked.size === matches.length) picked.clear();
    else for (const item of matches) picked.add(item.character.avatar);
    updateSelection();
  });
  const editTags = button('设置标签', () => editShelfTags(dialog.signal, [...picked], next => {
    tags = next; organizing = false; picked.clear(); renderTagFilters(); render();
  }));
  const tagTools = element('div', { class: 'fq-tag-tools' }, [status, retry, currentOwnerBtn, pickAll, editTags, organize]);
  const more = editorialButton('加载更多', () => appendBatch());
  more.classList.add('fq-library-more');
  more.hidden = true;
  const shelfView = element('div', { class: 'fq-lib-shelf' }, [element('label', { class: 'fq-lib-search' }, [search]), crossSlot, hero, daily.host, views, crumb, tagFilters, tagTools, grid, more]);
  const mineStatus = element('div', { class: 'fq-library-status', role: 'status' });
  const mineView = element('div', { class: 'fq-lib-mine', hidden: '' });
  dialog.body.append(shelfView, mineView);
  const memState = editorial.libraryState ??= { view: '角色', selectedType: '', selectedId: '', sort: 'default', favoritesOnly: false, untagged: false, filters: [], search: '', scrollTop: 0 };
  let tab = '书架', view = SHELF_VIEWS.includes(memState.view) ? memState.view : '角色', selected = null, revision = 0, items = [], favoritesOnly = !!memState.favoritesOnly, sortMode = SHELF_SORTS.some(([id]) => id === memState.sort) ? memState.sort : 'default';
  let pendingRestoreScroll = Number(memState.scrollTop) || 0;
  let restoringInitial = true;
  const syncMemState = () => {
    memState.view = view;
    memState.sort = sortMode;
    memState.favoritesOnly = favoritesOnly;
    memState.untagged = untagged;
    memState.filters = [...filters];
    memState.search = search.value;
    memState.selectedType = selected ? (selected.isGroup ? 'group' : 'char') : '';
    memState.selectedId = selected ? String(selected.isGroup ? selected.id : selected.avatar) : '';
  };
  dialog.report = text => { (tab === '我的' ? mineStatus : status).textContent = text; };
  const portrait = avatar => avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(avatar)}` : '';
  const characters = () => (r.host.context().characters || []).filter(c => c?.avatar);
  const compareTitle = new Intl.Collator('zh-CN').compare;
  const groups = () => (r.host.context().groups || []).filter(g => shelfHasGroup(g?.id));
  const makeBook = (char, file) => ({
    avatar: char.avatar, characterName: char.name, chatFile: file, title: file,
    bookKey: `char:${char.avatar}:${file}`, coverUrl: portrait(char.avatar),
  });
  const makeGroupBook = (group, file) => ({
    avatar: '', groupId: group.id, characterName: group.name || '未命名群组', chatFile: String(file), title: String(file),
    bookKey: `group:${group.id}:${file}`, coverUrl: '',
  });
  const history = (rawShelf = allShelfBooks()) => {
    const removedKeys = new Set(rawShelf.filter(x => x.removed).map(x => x.bookKey));
    const rows = new Map(rawShelf.filter(x => !x.removed && x.lastReadAt).map(x => [x.bookKey, x]));
    const cards = new Map(characters().map(c => [c.avatar, c]));
    const rooms = new Map(groups().map(g => [String(g.id), g]));
    for (const [key, record] of Object.entries(r.state.records)) {
      if (removedKeys.has(key)) continue;
      let book = rows.get(key);
      if (key.startsWith('char:')) {
        const split = key.indexOf(':', 5), character = cards.get(key.slice(5, split));
        // 旧版在切换时可能把下一本的元数据写入旧记录。只按进度键和现存角色重建入口，不改存储。
        if (character && key !== `char:${book?.avatar}:${book?.chatFile}`) {
          book = makeBook(character, key.slice(split + 1));
        }
      } else if (key.startsWith('group:')) {
        const split = key.indexOf(':', 6), room = rooms.get(key.slice(6, split));
        if (room && key !== `group:${book?.groupId}:${book?.chatFile}`) {
          book = makeGroupBook(room, key.slice(split + 1));
        }
      }
      if (book && record.updatedAt) {
        const totalChapters = (key === r.chatKey ? r.host.context().chat?.length : null) ?? book.totalChapters ?? record.endAt;
        rows.set(key, { ...book, currentId: record.id, ratio: record.ratio, endAt: record.endAt, totalChapters, lastReadAt: record.updatedAt });
      }
    }
    return [...rows.values()].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.lastReadAt || 0) - (a.lastReadAt || 0));
  };
  const ownerLatestMap = books => {
    const map = new Map();
    for (const book of books) {
      const ownerKey = shelfHasGroup(book.groupId) ? `group:${book.groupId}` : book.avatar ? `char:${book.avatar}` : '';
      if (!ownerKey) continue;
      const old = map.get(ownerKey);
      if (!old || (book.lastReadAt || 0) > (old.lastReadAt || 0)) map.set(ownerKey, book);
    }
    return map;
  };
  const openBook = async (book, node) => {
    if (editorial.openingBook) return;
    syncMemState();
    memState.scrollTop = dialog.body.scrollTop;
    memState.rendered = cursor;
    const label = node.querySelector('.fq-book-title, .fq-lib-hero-go') ?? node, text = label.textContent;
    node.disabled = true; node.setAttribute('aria-busy', 'true');
    label.textContent = '打开中…';
    try { await editorial.openBook(book, dialog); }
    finally { node.disabled = false; node.removeAttribute('aria-busy'); label.textContent = text; }
  };
  const openBookActions = (book, savedBook) => {
    const title = shelfBookHeading(book, savedBook, !!selected);
    const menu = openEditorialDialog({ id: 'fq-shelf-actions-dialog', title, signal: dialog.signal, onToast: text => dialog.report(text) });
    const wrap = element('div', { class: 'fq-switcher-actions fq-menu-actions' });
    const add = (label, run, danger = false) => {
      const btn = editorialButton(label, () => menu.run(async () => { await run(); menu.close(); }));
      if (danger) btn.classList.add('fq-danger-text');
      wrap.append(btn);
    };
    const isPinned = !!savedBook?.pinned;
    const isFav = !!savedBook?.favorite;
    add(isPinned ? '取消置顶' : '置顶这本书', () => {
      if (savedBook) toggleShelfBookPin(book.bookKey);
      else upsertShelfBook({ ...book, pinned: true }, true, false);
      render();
    });
    add('改书名与分支备注', () => {
      menu.close();
      openShelfMetaDialog({ book, saved: savedBook, signal: dialog.signal, onToast: text => dialog.report(text), onSaved: () => render() });
    });
    add('更换封面', () => {
      menu.close();
      const editor = openEditorialDialog({ id: 'fq-shelf-cover-dialog', title: '更换封面', signal: dialog.signal, onToast: text => dialog.report(text) });
      const input = element('input', { type: 'url', value: savedBook?.customCoverUrl || '', placeholder: '图片链接，留空恢复角色头像' });
      editor.body.append(editorialField('封面图片 URL', input), editorialButton('保存', () => editor.run(() => {
        if (!savedBook) upsertShelfBook(book, true, false);
        setShelfBookCover(book.bookKey, input.value);
        render(); editor.close();
      })));
    });
    add(isFav ? '取消收藏' : '加入收藏', () => {
      if (savedBook) editShelfBook(book.bookKey, x => ({ ...x, favorite: !x.favorite }));
      else upsertShelfBook({ ...book, favorite: true }, true, false);
      render();
    });
    if (savedBook) {
      add('从书架移出', () => {
        removeShelfBook(book.bookKey);
        render();
        r.offerUndo?.(`已移出「${title}」`, () => { restoreShelfBook(book.bookKey); if (!dialog.signal.aborted) render(); });
      }, true);
    }
    menu.body.append(wrap);
  };
  const renderHero = books => {
    hero.hidden = daily.host.hidden = !!selected || view !== '角色' || !!search.value.trim();
    if (hero.hidden) return;
    if (hero.childElementCount) return;
    const recentBooks = (books ?? history()).slice(0, 3);
    if (!recentBooks.length) return;
    const cards = recentBooks.map(latest => {
      const displayName = shelfBookHeading(latest, latest, false);
      const { name, when } = chatLabel(latest.chatFile || latest.title);
      const who = latest.customTitle ? displayName : (latest.characterName || name || when);
      const sub = [latest.note || '', who === when ? '' : when, progressText(latest)].filter(Boolean).join(' · ');
      const percent = latest.totalChapters ? shelfPercent(latest) : null;
      const open = button('', () => openBook(latest, open));
      open.className = 'fq-lib-hero';
      open.setAttribute('aria-label', `继续阅读：${who}`);
      open.style.setProperty('--fq-cover-hue', coverHue(who));
      open.append(bookCover(latest.customCoverUrl || latest.coverUrl, who, null, latest.bookKey), element('span', { class: 'fq-lib-hero-text' }, [
        element('small', { text: `${latest.pinned ? '置顶 · ' : ''}继续阅读${latest.lastReadAt ? ' · ' + shelfTime(latest.lastReadAt) : ''}` }),
        element('strong', { text: who }),
        element('span', { text: sub }),
        ...(percent == null ? [] : [element('span', { class: 'fq-lib-bar' }, [element('i', { style: `width:${percent}%` })])]),
      ]), element('span', { class: 'fq-lib-hero-go', 'aria-hidden': 'true', text: '继续' }));
      return open;
    });
    if (cards.length === 1) hero.append(cards[0]);
    else hero.append(element('div', { class: 'fq-lib-hero-track', role: 'region', 'aria-label': '最近在读' }, cards));
  };
  let matches = [], saved, cursor = 0, latestOwners = new Map();
  let tags = readShelfTags(), organizing = false, untagged = !!memState.untagged;
  const picked = new Set(), filters = new Set(Array.isArray(memState.filters) ? memState.filters : []);
  function renderTagFilters() {
    const names = new Set([...tags.values()].flat());
    for (const name of filters) if (!names.has(name)) filters.delete(name);
    tagFilters.replaceChildren();
    if (!names.size) { untagged = false; return; }
    const filter = (label, pressed, action) => {
      const chip = button(label, () => {
        action(); picked.clear(); renderTagFilters(); render();
      });
      chip.setAttribute('aria-pressed', String(pressed));
      tagFilters.append(chip);
    };
    filter('全部', !filters.size && !untagged, () => { filters.clear(); untagged = false; });
    filter('无标签', untagged, () => { filters.clear(); untagged = !untagged; });
    for (const name of names) filter('#' + name, filters.has(name), () => {
      untagged = false;
      if (filters.has(name)) filters.delete(name); else filters.add(name);
    });
  }
  function updateSelection(syncGrid = true) {
    organize.hidden = !!selected || view !== '角色';
    organize.textContent = organizing ? '完成' : '整理';
    pickAll.hidden = editTags.hidden = !organizing;
    pickAll.textContent = picked.size && picked.size === matches.length ? '取消全选' : '全选';
    editTags.disabled = !picked.size;
    editTags.textContent = picked.size ? `设置标签 (${picked.size})` : '设置标签';
    tagTools.classList.toggle('fq-organizing', organizing);
    const hasCurrentOwner = !!r.chatKey && !selected && !organizing && view !== '最近';
    currentOwnerBtn.hidden = !hasCurrentOwner;
    if (hasCurrentOwner) currentOwnerBtn.textContent = shelfHasGroup(r.host.context().groupId) ? '当前群聊 ›' : '当前角色存档 ›';
    sortButton.hidden = !!selected || view !== '角色';
    const sortLabel = SHELF_SORTS.find(([id]) => id === sortMode)?.[1] ?? '默认排序';
    sortButton.textContent = sortLabel;
    if (!syncGrid) return;
    for (const node of grid.querySelectorAll('[data-avatar-key]')) {
      if (organizing) node.setAttribute('aria-pressed', String(picked.has(node.dataset.avatarKey)));
      else node.removeAttribute('aria-pressed');
    }
  }
  function selectCharacter(item, node) {
    if (!organizing) return loadView('角色', item.character);
    const key = item.character.avatar;
    if (picked.has(key)) picked.delete(key); else picked.add(key);
    node.setAttribute('aria-pressed', String(picked.has(key)));
    updateSelection(false);
  }
  const readShelf = createShelfReader();
  let snapshot, records, reading, ordered;
  const render = (filterOnly = false) => {
    syncMemState();
    const term = search.value.trim().toLowerCase(), query = search.value.trim();
    crossSlot.replaceChildren(...(query ? [crossSearchEntry(query, () => editorial.openCrossSearch(query))] : []));
    const rawShelf = readShelf();
    const reuse = filterOnly && snapshot === rawShelf && records === r.state.records;
    if (!reuse) {
      if (snapshot !== rawShelf) hero.replaceChildren();
      snapshot = rawShelf;
      records = r.state.records;
      saved = new Map(rawShelf.filter(x => !x.removed).map(x => [x.bookKey, x]));
      reading = !selected && (view === '角色' || view === '群聊') ? history(rawShelf) : [];
      latestOwners = ownerLatestMap(reading);
      if (view === '收藏' && !selected) items = [...saved.values()].filter(book => book.favorite);
      ordered = items.slice();
      if (!selected && view === '角色' && sortMode !== 'default') {
        ordered.sort((a, b) => {
          if (sortMode === 'name') return compareTitle(a.title, b.title);
          const ta = latestOwners.get(`char:${a.character.avatar}`)?.lastReadAt || Number(a.character.date_last_chat) || 0;
          const tb = latestOwners.get(`char:${b.character.avatar}`)?.lastReadAt || Number(b.character.date_last_chat) || 0;
          return tb - ta;
        });
      } else if (ordered[0]?.bookKey && view !== '最近') {
        ordered.sort((a, b) => Number(!!saved.get(b.bookKey)?.pinned) - Number(!!saved.get(a.bookKey)?.pinned));
      }
    }
    const byTag = !selected && view === '角色' && (untagged || filters.size);
    const previous = matches;
    matches = !term && !favoritesOnly ? ordered : ordered.filter(x => {
      if (x.character && favoritesOnly && String(x.character.fav ?? x.character.data?.extensions?.fav) !== 'true') return false;
      const meta = x.bookKey ? saved.get(x.bookKey) : null;
      return `${meta?.customTitle || ''} ${meta?.note || ''} ${x.title} ${x.characterName || ''}`.toLowerCase().includes(term);
    });
    if (byTag) matches = matches.filter(item => {
      const labels = tags.get(item.character.avatar) || [];
      if (untagged) return !labels.length;
      for (const name of filters) if (!labels.includes(name)) return false;
      return true;
    });
    renderHero(reading);
    const kindWord = matches[0]?.isGroup ? '个群聊' : matches[0]?.character ? '位角色' : '本';
    if (!editorial.openingBook) dialog.report(!retry.hidden ? '聊天记录加载失败，请检查连接后重试。' :
      selected && !selected.isGroup && !dialog.archive ? '正在读取聊天记录…' :
      matches.length ? `${matches.length} ${kindWord}` :
      term || byTag || (favoritesOnly && !selected && view === '角色') ? '没有匹配项' :
      selected ? (selected.isGroup ? '这个群聊还没有聊天记录。' : '还没有聊天记录，点「新建对话」开始吧。') :
      view === '收藏' ? '还没有收藏。进入角色，点聊天下方的 ☆ 即可收藏。' :
      view === '群聊' ? '暂无群聊，请先在酒馆创建群聊。' :
      view === '最近' ? '暂无酒馆最近聊天' : '暂无角色，请先在酒馆添加角色。');
    if (reuse && !organizing && cursor > 0 && cursor === Math.min(24, matches.length)
      && matches.slice(0, cursor).every((item, i) => item === previous[i])) {
      more.hidden = cursor >= matches.length;
      return;
    }
    grid.replaceChildren();
    if (!matches.length) grid.append(emptyArt());
    cursor = 0;
    // 记住上次已挂载的卡片数，恢复时一次写入，避免每批强制测量布局。
    appendBatch(pendingRestoreScroll > 0 ? Math.max(24, memState.rendered || 0) : 24);
    if (pendingRestoreScroll > 0 && matches.length && tab === '书架') {
      const targetTop = pendingRestoreScroll;
      pendingRestoreScroll = 0;
      const token = revision;
      requestAnimationFrame(() => { if (!dialog.signal.aborted && token === revision && tab === '书架') dialog.body.scrollTop = targetTop; });
    }
    updateSelection(false);
  };
  function appendBatch(count = 24) {
    const batch = document.createDocumentFragment();
    const end = Math.min(cursor + count, matches.length);
    for (; cursor < end; cursor++) {
      const item = matches[cursor];
      if (item.character || item.isGroup) {
        const ownerKey = item.isGroup ? `group:${item.id}` : `char:${item.character.avatar}`;
        const latest = latestOwners.get(ownerKey);
        const pct = latest?.totalChapters ? shelfPercent(latest) : null;
        const open = button('', () => item.isGroup ? loadView('群聊', item) : selectCharacter(item, open));
        open.className = 'fq-library-open';
        open.title = item.title;
        if (item.character) {
          open.dataset.avatarKey = item.character.avatar;
          if (organizing) open.setAttribute('aria-pressed', String(picked.has(item.character.avatar)));
        }
        open.append(bookCover(item.character ? portrait(item.character.avatar) : '', item.title, pct, ownerKey), element('strong', { class: 'fq-book-title', text: item.title }));
        const children = [open];
        if (latest && !organizing) {
          const resumeBtn = button(pct != null ? `续读 · ${pct}%` : '续读', () => openBook(latest, resumeBtn));
          resumeBtn.className = 'fq-lib-quick-resume';
          resumeBtn.setAttribute('aria-label', `一键续读：${item.title}${pct != null ? `，已读 ${pct}%` : ''}`);
          children.push(element('div', { class: 'fq-book-foot fq-owner-foot' }, [resumeBtn]));
        }
        batch.append(element('article', {}, children));
        continue;
      }
      const open = button('', () => openBook(item, open));
      open.className = 'fq-library-open';
      const book = saved?.get(item.bookKey);
      const { when } = chatLabel(item.chatFile || item.title);
      const headingText = shelfBookHeading(item, book, !!selected);
      open.title = book?.note ? `${headingText} · ${book.note}` : headingText;
      const percent = item.totalChapters && item.currentId != null ? shelfPercent(item) : null;
      open.append(bookCover(book?.customCoverUrl || item.coverUrl, headingText, percent, item.bookKey), element('strong', { class: 'fq-book-title', text: `${book?.pinned ? '★ ' : ''}${headingText}` }));
      const meta = selected
        ? [book?.note || '', progressText(item)].filter(Boolean).join(' · ')
        : [book?.note || '', book?.customTitle ? '' : when, item.lastReadAt ? shelfTime(item.lastReadAt) : ''].filter(Boolean).join(' · ');
      const star = button(book?.favorite ? '★' : '☆', () => {
        const cur = saved.get(item.bookKey);
        if (cur) editShelfBook(item.bookKey, x => ({ ...x, favorite: !x.favorite }));
        else upsertShelfBook({ ...item, favorite: true }, true, false);
        if (view === '收藏' && !selected) return loadView(view);
        star.setAttribute('aria-pressed', String(!cur?.favorite));
        star.setAttribute('aria-label', cur?.favorite ? '收藏' : '取消收藏');
        star.textContent = cur?.favorite ? '☆' : '★';
        saved.set(item.bookKey, { ...(cur ?? item), favorite: !cur?.favorite });
      });
      star.className = 'fq-book-star';
      star.setAttribute('aria-pressed', String(!!book?.favorite));
      star.setAttribute('aria-label', book?.favorite ? '取消收藏' : '收藏');
      const moreBtn = button('···', () => openBookActions(item, saved.get(item.bookKey)));
      moreBtn.className = 'fq-book-more';
      moreBtn.setAttribute('aria-label', `更多操作：${headingText}`);
      batch.append(element('article', {}, [open, element('div', { class: 'fq-book-foot' }, [element('small', { class: 'fq-book-meta', text: meta }), element('div', { class: 'fq-book-btns' }, [star, moreBtn])])]));
    }
    grid.append(batch);
    more.hidden = cursor >= matches.length;
  }
  dialog.body.addEventListener('scroll', () => {
    const body = dialog.body;
    if (tab === '书架') {
      memState.scrollTop = body.scrollTop;
      memState.rendered = cursor;
      if (!more.hidden && body.scrollHeight - body.scrollTop - body.clientHeight < 360) appendBatch();
    }
  }, { passive: true });
  async function loadView(next, char = null, { keepFilters = false } = {}) {
    if (editorial.openingBook) return;
    const token = ++revision, started = char ? perfStart() : 0;
    // 在替换网格前回到顶部，避免清空后立刻强制浏览器布局。
    if (!keepFilters && token > 1) { dialog.body.scrollTop = 0; memState.scrollTop = 0; pendingRestoreScroll = 0; }
    dialog.archive = null;
    view = next; selected = char; items = []; snapshot = null;
    organizing = false; picked.clear();
    tagFilters.hidden = !!char || view !== '角色';
    updateSelection(false);
    for (const node of views.querySelectorAll('[data-view]')) node.setAttribute('aria-pressed', String(node.dataset.view === view));
    more.hidden = retry.hidden = true; grid.replaceChildren(); hero.replaceChildren();
    if (!keepFilters) { search.value = ''; crossSlot.replaceChildren(); }
    search.placeholder = char || view !== '角色' ? '搜索聊天记录、书名或备注' : '搜索角色';
    views.hidden = !!char; crumb.hidden = !char; favoriteFilter.hidden = view !== '角色';
    syncMemState();
    dialog.report('');
    if (char?.isGroup) {
      const group = char.group ?? groups().find(g => String(g.id) === String(char.id));
      if (!group) throw new Error('群聊已不存在，请返回全部群聊重新选择。');
      const back = button('全部群聊', () => loadView('群聊'));
      back.className = 'fq-lib-back';
      crumb.replaceChildren(back, element('h2', { text: group.name || '未命名群组' }));
      const chats = [...(group.chats || [])].reverse();
      for (const file of chats) {
        const book = makeGroupBook(group, file);
        const record = r.state.records[book.bookKey];
        items.push({ ...book, totalChapters: record?.endAt, currentId: record?.id, ratio: record?.ratio, endAt: record?.endAt });
      }
    } else if (char) {
      const back = button('全部角色', () => loadView('角色'));
      back.className = 'fq-lib-back';
      const create = button('＋ 新建对话', async () => {
        if (editorial.openingBook || token !== revision || dialog.signal.aborted) return;
        create.disabled = true; create.setAttribute('aria-busy', 'true');
        try { await editorial.openBook({ avatar: char.avatar }, dialog, { newChat: true }); }
        finally { create.disabled = false; create.removeAttribute('aria-busy'); }
      });
      create.classList.add('fq-primary', 'fq-lib-new-chat');
      crumb.replaceChildren(back, element('h2', { text: char.name }), create);
      dialog.report('正在读取聊天记录…');
      const id = r.host.context().characters.findIndex(c => c?.avatar === char.avatar);
      if (id < 0) throw new Error('角色已不存在，请返回全部角色重新选择。');
      let rows;
      try {
        rows = await readShelfHistory(r.host, id);
        if (!Array.isArray(rows)) throw new Error('聊天记录格式异常');
      } catch {
        if (dialog.signal.aborted || token !== revision) return;
        retry.hidden = false;
        render();
        return;
      }
      if (dialog.signal.aborted || token !== revision) return;
      const archive = dialog.archive = new Map();
      for (const row of rows) {
        const file = shelfFileId(row);
        if (!file || !row?.file_name) continue;
        const book = makeBook(char, file);
        archive.set(book.bookKey, row.file_name);
        const record = r.state.records[book.bookKey];
        items.push({ ...book, totalChapters: row.chat_items ?? row.message_count, currentId: record?.id, ratio: record?.ratio, endAt: record?.endAt });
      }
    } else if (view === '角色') {
      items = characters().map(character => ({ character, title: character.name || '未命名角色' }));
    } else if (view === '群聊') {
      items = groups().map(group => ({ isGroup: true, id: group.id, name: group.name || '未命名群组', title: group.name || '未命名群组', group }));
    } else if (view === '最近') {
      dialog.report('正在读取酒馆最近聊天…');
      let rows;
      try { rows = await readShelfRecent(r.host, dialog.signal); }
      catch (error) {
        if (!dialog.signal.aborted && token === revision) dialog.report(error.message || '读取最近聊天失败');
        return;
      }
      if (dialog.signal.aborted || token !== revision) return;
      const archive = new Map(), books = [];
      const rooms = new Map(groups().map(group => [String(group.id), group]));
      const cards = new Map(characters().map(character => [character.avatar, character]));
      for (const row of rows) {
        const file = shelfFileId(row);
        if (!file || !row?.file_name) continue;
        const group = shelfHasGroup(row.group) ? rooms.get(String(row.group)) : null;
        const character = group ? null : cards.get(row.avatar);
        if (!group && !character) continue;
        const book = group ? {
          avatar: '', groupId: group.id, characterName: group.name || row.char_name || '未命名群组', chatFile: file, title: file,
          bookKey: `group:${group.id}:${file}`, coverUrl: '',
        } : makeBook(character, file);
        const record = r.state.records[book.bookKey];
        archive.set(book.bookKey, row.file_name);
        books.push({ ...book, totalChapters: row.chat_items, currentId: record?.id, ratio: record?.ratio, endAt: record?.endAt, lastReadAt: shelfTimestamp(row.last_mes) });
      }
      dialog.archive = archive;
      items = books;
    }
    render();
    perfEnd('shelf.list', started, items.length);
  }
  function renderMine() {
    const context = r.host.context();
    const userName = String(context.name1 || '读者');
    const avatar = element('span', { class: 'fq-mine-avatar', text: userName.slice(0, 1) });
    const persona = r.host.core?.user_avatar;
    if (persona) {
      const image = element('img', { src: `/thumbnail?type=persona&file=${encodeURIComponent(persona)}`, alt: '', decoding: 'async' });
      image.addEventListener('error', () => image.remove(), { once: true });
      avatar.append(image);
    }
    const records = Object.values(r.state.records || {});
    const [time, unit] = durationParts(records.reduce((sum, record) => sum + (record.readingSeconds || 0), 0));
    const stat = (value, suffix, label) => element('div', {}, [element('b', { text: value }), element('span', { text: suffix }), element('small', { text: label })]);
    const images = topIconMap(r.host.context());
    const row = (icon, label, action, hint = '', image = '') => {
      const node = button('', action);
      node.className = 'fq-mine-row';
      node.append(toolIcon(icon, image), element('span', { class: 'fq-mine-label', text: label }), ...(hint ? [element('small', { text: hint })] : []), element('span', { class: 'fq-mine-chevron', 'aria-hidden': 'true' }));
      return node;
    };
    const group = (title, rows) => element('section', { class: 'fq-mine-group' }, [element('h3', { text: title }), element('div', { class: 'fq-mine-list' }, rows)]);
    const readingGroup = group('阅读', [
      row('fa-solid fa-compass', '全部功能', () => r.openPalette(), '按分类浏览 · 搜功能和设置'),
      row('fa-solid fa-book-open-reader', '阅读设置', () => editorial.openReadingSettings(), '字体 · 配色 · 翻页', images['fq-reader-drawer']),
      row('fa-solid fa-magnifying-glass', '跨书搜索', () => editorial.openCrossSearch(), '记得一句话 · 找出在哪本'),
      row('fa-solid fa-book-bookmark', '名场面手账本', () => r.action('notebook'), '摘抄 · 批注 · 回看原文'),
      row('fa-solid fa-chart-simple', '年度阅读报告', () => r.action('year-report'), '看了多久 · 哪本最多'),
      row('fa-solid fa-layer-group', '管理书架', () => { if (!homepage) dialog.close(); editorial.openSavedShelf(); }, '置顶 · 备注 · 封面 · 移出'),
      row('fa-solid fa-shield-halved', '数据管理与备份', () => r.action('data-manager'), '分类备份 · 恢复 · 空间占用'),
    ]);
    if (editorial.library) {
      const policy = element('label', { class: 'fq-shortcut-edit fq-mine-policy' }, [
        element('span', { text: '美化接管方式', 'aria-hidden': 'true' }), r.host.createAppearanceSelect(),
      ]);
      readingGroup.querySelector('h3').append(policy);
    }
    const tools = nativeTools(images);
    const toolGroup = group('酒馆工具', []);
    const list = toolGroup.querySelector('.fq-mine-list');
    const positions = shortcutPositions(context);
    const positionRow = tool => {
      const choices = element('div', { class: 'fq-shortcut-choices', role: 'group', 'aria-label': tool.label });
      for (const [side, text] of [['off', '隐藏'], ['left', '左侧'], ['right', '右侧']]) {
        const choice = button(text, () => {
          if (side === 'off') positions.delete(tool.key); else positions.set(tool.key, side);
          if (positions.size) context.extensionSettings[SHORTCUT_STORE] = Object.fromEntries(positions);
          else delete context.extensionSettings[SHORTCUT_STORE];
          context.saveSettingsDebounced?.();
          for (const item of choices.children) item.setAttribute('aria-pressed', String(item === choice));
          renderLibraryShortcuts(editorial);
        });
        choice.className = 'fq-shortcut-choice';
        choice.setAttribute('aria-pressed', String((positions.get(tool.key) ?? 'off') === side));
        choices.append(choice);
      }
      return element('div', { class: 'fq-mine-row fq-shortcut-row' }, [toolIcon(tool.icon, tool.image), element('span', { class: 'fq-mine-label', text: tool.label }), choices]);
    };
    const showTools = editing => {
      edit.textContent = editing ? '完成' : '设置快捷入口';
      edit.setAttribute('aria-expanded', String(editing));
      const readerRows = editing ? READER_TOP_SHORTCUTS.map(item => positionRow({ ...item, image: '', label: `${item.label}（阅读器）` })) : [];
      const rows = [...readerRows, ...tools.map(tool => editing && tool.key ? positionRow(tool) : row(tool.icon, tool.label, () => openTool(editorial, tool, '我的'), '', tool.image))];
      if (editing) rows.unshift(element('p', { class: 'fq-shortcut-note', text: '阅读器动作与酒馆图标都可放在阅读页角色名两侧，选择后自动保存。图标多时可左右滑动。' }));
      list.replaceChildren(...(rows.length ? rows : [element('p', { class: 'fq-note', text: '未找到酒馆顶栏工具。' })]));
    };
    const edit = button('设置快捷入口', () => showTools(edit.getAttribute('aria-expanded') !== 'true'));
    edit.className = 'fq-shortcut-edit';
    toolGroup.querySelector('h3').append(edit);
    showTools(false);
    mineStatus.textContent = '';
    mineView.replaceChildren(
      element('section', { class: 'fq-mine-profile' }, [avatar, element('div', {}, [element('strong', { text: userName }), element('small', { text: '本机阅读档案' })])]),
      element('div', { class: 'fq-mine-stats' }, [stat(String(listShelfBooks().length), '本', '书架'), stat(String(records.filter(record => record.updatedAt).length), '部', '读过'), stat(time, unit, '阅读时长')]),
      mineStatus,
      readingGroup,
      toolGroup,
      element('p', { class: 'fq-mine-foot', text: '收藏的聊天会加入本机书架；取消收藏后仍保留，可在「管理书架」中移出。' }),
    );
  }
  async function resume() {
    if (!homepage) return editorial.openBook({ bookKey: r.chatKey }, dialog);
    const latest = history()[0];
    if (!latest) {
      showTab('书架');
      dialog.report('还没有阅读记录，先从书架挑一本吧。');
      return;
    }
    await editorial.openBook(latest, dialog);
  }
  function showTab(name) {
    if (name === '阅读') return resume();
    if (tab !== name) {
      if (tab === '书架') memState.scrollTop = dialog.body.scrollTop;
      dialog.body.scrollTop = 0;
    }
    tab = name;
    for (const node of tabbar.children) {
      if (node.dataset.tab === name) node.setAttribute('aria-current', 'page');
      else node.removeAttribute('aria-current');
    }
    shelfView.hidden = name !== '书架';
    mineView.hidden = name !== '我的';
    heading.textContent = name;
    subheading.textContent = name === '书架' ? new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }) : '';
    if (name === '我的') renderMine();
    else {
      daily.refresh();
      if (memState.scrollTop && grid.childElementCount) dialog.body.scrollTop = memState.scrollTop;
    }
  }
  renderTagFilters();
  if (memState.search) search.value = memState.search;
  search.addEventListener('input', () => { picked.clear(); pendingRestoreScroll = 0; render(true); });
  sortButton.addEventListener('click', () => {
    const idx = SHELF_SORTS.findIndex(([id]) => id === sortMode);
    sortMode = SHELF_SORTS[(idx + 1) % SHELF_SORTS.length][0];
    pendingRestoreScroll = 0;
    render();
  });
  for (const name of SHELF_VIEWS) {
    const node = button(name, () => loadView(name));
    node.className = 'fq-lib-view';
    node.dataset.view = name;
    views.append(node);
  }
  favoriteFilter.setAttribute('aria-pressed', String(favoritesOnly));
  favoriteFilter.addEventListener('click', () => {
    picked.clear(); favoritesOnly = !favoritesOnly; pendingRestoreScroll = 0;
    favoriteFilter.setAttribute('aria-pressed', String(favoritesOnly));
    render(true);
  });
  views.append(sortButton, favoriteFilter);
  for (const name of ['书架', '阅读', '我的']) {
    const node = button(name, () => showTab(name));
    node.className = 'fq-lib-tab';
    node.dataset.tab = name;
    tabbar.append(node);
  }
  dialog.navigate = name => Promise.resolve().then(() => showTab(name)).catch(error => dialog.report(error.message));
  dialog.refreshMine = () => { if (!mineView.hidden) renderMine(); };
  dialog.refreshProgress = () => { snapshot = null; hero.replaceChildren(); renderHero(); };
  dialog.refreshCharacters = () => {
    if (restoringInitial) {
      restoringInitial = false;
      let target = null;
      if (memState.selectedType === 'char' && memState.selectedId) target = characters().find(c => c.avatar === memState.selectedId) ?? null;
      else if (memState.selectedType === 'group' && memState.selectedId) {
        const g = groups().find(x => String(x.id) === memState.selectedId);
        if (g) target = { isGroup: true, id: g.id, name: g.name || '未命名群组', group: g };
      }
      loadView(view, target, { keepFilters: true }).catch(error => dialog.report(error.message));
      return;
    }
    if (view === '角色' && !selected) loadView(view, null, { keepFilters: true }).catch(error => dialog.report(error.message));
  };
  showTab(initialTab === '我的' ? '我的' : '书架');
  dialog.refreshCharacters();
  if (!homepage) tabbar.querySelector('[aria-current]')?.focus({ preventScroll: true });
  return dialog;
}

// 阅读页顶部长按书名弹出的本书快捷面板：同角色秒切分支、新建对话、改备注、打开原生角色管理。
export async function openLibraryBookSwitcher(editorial) {
  const r = editorial.reader, c = r.host.context();
  const isGroup = shelfHasGroup(c.groupId);
  const group = isGroup ? c.groups?.find(g => String(g.id) === String(c.groupId)) : null;
  const char = !isGroup ? c.characters?.[c.characterId] : null;
  if (!isGroup && !char?.avatar) return editorial.openShelf();
  const storyName = isGroup ? (group?.name || '群聊') : (char?.name || '角色');
  const dialog = openEditorialDialog({ id: 'fq-book-switcher', title: storyName, signal: editorial.session.signal, onToast: text => r.notice(text) });
  const actions = element('div', { class: 'fq-switcher-actions' });
  const status = element('p', { class: 'fq-library-status', role: 'status' });
  const list = element('div', { class: 'fq-switcher-list' });
  dialog.report = text => { status.textContent = text; };
  const addAction = (label, run, primary = false) => {
    const btn = editorialButton(label, () => dialog.run(run));
    if (primary) btn.classList.add('fq-primary');
    actions.append(btn);
    return btn;
  };
  if (!isGroup) {
    addAction('＋ 新建对话', () => editorial.openBook({ avatar: char.avatar }, dialog, { newChat: true }), true);
  }
  addAction('章节目录', () => { dialog.close(); return r.openDirectory(); });
  addAction('书名与备注', () => {
    const saved = listShelfBooks().find(x => x.bookKey === r.chatKey);
    const chatFile = shelfContextFile(c);
    const fallback = isGroup
      ? { bookKey: r.chatKey, groupId: group?.id, characterName: storyName, chatFile, title: chatFile, avatar: '' }
      : { bookKey: r.chatKey, avatar: char.avatar, characterName: storyName, chatFile, title: chatFile, coverUrl: `/thumbnail?type=avatar&file=${encodeURIComponent(char.avatar)}` };
    openShelfMetaDialog({ book: fallback, saved, signal: dialog.signal, onToast: text => dialog.report(text), onSaved: () => { renderRows(); } });
  });
  addAction(isGroup ? '群聊设定' : '角色设定', () => { dialog.close(); return editorial.openCharacters('阅读', true); });
  dialog.body.append(actions, status, list);

  let rowsData = [];
  const renderRows = () => {
    const savedMap = new Map(listShelfBooks().map(x => [x.bookKey, x]));
    if (!rowsData.length) { list.replaceChildren(element('p', { class: 'fq-note', text: '暂无其他存档。' })); return; }
    const ordered = rowsData.slice().sort((a, b) => Number(b.bookKey === r.chatKey) - Number(a.bookKey === r.chatKey) || Number(!!savedMap.get(b.bookKey)?.pinned) - Number(!!savedMap.get(a.bookKey)?.pinned));
    list.replaceChildren(...ordered.map(book => {
      const saved = savedMap.get(book.bookKey);
      const isCurrent = book.bookKey === r.chatKey;
      const heading = shelfBookHeading(book, saved, true);
      const pct = book.totalChapters && book.currentId != null ? shelfPercent(book) : null;
      const meta = [saved?.note || '', progressText(book), pct != null ? `${pct}%` : ''].filter(Boolean).join(' · ');
      const row = element('button', { type: 'button', class: `fq-switcher-row${isCurrent ? ' fq-is-current' : ''}` }, [
        element('span', { class: 'fq-switcher-main' }, [
          element('strong', { text: `${saved?.pinned ? '★ ' : ''}${heading}` }),
          ...(meta ? [element('small', { text: meta })] : []),
        ]),
        element('span', { class: 'fq-switcher-badge', text: isCurrent ? '当前阅读' : '切换' }),
      ]);
      row.addEventListener('click', () => {
        if (isCurrent) { dialog.close(); return; }
        row.disabled = true;
        dialog.run(async () => { try { await editorial.openBook(book, dialog); } finally { row.disabled = false; } });
      });
      return row;
    }));
  };
  if (isGroup) {
    rowsData = [...(group?.chats || [])].reverse().map(file => {
      const bookKey = `group:${group.id}:${file}`, rec = r.state.records[bookKey];
      return { bookKey, groupId: group.id, avatar: '', characterName: storyName, chatFile: String(file), title: String(file), totalChapters: rec?.endAt, currentId: rec?.id, ratio: rec?.ratio, endAt: rec?.endAt };
    });
    renderRows();
    return dialog;
  }
  status.textContent = '正在读取存档列表…';
  try {
    const id = c.characters.findIndex(x => x?.avatar === char.avatar);
    const rows = await readShelfHistory(r.host, id);
    if (r.host.context().characters?.[id]?.avatar !== char.avatar) throw new Error('角色列表已变动，请重新打开本书面板。');
    if (dialog.signal.aborted) return dialog;
    const archive = dialog.archive = new Map();
    rowsData = (Array.isArray(rows) ? rows : []).flatMap(row => {
      const file = shelfFileId(row);
      if (!file || !row?.file_name) return [];
      const bookKey = `char:${char.avatar}:${file}`, rec = r.state.records[bookKey];
      archive.set(bookKey, row.file_name);
      return [{ bookKey, avatar: char.avatar, characterName: storyName, chatFile: file, title: file, totalChapters: row.chat_items ?? row.message_count, currentId: rec?.id, ratio: rec?.ratio, endAt: rec?.endAt }];
    });
    status.textContent = rowsData.length ? `共 ${rowsData.length} 个对话存档` : '';
    renderRows();
  } catch (error) {
    if (!dialog.signal.aborted) status.textContent = error.message || '读取存档列表失败，可点上方「新建对话」。';
  }
  return dialog;
}
