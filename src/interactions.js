/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 单击编辑延迟识别，双击设置优先；选择文字、滑动、收起浮层均不编辑。
export function installReadingInteractions(reader, signal) {
  const chat = reader.chat;
  const excluded = 'input,textarea,select,button,a,summary,label,iframe,img,video,pre,table,[contenteditable="true"],[role="button"],[role="link"],[onclick],[data-action],.mes_button,.mes_edit_buttons';
  const plain = target => target instanceof Element && target.closest('#chat > .mes .mes_text') && !target.closest(excluded);
  const busy = () => reader.isGenerating || !!reader.editingMessage || document.body.matches('[data-fq-composing],[data-fq-tools]') || !reader.directorySheet.hidden || reader.panel.classList.contains('openDrawer') || !!document.querySelector('.popup:not([hidden]):not([style*="display: none"]),#fq-share-dialog:not([hidden])');
  let down, previous, singleTimer, lastScroll = -Infinity, ignoreUntil = 0, lastTouch = -Infinity;
  const cancelSingle = () => clearTimeout(singleTimer);
  window.addEventListener('pointerdown', cancelSingle, { signal, capture: true });
  chat.addEventListener('scroll', () => { lastScroll = performance.now(); previous = null; down = null; cancelSingle(); }, { signal, passive: true });
  const quiet = () => !busy() && performance.now() >= ignoreUntil && performance.now() - lastScroll >= 400;
  const edit = target => {
    const enabled = reader.state.textEdit === 'all' || reader.state.textEdit === 'immersive' && reader.state.mode === 'immersive';
    if (!enabled || !quiet() || window.getSelection()?.isCollapsed === false) return;
    const message = target.closest('#chat > .mes'), button = message?.querySelector('.mes_edit');
    if (button && !button.hasAttribute('disabled')) button.click();
  };
  const settings = () => {
    cancelSingle(); previous = null;
    if (reader.state.mode !== 'immersive' || !quiet()) return false;
    window.getSelection()?.removeAllRanges(); reader.showReaderTools(true); ignoreUntil = performance.now() + 450; return true;
  };
  chat.addEventListener('click', event => {
    if (!plain(event.target) || reader.state.mode !== 'immersive') return;
    if (document.body.hasAttribute('data-fq-composing') || !reader.readingSheet.hidden) {
      event.preventDefault(); event.stopImmediatePropagation(); reader.compose(false); reader.showReaderTools(false);
      ignoreUntil = performance.now() + 450; previous = null; down = null; cancelSingle();
    }
  }, { signal, capture: true });
  chat.addEventListener('pointerdown', event => {
    down = null;
    if (event.button !== 0 || !plain(event.target) || !quiet()) return;
    down = { x: event.clientX, y: event.clientY, top: chat.scrollTop, time: performance.now(), selected: window.getSelection()?.isCollapsed === false };
  }, { signal, passive: true });
  chat.addEventListener('pointermove', event => {
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) { down = null; previous = null; cancelSingle(); }
  }, { signal, passive: true });
  chat.addEventListener('pointercancel', () => { down = previous = null; cancelSingle(); }, { signal, passive: true });
  chat.addEventListener('pointerup', event => {
    if (event.pointerType !== 'touch') return;
    if (!down || down.selected || performance.now() - down.time > 300 || Math.abs(chat.scrollTop - down.top) > 2 || !plain(event.target)) { previous = null; return; }
    const now = performance.now(), message = event.target.closest('.mes');
    if (previous && previous.message === message && now - previous.time < 340 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 22) {
      if (settings()) { event.preventDefault(); lastTouch = now; }
    } else previous = { message, time: now, x: event.clientX, y: event.clientY };
  }, { signal, passive: false });
  chat.addEventListener('dblclick', event => {
    if (performance.now() - lastTouch < 450 || !plain(event.target) || !down || down.selected || performance.now() - down.time > 400 || Math.abs(chat.scrollTop - down.top) > 2) return;
    if (settings()) { event.preventDefault(); event.stopPropagation(); }
  }, { signal });
  chat.addEventListener('click', event => {
    if (!plain(event.target) || event.defaultPrevented || event.detail > 1 || !down || down.selected || performance.now() - down.time > 300 || Math.abs(chat.scrollTop - down.top) > 2 || reader.pager.active() && reader.pager.edge(event)) return;
    if (!quiet() || window.getSelection()?.isCollapsed === false) return;
    const target = event.target, top = chat.scrollTop;
    // 先给双击／选字和卡片自己的事件处理留出时间，再执行一次单击编辑。
    singleTimer = setTimeout(() => { if (target.isConnected && !event.defaultPrevented && Math.abs(chat.scrollTop - top) < 2) edit(target); }, 350);
  }, { signal });
  signal.addEventListener('abort', cancelSingle, { once: true });
  chat.addEventListener('click', event => {
    const button = event.target.closest('.mes_edit'); if (!button) return;
    const message = button.closest('#chat > .mes'); if (!message || reader.editingMessage === message) return;
    reader.finishEditing?.();
    const anchor = reader.anchor();
    reader.editingMessage = message; reader.pager.setEditing(true);
    reader.attribute(document.body, 'data-fq-editing', ''); reader.updateControls();
    let seenEditor = !!message.querySelector('.edit_textarea'), frame = 0;
    const finish = () => {
      observer.disconnect(); clearTimeout(timeout); cancelAnimationFrame(frame);
      if (reader.editingMessage !== message) return;
      reader.editingMessage = null; reader.finishEditing = null;
      reader.attribute(document.body, 'data-fq-editing', null); reader.pager.setEditing(false);
      if (reader.active && !signal.aborted) {
        frame = requestAnimationFrame(() => { if (!reader.active) return; if (anchor) reader.restoreAnchor(anchor); reader.pager.reset(); reader.queueLayout(); });
      }
    };
    const check = () => { const editor = message.querySelector('.edit_textarea'); if (editor) seenEditor = true; else if (seenEditor) finish(); };
    const observer = new MutationObserver(check);
    observer.observe(message, { subtree: true, childList: true });
    const timeout = setTimeout(() => { check(); if (!seenEditor) finish(); }, 1500);
    reader.finishEditing = finish;
  }, { signal });
  signal.addEventListener('abort', () => { reader.finishEditing?.(); }, { once: true });
}

