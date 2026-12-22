/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element, bindReaderModal, fitReaderOverlay, dismissOverlay } from './ui.js';

// 快捷指令只列出已有操作；每条指令的 run 由调用方提供，面板本身不改配置。
let closeCommandPalette = null;
function paletteScore(command, query) {
  if (!query) return 1;
  const label = command.label.toLowerCase(), haystack = `${label} ${command.group ?? ''} ${command.keywords ?? ''}`.toLowerCase();
  if (label.startsWith(query)) return 100 - label.length / 100;
  if (label.includes(query)) return 80 - label.indexOf(query);
  if (haystack.includes(query)) return 50;
  // 允许跳字匹配，例如「导电」找到「导出电子书」。
  let index = 0;
  for (const char of query) { index = haystack.indexOf(char, index); if (index < 0) return 0; index++; }
  return 10;
}
export function isCommandPaletteOpen() { return !!closeCommandPalette; }
export function openCommandPalette({ commands, signal, onError = () => {} }) {
  if (closeCommandPalette) { closeCommandPalette(); return; }
  if (signal?.aborted) return;
  const overlay = element('div', { id: 'fq-command-palette', class: 'fq-ebook-overlay fq-palette-overlay' });
  const input = element('input', { type: 'search', class: 'fq-palette-input', placeholder: '搜索指令：目录、夜间、备份、方案…', 'aria-label': '搜索快捷指令', role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': 'fq-palette-list', 'aria-expanded': 'true', autocomplete: 'off', enterkeyhint: 'go' });
  const list = element('div', { id: 'fq-palette-list', class: 'fq-palette-list', role: 'listbox', 'aria-label': '快捷指令' });
  const empty = element('p', { class: 'fq-palette-empty', role: 'status', hidden: '', text: '没有匹配的指令。' });
  const card = element('section', { class: 'fq-ebook-card fq-palette-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': '快捷指令' }, [
    element('div', { class: 'fq-palette-head' }, [input]), list, empty,
    element('p', { class: 'fq-palette-hint', 'aria-hidden': 'true', text: '↑↓ 选择 · Enter 执行 · Esc 关闭 · 启用桌面快捷键后可用 Alt+K 打开' }),
  ]);
  overlay.append(card);
  let visible = [], active = 0, release = () => {}, restoreViewport = () => {};
  const close = () => {
    if (closeCommandPalette !== close) return;
    closeCommandPalette = null; release(); restoreViewport(); signal?.removeEventListener('abort', close); dismissOverlay(overlay, signal);
  };
  const run = command => {
    if (!command || command.disabled) return;
    close();
    try { Promise.resolve(command.run()).catch(error => onError(error)); } catch (error) { onError(error); }
  };
  const highlight = index => {
    if (!visible.length) { input.removeAttribute('aria-activedescendant'); return; }
    active = (index + visible.length) % visible.length;
    for (const [i, node] of [...list.children].entries()) node.setAttribute('aria-selected', String(i === active));
    const node = list.children[active];
    input.setAttribute('aria-activedescendant', node.id); node.scrollIntoView?.({ block: 'nearest' });
  };
  const render = () => {
    const query = input.value.trim().toLowerCase();
    visible = commands.map((command, order) => ({ command, order, score: paletteScore(command, query) })).filter(x => x.score > 0)
      .sort((a, b) => query ? b.score - a.score || a.order - b.order : a.order - b.order).map(x => x.command);
    list.replaceChildren(...visible.map((command, i) => element('div', { id: `fq-palette-option-${i}`, class: 'fq-palette-option', role: 'option', 'aria-selected': 'false', 'aria-disabled': String(!!command.disabled), 'data-index': String(i) }, [
      element('span', { class: 'fq-palette-label', text: command.label }),
      element('small', { text: command.disabled ? command.disabled : command.hint ?? command.group ?? '' }),
    ])));
    empty.hidden = visible.length > 0;
    highlight(0);
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); highlight(active + (event.key === 'ArrowDown' ? 1 : -1)); }
    else if (event.key === 'Home' && !input.value) { event.preventDefault(); highlight(0); }
    else if (event.key === 'End' && !input.value) { event.preventDefault(); highlight(visible.length - 1); }
    else if (event.key === 'Enter') { event.preventDefault(); run(visible[active]); }
    else if (event.key === 'Tab') event.preventDefault();
  });
  list.addEventListener('pointermove', event => { const option = event.target.closest('[data-index]'); if (option && Number(option.dataset.index) !== active) highlight(Number(option.dataset.index)); });
  list.addEventListener('click', event => { const option = event.target.closest('[data-index]'); if (option) run(visible[Number(option.dataset.index)]); });
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
  closeCommandPalette = close;
  release = bindReaderModal(overlay, close, signal);
  signal?.addEventListener('abort', close, { once: true });
  document.body.append(overlay); restoreViewport = fitReaderOverlay(overlay, signal);
  render(); input.focus({ preventScroll: true });
  return close;
}
