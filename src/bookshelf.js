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
function shelfPercent(book) { return Math.max(0, Math.min(100, Math.round(((book.currentId || 0) + (book.ratio || 0)) / Math.max(1, book.totalChapters) * 100))); }
function shelfTime(at) {
  if (!Number.isFinite(at) || at <= 0) return '';
  const date = new Date(at), now = new Date(), day = 86400000;
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(date.getFullYear(), date.getMonth(), date.getDate())) / day);
  const clock = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return days <= 0 ? `今天 ${clock}` : days === 1 ? `昨天 ${clock}` : days < 7 ? `${days} 天前` : date.toLocaleDateString();
}
export function openBookshelfDialog({ signal, onOpenBook, onAddCurrent, onRemoved, onToast, loadStats, onUndo }) {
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
        element('span', { text: `读至第 ${latest.currentId || 0} 层 / 共 ${latest.totalChapters} 层 · ${shelfPercent(latest)}%` }),
      ]), button);
    }
    let books = all.filter(x => `${x.title} ${x.characterName || ''}`.toLowerCase().includes(search.value.trim().toLowerCase()));
    if (filter === 'recent') books = books.filter(x => x.lastReadAt).sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0)).slice(0, 12);
    if (filter === 'marked') books = books.filter(book => { const s = stats.get(book.bookKey); return s && (s.bookmarks > 0 || s.marks > 0); });
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.shelfFilter === filter));
    if (reloadStats) refreshStats(all);
    for (const book of books) {
      const cover = element('button', { type: 'button', class: 'fq-shelf-cover', 'aria-label': `继续阅读：${book.title}` });
      const url = book.customCoverUrl || book.coverUrl;
      if (url) {
        const image = element('img', { src: url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
        image.addEventListener('error', () => { image.remove(); cover.prepend(element('span', { text: book.title.slice(0, 18) })); }, { once: true }); cover.append(image);
      } else cover.append(element('span', { text: book.title.slice(0, 18) }));
      const pct = shelfPercent(book), counts = stats.get(book.bookKey);
      const progress = element('progress', { max: '100', value: String(pct), 'aria-label': `阅读进度 ${pct}%` });
      cover.append(progress);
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
      list.append(element('article', { class: 'fq-shelf-book' }, [cover, element('strong', { text: `${book.pinned ? '★ ' : ''}${book.title}` }), element('small', { text: `读至第 ${book.currentId || 0} 层 / 共 ${book.totalChapters} 层 · ${pct}%` }), ...(meta ? [element('small', { class: 'fq-shelf-meta', text: meta })] : []), tools]));
    }
    if (!books.length) list.append(element('p', { class: 'fq-note', text: filter === 'marked' ? '还没有带收藏或摘录的书。' : '书架暂无匹配项，可加入当前聊天；开启自动记录后，读过的聊天会自动上架。' }));
  };
  search.addEventListener('input', () => render(false));
  filters.addEventListener('click', event => { const button = event.target.closest('[data-shelf-filter]'); if (button) { filter = button.dataset.shelfFilter; render(false); } });
  dialog.body.append(resume, element('div', { class: 'fq-shelf-toolbar' }, [search, editorialButton('加入当前聊天', () => dialog.run(() => { onAddCurrent(); render(); }))]), filters, list); render(); return dialog;
}