// 移动端及轻阅读将原生扩展操作收为弹出菜单，不改动按钮节点或原生设置。
export function installMessageActionMenus(reader, signal) {
  const chat=reader.chat, narrow=matchMedia('(max-width: 600px)');let open, hint;
  const close=()=>{
    if(open)reader.attribute(open,'data-fq-menu-open',null);
    if(hint)reader.attribute(hint,'aria-expanded','false');
    open=hint=null;
  };
  const sync=()=>{
    const compact=narrow.matches||reader.state.mode!=='standard';
    reader.attribute(document.body,'data-fq-compact-message-actions',compact?'':null);close();
  };
  const position=()=>{
    if(!open?.isConnected||!hint?.isConnected){close();return;}
    const view=window.visualViewport,left=view?.offsetLeft??0,top=view?.offsetTop??0,width=view?.width??innerWidth,height=view?.height??innerHeight;
    const rect=hint.closest('.mes_buttons').getBoundingClientRect(),w=Math.min(180,width-20),max=Math.max(60,Math.min(340,height-24));
    reader.style(open,'--fq-message-menu-width',`${w}px`);reader.style(open,'--fq-message-menu-height',`${max}px`);
    const h=Math.min(open.scrollHeight,max),below=rect.bottom+7;
    reader.style(open,'--fq-message-menu-x',`${Math.max(left+10,Math.min(rect.right-w,left+width-w-10))}px`);
    reader.style(open,'--fq-message-menu-y',`${Math.max(top+10,Math.min(below+h<=top+height-10?below:rect.top-h-7,top+height-h-10))}px`);
  };
  chat.addEventListener('click',event=>{
    const target=event.target.closest('#chat > .mes > .mes_block > .ch_name .mes_buttons > .extraMesButtonsHint');
    if(!target||!document.body.hasAttribute('data-fq-compact-message-actions'))return;
    const menu=target.parentElement.querySelector(':scope > .extraMesButtons');if(!menu)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(open===menu){close();return;}close();open=menu;hint=target;
    reader.attribute(menu,'data-fq-menu-open','');reader.attribute(target,'aria-expanded','true');position();
  },{signal,capture:true});
  document.addEventListener('click',event=>{if(open&&!event.target.closest('.extraMesButtonsHint')&&(!open.contains(event.target)||event.target.closest('.mes_button')))close();},{signal,capture:true});
  document.addEventListener('keydown',event=>{if(open&&event.key==='Escape'){close();event.preventDefault();}},{signal});
  chat.addEventListener('scroll',close,{signal,passive:true});
  window.addEventListener('resize',position,{signal,passive:true});
  window.visualViewport?.addEventListener('resize',position,{signal,passive:true});
  narrow.addEventListener('change',sync,{signal});reader.syncMessageMenus=sync;sync();
  signal.addEventListener('abort',()=>{close();reader.syncMessageMenus=null;},{once:true});
}
