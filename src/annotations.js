/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { openShareEditor } from './share-editor.js';

const emptyMarks = Object.freeze([]);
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
    this.reader = reader; this.signal = signal; this.urls = new Set(); this.cache = new Map(); this.pending = new Set(); this.markIndex = new Map();
    // 仅观察消息正文及楼层结构；自身包裹文本时暂停观察，避免与其他扩展互相触发。
    this.observer = new MutationObserver(records => this.changed(records));
    this.observe();
    const button = (action, text) => element('button', { type: 'button', 'data-selection-action': action, text });
    this.toolbar = element('div', { id: 'fq-selection-tools', hidden: '', role: 'toolbar', 'aria-label': '选中文字操作' }, [button('copy', '复制'), button('underline', '直线'), button('wave', '波浪线'), button('clear', '取消划线'), button('share', '分享选段'), button('chapter', '分享本章')]);
    document.body.append(this.toolbar);
    let pressedSelection = null;
    this.toolbar.addEventListener('pointerdown', event => {
      event.preventDefault();
      pressedSelection = this.selectionRange() ?? this.selection;
    }, { signal });
    this.toolbar.addEventListener('pointercancel', () => { pressedSelection = null; }, { signal });
    this.toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-selection-action]')?.dataset.selectionAction;
      const selected = (event.detail ? pressedSelection : null) ?? this.selection;
      pressedSelection = null;
      if (!action || !selected?.root.isConnected || !this.reader.state.selectionTools) return;
      if (action === 'copy') navigator.clipboard.writeText(selected.quote).catch(() => this.reader.notice('复制失败，请使用系统复制菜单。'));
      if (action === 'underline') this.toggleUnderline('solid', selected);
      if (action === 'wave') this.toggleUnderline('wavy', selected);
      if (action === 'clear') this.toggleUnderline(null, selected);
      if (action === 'share' || action === 'chapter') this.openShare(action === 'share', { selection: selected }).catch(error => this.reader.notice(error.message));
    }, { signal });
    const queueSelection = () => {
      if (this.selectionFrame) return;
      this.selectionFrame = requestAnimationFrame(() => {
        this.selectionFrame = 0;
        if (!signal.aborted) this.readSelection();
      });
    };
    document.addEventListener('selectionchange', queueSelection, { signal });
    reader.chat.addEventListener('pointerup', queueSelection, { signal, passive: true, capture: true });
    const finishNativeSelection = () => {
      queueSelection();
      // iOS 可能在长按或拖动选区手柄结束后才把选区同步给页面。
      clearTimeout(this.selectionTimer);
      this.selectionTimer = setTimeout(queueSelection, 220);
    };
    for (const type of ['touchend', 'touchcancel', 'contextmenu']) {
      reader.chat.addEventListener(type, finishNativeSelection, { signal, passive: true, capture: true });
    }
    const reposition = () => {
      if (!this.selection || this.positionFrame) return;
      this.positionFrame = requestAnimationFrame(() => { this.positionFrame = 0; if (!signal.aborted) this.positionToolbar(); });
    };
    window.addEventListener('scroll', reposition, { signal, passive: true, capture: true });
    window.addEventListener('resize', reposition, { signal, passive: true });
    for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, reposition, { signal, passive: true });
    signal.addEventListener('abort', () => {
      this.observer.disconnect(); clearTimeout(this.selectionTimer); cancelAnimationFrame(this.selectionFrame); cancelAnimationFrame(this.renderFrame); cancelAnimationFrame(this.positionFrame); this.toolbar.remove(); this.closeShare?.();
      CSS.highlights?.delete('fq-reader-underline'); CSS.highlights?.delete('fq-reader-wave'); this.clearFallback(); this.cache.clear(); this.pending.clear(); this.markIndex.clear(); this.selection = null; for (const url of this.urls) URL.revokeObjectURL(url);
    }, { once: true });
  }
  marks() { const key = this.reader.chatKey; return key && Object.hasOwn(this.reader.state.annotations, key) ? this.reader.state.annotations[key] : emptyMarks; }
  selectionRange() {
    const selection = window.getSelection();
    if (!selection?.rangeCount || this.dialog?.open) return null;
    const range = selection.getRangeAt(0);
    if (range.collapsed) return null;
    const root = nodeElement(range.startContainer)?.closest('#chat > .mes .mes_text');
    if (!root || !this.reader.chat.contains(root) || !root.contains(range.endContainer) || nodeElement(range.startContainer)?.closest('pre,code,button,textarea,input,select,option,script,style,noscript,template,svg,math,iframe,[contenteditable]')) return null;
    const quote = range.toString(); if (!quote.trim() || quote.length > 10000) return null;
    const before = range.cloneRange(); before.selectNodeContents(root); before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length, id = Number(root.closest('.mes').getAttribute('mesid'));
    return { id, start, end: start + quote.length, quote, root, range: range.cloneRange() };
  }
  readSelection() {
    const selected = this.reader.state.selectionTools ? this.selectionRange() : null;
    this.selection = selected;
    if (!selected) { this.toolbar.hidden = true; return; }
    const marked = this.marks().some(mark => mark.id === selected.id && mark.start < selected.end && mark.end > selected.start);
    this.toolbar.querySelector('[data-selection-action="clear"]').hidden = !marked;
    this.positionToolbar();
  }
  positionToolbar() {
    const { root, range } = this.selection ?? {};
    const live = window.getSelection();
    if (!this.reader.state.selectionTools || this.dialog?.open || !root?.isConnected || !range ||
        !live?.rangeCount || live.getRangeAt(0).collapsed) {
      this.toolbar.hidden = true;
      return;
    }
    const viewport = window.visualViewport, inset = 8;
    const touch = matchMedia('(pointer: coarse), (hover: none)').matches;
    const gap = touch ? 60 : 12;
    const view = { left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0, width: viewport?.width ?? innerWidth, height: viewport?.height ?? innerHeight };
    const chat = this.reader.chat.getBoundingClientRect();
    const cut = this.reader.pager.active() ? parseFloat(getComputedStyle(this.reader.chat).getPropertyValue('--fq-page-clip')) || 0 : 0;
    const topEdge = Math.max(view.top + inset, chat.top + 4);
    const bottomEdge = Math.min(view.top + view.height - inset, chat.bottom - cut - 4);
    const inView = rect => rect.width > 0 && rect.height > 0 && rect.bottom > topEdge && rect.top < bottomEdge && rect.right > view.left && rect.left < view.left + view.width;
    const rects = Array.from(range.getClientRects()).filter(inView);
    if (!rects.length) {
      const bounds = range.getBoundingClientRect();
      if (inView(bounds)) rects.push(bounds);
    }
    if (bottomEdge <= topEdge || !rects.length) { this.toolbar.hidden = true; return; }

    this.toolbar.style.setProperty('--fq-selection-max-width', `${Math.max(1, view.width - inset * 2)}px`);
    this.toolbar.style.setProperty('--fq-selection-max-height', `${bottomEdge - topEdge}px`);
    this.toolbar.hidden = false;
    const box = this.toolbar.getBoundingClientRect(), first = rects[0], last = rects.at(-1);
    const above = Math.max(first.top, topEdge) - gap - box.height;
    const below = Math.min(last.bottom, bottomEdge) + gap;
    let placement;
    if (above >= topEdge) placement = 'above';
    else if (below + box.height <= bottomEdge) placement = 'below';
    else if (touch) placement = 'dock';
    else placement = first.top - topEdge >= bottomEdge - last.bottom ? 'above' : 'below';
    const anchor = placement === 'above' ? first : last;
    const center = placement === 'dock' ? view.left + view.width / 2 : (anchor.left + anchor.right) / 2;
    const x = Math.max(view.left + inset, Math.min(center - box.width / 2, view.left + view.width - box.width - inset));
    const y = Math.max(topEdge, Math.min(placement === 'above' ? above : below, bottomEdge - box.height));
    this.toolbar.style.setProperty('--fq-selection-x', `${Math.round(x)}px`);
    this.toolbar.style.setProperty('--fq-selection-y', `${Math.round(y)}px`);
    this.toolbar.style.setProperty('--fq-selection-arrow', `${Math.max(12, Math.min(box.width - 12, center - x))}px`);
    this.toolbar.dataset.placement = placement;
  }
  toggleUnderline(style = 'solid', mark = this.selection) {
    if (!mark || !this.reader.chatKey) return;
    const rows = this.marks(), overlaps = row => row.id === mark.id && row.start < mark.end && row.end > mark.start;
    const next = rows.filter(row => !overlaps(row));
    if (style) next.push({ id: mark.id, start: mark.start, end: mark.end, quote: mark.quote, style });
    if (next.length > 300) next.splice(0, next.length - 300);
    Object.defineProperty(this.reader.state.annotations, this.reader.chatKey, { value: next, enumerable: true, writable: true, configurable: true });
    const keys = Object.keys(this.reader.state.annotations); if (keys.length > 30) delete this.reader.state.annotations[keys[0]];
    this.reader.persist(); window.getSelection()?.removeAllRanges(); this.selection = null; this.toolbar.hidden = true; this.render();
  }
  observe() { this.observer.observe(this.reader.chat, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['mesid'] }); }
  clearFallback(root = this.reader.chat) { for (const span of root.querySelectorAll('span[data-fq-underline]')) span.replaceWith(...span.childNodes); }
  syncMarkIndex() {
    const rows = this.marks();
    if (this.markRows === rows) return false;
    const index = new Map();
    for (const mark of rows) { if (!index.has(mark.id)) index.set(mark.id, []); index.get(mark.id).push(mark); }
    let dirty = false;
    for (const message of this.reader.getMessages()) {
      const messageId = Number(message.getAttribute('mesid')), before = this.markIndex.get(messageId) ?? [], after = index.get(messageId) ?? [];
      if (before.length !== after.length || before.some((mark, i) => ['start', 'end', 'quote', 'style'].some(key => mark[key] !== after[i][key]))) {
        if (this.cache.has(message)) this.cache.get(message).dirty = true;
        this.pending.add(message); dirty = true;
      }
    }
    this.markIndex = index; this.markRows = rows;
    return dirty;
  }
  hasMarks(message) {
    if (this.cache.has(message)) return true;
    const id = Number(message.getAttribute('mesid'));
    return Number.isSafeInteger(id) && (this.markIndex.get(id)?.length ?? 0) > 0;
  }
  changed(records) {
    this.syncMarkIndex();
    let structureChanged = false, bodyChanged = false, markDirty = false;
    const changedMessages = new Set();
    for (const record of records) {
      if (record.target === this.reader.chat) {
        for (const node of record.removedNodes) if (node.nodeType === Node.ELEMENT_NODE && node.matches('.mes')) {
          this.cache.delete(node); this.pending.delete(node);
          if (!this.reader.chat.contains(node)) this.reader.releaseMessage(node);
          structureChanged = true;
        }
        for (const node of record.addedNodes) if (node.nodeType === Node.ELEMENT_NODE && node.matches('.mes')) {
          structureChanged = true;
          if (this.hasMarks(node)) { this.pending.add(node); markDirty = true; }
        }
        continue;
      }
      const target = nodeElement(record.target), message = target?.closest('#chat > .mes[mesid]');
      if (!message) continue;
      if (record.type === 'attributes') {
        structureChanged = true;
        if (this.hasMarks(message)) { if (this.cache.has(message)) this.cache.get(message).dirty = true; this.pending.add(message); markDirty = true; }
        continue;
      }
      const textChanged = target.closest('.mes_text,.edit_textarea') ||
        [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === Node.ELEMENT_NODE && (node.matches('.mes_text,.edit_textarea') || node.querySelector('.mes_text,.edit_textarea')));
      if (!textChanged) continue;
      bodyChanged = true;
      changedMessages.add(message);
      if (this.hasMarks(message)) {
        if (this.cache.has(message)) this.cache.get(message).dirty = true;
        this.pending.add(message); markDirty = true;
      }
    }
    if (structureChanged) this.reader.messageNodes = null;
    if (structureChanged || bodyChanged) {
      this.reader.tocRevision = (this.reader.tocRevision ?? 0) + 1;
      // 结构增删立即刷新；无批注正文在流式生成期间仅标记几何待更新，生成结束后统一刷新一次。
      if (structureChanged || !this.reader.isGenerating) {
        if (!structureChanged) for (const msg of changedMessages) this.reader.pager?.invalidateMessage(msg);
        this.reader.queueLayout(structureChanged);
        this.reader.queueToc();
      } else {
        for (const msg of changedMessages) this.reader.pager?.invalidateMessage(msg);
      }
    }
    if (markDirty) {
      if (this.reader.isGenerating) this.deferredRender = true;
      else this.render();
    }
  }
  flushDeferred() {
    if (!this.deferredRender) return;
    this.deferredRender = false; this.render();
  }
  reset() {
    this.observer.disconnect(); this.clearFallback(); this.cache.clear(); this.pending.clear(); this.markIndex.clear();
    this.markRows = null; this.deferredRender = false; this.selection = null; this.toolbar.hidden = true; this.observe(); this.render();
  }
  render(id) {
    this.syncMarkIndex();
    if (Number.isSafeInteger(Number(id)) && id != null) {
      this.reader.getMessages();
      const message = this.reader.messageIndex?.get(Number(id));
      if (message && this.hasMarks(message)) this.pending.add(message);
    }
    if (!this.pending.size || this.renderFrame || this.signal.aborted) return;
    this.renderFrame = requestAnimationFrame(() => {
      if (this.signal.aborted) return;
      this.changed(this.observer.takeRecords()); this.observer.disconnect(); this.renderFrame = 0;
      try {
        for (const message of this.pending) {
          if (!this.reader.chat.contains(message)) { this.cache.delete(message); continue; }
          const marks = this.markIndex.get(Number(message.getAttribute('mesid'))) ?? [];
          // 未划线楼层不读取正文、不创建 Range。
          if (!marks.length) { if (this.cache.has(message)) this.clearFallback(message); this.cache.delete(message); continue; }
          const root = message.querySelector('.mes_text'), cached = this.cache.get(message);
          if (cached?.root === root && !cached.dirty) continue;
          this.clearFallback(message);
          if (!root || message.querySelector('.edit_textarea')) { this.cache.delete(message); continue; }
          const text = root.textContent, ranges = [];
          for (const mark of marks) {
            let start = mark.start;
            if (text.slice(start, start + mark.quote.length) !== mark.quote) start = text.indexOf(mark.quote);
            if (start < 0) continue;
            const range = textRange(root, start, start + mark.quote.length); if (!range) continue;
            if (nodeElement(range.startContainer)?.closest('style,script,noscript,template,svg,math,button,textarea,input,select,option,iframe,pre,code,[contenteditable]')) continue;
            ranges.push({ range, style: mark.style ?? 'solid' });
          }
          {
            // 仅包裹文本节点，不替换卡片和它们的事件处理。
            for (const { range, style } of ranges.reverse()) {
              const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT), nodes = []; let node;
              if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) nodes.push(range.commonAncestorContainer);
              else while ((node = walker.nextNode())) if (range.intersectsNode(node)) nodes.push(node);
              for (const text of nodes.reverse()) {
                if (text.parentElement.closest('style,script,noscript,template,svg,math,button,textarea,input,select,option,iframe,pre,code,[contenteditable],[data-fq-underline]')) continue;
                const part = document.createRange(); part.setStart(text, text === range.startContainer ? range.startOffset : 0); part.setEnd(text, text === range.endContainer ? range.endOffset : text.length);
                if (part.collapsed) continue;
                const span = element('span', { 'data-fq-underline': style }); part.surroundContents(span);
              }
            }
          }
          this.cache.set(message, { root });
        }
        this.pending.clear();
      } finally { this.observe(); }
    });
  }
  story() { const c = this.reader.host.context(); return c.groups?.find(group => String(group.id) === String(c.groupId))?.name || c.characters?.[c.characterId]?.name || '故事摘记'; }
  async openShare(useSelection = false, options) { return openShareEditor(this, useSelection, options); }
}
