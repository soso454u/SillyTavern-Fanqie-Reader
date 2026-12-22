/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element, fitReaderOverlay, bindReaderModal, dismissOverlay } from './ui.js';

export const EDITORIAL_KEYS = { shelf: 'fq_v23_bookshelf_v1', shelfTags: 'fq_shelf_tags_v1', lore: 'fq_v23_custom_lore_v1', replacer: 'fq_v23_text_replacer_v1', epigraphs: 'fq_v23_volume_epigraphs_v1' };
export function readEditorialStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? structuredClone(fallback); }
  catch { return structuredClone(fallback); }
}
export function saveEditorialStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { throw new Error('保存失败：本机存储空间不足或不可用，请先备份阅读数据。'); }
}
export function exportEditorialData() {
  return Object.fromEntries(Object.entries(EDITORIAL_KEYS).map(([name, key]) => [name, readEditorialStore(key, name === 'shelf' ? [] : {})]));
}
export function importEditorialData(data) {
  if (!data || typeof data !== 'object') return;
  // 合并同格式本机数据，已有项目优先；不触碰其他 localStorage 键。
  for (const [name, key] of Object.entries(EDITORIAL_KEYS)) {
    const incoming = data[name]; if (!incoming || typeof incoming !== 'object') continue;
    const existing = readEditorialStore(key, name === 'shelf' ? [] : {});
    if (name === 'shelf') {
      if (Array.isArray(incoming)) saveEditorialStore(key, [...new Map([...incoming, ...(Array.isArray(existing) ? existing : [])].filter(x => typeof x?.bookKey === 'string').map(x => [x.bookKey, x])).values()].slice(-500));
    } else if (name === 'replacer') {
      const merge = (a = [], b = []) => [...new Map([...a, ...b].filter(x => x && typeof x.id === 'string' && typeof x.find === 'string').map(x => [x.id, x])).values()].slice(-200);
      const books = { ...(incoming.books || {}), ...(existing.books || {}) };
      for (const key of new Set([...Object.keys(incoming.books || {}), ...Object.keys(existing.books || {})])) Object.defineProperty(books, key, { value: merge(Array.isArray(incoming.books?.[key]) ? incoming.books[key] : [], Array.isArray(existing.books?.[key]) ? existing.books[key] : []), enumerable: true, configurable: true, writable: true });
      saveEditorialStore(key, { global: merge(Array.isArray(incoming.global) ? incoming.global : [], Array.isArray(existing.global) ? existing.global : []), books });
    } else if (!Array.isArray(incoming)) saveEditorialStore(key, { ...incoming, ...existing });
  }
}
const editorialDialogs = new Map();
export function openEditorialDialog({ id, title, signal, page = false, onToast = () => {} }) {
  editorialDialogs.get(id)?.();
  const controller = new AbortController(), prior = document.activeElement;
  const overlay = element('div', { id, class: 'fq-ebook-overlay fq-editorial-overlay' });
  const card = element('section', { class: 'fq-ebook-card fq-editorial-card', ...(page ? { role: 'main' } : { role: 'dialog', 'aria-modal': 'true' }), 'aria-label': title });
  const closeButton = element('button', { type: 'button', class: 'fq-button fq-dialog-close', text: '关闭' });
  const body = element('div', { class: 'fq-editorial-body' });
  let restoreViewport = () => {}, releaseModal = () => {};
  const close = () => { restoreViewport(); releaseModal(); signal?.removeEventListener('abort', close); controller.abort(); if (page || id === 'fq-library-home') overlay.remove(); else dismissOverlay(overlay, signal); if (editorialDialogs.get(id) === close) editorialDialogs.delete(id); if (prior?.isConnected) prior.focus({ preventScroll: true }); };
  editorialDialogs.set(id, close);
  if (!page) closeButton.addEventListener('click', close);
  if (!page) overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  if (!page) overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const all = [...card.querySelectorAll('button,input,textarea,select,[tabindex="0"]')].filter(x => !x.disabled && x.getClientRects().length);
      if (e.shiftKey && document.activeElement === all[0]) { e.preventDefault(); all.at(-1)?.focus(); }
      else if (!e.shiftKey && document.activeElement === all.at(-1)) { e.preventDefault(); all[0]?.focus(); }
    }
  });
  card.append(element('div', { class: 'fq-ebook-head' }, [element('strong', { text: title }), closeButton]), body); overlay.append(card);
  document.body.append(overlay); restoreViewport = fitReaderOverlay(overlay, controller.signal);
  if (!page) releaseModal = bindReaderModal(overlay, close, controller.signal, { escape: false });
  signal?.addEventListener('abort', close, { once: true }); if (signal?.aborted) close(); else if (!page) closeButton.focus({ preventScroll: true });
  return { overlay, card, body, close, page, signal: controller.signal, run: task => Promise.resolve().then(task).catch(error => { if (!controller.signal.aborted) onToast(error.message || '操作失败'); }) };
}
export function editorialField(label, control) { return element('label', { class: 'fq-editorial-field' }, [element('span', { text: label }), control]); }
export function editorialButton(text, click) { const b = element('button', { type: 'button', class: 'fq-button', text }); b.addEventListener('click', click); return b; }
