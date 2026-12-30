/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 顶栏名字保留原生点击和键盘激活。拖动、取消和长按后不再触发轻点。
export function bindReaderTitle(reader, signal) {
  const title = reader.readerTitle;
  let press, suppressClick = false;
  const cancel = () => {
    if (!press) return;
    clearTimeout(press.timer);
    press = null;
    suppressClick = true;
  };
  const showBooks = () => {
    reader.toggleReadingOptions(false);
    reader.enhancements.editorial.openBookSwitcher().catch(error => reader.notice(error.message));
  };
  title.addEventListener('pointerdown', event => {
    cancel();
    if (!event.isPrimary || event.button !== 0 || title.disabled) return;
    suppressClick = false;
    const key = reader.chatKey;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => {
      cancel();
      if (key === reader.chatKey && !title.disabled && title.getClientRects().length) showBooks();
    }, 500) };
    if (event.isTrusted) title.setPointerCapture(event.pointerId);
  }, { signal });
  title.addEventListener('pointermove', event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) cancel();
  }, { signal, passive: true });
  title.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return;
    clearTimeout(press.timer);
    press = null;
  }, { signal });
  for (const type of ['pointercancel', 'lostpointercapture']) title.addEventListener(type, cancel, { signal });
  window.addEventListener('blur', cancel, { signal });
  signal.addEventListener('abort', cancel, { once: true });
  // 长按时面板已出现在手指下方，阻止松手后的合成点击落到遮罩上把面板关闭。
  title.addEventListener('touchend', event => {
    if (suppressClick && event.cancelable) event.preventDefault();
  }, { signal, passive: false });
  title.addEventListener('click', event => {
    if (suppressClick && (event.detail || event.pointerType)) { event.preventDefault(); event.stopPropagation(); }
  }, { signal });
  title.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  title.addEventListener('keydown', event => {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    if (!event.repeat) showBooks();
  }, { signal });
}

