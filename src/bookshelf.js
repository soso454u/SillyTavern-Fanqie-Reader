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
export function listShelfBooks() { return allShelfBooks().filter(x => !x.removed); }
export function upsertShelfBook(book, force = false, read = true) {
  if (!book?.bookKey) return;
  const rows = allShelfBooks(), old = rows.find(x => x.bookKey === book.bookKey) || {};
  if (old.removed && !force) return old;
  const next = { ...old, ...book, removed: false, pinned: !!old.pinned, customCoverUrl: old.customCoverUrl || '', lastReadAt: read ? Date.now() : book.lastReadAt || old.lastReadAt || 0 };
  saveEditorialStore(EDITORIAL_KEYS.shelf, [next, ...rows.filter(x => x.bookKey !== book.bookKey)].slice(0, 500)); return next;
}
function editShelfBook(key, edit) { saveEditorialStore(EDITORIAL_KEYS.shelf, allShelfBooks().map(x => x.bookKey === key ? edit(x) : x)); }
export function toggleShelfBookPin(key) { editShelfBook(key, x => ({ ...x, pinned: !x.pinned })); }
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
function shelfTime(at) {
  if (!Number.isFinite(at) || at <= 0) return '';
  const date = new Date(at), now = new Date(), day = 86400000;
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / day);
  const clock = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return days <= 0 ? `今天 ${clock}` : days === 1 ? `昨天 ${clock}` : days < 7 ? `${days} 天前` : date.toLocaleDateString();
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
  const render = (reloadStats = true) => {
    list.replaceChildren();
    const all = listShelfBooks();
    const latest = all.filter(x => x.lastReadAt).sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0))[0];
    resume.hidden = !latest;
    if (latest) {
      const button = element('button', { type: 'button', class: 'fq-button fq-primary', text: '继续阅读' });
      button.addEventListener('click', () => open(latest, button));
      resume.replaceChildren(element('div', { class: 'fq-shelf-resume-text' }, [
        element('small', { text: `最近阅读${latest.lastReadAt ? ' · ' + shelfTime(latest.lastReadAt) : ''}` }),
        element('strong', { text: latest.title }),
        element('span', { text: `${progressText(latest)} · ${shelfPercent(latest)}%` }),
      ]), button);
    }
    let books = all.filter(x => `${x.title} ${x.characterName || ''}`.toLowerCase().includes(search.value.trim().toLowerCase()));
    if (filter === 'recent') books = books.filter(x => x.lastReadAt).sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0)).slice(0, 12);
    if (filter === 'marked') books = books.filter(book => { const s = stats.get(book.bookKey); return s && (s.bookmarks > 0 || s.marks > 0); });
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.shelfFilter === filter));
    if (reloadStats) refreshStats(all);
    for (const book of books) {
      const pct = shelfPercent(book), counts = stats.get(book.bookKey);
      const cover = element('button', { type: 'button', class: 'fq-shelf-cover', 'aria-label': `继续阅读：${book.title}，已读 ${pct}%` }, [bookCover(book.customCoverUrl || book.coverUrl, book.characterName || book.title, pct, book.bookKey)]);
      cover.addEventListener('click', () => open(book, cover));
      const tools = element('div', { class: 'fq-shelf-tools' }, [
        editorialButton(book.pinned ? '取消置顶' : '置顶', () => dialog.run(() => { toggleShelfBookPin(book.bookKey); render(); })),
        editorialButton('换封面', () => {
          const editor = openEditorialDialog({ id: 'fq-shelf-cover-dialog', title: '更换封面', signal: dialog.signal, onToast });
          const input = element('input', { type: 'url', value: book.customCoverUrl || '', placeholder: '图片链接，留空恢复角色头像' });
          editor.body.append(editorialField('封面图片 URL', input), editorialButton('保存', () => editor.run(() => { setShelfBookCover(book.bookKey, input.value); render(); editor.close(); })));
        }),
        editorialButton('移出', () => dialog.run(() => {
          removeShelfBook(book.bookKey); onRemoved?.(book); render();
          onUndo?.(`已移出「${book.title}」`, () => { restoreShelfBook(book.bookKey); if (!dialog.signal.aborted) render(); });
        })),
      ]);
      const meta = [counts ? `收藏 ${counts.bookmarks} · 摘录 ${counts.marks}` : '', shelfTime(book.lastReadAt)].filter(Boolean).join(' · ');
      list.append(element('article', { class: 'fq-shelf-book' }, [cover, element('strong', { text: `${book.pinned ? '★ ' : ''}${book.title}` }), element('small', { text: `${progressText(book)} · ${pct}%` }), ...(meta ? [element('small', { class: 'fq-shelf-meta', text: meta })] : []), tools]));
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
const SHELF_VIEWS = ['角色', '最近', '收藏'];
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
  const favoriteFilter = element('button', { type: 'button', class: 'fq-lib-filter', 'aria-pressed': 'false', text: '只看收藏角色' });
  const crumb = element('div', { class: 'fq-lib-crumb', hidden: '' });
  const status = element('div', { class: 'fq-library-status', role: 'status' });
  const retry = button('重新加载', () => loadView('角色', selected));
  retry.hidden = true;
  const grid = element('div', { class: 'fq-library-grid' });
  const tagFilters = element('div', { class: 'fq-tag-choices', role: 'group', 'aria-label': '角色标签筛选' });
  const organize = button('整理', () => { organizing = !organizing; picked.clear(); updateSelection(); });
  const pickAll = button('全选', () => {
    if (picked.size === matches.length) picked.clear();
    else for (const item of matches) picked.add(item.character.avatar);
    updateSelection();
  });
  const editTags = button('设置标签', () => editShelfTags(dialog.signal, [...picked], next => {
    tags = next; organizing = false; picked.clear(); renderTagFilters(); render();
  }));
  const tagTools = element('div', { class: 'fq-tag-tools' }, [status, retry, pickAll, editTags, organize]);
  const more = editorialButton('加载更多', () => appendBatch());
  more.classList.add('fq-library-more');
  more.hidden = true;
  const shelfView = element('div', { class: 'fq-lib-shelf' }, [element('label', { class: 'fq-lib-search' }, [search]), crossSlot, hero, daily.host, views, crumb, tagFilters, tagTools, grid, more]);
  const mineStatus = element('div', { class: 'fq-library-status', role: 'status' });
  const mineView = element('div', { class: 'fq-lib-mine', hidden: '' });
  dialog.body.append(shelfView, mineView);
  let tab = '书架', view = '角色', selected = null, revision = 0, items = [], favoritesOnly = false;
  dialog.report = text => { (tab === '我的' ? mineStatus : status).textContent = text; };
  const portrait = avatar => avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(avatar)}` : '';
  const characters = () => (r.host.context().characters || []).filter(c => c?.avatar);
  const makeBook = (char, file) => ({
    avatar: char.avatar, characterName: char.name, chatFile: file, title: file,
    bookKey: `char:${char.avatar}:${file}`, coverUrl: portrait(char.avatar),
  });
  const history = () => {
    const rows = new Map(listShelfBooks().filter(x => x.lastReadAt).map(x => [x.bookKey, x]));
    const cards = new Map(characters().map(c => [c.avatar, c]));
    for (const [key, record] of Object.entries(r.state.records)) {
      const split = key.indexOf(':', 5), character = cards.get(key.slice(5, split));
      let book = rows.get(key);
      // 旧版在切换时可能把下一本的元数据写入旧记录。只按进度键和现存角色重建入口，不改存储。
      if (key.startsWith('char:') && character && key !== `char:${book?.avatar}:${book?.chatFile}`) {
        book = makeBook(character, key.slice(split + 1));
      }
      if (book && record.updatedAt) {
        const totalChapters = (key === r.chatKey ? r.host.context().chat?.length : null) ?? book.totalChapters ?? record.endAt;
        rows.set(key, { ...book, currentId: record.id, ratio: record.ratio, endAt: record.endAt, totalChapters, lastReadAt: record.updatedAt });
      }
    }
    return [...rows.values()].sort((a, b) => b.lastReadAt - a.lastReadAt);
  };
  const openBook = async (book, node) => {
    if (editorial.openingBook) return;
    const label = node.querySelector('.fq-book-title, .fq-lib-hero-go'), text = label.textContent;
    node.disabled = true; node.setAttribute('aria-busy', 'true');
    label.textContent = '打开中…';
    try { await editorial.openBook(book, dialog); }
    finally { node.disabled = false; node.removeAttribute('aria-busy'); label.textContent = text; }
  };
  const renderHero = () => {
    hero.hidden = daily.host.hidden = !!selected || view !== '角色' || !!search.value.trim();
    if (hero.hidden) return;
    if (hero.childElementCount) return;
    const latest = history()[0];
    if (!latest) return;
    const { name, when } = chatLabel(latest.chatFile || latest.title);
    const who = latest.characterName || name || when;
    const percent = latest.totalChapters ? shelfPercent(latest) : null;
    const open = button('', () => openBook(latest, open));
    open.className = 'fq-lib-hero';
    open.setAttribute('aria-label', `继续阅读：${who}`);
    open.style.setProperty('--fq-cover-hue', coverHue(who));
    open.append(bookCover(latest.customCoverUrl || latest.coverUrl, who, null, latest.bookKey), element('span', { class: 'fq-lib-hero-text' }, [
      element('small', { text: `继续阅读 · ${shelfTime(latest.lastReadAt)}` }),
      element('strong', { text: who }),
      element('span', { text: [who === when ? '' : when, progressText(latest)].filter(Boolean).join(' · ') }),
      ...(percent == null ? [] : [element('span', { class: 'fq-lib-bar' }, [element('i', { style: `width:${percent}%` })])]),
    ]), element('span', { class: 'fq-lib-hero-go', 'aria-hidden': 'true', text: '继续' }));
    hero.append(open);
  };
  let matches = [], saved, cursor = 0;
  let tags = readShelfTags(), organizing = false, untagged = false;
  const picked = new Set(), filters = new Set();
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
  const render = () => {
    const term = search.value.trim().toLowerCase(), query = search.value.trim();
    crossSlot.replaceChildren(...(query ? [crossSearchEntry(query, () => editorial.openCrossSearch(query))] : []));
    const byTag = !selected && view === '角色' && (untagged || filters.size);
    matches = !term && !favoritesOnly ? items : items.filter(x => (!x.character || !favoritesOnly || String(x.character.fav ?? x.character.data?.extensions?.fav) === 'true') && `${x.title} ${x.characterName || ''}`.toLowerCase().includes(term));
    if (byTag) matches = matches.filter(item => {
      const labels = tags.get(item.character.avatar) || [];
      if (untagged) return !labels.length;
      for (const name of filters) if (!labels.includes(name)) return false;
      return true;
    });
    grid.replaceChildren();
    renderHero();
    if (!editorial.openingBook) dialog.report(!retry.hidden ? '聊天记录加载失败，请检查连接后重试。' :
      selected && !dialog.archive ? '正在读取聊天记录…' :
      matches.length ? `${matches.length} ${matches[0].character ? '位角色' : '本'}` :
      term || byTag || (favoritesOnly && !selected && view === '角色') ? '没有匹配项' : selected ? '还没有聊天记录，点「新建对话」开始吧。' :
      view === '收藏' ? '还没有收藏。进入角色，点聊天下方的 ☆ 即可收藏。' : view === '最近' ? '暂无酒馆最近聊天' : '暂无角色，请先在酒馆添加角色。');
    if (!matches.length) grid.append(emptyArt());
    saved = matches[0]?.bookKey ? new Map(listShelfBooks().map(x => [x.bookKey, x])) : null;
    cursor = 0;
    appendBatch();
    updateSelection(false);
  };
  function appendBatch() {
    const batch = document.createDocumentFragment();
    const end = Math.min(cursor + 24, matches.length);
    for (; cursor < end; cursor++) {
      const item = matches[cursor];
      const open = button('', () => item.character ? selectCharacter(item, open) : openBook(item, open));
      open.className = 'fq-library-open';
      open.title = item.title;
      if (item.character) {
        open.dataset.avatarKey = item.character.avatar;
        if (organizing) open.setAttribute('aria-pressed', String(picked.has(item.character.avatar)));
        open.append(bookCover(portrait(item.character.avatar), item.title, null, item.character.avatar), element('strong', { class: 'fq-book-title', text: item.title }));
        batch.append(element('article', {}, [open]));
        continue;
      }
      const book = saved?.get(item.bookKey);
      const { name, when } = chatLabel(item.chatFile || item.title);
      const who = item.characterName || name;
      const percent = item.totalChapters && item.currentId != null ? shelfPercent(item) : null;
      open.append(bookCover(book?.customCoverUrl || item.coverUrl, who || when, percent, item.bookKey), element('strong', { class: 'fq-book-title', text: selected ? when : who || when }));
      const meta = selected ? progressText(item) : [who ? when : '', item.lastReadAt ? shelfTime(item.lastReadAt) : ''].filter(Boolean).join(' · ');
      const star = button(book?.favorite ? '★' : '☆', () => {
        const book = saved.get(item.bookKey);
        if (book) editShelfBook(item.bookKey, x => ({ ...x, favorite: !x.favorite }));
        else upsertShelfBook({ ...item, favorite: true }, true, false);
        if (view === '收藏' && !selected) return loadView(view);
        star.setAttribute('aria-pressed', String(!book?.favorite));
        star.setAttribute('aria-label', book?.favorite ? '收藏' : '取消收藏');
        star.textContent = book?.favorite ? '☆' : '★';
        saved.set(item.bookKey, { ...item, favorite: !book?.favorite });
      });
      star.className = 'fq-book-star';
      star.setAttribute('aria-pressed', String(!!book?.favorite));
      star.setAttribute('aria-label', book?.favorite ? '取消收藏' : '收藏');
      batch.append(element('article', {}, [open, element('div', { class: 'fq-book-foot' }, [element('small', { class: 'fq-book-meta', text: meta }), star])]));
    }
    grid.append(batch);
    more.hidden = cursor >= matches.length;
  }
  dialog.body.addEventListener('scroll', () => {
    const body = dialog.body;
    if (tab === '书架' && !more.hidden && body.scrollHeight - body.scrollTop - body.clientHeight < 360) appendBatch();
  }, { passive: true });
  async function loadView(next, char = null) {
    if (editorial.openingBook) return;
    const token = ++revision, started = char ? perfStart() : 0;
    // 在替换网格前回到顶部，避免清空后立刻强制浏览器布局。
    if (token > 1) dialog.body.scrollTop = 0;
    dialog.archive = null;
    view = next; selected = char; items = [];
    organizing = false; picked.clear();
    tagFilters.hidden = !!char || view !== '角色';
    updateSelection(false);
    for (const node of views.querySelectorAll('[data-view]')) node.setAttribute('aria-pressed', String(node.dataset.view === view));
    more.hidden = retry.hidden = true; grid.replaceChildren(); hero.replaceChildren();
    search.value = ''; crossSlot.replaceChildren();
    search.placeholder = char || view !== '角色' ? '搜索聊天记录' : '搜索角色';
    views.hidden = !!char; crumb.hidden = !char; favoriteFilter.hidden = view !== '角色';
    dialog.report('');
    if (char) {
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
    } else if (view === '收藏') {
      items = listShelfBooks().filter(book => book.favorite);
    } else {
      dialog.report('正在读取酒馆最近聊天…');
      let rows;
      try { rows = await readShelfRecent(r.host, dialog.signal); }
      catch (error) {
        if (!dialog.signal.aborted && token === revision) dialog.report(error.message || '读取最近聊天失败');
        return;
      }
      if (dialog.signal.aborted || token !== revision) return;
      const context = r.host.context(), archive = new Map(), books = [];
      for (const row of rows) {
        const file = shelfFileId(row);
        if (!file || !row?.file_name) continue;
        const group = shelfHasGroup(row.group) ? context.groups?.find(x => String(x.id) === String(row.group)) : null;
        const character = group ? null : context.characters?.find(x => x?.avatar === row.avatar);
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
      row('fa-solid fa-book-open-reader', '阅读设置', () => editorial.openReadingSettings(), '字体 · 配色 · 翻页', images['fq-reader-drawer']),
      row('fa-solid fa-magnifying-glass', '跨书搜索', () => editorial.openCrossSearch(), '记得一句话 · 找出在哪本'),
      row('fa-solid fa-chart-simple', '年度阅读报告', () => r.action('year-report'), '看了多久 · 哪本最多'),
      row('fa-solid fa-layer-group', '管理书架', () => { if (!homepage) dialog.close(); editorial.openSavedShelf(); }, '置顶 · 封面 · 移出'),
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
      const rows = tools.map(tool => editing && tool.key ? positionRow(tool) : row(tool.icon, tool.label, () => openTool(editorial, tool, '我的'), '', tool.image));
      if (editing) rows.unshift(element('p', { class: 'fq-shortcut-note', text: '图标放在阅读页角色名两侧，选择后自动保存。图标多时可左右滑动。' }));
      list.replaceChildren(...(rows.length ? rows : [element('p', { class: 'fq-note', text: '未找到酒馆顶栏工具。' })]));
    };
    const edit = button('设置快捷入口', () => showTools(edit.getAttribute('aria-expanded') !== 'true'));
    edit.className = 'fq-shortcut-edit';
    if (tools.some(tool => tool.key)) toolGroup.querySelector('h3').append(edit);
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
    if (tab !== name) dialog.body.scrollTop = 0;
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
    else daily.refresh();
  }
  renderTagFilters();
  search.addEventListener('input', () => { picked.clear(); render(); });
  for (const name of SHELF_VIEWS) {
    const node = button(name, () => loadView(name));
    node.className = 'fq-lib-view';
    node.dataset.view = name;
    views.append(node);
  }
  favoriteFilter.addEventListener('click', () => {
    picked.clear(); favoritesOnly = !favoritesOnly;
    favoriteFilter.setAttribute('aria-pressed', String(favoritesOnly));
    render();
  });
  views.append(favoriteFilter);
  for (const name of ['书架', '阅读', '我的']) {
    const node = button(name, () => showTab(name));
    node.className = 'fq-lib-tab';
    node.dataset.tab = name;
    tabbar.append(node);
  }
  dialog.navigate = name => Promise.resolve().then(() => showTab(name)).catch(error => dialog.report(error.message));
  dialog.refreshMine = () => { if (!mineView.hidden) renderMine(); };
  dialog.refreshProgress = () => { hero.replaceChildren(); renderHero(); };
  dialog.refreshCharacters = () => {
    if (view === '角色' && !selected) loadView(view).catch(error => dialog.report(error.message));
  };
  showTab(initialTab === '我的' ? '我的' : '书架');
  dialog.refreshCharacters();
  if (!homepage) tabbar.querySelector('[aria-current]')?.focus({ preventScroll: true });
  return dialog;
}
