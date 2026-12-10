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
export function clearLoreAnnotations(root) { root?.querySelectorAll('span[data-fq-lore-key]').forEach(span => { const parent = span.parentNode; span.replaceWith(...span.childNodes); parent?.normalize(); }); }
export function annotateLoreTerms(message, { entries = [], signal, onToast }) {
  const seen = new Set(), paragraphs = message.querySelectorAll(':scope > .mes_block > .mes_text > p:not([class],[id],[style],[role],[onclick])');
  for (const p of paragraphs) {
    if (p.querySelector('a,input,textarea,iframe,details,pre,code,img,video,canvas,[onclick]')) continue;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: node => node.parentElement.closest('button,a,[data-fq-replaced],[data-fq-lore-key],[data-fq-underline],script,style,code') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; let node; while ((node = walker.nextNode())) nodes.push(node);
    for (const node of nodes) {
      const value = node.nodeValue, fragment = document.createDocumentFragment(); let offset = 0, changed = false;
      while (offset < value.length) {
        let match, start = value.length;
        for (const entry of entries) { if (seen.has(entry.key)) continue; const index = value.indexOf(entry.key, offset); if (index >= 0 && index < start) { start = index; match = entry; } }
        if (!match) break;
        fragment.append(document.createTextNode(value.slice(offset, start)));
        const span = element('span', { class: 'fq-lore-term', 'data-fq-lore-key': match.key, tabindex: '0', title: `查看「${match.key}」设定`, text: match.key });
        const open = () => { if (!window.getSelection()?.isCollapsed) return; const dialog = openEditorialDialog({ id: 'fq-lore-dialog', title: `${match.key} · ${match.category}`, signal, onToast }); dialog.body.append(element('p', { class: 'fq-lore-summary', text: match.summary })); };
        span.addEventListener('click', e => { e.stopPropagation(); if (!e.defaultPrevented) open(); });
        span.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); open(); } });
        fragment.append(span); seen.add(match.key); offset = start + match.key.length; changed = true;
      }
      if (changed) { fragment.append(document.createTextNode(value.slice(offset))); node.replaceWith(fragment); }
    }
  }
}
export function openLoreEditor({ bookKey, entries, signal, onChanged, onToast }) {
  const dialog = openEditorialDialog({ id: 'fq-lore-editor', title: '人物与词条', signal, onToast });
  const name = element('input', { maxlength: '40', placeholder: '名称 / 关键词' }), summary = element('textarea', { maxlength: '4000', rows: '4', placeholder: '设定、关系或备忘' }), list = element('div');
  const render = () => {
    list.replaceChildren();
    for (const entry of getCustomLoreEntries(bookKey)) list.append(element('div', { class: 'fq-editorial-row' }, [element('span', { text: entry.key }), editorialButton('编辑', () => { name.value = entry.key; summary.value = entry.summary; }), editorialButton('删除', () => dialog.run(() => { deleteCustomLoreEntry(bookKey, entry.key); render(); onChanged(); }))]));
  };
  const source = element('details', {}, [element('summary', { text: `已读取的角色 / 世界书词条（${entries.length}）` })]);
  for (const entry of entries) source.append(editorialButton(entry.key, () => { name.value = entry.key; summary.value = entry.summary; }));
  dialog.body.append(element('p', { class: 'fq-note', text: '开启人物小卡后，每章只标注首次出现；角色与已关联世界书只读。手动词条优先，可能包含设定剧透。' }), editorialField('名称', name), editorialField('内容', summary), editorialButton('保存 / 覆盖本书词条', () => dialog.run(() => { saveCustomLoreEntry(bookKey, { key: name.value, summary: summary.value }); name.value = summary.value = ''; render(); onChanged(); })), list, source); render();
}
