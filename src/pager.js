/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

/* 保留原生消息节点；在每个楼层的边界截页，短 user 消息也独占一页。 */
export class ViewportPager {
  constructor(chat, getState, announce, signal, getMessages) {
    this.chat = chat; this.getState = getState; this.announce = announce;
    this.getMessages = getMessages ?? (() => [...chat.querySelectorAll(':scope > .mes[mesid]:not([mesid=""])')]);
    this.signal = signal; this.starts = [chat.scrollTop]; this.expectedTop = chat.scrollTop; this.index = 0; this.end = 0;
    this.naturalHeights = new WeakMap(); this.measuredWidth = 0; this.contentDirty = true; this.lastPageHeightSync = 0;
    this.generation = this.editing = this.fallback = false; this.invalidate(true);
    this.tail = document.createElement('div'); this.tail.className = 'fq-page-tail'; this.tail.setAttribute('aria-hidden', 'true'); chat.append(this.tail);
    const interactive = 'input,textarea,select,button,a,details,dialog,form,canvas,audio,svg,object,embed,[contenteditable="true"],iframe,img,video,pre,table,summary,[role="button"],[role="tab"],[role="slider"],[role="switch"],[role="menuitem"],[tabindex]:not([tabindex="-1"]),[onclick],.mes_button,.mes_edit_buttons';
    const hasCustomOrShadow = (target, event) => {
      if (event?.composedPath?.().some(node => node instanceof ShadowRoot)) return true;
      for (let el = target; el && el !== chat; el = el.parentElement) {
        if (el.tagName?.includes('-')) return true;
        if (el !== chat && el.closest?.('.mes_text') && el.scrollWidth > el.clientWidth + 2) return true;
      }
      return false;
    };
    this.fastSafe = (target, event) => target instanceof Element && !target.closest(interactive) && !hasCustomOrShadow(target, event) && window.getSelection()?.isCollapsed !== false && !document.body.matches('[data-fq-composing],[data-fq-tools]') && !document.getElementById('fq-directory-sheet')?.matches(':not([hidden])') && !document.getElementById('fq-share-dialog')?.open;
    this.safe = (target, event) => this.fastSafe(target, event) && !document.querySelector('.popup:not([hidden]):not([style*="display: none"])');
    this.edge = event => { const rect = chat.getBoundingClientRect(), x = event.clientX - rect.left; return x < 24 ? -1 : x > rect.width - 24 ? 1 : 0; };
    // window 捕获早于酒馆 document 的键盘／手势处理，不依赖按钮是否可见。
    const stopSwipe = event => {
      if (!this.active() || !event.target.closest?.('#chat') || !this.safe(event.target, event)) return;
      event.preventDefault(); event.stopImmediatePropagation();
    };
    for (const type of ['swiped-left', 'swiped-right']) window.addEventListener(type, stopSwipe, { signal, capture: true });
    const blockButton = event => {
      if (this.active()) { event.preventDefault(); event.stopImmediatePropagation(); }
    };
    chat.addEventListener('click', event => { if (event.target.closest('.swipe_left,.swipe_right,.swipeRightBlock')) blockButton(event); }, { signal, capture: true });
    // 原生热键使用 jQuery.trigger，另外在其 document 委托之前截断合成事件。
    const jq = globalThis.jQuery;
    if (jq) { jq(chat).on('click.fqReaderSwipe', '.swipe_left,.swipe_right,.swipeRightBlock', blockButton); signal.addEventListener('abort', () => jq(chat).off('.fqReaderSwipe'), { once: true }); }
    chat.addEventListener('click', event => {
      if (!this.active() || !this.safe(event.target, event) || performance.now() < (this.suppressUntil ?? 0)) return;
      const direction = this.edge(event);
      if (direction) { event.preventDefault(); event.stopPropagation(); this.turn(direction); }
    }, { signal });
    this.bindGestures = gestureSignal => {
      const signal = gestureSignal;
      let start;
      chat.addEventListener('touchstart', event => {
        start = null;
        if (!this.active() || event.touches.length !== 1 || !this.fastSafe(event.target, event)) return;
        const touch = event.touches[0]; start = { x: touch.clientX, y: touch.clientY, horizontal: false };
      }, { signal, passive: true });
      chat.addEventListener('touchmove', event => {
        if (!start) return;
        if (event.touches.length !== 1) { start = null; return; }
        const touch = event.touches[0], dx = Math.abs(touch.clientX - start.x), dy = Math.abs(touch.clientY - start.y);
        if (!start.horizontal) {
          if (dy >= 8 && dy >= dx) { start = null; return; }
          if (Math.max(dx, dy) < 12) return;
          if (dx <= dy * 1.5) { start = null; return; }
          start.horizontal = true;
        }
        if (event.cancelable) event.preventDefault();
      }, { signal, passive: false });
      chat.addEventListener('touchend', event => {
        if (!start || !event.changedTouches.length) return;
        const touch = event.changedTouches[0], dx = touch.clientX - start.x, dy = touch.clientY - start.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5 && this.safe(event.target, event)) {
          event.preventDefault(); event.stopPropagation(); this.suppressUntil = performance.now() + 400; this.turn(dx < 0 ? 1 : -1);
        }
        start = null;
      }, { signal, passive: false });
      chat.addEventListener('touchcancel', () => { start = null; }, { signal, passive: true });
      let wheelX = 0, wheelAt = -Infinity, wheelTurned = false;
      chat.addEventListener('wheel', event => {
        if (!this.active() || !this.safe(event.target, event) || event.ctrlKey) return;
        const now = performance.now();
        // 触控板抬手后仍会连续产生惯性事件；整段手势只允许翻一页。
        if (now - wheelAt > 260) { wheelX = 0; wheelTurned = false; }
        wheelAt = now;
        const x = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
        const y = event.shiftKey ? 0 : event.deltaY;
        if (!x || Math.abs(x) < Math.abs(y) * 1.35) { wheelX = 0; return; }
        if (event.cancelable) event.preventDefault();
        if (wheelTurned) return;
        if (Math.sign(x) !== Math.sign(wheelX)) wheelX = 0;
        wheelX += x * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? chat.clientWidth : 1);
        if (Math.abs(wheelX) >= 90) { wheelTurned = true; this.turn(wheelX > 0 ? 1 : -1); }
      }, { signal, passive: false });
    };
    signal.addEventListener('abort', () => this.gestureController?.abort(), { once: true });
    window.addEventListener('keydown', event => {
      if (!this.active() || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp'].includes(event.key)) return;
      if (event.target.closest?.('input,textarea,select,[contenteditable="true"],.drawer-content,.popup,dialog,[role="dialog"]')) return;
      const target = event.target.closest?.('#fq-reading-controls,#fq-reader-top') ? chat : event.target;
      if (this.safe(target, event)) { event.preventDefault(); event.stopImmediatePropagation(); this.turn(['ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1); }
    }, { signal, capture: true });
  }
  active() { return this.getState().mode === 'immersive' && this.getState().method === 'pages' && !this.generation && !this.editing && !this.fallback; }
  syncGestures() {
    if (this.active() && !this.signal.aborted) {
      if (this.gestureController) return;
      this.gestureController = new AbortController(); this.bindGestures(this.gestureController.signal);
    } else { this.gestureController?.abort(); this.gestureController = null; }
  }
  invalidate(contentChanged = false) { this.dirty = true; this.boundaryCache = null; if (contentChanged) this.contentDirty = true; }
  invalidateMessage(node) { if (node) this.naturalHeights.delete(node); this.dirty = true; this.boundaryCache = null; }
  reset() { clearTimeout(this.scrollSettleTimer); this.scrollSettleTimer = 0; this.clearTurnAnimation(); this.starts = [this.chat.scrollTop]; this.index = 0; this.end = 0; this.expectedTop = this.chat.scrollTop; this.fallback = false; this.invalidate(false); this.chat.style.removeProperty('--fq-page-clip'); this.syncPause(); }
  syncPause() { this.chat.toggleAttribute('data-fq-page-fallback', this.generation || this.editing || this.fallback); this.syncGestures(); }
  pauseGeneration(value) { this.generation = value; this.reset(); }
  setEditing(value) { this.editing = value; this.reset(); }
  metrics() {
    if (!this.active()) return;
    const height = this.chat.clientHeight, width = this.chat.clientWidth;
    if (this.tail.nextElementSibling) { this.chat.append(this.tail); this.dirty = true; }
    if (!this.dirty && this.height === height && this.width === width && this.childCount === this.chat.childElementCount) return;
    const previous = this.height && this.height !== height ? this.messages?.find(message => message.bottom > this.chat.scrollTop + 2) : null;
    const ratio = previous ? Math.max(0, (this.chat.scrollTop - previous.top) / Math.max(1, previous.bottom - previous.top)) : 0;
    this.height = height; this.width = width; this.childCount = this.chat.childElementCount; this.dirty = false;
    const nodes = this.getMessages();
    const widthChanged = this.measuredWidth !== width;
    const uncached = widthChanged || this.contentDirty ? nodes : nodes.filter(node => !this.naturalHeights.has(node));
    if (uncached.length) {
      // 单次写清零 min-height，随后批量读取自然高度（消除读写交替）。
      if (this.chat.style.getPropertyValue('--fq-page-height') !== '0px') this.chat.style.setProperty('--fq-page-height', '0px');
      for (const node of uncached) this.naturalHeights.set(node, node.getBoundingClientRect().height);
      this.measuredWidth = width; this.contentDirty = false;
    }
    const pageHeight = `${height}px`;
    if (this.chat.style.getPropertyValue('--fq-page-height') !== pageHeight) this.chat.style.setProperty('--fq-page-height', pageHeight);
    this.lastPageHeightSync = performance.now();
    let cursor = nodes.length ? nodes[0].offsetTop : 0, count = 0;
    this.messages = nodes.map(node => {
      const natural = this.naturalHeights.get(node) ?? height;
      const boxHeight = Math.max(natural, height);
      const pages = Math.max(1, Math.ceil((natural - 2) / Math.max(1, height)));
      const top = cursor, bottom = top + boxHeight;
      cursor = bottom;
      const result = { node, top, bottom, first: count, pages }; count += pages; return result;
    });
    this.count = count; this.contentEnd = this.messages.at(-1)?.bottom ?? 0;
    if (previous) {
      const current = this.messages.find(message => message.node === previous.node);
      if (current) { this.chat.scrollTop = current.top + ratio * (current.bottom - current.top); this.expectedTop = this.chat.scrollTop; this.starts = [this.chat.scrollTop]; this.index = 0; }
    }
  }
  current(fraction = 0) {
    this.metrics();
    const line = this.chat.scrollTop + this.height * fraction;
    let low = 0, high = this.messages.length;
    while (low < high) { const mid = (low + high) >> 1; if (this.messages[mid].bottom <= line + 2) low = mid + 1; else high = mid; }
    return this.messages[low];
  }
  boundary() {
    const chat = this.chat, current = this.current(), rect = chat.getBoundingClientRect(), top = chat.scrollTop;
    if (!current) return this.contentEnd;
    const bottom = rect.top + chat.clientHeight;
    let edge = Math.min(top + chat.clientHeight, current.bottom);
    if (edge < top + chat.clientHeight - 2) return edge;
    // 小卡片和半行不截断；长卡片仍按屏幕继续，不改其 DOM。
    for (const fraction of [.15, .35, .5, .7, .85]) {
      const x = rect.left + rect.width * fraction, y = bottom - 3, target = document.elementFromPoint(x, y);
      if (!target || !chat.contains(target)) continue;
      const complex = target.closest('pre,table,iframe,img,video,.mes_text > div');
      if (complex) {
        const block = complex.getBoundingClientRect();
        if (block.height < chat.clientHeight - 24 && block.bottom > bottom - 2 && block.top > rect.top + 32) edge = Math.min(edge, top + block.top - rect.top);
        continue;
      }
      let range;
      if (document.caretPositionFromPoint) {
        const caret = document.caretPositionFromPoint(x, y);
        if (caret) { range = document.createRange(); range.setStart(caret.offsetNode, caret.offset); range.collapse(true); }
      } else range = document.caretRangeFromPoint?.(x, y);
      if (!range || !chat.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) continue;
      const node = range.startContainer, offset = Math.min(range.startOffset, Math.max(0, node.length - 1));
      range.setStart(node, offset); range.setEnd(node, Math.min(node.length, offset + 1));
      const line = range.getBoundingClientRect();
      if (line.height && line.top > rect.top + 32 && line.bottom > bottom - 3) edge = Math.min(edge, top + line.top - rect.top - 1);
    }
    return Math.max(top + 32, edge);
  }
  layout() {
    if (!this.active()) { if (this.chat.style.getPropertyValue('--fq-page-clip')) this.chat.style.removeProperty('--fq-page-clip'); return; }
    const top = this.chat.scrollTop, height = this.chat.clientHeight;
    if (!this.dirty && this.boundaryCache?.top === top && this.boundaryCache.height === height) return;
    // 命中缓存时不重复解除裁切及探测文本；尺寸／正文变化明确失效。
    if (this.chat.style.getPropertyValue('--fq-page-clip') !== '0px') this.chat.style.setProperty('--fq-page-clip', '0px');
    this.end = this.boundary();
    const actualTop = this.chat.scrollTop, clip = `${Math.max(0, actualTop + height - this.end)}px`;
    if (this.chat.style.getPropertyValue('--fq-page-clip') !== clip) this.chat.style.setProperty('--fq-page-clip', clip);
    this.expectedTop = actualTop;
    this.boundaryCache = { top: actualTop, height };
  }
  turn(direction) {
    if (!this.active()) return;
    clearTimeout(this.scrollSettleTimer); this.scrollSettleTimer = 0;
    if (this.dirty || !this.boundaryCache) this.layout();
    const chat = this.chat; let next;
    if (direction > 0) {
      if (this.end >= this.contentEnd - 2) { this.announce('已到当前加载内容末尾。'); return; }
      next = this.end; this.starts.splice(this.index + 1); this.starts.push(next); this.index++;
    } else if (this.index > 0) next = this.starts[--this.index];
    else {
      const current = this.current(), index = this.messages.indexOf(current);
      next = current && chat.scrollTop > current.top + 3 ? Math.max(current.top, chat.scrollTop - chat.clientHeight + 24) : Math.max(0, (this.messages[index - 1]?.bottom ?? 0) - chat.clientHeight);
    }
    this.clearTurnAnimation();
    chat.scrollTo({ top: next, behavior: 'instant' }); this.expectedTop = chat.scrollTop;
    this.animateTurn(direction);
    this.layout(); chat.dispatchEvent(new Event('fq-page-turn'));
  }
  clearTurnAnimation() { this.animation?.cancel(); this.animation=null; this.paperLayer?.remove(); this.paperLayer=null; }
  animateTurn(direction) {
    const kind=this.getState().animation;
    if(kind==='none'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    if(kind==='slide'){
      this.animation=this.chat.animate([{transform:`translateX(${direction*8}px)`},{transform:'translateX(0)'}],{duration:110,easing:'ease-out'});return;
    }
    if(kind!=='paper')return;
    const rect=this.chat.getBoundingClientRect(),layer=document.createElement('div'),leaf=document.createElement('div');
    layer.className='fq-paper-turn-layer';layer.setAttribute('aria-hidden','true');leaf.className='fq-paper-turn-leaf';
    Object.assign(layer.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`});
    leaf.style.transformOrigin=direction>0?'left center':'right center';layer.append(leaf);document.body.append(layer);this.paperLayer=layer;
    const angle=direction>0?-1:1;
    const animation=this.animation=leaf.animate([
      {transform:'rotateY(0deg)',opacity:1,offset:0},
      {transform:`rotateY(${angle*48}deg)`,opacity:1,offset:.44},
      {transform:`rotateY(${angle*104}deg)`,opacity:.8,offset:.74},
      {transform:`rotateY(${angle*168}deg)`,opacity:0,offset:1},
    ],{duration:410,easing:'cubic-bezier(.2,.55,.25,1)'});
    const cleanup=()=>{layer.remove();if(this.paperLayer===layer)this.paperLayer=null;if(this.animation===animation)this.animation=null;};
    animation.finished.then(cleanup,cleanup);
  }
  label(resolvedCurrent) {
    if (this.generation) return '生成中'; if (this.editing) return '编辑中';
    const current = resolvedCurrent === undefined ? this.current() : resolvedCurrent;
    const page = current ? current.first + Math.min(current.pages, Math.floor(Math.max(0, this.chat.scrollTop - current.top) / Math.max(1, this.height - 24)) + 1) : 1;
    return `${page} / ${Math.max(1, this.count)}`;
  }
  onScroll() {
    const top = this.chat.scrollTop;
    if (!this.scrollSettleTimer && Math.abs(top - (this.expectedTop ?? top)) <= 2) { this.layout(); return; }
    // 手动纵向滑动期间先解除裁切，不逐帧调用 elementFromPoint / caretPositionFromPoint；停滑后再探测一次边界。
    this.starts = [top]; this.index = 0; this.expectedTop = top;
    if (this.chat.style.getPropertyValue('--fq-page-clip') !== '0px') this.chat.style.setProperty('--fq-page-clip', '0px');
    clearTimeout(this.scrollSettleTimer);
    this.scrollSettleTimer = setTimeout(() => { this.scrollSettleTimer = 0; if (this.active()) this.layout(); }, 130);
  }
  destroy() { clearTimeout(this.scrollSettleTimer); this.scrollSettleTimer = 0; this.gestureController?.abort(); this.gestureController = null; this.messages = this.boundaryCache = null; this.clearTurnAnimation(); this.tail.remove(); this.chat.removeAttribute('data-fq-page-fallback'); for (const key of ['--fq-page-clip', '--fq-page-height']) this.chat.style.removeProperty(key); }
}
