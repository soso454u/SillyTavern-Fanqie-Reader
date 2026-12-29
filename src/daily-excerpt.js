/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { editorialButton } from './editorial-common.js';

const EXCERPT_MIN_LENGTH = 6;

export function resolveExcerptBook(bookKey, { books = [], characters = [], groups = [] } = {}) {
  const key = String(bookKey ?? ''), split = key.indexOf(':', key.startsWith('group:') ? 6 : 5);
  const saved = books.find(book => book?.bookKey === key);
  const group = key.startsWith('group:') ? groups.find(item => String(item?.id) === key.slice(6, split)) : null;
  const card = key.startsWith('char:') ? characters.find(item => item?.avatar === key.slice(5, split)) : null;
  const file = key.slice(split + 1), name = group?.name || card?.name || saved?.characterName || '';
  const book = file && split > 0 && (group || card)
    ? { ...saved, bookKey: key, title: saved?.title || file, characterName: name, chatFile: file, avatar: card?.avatar ?? '', groupId: group?.id ?? null }
    : null;
  return { book, name, avatar: card?.avatar ?? '' };
}

// 汇总划线和手账摘录。段评是书友的话，不当作原文摘录。
export function collectExcerpts({ chats = {}, notebook = [], books = [], characters = [], groups = [] } = {}) {
  const sources = new Map();
  const sourceOf = bookKey => {
    if (sources.has(bookKey)) return sources.get(bookKey);
    const source = resolveExcerptBook(bookKey, { books, characters, groups });
    sources.set(bookKey, source);
    return source;
  };
  const found = new Map();
  const add = (bookKey, mesId, text, note, fallback = '') => {
    const id = Number(mesId), quote = String(text ?? '').trim();
    if (quote.length < EXCERPT_MIN_LENGTH || !Number.isSafeInteger(id) || id < 0) return;
    const key = `${bookKey}\u0001${id}\u0001${quote}`, old = found.get(key);
    if (old) { old.note ||= note || ''; return; }
    const source = sourceOf(bookKey);
    found.set(key, { key, bookKey, mesId: id, text: quote, note: note || '', book: source.book, name: source.name || fallback || '故事摘记', avatar: source.avatar });
  };
  for (const [bookKey, entry] of Object.entries(chats)) {
    for (const mark of entry?.annotations ?? []) add(bookKey, mark.id, mark.quote, mark.note);
  }
  for (const item of notebook) if (item.kind !== 'comment') add(item.bookKey, item.mesId, item.text, item.note, item.character);
  return [...found.values()];
}

// 按「日期 + 摘录」取序，同一天始终是同一条，新增摘录也不会打乱当天顺序。
export function dailyExcerptOrder(list, day) {
  const score = key => {
    let hash = 2166136261;
    for (const char of `${key}\u0001${day}`) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
    // FNV 尾部差异扩散不足，再混合一次，避免相邻日期总排出相近的顺序。
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507) >>> 0;
    return (hash ^ (hash >>> 13)) >>> 0;
  };
  return list.map(item => [score(item.key), item]).sort((a, b) => a[0] - b[0] || (a[1].key < b[1].key ? -1 : 1)).map(([, item]) => item);
}

export function mountDailyExcerpt({ load, onOpen, onShare, run, signal }) {
  const host = element('div', { class: 'fq-daily-slot' });
  let order = [], current = null, token = 0;
  const show = item => {
    current = item;
    if (!item) { host.replaceChildren(); return; }
    const text = element('blockquote', { class: 'fq-daily-text', text: item.text });
    const actions = element('div', { class: 'fq-daily-actions' });
    const action = (label, task) => {
      const button = editorialButton(label, () => run(async () => {
        button.disabled = true;
        try { await task(); } finally { button.disabled = false; }
      }));
      actions.append(button);
      return button;
    };
    if (order.length > 1) {
      const next = action('换一条', () => {
        show(order[(order.findIndex(entry => entry.key === current.key) + 1) % order.length]);
        host.querySelector('[data-daily-next]').focus({ preventScroll: true });
      });
      next.dataset.dailyNext = '';
    }
    action('做分享图', () => onShare(item));
    if (item.book) action('看原文', () => onOpen(item));
    host.replaceChildren(element('section', { class: 'fq-daily', 'aria-label': '今日摘录' }, [
      element('small', { class: 'fq-daily-label', text: '今日摘录' }),
      text,
      ...(item.note ? [element('p', { class: 'fq-daily-note', text: `批注：${item.note}` })] : []),
      element('div', { class: 'fq-daily-foot' }, [element('span', { class: 'fq-daily-source', text: `${item.name} · 第 ${item.mesId} 章` }), actions]),
    ]));
  };
  const refresh = async () => {
    const mine = ++token, now = new Date();
    const list = await load().catch(() => []);
    if (signal.aborted || mine !== token) return;
    order = dailyExcerptOrder(list, `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`);
    const kept = current && order.find(entry => entry.key === current.key);
    show(kept ?? order[0] ?? null);
  };
  return { host, refresh };
}
