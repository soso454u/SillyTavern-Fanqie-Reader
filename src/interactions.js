/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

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
    const offset = library && before.bottom > view.top && before.top < view.bottom ? before.top - view.top : 0;
    reader.editingMessage = message; reader.pager.setEditing(true);
    reader.attribute(document.body, 'data-fq-editing', ''); reader.updateControls();
    let seenEditor = !!message.querySelector('.edit_textarea');
    // 原生编辑会替换整段正文、聚焦并把光标移到末尾。只在编辑器首次出现时定位。
    const placeEditor = editor => {
      if (!reader.active || reader.editingMessage !== message || reader.chatKey !== chatKey ||
          !reader.canRestoreScroll(scrollToken) || !editor.isConnected) return;
      const rect = message.getBoundingClientRect(), viewport = chat.getBoundingClientRect();
      const editorTop = editor.getBoundingClientRect().top - rect.top;
      const top = Math.max(0, Math.min(offset, viewport.height - editorTop - 48));
      reader.setChatScrollTop(chat.scrollTop + rect.top - viewport.top - top);
    };
    const finish = () => {
      if (library && before.height > view.height) message.style.removeProperty('--fq-edit-floor-height');
      observer.disconnect(); clearTimeout(timeout);
      if (reader.editingMessage !== message) return;
      reader.editingMessage = null; reader.finishEditing = null;
      reader.attribute(document.body, 'data-fq-editing', null); reader.pager.setEditing(false);
      if (reader.active && !signal.aborted) {
        requestAnimationFrame(() => {
          if (!reader.active || signal.aborted || reader.editingMessage || reader.chatKey !== chatKey) return;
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
      if (!library) return;
      // 长楼层换成限高文本框后，保留一屏的空间，避免末层缩短时露出历史入口。
      if (before.height > view.height) message.style.setProperty('--fq-edit-floor-height', view.height + 'px');
      placeEditor(editor);
      // 编辑区内部按原阅读进度显示长文本，不重设酒馆的选区。
      if (offset < 0 && editor.scrollHeight > editor.clientHeight) {
        const progress = Math.min(1, -offset / Math.max(1, before.height - view.height));
        editor.scrollTop = progress * (editor.scrollHeight - editor.clientHeight);
      }
      requestAnimationFrame(() => placeEditor(editor));
    };
    const observer = new MutationObserver(check);
    observer.observe(message, { subtree: true, childList: true });
    observer.observe(chat, { childList: true });
    const timeout = setTimeout(() => { check(); if (!seenEditor) finish(); }, 1500);
    reader.finishEditing = finish;
  }, { signal });
  signal.addEventListener('abort', () => { reader.finishEditing?.(); }, { once: true });
}
