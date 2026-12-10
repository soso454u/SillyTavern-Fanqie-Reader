/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { EDITORIAL_KEYS, readEditorialStore, saveEditorialStore, openEditorialDialog, editorialField, editorialButton } from './editorial-common.js';

export function getVolumeEpigraph(bookKey, volumeName) { const value = readEditorialStore(EDITORIAL_KEYS.epigraphs, {})[`${bookKey}::${volumeName}`]; return typeof value === 'string' ? value : ''; }
export function setVolumeEpigraph(bookKey, volumeName, text) { const store = readEditorialStore(EDITORIAL_KEYS.epigraphs, {}); saveEditorialStore(EDITORIAL_KEYS.epigraphs, { ...store, [`${bookKey}::${volumeName}`]: String(text).trim().slice(0, 1000) }); }
export function clearVolumeFrontispieces(root) { root?.querySelectorAll('.fq-volume-frontispiece').forEach(x => x.remove()); }
export function mountVolumeFrontispieces(message, { bookKey, titles, signal, onToast, onLayout }) {
  const id = Number(message.getAttribute('mesid')), volume = titles?.[id]?.tag?.trim();
  const first = volume && Object.keys(titles).filter(key => Number(key) <= id && titles[key]?.tag?.trim() === volume).every(key => Number(key) === id);
  const existing = message.querySelector('.fq-volume-frontispiece');
  if (!first) { existing?.remove(); return; }
  if (existing?.dataset.volume === volume) return;
  existing?.remove();
  const page = element('section', { class: 'fq-volume-frontispiece', 'data-volume': volume, 'data-fq-ignore-copy': '1' });
  const epigraph = editorialButton(getVolumeEpigraph(bookKey, volume) || '添加本卷卷首语', () => {
    const dialog = openEditorialDialog({ id: 'fq-epigraph-dialog', title: `卷首语 · ${volume}`, signal, onToast });
    const input = element('textarea', { rows: '4', maxlength: '1000' }); input.value = getVolumeEpigraph(bookKey, volume);
    dialog.body.append(editorialField('卷首语', input), editorialButton('保存', () => dialog.run(() => { setVolumeEpigraph(bookKey, volume, input.value); epigraph.textContent = input.value.trim() || '添加本卷卷首语'; dialog.close(); onLayout(); })));
  });
  page.append(element('small', { text: 'VOLUME' }), element('h2', { text: volume }), epigraph);
  // 放在正文外、当前楼层内：沿用楼层翻页，不改变正文偏移或在 #chat 插入伪楼层。
  const text = message.querySelector(':scope > .mes_block > .mes_text'); text?.before(page);
}
