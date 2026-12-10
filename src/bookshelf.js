/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { EDITORIAL_KEYS, readEditorialStore, saveEditorialStore, openEditorialDialog, editorialField, editorialButton } from './editorial-common.js';

// 适配 v2.3 补丁；角色用头像文件名标识，避免排序后 characterId 指向其他人。
function allShelfBooks() {
  const rows = readEditorialStore(EDITORIAL_KEYS.shelf, []);
  return (Array.isArray(rows) ? rows : []).filter(x => x && typeof x.bookKey === 'string' && typeof x.title === 'string').slice(-500).sort((a,b) => Number(!!b.pinned)-Number(!!a.pinned) || (b.lastReadAt || 0)-(a.lastReadAt || 0));
}
export function listShelfBooks() { return allShelfBooks().filter(x => !x.removed); }
export function upsertShelfBook(book, force = false) {
  if (!book?.bookKey) return;
  const rows = allShelfBooks(), old = rows.find(x => x.bookKey === book.bookKey) || {};
  if (old.removed && !force) return old;
  const next = { ...old, ...book, removed: false, pinned: !!old.pinned, customCoverUrl: old.customCoverUrl || '', lastReadAt: Date.now() };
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
export function openBookshelfDialog({ signal, onOpenBook, onAddCurrent, onRemoved, onToast }) {
  const dialog = openEditorialDialog({ id: 'fq-bookshelf-dialog', title: '我的书架', signal, onToast });
  const search = element('input', { type: 'search', placeholder: '搜索书名或角色', 'aria-label': '搜索书架' });
  const list = element('div', { class: 'fq-shelf-grid' });
  const render = () => {
    list.replaceChildren();
    const books = listShelfBooks().filter(x => `${x.title} ${x.characterName || ''}`.toLowerCase().includes(search.value.trim().toLowerCase()));
    for (const book of books) {
      const cover = element('button', { type: 'button', class: 'fq-shelf-cover', 'aria-label': `继续阅读：${book.title}` });
      const url = book.customCoverUrl || book.coverUrl;
      if (url) {
        const image = element('img', { src: url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
        image.addEventListener('error', () => { image.remove(); cover.prepend(element('span', { text: book.title.slice(0, 18) })); }, { once: true }); cover.append(image);
      } else cover.append(element('span', { text: book.title.slice(0, 18) }));
      const pct = Math.max(0, Math.min(100, Math.round(((book.currentId || 0) + (book.ratio || 0)) / Math.max(1, book.totalChapters) * 100)));
      const progress = element('progress', { max: '100', value: String(pct), 'aria-label': `阅读进度 ${pct}%` });
      cover.append(progress);
      cover.addEventListener('click', () => dialog.run(async () => { cover.disabled = true; try { await onOpenBook(book, dialog); } finally { cover.disabled = false; } }));
      const tools = element('div', { class: 'fq-shelf-tools' }, [
        editorialButton(book.pinned ? '取消置顶' : '置顶', () => dialog.run(() => { toggleShelfBookPin(book.bookKey); render(); })),
        editorialButton('换封面', () => {
          const editor = openEditorialDialog({ id: 'fq-shelf-cover-dialog', title: '更换封面', signal: dialog.signal, onToast });
          const input = element('input', { type: 'url', value: book.customCoverUrl || '', placeholder: '图片链接，留空恢复角色头像' });
          editor.body.append(editorialField('封面图片 URL', input), editorialButton('保存', () => editor.run(() => { setShelfBookCover(book.bookKey, input.value); render(); editor.close(); })));
        }),
        editorialButton('移出', () => dialog.run(() => { removeShelfBook(book.bookKey); onRemoved?.(book); render(); })),
      ]);
      list.append(element('article', { class: 'fq-shelf-book' }, [cover, element('strong', { text: `${book.pinned ? '★ ' : ''}${book.title}` }), element('small', { text: `读至第 ${book.currentId || 0} 层 / 共 ${book.totalChapters} 层 · ${pct}%` }), tools]));
    }
    if (!books.length) list.append(element('p', { class: 'fq-note', text: '书架暂无匹配项，可加入当前聊天；开启自动记录后，读过的聊天会自动上架。' }));
  };
  search.addEventListener('input', render);
  dialog.body.append(search, editorialButton('加入当前聊天', () => dialog.run(() => { onAddCurrent(); render(); })), list); render(); return dialog;
}
