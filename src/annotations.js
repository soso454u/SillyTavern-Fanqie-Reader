/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { openShareEditor } from './share-editor.js';

const nodeElement = node => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
function textRange(root, start, end) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node, offset = 0, first, last;
  while ((node = walker.nextNode())) {
    const next = offset + node.length;
    if (!first && start < next) first = [node, Math.max(0, start - offset)];
    if (end <= next) { last = [node, Math.max(0, end - offset)]; break; }
    offset = next;
  }
  if (!first || !last) return null;
  const range = document.createRange(); range.setStart(...first); range.setEnd(...last); return range;
}
export class ReaderAnnotations {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal; this.urls = new Set();
    const button = (action, text) => element('button', { type: 'button', 'data-selection-action': action, text });
    this.toolbar = element('div', { id: 'fq-selection-tools', hidden: '', role: 'toolbar', 'aria-label': '选中文字操作' }, [button('copy', '复制'), button('underline', '直线'), button('wave', '波浪线'), button('clear', '取消划线'), button('share', '分享选段'), button('chapter', '分享本章')]);
    document.body.append(this.toolbar);
    this.toolbar.addEventListener('pointerdown', event => event.preventDefault(), { signal });
    this.toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-selection-action]')?.dataset.selectionAction; if (!action || !this.selection) return;
      if (action === 'copy') navigator.clipboard.writeText(this.selection.quote).catch(() => this.reader.notice('复制失败，请使用系统复制菜单。'));
      if (action === 'underline') this.toggleUnderline('solid');
      if (action === 'wave') this.toggleUnderline('wavy');
      if (action === 'clear') this.toggleUnderline(null);
      if (action === 'share' || action === 'chapter') this.openShare(action === 'share');
    }, { signal });
    document.addEventListener('selectionchange', () => {
      clearTimeout(this.selectionTimer); this.selectionTimer = setTimeout(() => this.readSelection(), 140);
    }, { signal });
    const reposition = () => {
      if (this.toolbar.hidden || this.positionFrame) return;
      this.positionFrame = requestAnimationFrame(() => { this.positionFrame = 0; if (!signal.aborted) this.positionToolbar(); });
    };
    window.addEventListener('scroll', reposition, { signal, passive: true, capture: true });
    window.addEventListener('resize', reposition, { signal, passive: true });
    for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, reposition, { signal, passive: true });
    signal.addEventListener('abort', () => {
      clearTimeout(this.selectionTimer); cancelAnimationFrame(this.renderFrame); cancelAnimationFrame(this.positionFrame); this.toolbar.remove(); this.closeShare?.();
      CSS.highlights?.delete('fq-reader-underline'); CSS.highlights?.delete('fq-reader-wave'); this.clearFallback(); for (const url of this.urls) URL.revokeObjectURL(url);
    }, { once: true });
  }
  marks() { const key = this.reader.chatKey; return key && Object.hasOwn(this.reader.state.annotations, key) ? this.reader.state.annotations[key] : []; }
  readSelection() {
    const selection = window.getSelection();
    if (!this.reader.state.selectionTools || !selection?.rangeCount || selection.isCollapsed || this.dialog?.open) { this.toolbar.hidden = true; return; }
    const range = selection.getRangeAt(0), root = nodeElement(range.startContainer)?.closest('#chat > .mes .mes_text');
    if (!root || !root.contains(range.endContainer) || nodeElement(range.startContainer)?.closest('pre,code,button,textarea,input,select,script,style')) { this.toolbar.hidden = true; return; }
    const quote = range.toString(); if (!quote.trim() || quote.length > 10000) { this.toolbar.hidden = true; return; }
    const before = range.cloneRange(); before.selectNodeContents(root); before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length, id = Number(root.closest('.mes').getAttribute('mesid'));
    this.selection = { id, start, end: start + quote.length, quote, root, range: range.cloneRange() };
    const marked = this.marks().some(mark => mark.id === id && mark.start < start + quote.length && mark.end > start);
    this.toolbar.querySelector('[data-selection-action="clear"]').hidden = !marked;
    this.toolbar.hidden = false;
    this.positionToolbar();
  }
  positionToolbar() {
    const { root, range } = this.selection ?? {};
    if (!root?.isConnected || !range || range.collapsed || window.getSelection()?.isCollapsed !== false) { this.toolbar.hidden = true; return; }
    const viewport = window.visualViewport, inset = 8, gap = 12;
    const view = { left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0, width: viewport?.width ?? innerWidth, height: viewport?.height ?? innerHeight };
    const chat = this.reader.chat.getBoundingClientRect();
    const cut = this.reader.pager.active() ? parseFloat(getComputedStyle(this.reader.chat).getPropertyValue('--fq-page-clip')) || 0 : 0;
    const topEdge = Math.max(view.top + inset, chat.top), bottomEdge = Math.min(view.top + view.height - inset, chat.bottom - cut);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0 && rect.bottom > topEdge && rect.top < bottomEdge && rect.right > view.left && rect.left < view.left + view.width);
    if (!rects.length) { this.toolbar.hidden = true; return; }
    this.toolbar.style.setProperty('--fq-selection-max-width', `${Math.max(1, view.width - inset * 2)}px`);
    this.toolbar.style.setProperty('--fq-selection-max-height', `${Math.max(1, view.height - inset * 2)}px`);
    const box = this.toolbar.getBoundingClientRect(), first = rects[0], last = rects.at(-1);
    const popupTop = Math.max(view.top + inset, chat.top + 4), popupBottom = Math.min(view.top + view.height - inset, chat.bottom - 4);
    const above = Math.max(first.top, topEdge) - gap - box.height;
    const below = Math.min(last.bottom, bottomEdge) + gap;
    const placement = above >= popupTop ? 'above' : below + box.height <= popupBottom ? 'below' : first.top - popupTop >= popupBottom - last.bottom ? 'above' : 'below';
    const anchor = placement === 'above' ? first : last, center = (anchor.left + anchor.right) / 2;
    const x = Math.max(view.left + inset, Math.min(center - box.width / 2, view.left + view.width - box.width - inset));
    const y = Math.max(popupTop, Math.min(placement === 'above' ? above : below, popupBottom - box.height));
    this.toolbar.style.setProperty('--fq-selection-x', `${Math.round(x)}px`);
    this.toolbar.style.setProperty('--fq-selection-y', `${Math.round(y)}px`);
    this.toolbar.style.setProperty('--fq-selection-arrow', `${Math.max(12, Math.min(box.width - 12, center - x))}px`);
    this.toolbar.dataset.placement = placement;
  }
  toggleUnderline(style = 'solid') {
    const mark = this.selection; if (!mark || !this.reader.chatKey) return;
    const rows = this.marks(), overlaps = row => row.id === mark.id && row.start < mark.end && row.end > mark.start;
    const next = rows.filter(row => !overlaps(row));
    if (style) next.push({ id: mark.id, start: mark.start, end: mark.end, quote: mark.quote, style });
    if (next.length > 300) next.splice(0, next.length - 300);
    Object.defineProperty(this.reader.state.annotations, this.reader.chatKey, { value: next, enumerable: true, writable: true, configurable: true });
    const keys = Object.keys(this.reader.state.annotations); if (keys.length > 30) delete this.reader.state.annotations[keys[0]];
    this.reader.persist(); window.getSelection()?.removeAllRanges(); this.toolbar.hidden = true; this.render();
  }
  clearFallback() { for (const span of this.reader.chat.querySelectorAll('span[data-fq-underline]')) span.replaceWith(...span.childNodes); }
  render() {
    if (this.renderFrame || this.signal.aborted) return;
    this.renderFrame = requestAnimationFrame(() => {
      this.renderFrame = 0; if (this.signal.aborted) return;
      this.clearFallback(); const ranges = [];
      const messages = new Map([...this.reader.chat.querySelectorAll(':scope > .mes[mesid]')].map(node => [Number(node.getAttribute('mesid')), node]));
      for (const mark of this.marks()) {
        const message = messages.get(mark.id); if (!message || message.querySelector('.edit_textarea')) continue;
        const root = message.querySelector('.mes_text'); if (!root) continue;
        const text = root.textContent; let start = mark.start;
        if (text.slice(start, start + mark.quote.length) !== mark.quote) start = text.indexOf(mark.quote);
        if (start < 0) continue;
        const range = textRange(root, start, start + mark.quote.length); if (!range) continue;
        if (nodeElement(range.startContainer)?.closest('style,script,button,textarea,pre,code')) continue;
        ranges.push({ range, style: mark.style ?? 'solid' });
      }
      CSS.highlights?.delete('fq-reader-underline'); CSS.highlights?.delete('fq-reader-wave');
      {
        // 仅包裹文本节点，不替换卡片和它们的事件处理。
        for (const { range, style } of ranges.reverse()) {
          const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT), nodes = []; let node;
          if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) nodes.push(range.commonAncestorContainer);
          else while ((node = walker.nextNode())) if (range.intersectsNode(node)) nodes.push(node);
          for (const text of nodes.reverse()) {
            if (text.parentElement.closest('style,script,button,textarea,pre,code,[data-fq-underline]')) continue;
            const part = document.createRange(); part.setStart(text, text === range.startContainer ? range.startOffset : 0); part.setEnd(text, text === range.endContainer ? range.endOffset : text.length);
            if (part.collapsed) continue;
            const span = element('span', { 'data-fq-underline': style }); part.surroundContents(span);
          }
        }
      }
    });
  }
  story() { const c = this.reader.host.context(); return c.groups?.find(group => String(group.id) === String(c.groupId))?.name || c.characters?.[c.characterId]?.name || '故事摘记'; }
  openShare(useSelection = false) { return openShareEditor(this, useSelection); }
}
