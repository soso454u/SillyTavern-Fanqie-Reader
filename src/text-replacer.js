/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { EDITORIAL_KEYS, readEditorialStore, saveEditorialStore, openEditorialDialog, editorialField, editorialButton } from './editorial-common.js';

export function getReplacementRules(bookKey) {
  const store = readEditorialStore(EDITORIAL_KEYS.replacer, { global: [], books: {} });
  return [...(bookKey && Array.isArray(store.books?.[bookKey]) ? store.books[bookKey] : []), ...(Array.isArray(store.global) ? store.global : [])].filter(x => typeof x?.find === 'string' && x.find && x.enabled !== false && !x.isRegex).slice(0, 200);
}
export function addReplacementRule({ bookKey, find, replace, scope }) {
  if (!find) throw new Error('请填写原词。');
  if (!bookKey && scope !== 'global') throw new Error('请先打开聊天。');
  const store = readEditorialStore(EDITORIAL_KEYS.replacer, { global: [], books: {} }), rules = getReplacementRules(bookKey);
  if (rules.length >= 200) throw new Error('当前可用替换规则已达 200 条。');
  const rule = { id: crypto.randomUUID(), find: String(find).slice(0, 100), replace: String(replace || '').slice(0, 200), scope: scope === 'global' ? 'global' : 'book', enabled: true };
  if (rule.scope === 'global') store.global = [rule, ...(Array.isArray(store.global) ? store.global : [])];
  else store.books = { ...store.books, [bookKey]: [rule, ...(bookKey && Array.isArray(store.books?.[bookKey]) ? store.books[bookKey] : [])] };
  saveEditorialStore(EDITORIAL_KEYS.replacer, store);
}
export function deleteReplacementRule(id, bookKey) {
  const store = readEditorialStore(EDITORIAL_KEYS.replacer, { global: [], books: {} });
  store.global = (Array.isArray(store.global) ? store.global : []).filter(x => x.id !== id);
  if (bookKey) store.books = { ...store.books, [bookKey]: (Array.isArray(store.books?.[bookKey]) ? store.books[bookKey] : []).filter(x => x.id !== id) };
  saveEditorialStore(EDITORIAL_KEYS.replacer, store);
}
const escapeReplaceRegExp = str => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 同一轮正文同步共用同一份规则，换书或编辑后会取得新数组。
const replaceRuleCache = new WeakMap();
export function compileReplacementMatcher(rules) {
  if (!Array.isArray(rules) || !rules.length) return null;
  if (replaceRuleCache.has(rules)) return replaceRuleCache.get(rules);
  const valid = rules.filter(r => typeof r?.find === 'string' && r.find && r.enabled !== false && !r.isRegex);
  if (!valid.length) return null;
  const map = new Map();
  // getReplacementRules 中本书规则排在全局规则前，同名原词保留首次出现。
  for (const rule of valid) if (!map.has(rule.find)) map.set(rule.find, rule);
  const ordered = [...map.keys()].sort((a, b) => b.length - a.length);
  const matcher = { regex: new RegExp(ordered.map(escapeReplaceRegExp).join('|'), 'g'), map };
  replaceRuleCache.set(rules, matcher);
  return matcher;
}
export function restoreReplacedText(root) {
  if (!root) return;
  const parents = new Set();
  root.querySelectorAll('span[data-fq-replaced]').forEach(span => {
    if (span.parentNode) parents.add(span.parentNode);
    // 仅还原仍保持本插件显示值的节点；宿主或其他扩展之后改过的文本不覆盖。
    if (span.textContent === span.dataset.fqReplacement) span.replaceWith(document.createTextNode(span.dataset.fqOriginal));
    else span.replaceWith(...span.childNodes);
  });
  for (const parent of parents) parent.normalize?.();
}
export function originalReadingText(root) {
  if (!root) return '';
  if (!root.querySelector('[data-fq-replaced]')) return root.textContent;
  const copy = root.cloneNode(true);
  for (const span of copy.querySelectorAll('[data-fq-replaced]')) if (span.textContent === span.dataset.fqReplacement) span.textContent = span.dataset.fqOriginal;
  return copy.textContent;
}
export function applyTextReplacements(message, rules) {
  const matcher = compileReplacementMatcher(rules);
  if (!matcher) return;
  const { regex, map } = matcher;
  for (const p of message.querySelectorAll(':scope > .mes_block > .mes_text > p:not([class],[id],[style],[role],[onclick])')) {
    if (p.querySelector('a,input,textarea,iframe,details,pre,code,img,video,canvas,[onclick]')) continue;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('button,a,[data-fq-replaced],[data-fq-lore-key],[data-fq-underline],script,style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; let node; while ((node = walker.nextNode())) nodes.push(node);
    for (const node of nodes) {
      const text = node.nodeValue;
      regex.lastIndex = 0;
      let match = regex.exec(text);
      if (!match) continue;
      const frag = document.createDocumentFragment();
      let offset = 0;
      while (match) {
        const rule = map.get(match[0]);
        if (match.index > offset) frag.append(document.createTextNode(text.slice(offset, match.index)));
        frag.append(element('span', { 'data-fq-replaced': '1', 'data-fq-original': rule.find, 'data-fq-replacement': String(rule.replace || ''), text: String(rule.replace || '') }));
        offset = match.index + match[0].length;
        match = regex.exec(text);
      }
      if (offset < text.length) frag.append(document.createTextNode(text.slice(offset)));
      node.replaceWith(frag);
    }
  }
}
// 将选择范围换算回原文后再还原显示，确保不同长度替换不会污染划线偏移。
export function restoreReplacementSelection(selection, root) {
  if (!selection?.rangeCount || !root?.querySelector('[data-fq-replaced]')) return false;
  const range = selection.getRangeAt(0); if (!root.contains(range.endContainer)) return false;
  const offset = (node, index) => { const before = range.cloneRange(); before.selectNodeContents(root); before.setEnd(node, index); return before.toString().length; };
  const spans = [...root.querySelectorAll('[data-fq-replaced]')].map(span => { const before = document.createRange(); before.selectNodeContents(root); before.setEndBefore(span); return { start: before.toString().length, length: span.textContent.length, original: span.dataset.fqOriginal.length }; });
  const map = (value, end) => {
    let delta = 0;
    for (const span of spans) {
      if (value < span.start) break;
      if (value < span.start + span.length) return span.start + delta + (end && value > span.start ? span.original : 0);
      delta += span.original - span.length;
    }
    return value + delta;
  };
  const start = map(offset(range.startContainer, range.startOffset), false), end = map(offset(range.endContainer, range.endOffset), true);
  restoreReplacedText(root);
  const restored = document.createRange(), walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node, at = 0, began = false, ended = false;
  while ((node = walker.nextNode())) {
    if (!began && start <= at + node.length) { restored.setStart(node, Math.max(0, start-at)); began = true; }
    if (end <= at + node.length) { restored.setEnd(node, Math.max(0, end-at)); ended = true; break; }
    at += node.length;
  }
  if (began && ended) { selection.removeAllRanges(); selection.addRange(restored); }
  return true;
}
export function openReplacerDialog({ bookKey, initialFind = '', signal, onChanged, onToast }) {
  const dialog = openEditorialDialog({ id: 'fq-replacer-dialog', title: '阅读替换词典', signal, onToast });
  const find = element('input', { maxlength: '100' }), replace = element('input', { maxlength: '200' }), scope = element('select', {}, [element('option', { value: 'book', text: '仅本书' }), element('option', { value: 'global', text: '全局' })]), list = element('div');
  const preset = String(initialFind || '').trim().slice(0, 100);
  if (preset) find.value = preset;
  if (!bookKey) {
    scope.options[0].remove();
    dialog.body.append(element('p', { class: 'fq-note', text: '当前未打开聊天，只显示全局规则。打开聊天后可设置「仅本书」。' }));
  }
  const render = () => {
    list.replaceChildren();
    for (const rule of getReplacementRules(bookKey)) list.append(element('div', { class: 'fq-editorial-row' }, [element('span', { text: `「${rule.find}」 → 「${rule.replace || '隐藏'}」 · ${rule.scope === 'global' ? '全局' : '本书'}` }), editorialButton('删除', () => dialog.run(() => { deleteReplacementRule(rule.id, bookKey); render(); onChanged(); }))]));
  };
  dialog.body.append(element('p', { class: 'fq-note', text: '开启阅读替换后仅改变普通正文显示，不改原始聊天。按原词精确匹配，留空替换值可隐藏原词。选择文字或进入划线/编辑时恢复原文；已有划线章节保留原文。' }), editorialField('原词', find), editorialField('替换为', replace), editorialField('适用范围', scope), editorialButton('添加', () => dialog.run(() => { addReplacementRule({ bookKey, find: find.value, replace: replace.value, scope: scope.value }); find.value = replace.value = ''; render(); onChanged('save'); })), list); render();
  if (preset) queueMicrotask(() => replace.focus({ preventScroll: true }));
}
