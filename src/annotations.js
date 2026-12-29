/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { openShareEditor } from './share-editor.js';
import { MARK_STYLES } from './config.js';
import { copyCleanSelection } from './ergonomics.js';
import { perfStart, perfEnd } from './perf.js';
import { canListen } from './listen.js';

const emptyMarks = Object.freeze([]);
const STYLE_LABELS = {
  solid: '直线',
  wavy: '波浪',
  'hl-amber': '琥珀',
  'hl-sage': '竹青',
  'hl-rose': '蔷薇',
  'hl-slate': '雾蓝',
};
const DIALOGUE_RE = /(「[^」\n]{1,400}」|『[^』\n]{1,400}』|“[^”\n]{1,400}”)/g;
const SKIP_SELECTOR = 'style,script,noscript,template,svg,math,button,textarea,input,select,option,iframe,pre,code,[contenteditable]';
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
    this.dialogueApplied = new WeakSet();
    // 仅观察消息正文及楼层结构；自身包裹文本时暂停观察，避免与其他扩展互相触发。
    this.observer = new MutationObserver(records => { const perfAt = perfStart(); this.changed(records); perfEnd('observer.annotations', perfAt, records.length); });
    this.observe();
    const button = (action, text, extra = {}) => element('button', { type: 'button', 'data-selection-action': action, text, ...extra });
    const hlDot = (style, label) => element('button', { type: 'button', class: `fq-hl-dot-btn fq-${style}`, 'data-selection-action': style, 'data-hl-swatch': style, title: `荧光笔·${label}`, 'aria-label': `荧光笔·${label}` });
    this.toolbar = element('div', { id: 'fq-selection-tools', hidden: '', role: 'toolbar', 'aria-label': '选中文字操作' }, [
      button('copy', '复制'),
      button('copy-clean', '复制纯文'),
      button('notebook', '收进手账'),
      button('underline', '直线'),
      button('wave', '波浪线'),
      element('span', { class: 'fq-hl-group', role: 'group', 'aria-label': '荧光笔' }, [
        hlDot('hl-amber', '琥珀'),
        hlDot('hl-sage', '竹青'),
        hlDot('hl-rose', '蔷薇'),
        hlDot('hl-slate', '雾蓝'),
      ]),
      button('note', '写批注'),
      button('clear', '取消划线'),
      button('listen-here', '从这句听'),
      button('replace-word', '替换'),
      button('add-lore', '存词条'),
      button('share', '分享选段'),
      button('chapter', '分享本章'),
    ]);
    document.body.append(this.toolbar);

    this.notePopover = this.buildNotePopover(signal);
    document.body.append(this.notePopover);

    this.pressedSelection = null;
    this.toolbar.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.isPrimary === false || !event.target.closest('[data-selection-action]')) return;
      // 不阻止按钮、焦点或系统选择菜单的默认行为；点击后选区可能收起，因此只保存快照。
      this.pressedSelection = this.selectionRange() ?? this.selection;
    }, { signal });
    this.toolbar.addEventListener('pointercancel', () => { this.pressedSelection = null; }, { signal });
    this.toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-selection-action]')?.dataset.selectionAction;
      const selected = (event.detail ? this.pressedSelection : null) ?? this.selection;
      this.pressedSelection = null;
      if (!action || !selected?.root.isConnected || !this.reader.state.selectionTools) return;
      this.clearSelection();
      if (action === 'notebook') reader.enhancements?.saveSelection(selected);
      if (action === 'copy') navigator.clipboard.writeText(selected.quote).catch(() => this.reader.notice('复制失败，请使用系统复制菜单。'));
      if (action === 'copy-clean') copyCleanSelection({ rangeCount: 1, isCollapsed: selected.range.collapsed, getRangeAt: () => selected.range }, text => this.reader.notice(text));
      if (action === 'underline') this.toggleUnderline('solid', selected);
      if (action === 'wave') this.toggleUnderline('wavy', selected);
      if (action.startsWith('hl-')) this.toggleUnderline(action, selected);
      if (action === 'note') this.openNoteForSelection(selected);
      if (action === 'clear') this.toggleUnderline(null, selected);
      if (action === 'listen-here') this.reader.listenFromSelection?.(selected);
      if (action === 'replace-word') this.reader.enhancements?.editorial?.openReplacer?.(selected.quote.trim());
      if (action === 'add-lore') this.reader.enhancements?.editorial?.openLore?.(selected.quote.trim())?.catch?.(error => this.reader.notice(error.message));
      if (action === 'share' || action === 'chapter') this.openShare(action === 'share', { selection: selected }).catch(error => this.reader.notice(error.message));
    }, { signal });

    // 点击已有划线/批注文字时，弹出批注卡片查看或编辑。
    reader.chat.addEventListener('click', event => {
      const span = event.target.closest?.('span[data-fq-underline]');
      if (!span || !window.getSelection()?.isCollapsed) return;
      const msg = span.closest('#chat > .mes[mesid]');
      if (!msg) return;
      const id = Number(msg.getAttribute('mesid'));
      const markIdx = Number(span.dataset.fqMarkIdx);
      const mark = this.marks().find((row, idx) => row.id === id && idx === markIdx)
        ?? this.marks().find(row => row.id === id && row.quote.includes(span.textContent.trim()));
      if (!mark) return;
      event.stopPropagation();
      this.openNotePopover(mark, span.getBoundingClientRect());
    }, { signal });

    document.addEventListener('pointerdown', event => {
      if (this.notePopover.hidden) return;
      if (this.notePopover.contains(event.target) || event.target.closest?.('span[data-fq-underline]')) return;
      this.closeNotePopover();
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
      this.observer.disconnect(); clearTimeout(this.selectionTimer); cancelAnimationFrame(this.selectionFrame); cancelAnimationFrame(this.renderFrame); cancelAnimationFrame(this.positionFrame);
      this.clearSelection(); this.closeNotePopover(); this.toolbar.remove(); this.notePopover.remove(); this.closeShare?.();
      CSS.highlights?.delete('fq-reader-underline'); CSS.highlights?.delete('fq-reader-wave');
      this.clearFallback(); this.clearDialogue();
      this.cache.clear(); this.pending.clear(); this.markIndex.clear();
      for (const url of this.urls) URL.revokeObjectURL(url);
    }, { once: true });
  }

  buildNotePopover(signal) {
    const pop = element('section', { id: 'fq-note-popover', hidden: '', role: 'dialog', 'aria-label': '划线批注' });
    const quoteEl = element('blockquote', { class: 'fq-note-quote' });
    const styleBar = element('div', { class: 'fq-note-styles', role: 'group', 'aria-label': '切换标记样式' },
      MARK_STYLES.map(style => element('button', { type: 'button', 'data-note-style': style, 'aria-pressed': 'false', title: STYLE_LABELS[style], text: STYLE_LABELS[style] })),
    );
    const input = element('textarea', { class: 'fq-note-input', rows: '3', maxlength: '1000', placeholder: '写下此刻的想法、吐槽或剧情备注…' });
    const actions = element('div', { class: 'fq-note-actions' }, [
      element('button', { type: 'button', 'data-note-act': 'save', class: 'fq-note-primary', text: '保存批注' }),
      element('button', { type: 'button', 'data-note-act': 'share', text: '分享此句' }),
      element('button', { type: 'button', 'data-note-act': 'delete', text: '删除划线' }),
      element('button', { type: 'button', 'data-note-act': 'close', text: '关闭' }),
    ]);
    pop.append(quoteEl, styleBar, input, actions);
    this.noteRefs = { quoteEl, styleBar, input };

    pop.addEventListener('click', event => {
      const styleBtn = event.target.closest('[data-note-style]');
      if (styleBtn && this.activeNoteMark) {
        const style = styleBtn.dataset.noteStyle;
        this.updateMark(this.activeNoteMark, { style, note: input.value.trim() });
        for (const b of styleBar.children) b.setAttribute('aria-pressed', String(b.dataset.noteStyle === style));
        return;
      }
      const act = event.target.closest('[data-note-act]')?.dataset.noteAct;
      if (!act) return;
      if (act === 'close') { this.closeNotePopover(); return; }
      if (!this.activeNoteMark) return;
      if (act === 'save') {
        this.updateMark(this.activeNoteMark, { note: input.value.trim() });
        this.reader.notice('批注已保存');
        this.closeNotePopover();
      } else if (act === 'delete') {
        this.removeMark(this.activeNoteMark);
        this.closeNotePopover();
      } else if (act === 'share') {
        const mark = this.activeNoteMark;
        this.closeNotePopover();
        this.openShare(true, { selection: { id: mark.id, quote: mark.quote } }).catch(error => this.reader.notice(error.message));
      }
    }, { signal });
    return pop;
  }

  openNoteForSelection(selected) {
    const existing = this.marks().find(row => row.id === selected.id && row.start < selected.end && row.end > selected.start);
    const rect = selected.range?.getBoundingClientRect?.() ?? this.toolbar.getBoundingClientRect();
    let target = existing;
    if (!target) {
      target = this.toggleUnderline('hl-amber', selected, { keepSelectionCleared: true });
    }
    if (target) this.openNotePopover(target, rect);
  }

  openNotePopover(mark, rect) {
    this.activeNoteMark = mark;
    const { quoteEl, styleBar, input } = this.noteRefs;
    quoteEl.textContent = mark.quote.length > 140 ? `${mark.quote.slice(0, 140)}…` : mark.quote;
    input.value = mark.note ?? '';
    for (const b of styleBar.children) b.setAttribute('aria-pressed', String(b.dataset.noteStyle === (mark.style ?? 'solid')));
    this.notePopover.hidden = false;
    const vw = window.visualViewport?.width ?? innerWidth;
    const vh = window.visualViewport?.height ?? innerHeight;
    const box = this.notePopover.getBoundingClientRect();
    const x = Math.max(10, Math.min((rect.left + rect.right) / 2 - box.width / 2, vw - box.width - 10));
    const below = rect.bottom + 10;
    const y = below + box.height <= vh - 10 ? below : Math.max(10, rect.top - box.height - 10);
    this.notePopover.style.left = `${Math.round(x)}px`;
    this.notePopover.style.top = `${Math.round(y)}px`;
    input.focus({ preventScroll: true });
  }

  closeNotePopover() {
    if (this.notePopover.contains(document.activeElement)) document.activeElement.blur();
    this.activeNoteMark = null;
    this.notePopover.hidden = true;
  }

  clearSelection({ native = false } = {}) {
    clearTimeout(this.selectionTimer); this.selectionTimer = 0;
    cancelAnimationFrame(this.selectionFrame); this.selectionFrame = 0;
    cancelAnimationFrame(this.positionFrame); this.positionFrame = 0;
    this.selection = null; this.pressedSelection = null; this.toolbar.hidden = true;
    if (native) window.getSelection()?.removeAllRanges();
  }

  marks() { const key = this.reader.chatKey; return key && Object.hasOwn(this.reader.state.annotations, key) ? this.reader.state.annotations[key] : emptyMarks; }

  setMarks(next) {
    if (!this.reader.chatKey) return;
    const trimmed = next.length > 500 ? next.slice(-500) : next;
    Object.defineProperty(this.reader.state.annotations, this.reader.chatKey, { value: trimmed, enumerable: true, writable: true, configurable: true });
    this.reader.persist();
    this.reader.persistChatData?.();
    this.reader.queueToc?.();
    this.render();
  }

  updateMark(target, patch) {
    const rows = this.marks();
    const next = rows.map(row => {
      if (row !== target && !(row.id === target.id && row.start === target.start && row.end === target.end)) return row;
      const updated = { ...row, ...patch, updatedAt: Date.now() };
      if (!updated.note) delete updated.note;
      this.activeNoteMark = updated;
      return updated;
    });
    this.setMarks(next);
  }

  removeMark(target) {
    const next = this.marks().filter(row => row !== target && !(row.id === target.id && row.start === target.start && row.end === target.end));
    this.setMarks(next);
  }

  selectionRange() {
    const selection = window.getSelection();
    this.reader.enhancements?.editorial?.restoreForSelection(selection);
    if (!selection?.rangeCount || this.dialog?.open) return null;
    const range = selection.getRangeAt(0);
    if (range.collapsed) return null;
    const root = nodeElement(range.startContainer)?.closest('#chat > .mes .mes_text');
    if (!root || !this.reader.chat.contains(root) || !root.contains(range.endContainer) || nodeElement(range.startContainer)?.closest(SKIP_SELECTOR)) return null;
    const quote = range.toString(); if (!quote.trim() || quote.length > 10000) return null;
    const before = range.cloneRange(); before.selectNodeContents(root); before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length, id = Number(root.closest('.mes').getAttribute('mesid'));
    return { id, start, end: start + quote.length, quote, root, range: range.cloneRange() };
  }

  readSelection() {
    const selected = this.reader.state.selectionTools && this.notePopover.hidden ? this.selectionRange() : null;
    this.selection = selected;
    if (!selected) { this.toolbar.hidden = true; return; }
    const marked = this.marks().some(mark => mark.id === selected.id && mark.start < selected.end && mark.end > selected.start);
    this.toolbar.querySelector('[data-selection-action="clear"]').hidden = !marked;
    const clean = selected.quote.trim();
    const shortTerm = !/[\r\n]/.test(clean) && clean.length >= 1 && clean.length <= 40;
    this.toolbar.querySelector('[data-selection-action="listen-here"]').hidden = !canListen() || !this.reader.listenFromSelection;
    this.toolbar.querySelector('[data-selection-action="replace-word"]').hidden = !shortTerm || !this.reader.enhancements?.editorial?.openReplacer;
    this.toolbar.querySelector('[data-selection-action="add-lore"]').hidden = !(shortTerm && clean.length >= 2) || !this.reader.enhancements?.editorial?.openLore;
    this.positionToolbar();
  }

  positionToolbar() {
    const { root, range } = this.selection ?? {};
    const live = window.getSelection();
    if (!this.reader.state.selectionTools || !this.notePopover.hidden || this.dialog?.open || !root?.isConnected || !range ||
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
    if (!mark || !this.reader.chatKey) return null;
    const rows = this.marks(), overlaps = row => row.id === mark.id && row.start < mark.end && row.end > mark.start;
    const existingNote = rows.find(overlaps)?.note;
    const next = rows.filter(row => !overlaps(row));
    let created = null;
    if (style) {
      created = { id: mark.id, start: mark.start, end: mark.end, quote: mark.quote, style: MARK_STYLES.includes(style) ? style : 'solid', updatedAt: Date.now() };
      if (existingNote) created.note = existingNote;
      next.push(created);
    }
    this.clearSelection({ native: true });
    this.setMarks(next);
    return created;
  }

  observe() { this.observer.observe(this.reader.chat, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['mesid'] }); }
  withoutObserver(task) {
    const records = this.observer.takeRecords();
    if (records.length) this.changed(records);
    this.observer.disconnect();
    try { return task(); }
    finally { if (!this.signal.aborted) this.observe(); }
  }
  clearFallback(root = this.reader.chat) { for (const span of root.querySelectorAll('span[data-fq-underline]')) span.replaceWith(...span.childNodes); }
  clearDialogue(root = this.reader.chat) {
    for (const span of root.querySelectorAll('span[data-fq-dialogue]')) {
      const parent = span.parentNode;
      span.replaceWith(...span.childNodes);
      parent?.normalize();
    }
    this.dialogueApplied = new WeakSet();
  }

  applyDialogue(message) {
    if (!this.reader.state.dialogueHighlight || this.dialogueApplied.has(message)) return;
    const root = message.querySelector('.mes_text');
    if (!root || message.querySelector('.edit_textarea')) return;
    const hadInline = !!root.querySelector('[data-fq-replaced],[data-fq-lore-key]');
    if (hadInline) this.reader.enhancements?.editorial?.stripInlineDecorations?.(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const targets = [];
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !/[「『“]/.test(node.nodeValue)) continue;
      if (node.parentElement?.closest(`${SKIP_SELECTOR},[data-fq-underline],[data-fq-dialogue]`)) continue;
      targets.push(node);
    }
    for (const textNode of targets) {
      const str = textNode.nodeValue;
      DIALOGUE_RE.lastIndex = 0;
      let match, last = 0;
      const frag = document.createDocumentFragment();
      while ((match = DIALOGUE_RE.exec(str))) {
        if (match.index > last) frag.append(document.createTextNode(str.slice(last, match.index)));
        frag.append(element('span', { 'data-fq-dialogue': '1', text: match[0] }));
        last = match.index + match[0].length;
      }
      if (last > 0) {
        if (last < str.length) frag.append(document.createTextNode(str.slice(last)));
        textNode.replaceWith(frag);
      }
    }
    this.dialogueApplied.add(message);
    if (hadInline) this.reader.enhancements?.schedule?.(new Set([message]));
  }

  refreshDialogue() {
    this.observer.disconnect();
    try {
      this.clearDialogue();
    } finally { this.observe(); }
    this.refreshAllDialogue = this.reader.state.dialogueHighlight;
    if (this.refreshAllDialogue) this.render();
  }

  syncMarkIndex() {
    const rows = this.marks();
    if (this.markRows === rows) return false;
    const index = new Map();
    rows.forEach((mark, globalIdx) => {
      if (!index.has(mark.id)) index.set(mark.id, []);
      index.get(mark.id).push({ mark, globalIdx });
    });
    let dirty = false;
    const ids = new Set([...this.markIndex.keys(), ...index.keys()]);
    if (ids.size) this.reader.getMessages();
    for (const messageId of ids) {
      const message = this.reader.messageIndex.get(messageId);
      if (!message) continue;
      const before = this.markIndex.get(messageId) ?? [], after = index.get(messageId) ?? [];
      if (before.length !== after.length || before.some((entry, i) => entry.globalIdx !== after[i].globalIdx || ['start', 'end', 'quote', 'style', 'note'].some(key => entry.mark[key] !== after[i].mark[key]))) {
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
    this.reader.commentHook?.maskStreaming(records);
    if (!this.reader.firstLayoutPending) this.syncMarkIndex();
    let structureChanged = false, bodyChanged = false, markDirty = false;
    const changedMessages = new Set();
    const owned = node => nodeElement(node)?.closest('.fq-para-bubble,.fq-chapter-reviews');
    for (const record of records) {
      if (record.target === this.reader.chat) {
        for (const node of record.removedNodes) if (node.nodeType === Node.ELEMENT_NODE && node.matches('.mes')) {
          this.cache.delete(node); this.pending.delete(node); this.dialogueApplied.delete(node);
          if (!this.reader.chat.contains(node)) this.reader.releaseMessage(node);
          structureChanged = true;
        }
        for (const node of record.addedNodes) if (node.nodeType === Node.ELEMENT_NODE && node.matches('.mes')) {
          structureChanged = true;
          if (this.hasMarks(node) || this.reader.state.dialogueHighlight) { this.pending.add(node); markDirty = true; }
        }
        continue;
      }
      if (owned(record.target)) continue;
      const mutations = record.type === 'childList' ? [...record.addedNodes, ...record.removedNodes] : [];
      if (mutations.length && mutations.every(owned)) continue;
      const target = nodeElement(record.target), message = target?.closest('#chat > .mes[mesid]');
      if (!message) continue;
      if (record.type === 'attributes') {
        structureChanged = true;
        if (this.hasMarks(message) || this.reader.state.dialogueHighlight) { if (this.cache.has(message)) this.cache.get(message).dirty = true; this.pending.add(message); markDirty = true; }
        continue;
      }
      const textChanged = target.closest('.mes_text,.edit_textarea') ||
        mutations.some(node => node.nodeType === Node.ELEMENT_NODE && (node.matches('.mes_text,.edit_textarea') || node.querySelector('.mes_text,.edit_textarea')));
      if (!textChanged) continue;
      bodyChanged = true;
      changedMessages.add(message);
      this.dialogueApplied.delete(message);
      if (this.hasMarks(message) || this.reader.state.dialogueHighlight) {
        if (this.cache.has(message)) this.cache.get(message).dirty = true;
        this.pending.add(message); markDirty = true;
      }
    }
    if (structureChanged) this.reader.messageNodes = null;
    if (structureChanged || bodyChanged) {
      // 流式正文在生成结束时统一同步，局部改字只更新对应楼层。
      if (!this.reader.isGenerating) this.reader.enhancements?.schedule(structureChanged ? null : changedMessages);
      this.reader.tocRevision = (this.reader.tocRevision ?? 0) + 1;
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
    const started = perfStart();
    cancelAnimationFrame(this.renderFrame); this.renderFrame = 0;
    this.observer.disconnect();
    for (const message of this.cache.keys()) if (this.reader.chat.contains(message)) this.clearFallback(message);
    if (this.reader.state.dialogueHighlight) this.clearDialogue();
    this.cache.clear(); this.pending.clear(); this.markIndex.clear();
    this.markRows = null; this.deferredRender = false; this.clearSelection(); this.closeNotePopover();
    this.observe();
    this.refreshAllDialogue = this.reader.state.dialogueHighlight;
    perfEnd('chat.annotationsReset', started);
  }

  render(id) {
    if (this.reader.firstLayoutPending) return;
    if (this.refreshAllDialogue) {
      this.refreshAllDialogue = false;
      if (this.reader.state.dialogueHighlight) {
        const messages = this.reader.getMessages();
        // 酒馆通常先显示末屏。先处理当前楼层，再从后往前补齐历史消息。
        const current = this.reader.messageIndex?.get(this.reader.visibleChapterId);
        if (current) this.pending.add(current);
        for (let i = messages.length - 1; i >= 0; i--) this.pending.add(messages[i]);
      }
    }
    this.syncMarkIndex();
    if (!this.pending.size && !this.markIndex.size && !this.reader.state.dialogueHighlight) return;
    if (Number.isSafeInteger(Number(id)) && id != null) {
      this.reader.getMessages();
      const message = this.reader.messageIndex?.get(Number(id));
      if (message && (this.hasMarks(message) || this.reader.state.dialogueHighlight)) this.pending.add(message);
    }
    if (!this.pending.size || this.renderFrame || this.signal.aborted) return;
    this.renderFrame = requestAnimationFrame(() => {
      if (this.signal.aborted || this.reader.firstLayoutPending) { this.renderFrame = 0; return; }
      const started = perfStart();
      this.changed(this.observer.takeRecords()); this.observer.disconnect(); this.renderFrame = 0;
      try {
        // 以整层为单位让出主线程，保留原有帧取消、切书清理和观察器边界。
        const deadline = performance.now() + 4;
        let processed = false;
        for (const message of this.pending) {
          if (processed && performance.now() >= deadline) break;
          processed = true;
          this.pending.delete(message);
          if (!this.reader.chat.contains(message)) { this.cache.delete(message); continue; }
          const entries = this.markIndex.get(Number(message.getAttribute('mesid'))) ?? [];
          if (!entries.length) {
            if (this.cache.has(message)) this.clearFallback(message);
            this.cache.delete(message);
            if (this.reader.state.dialogueHighlight) this.applyDialogue(message);
            continue;
          }
          const root = message.querySelector('.mes_text'), cached = this.cache.get(message);
          if (cached?.root === root && !cached.dirty) {
            if (this.reader.state.dialogueHighlight) this.applyDialogue(message);
            continue;
          }
          this.reader.enhancements?.editorial?.prepareMessage(message);
          this.clearFallback(message);
          if (!root || message.querySelector('.edit_textarea')) { this.cache.delete(message); continue; }
          const text = root.textContent, ranges = [];
          for (const { mark, globalIdx } of entries) {
            let start = mark.start;
            if (text.slice(start, start + mark.quote.length) !== mark.quote) start = text.indexOf(mark.quote);
            if (start < 0) continue;
            const range = textRange(root, start, start + mark.quote.length); if (!range) continue;
            if (nodeElement(range.startContainer)?.closest(SKIP_SELECTOR)) continue;
            ranges.push({ range, style: mark.style ?? 'solid', hasNote: Boolean(mark.note), globalIdx });
          }
          for (const { range, style, hasNote, globalIdx } of ranges.reverse()) {
            const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT), nodes = []; let node;
            if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) nodes.push(range.commonAncestorContainer);
            else while ((node = walker.nextNode())) if (range.intersectsNode(node)) nodes.push(node);
            const wrapped = [];
            for (const textNode of nodes.reverse()) {
              if (textNode.parentElement.closest(`${SKIP_SELECTOR},[data-fq-underline]`)) continue;
              const part = document.createRange();
              part.setStart(textNode, textNode === range.startContainer ? range.startOffset : 0);
              part.setEnd(textNode, textNode === range.endContainer ? range.endOffset : textNode.length);
              if (part.collapsed) continue;
              const span = element('span', { 'data-fq-underline': style, 'data-fq-mark-idx': String(globalIdx) });
              part.surroundContents(span);
              wrapped.push(span);
            }
            if (hasNote && wrapped.length) wrapped[0].dataset.fqHasNote = '1';
          }
          this.cache.set(message, { root });
          if (this.reader.state.dialogueHighlight) this.applyDialogue(message);
        }
      } finally { this.observe(); perfEnd('chat.annotationsRender', started); }
      if (this.pending.size) {
        if (this.reader.isGenerating) this.deferredRender = true;
        else this.render();
      }
    });
  }

  exportAnnotationsMarkdown() {
    const rows = this.marks();
    if (!rows.length) { this.reader.notice('当前聊天还没有划线或批注'); return; }
    const title = this.story();
    const lines = [`# ${title} · 阅读摘录本`, '', `> 导出时间：${new Date().toLocaleString()} · 共 ${rows.length} 条`, ''];
    for (const mark of rows) {
      const styleName = STYLE_LABELS[mark.style] ?? '划线';
      lines.push(`- **第 ${mark.id + 1} 层**（${styleName}）`);
      lines.push(`  > ${mark.quote.replace(/\n/g, '\n  > ')}`);
      if (mark.note) lines.push(`  - 批注：${mark.note}`);
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || 'excerpt'}-摘录本.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    this.reader.notice(`已导出 ${rows.length} 条摘录`);
  }

  story() { const c = this.reader.host.context(); return c.groups?.find(group => String(group.id) === String(c.groupId))?.name || c.characters?.[c.characterId]?.name || '故事摘记'; }
  async openShare(useSelection = false, options) { return openShareEditor(this, useSelection, options); }
}
