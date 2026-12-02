/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

/* 视口翻页：只移动原生滚动位置。逐页寻找当前视口边界，不复制消息、不全量排版。 */
export class ViewportPager {
  constructor(chat, getState, announce, signal) {
    this.chat = chat; this.getState = getState; this.announce = announce;
    this.starts = [chat.scrollTop]; this.index = 0; this.end = 0;
    this.generation = false; this.fallback = false;
    this.signal = signal;
    const interactive = 'input,textarea,select,button,a,[contenteditable="true"],iframe,img,video,pre,table,.mes_button,.mes_edit_buttons,.swipe_left,.swipe_right,.swipeRightBlock';
    this.safe = target => !target.closest(interactive) && !document.querySelector('.popup:not([hidden]):not([style*="display: none"])') && window.getSelection()?.isCollapsed !== false;
    this.edge = event => { const rect = chat.getBoundingClientRect(); const x = event.clientX - rect.left; return x < 24 ? -1 : x > rect.width - 24 ? 1 : 0; };
    // 原生 swiped-events 在 document 冒泡阶段切换／生成回复。
    // 在阅读区外壳截断该冒泡；卡片自己的目标与内部事件仍先执行。
    const stopNativeSwipe = event => {
      if (this.getState().mode !== 'immersive') return;
      event.preventDefault(); event.stopPropagation();
    };
    for (const type of ['swiped-left', 'swiped-right']) chat.parentElement.addEventListener(type, stopNativeSwipe, { signal });
    chat.addEventListener('click', event => {
      if (this.getState().mode === 'immersive' && event.target.closest('.swipe_left,.swipe_right,.swipeRightBlock')) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, { signal, capture: true });
    chat.addEventListener('click', event => {
      if (!this.active() || !this.safe(event.target) || this.suppressClick) return;
      const direction = this.edge(event);
      if (direction) { event.preventDefault(); event.stopPropagation(); this.turn(direction); }
    }, { signal });
    let start;
    chat.addEventListener('touchstart', event => {
      start = null;
      if (!this.active() || event.touches.length !== 1 || !this.safe(event.target)) return;
      const touch = event.touches[0];
      start = { x: touch.clientX, y: touch.clientY };
      // 沉浸正文的横滑用于翻页，不交给酒馆生成另一条回复。
      event.stopPropagation();
    }, { signal, capture: true, passive: true });
    chat.addEventListener('touchmove', event => {
      if (!start || event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (Math.abs(touch.clientX - start.x) > Math.abs(touch.clientY - start.y) + 10) { event.preventDefault(); event.stopPropagation(); }
    }, { signal, capture: true, passive: false });
    chat.addEventListener('touchend', event => {
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5 && this.safe(event.target)) {
        event.preventDefault(); event.stopPropagation(); this.turn(dx < 0 ? 1 : -1);
        this.suppressClick = true;
        // 一次性消除合成点击，无持续计时器。
        this.gestureFrame = requestAnimationFrame(() => { this.suppressClick = false; });
      }
      start = null;
    }, { signal, capture: true, passive: false });
    chat.addEventListener('touchcancel', () => { start = null; }, { signal, passive: true });
    document.addEventListener('keydown', event => {
      if (this.getState().mode !== 'immersive' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp'].includes(event.key)) return;
      if (!this.safe(event.target) || event.target.closest('.drawer-content,.popup,dialog,[role="dialog"]')) return;
      if (!this.active() && !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (this.active()) this.turn(['ArrowRight', 'PageDown'].includes(event.key) ? 1 : -1);
    }, { signal, capture: true });
  }
  active() { const state = this.getState(); return state.mode === 'immersive' && state.method === 'pages' && !this.generation && !this.fallback; }
  reset() {
    this.starts = [this.chat.scrollTop]; this.index = 0; this.end = 0;
    this.fallback = false; this.chat.removeAttribute('data-fq-page-fallback');
    this.expectedTop = this.chat.scrollTop;
    this.chat.style.removeProperty('--fq-page-clip');
  }
  pauseGeneration(value) {
    this.generation = value;
    this.chat.toggleAttribute('data-fq-page-fallback', value || this.fallback);
    if (!value) this.reset();
  }
  boundary() {
    const chat = this.chat, rect = chat.getBoundingClientRect();
    const top = chat.scrollTop;
    const bottom = rect.top + chat.clientHeight;
    if (top + chat.clientHeight >= chat.scrollHeight - 2) return chat.scrollHeight;
    let edge = top + chat.clientHeight;
    // 五个采样点足够找到最后一行或跨越底边的复杂内容。
    for (const fraction of [.15, .35, .5, .7, .85]) {
      const x = rect.left + rect.width * fraction, y = bottom - 3;
      const target = document.elementFromPoint(x, y);
      if (!target || !chat.contains(target)) continue;
      const complex = target.closest('pre,table,iframe,img,video,.mes_text > div');
      if (complex) {
        const blockRect = complex.getBoundingClientRect();
        // 长卡片按屏阅读，不改卡片 DOM，也不悄悄切回纵向滚动。
        if (blockRect.height > chat.clientHeight - 24) continue;
        if (blockRect.bottom > bottom - 2 && blockRect.top > rect.top + 32) edge = Math.min(edge, top + blockRect.top - rect.top);
        continue;
      }
      let range;
      if (document.caretPositionFromPoint) {
        const caret = document.caretPositionFromPoint(x, y);
        if (caret) { range = document.createRange(); range.setStart(caret.offsetNode, caret.offset); range.collapse(true); }
      } else range = document.caretRangeFromPoint?.(x, y);
      if (!range || !chat.contains(range.startContainer)) continue;
      const node = range.startContainer;
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const offset = Math.min(range.startOffset, Math.max(0, node.length - 1));
      range.setStart(node, offset); range.setEnd(node, Math.min(node.length, offset + 1));
      const line = range.getBoundingClientRect();
      if (line.height && line.top > rect.top + 32 && line.bottom > bottom - 3) edge = Math.min(edge, top + line.top - rect.top - 1);
    }
    return Math.max(top + 32, edge);
  }
  layout() {
    if (!this.active()) { this.chat.style.removeProperty('--fq-page-clip'); return; }
    // 上一页的裁切不能影响本页边界的命中检测。
    this.chat.style.removeProperty('--fq-page-clip');
    const edge = this.boundary();
    if (edge === null) { this.fallback = true; this.chat.setAttribute('data-fq-page-fallback', ''); this.announce('当前大卡片／嵌入内容已回退连续滑动，可在页脚恢复翻页。'); return; }
    this.end = edge;
    const cut = Math.max(0, this.chat.scrollTop + this.chat.clientHeight - edge);
    this.chat.style.setProperty('--fq-page-clip', `${cut}px`);
  }
  turn(direction) {
    if (!this.active()) return;
    this.layout();
    if (!this.active()) return;
    const chat = this.chat;
    let next;
    if (direction > 0) {
      next = this.end;
      if (chat.scrollTop + chat.clientHeight >= chat.scrollHeight - 2) { this.announce('已到当前加载内容末尾。'); return; }
      this.starts.splice(this.index + 1); this.starts.push(next); this.index++;
    } else if (this.index > 0) next = this.starts[--this.index];
    else next = Math.max(0, chat.scrollTop - chat.clientHeight + 40);
    chat.scrollTo({ top: next, behavior: 'instant' });
    this.expectedTop = chat.scrollTop;
    if (this.getState().animation === 'slide' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.animation?.cancel();
      this.animation = chat.animate([{ transform: `translateX(${direction * 8}px)` }, { transform: 'translateX(0)' }], { duration: 110, easing: 'ease-out' });
    }
    this.layout();
  }
  label() {
    if (this.generation) return '生成中';
    if (this.fallback) return '连续滑动';
    const count = Math.max(1, Math.ceil(this.chat.scrollHeight / Math.max(1, this.chat.clientHeight - 24)));
    const page = Math.min(count, Math.floor(this.chat.scrollTop / Math.max(1, this.chat.clientHeight - 24)) + 1);
    return `${page} / ${count}`;
  }
  onScroll() {
    if (Math.abs(this.chat.scrollTop - (this.expectedTop ?? this.chat.scrollTop)) > 2) this.reset();
    this.layout();
  }
  destroy() { cancelAnimationFrame(this.gestureFrame); this.animation?.cancel(); this.chat.removeAttribute('data-fq-page-fallback'); this.chat.style.removeProperty('--fq-page-clip'); }
}
