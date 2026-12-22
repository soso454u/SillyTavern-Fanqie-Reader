/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { playPageTurnSound } from './sound.js';
import { resolveTapZone } from './ergonomics.js';
import { perfStart, perfEnd } from './perf.js';

/* 在原生消息流上分页，按可见正文边界裁切。 */
export class ViewportPager {
  constructor(chat, getState, announce, signal, getMessages, onMenu = null, scrollGuard = {}) {
    this.chat = chat; this.getState = getState; this.announce = announce; this.onMenu = onMenu;
    this.getMessages = getMessages ?? (() => [...chat.querySelectorAll(':scope > .mes[mesid]:not([mesid=""])')]);
    this.signal = signal; this.scrollGuard = scrollGuard; this.starts = []; this.expectedTop = null; this.index = 0; this.end = 0;
    this.generation = this.editing = this.fallback = false; this.invalidate();
    this.tail = document.createElement('div'); this.tail.className = 'fq-page-tail'; this.tail.setAttribute('aria-hidden', 'true'); chat.append(this.tail);
    const interactive = 'input,textarea,select,button,a,details,dialog,form,canvas,audio,svg,object,embed,[contenteditable="true"],iframe,img,video,pre,table,summary,[role="button"],[role="tab"],[role="slider"],[role="switch"],[role="menuitem"],[tabindex]:not([tabindex="-1"]),[onclick],.mes_button,.mes_edit_buttons';
    const hasCustomOrShadow = (target, event) => {
      if (event?.composedPath?.().some(node => node instanceof ShadowRoot)) return true;
      for (let el = target; el && el !== chat; el = el.parentElement) {
        if (el.tagName?.includes('-')) return true;
        if (el.closest?.('.mes_text') && (el.scrollWidth > el.clientWidth + 2 ||
          el.scrollHeight > el.clientHeight + 2 && /^(auto|scroll)$/.test(getComputedStyle(el).overflowY))) return true;
      }
      return false;
    };
    this.fastSafe = (target, event) => target instanceof Element && !target.closest(interactive) && !hasCustomOrShadow(target, event) && window.getSelection()?.isCollapsed !== false && !document.body.matches('[data-fq-composing],[data-fq-tools]') && !document.getElementById('fq-directory-sheet')?.matches(':not([hidden])') && !document.getElementById('fq-share-dialog')?.open;
    this.safe = (target, event) => this.fastSafe(target, event) && !document.querySelector('.popup:not([hidden]):not([style*="display: none"])');
    this.edge = event => {
      const rect = chat.getBoundingClientRect(), mode = this.getState().tapZoneMode || 'edge';
      if (mode === 'edge' && document.body.dataset.fqReaderStyle === 'jjwxc') {
        const x = event.clientX - rect.left, zone = Math.min(140, Math.max(48, rect.width * .28));
        return x < zone ? 'prev' : x > rect.width - zone ? 'next' : 'none';
      }
      return resolveTapZone(event.clientX, event.clientY, rect, mode);
    };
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
      const zone = this.edge(event);
      if (zone === 'prev' || zone === 'next') { event.preventDefault(); event.stopPropagation(); this.turn(zone === 'next' ? 1 : -1); }
      else if (zone === 'menu') { event.preventDefault(); event.stopPropagation(); this.onMenu?.(); }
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
          if (dy >= 8 && dy >= dx) {
            if (event.cancelable) event.preventDefault();
            return;
          }
          if (Math.max(dx, dy) < 12) return;
          if (dx <= dy * 1.5) {
            if (event.cancelable) event.preventDefault();
            return;
          }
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
        if (!x || Math.abs(x) < Math.abs(y) * 1.35) {
          if (event.cancelable) event.preventDefault();
          wheelX = 0; return;
        }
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
  invalidate() { this.dirty = true; this.boundaryCache = null; }
  invalidateMessage() { this.invalidate(); }
  reset() {
    clearTimeout(this.scrollSettleTimer); this.scrollSettleTimer = 0; this.clearTurnAnimation();
    // 清除旧页历史与坐标，等真正测量新页面时再记录起点。
    this.starts = []; this.index = 0; this.end = 0; this.expectedTop = null; this.fallback = false;
    this.messages = this.topEntry = null; this.geometry?.clear();
    this.invalidate(false); this.chat.style.removeProperty('--fq-page-clip'); this.syncPause();
  }
  syncPause() { this.chat.toggleAttribute('data-fq-page-fallback', this.generation || this.editing || this.fallback); this.syncGestures(); }
  pauseGeneration(value) { this.generation = value; this.reset(); }
  setEditing(value) { this.editing = value; this.reset(); }
  metrics() {
    if (!this.active()) return;
    const scrollToken = this.scrollGuard.token?.();
    const height = this.chat.clientHeight, width = this.chat.clientWidth;
    if (this.tail.nextElementSibling) { this.chat.append(this.tail); this.dirty = true; }
    if (!this.dirty && this.height === height && this.width === width && this.childCount === this.chat.childElementCount) return;
    const perfAt = perfStart();
    // 键盘伸缩只改变可见高度，重算分页边界时保留当前滚动位置。
    const composing = document.body.matches('[data-fq-enabled][data-fq-composing]') && matchMedia('(pointer: coarse)').matches;
    const reflow = this.width !== width || (!composing && this.height !== height);
    const previous = this.messages && this.measuredTop === this.chat.scrollTop && reflow ? this.topEntry : null;
    const ratio = previous ? Math.max(0, (this.chat.scrollTop - previous.top) / (previous.bottom - previous.top)) : 0;
    this.height = height; this.width = width; this.childCount = this.chat.childElementCount; this.dirty = false;
    this.boundaryCache = null;
    const pageHeight = `${height}px`;
    if (this.chat.style.getPropertyValue('--fq-page-height') !== pageHeight) this.chat.style.setProperty('--fq-page-height', pageHeight);
    const top = this.chat.scrollTop;
    if (!this.starts.length) { this.starts.push(top); this.expectedTop = top; }
    this.messages = this.getMessages();
    this.geometry = new Map();
    this.origin = this.chat.getBoundingClientRect().top + this.chat.clientTop - top;
    // 总页数只需要末条可见消息的底边。其余坐标按阅读位置二分查找。
    let last;
    for (let i = this.messages.length - 1; i >= 0 && !last; i--) last = this.measure(this.messages[i]);
    this.contentEnd = last?.bottom ?? 0;
    if (previous && this.messages.includes(previous.node)) {
      const current = this.measure(previous.node);
      if (current && this.scrollGuard.canRestore?.(scrollToken) !== false) {
        this.chat.scrollTop = current.top + ratio * (current.bottom - current.top); this.expectedTop = this.chat.scrollTop;
        this.scrollGuard.afterWrite?.(this.chat.scrollTop); this.starts = [this.chat.scrollTop]; this.index = 0;
      }
    }
    this.measuredTop = this.chat.scrollTop;
    this.origin += top - this.measuredTop;
    this.topEntry = this.entryAt(this.measuredTop);
    perfEnd('pager.metrics', perfAt, this.geometry.size);
  }
  measure(node) {
    if (!this.geometry.has(node)) {
      const rect = node.getBoundingClientRect();
      this.geometry.set(node, rect.bottom > rect.top ? { node, top: rect.top - this.origin, bottom: rect.bottom - this.origin } : null);
    }
    return this.geometry.get(node);
  }
  entryAt(line) {
    let low = 0, high = this.messages.length, result;
    while (low < high) {
      const mid = (low + high) >> 1;
      // 隐藏楼层没有可比较的坐标，找到右侧最近的有效探针。
      let i = mid, entry;
      while (i < high && !(entry = this.measure(this.messages[i]))) i++;
      if (entry && entry.bottom <= line + 2) low = i + 1;
      else { if (entry) result = entry; high = mid; }
    }
    return result;
  }
  current(fraction = 0) {
    this.metrics();
    const top = this.chat.scrollTop;
    if (fraction || this.measuredTop !== top) this.origin = this.chat.getBoundingClientRect().top + this.chat.clientTop - top;
    if (fraction) return this.entryAt(top + this.height * fraction);
    if (this.measuredTop !== top) {
      this.topEntry = this.entryAt(top);
      this.measuredTop = top;
    }
    return this.topEntry;
  }
  boundary() {
    const perfAt = perfStart();
    try { return this.measureBoundary(); } finally { perfEnd('pager.boundary', perfAt); }
  }
  measureBoundary() {
    const chat = this.chat;
    this.metrics();
    const rect = chat.getBoundingClientRect(), top = chat.scrollTop, viewTop = rect.top + chat.clientTop;
    if (this.measuredTop !== top) {
      this.origin = viewTop - top;
      this.topEntry = this.entryAt(top);
      this.measuredTop = top;
    }
    const bottom = viewTop + chat.clientHeight;
    let edge = Math.min(top + chat.clientHeight, this.contentEnd);
    if (edge < top + chat.clientHeight - 2) return edge;
    // 小卡片和半行不截断；长卡片仍按屏幕继续，不改其 DOM。
    for (const fraction of [.15, .35, .5, .7, .85]) {
      const x = rect.left + rect.width * fraction, y = bottom - 3, target = document.elementFromPoint(x, y);
      if (!target || !chat.contains(target)) continue;
      const complex = target.closest('pre,table,iframe,img,video,.mes_text > div');
      if (complex) {
        const block = complex.getBoundingClientRect();
        if (block.height < chat.clientHeight - 24 && block.bottom > bottom - 2 && block.top > viewTop + 32) edge = Math.min(edge, top + block.top - viewTop);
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
      if (line.height && line.top > viewTop + 32 && line.bottom > bottom - 3) edge = Math.min(edge, top + line.top - viewTop - 1);
    }
    return Math.max(top + 32, edge);
  }
  layout() {
    if (!this.active()) { if (this.chat.style.getPropertyValue('--fq-page-clip')) this.chat.style.removeProperty('--fq-page-clip'); return; }
    const top = this.chat.scrollTop, height = this.chat.clientHeight;
    if (!this.dirty && this.boundaryCache?.top === top && this.boundaryCache.height === height && this.width === this.chat.clientWidth && this.childCount === this.chat.childElementCount) return;
    // 命中缓存时不重复解除裁切及探测文本；尺寸／正文变化明确失效。
    const perfAt = perfStart();
    if (this.chat.style.getPropertyValue('--fq-page-clip') !== '0px') this.chat.style.setProperty('--fq-page-clip', '0px');
    this.end = this.boundary();
    const actualTop = this.chat.scrollTop, clip = `${Math.max(0, actualTop + height - this.end)}px`;
    if (this.chat.style.getPropertyValue('--fq-page-clip') !== clip) this.chat.style.setProperty('--fq-page-clip', clip);
    this.expectedTop = actualTop;
    this.boundaryCache = { top: actualTop, height };
    perfEnd('pager.layout', perfAt);
  }
  turn(direction) {
    if (!this.active()) return;
    this.scrollGuard.begin?.();
    clearTimeout(this.scrollSettleTimer); this.scrollSettleTimer = 0;
    this.layout();
    const chat = this.chat; let next;
    if (direction > 0) {
      if (this.end >= this.contentEnd - 2) { this.announce('已到当前加载内容末尾。'); return; }
      next = this.end; this.starts.splice(this.index + 1); this.starts.push(next); this.index++;
    } else if (this.index > 0) next = this.starts[--this.index];
    else next = Math.max(0, chat.scrollTop - chat.clientHeight + 24);
    this.clearTurnAnimation();
    chat.scrollTo({ top: next, behavior: 'instant' }); this.expectedTop = chat.scrollTop; this.scrollGuard.afterWrite?.(chat.scrollTop);
    this.layout();
    this.animateTurn(direction);
    if (this.getState().pageSound) playPageTurnSound();
    chat.dispatchEvent(new Event('fq-page-turn'));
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
  label() {
    if (this.generation) return '生成中'; if (this.editing) return '编辑中';
    this.metrics();
    const height = Math.max(1, this.height);
    const total = Math.max(1, Math.ceil(this.contentEnd / height));
    const page = this.end >= this.contentEnd - 2 ? total : Math.min(total, Math.round(this.chat.scrollTop / height) + 1);
    return `${page} / ${total}`;
  }
  onScroll(onSettled) {
    const top = this.chat.scrollTop;
    if (!this.scrollSettleTimer && Math.abs(top - (this.expectedTop ?? top)) <= 2) { this.layout(); return; }
    // 手动纵向滑动期间先解除裁切，不逐帧调用 elementFromPoint / caretPositionFromPoint；停滑后再探测一次边界。
    this.starts = [top]; this.index = 0; this.expectedTop = top;
    // 松开裁切后即使滑回原位也要重新裁切，不能继续沿用上一页的末页状态。
    this.boundaryCache = null; this.end = 0;
    if (this.chat.style.getPropertyValue('--fq-page-clip') !== '0px') this.chat.style.setProperty('--fq-page-clip', '0px');
    clearTimeout(this.scrollSettleTimer);
    const scrollToken = this.scrollGuard.token?.();
    this.scrollSettleTimer = setTimeout(() => {
      this.scrollSettleTimer = 0;
      // 页边界可先测量。是否允许回写滚动位置仍由 metrics 中的 canRestore 判断。
      if (this.signal.aborted || !this.active() || this.scrollGuard.token?.() !== scrollToken) return;
      this.layout();
      onSettled?.();
    }, 130);
  }
  destroy() { clearTimeout(this.scrollSettleTimer); this.scrollSettleTimer = 0; this.gestureController?.abort(); this.gestureController = null; this.messages = this.topEntry = this.geometry = this.boundaryCache = null; this.clearTurnAnimation(); this.tail.remove(); this.chat.removeAttribute('data-fq-page-fallback'); for (const key of ['--fq-page-clip', '--fq-page-height']) this.chat.style.removeProperty(key); }
}
