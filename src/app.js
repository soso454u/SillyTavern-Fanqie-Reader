/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { DEFAULTS, normalize, resolveColors, themeSnapshot } from './config.js';
import { assetURL, imageStore, prepareImage } from './assets.js';
import { buildPanel, syncPanel, buildReadingSheet, syncReadingSheet, element } from './ui.js';
import { ViewportPager } from './pager.js';
import { loadReaderStyles } from './styles.js';

const fonts = {
  system: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
  song: '"Noto Serif CJK SC", "Songti SC", SimSun, serif',
  hei: '"Heiti SC", SimHei, "Microsoft YaHei", sans-serif',
  kai: '"Kaiti SC", KaiTi, STKaiti, serif',
};
const typographyKeys = new Set(['size', 'leading', 'paragraph', 'letter', 'gutter', 'floorGap', 'indent', 'align', 'width', 'font', 'customFont', 'separator', 'mode', 'avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions']);
const complexSelector = 'input,textarea,button,select,a,iframe,img,video,pre,table,[contenteditable="true"]';
export class Reader {
  constructor(host) {
    this.host = host; this.state = normalize(host.load());
    this.active = false; this.tocOffset = 0; this.onlyBookmarks = false;
    this.originalStyles = new Map(); this.originalAttributes = new Map(); this.urls = []; this.bgToken = 0;
    this.chatKey = this.getChatKey(); this.position = null;
  }
  getChatKey() {
    const c = this.host.context();
    const id = c.chatId ?? c.getCurrentChatId?.();
    return id == null ? '' : `${c.groupId ? 'group:' + c.groupId : 'char:' + (c.characters?.[c.characterId]?.avatar ?? c.characterId ?? '')}:${id}`;
  }
  record() { return this.chatKey && Object.hasOwn(this.state.records, this.chatKey) ? this.state.records[this.chatKey] : { id: 0, ratio: 0, bookmarks: [] }; }
  writeRecord(record) {
    if (!this.chatKey) return;
    delete this.state.records[this.chatKey];
    Object.defineProperty(this.state.records, this.chatKey, { value: record, enumerable: true, writable: true, configurable: true });
    const keys = Object.keys(this.state.records);
    if (keys.length > 30) delete this.state.records[keys[0]];
  }
  style(node, name, value) {
    if (!this.originalStyles.has(node)) this.originalStyles.set(node, new Map());
    const map = this.originalStyles.get(node);
    if (!map.has(name)) map.set(name, [node.style.getPropertyValue(name), node.style.getPropertyPriority(name)]);
    node.style.setProperty(name, value);
    map.get(name)[2] = node.style.getPropertyValue(name);
    map.get(name)[3] = node.style.getPropertyPriority(name);
  }
  attribute(node, name, value) {
    if (!this.originalAttributes.has(node)) this.originalAttributes.set(node, new Map());
    const map = this.originalAttributes.get(node);
    if (!map.has(name)) map.set(name, [node.getAttribute(name), value]);
    else map.get(name)[1] = value;
    if (value === null) node.removeAttribute(name); else node.setAttribute(name, value);
  }
  async enable() {
    if (this.active) return;
    const chat = document.getElementById('chat');
    const navbar = document.getElementById('top-settings-holder');
    if (!chat || !navbar) throw new Error('找不到原生聊天区域或顶栏。');
    this.active = true; this.chat = chat; this.isGenerating = false;
    this.abort = new AbortController(); const signal = this.abort.signal;
    const { sheet, loaded } = loadReaderStyles(signal);
    this.sheet = sheet;
    const ui = buildPanel(signal, a => this.action(a).catch(e => this.notice(e.message)), (k, v) => this.setting(k, v));
    Object.assign(this, ui);
    const near = document.getElementById('user-settings-button');
    if (near?.parentElement === navbar) near.after(ui.drawer); else navbar.append(ui.drawer);
    // 原生源码采用直接绑定；仅为新 toggle 绑定一次。保持原生互斥和点外部收起行为。
    ui.toggle.addEventListener('click', async () => {
      try { await this.host.toggleDrawer(ui.toggle); this.syncExpanded(); }
      catch (e) { this.notice(e.message); }
    }, { signal });
    this.drawerObserver = new MutationObserver(() => this.syncExpanded());
    this.drawerObserver.observe(ui.panel, { attributes: true, attributeFilter: ['class'] });
    this.readingBg = element('div', { id: 'fq-reading-background', class: 'fq-background', 'aria-hidden': 'true' });
    this.globalBg = element('div', { id: 'fq-global-background', class: 'fq-background', 'aria-hidden': 'true' });
    document.getElementById('sheld').prepend(this.readingBg);
    document.body.prepend(this.globalBg);
    this.controls = element('nav', { id: 'fq-reading-controls', 'aria-label': '阅读操作' });
    const readerButton = (action, text, label = text) => element('button', { type: 'button', 'data-reader-action': action, text, 'aria-label': label, title: label });
    this.pageLabel = element('span', { id: 'fq-page-label', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    this.moreButton = readerButton('more', '···', '更多阅读操作');
    this.moreButton.setAttribute('aria-expanded', 'false'); this.moreButton.setAttribute('aria-controls', 'fq-reading-options');
    this.readingOptions = element('div', { id: 'fq-reading-options', hidden: '', 'aria-label': '更多阅读操作' }, [
      readerButton('directory', '章节目录'), readerButton('settings', '阅读设置'),
      readerButton('scroll', '连续滑动'), readerButton('pages', '左右翻页'), readerButton('resume', '恢复翻页'),
      readerButton('reveal', '唤出顶栏'), readerButton('exit', '退出沉浸'),
    ]);
    this.pagerBar = element('div', { class: 'fq-pager-bar' }, [
      readerButton('prev', '‹', '上一页'), this.pageLabel, readerButton('next', '›', '下一页'),
      this.moreButton,
    ]);
    this.footerPage = element('span', { class: 'fq-footer-page', 'aria-label': '阅读进度' });
    this.penButton = readerButton('compose', '', '打开输入面板');
    this.penButton.className = 'fq-pen-button';
    this.penButton.setAttribute('aria-controls', 'form_sheld'); this.penButton.setAttribute('aria-expanded', 'false');
    this.controls.append(this.footerPage, this.pagerBar, this.penButton, this.readingOptions);
    chat.after(this.controls);
    this.readerTop = element('div', { id: 'fq-reader-top' }, [element('span', { class: 'fq-current-chapter' }), readerButton('exit', '退出沉浸')]);
    chat.before(this.readerTop);
    this.readingSheet = buildReadingSheet(signal, (key, value) => {
      if (key === 'theme') this.setting('customColors', false);
      this.setting(key, value);
    }, action => {
      if (action === 'close') this.showReaderTools(false);
      else if (action === 'smaller' || action === 'larger') this.setting('size', this.state.size + (action === 'larger' ? 1 : -1));
      else if (action === 'night') {
        const theme = this.state.theme === 'night' ? this.dayTheme ?? 'apricot' : 'night';
        if (theme === 'night') this.dayTheme = this.state.theme;
        this.setting('customColors', false); this.setting('theme', theme);
      } else this.openReadingPanel(action === 'directory').catch(error => this.notice(error.message));
    });
    document.getElementById('sheld').append(this.readingSheet);
    this.messageSelect = element('select', { id: 'fq-action-message', 'aria-label': '选择要操作的章节' });
    this.editMessageButton = readerButton('edit-message', '编辑', '编辑所选章节');
    this.moreMessageButton = readerButton('message-tools', '更多', '更多消息与阅读操作');
    this.moreMessageButton.setAttribute('aria-expanded', 'false'); this.moreMessageButton.setAttribute('aria-controls', 'fq-message-tools');
    this.composerHead = element('div', { id: 'fq-composer-head' }, [this.messageSelect, element('div', {}, [this.editMessageButton, this.moreMessageButton, readerButton('close-compose', '收起')])]);
    this.messageTools = element('div', { id: 'fq-message-tools', hidden: '', 'aria-label': '消息与阅读操作' });
    document.getElementById('form_sheld')?.prepend(this.composerHead, this.messageTools);
    const onReaderAction = e => {
      const action = e.target.closest('[data-reader-action]')?.dataset.readerAction;
      if (action === 'more') { this.toggleReadingOptions(); return; }
      if (!action) return;
      this.toggleReadingOptions(false);
      if (action === 'prev' || action === 'next') { this.pager.turn(action === 'next' ? 1 : -1); this.updateControls(); }
      else if (action === 'reveal') this.reveal(!document.body.hasAttribute('data-fq-revealed'));
      else if (action === 'exit') this.setting('mode', this.returnMode ?? 'standard');
      else if (action === 'compose') { if (this.isGenerating) this.host.context().stopGeneration?.(); else this.compose(!document.body.hasAttribute('data-fq-composing')); }
      else if (action === 'close-compose') this.compose(false);
      else if (action === 'edit-message') this.invokeMessageAction(this.nativeEditTarget);
      else if (action === 'message-tools') {
        this.messageTools.hidden = !this.messageTools.hidden;
        this.moreMessageButton.setAttribute('aria-expanded', String(!this.messageTools.hidden));
      }
      else if (action === 'native-message-action') this.invokeMessageAction(this.nativeActionTargets?.[Number(e.target.closest('[data-native-index]')?.dataset.nativeIndex)]);
      else if (action === 'directory' || action === 'settings') this.openReadingPanel(action === 'directory').catch(error => this.notice(error.message));
      else if (action === 'resume') { this.pager.reset(); this.pager.layout(); this.updateControls(); }
      else if (action === 'scroll') this.setting('method', 'scroll');
      else if (action === 'pages') this.setting('method', 'pages');
    };
    for (const node of [this.controls, this.readerTop, this.composerHead, this.messageTools]) node.addEventListener('click', onReaderAction, { signal });
    this.messageSelect.addEventListener('change', () => this.refreshMessageActions(), { signal });
    document.addEventListener('click', e => { if (!this.controls.contains(e.target)) this.toggleReadingOptions(false); }, { signal });
    this.pager = new ViewportPager(chat, () => this.state, text => this.notice(text), signal);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !this.messageTools.hidden) { this.messageTools.hidden = true; this.moreMessageButton.setAttribute('aria-expanded', 'false'); this.moreMessageButton.focus(); }
      else if (e.key === 'Escape' && document.body.hasAttribute('data-fq-composing')) this.compose(false);
      else if (e.key === 'Escape' && !this.readingOptions.hidden) { this.toggleReadingOptions(false); this.moreButton.focus(); }
      else if (e.key === 'Escape' && this.state.mode === 'immersive') {
        if (document.body.hasAttribute('data-fq-revealed')) this.reveal(false);
        else this.showReaderTools(!document.body.hasAttribute('data-fq-tools'));
      }
      if (e.altKey && e.code === 'KeyR') { e.preventDefault(); this.reveal(!document.body.hasAttribute('data-fq-revealed')); }
    }, { signal });
    let tap;
    chat.addEventListener('pointerdown', e => { tap = { x: e.clientX, y: e.clientY, top: chat.scrollTop }; }, { signal, passive: true });
    chat.addEventListener('click', e => {
      if (this.state.mode !== 'immersive' || e.defaultPrevented || e.target.closest(complexSelector + ',.mes_button,.swipe_left,.swipe_right,.swipeRightBlock') || window.getSelection()?.isCollapsed === false) return;
      if (tap && (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12 || Math.abs(chat.scrollTop - tap.top) > 3)) return;
      if (this.pager.active() && this.pager.edge(e)) return;
      if (document.body.hasAttribute('data-fq-composing')) this.compose(false);
      else this.showReaderTools(!document.body.hasAttribute('data-fq-tools'));
    }, { signal });
    const viewport = window.visualViewport;
    if (viewport) {
      const resizeComposer = () => {
        this.style(document.getElementById('sheld'), '--fq-keyboard-inset', `${Math.max(0, innerHeight - viewport.height - viewport.offsetTop)}px`);
        this.style(document.getElementById('sheld'), '--fq-visible-height', `${viewport.height}px`);
      };
      viewport.addEventListener('resize', resizeComposer, { signal }); viewport.addEventListener('scroll', resizeComposer, { signal }); resizeComposer();
    }
    chat.addEventListener('scroll', () => {
      if (this.scrollFrame) return;
      this.scrollFrame = requestAnimationFrame(() => {
        this.scrollFrame = 0; if (!this.active) return;
        this.updateBackgroundScroll();
        if (this.pager.active()) { this.pager.onScroll(); this.updateControls(); }
        clearTimeout(this.positionTimer);
        this.positionTimer = setTimeout(() => { this.capturePosition(); if (this.state.remember) this.persist(); this.markCurrent(); }, 400);
      });
    }, { signal, passive: true });
    chat.addEventListener('load', () => this.queueLayout(), { signal, capture: true });
    chat.addEventListener('click', e => {
      if (e.target.closest('.mes_edit,.mes_edit_done,.mes_edit_cancel')) {
        this.pager.fallback = true; chat.setAttribute('data-fq-page-fallback', ''); this.updateControls();
      }
    }, { signal });
    ui.panel.querySelector('#fq-search').addEventListener('input', () => {
      clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => { this.tocOffset = 0; this.renderToc(); }, 180);
    }, { signal });
    ui.panel.querySelector('#fq-toc').addEventListener('click', e => {
      const jump = e.target.closest('[data-jump]'); const bookmark = e.target.closest('[data-bookmark]');
      if (jump) this.jump(Number(jump.dataset.jump)).catch(err => this.notice(err.message));
      if (bookmark) {
        const id = Number(bookmark.dataset.bookmark), record = this.record();
        const set = new Set(record.bookmarks); set.has(id) ? set.delete(id) : set.add(id);
        this.writeRecord({ ...record, bookmarks: [...set].slice(-300) }); this.persist(); this.renderToc();
      }
    }, { signal });
    ui.panel.querySelector('#fq-upload').addEventListener('change', e => this.upload(e.target).catch(err => this.notice(err.message)), { signal });
    ui.panel.querySelector('#fq-import').addEventListener('change', e => this.importTheme(e.target).catch(err => this.notice(err.message)), { signal });
    this.media = matchMedia('(prefers-color-scheme: dark)');
    this.media.addEventListener('change', () => { if (this.state.theme === 'auto') this.applyColors(); }, { signal });
    this.resizeObserver = new ResizeObserver(() => this.queueLayout());
    this.resizeObserver.observe(chat); this.resizeObserver.observe(document.getElementById('sheld'));
    this.eventCleanup = [];
    this.onNative('CHAT_CHANGED', () => {
      this.flush(); this.chatKey = this.getChatKey(); this.position = null; this.tocOffset = 0; this.pager.reset();
      this.restorePosition(); this.queueLayout();
      if (this.tocVisible()) this.renderToc();
    });
    for (const name of ['MESSAGE_RECEIVED', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED', 'MESSAGE_EDITED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED', 'MORE_MESSAGES_LOADED']) {
      this.onNative(name, () => { this.queueLayout(); if (this.tocVisible()) this.renderToc(); });
    }
    this.onNative('GENERATION_STARTED', (type, options, dryRun) => { if (!dryRun && type !== 'quiet') this.generating(true); });
    this.onNative('GENERATION_ENDED', () => this.generating(false));
    this.onNative('GENERATION_STOPPED', () => this.generating(false));
    window.addEventListener('pagehide', () => { this.capturePosition(); this.flush(); }, { signal });
    try { await loaded; } catch (e) { this.disable(); throw e; }
    if (!this.active || signal.aborted) return;
    this.attribute(document.documentElement, 'data-fq-enabled', ''); this.attribute(document.body, 'data-fq-enabled', '');
    this.apply(); this.restorePosition();
    const nativeStop = document.getElementById('mes_stop');
    if (nativeStop && !nativeStop.hidden && getComputedStyle(nativeStop).display !== 'none') this.generating(true);
    this.showCustomThumbnail().catch(() => {});
  }
  onNative(name, handler) {
    const { eventSource, eventTypes, event_types } = this.host.context();
    const type = (eventTypes ?? event_types)?.[name];
    if (!type || !eventSource) return;
    eventSource.on(type, handler); this.eventCleanup.push(() => eventSource.removeListener(type, handler));
  }
  syncExpanded() { this.toggle?.querySelector('button').setAttribute('aria-expanded', String(this.panel.classList.contains('openDrawer'))); }
  notice(text) { if (this.panel) this.panel.querySelector('#fq-status').textContent = text; }
  setting(key, value) {
    if (!this.active) return;
    const anchor = typographyKeys.has(key) ? this.anchor() : null;
    const [name, sub] = key.split('.');
    if (name === 'colors' && !this.state.customColors) {
      const colors = resolveColors(this.state, this.media.matches);
      for (const colorKey of Object.keys(this.state.colors)) this.state.colors[colorKey] = colors[colorKey];
      this.state.customColors = true;
    }
    if (key === 'mode' && value === 'immersive' && this.state.mode !== 'immersive') this.returnMode = this.state.mode;
    if (sub) this.state[name][sub] = value; else this.state[name] = value;
    if (key === 'customImage') this.state.background = 'custom';
    this.state = normalize(this.state);
    if (this.applyFrame) cancelAnimationFrame(this.applyFrame);
    this.applyFrame = requestAnimationFrame(() => {
      this.applyFrame = 0; if (!this.active) return;
      this.apply(key); if (anchor) this.restoreAnchor(anchor); this.pager.reset(); this.queueLayout();
    });
    this.persist();
  }
  applyColors() {
    const colors = resolveColors(this.state, this.media.matches);
    for (const [key, color] of Object.entries(colors)) {
      const name = key.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      this.style(document.documentElement, `--fq-${name}`, color);
    }
    this.style(document.documentElement, '--fq-selection', colors.soft);
    this.style(document.documentElement, '--fq-on-accent', colors.onAccent);
    // 全局组件以面板为基准；正文的 ink 单独应用于阅读区。
    this.style(document.documentElement, '--SmartThemeBodyColor', colors.uiInk);
  }
  apply(changed) {
    const s = this.state; this.applyColors();
    const vars = { 'reading-size': `${s.size}px`, leading: s.leading, 'paragraph-gap': `${s.paragraph}em`, letter: `${s.letter}px`, gutter: s.gutter ? `${s.gutter}px` : 'var(--fq-default-gutter)', 'floor-gap': `${s.floorGap}px`, indent: s.indent === 'two' ? '2em' : '0', align: s.align, 'text-width': s.width ? `${s.width}px` : '100%', 'reading-font': s.font === 'custom' ? `"${s.customFont.replace(/["\\]/g, '')}", ${fonts.system}` : fonts[s.font] };
    for (const [name, value] of Object.entries(vars)) this.style(this.chat, `--fq-${name}`, String(value));
    for (const node of [this.controls, this.readerTop]) this.style(node, '--fq-gutter', s.gutter ? `${s.gutter}px` : 'clamp(20px, 4vw, 56px)');
    const body = document.body;
    for (const key of ['mode', 'method', 'separator']) this.attribute(body, `data-fq-${key}`, s[key]);
    this.attribute(body, 'data-fq-user-style', s.userStyle);
    for (const key of ['avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions']) {
      const value = s[key] === 'auto' ? (s.mode === 'standard' || key === 'chapter') ? 'auto' : 'hide' : s[key];
      this.attribute(body, `data-fq-${key}`, value);
    }
    if (s.mode === 'standard' || changed === 'mode') { this.compose(false); this.showReaderTools(false); this.reveal(false); }
    if (!changed || ['background', 'customImage', 'bgOpacity', 'mask', 'fit', 'attachment', 'bgScope'].includes(changed)) this.applyBackground().catch(e => this.notice(e.message));
    syncPanel(this.panel, s); syncReadingSheet(this.readingSheet, s); this.updateControls(); this.queueLayout();
    if (changed === 'customImage') this.showCustomThumbnail().catch(e => this.notice(e.message));
  }
  async applyBackground() {
    const s = this.state;
    this.attribute(document.body, 'data-fq-background', s.background);
    this.attribute(document.body, 'data-fq-bg-scope', s.bgScope);
    this.readingBg.hidden = s.bgScope !== 'reading' || s.background === 'native';
    this.globalBg.hidden = s.bgScope !== 'global' || s.background === 'native';
    const layer = s.bgScope === 'global' ? this.globalBg : this.readingBg;
    for (const node of [this.readingBg, this.globalBg]) {
      node.style.setProperty('--fq-bg-opacity', s.bgOpacity);
      node.style.setProperty('--fq-mask', s.mask);
      node.style.setProperty('--fq-bg-size', s.fit === 'cover' || s.fit === 'contain' ? s.fit : 'auto');
      node.style.setProperty('--fq-bg-repeat', s.fit === 'tile' ? 'repeat' : 'no-repeat');
    }
    this.style(this.chat, '--fq-mask', s.mask);
    const signature = `${s.background}:${s.bgScope}:${s.customImage}:${this.imageRevision ?? 0}`;
    if (signature === this.bgSignature) return;
    this.bgSignature = signature;
    const token = ++this.bgToken;
    layer.style.setProperty('--fq-bg-image', 'none');
    if (this.bgURL) { URL.revokeObjectURL(this.bgURL); this.bgURL = null; }
    if (['none', 'native'].includes(s.background)) return;
    let url;
    if (s.background === 'custom') {
      const data = await imageStore('get', null, s.customImage);
      if (token !== this.bgToken || !this.active) return;
      if (!data?.blob) { this.notice('尚未上传图片，当前使用阅读底色。'); return; }
      url = URL.createObjectURL(data.blob); this.bgURL = url;
    } else url = assetURL(s.background);
    const image = new Image(); image.src = url;
    try { await image.decode(); } catch {
      if (token === this.bgToken) this.notice('背景加载失败，已回退阅读底色。');
      return;
    }
    if (token !== this.bgToken || !this.active) return;
    layer.style.setProperty('--fq-bg-image', `url("${url}")`); this.updateBackgroundScroll();
  }
  updateBackgroundScroll() {
    const y = this.state.attachment === 'scroll' ? `${-this.chat.scrollTop}px` : '50%';
    this.readingBg.style.setProperty('--fq-bg-y', y); this.globalBg.style.setProperty('--fq-bg-y', y);
  }
  queueLayout() {
    if (this.layoutFrame || !this.active) return;
    this.layoutFrame = requestAnimationFrame(() => {
      this.layoutFrame = 0; if (!this.active) return;
      const rect = this.chat.getBoundingClientRect(), parent = this.readingBg.parentElement.getBoundingClientRect();
      for (const [name, value] of Object.entries({ left: rect.left - parent.left, top: rect.top - parent.top, width: rect.width, height: rect.height })) this.readingBg.style.setProperty(`--fq-bg-${name}`, `${value}px`);
      this.pager.layout(); this.updateControls();
    });
  }
  reveal(value) { this.attribute(document.body, 'data-fq-revealed', value ? '' : null); this.updateControls(); this.queueLayout(); }
  showReaderTools(value) {
    value = value && this.state.mode === 'immersive';
    const focusInside = this.readingSheet.contains(document.activeElement);
    this.attribute(document.body, 'data-fq-tools', value ? '' : null);
    this.sheetAnimation?.cancel(); this.readingSheet.hidden = !value;
    if (value) {
      syncReadingSheet(this.readingSheet, this.state);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.sheetAnimation = this.readingSheet.animate([{ transform: 'translate(-50%, 24px)', opacity: 0 }, { transform: 'translate(-50%, 0)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      this.readingSheet.querySelector('[data-sheet-action="close"]').focus({ preventScroll: true });
    } else { this.toggleReadingOptions(false); if (focusInside) this.penButton.focus({ preventScroll: true }); }
    this.updateControls();
  }
  compose(value) {
    this.attribute(document.body, 'data-fq-composing', value ? '' : null);
    this.penButton?.setAttribute('aria-expanded', String(value));
    this.messageTools.hidden = true; this.moreMessageButton.setAttribute('aria-expanded', 'false');
    if (value) {
      this.showReaderTools(false);
      const messages = [...this.chat.querySelectorAll(':scope > .mes[mesid]:not([mesid=""])')];
      const current = String(this.anchor()?.id ?? messages.at(-1)?.getAttribute('mesid') ?? '');
      this.messageSelect.replaceChildren(...messages.map(message => element('option', { value: message.getAttribute('mesid'), text: `第 ${message.getAttribute('mesid')} 章` })));
      this.messageSelect.value = current;
      if (!this.messageSelect.value && messages.length) this.messageSelect.selectedIndex = messages.length - 1;
      this.refreshMessageActions();
      this.toggleReadingOptions(false); document.getElementById('send_textarea')?.focus({ preventScroll: true });
    }
    else if (document.getElementById('form_sheld')?.contains(document.activeElement)) { document.activeElement.blur(); this.penButton?.focus({ preventScroll: true }); }
    this.queueLayout();
  }
  refreshMessageActions() {
    const id = this.messageSelect.value;
    const message = /^\d+$/.test(id) ? this.chat.querySelector(`:scope > .mes[mesid="${id}"]`) : null;
    const permitted = this.state.actions !== 'hide' && !this.isGenerating;
    const available = node => {
      if (!node || node.hasAttribute('disabled') || node.getAttribute('aria-disabled') === 'true') return false;
      for (let parent = node; parent && parent !== message; parent = parent.parentElement) {
        // 这些外壳由阅读模式或原生更多菜单统一收起；逐项显隐仍由原生控制。
        if (parent.matches('.mes_buttons,.extraMesButtons,.ch_name')) continue;
        if (parent.hidden || getComputedStyle(parent).display === 'none') return false;
      }
      return true;
    };
    this.nativeEditTarget = permitted ? message?.querySelector('.mes_edit') : null;
    this.editMessageButton.hidden = this.state.actions === 'hide';
    this.editMessageButton.disabled = !available(this.nativeEditTarget);
    this.editMessageButton.title = `编辑第 ${id || '—'} 章`;
    this.messageSelect.hidden = this.state.actions === 'hide'; this.messageSelect.disabled = !message;
    this.nativeActionTargets = permitted && message ? [...message.querySelectorAll('.mes_buttons .mes_button')].filter(node => !node.matches('.mes_edit,.extraMesButtonsHint') && available(node) && (node.title || node.getAttribute('aria-label') || node.textContent.trim())) : [];
    const buttons = this.nativeActionTargets.map((node, index) => element('button', { type: 'button', 'data-reader-action': 'native-message-action', 'data-native-index': index, text: node.title || node.getAttribute('aria-label') || node.textContent.trim() }));
    this.messageTools.replaceChildren(...buttons, ...[['directory', '章节目录'], ['settings', '阅读设置']].map(([action, text]) => element('button', { type: 'button', 'data-reader-action': action, text })));
  }
  invokeMessageAction(target) {
    if (!target?.isConnected || this.state.actions === 'hide' || this.isGenerating) return;
    const message = target.closest('#chat > .mes');
    if (message?.getAttribute('mesid') !== this.messageSelect.value) return;
    this.compose(false);
    message.scrollIntoView({ block: 'center', behavior: 'instant' });
    target.click();
  }
  async openReadingPanel(directory) {
    this.compose(false); this.showReaderTools(false);
    if (this.state.mode !== 'immersive') this.reveal(true);
    this.panel.querySelector(`[data-tab="${directory ? 'reading' : 'typography'}"]`).click();
    if (!this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle);
    this.panel.querySelector(directory ? '#fq-search' : '#fq-size')?.focus();
  }
  generating(value) {
    if (!this.active) return;
    this.isGenerating = value;
    if (value && this.state.mode !== 'standard') { this.compose(false); this.showReaderTools(false); }
    this.attribute(document.body, 'data-fq-generating', value ? '' : null);
    this.pager.pauseGeneration(value); this.updateControls(); this.queueLayout();
  }
  updateControls() {
    if (!this.controls) return;
    const immersive = this.state.mode === 'immersive', pages = immersive && this.state.method === 'pages';
    this.controls.hidden = this.state.mode === 'standard'; this.readerTop.hidden = !immersive;
    const turning = pages && this.pager.active();
    const visible = { prev: turning, next: turning, resume: pages && this.pager.fallback && !this.isGenerating,
      scroll: pages, pages: !pages, reveal: immersive, exit: immersive };
    for (const [action, show] of Object.entries(visible)) this.controls.querySelector(`[data-reader-action="${action}"]`).hidden = !show;
    this.controls.querySelector('[data-reader-action="prev"]').disabled = this.chat.scrollTop <= 2;
    this.controls.querySelector('[data-reader-action="next"]').disabled = this.chat.scrollTop + this.chat.clientHeight >= this.chat.scrollHeight - 2;
    const reveal = this.controls.querySelector('[data-reader-action="reveal"]');
    const revealLabel = document.body.hasAttribute('data-fq-revealed') ? '继续沉浸' : '唤出顶栏';
    reveal.textContent = revealLabel; reveal.setAttribute('aria-label', revealLabel); reveal.title = revealLabel;
    const label = `${Math.min(Math.max(1, Math.ceil(this.chat.scrollHeight / Math.max(1, this.chat.clientHeight - 24))), Math.floor(this.chat.scrollTop / Math.max(1, this.chat.clientHeight - 24)) + 1)} / ${Math.max(1, Math.ceil(this.chat.scrollHeight / Math.max(1, this.chat.clientHeight - 24)))}`;
    this.pagerBar.hidden = !immersive || this.isGenerating || !document.body.hasAttribute('data-fq-tools');
    this.footerPage.hidden = !immersive || !this.pagerBar.hidden || this.isGenerating;
    if (this.footerPage.textContent !== label) this.footerPage.textContent = label;
    if (this.pageLabel.textContent !== label) this.pageLabel.textContent = label;
    this.pageLabel.title = turning ? '当前已加载内容的估算页码' : label;
    const penLabel = this.isGenerating ? '停止生成' : '打开输入面板';
    this.penButton.setAttribute('aria-label', penLabel); this.penButton.title = penLabel;
    this.penButton.classList.toggle('fq-is-generating', !!this.isGenerating);
    const current = this.anchor()?.id;
    const chapter = this.readerTop.querySelector('.fq-current-chapter');
    chapter.textContent = current == null ? '书籍模式' : `第 ${current} 章`;
    chapter.hidden = this.state.chapter === 'hide';
    if (this.controls.hidden) this.toggleReadingOptions(false);
  }
  toggleReadingOptions(open = this.readingOptions.hidden) {
    const focusInside = this.readingOptions.contains(document.activeElement);
    this.readingOptions.hidden = !open; this.moreButton.setAttribute('aria-expanded', String(open));
    if (!open && focusInside) this.moreButton.focus();
  }
  anchor() {
    const rect = this.chat.getBoundingClientRect();
    for (const y of [8, 30, 70]) for (const fraction of [.5, .2, .8]) {
      const node = document.elementFromPoint(rect.left + rect.width * fraction, rect.top + y)?.closest('#chat > .mes[mesid]');
      if (node) { const r = node.getBoundingClientRect(); return { id: Number(node.getAttribute('mesid')), ratio: Math.max(0, Math.min(1, (rect.top - r.top) / Math.max(1, r.height))) }; }
    }
    return null;
  }
  restoreAnchor(anchor) {
    const message = this.chat.querySelector(`:scope > .mes[mesid="${anchor.id}"]`);
    if (!message) return false;
    const rect = message.getBoundingClientRect(), chatRect = this.chat.getBoundingClientRect();
    this.chat.scrollTop += rect.top - chatRect.top + anchor.ratio * rect.height; return true;
  }
  capturePosition() {
    if (!this.active || !this.state.remember) return;
    const anchor = this.anchor(); if (!anchor) return;
    this.position = anchor;
    this.writeRecord({ ...this.record(), ...anchor });
  }
  restorePosition() {
    if (!this.state.remember || !this.chatKey || !Object.hasOwn(this.state.records, this.chatKey)) return;
    const record = this.record();
    this.restoreFrame = requestAnimationFrame(() => {
      if (!this.active) return;
      if (!this.restoreAnchor(record)) this.notice(`上次读到第${record.id}章，尚未加载；可在阅读目录分批跳转。`);
      this.pager.reset(); this.queueLayout();
    });
  }
  persist() { clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.flush(), 350); }
  flush() { clearTimeout(this.saveTimer); this.host.save(this.state); }
  tocVisible() { return this.panel?.classList.contains('openDrawer') && !this.panel.querySelector('#fq-pane-reading').hidden; }
  renderToc() {
    const chat = this.host.context().chat ?? [], query = this.panel.querySelector('#fq-search').value.trim().toLowerCase();
    const bookmarks = new Set(this.record().bookmarks);
    const numeric = query.match(/^(?:第)?(\d+)(?:章)?$/)?.[1];
    const ids = [];
    // 仅扫描数据索引，读取短片段用于搜索；不复制聊天正文、不渲染整份目录。
    for (let id = 0; id < chat.length; id++) {
      if (this.onlyBookmarks && !bookmarks.has(id)) continue;
      const message = chat[id]; if (!message) continue;
      if (query && !(numeric != null ? id === Number(numeric) : `${message.name ?? ''} ${(message.mes ?? '').slice(0, 160)}`.toLowerCase().includes(query))) continue;
      ids.push(id);
    }
    this.tocOffset = Math.min(this.tocOffset, Math.max(0, Math.floor((ids.length - 1) / 60) * 60));
    const current = this.anchor()?.id;
    const nodes = ids.slice(this.tocOffset, this.tocOffset + 60).map(id => {
      const name = String(chat[id].name ?? '');
      const excerpt = String(chat[id].mes ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 35);
      return element('div', { class: 'fq-chapter', 'aria-current': String(id === current) }, [
        element('button', { type: 'button', 'data-jump': id, text: `第${id}章 · ${name} ${excerpt}` }),
        element('button', { type: 'button', 'data-bookmark': id, 'aria-label': `${bookmarks.has(id) ? '取消收藏' : '收藏'}第${id}章`, 'aria-pressed': String(bookmarks.has(id)), text: bookmarks.has(id) ? '★' : '☆' }),
      ]);
    });
    this.panel.querySelector('#fq-toc').replaceChildren(...nodes);
    this.panel.querySelector('#fq-toc-count').textContent = ids.length ? `${this.tocOffset + 1}–${Math.min(this.tocOffset + 60, ids.length)} / ${ids.length}` : '没有匹配章节';
    this.tocCount = ids.length;
  }
  markCurrent() {
    if (!this.tocVisible()) return;
    const id = String(this.anchor()?.id);
    for (const row of this.panel.querySelectorAll('.fq-chapter')) row.setAttribute('aria-current', String(row.firstChild.dataset.jump === id));
  }
  async jump(id, ratio = 0) {
    if (!Number.isSafeInteger(id) || id < 0 || id >= (this.host.context().chat?.length ?? 0)) return;
    const first = Number(this.chat.querySelector(':scope > .mes[mesid]')?.getAttribute('mesid'));
    if (Number.isFinite(first) && id < first) {
      if (!this.host.loadMore) { this.notice('此酒馆版本未提供历史加载接口，请先使用原生“显示更多消息”。'); return; }
      if (this.loadingHistory) return;
      this.loadingHistory = true;
      try { await this.host.loadMore(Math.min(100, first - id)); } finally { this.loadingHistory = false; }
      if (!this.active) return;
    }
    if (!this.restoreAnchor({ id, ratio })) { this.notice(`已分批加载 100 条历史；目标第${id}章还未载入，请再次点击该章节继续加载。`); return; }
    this.pager.reset(); this.queueLayout(); this.markCurrent();
    this.notice(`已跳转到第${id}章。`);
    if (this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle);
  }
  async showCustomThumbnail() {
    const token = this.thumbnailToken = (this.thumbnailToken ?? 0) + 1;
    const entries = await imageStore('list');
    const data = await imageStore('get', null, this.state.customImage);
    if (!this.active || token !== this.thumbnailToken) return;
    const select = this.panel.querySelector('#fq-image-library');
    select.replaceChildren(element('option', { value: '', text: '选择已上传背景' }), ...entries.map(entry => element('option', { value: entry.id, text: `${entry.name} · ${(entry.bytes / 1024 / 1024).toFixed(2)} MB` })));
    select.value = this.state.customImage;
    select.disabled = !entries.length;
    this.panel.querySelector('#fq-library-info').textContent = `图库 ${entries.length} 张 · ${(entries.reduce((n, entry) => n + entry.bytes, 0) / 1024 / 1024).toFixed(2)} / 50 MB。旧图保留，可随时切换。`;
    if (this.thumbURL) URL.revokeObjectURL(this.thumbURL);
    const image = this.panel.querySelector('#fq-custom-thumb');
    image.hidden = !data?.thumb;
    if (data?.thumb) { this.thumbURL = URL.createObjectURL(data.thumb); image.src = this.thumbURL; }
    else { this.thumbURL = null; image.removeAttribute('src'); }
  }
  async upload(input) {
    const file = input.files?.[0]; input.value = ''; if (!file || this.uploading) return;
    this.uploading = true; input.disabled = true;
    try {
      this.notice('正在自动优化图片…');
      const data = await prepareImage(file);
      if (!this.active) return;
      data.name = file.name;
      const id = await imageStore('put', data);
      if (!this.active) return;
      this.state.customImage = id;
      this.imageRevision = (this.imageRevision ?? 0) + 1;
      await this.showCustomThumbnail(); this.setting('background', 'custom');
      const size = bytes => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
      this.notice(data.optimized ? `已自动优化：${size(data.originalBytes)} → ${size(data.blob.size)}，${data.width} × ${data.height}。旧图已保留。` : `原图已足够小，保留原文件（${size(data.blob.size)}）。旧图已保留。`);
    } finally { this.uploading = false; input.disabled = false; }
  }
  async importTheme(input) {
    const file = input.files?.[0]; input.value = ''; if (!file) return;
    if (file.size > 128 * 1024) throw new Error('主题文件不能超过 128 KB。');
    const data = JSON.parse(await file.text());
    if (data.format !== 'fanqie-reader-theme' || data.version !== 1 || !data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) throw new Error('不是支持的书籍模式主题文件。');
    const anchor = this.anchor();
    this.state = normalize({ ...data.settings, enabled: true, records: this.state.records, themes: this.state.themes });
    this.apply(); if (anchor) this.restoreAnchor(anchor); this.pager.reset(); this.persist(); this.notice('主题已导入；自定义图片需在本设备重新上传。');
  }
  async action(action) {
    const s = this.state;
    if (action === 'close') { if (this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle); }
    if (action === 'toc') this.renderToc();
    if (action === 'latest') await this.jump(Math.max(0, (this.host.context().chat?.length ?? 1) - 1));
    if (action === 'position') { const record = this.record(); await this.jump(record.id, record.ratio); }
    if (action === 'bookmarks') { this.onlyBookmarks = !this.onlyBookmarks; this.tocOffset = 0; this.renderToc(); this.panel.querySelector('[data-action="bookmarks"]').setAttribute('aria-pressed', String(this.onlyBookmarks)); }
    if (action === 'toc-next') { this.tocOffset = Math.min(Math.max(0, this.tocCount - 1), this.tocOffset + 60); this.renderToc(); }
    if (action === 'toc-prev') { this.tocOffset = Math.max(0, this.tocOffset - 60); this.renderToc(); }
    if (action === 'upload') this.panel.querySelector('#fq-upload').click();
    if (action === 'import') this.panel.querySelector('#fq-import').click();
    if (action === 'images') await this.showCustomThumbnail();
    if (action === 'delete-image') { await imageStore('delete', null, this.state.customImage); this.state.customImage = 'custom'; this.imageRevision = (this.imageRevision ?? 0) + 1; await this.showCustomThumbnail(); this.setting('background', 'none'); }
    if (action === 'reset-background') {
      for (const k of ['background', 'customImage', 'bgOpacity', 'mask', 'fit', 'attachment', 'bgScope']) s[k] = DEFAULTS[k];
      this.apply(); this.persist();
    }
    if (action === 'save-theme') {
      const name = this.panel.querySelector('#fq-theme-name').value.trim();
      if (!name) { this.notice('先填写一个主题名称。'); return; }
      const theme = { name, settings: themeSnapshot(s) }, index = s.themes.findIndex(t => t.name === name);
      if (index >= 0) s.themes[index] = theme;
      else { if (s.themes.length >= 20) throw new Error('最多保存 20 个主题，请先删除一个。'); s.themes.push(theme); }
      syncPanel(this.panel, s); this.persist(); this.notice('已保存当前配色、背景选择、排版及阅读偏好。');
    }
    if (action === 'load-theme' || action === 'delete-theme') {
      const index = Number(this.panel.querySelector('#fq-saved-themes').value); const item = s.themes[index];
      if (!item) return;
      if (action === 'delete-theme') s.themes.splice(index, 1);
      else { const anchor = this.anchor(); this.state = normalize({ ...item.settings, enabled: true, records: s.records, themes: s.themes }); this.apply(); if (anchor) this.restoreAnchor(anchor); this.pager.reset(); }
      syncPanel(this.panel, this.state); this.persist();
    }
    if (action === 'export') {
      const blob = new Blob([JSON.stringify({ format: 'fanqie-reader-theme', version: 1, settings: themeSnapshot(s) }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), link = element('a', { href: url, download: '书籍模式主题.json' });
      link.click(); this.downloads ??= new Map();
      this.downloads.set(url, setTimeout(() => { URL.revokeObjectURL(url); this.downloads.delete(url); }, 1000));
    }
    if (action === 'reset-all') {
      this.state = normalize({ records: s.records, themes: s.themes }); this.apply(); this.pager.reset(); this.persist(); this.notice('已恢复默认；主题库、收藏、阅读位置和上传图片保留。');
    }
    if (action === 'disable') this.host.setEnabled(false);
  }
  disable() {
    if (!this.active) return;
    this.capturePosition(); this.flush(); this.active = false; this.bgToken++;
    this.abort.abort(); this.drawerObserver?.disconnect(); this.resizeObserver?.disconnect();
    for (const unsubscribe of this.eventCleanup ?? []) unsubscribe();
    for (const timer of [this.saveTimer, this.searchTimer, this.positionTimer]) clearTimeout(timer);
    for (const frame of [this.applyFrame, this.layoutFrame, this.scrollFrame, this.restoreFrame]) cancelAnimationFrame(frame);
    for (const [url, timer] of this.downloads ?? []) { clearTimeout(timer); URL.revokeObjectURL(url); }
    this.downloads?.clear();
    this.pager?.destroy(); this.sheetAnimation?.cancel();
    for (const node of [this.drawer, this.sheet, this.readingBg, this.globalBg, this.controls, this.readerTop, this.readingSheet, this.composerHead, this.messageTools]) node?.remove();
    this.nativeEditTarget = null; this.nativeActionTargets = [];
    for (const [node, attributes] of this.originalAttributes) for (const [name, [original, applied]] of attributes) {
      if (node.getAttribute(name) !== applied) continue;
      if (original === null) node.removeAttribute(name); else node.setAttribute(name, original);
    }
    this.originalAttributes.clear();
    for (const [node, properties] of this.originalStyles) for (const [name, [value, priority, applied, appliedPriority]] of properties) {
      if (node.style.getPropertyValue(name) !== applied || node.style.getPropertyPriority(name) !== appliedPriority) continue;
      if (value) node.style.setProperty(name, value, priority); else node.style.removeProperty(name);
    }
    this.originalStyles.clear();
    for (const url of [this.bgURL, this.thumbURL]) if (url) URL.revokeObjectURL(url);
    this.bgURL = this.thumbURL = null; this.bgSignature = null;
    this.applyFrame = this.layoutFrame = this.scrollFrame = 0;
  }
}
