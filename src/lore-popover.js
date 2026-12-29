/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { EDITORIAL_KEYS, readEditorialStore, saveEditorialStore, openEditorialDialog, editorialField, editorialButton } from './editorial-common.js';

export function getCustomLoreEntries(bookKey) { const list = readEditorialStore(EDITORIAL_KEYS.lore, {})[bookKey]; return (Array.isArray(list) ? list : []).filter(x => typeof x?.key === 'string' && typeof x.summary === 'string').slice(0, 200); }
export function saveCustomLoreEntry(bookKey, entry) {
  const key = String(entry.key || '').trim().slice(0, 40), summary = String(entry.summary || '').trim().slice(0, 4000);
  if (!bookKey || !key || !summary) throw new Error('请填写词条名称和内容，并先打开一个聊天。');
  const store = readEditorialStore(EDITORIAL_KEYS.lore, {}), list = getCustomLoreEntries(bookKey);
  if (list.length >= 200 && !list.some(x => x.key === key)) throw new Error('本书最多保存 200 个手动词条。');
  saveEditorialStore(EDITORIAL_KEYS.lore, { ...store, [bookKey]: [{ key, summary, category: '手动词条' }, ...list.filter(x => x.key !== key)] });
}
export function deleteCustomLoreEntry(bookKey, key) { const store = readEditorialStore(EDITORIAL_KEYS.lore, {}); saveEditorialStore(EDITORIAL_KEYS.lore, { ...store, [bookKey]: getCustomLoreEntries(bookKey).filter(x => x.key !== key) }); }
export async function collectLoreEntries(bookKey, context, { worldModule, onToast = () => {} } = {}) {
  const entries = new Map(), characters = context.characters || [];
  const group = context.groups?.find(x => String(x.id) === String(context.groupId));
  const cards = group ? characters.filter(x => group.members?.includes(x.avatar)) : [characters[context.characterId]].filter(Boolean);
  const names = new Set([context.chatMetadata?.world_info]);
  const add = item => {
    if (!item || item.disable || item.enabled === false || !item.content) return;
    const keys = Array.isArray(item.key) ? item.key : Array.isArray(item.keys) ? item.keys : String(item.key || '').split(',');
    for (const value of keys) { const key = String(value).trim(); if (key.length < 2 || key.length > 40 || entries.has(key)) continue; entries.set(key, { key, category: String(item.comment || '世界书').slice(0, 60), summary: String(item.content).slice(0, 4000) }); }
  };
  for (const card of cards) {
    const data = card.data || card, summary = [data.personality || card.personality, data.description || card.description].filter(Boolean).join('\n').slice(0, 4000);
    if (card.name && summary) entries.set(card.name, { key: card.name, category: '角色卡', summary });
    names.add(data.extensions?.world);
    for (const item of data.character_book?.entries || []) add(item);
    for (const name of worldModule?.world_info?.charLore?.find(x => x.name === card.avatar?.replace(/\.[^.]+$/, ''))?.extraBooks || []) names.add(name);
  }
  for (const name of worldModule?.selected_world_info || []) names.add(name);
  const load = context.loadWorldInfo || worldModule?.loadWorldInfo;
  let failed = false;
  if (typeof load === 'function') for (const name of [...names].filter(x => typeof x === 'string' && x).slice(0, 30)) {
    try { const data = await load(name); if (!data) { failed = true; continue; } for (const item of Object.values(data.entries || {})) add(item); }
    catch { failed = true; }
  }
  if (failed) onToast('部分关联世界书读取失败，已保留可用角色与手动词条。');
  for (const item of getCustomLoreEntries(bookKey)) entries.set(item.key, item);
  return [...entries.values()].slice(0, 500).sort((a,b) => b.key.length-a.key.length);
}
const escapeLoreRegExp = str => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const loreMatcherCache = new WeakMap();
const loreDelegatedHosts = new WeakMap();
function compileLoreMatcher(entries) {
  if (!Array.isArray(entries) || !entries.length) return null;
  const cached = loreMatcherCache.get(entries);
  if (cached && cached.length === entries.length) return cached;
  const map = new Map();
  for (const entry of entries) if (entry?.key && !map.has(entry.key)) map.set(entry.key, entry);
  if (!map.size) return null;
  const ordered = [...map.keys()].sort((a, b) => b.length - a.length);
  const compiled = { length: entries.length, regex: new RegExp(ordered.map(escapeLoreRegExp).join('|'), 'g'), map };
  loreMatcherCache.set(entries, compiled);
  return compiled;
}
function ensureLoreDelegation(host, map, signal, onToast) {
  const previous = loreDelegatedHosts.get(host);
  if (previous && previous.signal === signal) {
    previous.map = map;
    previous.onToast = onToast;
    return;
  }
  previous?.controller.abort();
  const controller = new AbortController();
  const state = { map, signal, onToast, controller };
  loreDelegatedHosts.set(host, state);
  const openTarget = event => {
    const span = event.target?.closest?.('span.fq-lore-term[data-fq-lore-key]');
    if (!span || !host.contains(span) || event.defaultPrevented) return;
    const entry = state.map.get(span.dataset.fqLoreKey);
    if (!entry || globalThis.getSelection?.()?.isCollapsed === false) return;
    event.stopPropagation();
    if (event.type === 'keydown') event.preventDefault();
    const dialog = openEditorialDialog({ id: 'fq-lore-dialog', title: `${entry.key} · ${entry.category}`, signal, onToast: state.onToast });
    dialog.body.append(element('p', { class: 'fq-lore-summary', text: entry.summary }));
  };
  host.addEventListener('click', openTarget, { signal: controller.signal });
  host.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') openTarget(e);
  }, { signal: controller.signal });
  signal?.addEventListener('abort', () => {
    controller.abort();
    if (loreDelegatedHosts.get(host) === state) loreDelegatedHosts.delete(host);
  }, { once: true });
}
export function clearLoreAnnotations(root) { root?.querySelectorAll('span[data-fq-lore-key]').forEach(span => { const parent = span.parentNode; span.replaceWith(...span.childNodes); parent?.normalize(); }); }
export function annotateLoreTerms(message, { entries = [], signal, onToast }) {
  if (signal?.aborted) return;
  const matcher = compileLoreMatcher(entries);
  if (!matcher) return;
  const { regex, map } = matcher;
  ensureLoreDelegation(message.closest?.('#chat') ?? message, map, signal, onToast);
  const seen = new Set(), paragraphs = message.querySelectorAll(':scope > .mes_block > .mes_text > p:not([class],[id],[style],[role],[onclick])');
  for (const p of paragraphs) {
    if (p.querySelector('a,input,textarea,iframe,details,pre,code,img,video,canvas,[onclick]')) continue;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement.closest('button,a,[data-fq-replaced],[data-fq-lore-key],[data-fq-underline],script,style,code') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; let node; while ((node = walker.nextNode())) nodes.push(node);
    for (const node of nodes) {
      const value = node.nodeValue;
      regex.lastIndex = 0;
      let match = regex.exec(value);
      if (!match) continue;
      let fragment = null, offset = 0;
      while (match) {
        const key = match[0];
        if (!seen.has(key)) {
          fragment ??= document.createDocumentFragment();
          if (match.index > offset) fragment.append(document.createTextNode(value.slice(offset, match.index)));
          fragment.append(element('span', { class: 'fq-lore-term', 'data-fq-lore-key': key, tabindex: '0', title: `查看「${key}」设定`, text: key }));
          seen.add(key);
          offset = match.index + key.length;
        }
        match = regex.exec(value);
      }
      if (fragment) {
        if (offset < value.length) fragment.append(document.createTextNode(value.slice(offset)));
        node.replaceWith(fragment);
      }
    }
  }
}
export function openLoreEditor({ bookKey, entries, initialKey = '', signal, onChanged, onToast }) {
  const dialog = openEditorialDialog({ id: 'fq-lore-editor', title: '人物与词条', signal, onToast });
  const name = element('input', { maxlength: '40', placeholder: '名称 / 关键词' }), summary = element('textarea', { maxlength: '4000', rows: '4', placeholder: '设定、关系或备忘' }), list = element('div');
  const preset = String(initialKey || '').trim().slice(0, 40);
  if (preset) {
    name.value = preset;
    const matched = getCustomLoreEntries(bookKey).find(item => item.key === preset) ?? entries.find(item => item.key === preset);
    if (matched?.summary) summary.value = matched.summary;
  }
  const render = () => {
    list.replaceChildren();
    for (const entry of getCustomLoreEntries(bookKey)) list.append(element('div', { class: 'fq-editorial-row' }, [element('span', { text: entry.key }), editorialButton('编辑', () => { name.value = entry.key; summary.value = entry.summary; }), editorialButton('删除', () => dialog.run(() => { deleteCustomLoreEntry(bookKey, entry.key); render(); onChanged(); }))]));
  };
  const source = element('details', {}, [element('summary', { text: `已读取的角色 / 世界书词条（${entries.length}）` })]);
  for (const entry of entries) source.append(editorialButton(entry.key, () => { name.value = entry.key; summary.value = entry.summary; }));
  dialog.body.append(element('p', { class: 'fq-note', text: '开启人物小卡后，每章只标注首次出现；角色与已关联世界书只读。手动词条优先，可能包含设定剧透。' }), editorialField('名称', name), editorialField('内容', summary), editorialButton('保存 / 覆盖本书词条', () => dialog.run(() => { saveCustomLoreEntry(bookKey, { key: name.value, summary: summary.value }); name.value = summary.value = ''; render(); onChanged('save'); })), list, source); render();
  if (preset) queueMicrotask(() => summary.focus({ preventScroll: true }));
}