// 角色列表只读宿主内存。进入角色后才请求该角色的存档元数据。
export function openLibraryHome(editorial) {
  const r = editorial.reader;
  const homepage = editorial.isLibraryHomepage();
  const dialog = openEditorialDialog({ id: 'fq-library-home', title: '角色书架', signal: editorial.signal, page: homepage });
  if (homepage) dialog.overlay.classList.add('fq-library-page');
  const head = dialog.card.querySelector('.fq-ebook-head');
  const tabs = element('nav', { 'aria-label': '书架导航' });
  head.firstElementChild.replaceWith(tabs);
  if (homepage) head.lastElementChild.remove();
  else head.lastElementChild.textContent = '返回阅读';
  const search = element('input', { type: 'search', placeholder: '搜索角色', 'aria-label': '搜索角色或聊天' });
  const status = element('div', { class: 'fq-library-status', role: 'status' });
  const grid = element('div', { class: 'fq-library-grid' });
  const section = element('div', { class: 'fq-library-section' });
  const more = editorialButton('加载更多', () => appendBatch());
  more.classList.add('fq-library-more');
  more.hidden = true;
  dialog.body.append(section, search, status, grid, more);
  dialog.report = text => { status.textContent = text; };
  let page = '书架', selected = null, revision = 0, items = [], favoritesOnly = false;
  const button = (text, action) => editorialButton(text, () => {
    Promise.resolve().then(action).catch(error => dialog.report(error.message));
  });
  const portrait = avatar => avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(avatar)}` : '';
  const characters = () => (r.host.context().characters || []).filter(c => c?.avatar);
  const makeBook = (char, file) => ({
    avatar: char.avatar, characterName: char.name, chatFile: file, title: file,
    bookKey: `char:${char.avatar}:${file}`, coverUrl: portrait(char.avatar),
  });
  let matches = [], saved, cursor = 0;
  const render = () => {
    const term = search.value.trim().toLowerCase();
    matches = !term && !favoritesOnly ? items : items.filter(x => (!x.character || !favoritesOnly || String(x.character.fav ?? x.character.data?.extensions?.fav) === 'true') && `${x.title} ${x.characterName || ''}`.toLowerCase().includes(term));
    grid.replaceChildren();
    dialog.report(matches.length ? `${matches.length} ${matches[0].character ? '个角色' : '条记录'}` :
      term || (favoritesOnly && !selected && page === '书架') ? '没有匹配项' : selected ? '未读到聊天记录，可在酒馆打开角色后重试。' :
      page === '收藏' ? '点开角色，在聊天封面下方点「收藏」。' : page === '历史' ? '暂无本机阅读记录' : '暂无角色，请先在酒馆添加角色。');
    saved = matches[0]?.bookKey ? new Map(listShelfBooks().map(x => [x.bookKey, x])) : null;
    cursor = 0;
    appendBatch();
  };
  function appendBatch() {
    const batch = document.createDocumentFragment();
    const end = Math.min(cursor + 24, matches.length);
    for (; cursor < end; cursor++) {
      const item = matches[cursor];
      const book = saved?.get(item.bookKey);
      const open = button('', async () => {
        if (item.character) return navigate('书架', item.character);
        open.disabled = true;
        try { await editorial.openBook(item, dialog); } finally { open.disabled = false; }
      });
      open.className = 'fq-library-open';
      open.title = item.title;
      const cover = element('span', { class: 'fq-library-cover', text: item.title.slice(0, 1) });
      const url = item.character ? portrait(item.character.avatar) : book?.customCoverUrl || item.coverUrl;
      if (url) {
        const img = element('img', { src: url, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
        img.addEventListener('error', () => img.remove(), { once: true });
        cover.append(img);
      }
      const label = item.character ? item.title : item.title.replace(/^(.*?) - (\d{4}-\d\d-\d\d)@(\d\d)h(\d\d)m.*$/, '$1 · $2 $3:$4');
      open.append(cover, element('strong', { text: label }));
      const card = element('article', {}, [open]);
      if (!item.character) {
        const meta = [item.lastReadAt && shelfTime(item.lastReadAt), item.currentId != null ? `读至第 ${item.currentId} 层` : item.totalChapters ? `共 ${item.totalChapters} 层` : item.characterName].filter(Boolean);
        card.append(element('small', { text: meta.join(' · ') }));
        const star = button(book?.favorite ? '已收藏' : '收藏', () => {
          const book = saved.get(item.bookKey);
          if (book) editShelfBook(item.bookKey, x => ({ ...x, favorite: !x.favorite }));
          else upsertShelfBook({ ...item, favorite: true }, true, false);
          if (page === '收藏') return navigate(page);
          star.setAttribute('aria-pressed', String(!book?.favorite));
          star.textContent = book?.favorite ? '收藏' : '已收藏';
          saved.set(item.bookKey, { ...item, favorite: !book?.favorite });
        });
        star.setAttribute('aria-pressed', String(!!book?.favorite));
        card.append(star);
      }
      batch.append(card);
    }
    grid.append(batch);
    more.hidden = cursor >= matches.length;
  }
  dialog.body.addEventListener('scroll', () => {
    const body = dialog.body;
    if (!more.hidden && body.scrollHeight - body.scrollTop - body.clientHeight < 360) appendBatch();
  }, { passive: true });
  async function navigate(next, char = null) {
    const token = ++revision;
    page = next; selected = char; items = [];
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.textContent === page));
    more.hidden = true; grid.replaceChildren(); section.replaceChildren(); dialog.body.scrollTop = 0;
    search.value = ''; search.hidden = page === '我的';
    search.placeholder = char || page !== '书架' ? '搜索聊天记录' : '搜索角色';
    dialog.report('');
    if (page === '我的') {
      section.append(
        button('酒馆角色管理', () => editorial.openCharacters()),
        button('管理已上架的聊天', () => { if (!homepage) dialog.close(); editorial.openSavedShelf(); }),
        button('阅读设置', () => { if (!homepage) dialog.close(); editorial.expandTools(true); return r.openReadingPanel(false); }),
        button('展开酒馆顶栏', () => { if (!homepage) dialog.close(); editorial.expandTools(true); }),
        element('p', { text: '收藏的聊天会加入本机书架。取消收藏后仍保留在书架，可在管理中移出。' }),
      );
      return;
    }
    if (char) {
      section.append(button('‹ 全部角色', () => navigate('书架')), element('strong', { text: char.name }));
      dialog.report('正在读取聊天记录…');
      const id = r.host.context().characters.findIndex(c => c?.avatar === char.avatar);
      if (id < 0 || !r.host.core?.getPastCharacterChats) throw new Error('角色不存在或当前酒馆不支持读取记录。');
      let rows;
      try { rows = await r.host.core.getPastCharacterChats(id); }
      catch (error) {
        if (!dialog.signal.aborted && token === revision) dialog.report(error.message || '读取聊天记录失败');
        return;
      }
      if (dialog.signal.aborted || token !== revision) return;
      items = rows.filter(row => row?.file_name).map(row => {
        const book = makeBook(char, row.file_name.replace(/\.jsonl$/, ''));
        const record = r.state.records[book.bookKey];
        return { ...book, totalChapters: row.chat_items ?? row.message_count, currentId: record?.id, ratio: record?.ratio };
      });
    } else if (page === '书架') {
      const filter = button('酒馆收藏角色', () => {
        favoritesOnly = !favoritesOnly;
        filter.setAttribute('aria-pressed', String(favoritesOnly));
        render();
      });
      filter.setAttribute('aria-pressed', String(favoritesOnly));
      section.append(filter);
      items = characters().map(character => ({ character, title: character.name || '未命名角色' }));
    } else if (page === '收藏') {
      items = listShelfBooks().filter(book => book.favorite);
    } else {
      const history = new Map(listShelfBooks().filter(x => x.lastReadAt).map(x => [x.bookKey, x]));
      const cards = new Map(characters().map(c => [c.avatar, c]));
      for (const [key, record] of Object.entries(r.state.records)) {
        const split = key.indexOf(':', 5), character = cards.get(key.slice(5, split));
        const book = history.get(key) || (key.startsWith('char:') && character && makeBook(character, key.slice(split + 1)));
        if (book && record.updatedAt) history.set(key, { ...book, currentId: record.id, ratio: record.ratio, lastReadAt: record.updatedAt });
      }
      items = [...history.values()].sort((a,b) => b.lastReadAt - a.lastReadAt);
    }
    render();
  }
  search.addEventListener('input', render);
  for (const name of ['书架', '历史', '收藏', '我的']) tabs.append(button(name, () => navigate(name)));
  dialog.refreshCharacters = () => {
    if (page === '书架' && !selected) navigate(page).catch(error => dialog.report(error.message));
  };
  dialog.refreshCharacters();
  return dialog;
}