// 单击编辑延迟识别，双击设置优先；选择文字、滑动、收起浮层均不编辑。
export function installReadingInteractions(reader, signal) {
  const chat = reader.chat;
  const excluded = 'input,textarea,select,button,a,details,summary,dialog,form,canvas,audio,video,iframe,object,embed,svg,table,pre,.mes_reasoning_details,[contenteditable="true"],[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="switch"],[role="slider"],[tabindex]:not([tabindex="-1"]),[onclick],[data-action],.mes_button,.mes_edit_buttons';
  const plain = (target, event) => {
    if (!(target instanceof Element) || event?.composedPath?.().some(node => node instanceof ShadowRoot)) return false;
    if (!target.closest('#chat > .mes .mes_text') || target.closest(excluded)) return false;
    // 排除卡片及第三方容器元素，仅保留普通阅读段落与基础行内排版元素。
    if (target.closest('#chat > .mes .mes_text :is(div, section, article, aside, nav, header, footer)')) return false;
    for (let el = target; el && el !== chat; el = el.parentElement) if (el.tagName?.includes('-')) return false;
    return true;
  };
  const fastBusy = () => reader.isGenerating || !!reader.editingMessage || document.body.matches('[data-fq-composing],[data-fq-tools]') || !reader.directorySheet.hidden || !reader.floorMenu.hidden || reader.panel.classList.contains('openDrawer');
  const busy = () => fastBusy() || !!document.querySelector('.popup:not([hidden]):not([style*="display: none"]),#fq-share-dialog:not([hidden])');
  let down, previous, singleTimer, lastScroll = -Infinity, ignoreUntil = 0, lastTouch = -Infinity;
  const cancelSingle = () => clearTimeout(singleTimer);
  window.addEventListener('pointerdown', cancelSingle, { signal, capture: true });
  reader.onReadingScroll = () => { lastScroll = performance.now(); previous = null; down = null; cancelSingle(); };
  signal.addEventListener('abort', () => { reader.onReadingScroll = null; }, { once: true });
  const quiet = () => !busy() && performance.now() >= ignoreUntil && performance.now() - lastScroll >= 400;
  const fastQuiet = () => !fastBusy() && performance.now() >= ignoreUntil && performance.now() - lastScroll >= 400;
  const edit = target => {
    if (document.body.hasAttribute('data-fq-ui-hidden')) { reader.setImmersiveUiHidden(false); return; }
    if (reader.state.focusSpotlight && !reader.pager.active()) return;
    const immersive = reader.state.mode === 'immersive', menu = reader.state.textEdit === 'menu' && immersive;
    const enabled = menu || reader.state.textEdit === 'all' || reader.state.textEdit === 'immersive' && immersive;
    if (!enabled || !quiet() || window.getSelection()?.isCollapsed === false) return;
    const message = target.closest('#chat > .mes'), button = message?.querySelector('.mes_edit');
    if (menu) { reader.openFloorMenu(message); return; }
    if (button && !button.hasAttribute('disabled')) button.click();
  };
  const settings = () => {
    cancelSingle(); previous = null;
    if (reader.state.mode !== 'immersive' || !quiet()) return false;
    window.getSelection()?.removeAllRanges(); reader.showReaderTools(true); ignoreUntil = performance.now() + 450; return true;
  };
  chat.addEventListener('click', event => {
    if (!plain(event.target, event) || reader.state.mode !== 'immersive') return;
    if (document.body.hasAttribute('data-fq-composing') || !reader.readingSheet.hidden) {
      event.preventDefault(); event.stopImmediatePropagation(); reader.compose(false); reader.showReaderTools(false);
      ignoreUntil = performance.now() + 450; previous = null; down = null; cancelSingle();
    }
  }, { signal, capture: true });
  chat.addEventListener('pointerdown', event => {
    down = null;
    if (event.button !== 0 || !fastQuiet() || !plain(event.target, event)) return;
    down = { x: event.clientX, y: event.clientY, top: chat.scrollTop, time: performance.now(), selected: window.getSelection()?.isCollapsed === false };
  }, { signal, passive: true });
  chat.addEventListener('pointermove', event => {
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) { down = null; previous = null; cancelSingle(); }
  }, { signal, passive: true });
  chat.addEventListener('pointercancel', () => { down = previous = null; cancelSingle(); }, { signal, passive: true });
  chat.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch') return;
    if (!down || down.selected || performance.now() - down.time > 300 || Math.abs(chat.scrollTop - down.top) > 2 || !plain(event.target, event)) { previous = null; return; }
    const now = performance.now(), message = event.target.closest('.mes');
    if (previous && previous.message === message && now - previous.time < 340 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 22) {
      if (settings()) lastTouch = now;
    } else previous = { message, time: now, x: event.clientX, y: event.clientY };
  }, { signal, passive: true });
  chat.addEventListener('dblclick', event => {
    if (performance.now() - lastTouch < 450 || !plain(event.target, event) || !down || down.selected || performance.now() - down.time > 400 || Math.abs(chat.scrollTop - down.top) > 2) return;
    if (settings()) { event.preventDefault(); event.stopPropagation(); }
  }, { signal });
  chat.addEventListener('click', event => {
    if (!plain(event.target, event) || event.defaultPrevented || event.detail > 1 || !down || down.selected || performance.now() - down.time > 300 || Math.abs(chat.scrollTop - down.top) > 2 || reader.pager.active() && reader.pager.edge(event)) return;
    if (!quiet() || window.getSelection()?.isCollapsed === false) return;
    const target = event.target, top = chat.scrollTop;
    // 先给双击／选字和卡片自己的事件处理留出时间，再执行一次单击编辑。
    singleTimer = setTimeout(() => { if (target.isConnected && !event.defaultPrevented && Math.abs(chat.scrollTop - top) < 2) edit(target); }, 300);
  }, { signal });
  signal.addEventListener('abort', cancelSingle, { once: true });
  chat.addEventListener('click', event => {
    const button = event.target.closest('.mes_edit'); if (!button) return;
    const message = button.closest('#chat > .mes'); if (!message || reader.editingMessage === message) return;
    reader.finishEditing?.();
    const anchor = reader.anchor(), chatKey = reader.chatKey, scrollToken = reader.scrollGeneration;
    const library = reader.state.appearancePolicy === 'library' && reader.state.mode === 'immersive';
    const view = library ? chat.getBoundingClientRect() : null;
    const before = library ? message.getBoundingClientRect() : null;
    const visible = library && before.bottom > view.top && before.top < view.bottom;
    // 从输入栏点铅笔时，先记下键盘和输入栏收起之前的位置。
    if (library && document.body.hasAttribute('data-fq-composing')) reader.compose(false, false);
    reader.editingMessage = message; reader.pager.setEditing(true);
    reader.attribute(document.body, 'data-fq-editing', ''); reader.updateControls();
    let seenEditor = !!message.querySelector('.edit_textarea');
    // 原生负责聚焦和选区。只补偿替换正文造成的位移，长楼层允许保留负偏移。
    let editFrame = 0;
    const placeEditor = editor => {
      if (!reader.active || reader.editingMessage !== message || reader.chatKey !== chatKey ||
          !reader.canRestoreScroll(scrollToken) || !editor.isConnected) return;
      const viewport = chat.getBoundingClientRect(), box = editor.getBoundingClientRect();
      if (!viewport.height || !box.height) return;
      const shift = visible ? message.getBoundingClientRect().top - viewport.top - (before.top - view.top) : 0;
      const margin = Math.min(48, box.height, viewport.height / 2);
      const delta = Math.max(box.top - viewport.bottom + margin, Math.min(shift, box.bottom - viewport.top - margin));
      if (Math.abs(delta) > 1) reader.setChatScrollTop(chat.scrollTop + delta);
    };
    const finish = () => {
      cancelAnimationFrame(editFrame);
      observer.disconnect(); clearTimeout(timeout);
      if (reader.editingMessage !== message) return;
      reader.editingMessage = null; reader.finishEditing = null;
      reader.attribute(document.body, 'data-fq-editing', null); reader.pager.setEditing(false);
      if (reader.active && !signal.aborted) {
        requestAnimationFrame(() => {
          if (!reader.active || signal.aborted || reader.editingMessage || reader.chatKey !== chatKey) return;
          // 酒馆保存或取消时直接移除输入框，WebKit 不一定派发 focusout。
          reader.syncViewport?.();
          if (anchor) reader.restoreAnchor(anchor, scrollToken);
          reader.pager.reset(); reader.queueLayout(false);
        });
      }
    };
    const check = () => {
      if (!chat.contains(message)) { finish(); return; }
      const editor = message.querySelector('.edit_textarea');
      if (!editor) { if (seenEditor) finish(); return; }
      if (seenEditor) return;
      seenEditor = true;
      if (library) editFrame = requestAnimationFrame(() => placeEditor(editor));
    };
    const observer = new MutationObserver(check);
    observer.observe(message, { subtree: true, childList: true });
    observer.observe(chat, { childList: true });
    const timeout = setTimeout(() => { check(); if (!seenEditor) finish(); }, 1500);
    reader.finishEditing = finish;
  }, { signal });
  signal.addEventListener('abort', () => { reader.finishEditing?.(); }, { once: true });
}
