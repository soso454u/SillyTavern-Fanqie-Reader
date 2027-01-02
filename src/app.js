/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { DEFAULTS, MARK_STYLES, READING_FONTS, TOOLBAR_ITEMS, BUILTIN_PRESETS, normalize, normalizeMarks, normalizeRecord, mergeRecords, mergeMarks, resolveColors, themeSnapshot, presetSnapshot, mergePreset, backgroundKey, effectiveBackground, imageKey, effectiveImage, luminance } from './config.js';
import { assetURL, imageStore, fontStore, prepareImage, chatDataStore, closeAssetDatabase } from './assets.js';
import { buildPanel, syncPanel, syncTypographySlider, syncPreview, confirmReader, buildReadingSheet, syncReadingSheet, buildDirectorySheet, element, setCommentModels, bindReaderModal, dismissOverlay } from './ui.js';
import { openCommandPalette } from './command-palette.js';
import { readBackupState, saveBackupState, personalData, backupDue, backupNotice, requestStoragePersistence } from './backup-reminder.js';
import { BookListener, exportListenPrefs, importListenPrefs } from './listen.js';
import { exportShareLibrary, importShareLibrary } from './share-settings.js';
import { ScreenAwake } from './screen-awake.js';
import { openDataManager, readBackupFile, formatBytes, BACKUP_PARTS } from './data-manager.js';
import { ViewportPager } from './pager.js';
import { loadReaderStyles } from './styles.js';
import { bindReaderTitle, installReadingInteractions } from './interactions.js';
import { ReaderCustomization } from './customization.js';
import { TopIconCustomizer } from './top-icons.js';
import { AmbientEffects } from './ambient.js';
import { ReaderAnnotations } from './annotations.js';
import { NativeUIColorBridge, NativeThemeIsolation } from './native-ui.js';
import { openEbookDialog } from './ebook.js';
import { ReadingTimeTracker, openReadingReportDialog } from './stats-card.js';
import { openYearReport, readingDayKey } from './year-report.js';
import { buildVolumeGroups, buildTimelineNodes, searchKeywordRadar, highlightTempKeyword, createSearchIndex, detectAutoChapterTitle } from './radar-timeline.js';
import { ReaderCommentHook } from './comment-hook.js';
import { fetchCommentModels } from './comment-api.js';
import { exportCommentData, importCommentData } from './para-comments.js';
import { exportNotebookData, importNotebookData } from './notebook.js';
import { crossSearchEntry, readingProgressInfo, shelfContextFile, shelfHasGroup } from './bookshelf.js';
import { ReaderEnhancements, loadCommentApiKey, saveCommentApiKey } from './enhancements.js';
import { mountMoodRibbon, createMoodCache } from './mood-ribbon.js';
import { openReaderRecap } from './recap-card.js';
import { exportEditorialData, importEditorialData } from './editorial-common.js';
import { installDesktopShortcuts } from './ergonomics.js';
import { perfStart, perfEnd } from './perf.js';

const setValue = (node, key, value) => { if (node[key] !== value) node[key] = value; };
const fonts = READING_FONTS;
const typographySliders = new Set(['size', 'leading', 'paragraph', 'letter', 'gutter', 'floorGap', 'width']);
const typographyKeys = new Set(['size', 'leading', 'paragraph', 'letter', 'gutter', 'floorGap', 'indent', 'align', 'width', 'font', 'globalFont', 'customFont', 'fontSource', 'fontAsset', 'fontURL', 'userStyle', 'immersiveInput', 'hideNonGreetingSwipes', 'separator', 'readerStyle', 'mode', 'appearancePolicy', 'method', 'avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions', 'prompt', 'modelIcon', 'dropCap', 'twoPage']);
export class Reader {
  constructor(host) {
    this.host = host; this.state = normalize(host.load());
    this.active = false; this.tocOffset = 0; this.onlyBookmarks = false; this.tocTab = 'all';
    this.tocDescending = false;
    this.autoScroll = { active: false, paused: false, frame: 0, lastAt: 0 };
    this.scrollGeneration = 0; this.userScrollActive = false; this.expectedChatTop = null;
    this.followGeneration = false; this.pageGenerationRestore = false;
    this.originalStyles = new Map(); this.originalAttributes = new Map(); this.urls = []; this.bgToken = 0;
    this.chatKey = this.getChatKey(); this.position = null; this.bookGlobalSettings = null;
    this.searchIndex = createSearchIndex(); this.moodCache = createMoodCache();
  }
  getChatKey(c = this.host.context()) {
    const id = shelfContextFile(c);
    return !id ? '' : `${shelfHasGroup(c.groupId) ? 'group:' + c.groupId : 'char:' + (c.characters?.[c.characterId]?.avatar ?? c.characterId ?? '')}:${id}`;
  }
  record() {
    const base = this.chatKey && Object.hasOwn(this.state.records, this.chatKey) ? this.state.records[this.chatKey] : { id: 0, ratio: 0, bookmarks: [], titles: {} };
    return base.titles ? base : { ...base, titles: {} };
  }
  writeRecord(record) {
    if (!this.chatKey) return;
    const normalized = normalizeRecord({ ...record, updatedAt: Date.now() });
    delete this.state.records[this.chatKey];
    Object.defineProperty(this.state.records, this.chatKey, { value: normalized, enumerable: true, writable: true, configurable: true });
    const keys = Object.keys(this.state.records);
    if (keys.length > 30) delete this.state.records[keys[0]];
    this.persistChatData();
    try { this.enhancements?.editorial?.syncShelf(); } catch (error) { this.notice(error.message); }
  }
  syncBookPresetPanel() {
    const card = this.panel?.querySelector('#fq-book-preset'); if (!card) return;
    const active = !!this.bookGlobalSettings;
    card.toggleAttribute('data-active', active);
    card.querySelector('small').textContent = active ? '当前聊天使用独立外观与阅读方式；修改不会改动全局。' : '当前跟随全局设置；启用后可保留本书的独立外观与阅读方式。';
    const button = card.querySelector('[data-action="book-preset-toggle"]');
    button.textContent = active ? '恢复跟随全局' : this.record().bookPreset ? '启用本书独立方案' : '使用本书独立方案';
    button.setAttribute('aria-pressed', String(active));
  }
  restoreGlobalBookPreset(apply = true) {
    const baseline = this.bookGlobalSettings; if (!baseline) return false;
    this.bookGlobalSettings = null;
    this.applyPresetSettings(baseline, {}, false);
    if (apply) this.apply();
    this.syncBookPresetPanel();
    return true;
  }
  activateBookPreset(apply = true) {
    const restored = this.restoreGlobalBookPreset(false);
    const preset = this.record().bookPreset;
    if (preset?.active) {
      const baseline = this.presetBaseline();
      this.bookGlobalSettings = baseline;
      this.applyPresetSettings(baseline, preset.settings, false);
    }
    if (apply && (restored || preset?.active)) this.apply();
    this.syncBookPresetPanel();
    return restored || !!preset?.active;
  }
  toggleBookPreset() {
    if (!this.chatKey) { this.notice('请先打开一个角色或群组聊天，再设置本书方案。'); return; }
    if (this.presetPreview) this.endPresetPreview(false);
    const active = !!this.bookGlobalSettings, record = this.record();
    const settings = active ? presetSnapshot(this.state) : record.bookPreset?.settings ?? presetSnapshot(this.state);
    this.writeRecord({ ...record, bookPreset: { active: !active, settings } });
    this.activateBookPreset(); this.persist();
    this.notice(active ? '已恢复跟随全局；本书独立方案仍保留，可随时重新启用。' : '已启用本书独立方案，之后的配色、排版、背景与阅读方式修改只作用于当前聊天。');
  }
  syncBookPreset() {
    if (!this.bookGlobalSettings || this.presetPreview || !this.chatKey || !Object.hasOwn(this.state.records, this.chatKey)) return;
    const record = this.record(), settings = presetSnapshot(this.state);
    if (record.bookPreset?.active && JSON.stringify(record.bookPreset.settings) === JSON.stringify(settings)) return;
    record.bookPreset = { active: true, settings }; record.updatedAt = Date.now();
    this.persistChatData(); this.syncBookPresetPanel();
  }
  chatDataSnapshot(key) {
    const record = Object.hasOwn(this.state.records, key) ? normalizeRecord(this.state.records[key]) : null;
    const annotations = Object.hasOwn(this.state.annotations, key) ? normalizeMarks(this.state.annotations[key]) : null;
    return record || annotations?.length ? { record: record ?? normalizeRecord({}), annotations: annotations ?? [], updatedAt: Date.now() } : null;
  }
  persistChatData(key = this.chatKey) {
    if (!key) return;
    const snapshot = this.chatDataSnapshot(key);
    if (!snapshot) return;
    this.chatDataTimers ??= new Map();
    const previous = this.chatDataTimers.get(key);
    if (previous) clearTimeout(previous.timer);
    const entry = { snapshot, timer: 0 };
    entry.timer = setTimeout(() => {
      if (this.chatDataTimers?.get(key) !== entry) return;
      this.chatDataTimers.delete(key);
      chatDataStore('put', key, snapshot).catch(() => this.flushEntryFallback());
    }, 250);
    this.chatDataTimers.set(key, entry);
  }
  async flushChatData(key = this.chatKey) {
    if (!key) return;
    const pending = this.chatDataTimers?.get(key);
    if (pending) { clearTimeout(pending.timer); this.chatDataTimers.delete(key); }
    if (!pending && this.chatDataPendingKey === key) return;
    const snapshot = pending?.snapshot ?? this.chatDataSnapshot(key);
    if (snapshot) await chatDataStore('put', key, snapshot);
  }
  async flushPendingChatData() {
    const keys = new Set(this.chatDataTimers?.keys() ?? []);
    if (this.chatKey) keys.add(this.chatKey);
    await Promise.all([...keys].map(key => this.flushChatData(key)));
  }
  async migrateLegacyChatData() {
    const keys = new Set([...Object.keys(this.state.records ?? {}), ...Object.keys(this.state.annotations ?? {})]);
    if (!keys.size) return;
    const validKeys = [...keys].filter(key => typeof key === 'string' && key && key.length <= 512);
    const stored = await chatDataStore('getMany', validKeys);
    const existing = new Map(stored.map(row => [row.key, row]));
    const writes = [];
    for (const key of validKeys) {
      const legacyRecord = Object.hasOwn(this.state.records, key) ? normalizeRecord(this.state.records[key]) : null;
      const legacyMarks = Object.hasOwn(this.state.annotations, key) ? normalizeMarks(this.state.annotations[key]) : [];
      const saved = existing.get(key);
      if (!saved) {
        if (legacyRecord || legacyMarks.length) writes.push({ key, record: { ...(legacyRecord ?? normalizeRecord({})), updatedAt: legacyRecord?.updatedAt ?? Date.now() }, annotations: legacyMarks, updatedAt: Date.now() });
        continue;
      }
      const savedRecord = saved.record ? { ...saved.record, updatedAt: saved.record.updatedAt ?? saved.updatedAt } : null;
      const record = mergeRecords(savedRecord, legacyRecord);
      const annotations = mergeMarks(saved.annotations, legacyMarks);
      if (JSON.stringify(record) !== JSON.stringify(saved.record ?? normalizeRecord({})) || JSON.stringify(annotations) !== JSON.stringify(saved.annotations ?? [])) {
        writes.push({ key, record, annotations, updatedAt: saved.updatedAt ?? Date.now() });
      }
    }
    if (writes.length) await chatDataStore('bulkPut', null, writes);
  }
  startChatDataLoad() {
    const loading = this.chatDataLoading = this.loadChatData();
    loading.then(() => { if (this.active && this.chatDataLoading === loading) this.startReadingTracker(); });
  }
  async loadChatData(key = this.chatKey) {
    const token = this.chatLoadToken = (this.chatLoadToken ?? 0) + 1;
    this.chatDataPendingKey = key || null;
    if (!key) return;
    const started = perfStart();
    let refreshContent = false;
    try {
      const saved = await chatDataStore('get', key);
      if (!this.active || key !== this.chatKey || token !== this.chatLoadToken || !saved) return;
      const localRecord = Object.hasOwn(this.state.records, key) ? this.state.records[key] : null;
      const previousPreset = JSON.stringify(localRecord?.bookPreset ?? null);
      const localMarks = Object.hasOwn(this.state.annotations, key) ? this.state.annotations[key] : [];
      const savedRecord = saved.record ? { ...saved.record, updatedAt: saved.record.updatedAt ?? saved.updatedAt } : null;
      const record = mergeRecords(savedRecord, localRecord);
      const annotations = mergeMarks(saved.annotations, localMarks);
      const recordChanged = JSON.stringify(record) !== JSON.stringify(localRecord);
      const marksChanged = JSON.stringify(annotations) !== JSON.stringify(localMarks);
      refreshContent = marksChanged || (recordChanged && this.state.enableVolumeFrontispiece);
      if (recordChanged) {
        Object.defineProperty(this.state.records, key, { value: record, enumerable: true, writable: true, configurable: true });
      }
      if (marksChanged) {
        Object.defineProperty(this.state.annotations, key, { value: annotations, enumerable: true, writable: true, configurable: true });
        this.annotations?.render();
      }
      if (recordChanged && previousPreset !== JSON.stringify(record.bookPreset ?? null)) this.activateBookPreset();
      if (recordChanged) {
        this.restorePosition();
        if (this.showsChapterTitle()) this.queueLayout(false);
      }
      if (recordChanged || marksChanged) this.queueToc();
    } catch {}
    finally {
      perfEnd('chat.readingData', started);
      if (token === this.chatLoadToken) {
        this.chatDataPendingKey = null;
        // 首帧已安排正文增强。仅读到位置或时长时，无需再扫描一次所有楼层。
        if (refreshContent) this.enhancements?.schedule();
        else if (this.active && this.state.enableBookshelf && !this.firstLayoutPending && !this.isGenerating) this.enhancements?.editorial?.syncShelfAfterLoad();
      }
    }
  }
  style(node, name, value) {
    if (!this.originalStyles.has(node)) this.originalStyles.set(node, new Map());
    const map = this.originalStyles.get(node);
    if (!map.has(name)) map.set(name, [node.style.getPropertyValue(name), node.style.getPropertyPriority(name)]);
    const next = value ?? '';
    if (node.style.getPropertyValue(name) !== next) {
      if (next === '') node.style.removeProperty(name);
      else node.style.setProperty(name, next);
    }
    map.get(name)[2] = node.style.getPropertyValue(name);
    map.get(name)[3] = node.style.getPropertyPriority(name);
  }
  attribute(node, name, value) {
    if (!this.originalAttributes.has(node)) this.originalAttributes.set(node, new Map());
    const map = this.originalAttributes.get(node);
    if (!map.has(name)) map.set(name, [node.getAttribute(name), value]);
    else map.get(name)[1] = value;
    if (node.getAttribute(name) !== value) { if (value === null) node.removeAttribute(name); else node.setAttribute(name, value); }
  }
  controlsChatScroll() {
    return this.active && this.state.appearancePolicy !== 'library' &&
      (this.state.mode === 'immersive' || this.isGenerating && this.followGeneration && this.canFollowGeneration());
  }
  syncScrollOwner(owned = this.controlsChatScroll()) {
    this.attribute(document.body, 'data-fq-scroll-owner', owned ? 'reader' : null);
  }
  setChatScrollTop(value) {
    this.expectedChatTop = value; this.chat.scrollTop = value; this.expectedChatTop = this.chat.scrollTop;
  }
  nearChatBottom(threshold = 96) {
    return this.chat.scrollHeight - this.chat.clientHeight - this.chat.scrollTop <= threshold;
  }
  canRestoreScroll(token) { return token === this.scrollGeneration && !this.userScrollActive; }
  beginScrollNavigation() {
    this.scrollGeneration++; this.userScrollActive = false; this.expectedChatTop = null;
    clearTimeout(this.userScrollSettleTimer); cancelAnimationFrame(this.restoreFrame); cancelAnimationFrame(this.generationFrame);
    this.restoreFrame = this.generationFrame = 0; this.setGenerationFollow(false); this.pageGenerationRestore = false;
    return this.scrollGeneration;
  }
  markUserScroll() {
    if (!this.active) return;
    if (!this.userScrollActive) {
      this.scrollGeneration++;
      cancelAnimationFrame(this.restoreFrame); cancelAnimationFrame(this.generationFrame);
      this.restoreFrame = this.generationFrame = 0; this.pageGenerationRestore = false;
    }
    this.userScrollActive = true; this.expectedChatTop = null; this.setGenerationFollow(false);
    this.settleUserScroll();
  }
  settleUserScroll() {
    clearTimeout(this.userScrollSettleTimer);
    this.userScrollSettleTimer = setTimeout(() => {
      this.userScrollActive = false; this.updateGenerationFollow();
    }, 180);
  }
  canFollowGeneration() {
    return this.active && this.state.generationFollow && this.state.mode !== 'native' && this.state.method === 'scroll' && this.state.appearancePolicy !== 'library';
  }
  setGenerationFollow(value) {
    value = !!value && this.canFollowGeneration();
    if (this.followGeneration === value) return;
    this.followGeneration = value; this.syncScrollOwner();
    if (value) this.queueGenerationFollow();
  }
  updateGenerationFollow() {
    if (!this.isGenerating || !this.canFollowGeneration() || this.userScrollActive || this.editingMessage || !this.nearChatBottom() || window.getSelection()?.isCollapsed === false) {
      if (!this.isGenerating || this.userScrollActive || this.editingMessage || !this.canFollowGeneration()) this.setGenerationFollow(false);
      return;
    }
    this.setGenerationFollow(true);
  }
  queueGenerationFollow() {
    if (!this.followGeneration || this.generationFrame || !this.isGenerating) return;
    this.generationFrame = requestAnimationFrame(() => {
      this.generationFrame = 0;
      if (!this.isGenerating || !this.followGeneration || this.userScrollActive || this.editingMessage || !this.canFollowGeneration() || window.getSelection()?.isCollapsed === false) return;
      this.setChatScrollTop(this.chat.scrollHeight);
    });
  }
  preserveComposerPosition() {
    const chat = this.chat, form = document.getElementById('form_sheld');
    const prev = this.composerLayout;
    const height = chat.offsetHeight, width = chat.offsetWidth, formHeight = form?.offsetHeight;
    const keyboard = !!this.lastViewport?.keyboardOpen;
    const delta = prev ? prev.height - height : 0;
    // 酒馆会在 #chat 变矮时把 scrollTop 增加同样的像素。仅撤销这一次补偿，
    // 不覆盖主动翻页、历史加载、生成跟随或用户已滚到的新位置。
    if (delta && prev.width === width && prev.key === this.chatKey && this.canRestoreScroll(prev.token)
        && !this.isGenerating && !this.editingMessage
        && document.body.hasAttribute('data-fq-enabled')
        && (formHeight !== prev.formHeight || keyboard || prev.keyboard)
        && Math.abs(chat.scrollTop - Math.max(0, prev.top + delta)) <= 1) {
      this.setChatScrollTop(prev.top);
    }
    this.composerLayout = { height, width, formHeight, keyboard, top: chat.scrollTop, key: this.chatKey, token: this.scrollGeneration };
  }
  async enable() {
    if (this.active) return;
    const chat = document.getElementById('chat');
    const navbar = document.getElementById('top-settings-holder');
    const sheld = document.getElementById('sheld') ?? chat?.parentElement;
    if (!chat || !navbar || !sheld) throw new Error('找不到原生聊天区域或顶栏。');
    // 停用期间不会收到聊天切换事件，启用时重新读取当前聊天。
    this.chatKey = this.getChatKey();
    this.active = true; this.chat = chat; this.sheld = sheld; this.isGenerating = false;
    this.abort = new AbortController(); const signal = this.abort.signal;
    const { sheet, loaded } = loadReaderStyles(signal);
    this.sheet = sheet;
    // 先等阅读样式生效，再挂载浮层、遮罩与背景节点，避免首帧出现无样式全屏黑色遮罩。
    try { await loaded; } catch (e) { this.disable(); throw e; }
    if (!this.active || signal.aborted) return;
    this.nativeUI = new NativeUIColorBridge(this, signal);
    this.themeIsolation = new NativeThemeIsolation(signal);
    const ui = buildPanel(signal, (a, detail) => this.action(a, detail).catch(e => this.notice(e.message)), (k, v) => this.setting(k, v));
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
    this.readingBg = element('div', { id: 'fq-reading-background', class: 'fq-background', hidden: '', 'aria-hidden': 'true' });
    this.globalBg = element('div', { id: 'fq-global-background', class: 'fq-background', hidden: '', 'aria-hidden': 'true' });
    this.paperTexture = element('div', { class: 'fq-paper-texture', 'aria-hidden': 'true' });
    this.eyeCareOverlay = element('div', { id: 'fq-eyecare-overlay', hidden: '', 'aria-hidden': 'true' });
    this.ambient = new AmbientEffects();
    this.screenAwake = new ScreenAwake(signal);
    this.autoScrollPill = element('div', { id: 'fq-autoscroll-pill', hidden: '', role: 'status', 'aria-label': '自动滚屏控制' }, [
      element('span', { class: 'fq-autoscroll-label', text: '自动滚屏中' }),
      element('button', { type: 'button', 'data-autoscroll': 'pause', text: '暂停' }),
      element('button', { type: 'button', 'data-autoscroll': 'stop', text: '停止' }),
    ]);
    this.undoToast = element('div', { id: 'fq-undo-toast', role: 'status', 'aria-live': 'polite', hidden: '' }, [
      element('span', { class: 'fq-undo-text' }),
      element('button', { type: 'button', 'data-undo': 'run', text: '撤销' }),
      element('button', { type: 'button', 'data-undo': 'dismiss', text: '×', 'aria-label': '关闭提示' }),
    ]);
    sheld.prepend(this.readingBg, this.paperTexture);
    sheld.append(this.autoScrollPill);
    document.body.prepend(this.globalBg);
    document.body.append(this.eyeCareOverlay, this.undoToast);
    this.undoToast.addEventListener('click', event => {
      const kind = event.target.closest('[data-undo]')?.dataset.undo; if (!kind) return;
      const { run, done } = this.undoAction ?? {}; this.dismissUndo();
      if (kind === 'run' && run) Promise.resolve().then(run).then(() => { if (done) this.notice(done); }, error => this.notice(error.message));
    }, { signal });
    this.autoScrollPill.addEventListener('click', e => {
      const act = e.target.closest('[data-autoscroll]')?.dataset.autoscroll;
      if (act === 'pause') this.setAutoScrollPaused(!this.autoScroll.paused);
      else if (act === 'stop') this.stopAutoScroll();
    }, { signal });
    const pauseOnUser = () => { if (this.autoScroll.active && !this.autoScroll.paused) this.setAutoScrollPaused(true); };
    chat.addEventListener('wheel', pauseOnUser, { signal, passive: true });
    chat.addEventListener('touchstart', pauseOnUser, { signal, passive: true });
    chat.addEventListener('pointerdown', pauseOnUser, { signal, passive: true });
    this.controls = element('nav', { id: 'fq-reading-controls', hidden: '', 'aria-label': '阅读操作' });
    const readerButton = (action, text, label = text) => element('button', { type: 'button', 'data-reader-action': action, text, 'aria-label': label, title: label });
    this.pageLabel = element('span', { id: 'fq-page-label', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    this.moreButton = readerButton('more', '···', '更多阅读操作');
    this.moreButton.setAttribute('aria-expanded', 'false'); this.moreButton.setAttribute('aria-controls', 'fq-reading-options');
    // 菜单项全部常驻，按 toolbar 排序并在 updateControls 中显隐，避免控件映射缺项。
    this.readingOptions = element('div', { id: 'fq-reading-options', hidden: '', 'aria-label': '更多阅读操作' }, TOOLBAR_ITEMS.map(([id, label]) => readerButton(id, label)));
    this.toolbarSignature = null;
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
    this.listener = new BookListener(this, signal);
    this.readerTitle = readerButton('library-character', '', '轻点查看设定，长按切换存档');
    this.readingProgress = readerButton('progress-directory', '', '打开章节目录');
    this.readingProgress.id = 'fq-reading-progress'; this.readingProgress.hidden = true;
    this.readingProgressBar = element('span', { class: 'fq-progress-fill' });
    this.progressChapter = element('span', { class: 'fq-progress-chapter' });
    this.progressMeta = element('span');
    this.readingProgress.append(this.readingProgressBar, this.progressChapter, this.progressMeta);
    this.readerTitle.className = 'fq-reader-title';
    bindReaderTitle(this, signal);
    this.readerTop = element('div', { id: 'fq-reader-top', hidden: '' }, [
      element('div', { class: 'fq-top-side' }, [readerButton('library-shelf', '书架', '返回书架'), element('div', { class: 'fq-shortcuts-left' })]),
      this.readerTitle, readerButton('exit', '退出沉浸'),
      element('div', { class: 'fq-top-side' }, [element('div', { class: 'fq-shortcuts-right' }), readerButton('library-mine', '我的')]),
    ]);
    this.runningBook = element('span', { class: 'fq-running-book' });
    this.runningChapter = element('span', { class: 'fq-running-chapter' });
    this.runningHead = element('div', { id: 'fq-running-head', hidden: '' }, [this.runningBook, this.runningChapter]);
    chat.before(this.readerTop, this.runningHead, this.readingProgress);
    this.readingSheet = buildReadingSheet(signal, (key, value) => {
      if (key === 'theme') this.setting('customColors', false);
      this.setting(key, value);
    }, action => {
      if (action === 'close') this.showReaderTools(false);
      else if (action === 'smaller' || action === 'larger') this.setting('size', this.state.size + (action === 'larger' ? 1 : -1));
      else if (action === 'night') this.toggleNight();
      else if (action === 'palette') this.openPalette();
      else if (action === 'listen') this.toggleListening();
      else if (action.startsWith('preset:')) this.action('preset', { op: 'apply', id: action.slice(7) }).catch(error => this.notice(error.message));
      else this.openReadingPanel(action === 'directory').catch(error => this.notice(error.message));
    });
    sheld.append(this.readingSheet);
    this.directoryBackdrop = element('button', { id: 'fq-directory-backdrop', type: 'button', hidden: '', 'aria-label': '关闭章节目录' });
    this.directorySheet = buildDirectorySheet(signal, action => this.action(action).catch(error => this.notice(error.message)));
    sheld.append(this.directoryBackdrop, this.directorySheet);
    this.directoryBackdrop.addEventListener('click', () => this.closeDirectory(), { signal });
    this.floorBackdrop = element('button', { id: 'fq-floor-backdrop', type: 'button', hidden: '', 'aria-label': '关闭楼层菜单' });
    this.floorMenu = element('div', { id: 'fq-floor-menu', hidden: '', role: 'dialog', 'aria-label': '楼层操作', tabindex: '-1' });
    sheld.append(this.floorBackdrop, this.floorMenu);
    this.floorBackdrop.addEventListener('click', () => this.closeFloorMenu(), { signal });
    this.floorMenu.addEventListener('click', e => {
      const target = this.floorTargets?.[Number(e.target.closest('[data-floor-index]')?.dataset.floorIndex)];
      if (!target) return;
      this.closeFloorMenu();
      if (!target.isConnected || this.isGenerating) return;
      if (target.matches('.mes_copy')) target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
      else target.click();
    }, { signal });
    this.messageSelect = element('select', { id: 'fq-action-message', 'aria-label': '选择要操作的章节' });
    this.editMessageButton = readerButton('edit-message', '', '编辑所选章节');
    this.editMessageButton.className = 'fq-icon-button fq-icon-edit';
    this.moreMessageButton = readerButton('message-tools', '', '更多消息与阅读操作');
    this.moreMessageButton.className = 'fq-icon-button fq-icon-more';
    this.moreMessageButton.setAttribute('aria-expanded', 'false'); this.moreMessageButton.setAttribute('aria-controls', 'fq-message-tools');
    const closeCompose = readerButton('close-compose', '', '收起输入区');
    closeCompose.className = 'fq-icon-button fq-icon-collapse';
    this.composerHead = element('div', { id: 'fq-composer-head' }, [element('label', { class: 'fq-composer-chapter' }, [this.messageSelect]), element('div', {}, [this.editMessageButton, this.moreMessageButton, closeCompose])]);
    this.messageTools = element('div', { id: 'fq-message-tools', hidden: '', 'aria-label': '消息与阅读操作', role: 'toolbar' });
    this.composerHead.lastElementChild.prepend(this.messageTools);
    document.getElementById('form_sheld')?.prepend(this.composerHead);
    // 书架切换聊天时酒馆会自动 click / focus，只有实际点按才展开工具；键入由 observeDraft 处理。
    const openPinnedInput = event => {
      if (this.state.appearancePolicy === 'library' ? event.type !== 'click' || !event.isTrusted : event.type !== 'focus') return;
      if (document.body.hasAttribute('data-fq-input-pinned') && !document.body.hasAttribute('data-fq-composing') && !this.isGenerating) this.compose(true, false);
    };
    const sendInput = document.getElementById('send_textarea');
    sendInput?.addEventListener('focus', openPinnedInput, { signal });
    sendInput?.addEventListener('click', openPinnedInput, { signal });
    this.observeDraft(signal);
    const onReaderAction = e => {
      const action = e.target.closest('[data-reader-action]')?.dataset.readerAction;
      if (action === 'more') { this.toggleReadingOptions(); return; }
      if (!action) return;
      this.toggleReadingOptions(false);
      if (action === 'prev' || action === 'next') this.pager.turn(action === 'next' ? 1 : -1);
      else if (action === 'reveal') this.reveal(!document.body.hasAttribute('data-fq-revealed'));
      else if (action === 'exit') this.setting('mode', this.returnMode ?? 'standard');
      else if (action === 'library-character') this.enhancements.editorial.openCharacters('阅读', true).catch(error => this.notice(error.message));
      else if (action === 'library-shelf' || action === 'library-mine') this.enhancements.editorial.openShelf(action === 'library-mine' ? '我的' : '书架');
      else if (action === 'compose') { if (this.isGenerating) (this.host.context().stopGeneration ?? (() => document.getElementById('mes_stop')?.click()))(); else this.compose(!document.body.hasAttribute('data-fq-composing')); }
      else if (action === 'close-compose') this.compose(false);
      else if (action === 'edit-message') this.invokeMessageAction(this.nativeEditTarget);
      else if (action === 'message-tools') {
        this.messageTools.hidden = !this.messageTools.hidden;
        this.moreMessageButton.setAttribute('aria-expanded', String(!this.messageTools.hidden));
      }
      else if (action === 'native-message-action') this.invokeMessageAction(this.nativeActionTargets?.[Number(e.target.closest('[data-native-index]')?.dataset.nativeIndex)]);
      else if (action === 'listen') this.toggleListening();
      else if (action === 'share') this.annotations.openShare().catch(error => this.notice(error.message));
      else if (action === 'progress-directory' && this.state.readingProgress) {
        clearTimeout(this.searchTimer);
        this.directorySheet.querySelector('#fq-search').value = '';
        this.tocTab = 'all'; this.onlyBookmarks = false;
        this.updateReadingProgress(this.resolveReadingPosition());
        this.openDirectory(this.progressId).catch(error => this.notice(error.message));
      }
      else if (action === 'directory' || action === 'settings') this.openReadingPanel(action === 'directory').catch(error => this.notice(error.message));
      else if (action === 'resume') { this.pager.reset(); this.pager.layout(); this.updateControls(); }
      else if (action === 'scroll') this.setting('method', 'scroll');
      else if (action === 'pages') this.setting('method', 'pages');
      else if (action === 'excerpts' || action === 'bookshelf' || action === 'palette') this.action(action).catch(error => this.notice(error.message));
    };
    for (const node of [this.controls, this.readerTop, this.composerHead, this.readingProgress]) node.addEventListener('click', onReaderAction, { signal });
    this.messageSelect.addEventListener('change', () => this.refreshMessageActions(), { signal });
    document.addEventListener('click', e => {
      if (e.composedPath?.().some(node => node instanceof ShadowRoot)) return;
      if (!this.readingOptions.hidden && !this.controls.contains(e.target)) this.toggleReadingOptions(false);
      if (!this.messageTools.hidden && !this.composerHead.contains(e.target) && !this.messageTools.contains(e.target)) { this.messageTools.hidden = true; this.moreMessageButton.setAttribute('aria-expanded', 'false'); }
    }, { signal });
    this.pager = new ViewportPager(chat, () => this.state, text => this.notice(text), signal, () => this.getMessages(), () => { if (this.state.mode === 'immersive') this.showReaderTools(true); else this.host.toggleDrawer(this.toggle).catch(error => this.notice(error.message)); }, { token: () => this.scrollGeneration, canRestore: token => this.canRestoreScroll(token), begin: () => this.beginScrollNavigation(), afterWrite: top => { this.expectedChatTop = top; } });
    this.customization = new ReaderCustomization(this, signal);
    this.annotations = new ReaderAnnotations(this, signal);
    this.enhancements = new ReaderEnhancements(this, signal);
    this.panel.querySelector('#fq-comment-api-key').value = loadCommentApiKey();
    this.startReadingTracker();
    this.removeDesktopShortcuts = installDesktopShortcuts({
      isActive: () => this.active && this.state.desktopShortcuts,
      prevPage: () => { if (this.pager.active()) this.pager.turn(-1); else { this.beginScrollNavigation(); this.chat.scrollBy({ top: -this.chat.clientHeight * 0.85, behavior: 'smooth' }); } },
      nextPage: () => { if (this.pager.active()) this.pager.turn(1); else { this.beginScrollNavigation(); this.chat.scrollBy({ top: this.chat.clientHeight * 0.85, behavior: 'smooth' }); } },
      toggleToc: () => this.tocVisible() ? this.closeDirectory() : this.openDirectory().catch(error => this.notice(error.message)),
      openShare: () => this.annotations.openShare().catch(error => this.notice(error.message)),
    }, signal);
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.isComposing || e.composedPath?.().some(node => node instanceof ShadowRoot)) return;
      if (e.key === 'Escape' && !this.floorMenu.hidden) this.closeFloorMenu();
      else if (e.key === 'Escape' && !this.directorySheet.hidden) this.closeDirectory();
      else if (e.key === 'Escape' && !this.messageTools.hidden) { this.messageTools.hidden = true; this.moreMessageButton.setAttribute('aria-expanded', 'false'); this.moreMessageButton.focus(); }
      else if (e.key === 'Escape' && document.body.hasAttribute('data-fq-composing')) this.compose(false);
      else if (e.key === 'Escape' && !this.readingOptions.hidden) { this.toggleReadingOptions(false); this.moreButton.focus(); }
      else if (e.key === 'Escape' && this.state.mode === 'immersive') {
        if (document.querySelector('dialog[open]:not(#fq-share-dialog):not(#fq-native-backgrounds), .popup:not([hidden]):not([style*="display: none"])')) return;
        if (document.body.hasAttribute('data-fq-revealed')) this.reveal(false);
        else this.showReaderTools(!document.body.hasAttribute('data-fq-tools'));
      }
      if (e.altKey && e.code === 'KeyR') { e.preventDefault(); this.reveal(!document.body.hasAttribute('data-fq-revealed')); }
      // Alt+K 打开快捷指令；输入框内不拦截，以免影响 macOS Option 组合字符。
      if (this.state.desktopShortcuts && !e.repeat && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyK') {
        const inPalette = !!e.target.closest?.('#fq-command-palette');
        if (!inPalette && e.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
        e.preventDefault(); this.openPalette();
      }
    }, { signal });
    installReadingInteractions(this, signal);
    this.bindViewport(sendInput, signal);
    this.bindScrollManagement(signal);
    chat.addEventListener('load', () => this.queueLayout(true), { signal, capture: true });
    this.directorySheet.querySelector('#fq-search').addEventListener('input', () => {
      clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => { this.tocOffset = 0; this.renderToc(); }, 180);
    }, { signal });
    this.directorySheet.querySelector('#fq-toc').addEventListener('click', e => {
      const rename = e.target.closest('[data-rename-chapter]');
      if (rename) { this.renameChapter(Number(rename.dataset.renameChapter)); return; }
      const shareMark = e.target.closest('[data-share-mark]');
      if (shareMark) {
        const mark = this.annotations.marks()[Number(shareMark.dataset.shareMark)];
        if (mark) { this.closeDirectory(); this.annotations.openShare(mark).catch(err => this.notice(err.message)); }
        return;
      }
      const delMark = e.target.closest('[data-del-mark]');
      if (delMark) {
        const marks = this.annotations.marks().slice();
        const idx = Number(delMark.dataset.delMark);
        if (idx >= 0 && idx < marks.length) {
          const key = this.chatKey, previous = marks.slice(), [removed] = marks.splice(idx, 1);
          this.annotations.setMarks(marks); this.renderToc();
          this.offerUndo(`已删除摘录「${String(removed.quote).slice(0, 12)}${removed.quote.length > 12 ? '…' : ''}」`, () => {
            if (this.chatKey !== key) throw new Error('已切换聊天，无法撤销这条摘录。');
            this.annotations.setMarks(previous); this.renderToc();
          });
        }
        return;
      }
      const jump = e.target.closest('[data-jump]'); const bookmark = e.target.closest('[data-bookmark]');
      if (jump) this.jump(Number(jump.dataset.jump)).catch(err => this.notice(err.message));
      if (bookmark) {
        const id = Number(bookmark.dataset.bookmark), record = this.record();
        const set = new Set(record.bookmarks); set.has(id) ? set.delete(id) : set.add(id);
        this.writeRecord({ ...record, bookmarks: [...set].slice(-500) }); this.persist(); this.renderToc();
      }
    }, { signal });
    ui.panel.querySelector('#fq-font-upload').addEventListener('change', e => this.customization.uploadFont(e.target).catch(err => this.notice(err.message)), { signal });
    this.customization.listFonts().catch(error => this.notice(error.message));
    this.topIcons = new TopIconCustomizer(this, signal);
    this.topIcons.mount(ui.panel.querySelector('[data-group="顶栏图标"]'));
    ui.panel.querySelector('[data-group="我的图库"]').addEventListener('toggle', event => { if (event.target.open) this.showCustomThumbnail().catch(error => this.notice(error.message)); }, { signal });
    ui.panel.querySelector('#fq-upload').addEventListener('change', e => this.upload(e.target).catch(err => this.notice(err.message)), { signal });
    ui.panel.querySelector('#fq-import').addEventListener('change', e => this.importTheme(e.target).catch(err => this.notice(err.message)), { signal });
    ui.panel.querySelector('#fq-import-all').addEventListener('change', e => this.importAllData(e.target).catch(err => this.notice(err.message)), { signal });
    this.media = matchMedia('(prefers-color-scheme: dark)');
    this.media.addEventListener('change', () => { if (this.state.theme === 'auto') this.applyColors(); }, { signal });
    this.observedMessages = new Set(); this.containerSizes = new WeakMap();
    this.composerLayout = null;
    this.resizeObserver = new ResizeObserver(entries => {
      this.preserveComposerPosition();
      let widthChanged = false, heightChanged = false;
      for (const entry of entries) {
        const w = Math.round(entry.contentRect.width), h = Math.round(entry.contentRect.height);
        const prev = this.containerSizes.get(entry.target);
        if (!prev || prev.width !== w) widthChanged = true;
        else if (prev.height !== h) heightChanged = true;
        this.containerSizes.set(entry.target, { width: w, height: h });
      }
      if (widthChanged) this.queueLayout(true);
      else if (heightChanged) this.queueLayout(false);
    });
    this.messageResizeObserver = new ResizeObserver(() => {
      if (this.pager?.active()) this.queueLayout(false);
    });
    this.resizeObserver.observe(chat); this.resizeObserver.observe(sheld);
    this.eventCleanup = [];
    chat.addEventListener('click', event => {
      const button = event.target.closest('.swipe_left,.swipe_right,.swipeRightBlock');
      this.captureSwipeRestore(button);
    }, { signal, capture: true });
    this.commentHook = new ReaderCommentHook(this, signal);
    this.onNative('APP_READY', () => {
      this.enhancements?.editorial.home?.refreshCharacters();
      this.enhancements?.editorial.refreshShortcuts();
    });
    this.onNative('MESSAGE_SWIPED', id => this.restoreSwipeAfterNative(id));
    this.onNative('CHAT_CHANGED', () => {
      const started = perfStart(); this.setImmersiveUiHidden(false); this.swipeRestore = null; this.beginScrollNavigation();
      clearTimeout(this.positionTimer); this.positionTimer = 0;
      cancelAnimationFrame(this.restoreFrame);
      if (this.state.appearancePolicy === 'library' && document.body.hasAttribute('data-fq-composing')) this.compose(false);
      this.layoutTextAnchor = this.composerMessages = null;
      this.closeFloorMenu(); this.syncUserLabel();
      this.enhancements?.editorial.syncLibraryPage();
      this.readingTracker?.stop(); this.readingTracker = null;
      this.stopAutoScroll(); this.listener.stop(); this.annotations.closeShare?.();
      if (this.pendingPosition && this.pendingPositionKey === this.chatKey) this.capturePosition(this.pendingPosition, { leaving: true });
      if (this.saveDirty) this.flush();
      this.flushChatData(this.chatKey).catch(() => this.flushEntryFallback());
      this.entryScrollGeneration = this.scrollGeneration;
      this.progressChat = this.progressId = this.pendingPosition = null; this.chatKey = this.getChatKey(); this.position = null;
      const bookPresetChanged = this.activateBookPreset(false);
      this.tocOffset = 0; this.messageNodes = null; this.visibleChapterId = this.directoryAnchor = null; this.pager.reset();
      this.firstLayoutPending = true;
      this.enhancements?.reset();
      this.tocRevision = (this.tocRevision ?? 0) + 1; this.tocCache = null; this.searchIndex.clear(); this.moodCache.clear();
      this.annotations.reset(); if (bookPresetChanged) this.apply(); this.restorePosition();
      const editorial = this.enhancements?.editorial;
      editorial?.pendingDisplay?.();
      if (editorial?.pendingDisplay) {
        // 仍被书架遮住的是中间存档。既不计时，也不拿未合并的本地进度回写数据库。
        this.chatLoadToken = (this.chatLoadToken ?? 0) + 1;
        this.chatDataPendingKey = this.chatKey || null;
        this.chatDataLoading = null;
      } else this.startChatDataLoad();
      this.firstLayoutAt = started;
      editorial?.chatReady?.();
      this.queueLayout(true); this.queueToc();
      perfEnd('chat.changed', started);
    });
    for (const name of ['MESSAGE_RECEIVED', 'USER_MESSAGE_RENDERED', 'CHARACTER_MESSAGE_RENDERED', 'MESSAGE_UPDATED', 'MESSAGE_EDITED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED', 'MORE_MESSAGES_LOADED']) {
      this.onNative(name, id => {
        if (name === 'MESSAGE_DELETED' || name === 'MORE_MESSAGES_LOADED') this.messageNodes = null;
        this.tocRevision = (this.tocRevision ?? 0) + 1;
        const singleUpdate = ['MESSAGE_UPDATED', 'MESSAGE_EDITED', 'MESSAGE_SWIPED'].includes(name) && id != null && Number.isSafeInteger(Number(id));
        if (singleUpdate) {
          this.getMessages();
          const targetNode = this.messageIndex?.get(Number(id));
          if (targetNode) this.pager?.invalidateMessage(targetNode);
          if (!this.isGenerating) this.queueLayout(!targetNode);
        } else if (!this.isGenerating || name === 'MESSAGE_DELETED' || name === 'MORE_MESSAGES_LOADED') {
          this.queueLayout(true);
        } else {
          this.pager?.invalidate(true);
        }
        // 删除事件参数为剩余消息数；正文和楼层增删由观察器定向失效。
        if (name !== 'MESSAGE_DELETED') this.annotations.render(id);
        if (!this.isGenerating) this.queueToc();
      });
    }
    this.onNative('GENERATION_STARTED', (type, options, dryRun) => { if (!dryRun && type !== 'quiet') this.generating(true); });
    this.onNative('GENERATION_ENDED', () => this.generating(false));
    this.onNative('GENERATION_STOPPED', () => this.generating(false));
    window.addEventListener('pagehide', () => { this.capturePosition(); this.flush(); this.flushChatData(this.chatKey).catch(() => {}); }, { signal });
    window.addEventListener('pageshow', () => this.nativeUI.resume(), { signal });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.capturePosition(); this.flush(); this.flushChatData(this.chatKey).catch(() => {});
      } else {
        this.nativeUI.resume();
        this.scheduleBackupCheck();
      }
    }, { signal });
    this.attribute(document.documentElement, 'data-fq-active', ''); this.attribute(document.body, 'data-fq-active', '');
    await this.migrateLegacyChatData().catch(() => {});
    this.activateBookPreset(false);
    this.apply(); this.restorePosition(); this.annotations.render(); this.chatDataLoading = this.loadChatData();
    const nativeStop = document.getElementById('mes_stop');
    if (nativeStop && !nativeStop.hidden && getComputedStyle(nativeStop).display !== 'none') this.generating(true);
    document.fonts.addEventListener('loadingdone', () => this.queueLayout(true), { signal });
    requestStoragePersistence().catch(() => {});
    this.scheduleBackupCheck();
  }
  captureSwipeRestore(button) {
    if (!button || this.pager.active()) { this.swipeRestore = null; return; }
    const message = button.closest('#chat > .mes[mesid]');
    this.swipeRestore = message ? { id: Number(message.getAttribute('mesid')), chatKey: this.chatKey, anchor: this.layoutAnchor(), token: this.scrollGeneration } : null;
  }
  restoreSwipeAfterNative(id) {
    const pending = this.swipeRestore; this.swipeRestore = null;
    if (!pending || pending.id !== Number(id) || pending.chatKey !== this.chatKey || !pending.anchor) return;
    requestAnimationFrame(() => { if (this.active) this.restoreLayoutAnchor(pending.anchor, pending.token); });
  }
  bindViewport(sendInput, signal) {
    const viewport = window.visualViewport, sheld = this.sheld;
    if (!viewport) return;
    const isInputActive = () => {
      // 面板打开不代表输入仍在阅读区，外部浮窗和 Shadow DOM 自行处理键盘。
      const input = document.activeElement;
      if (!input || !sheld.contains(input)) return false;
      if (input === sendInput) return this.state.appearancePolicy !== 'library' || document.body.hasAttribute('data-fq-composing');
      return input.matches('input,textarea,[contenteditable="true"]');
    };
    const applyViewport = () => {
      if (!this.active) return;
      const width = Math.round(viewport.width), height = Math.round(viewport.height);
      if (width <= 0 || height <= 0) return;
      const offsetTop = Math.round(Math.max(0, viewport.offsetTop));
      const inset = Math.round(Math.max(0, innerHeight - viewport.height - viewport.offsetTop));
      const keyboardOpen = isInputActive(), prev = this.lastViewport;
      // 地址栏伸缩继续使用动态视口；只有真实输入视口才写入固定可见高度。
      const fitViewport = this.state.mode === 'immersive' && viewport.scale === 1 && keyboardOpen && (inset > 60 || offsetTop > 2);
      const effectiveHeight = fitViewport ? `${height}px` : '', effectiveOffset = fitViewport ? `${offsetTop}px` : '';
      if (prev && prev.width === width && prev.effectiveHeight === effectiveHeight && prev.effectiveOffset === effectiveOffset && prev.keyboardOpen === keyboardOpen && prev.inset === (keyboardOpen ? inset : 0)) return;
      const widthChanged = !!prev && prev.width !== width;
      this.lastViewport = { width, height, inset: keyboardOpen ? inset : 0, effectiveHeight, effectiveOffset, keyboardOpen };
      this.style(sheld, '--fq-keyboard-inset', fitViewport ? `${inset}px` : '');
      this.style(sheld, '--fq-viewport-offset', effectiveOffset);
      this.style(sheld, '--fq-visible-height', effectiveHeight);
      this.queueLayout(widthChanged);
    };
    this.syncViewport = applyViewport;
    const resizeComposer = event => {
      if (event?.type === 'scroll' && !isInputActive() && !this.lastViewport?.keyboardOpen) return;
      if (this.viewportFrame) return;
      this.viewportFrame = requestAnimationFrame(() => {
        this.viewportFrame = 0; if (!this.active) return;
        const activeInput = isInputActive();
        const width = Math.round(viewport.width), inset = Math.round(Math.max(0, innerHeight - viewport.height - viewport.offsetTop));
        if (!activeInput && !this.lastViewport?.keyboardOpen && inset <= 60 && this.lastViewport?.width === width && performance.now() - (this.lastScrollAt ?? -Infinity) < 240) {
          clearTimeout(this.viewportSettleTimer);
          this.viewportSettleTimer = setTimeout(() => { if (this.active) applyViewport(); }, 180);
          return;
        }
        clearTimeout(this.viewportSettleTimer); applyViewport();
        // iOS 键盘动画结束时可见高度可能再次变化，却没有最后一次 resize。
        if (activeInput && this.state.mode === 'immersive') this.viewportSettleTimer = setTimeout(applyViewport, 240);
      });
    };
    viewport.addEventListener('resize', resizeComposer, { signal, passive: true });
    viewport.addEventListener('scroll', resizeComposer, { signal, passive: true });
    // 输入栏和楼层编辑器之间切换焦点时，键盘可保持打开，视口尺寸不一定变化。
    const onFocusChange = event => {
      // 酒馆加载完会自动聚焦发送框。书架未展开输入区且无需收键盘时，沿用原生焦点。
      if (event.target === sendInput && !this.lastViewport?.keyboardOpen && !isInputActive() && this.state.appearancePolicy === 'library') return;
      if (this.state.mode === 'immersive' && (event.target === sendInput || event.target.matches('.edit_textarea,.reasoning_edit_textarea'))) resizeComposer(event);
    };
    sheld.addEventListener('focusin', onFocusChange, { signal });
    sheld.addEventListener('focusout', onFocusChange, { signal });
    applyViewport();
  }
  bindScrollManagement(signal) {
    const chat = this.chat;
    this.entryScrollGeneration = this.scrollGeneration;
    const afterScroll = () => {
      this.positionTimer = 0;
      if (!this.active || this.enhancements?.editorial.pendingDisplay) return;
      const remaining = 280 - (performance.now() - this.lastScrollAt);
      if (remaining > 0) { this.positionTimer = setTimeout(afterScroll, Math.ceil(remaining)); return; }
      const editorial = this.enhancements?.editorial;
      // 书架已校验并显示目标聊天时，酒馆可能还在等待其他插件完成。
      if (editorial?.openingBook && (!editorial.library || editorial.home)) return;
      if (this.state.remember && this.chatKey && this.chatDataPendingKey === this.chatKey && this.chatDataLoading) {
        const loading = this.chatDataLoading, at = this.lastScrollAt;
        loading.then(() => {
          if (this.active && this.chatDataLoading === loading && this.lastScrollAt === at && !this.chatDataPendingKey) afterScroll();
        });
        return;
      }
      const shared = this.state.remember || this.state.readingProgress || this.state.mode === 'immersive' && !this.pager.active() ? this.resolveReadingPosition() : null;
      // 只合并书架打开时酒馆的首次自动到底。手势、翻页和目录跳转都会更换滚动代次。
      const entry = this.state.remember && this.entryScrollGeneration === this.scrollGeneration && !!editorial?.library && !editorial.home &&
        !this.isGenerating && !this.editingMessage && !this.autoScroll.active && !this.pager.active() && this.nearChatBottom(2);
      this.entryScrollGeneration = null;
      if (this.state.remember && shared?.anchor) {
        if (this.capturePosition(shared.anchor, { entry }) && !entry) this.persist();
      }
      if (editorial?.shelfPending) editorial.syncShelfAfterLoad();
      if ((this.state.mode === 'immersive' || this.state.readingProgress) && !this.pager.active()) this.updateControls(shared, true);
      this.markCurrent(shared?.anchor);
    };
    const queueScroll = () => {
      const now = this.lastScrollAt = performance.now();
      if (!this.positionTimer) this.positionTimer = setTimeout(afterScroll, 280);
      // 连续滚动交给浏览器，只有翻页、移动背景或需要采样阅读位置时才排帧。
      const movingBackground = this.state.attachment === 'scroll' && this.bgImage && this.bgImage !== 'none';
      if (!this.layoutPending && !this.pager.active() && !movingBackground && !this.anchorDue(now) && !this.controlsDue(now)) return;
      this.scrollPending = true; this.queueRender();
    };
    chat.addEventListener('fq-page-turn', event => { queueScroll(event); this.autoHideImmersiveUI(1); }, { signal });
    chat.addEventListener('wheel', event => { if (!event.ctrlKey) { this.markUserScroll(); this.autoHideImmersiveUI(event.deltaY); } }, { signal, passive: true });
    // iOS 偶尔只拖动整个视口。记录卡片和正文的起点，原生滚动有响应时不接管。
    const canRecover = () => this.state.appearancePolicy === 'library' && this.state.mode === 'immersive' &&
      !this.pager.active() && !this.editingMessage && window.getSelection()?.isCollapsed !== false;
    chat.addEventListener('touchstart', event => {
      const touch = event.touches.length === 1 ? event.touches[0] : null;
      const start = this.touchScrollStart = touch ? { x: touch.clientX, y: touch.clientY } : null;
      if (start && this.editingMessage && event.target.matches?.('.edit_textarea,.reasoning_edit_textarea') && event.target.scrollHeight > event.target.clientHeight + 1) {
        start.editorTop = chat.scrollTop;
      }
      if (!start || !canRecover() || event.defaultPrevented ||
          event.target.closest('input,textarea,select,button,a,iframe,[contenteditable="true"],[role="slider"]')) return;
      start.key = this.chatKey;
      start.scrollers = [];
      for (let el = event.target; el && el !== chat; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 1 && /^(auto|scroll)$/.test(getComputedStyle(el).overflowY)) {
          start.scrollers.push([el, el.scrollTop]);
        }
      }
      start.scrollers.push([chat, chat.scrollTop]);
    }, { signal, passive: true });
    chat.addEventListener('touchmove', event => {
      const start = this.touchScrollStart, touch = event.touches[0];
      if (!start || !touch) return;
      if (event.touches.length !== 1) { this.touchScrollStart = null; return; }
      if (event.defaultPrevented) start.scrollers = null;
      if (start.editorTop === chat.scrollTop) return;
      const dx = Math.abs(touch.clientX - start.x), dy = Math.abs(touch.clientY - start.y);
      if (!start.moved && dy >= 8 && dy > dx) {
        start.moved = true; this.markUserScroll(); start.token = this.scrollGeneration;
      }
      if (start.moved && dy >= 8 && dy > dx) this.autoHideImmersiveUI(start.y - touch.clientY);
    }, { signal, passive: true });
    for (const type of ['touchend', 'touchcancel']) chat.addEventListener(type, event => {
      const start = this.touchScrollStart, touch = event.changedTouches[0];
      this.touchScrollStart = null; this.settleUserScroll();
      if (type !== 'touchend' || !start?.moved || !start.scrollers || !touch) return;
      const delta = start.y - touch.clientY;
      if (Math.abs(delta) < Math.max(24, Math.abs(touch.clientX - start.x) * 1.5)) return;
      requestAnimationFrame(() => {
        if (signal.aborted || event.defaultPrevented || this.touchScrollStart || !canRecover() ||
            start.key !== this.chatKey || start.token !== this.scrollGeneration ||
            start.scrollers.some(([el, top]) => !chat.contains(el) || el.scrollTop !== top)) return;
        for (const [el, top] of start.scrollers) {
          const next = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, top + delta));
          if (next === top) continue;
          el.scrollTop = next;
          break;
        }
      });
    }, { signal, passive: true });
    chat.addEventListener('scroll', () => {
      const layout = this.composerLayout;
      if (layout && chat.offsetHeight === layout.height) {
        layout.top = chat.scrollTop; layout.token = this.scrollGeneration;
      }
      if (this.expectedChatTop !== null && Math.abs(chat.scrollTop - this.expectedChatTop) <= 2) this.expectedChatTop = null;
      else if (this.userScrollActive) this.settleUserScroll();
      if (this.isGenerating) this.updateGenerationFollow();
      this.onReadingScroll?.();
      queueScroll();
    }, { signal, passive: true });
    chat.addEventListener('scrollend', () => {
      if (this.userScrollActive) this.settleUserScroll();
      // 自动滚屏的每次 scrollTop 写入都可能单独触发 scrollend，沿用定时采样和停稳保存。
      if (this.autoScroll.active && !this.autoScroll.paused) return;
      if (!this.active || !this.state.remember || this.enhancements?.editorial.openingBook) return;
      const anchor = this.anchor();
      if (anchor) { this.pendingPosition = anchor; this.pendingPositionKey = this.chatKey; }
    }, { signal, passive: true });
  }
  onNative(name, handler) {
    const { eventSource, eventTypes, event_types } = this.host.context();
    const type = (eventTypes ?? event_types)?.[name];
    if (!type || !eventSource) return;
    eventSource.on(type, handler);
    const off = eventSource.removeListener ?? eventSource.off;
    if (off) this.eventCleanup.push(() => off.call(eventSource, type, handler));
  }
  syncExpanded() { this.toggle?.querySelector('button').setAttribute('aria-expanded', String(this.panel.classList.contains('openDrawer'))); }
  notice(text) {
    if (this.panel) this.panel.querySelector('#fq-status').textContent = text;
    if (this.directorySheet) this.directorySheet.querySelector('#fq-directory-status').textContent = text;
  }
  setting(key, value) {
    if (!this.active) return;
    // 预览方案期间改动任一设置，视为保留当前预览。
    const endingPreview = !!this.presetPreview;
    if (endingPreview) { this.presetPreview = null; this.panel.fqPresetPreview = null; this.saveDirty = true; }
    if (['commentApiMode', 'commentApiBaseUrl'].includes(key)) { this.commentModelsController?.abort(); setCommentModels(this.panel); }
    this.pendingSettings ??= new Set(); this.pendingSettings.add(key);
    if (endingPreview) this.pendingSettings.add('presetPreview');
    if (key === 'appearancePolicy' && this.bookGlobalSettings) this.bookGlobalSettings.appearancePolicy = value;
    const [name, sub] = (key === 'background' ? backgroundKey(this.state) : key === 'customImage' ? imageKey(this.state) : key).split('.');
    if (name === 'colors' && sub && value === '__FQ_PALETTE_RESET__') {
      const base = resolveColors({ ...this.state, customColors: false }, this.media.matches);
      value = base[sub] ?? DEFAULTS.colors[sub];
    }
    if ((name === 'colors' || key === 'customColors' && value) && !this.state.customColors) {
      const colors = resolveColors(this.state, this.media.matches);
      for (const colorKey of Object.keys(this.state.colors)) this.state.colors[colorKey] = colors[colorKey];
      this.state.customColors = true;
    }
    if (key === 'theme') this.state.customColors = false;
    if (key === 'fontSource' || key === 'fontAsset' || key === 'fontURL' || key === 'customFont') this.state.font = 'custom';
    if (key === 'mode' && value === 'immersive' && this.state.mode !== 'immersive') this.returnMode = this.state.mode;
    if (sub) this.state[name][sub] = value; else this.state[name] = value;
    if (key === 'customImage') this.state[backgroundKey(this.state)] = 'custom';
    if (key === 'fontAsset') { this.state.fontSource = 'upload'; this.customization.syncFontName(); }
    // 设置面板只规范化外观字段；聊天数据与主题库已经验证，不随滑块重复复制。
    this.state = { ...normalize(this.state, false), records: this.state.records, annotations: this.state.annotations, themes: this.state.themes, presets: this.state.presets };
    if (this.applyFrame) cancelAnimationFrame(this.applyFrame);
    this.applyFrame = requestAnimationFrame(() => {
      this.applyFrame = 0; if (!this.active) return;
      const keys = this.pendingSettings; this.pendingSettings = null;
      const layoutChanged = [...(keys ?? [])].some(k => typographyKeys.has(k));
      const started = perfStart();
      this.apply(keys?.size === 1 ? [...keys][0] : undefined, layoutChanged);
      perfEnd('settings.apply', started);
    });
    this.persist();
  }
  applyColors() {
    const colors = resolveColors(this.state, this.media.matches);
    this.panel.fqResolvedColors = colors;
    this.style(document.documentElement, '--fq-paper-surface', `color-mix(in srgb, ${colors.paper} ${Math.round(this.state.paperOpacity * 100)}%, transparent)`);
    this.style(document.documentElement, '--fq-panel-surface', `color-mix(in srgb, ${colors.panel} ${Math.round(this.state.panelOpacity * 100)}%, transparent)`);
    this.style(document.documentElement, '--fq-floating-surface', `color-mix(in srgb, ${colors.panel} ${Math.max(96, Math.round(this.state.panelOpacity * 100))}%, transparent)`);
    this.style(document.documentElement, '--fq-paper-opacity', String(this.state.paperOpacity));
    for (const [key, color] of Object.entries(colors)) {
      const name = key.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
      this.style(document.documentElement, `--fq-${name}`, color);
    }
    this.style(document.documentElement, '--fq-on-accent', colors.onAccent);
    // 深色纸页的颗粒略轻，暗部光影需要更浓才看得见。
    const dark = luminance(colors.paper) < .18;
    this.style(document.documentElement, '--fq-grain-opacity', dark ? '.03' : '.045');
    this.style(document.documentElement, '--fq-shade', dark ? '4.5' : '1');
    // 原生主题变量由书籍外观的作用域 CSS 提供，不写入宿主内联变量。
    this.nativeUI?.sync(colors);
  }
  syncGlobalFont() {
    const enabled = this.state.globalFont;
    this.style(document.body, '--fq-global-font', enabled ? this.chat.style.getPropertyValue('--fq-reading-font') : '');
    this.attribute(document.body, 'data-fq-global-font', enabled ? '' : null);
  }
  // 书架模式固定沉浸阅读；原模式另存，切回其它接管方式时恢复。
  syncLibraryMode() {
    const s = this.state;
    if (s.appearancePolicy === 'library' && !['native', 'immersive'].includes(s.mode)) {
      s.libraryReturnMode = s.mode; s.mode = 'immersive';
    } else if (s.appearancePolicy !== 'library' && s.libraryReturnMode) {
      if (s.mode === 'immersive') s.mode = s.libraryReturnMode;
      s.libraryReturnMode = '';
    } else return false;
    this.persist();
    return true;
  }
  applyTypography(s, appearance) {
    const vars = { 'reading-size': `${s.size}px`, leading: s.leading, 'paragraph-gap': `${s.paragraph}em`, letter: `${s.letter}px`, gutter: s.gutter ? `${s.gutter}px` : 'var(--fq-default-gutter)', 'floor-gap': `${s.floorGap}px`, indent: s.indent === 'two' ? '2em' : '0', align: s.align, 'text-width': s.width ? `${s.width}px` : '100%', 'reading-font': s.font === 'custom' ? this.customization.readingFamily() : s.font === 'system' && !appearance && !s.globalFont ? 'var(--mainFontFamily, system-ui)' : fonts[s.font] };
    for (const [name, value] of Object.entries(vars)) this.style(this.chat, `--fq-${name}`, String(value));
    for (const node of [this.controls, this.readerTop, this.runningHead]) this.style(node, '--fq-gutter', s.gutter ? `${s.gutter}px` : 'clamp(12px, 2vw, 24px)');
    for (const [key, value] of [['gutter', s.gutter], ['width', s.width], ['gap', s.floorGap]]) {
      this.attribute(document.body, `data-fq-native-${key}`, !appearance && value > 0 ? '' : null);
    }
  }
  apply(changed, layoutChanged = true) {
    const anchor = layoutChanged && document.body.hasAttribute('data-fq-mode') ? this.layoutAnchor() : null, scrollToken = this.scrollGeneration;
    // 旧配置可能在原生布局下仍记着 full 或 library。切换阅读布局时继续保留酒馆外观。
    if (this.state.mode === 'native') this.state.appearancePolicy = 'fusion';
    if (this.syncLibraryMode() && changed) changed = 'mode';
    const s = this.state, reading = s.mode !== 'native', appearance = reading && s.appearancePolicy !== 'fusion';
    this.syncScrollOwner();
    if (this.isGenerating) this.updateGenerationFollow();
    else if (this.followGeneration && !this.canFollowGeneration()) this.setGenerationFollow(false);
    if (typographySliders.has(changed)) {
      this.applyTypography(s, appearance);
      syncTypographySlider(this.panel, this.readingSheet, s, changed);
      this.updatePreview();
      if (anchor) this.restoreLayoutAnchor(anchor, scrollToken);
      else this.queueLayout(true);
      return;
    }
    for (const node of [document.documentElement, document.body]) {
      this.attribute(node, 'data-fq-enabled', appearance ? '' : null);
      this.attribute(node, 'data-fq-reading', reading ? '' : null);
      this.attribute(node, 'data-fq-fusion', reading && !appearance ? '' : null);
      this.attribute(node, 'data-fq-reader-style', s.readerStyle);
    }
    this.enhancements.editorial.syncLibrary(reading && s.appearancePolicy === 'library');
    this.themeIsolation.sync(appearance);
    this.host.syncAppearance?.();
    this.applyColors();
    this.applyTypography(s, appearance);
    const body = document.body;
    for (const key of ['mode', 'method', 'separator']) this.attribute(body, `data-fq-${key}`, s[key]);
    this.attribute(body, 'data-fq-user-style', s.userStyle);
    this.syncUserLabel();
    this.attribute(body, 'data-fq-hide-swipes', s.hideNonGreetingSwipes ? '' : null);
    this.attribute(body, 'data-fq-drop-cap', s.dropCap ? '' : null);
    this.attribute(body, 'data-fq-paper-grain', s.paperGrain ? '' : null);
    this.attribute(body, 'data-fq-two-page', s.twoPage && s.mode === 'immersive' && s.method === 'pages' ? '' : null);
    this.attribute(body, 'data-fq-dialogue-hl', s.dialogueHighlight ? '' : null);
    this.attribute(body, 'data-fq-input-pinned', s.mode === 'immersive' && s.immersiveInput === 'pinned' ? '' : null);
    if (!s.immersiveAutoHide || s.mode !== 'immersive') this.setImmersiveUiHidden(false);
    if (changed === 'immersiveInput') this.syncViewport?.();
    if (this.eyeCareOverlay) {
      const warm = Number(s.eyeCareWarmth ?? 0), dim = Number(s.eyeCareDim ?? 0);
      this.eyeCareOverlay.hidden = warm <= 0 && dim <= 0;
      this.eyeCareOverlay.style.setProperty('--fq-eyecare-warmth', String(warm));
      this.eyeCareOverlay.style.setProperty('--fq-eyecare-dim', String(dim));
    }
    this.ambient?.sync(reading ? s.ambientEffect : 'off');
    for (const key of ['avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions', 'prompt', 'modelIcon']) {
      let value = s[key];
      if (value === 'auto' && appearance && s.readerStyle === 'jjwxc' && ['standard', 'light', 'immersive'].includes(s.mode)) value = key === 'chapter' ? 'show' : 'hide';
      else if (value === 'auto') value = (s.mode === 'native' || s.mode === 'standard' || s.mode === 'illustrated' || key === 'chapter' || key === 'prompt' || (s.mode === 'light' && key === 'actions')) ? 'auto' : 'hide';
      this.attribute(body, `data-fq-${key}`, value);
    }
    if (layoutChanged && (s.mode !== 'immersive' || changed === 'mode')) { this.compose(false); this.showReaderTools(false); this.reveal(false); this.closeFloorMenu(); }
    if (s.mode === 'immersive' && s.method === 'pages' && this.autoScroll.active) this.stopAutoScroll();
    if (changed === 'mode') this.closeDirectory();
    if (!changed || ['mode', 'appearancePolicy', 'background', 'customImage', 'bgOpacity', 'mask', 'fit', 'attachment', 'bgScope'].includes(changed)) this.applyBackground().catch(e => this.notice(e.message));
    this.customization.applyFont().catch(e => this.notice(e.message));
    this.syncGlobalFont();
    this.topIcons?.sync();
    if (!s.selectionTools) this.annotations.toolbar.hidden = true;
    if (!changed || changed === 'dialogueHighlight') this.annotations?.refreshDialogue?.();
    this.pager.syncGestures();
    this.syncMessageObserver();
    this.enhancements?.schedule();
    this.syncToolbar();
    syncPanel(this.panel, s); this.syncBookPresetPanel(); syncReadingSheet(this.readingSheet, s); this.updatePreview();
    if (layoutChanged) {
      if (anchor) this.restoreLayoutAnchor(anchor, scrollToken);
      else this.queueLayout(true);
    } else this.updateControls();
    if (!changed || ['customImage', 'appearancePolicy', 'mode'].includes(changed)) this.showCustomThumbnail().catch(e => this.notice(e.message));
  }
  async applyBackground() {
    const s = this.state, background = effectiveBackground(s);
    this.attribute(document.body, 'data-fq-background', background);
    this.attribute(document.body, 'data-fq-bg-scope', s.bgScope);
    this.readingBg.hidden = s.bgScope !== 'reading' || background === 'native';
    this.globalBg.hidden = s.bgScope !== 'global' || background === 'native';
    const layer = s.bgScope === 'global' ? this.globalBg : this.readingBg;
    for (const [name, value] of Object.entries({ opacity: s.bgOpacity, size: s.fit === 'cover' || s.fit === 'contain' ? s.fit : 'auto', repeat: s.fit === 'tile' ? 'repeat' : 'no-repeat' })) this.setLayerStyle(layer, `--fq-bg-${name}`, value);
    this.setLayerStyle(layer, '--fq-mask', s.mask); this.style(this.chat, '--fq-mask', String(s.mask));
    this.updateBackgroundScroll();
    // 切换背景作用域只移动已解码资源，不重新读图库或解码。
    const signature = `${background}:${effectiveImage(s)}:${this.imageRevision ?? 0}`;
    if (signature === this.bgSignature) { this.setLayerStyle(layer, '--fq-bg-image', this.bgImage ?? 'none'); this.queueLayout(); return; }
    this.bgSignature = signature; this.bgImage = 'none';
    const token = ++this.bgToken;
    for (const node of [this.readingBg, this.globalBg]) this.setLayerStyle(node, '--fq-bg-image', 'none');
    if (this.bgURL) { URL.revokeObjectURL(this.bgURL); this.bgURL = null; }
    if (['none', 'native'].includes(background)) return;
    let url;
    if (background === 'custom') {
      const data = await imageStore('get', null, effectiveImage(s));
      if (token !== this.bgToken || !this.active) return;
      if (!data?.blob) { this.bgSignature = null; this.notice('尚未上传图片，当前使用阅读底色。'); return; }
      url = URL.createObjectURL(data.blob); this.bgURL = url;
    } else url = assetURL(background);
    const image = new Image(); image.src = url;
    try { await image.decode(); } catch {
      if (token === this.bgToken) {
        this.bgSignature = null;
        if (this.bgURL) { URL.revokeObjectURL(this.bgURL); this.bgURL = null; }
        this.notice('背景加载失败，已回退阅读底色。');
      }
      return;
    }
    if (token !== this.bgToken || !this.active) return;
    this.bgImage = `url("${url}")`;
    const currentLayer = this.state.bgScope === 'global' ? this.globalBg : this.readingBg;
    this.setLayerStyle(currentLayer, '--fq-bg-image', this.bgImage); this.updateBackgroundScroll();
  }
  updateBackgroundScroll() {
    const s = this.state, background = effectiveBackground(s); if (['none', 'native'].includes(background)) return;
    const layer = s.bgScope === 'global' ? this.globalBg : this.readingBg;
    if (!layer.hidden) this.setLayerStyle(layer, '--fq-bg-y', s.attachment === 'scroll' ? `${-this.chat.scrollTop}px` : '50%');
  }
  queueLayout(contentChanged = false) {
    this.pager?.invalidate(contentChanged); this.layoutPending = true; this.queueRender(); this.queueGenerationFollow();
  }
  syncMessageObserver() {
    if (!this.messageResizeObserver) return;
    if (!this.active || !this.pager?.active()) {
      this.observedList = null;
      if (this.observedMessages?.size) {
        this.messageResizeObserver.disconnect();
        this.observedMessages.clear();
      }
      return;
    }
    const messages = this.getMessages();
    if (this.observedList === messages) return;
    this.observedList = messages;
    const next = new Set(messages);
    for (const node of this.observedMessages) if (!next.has(node)) { this.messageResizeObserver.unobserve(node); this.observedMessages.delete(node); }
    for (const node of next) if (!this.observedMessages.has(node)) { this.messageResizeObserver.observe(node); this.observedMessages.add(node); }
  }
  anchorDue(now) {
    return this.state.remember && !this.enhancements?.editorial.openingBook && now - (this.lastAnchorAt ?? -Infinity) >= 180;
  }
  controlsDue(now) {
    return (this.state.mode === 'immersive' || this.state.readingProgress) && now - (this.lastControlAt ?? -Infinity) >= 120;
  }
  queueRender() {
    if (this.layoutFrame || !this.active || this.enhancements?.editorial.pendingDisplay) return;
    this.layoutFrame = requestAnimationFrame(() => {
      this.layoutFrame = 0; if (!this.active || this.enhancements?.editorial.pendingDisplay) return;
      const perfAt = perfStart();
      const layout = this.layoutPending, scroll = this.scrollPending;
      this.layoutPending = this.scrollPending = false;
      let background;
      if (layout && !this.readingBg.hidden) {
        const rect = this.chat.getBoundingClientRect(), parent = this.readingBg.parentElement.getBoundingClientRect();
        background = { left: rect.left - parent.left, top: rect.top - parent.top, width: rect.width, height: rect.height };
      }
      const now = performance.now(), paged = this.pager.active();
      if (paged) {
        if (scroll) this.pager.onScroll(() => this.updateControls(undefined, true));
        else if (layout) this.pager.layout();
      }
      const needAnchor = scroll && this.anchorDue(now);
      const needControls = layout || scroll && (paged || this.controlsDue(now));
      const needProgress = needControls && this.state.readingProgress;
      const shared = needAnchor || needProgress || needControls && this.state.mode === 'immersive'
        ? this.resolveReadingPosition(paged, needAnchor || needProgress, needControls) : null;
      if (needAnchor && shared?.anchor) {
        this.lastAnchorAt = now; this.pendingPosition = shared.anchor; this.pendingPositionKey = this.chatKey;
      }
      if (needControls) {
        this.lastControlAt = now; this.updateControls(shared, !layout);
      }
      if (background) for (const [name, value] of Object.entries(background)) this.setLayerStyle(this.readingBg, `--fq-bg-${name}`, `${value}px`);
      if (layout || this.state.attachment === 'scroll') this.updateBackgroundScroll();
      if (layout && this.firstLayoutPending) {
        this.firstLayoutPending = false;
        this.annotations.render();
        this.enhancements?.schedule();
      }
      if (layout && this.firstLayoutAt) {
        perfEnd('chat.firstLayout', this.firstLayoutAt);
        this.firstLayoutAt = 0;
      }
      perfEnd(this.isGenerating ? 'frame.render.generating' : 'frame.render', perfAt);
    });
  }
  releaseMessage(node) {
    for (const map of [this.originalStyles, this.originalAttributes]) for (const target of map.keys()) if (target === node || node.contains(target)) map.delete(target);
    this.messageResizeObserver?.unobserve(node); this.observedMessages?.delete(node);
    if (this.messageIndex?.get(Number(node.getAttribute('mesid'))) === node) this.messageIndex.delete(Number(node.getAttribute('mesid')));
    if (this.pager) { this.pager.messages = null; this.pager.invalidate(true); }
  }
  getMessages() {
    if (!this.messageNodes || this.messageChildCount !== this.chat.childElementCount) {
      const started = perfStart();
      this.messageNodes = [...this.chat.querySelectorAll(':scope > .mes[mesid]:not([mesid=""])')];
      this.messageChildCount = this.chat.childElementCount;
      this.messageIndex = new Map(this.messageNodes.map(node => [Number(node.getAttribute('mesid')), node]));
      perfEnd('chat.messageScan', started, this.messageNodes.length);
      if (this.pager?.active()) this.syncMessageObserver();
    }
    return this.messageNodes;
  }
  setLayerStyle(node, name, value) { if (node.style.getPropertyValue(name) !== String(value)) node.style.setProperty(name, String(value)); }
  setImmersiveUiHidden(value) {
    const body = document.body;
    const busy = this.isGenerating || this.editingMessage || this.pager?.editing || body.matches('[data-fq-composing],[data-fq-tools]') ||
      this.readingSheet && !this.readingSheet.hidden || this.directorySheet && !this.directorySheet.hidden || this.floorMenu && !this.floorMenu.hidden ||
      this.panel?.classList.contains('openDrawer') || window.getSelection()?.isCollapsed === false;
    const hidden = !!value && this.state.immersiveAutoHide && this.state.mode === 'immersive' && !busy;
    if (hidden && (this.controls?.contains(document.activeElement) || this.readerTop?.contains(document.activeElement))) document.activeElement.blur();
    this.attribute(body, 'data-fq-ui-hidden', hidden ? '' : null);
  }
  autoHideImmersiveUI(direction) {
    if (!this.state.immersiveAutoHide || this.state.mode !== 'immersive' || Math.abs(direction) < 4) return;
    this.setImmersiveUiHidden(direction > 0);
  }
  reveal(value) {
    this.setImmersiveUiHidden(false);
    this.attribute(document.body, 'data-fq-revealed', value ? '' : null);
    if (this.state.mode === 'immersive') this.nativeUI?.sync();
    this.queueLayout(false);
  }
  showReaderTools(value) {
    value = value && this.state.mode === 'immersive';
    if (value) this.setImmersiveUiHidden(false);
    const focusInside = this.readingSheet.contains(document.activeElement);
    this.attribute(document.body, 'data-fq-tools', value ? '' : null);
    this.sheetAnimation?.cancel(); this.readingSheet.hidden = !value;
    if (value) {
      this.closeDirectory();
      syncReadingSheet(this.readingSheet, this.state);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.sheetAnimation = this.readingSheet.animate([{ transform: 'translate(-50%, 24px)', opacity: 0 }, { transform: 'translate(-50%, 0)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      this.readingSheet.querySelector('[data-sheet-action="close"]').focus({ preventScroll: true });
    } else { this.toggleReadingOptions(false); if (focusInside) this.penButton.focus({ preventScroll: true }); }
    this.updateControls();
  }
  observeDraft(signal) {
    const input = document.getElementById('send_textarea'); if (!input) return;
    const reveal = () => {
      if (this.draftFrame || this.state.mode !== 'immersive' || document.body.hasAttribute('data-fq-composing') || !input.value) return;
      this.draftFrame = requestAnimationFrame(() => {
        this.draftFrame = 0;
        if (this.active && this.state.mode === 'immersive' && !this.isGenerating && input.value.trim() && !document.body.hasAttribute('data-fq-composing')) this.compose(true, false);
      });
    };
    input.addEventListener('input', reveal, { signal }); input.addEventListener('change', reveal, { signal });
    // 兼容正则／脚本直接赋值及 jQuery.val()；只接管这个输入节点，不轮询、不改原型。
    const own = Object.getOwnPropertyDescriptor(input, 'value');
    const base = own ?? Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if ((!own || own.configurable) && base?.get && base?.set) {
      const get = function () { return base.get.call(this); };
      const set = function (value) { base.set.call(this, value); reveal(); };
      Object.defineProperty(input, 'value', { get, set, configurable: true, enumerable: base.enumerable });
      this.draftHook = { input, own, get, set };
    }
  }
  compose(value, focus = true) {
    value = value && this.state.mode === 'immersive';
    if (value) this.setImmersiveUiHidden(false);
    const currentChapter = value && (this.pager?.active() ? this.pager.current()?.node.getAttribute('mesid') : this.anchor(.5)?.id);
    // 先释放输入框焦点再隐藏 #form_sheld，避免 iOS WebKit 在隐藏已聚焦输入框时卡住键盘视口高度。
    const hadFocus = !value && !!document.getElementById('form_sheld')?.contains(document.activeElement);
    if (hadFocus) document.activeElement.blur();
    this.attribute(document.body, 'data-fq-composing', value ? '' : null);
    this.penButton?.setAttribute('aria-expanded', String(value));
    this.messageTools.hidden = true; this.moreMessageButton.setAttribute('aria-expanded', 'false');
    if (value) {
      this.closeDirectory();
      this.showReaderTools(false);
      const messages = this.getMessages();
      const current = String(currentChapter ?? messages.at(-1)?.getAttribute('mesid') ?? '');
      if (this.composerMessages !== messages) {
        this.messageSelect.replaceChildren(...messages.map(message => element('option', { value: message.getAttribute('mesid'), text: `第${message.getAttribute('mesid')}章` })));
        this.composerMessages = messages;
      }
      this.messageSelect.value = current;
      if (!this.messageSelect.value && messages.length) this.messageSelect.selectedIndex = messages.length - 1;
      this.refreshMessageActions();
      this.toggleReadingOptions(false);
      if (focus) document.getElementById('send_textarea')?.focus({ preventScroll: true });
      this.syncViewport?.();
    } else {
      if (hadFocus && !this.isGenerating && focus) this.penButton?.focus({ preventScroll: true });
      if (focus) this.syncViewport?.();
    }
    this.queueLayout(false);
  }
  refreshMessageActions() {
    const id = this.messageSelect.value;
    this.getMessages();
    const message = /^\d+$/.test(id) ? this.messageIndex.get(Number(id)) : null;
    const permitted = this.state.actions !== 'hide' && !this.isGenerating;
    const available = node => this.nativeActionAvailable(node, message);
    this.nativeEditTarget = permitted ? message?.querySelector('.mes_edit') : null;
    this.editMessageButton.hidden = this.state.actions === 'hide';
    this.editMessageButton.disabled = !available(this.nativeEditTarget);
    this.editMessageButton.title = `编辑第 ${id || '—'} 章`;
    this.messageSelect.hidden = this.state.actions === 'hide'; this.messageSelect.disabled = !message;
    this.nativeActionTargets = permitted && message ? [...message.querySelectorAll('.mes_buttons .mes_button')].filter(node => !node.matches('.mes_edit,.extraMesButtonsHint') && available(node) && (node.title || node.getAttribute('aria-label') || node.textContent.trim())) : [];
    const iconButton = (action, label, classes, index) => element('button', { type: 'button', 'data-reader-action': action, ...(index == null ? {} : { 'data-native-index': index }), title: label, 'aria-label': label }, [element('span', { class: classes || 'fa-solid fa-ellipsis', 'aria-hidden': 'true' })]);
    const buttons = this.nativeActionTargets.map((node, index) => {
      const label = node.matches('.mes_prompt') ? '提示词拆分' : node.title || node.getAttribute('aria-label') || node.textContent.trim();
      const source = node.matches('[class*="fa-"]') ? node : node.querySelector('[class*="fa-"]');
      const classes = source ? [...source.classList].filter(name => /^fa(?:-|$)/.test(name)).join(' ') : '';
      return iconButton('native-message-action', label, classes, index);
    });
    this.messageTools.replaceChildren(...buttons, iconButton('directory', '章节目录', 'fa-solid fa-list'), iconButton('settings', '阅读设置', 'fa-solid fa-sliders'));

  }
  // 楼层菜单读取该层原生按钮，扩展加入的按钮也一并列出；逐项显隐仍由原生控制。
  nativeActionAvailable(node, message) {
    if (!node || node.hasAttribute('disabled') || node.getAttribute('aria-disabled') === 'true') return false;
    for (let parent = node; parent && parent !== message; parent = parent.parentElement) {
      if (parent.matches('.mes_buttons,.extraMesButtons,.ch_name')) continue;
      if (parent.hidden || getComputedStyle(parent).display === 'none') return false;
    }
    return true;
  }
  openFloorMenu(message) {
    if (!message?.isConnected || this.isGenerating || this.state.actions === 'hide') return;
    this.setImmersiveUiHidden(false);
    this.compose(false); this.showReaderTools(false); this.closeDirectory();
    const edit = message.querySelector('.mes_edit');
    const label = node => node.matches('.mes_prompt') ? '提示词拆分' : (node.title || node.getAttribute('aria-label') || node.textContent).trim();
    const natives = [...message.querySelectorAll('.mes_buttons .mes_button')].filter(node => !node.matches('.mes_edit,.extraMesButtonsHint') && this.nativeActionAvailable(node, message) && label(node));
    const targets = [...(this.nativeActionAvailable(edit, message) ? [edit] : []), ...natives];
    this.floorTargets = targets; this.floorMessage = message;
    const icon = node => {
      const source = node.matches('[class*="fa-"]') ? node : node.querySelector('[class*="fa-"]');
      return source ? [...source.classList].filter(name => /^fa(?:-|$)/.test(name)).join(' ') : 'fa-solid fa-ellipsis';
    };
    const id = message.getAttribute('mesid'), name = message.getAttribute('ch_name') || '';
    this.floorMenu.replaceChildren(
      element('div', { class: 'fq-sheet-handle', 'aria-hidden': 'true' }),
      element('div', { class: 'fq-floor-heading' }, [element('strong', { text: `第${id}章` }), element('span', { text: name })]),
      targets.length
        ? element('div', { class: 'fq-floor-actions' }, targets.map((node, index) => element('button', { type: 'button', 'data-floor-index': String(index) }, [element('span', { class: node === edit ? 'fa-solid fa-pencil' : icon(node), 'aria-hidden': 'true' }), element('small', { text: node === edit ? '编辑正文' : label(node) })])))
        : element('p', { class: 'fq-note', text: '这一层暂时没有可用的操作。' }),
    );
    this.floorActive?.classList.remove('fq-floor-active');
    this.floorActive = message; message.classList.add('fq-floor-active');
    this.floorBackdrop.hidden = this.floorMenu.hidden = false;
    this.floorMenu.focus({ preventScroll: true });
  }
  closeFloorMenu() {
    if (!this.floorMenu || this.floorMenu.hidden) return;
    this.floorBackdrop.hidden = this.floorMenu.hidden = true;
    this.floorActive?.classList.remove('fq-floor-active'); this.floorActive = null;
    this.floorTargets = null; this.floorMessage = null;
  }
  syncUserLabel() {
    const name = String(this.host.context().name1 || '').replace(/\s+/g, ' ').trim().slice(0, 24) || '你';
    this.style(this.chat, '--fq-user-label', JSON.stringify(name));
  }
  invokeMessageAction(target) {
    if (!target?.isConnected || this.state.actions === 'hide' || this.isGenerating) return;
    const message = target.closest('#chat > .mes');
    if (message?.getAttribute('mesid') !== this.messageSelect.value) return;
    if (!target.matches('.mes_edit') || this.state.appearancePolicy !== 'library') {
      this.compose(false);
      message.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    if (target.matches('.mes_copy')) target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
    else target.click();
  }
  async openReadingPanel(directory) {
    this.setImmersiveUiHidden(false);
    if (directory) { await this.openDirectory(); return; }
    this.compose(false); this.showReaderTools(false);
    if (this.state.mode !== 'immersive') this.reveal(true);
    const common = this.panel.querySelector('[data-tab="common"]');
    common.click();
    if (!this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle);
    common.focus({ preventScroll: true });
  }
  async openDirectory(currentId) {
    this.setImmersiveUiHidden(false);
    this.directoryAnchor = currentId ?? this.anchor(.5)?.id ?? this.visibleChapterId ?? this.record().id;
    // 从进度条打开目录时保留输入栏高度，避免末屏因可用空间变化被浏览器向上推。
    if (currentId == null) this.compose(false);
    this.showReaderTools(false);
    if (this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle);
    if (!this.active) return;
    const context = this.host.context();
    this.directorySheet.querySelector('#fq-directory-story').textContent = context.groups?.find(group => String(group.id) === String(context.groupId))?.name || context.characters?.[context.characterId]?.name || '当前故事';
    this.directorySheet.querySelector('#fq-directory-status').textContent = '';
    this.directorySheet.hidden = false; this.directoryBackdrop.hidden = false;
    if (currentId != null) {
      const index = this.tocDescending ? context.chat.length - 1 - currentId : currentId;
      this.tocOffset = Math.max(0, Math.floor(index / 60) * 60);
    }
    this.renderToc();
    const currentIndex = this.tocIds.indexOf(this.directoryAnchor);
    const offset = Math.floor(currentIndex / 60) * 60;
    if (currentIndex >= 0 && this.tocOffset !== offset) { this.tocOffset = offset; this.renderToc(); }
    const toc = this.directorySheet.querySelector('#fq-toc'), current = toc.querySelector('[aria-current="true"]');
    if (current) toc.scrollTop = current.offsetTop - toc.offsetTop - toc.clientHeight / 2 + current.clientHeight / 2;
    this.directoryAnimation?.cancel();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.directoryAnimation = this.directorySheet.animate([{ transform: 'translate(-50%, 24px)', opacity: 0 }, { transform: 'translate(-50%, 0)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
    this.directorySheet.querySelector('[data-action="close-directory"]').focus({ preventScroll: true });
  }
  closeDirectory() {
    if (!this.directorySheet || this.directorySheet.hidden) return;
    const focusInside = this.directorySheet.contains(document.activeElement);
    this.directoryAnimation?.cancel(); this.directorySheet.hidden = true; this.directoryBackdrop.hidden = true;
    if (focusInside) (this.state.mode === 'immersive' ? this.penButton : this.toggle.querySelector('button')).focus({ preventScroll: true });
  }
  generating(value) {
    if (value) { this.entryScrollGeneration = null; this.setImmersiveUiHidden(false); }
    this.enhancements?.schedule();
    if (!this.active) return;
    if (value && this.autoScroll.active && !this.autoScroll.paused) this.setAutoScrollPaused(true);
    const scrollToken = this.scrollGeneration;
    if (value) {
      this.pageGenerationRestore = this.state.mode === 'immersive' && this.state.method === 'pages' &&
        (document.body.hasAttribute('data-fq-composing') || (this.anchor(.5)?.id ?? -1) >= (this.host.context().chat?.length ?? 0) - 2);
      this.setGenerationFollow(this.canFollowGeneration() && this.nearChatBottom() && !this.editingMessage && window.getSelection()?.isCollapsed !== false);
    }
    this.isGenerating = value;
    // 生成时只收起实际打开的沉浸面板，避免误触发原生输入框的 blur。
    if (value && this.state.mode === 'immersive') {
      if (document.body.hasAttribute('data-fq-composing')) this.compose(false);
      if (!this.readingSheet.hidden) this.showReaderTools(false);
    }
    this.attribute(document.body, 'data-fq-generating', value ? '' : null);
    this.pager.pauseGeneration(value);
    this.syncMessageObserver(); this.syncScrollOwner();
    if (!value) {
      this.annotations?.flushDeferred();
      this.queueToc();
    }
    this.queueLayout(!value);
    if (!value && (this.followGeneration || this.pageGenerationRestore)) {
      const follow = this.followGeneration, page = this.pageGenerationRestore;
      this.generationFrame = requestAnimationFrame(() => {
        this.generationFrame = 0;
        if (this.active && this.canRestoreScroll(scrollToken)) {
          if (follow && this.canFollowGeneration()) this.setChatScrollTop(this.chat.scrollHeight);
          if (page && this.state.mode === 'immersive' && this.state.method === 'pages') {
            const last = this.getMessages().at(-1);
            if (last) this.restoreAnchor({ id: Number(last.getAttribute('mesid')), ratio: 0 }, scrollToken);
          }
        }
        this.followGeneration = this.pageGenerationRestore = false; this.syncScrollOwner();
        if (page) { this.pager.reset(); this.queueLayout(true); }
      });
    } else if (!value) { this.followGeneration = this.pageGenerationRestore = false; this.syncScrollOwner(); }
  }
  resolveReadingPosition(turning = this.pager?.active(), needTop = true, needMiddle = true) {
    if (turning) {
      const topEntry = this.pager.current(0);
      const anchor = topEntry ? {
        id: Number(topEntry.node.getAttribute('mesid')),
        ratio: Math.max(0, Math.min(1, (this.chat.scrollTop - topEntry.top) / Math.max(1, topEntry.bottom - topEntry.top))),
      } : null;
      return { anchor };
    }
    const rect = this.chat.getBoundingClientRect();
    const midAnchor = needMiddle && this.state.mode === 'immersive' ? this.anchor(.5, rect) : null;
    // 中线所在楼层已越过视口顶部时，两处读到的是同一楼层。
    const anchor = !needTop && midAnchor ? null : midAnchor?.ratio > 0 ? midAnchor : this.anchor(0, rect);
    return { anchor, midAnchor };
  }
  chapterExcerpt(chat, id) {
    return this.searchIndex.derive(chat, id, 'tocExcerpt', mes => {
      const raw = mes.slice(0, 800);
      const cleaned = raw.replace(/<style\b[^>]*>[\s\S]*?(?:<\/style>|$)/gi, ' ').replace(/<script\b[^>]*>[\s\S]*?(?:<\/script>|$)/gi, ' ');
      return /^\s*<(?:style|script)\b/i.test(raw) ? '' : cleaned.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    }) ?? '';
  }
  progressEnd(total) {
    if (!total || !this.chat.clientHeight || (this.messageIndex && !this.messageIndex.has(total - 1))) return;
    if (this.pager?.active()) return this.pager.contentEnd > 0 && this.pager.end >= this.pager.contentEnd - 2 ? total : undefined;
    const max = this.chat.scrollHeight - this.chat.clientHeight;
    if (this.chat.scrollTop >= max - 2 && (max > 1 || this.messageIndex?.has(total - 1))) return total;
  }
  updateReadingProgress(shared, scrolling = false) {
    if (!this.readingProgress) return;
    const s = this.state;
    if (!s.readingProgress) {
      if (!this.readingProgress.hidden) {
        this.readingProgress.hidden = true;
        this.progressChat = this.progressId = null;
        this.progressChapter.textContent = this.progressMeta.textContent = '';
        this.readingProgress.setAttribute('aria-label', '打开章节目录');
      }
      return;
    }
    if (!scrolling || !this.progressChat) this.progressChat = this.host.context().chat;
    const total = this.progressChat?.length, anchor = shared?.anchor;
    const info = total && anchor ? readingProgressInfo(anchor.id, anchor.ratio, total, this.progressEnd(total)) : null;
    const fraction = info?.fraction ?? Math.max(0, Math.min(1, this.chat.scrollTop / Math.max(1, this.chat.scrollHeight - this.chat.clientHeight)));
    const id = this.progressId = info ? info.floor - 1 : null;
    const title = info && s.progressChapter ? this.record().titles[id]?.title || this.autoChapterTitle(this.progressChat, id) || this.chapterExcerpt(this.progressChat, id) || `第 ${id} 章` : '';
    const meta = info ? [s.progressFloor && `第 ${info.floor} / ${total} 层`, s.progressPercent && `${info.percent}%`, s.progressRemaining && `余 ${info.remaining} 章`].filter(Boolean).join(' · ') : '';
    setValue(this.readingProgress, 'hidden', false);
    setValue(this.readingProgressBar.style, 'transform', `scaleX(${fraction.toFixed(4)})`);
    this.readingProgress.toggleAttribute('data-details', !!(s.progressChapter || s.progressFloor || s.progressPercent || s.progressRemaining));
    setValue(this.progressChapter, 'textContent', title);
    setValue(this.progressMeta, 'textContent', meta);
    const label = [title, meta, '打开章节目录'].filter(Boolean).join('，');
    if (this.readingProgress.getAttribute('aria-label') !== label) this.readingProgress.setAttribute('aria-label', label);
  }
  autoChapterTitle(chat, id) {
    return this.searchIndex.derive(chat, id, 'autoTitle', mes => detectAutoChapterTitle(mes)) ?? '';
  }
  resolvedChapterTitle(id, chat = this.host.context().chat) {
    return this.record().titles?.[String(id)]?.title?.trim() || (chat?.[id] ? this.autoChapterTitle(chat, id) : '') || '';
  }
  formatRunningChapter(id) {
    const manual = this.record().titles?.[String(id)]?.title?.trim();
    if (manual) return manual;
    const auto = this.autoChapterTitle(this.host.context().chat, id);
    if (!auto) return `第 ${id} 章`;
    return /^(?:第\s*[零一二三四五六七八九十百千万0-9]+|序|楔子|尾声|番外)/.test(auto) ? auto : `第 ${id} 章 · ${auto}`;
  }
  showsChapterTitle() { return this.state.mode === 'immersive' || this.state.readingProgress && this.state.progressChapter; }
  // 章名取目录里的自定义名称，其次识别正文首行章题；楼层未变时不写 DOM。
  updateRunningHead(id) {
    const title = id == null ? '' : this.formatRunningChapter(id);
    setValue(this.runningChapter, 'textContent', title);
  }
  updateControls(shared, scrolling = false) {
    if (!this.controls) return;
    if (this.state.readingProgress && !shared && !this.isGenerating && !this.pager.editing) shared = this.resolveReadingPosition();
    this.updateReadingProgress(shared, scrolling);
    if (this.isGenerating || this.editingMessage || this.pager.editing) this.setImmersiveUiHidden(false);
    const immersive = this.state.mode === 'immersive', pages = immersive && this.state.method === 'pages';
    if (!immersive) {
      setValue(this.controls, 'hidden', true); setValue(this.readerTop, 'hidden', true); setValue(this.runningHead, 'hidden', true);
      if (!this.readingOptions.hidden) this.toggleReadingOptions(false); return;
    }
    this.controlNodes ??= new Map([...this.controls.querySelectorAll('[data-reader-action]')].map(node => [node.dataset.readerAction, node]));
    const turning = pages && this.pager.active();
    const resolved = shared ?? (this.isGenerating || this.pager.editing ? null : this.resolveReadingPosition(turning));
    // 上下滑动只更新进度，不重复读取角色、重算整套按钮。
    const progressOnly = scrolling && !pages && !this.isGenerating && !this.pager.editing;
    const posId = (resolved?.midAnchor ?? resolved?.anchor)?.id;
    if (progressOnly && posId === this.visibleChapterId) return;
    let label;
    if (this.isGenerating) label = '生成中';
    else if (this.pager.editing) label = '编辑中';
    else if (turning) label = this.pager.label();
    else {
      const nodes = this.getMessages(), total = Math.max(1, nodes.length);
      const node = posId != null ? this.messageIndex?.get(posId) : null;
      const idx = node ? nodes.indexOf(node) : -1;
      label = `${idx >= 0 ? idx + 1 : 1} / ${total}`;
    }
    const current = this.isGenerating || this.pager.editing
      ? (shared?.anchor ?? shared?.midAnchor ?? this.anchor(.5))?.id
      : posId;
    const jjwxc = this.state.readerStyle === 'jjwxc';
    if (!progressOnly) {
      const prevDisabled = !turning || this.chat.scrollTop <= 2, nextDisabled = !turning || this.pager.end >= (this.pager.contentEnd ?? this.chat.scrollHeight) - 2;
      setValue(this.controlNodes.get('prev'), 'disabled', prevDisabled); setValue(this.controlNodes.get('next'), 'disabled', nextDisabled);
    }
    setValue(this.footerPage, 'textContent', jjwxc && current != null ? `第 ${current} 章` : label); setValue(this.pageLabel, 'textContent', label);
    setValue(this.pageLabel, 'title', turning ? '当前已加载内容的估算页码' : label);
    if (current != null) this.visibleChapterId = current;
    this.updateRunningHead(this.visibleChapterId);
    if (scrolling) return;
    setValue(this.controls, 'hidden', false); setValue(this.readerTop, 'hidden', false); setValue(this.runningHead, 'hidden', false);
    const library = this.state.appearancePolicy === 'library';
    const context = this.host.context();
    const name = context.groups?.find(group => String(group.id) === String(context.groupId))?.name || context.characters?.[context.characterId]?.name || '';
    setValue(this.runningBook, 'textContent', name);
    const visible = { prev: turning, next: turning, resume: pages && this.pager.fallback && !this.isGenerating,
      scroll: pages, pages: !pages, reveal: !library, exit: !library };
    if (library) {
      setValue(this.readerTitle, 'textContent', name);
      setValue(this.readerTitle, 'disabled', !name);
      const hint = `轻点打开${shelfHasGroup(context.groupId) ? '群聊' : '角色'}设定，长按切换存档`;
      setValue(this.readerTitle, 'title', hint);
      setValue(this.readerTitle, 'ariaLabel', `${name}，${hint}`);
    }
    const enabled = new Set(this.state.toolbar);
    let shown = 0;
    for (const [id] of TOOLBAR_ITEMS) { const show = (visible[id] ?? true) && enabled.has(id); setValue(this.controlNodes.get(id), 'hidden', !show); if (show) shown++; }
    // 菜单为空时保留「阅读设置」，避免沉浸模式失去入口。
    if (!shown) setValue(this.controlNodes.get('settings'), 'hidden', false);
    for (const action of ['prev', 'next']) setValue(this.controlNodes.get(action), 'hidden', !visible[action]);
    const reveal = this.controlNodes.get('reveal'), revealLabel = document.body.hasAttribute('data-fq-revealed') ? '继续沉浸' : '唤出顶栏';
    setValue(reveal, 'textContent', revealLabel); setValue(reveal, 'ariaLabel', revealLabel); setValue(reveal, 'title', revealLabel);
    setValue(this.pagerBar, 'hidden', !!this.isGenerating); setValue(this.footerPage, 'hidden', !jjwxc);
    const penLabel = this.isGenerating ? '停止生成' : '打开输入面板';
    setValue(this.penButton, 'ariaLabel', penLabel); setValue(this.penButton, 'title', penLabel);
    if (this.penButton.classList.contains('fq-is-generating') !== !!this.isGenerating) this.penButton.classList.toggle('fq-is-generating', !!this.isGenerating);
  }
  toggleReadingOptions(open = this.readingOptions.hidden) {
    if (this.readingOptions.hidden === !open) return;
    const focusInside = this.readingOptions.contains(document.activeElement);
    this.readingOptions.hidden = !open; this.moreButton.setAttribute('aria-expanded', String(open));
    if (!open && focusInside) this.moreButton.focus();
  }
  anchor(fraction = 0, rect = this.chat.getBoundingClientRect()) {
    if (rect.height <= 0) return null;
    this.getMessages();
    const readingLine = rect.top + rect.height * fraction;
    // 长楼层内滑动时先验证上次命中的节点；跨楼层或落在间距内再二分查找。
    const hint = fraction ? this.visibleChapterId : this.pendingPosition?.id;
    let node = this.messageIndex.get(hint), r = node?.getBoundingClientRect();
    if (!r || r.top > readingLine || r.bottom <= readingLine + 1) {
      let low = 0, high = this.messageNodes.length;
      node = null;
      while (low < high) {
        const mid = (low + high) >> 1, candidate = this.messageNodes[mid], bounds = candidate.getBoundingClientRect();
        if (bounds.bottom <= readingLine + 1) low = mid + 1;
        else { high = mid; node = candidate; r = bounds; }
      }
    }
    if (!node || r.top >= rect.bottom) return null;
    return { id: Number(node.getAttribute('mesid')), ratio: Math.max(0, Math.min(1, (rect.top - r.top) / Math.max(1, r.height))) };
  }
  // 只在改排版时记录首行文字，不让设置面板遮挡命中，也不把 DOM 写入阅读记录。
  layoutAnchor() {
    const chat = this.chat;
    if (chat.scrollTop <= 0) return { edge: 'start' };
    if (!this.pager.active() && chat.scrollHeight - chat.clientHeight - chat.scrollTop <= 1) return { edge: 'end' };
    const anchor = this.anchor();
    if (!anchor) return null;
    const message = this.messageIndex.get(anchor.id), view = chat.getBoundingClientRect();
    const offset = message.getBoundingClientRect().top - view.top;
    if (offset >= 0) return { ...anchor, message, offset };
    // 连续拖动滑块时沿用同一个字。每帧重新取行首，换行误差会逐次累积。
    const previous = this.layoutTextAnchor;
    if (previous && !previous.range.collapsed && message.contains(previous.range.startContainer)) {
      const line = previous.range.getBoundingClientRect();
      if (line.height && Math.abs(line.top - view.top - previous.offset) <= 1) return previous;
    }
    const text = message.querySelector('.mes_text');
    if (!text) return anchor;
    const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node; (node = walker.nextNode());) {
      if (!node.length) continue;
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (!box.height || box.bottom <= view.top + 1) continue;
      if (box.top >= view.bottom) break;
      // 长段落换行后，按楼层高度比例定位会偏离原句。
      let low = 0, high = node.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        range.setStart(node, mid); range.setEnd(node, mid + 1);
        if (range.getBoundingClientRect().top < view.top - 1) low = mid + 1;
        else high = mid;
      }
      range.setStart(node, low); range.setEnd(node, low + 1);
      const line = range.getBoundingClientRect();
      if (line.height && line.top >= view.top - 1 && line.top < view.bottom) return { ...anchor, range, offset: line.top - view.top };
    }
    return anchor;
  }
  restoreLayoutAnchor(anchor, token = this.scrollGeneration) {
    const chat = this.chat;
    if (!this.canRestoreScroll(token)) { this.pager.reset(); this.queueLayout(true); return false; }
    this.layoutTextAnchor = anchor.range ? anchor : null;
    if (anchor.edge) this.setChatScrollTop(anchor.edge === 'start' ? 0 : chat.scrollHeight);
    else {
      const rect = (anchor.range || anchor.message)?.getBoundingClientRect();
      if (rect?.height) this.setChatScrollTop(chat.scrollTop + rect.top - chat.getBoundingClientRect().top - anchor.offset);
      else this.restoreAnchor(anchor, token);
    }
    // 尺寸也改变时，分页器不能再用重排前的楼层坐标二次定位。
    this.pager.messages = null;
    this.pager.reset();
    this.queueLayout(true); return true;
  }
  restoreAnchor(anchor, token = null) {
    if (token !== null && !this.canRestoreScroll(token)) return false;
    this.getMessages(); const message = this.messageIndex.get(anchor.id);
    if (!message) return false;
    const rect = message.getBoundingClientRect(), chatRect = this.chat.getBoundingClientRect();
    this.setChatScrollTop(this.chat.scrollTop + rect.top - chatRect.top + anchor.ratio * rect.height); return true;
  }
  capturePosition(anchor, { leaving = false, entry = false } = {}) {
    if (!this.active || !this.state.remember || this.chatDataPendingKey === this.chatKey) return;
    const context = leaving ? null : this.host.context();
    if (!this.chatKey || (!leaving && this.chatKey !== this.getChatKey(context))) return;
    anchor ??= this.anchor(); if (!anchor) return;
    this.position = anchor;
    if (!leaving) { this.pendingPosition = anchor; this.pendingPositionKey = this.chatKey; }
    const record = this.record(), same = record.id === anchor.id && record.ratio === anchor.ratio;
    // CHAT_CHANGED 结算上一本时，当前 DOM 已属于新聊天。
    const endAt = leaving ? (same ? record.endAt : undefined) : this.progressEnd(context.chat?.length);
    if (same && record.updatedAt && endAt === record.endAt) return false;
    this.writeRecord({ ...record, ...anchor, endAt });
    // 本地记录照常写入。自动到底不单独触发酒馆整套设置的序列化与上传。
    if (entry) this.entryPositionDirty = true;
    else this.saveDirty = true;
    return true;
  }
  restorePosition() {
    // 书架模式沿用酒馆滚动。普通书架等待读取完成后由 openBook 单独定位。
    if (this.enhancements?.editorial.openingBook || (this.state.appearancePolicy === 'library' && this.state.mode === 'immersive')) return;
    if (!this.state.remember || !this.chatKey || !Object.hasOwn(this.state.records, this.chatKey)) return;
    const record = this.record(), scrollToken = this.scrollGeneration;
    cancelAnimationFrame(this.restoreFrame);
    this.restoreFrame = requestAnimationFrame(() => {
      if (!this.active || !this.canRestoreScroll(scrollToken)) return;
      if (!this.restoreAnchor(record, scrollToken)) this.notice(`上次读到第${record.id}章，尚未加载；可在阅读目录分批跳转。`);
      this.pager.reset(); this.queueLayout(true);
    });
  }
  persist() { this.syncBookPreset(); this.saveDirty = true; clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.flush(), 350); }
  // 方案预览只改界面；本书独立方案生效时，全局保存始终使用进入本书前的外观基线。
  savedState() {
    if (this.bookGlobalSettings) return { ...this.state, ...this.bookGlobalSettings };
    return this.presetPreview ? { ...this.state, ...this.presetPreview.snapshot } : this.state;
  }
  flushEntryFallback() {
    if (this.active && this.entryPositionDirty) this.flush();
  }
  flush() {
    clearTimeout(this.saveTimer);
    if (this.saveDirty || this.entryPositionDirty) {
      this.host.save(this.savedState());
      this.saveDirty = this.entryPositionDirty = false;
    }
  }
  syncToolbar() {
    const signature = this.state.toolbar.join();
    if (!this.readingOptions || signature === this.toolbarSignature) return;
    this.toolbarSignature = signature;
    const nodes = new Map([...this.readingOptions.children].map(node => [node.dataset.readerAction, node]));
    const order = [...this.state.toolbar, ...TOOLBAR_ITEMS.map(([id]) => id).filter(id => !this.state.toolbar.includes(id))];
    this.readingOptions.replaceChildren(...order.map(id => nodes.get(id)).filter(Boolean));
  }
  updatePreview() { if (this.panel && this.chat) syncPreview(this.panel, this.state, this.panel.fqResolvedColors, this.chat.style.getPropertyValue('--fq-reading-font')); }
  toggleNight() {
    const theme = this.state.theme === 'night' ? this.dayTheme ?? 'apricot' : 'night';
    if (theme === 'night') this.dayTheme = this.state.theme;
    this.setting('customColors', false); this.setting('theme', theme);
  }
  offerUndo(text, undo) { this.offerAction(text, undo, { label: '撤销', done: '已撤销。' }); }
  // 底部提示条：撤销、备份提醒等共用，后来的提示会替换前一条。
  offerAction(text, run, { label = '', done = '', duration = 8000 } = {}) {
    if (!this.undoToast) return;
    clearTimeout(this.undoTimer);
    this.undoAction = { run, done };
    this.undoToast.querySelector('.fq-undo-text').textContent = text;
    const button = this.undoToast.querySelector('[data-undo="run"]');
    button.textContent = label; button.hidden = !label;
    this.undoToast.hidden = false;
    this.undoTimer = setTimeout(() => this.dismissUndo(), duration);
    this.notice(text);
  }
  dismissUndo() { clearTimeout(this.undoTimer); this.undoAction = null; if (this.undoToast) this.undoToast.hidden = true; }
  tocVisible() { return !!this.directorySheet && !this.directorySheet.hidden; }
  queueToc() {
    if (!this.tocVisible() || this.tocFrame) return;
    this.tocFrame = requestAnimationFrame(() => { this.tocFrame = 0; if (this.active && this.tocVisible()) this.renderToc(); });
  }
  startReadingTracker() {
    this.readingTracker?.stop();
    this.readingTracker = new ReadingTimeTracker(seconds => {
      if (!this.active || !this.chatKey || seconds <= 0) return;
      const record = this.record(), day = readingDayKey();
      this.writeRecord({ ...record, readingSeconds: Math.min(31536000, (record.readingSeconds || 0) + seconds), readingDays: { ...record.readingDays, [day]: (record.readingDays?.[day] || 0) + seconds } });
    });
    this.readingTracker.start();
    if (!this.readingActivityBound) {
      const activity = () => this.readingTracker?.markActive();
      for (const type of ['scroll', 'wheel', 'pointerdown', 'touchstart']) this.chat.addEventListener(type, activity, { signal: this.abort.signal, passive: true });
      document.addEventListener('keydown', activity, { signal: this.abort.signal, capture: true });
      this.readingActivityBound = true;
    }
  }
  renderToc() {
    const perfAt = perfStart();
    try { this.renderTocNow(); } finally { perfEnd('toc.render', perfAt); }
  }
  renderTocNow() {
    const moodHost = this.directorySheet.querySelector('#fq-directory-mood');
    moodHost.hidden = !this.state.enableMoodRibbon;
    const moodAt = perfStart();
    if (this.state.enableMoodRibbon) mountMoodRibbon(moodHost, { chat: this.host.context().chat ?? [], titles: this.record().titles, currentId: this.directoryAnchor, onJump: id => this.jump(id), cache: this.moodCache });
    else { moodHost.replaceChildren(); moodHost.fqMoodSignature = ''; }
    perfEnd('toc.mood', moodAt);
    const query = this.directorySheet.querySelector('#fq-search').value.trim().toLowerCase();
    const list = this.directorySheet.querySelector('#fq-toc');
    const paging = this.directorySheet.querySelector('.fq-directory-paging');
    this.directorySheet.querySelector('[data-action="all-chapters"]').setAttribute('aria-pressed', String(this.tocTab === 'all'));
    this.directorySheet.querySelector('[data-action="bookmarks"]').setAttribute('aria-pressed', String(this.tocTab === 'bookmarks'));
    this.directorySheet.querySelector('[data-action="annotations"]')?.setAttribute('aria-pressed', String(this.tocTab === 'annotations'));
    for (const tab of ['volumes', 'timeline', 'radar']) this.directorySheet.querySelector('[data-action="' + tab + '"]')?.setAttribute('aria-pressed', String(this.tocTab === tab));
    if (this.tocTab === 'radar') {
      const chat = this.host.context().chat ?? [];
      const searchAt = perfStart();
      const hits = searchKeywordRadar(chat, query, 80, 34, this.searchIndex);
      perfEnd('search.radar', searchAt, chat.length);
      if (this.tocDescending) hits.reverse();
      const everywhere = query ? [crossSearchEntry(query, () => this.enhancements.editorial.openCrossSearch(query))] : [];
      const rows = hits.map(hit => {
        const row = element('button', { type: 'button', class: 'fq-radar-result' });
        const heading = element('span', { class: 'fq-radar-heading', text: '#' + (hit.id + 1) + (hit.speaker ? ' · ' + hit.speaker : '') });
        const excerpt = element('span', { class: 'fq-radar-excerpt' }, [document.createTextNode(hit.before), element('mark', { text: hit.match }), document.createTextNode(hit.after)]);
        row.append(heading, excerpt);
        row.addEventListener('click', () => {
          this.radarCleanup?.();
          this.jump(hit.id).then(() => { this.radarCleanup = highlightTempKeyword(this.chat, hit.id, hit.match); }).catch(error => this.notice(error.message));
        });
        return row;
      });
      list.replaceChildren(...(rows.length ? rows : [element('p', { class: 'fq-excerpt-empty', text: query ? '没有找到匹配内容。' : '输入人物、地点或关键词，检索本书正文与伏笔。' })]), ...everywhere);
      this.tocIds = hits.map(hit => hit.id); this.tocCount = hits.length; this.tocOffset = 0;
      this.directorySheet.querySelector('#fq-directory-total').textContent = hits.length ? '找到 ' + hits.length + ' 处（最多显示 80 处）' : '关键词检索';
      this.directorySheet.querySelector('#fq-toc-count').textContent = hits.length ? '最多显示 80 处' : '等待检索';
      if (paging) paging.hidden = true;
      return;
    }
    if (this.tocTab === 'annotations') {
      const allMarks = this.annotations.marks();
      const filtered = allMarks.map((mark, index) => ({ mark, index })).filter(({ mark }) => {
        if (!query) return true;
        return `${mark.quote ?? ''} ${mark.note ?? ''} 第${mark.id}章`.toLowerCase().includes(query);
      });
      if (this.tocDescending) filtered.reverse();
      const cards = filtered.map(({ mark, index }) => {
        const styleInfo = MARK_STYLES[mark.style] ?? MARK_STYLES.line;
        const badge = element('span', { class: `fq-note-dot fq-note-dot-${mark.style || 'line'}`, title: styleInfo.label });
        return element('div', { class: 'fq-excerpt-card' }, [
          element('div', { class: 'fq-excerpt-quote' }, [badge, element('span', { text: `「${mark.quote || '（选段划线）'}」` })]),
          ...(mark.note ? [element('p', { class: 'fq-excerpt-note', text: `批注：${mark.note}` })] : []),
          element('div', { class: 'fq-excerpt-meta' }, [
            element('span', { text: `第 ${mark.id} 章 · ${styleInfo.label}` }),
            element('div', { class: 'fq-excerpt-actions' }, [
              element('button', { type: 'button', 'data-jump': mark.id, text: '跳转' }),
              element('button', { type: 'button', 'data-share-mark': index, text: '分享' }),
              element('button', { type: 'button', 'data-del-mark': index, text: '删除' }),
            ]),
          ]),
        ]);
      });
      list.replaceChildren(...(cards.length ? cards : [element('p', { class: 'fq-excerpt-empty', text: '暂无划线或批注。在正文中选中文字即可添加荧光笔划线或写批注。' })]));
      this.directorySheet.querySelector('#fq-directory-total').textContent = `共 ${filtered.length} 条摘录`;
      this.directorySheet.querySelector('#fq-toc-count').textContent = filtered.length ? `共 ${filtered.length} 条摘录` : '暂无摘录';
      if (paging) paging.hidden = true;
      this.tocIds = []; this.tocCount = 0;
      return;
    }
    if (paging) paging.hidden = false;
    const chat = this.host.context().chat ?? [], record = this.record();
    const bookmarks = new Set(record.bookmarks), titles = record.titles ?? {};
    const numeric = query.match(/^(?:第)?(\d+)(?:章)?$/)?.[1];
    // 收藏与章节名按记录对象缓存序列化结果；记录未变化时不再重复序列化。
    const key = [this.chatKey, chat.length, query ? this.tocRevision ?? 0 : 0, query, this.tocTab, this.tocDescending].join('\u0001'), meta = this.tocMetaKey(record);
    let ids = this.tocCache?.key === key && this.tocCache.meta === meta ? this.tocCache.ids : null;
    if (!ids) {
      const filterAt = perfStart();
      ids = [];
      const index = this.searchIndex;
      index.trim(chat.length);
      for (let id = 0; id < chat.length; id++) {
        if (this.tocTab === 'bookmarks' && !bookmarks.has(id)) continue;
        const message = chat[id]; if (!message) continue;
        const custom = titles[String(id)];
        if (this.tocTab === 'timeline' && !bookmarks.has(id) && !custom?.title && !custom?.tag) continue;
        if (query) {
          if (numeric != null) { if (id !== Number(numeric)) continue; }
          else {
            const head = index.derive(chat, id, 'tocHead', (mes, name) => `${name} ${mes.slice(0, 160)}`.toLowerCase());
            if (!(custom ? `${custom.title ?? ''} ${custom.tag ?? ''} `.toLowerCase() + head : '  ' + head).includes(query)) continue;
          }
        }
        ids.push(id);
      }
      if (this.tocDescending) ids.reverse();
      this.tocCache = { key, meta, ids };
      perfEnd('toc.filter', filterAt, chat.length);
    }
    this.tocIds = ids;
    this.tocOffset = Math.min(this.tocOffset, Math.max(0, Math.floor((ids.length - 1) / 60) * 60));
    const current = this.directoryAnchor ?? this.anchor()?.id;
    if (this.tocTab === 'volumes' || this.tocTab === 'timeline') {
      const pageIds = ids.slice(this.tocOffset, this.tocOffset + 60), selected = new Set(pageIds);
      const pageChat = chat.map((message, id) => selected.has(id) ? message : null);
      const content = this.tocTab === 'volumes'
        ? buildVolumeGroups(pageChat, titles, { currentId: current, onJump: id => this.jump(id), index: this.searchIndex })
        : buildTimelineNodes(pageChat, record, { onJump: id => this.jump(id), index: this.searchIndex });
      list.replaceChildren(content);
      this.tocCount = ids.length;
      this.directorySheet.querySelector('#fq-toc-count').textContent = ids.length ? (this.tocOffset + 1) + '–' + Math.min(this.tocOffset + 60, ids.length) + ' / ' + ids.length : '没有匹配内容';
      this.directorySheet.querySelector('#fq-directory-total').textContent = this.tocTab === 'volumes' ? '分卷目录 · ' + ids.length + ' 章' : '剧情节点 · ' + ids.length + ' 处';
      this.directorySheet.querySelector('[data-action="toc-order"]').textContent = this.tocDescending ? '正序' : '倒序';
      return;
    }
    const oldRows = new Map([...list.children].filter(node => node.classList.contains('fq-chapter')).map(node => [Number(node.firstChild?.dataset?.jump), node]));
    const nodes = ids.slice(this.tocOffset, this.tocOffset + 60).map(id => {
      const name = String(chat[id].name ?? '');
      const excerpt = this.chapterExcerpt(chat, id);
      const custom = titles[String(id)];
      const displayTitle = custom?.title || this.autoChapterTitle(chat, id);
      const rowKey = [name, excerpt, displayTitle, custom?.tag ?? '', id === current, bookmarks.has(id)].join('\u0001'), old = oldRows.get(id);
      if (old?.fqRowKey === rowKey) return old;
      const titleChildren = [];
      if (custom?.tag) titleChildren.push(element('span', { class: 'fq-chapter-tag', text: custom.tag }));
      titleChildren.push(document.createTextNode(displayTitle ? `第 ${id} 章 · ${displayTitle}` : `第 ${id} 章${excerpt ? ' · ' + excerpt : ''}`));
      const row = element('div', { class: 'fq-chapter', 'aria-current': String(id === current) }, [
        element('button', { type: 'button', 'data-jump': id }, [element('span', { class: 'fq-chapter-title' }, titleChildren), element('small', { text: `${name}${id === current ? ' · 正在阅读' : ''}` })]),
        element('button', { type: 'button', class: 'fq-chapter-rename', 'data-rename-chapter': id, 'aria-label': `重命名或标注第${id}章`, title: '自定义章节名 / 卷标', text: '✎' }),
        element('button', { type: 'button', 'data-bookmark': id, 'aria-label': `${bookmarks.has(id) ? '取消收藏' : '收藏'}第${id}章`, 'aria-pressed': String(bookmarks.has(id)), text: bookmarks.has(id) ? '★' : '☆' }),
      ]); row.fqRowKey = rowKey; return row;
    });
    if (nodes.length !== list.children.length || nodes.some((node, i) => node !== list.children[i])) list.replaceChildren(...nodes);
    this.directorySheet.querySelector('#fq-toc-count').textContent = ids.length ? `${this.tocOffset + 1}–${Math.min(this.tocOffset + 60, ids.length)} / ${ids.length}` : '没有匹配章节';
    this.directorySheet.querySelector('#fq-directory-total').textContent = `共 ${ids.length} 章`;
    this.directorySheet.querySelector('[data-action="toc-order"]').textContent = this.tocDescending ? '正序' : '倒序';
    this.tocCount = ids.length;
  }
  tocMetaKey(record) {
    this.tocMetaKeys ??= new WeakMap();
    let key = this.tocMetaKeys.get(record);
    if (key === undefined) { key = JSON.stringify([record.bookmarks ?? [], record.titles ?? {}]); this.tocMetaKeys.set(record, key); }
    return key;
  }
  renameChapter(id) {
    if (!Number.isSafeInteger(id) || id < 0) return;
    this.closeRenameDialog?.();
    document.getElementById('fq-chapter-rename-dialog')?.remove();
    const record = this.record(), current = record.titles?.[String(id)] ?? {};
    const titleInput = element('input', { type: 'text', maxlength: '40', value: current.title ?? '', placeholder: '自定义章节名（留空恢复默认）' });
    const tagInput = element('input', { type: 'text', maxlength: '12', value: current.tag ?? '', placeholder: '剧情卷标（如：高甜 / 转折 / 番外）' });
    const overlay = element('div', { id: 'fq-chapter-rename-dialog', class: 'fq-ebook-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': '编辑章节名与卷标' });
    let releaseModal = () => {};
    const close = () => { releaseModal(); this.abort.signal.removeEventListener('abort', close); dismissOverlay(overlay, this.abort.signal); if (this.closeRenameDialog === close) this.closeRenameDialog = null; };
    this.closeRenameDialog = close;
    const save = () => {
      const nextTitles = { ...(this.record().titles ?? {}) };
      const title = titleInput.value.trim().slice(0, 40), tag = tagInput.value.trim().slice(0, 12);
      if (title || tag) nextTitles[String(id)] = { ...(title ? { title } : {}), ...(tag ? { tag } : {}) };
      else delete nextTitles[String(id)];
      this.writeRecord({ ...this.record(), titles: nextTitles });
      this.persist(); this.tocCache = null; this.renderToc(); this.enhancements.schedule(); close();
      if (this.showsChapterTitle()) this.queueLayout(false);
      this.notice(title || tag ? `已更新第 ${id} 章标题。` : `已恢复第 ${id} 章默认标题。`);
    };
    const saveBtn = element('button', { type: 'button', class: 'fq-button fq-primary', text: '保存' });
    const cancelBtn = element('button', { type: 'button', class: 'fq-button', text: '取消' });
    saveBtn.addEventListener('click', save);
    cancelBtn.addEventListener('click', close);
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input')) save(); });
    overlay.append(element('div', { class: 'fq-ebook-card fq-rename-card' }, [
      element('div', { class: 'fq-ebook-head' }, [element('div', { class: 'fq-sheet-title', text: `第 ${id} 章 · 标题与卷标` })]),
      element('div', { class: 'fq-ebook-body' }, [
        element('label', { class: 'fq-ebook-field' }, [element('span', { text: '章节名' }), titleInput]),
        element('label', { class: 'fq-ebook-field' }, [element('span', { text: '剧情卷标' }), tagInput]),
      ]),
      element('div', { class: 'fq-ebook-foot' }, [cancelBtn, saveBtn]),
    ]));
    releaseModal = bindReaderModal(overlay, close, this.abort.signal);
    this.abort.signal.addEventListener('abort', close, { once: true });
    document.body.append(overlay);
    titleInput.focus();
  }
  toggleAutoScroll() {
    if (this.autoScroll.active) { this.stopAutoScroll(); return; }
    if (this.pager?.active()) { this.notice('左右翻页模式不支持自动滚屏，请切换为上下滑动。'); return; }
    this.listener.stop();
    this.autoScroll.active = true; this.autoScroll.paused = false; this.autoScroll.lastAt = performance.now();
    this.updateAutoScrollUI();
    // 浏览器可能把 scrollTop 取整，保留实际未滚完的距离，避免低速或高刷时停在原地。
    let remainder = 0;
    const step = now => {
      this.autoScroll.frame = 0;
      if (!this.active || !this.autoScroll.active) return;
      const dt = Math.min(80, Math.max(0, now - this.autoScroll.lastAt));
      this.autoScroll.lastAt = now;
      if (!this.autoScroll.paused && !this.isGenerating && !this.pager?.active()) {
        const speed = Number(this.state.autoScrollSpeed ?? 3);
        const delta = (dt / 1000) * (14 + speed * 12);
        const maxTop = this.chat.scrollHeight - this.chat.clientHeight, top = this.chat.scrollTop;
        if (top >= maxTop - 1) { this.stopAutoScroll(); this.notice('已自动滚动到当前章节末尾。'); return; }
        remainder += delta;
        if (remainder > 0) {
          this.setChatScrollTop(Math.min(maxTop, top + remainder));
          remainder = Math.max(-1, Math.min(1, remainder - (this.expectedChatTop - top)));
        }
      }
      if (!this.autoScroll.paused) this.autoScroll.frame = requestAnimationFrame(step);
    };
    this.autoScroll.step = step;
    this.autoScroll.frame = requestAnimationFrame(step);
    this.notice('已开启自动滚屏。');
  }
  setAutoScrollPaused(paused) {
    if (!this.autoScroll.active) return;
    this.autoScroll.paused = paused;
    this.autoScroll.lastAt = performance.now();
    if (paused) {
      cancelAnimationFrame(this.autoScroll.frame); this.autoScroll.frame = 0;
    } else if (!this.autoScroll.frame) {
      this.autoScroll.frame = requestAnimationFrame(this.autoScroll.step);
    }
    this.updateAutoScrollUI();
  }
  stopAutoScroll() {
    if (!this.autoScroll?.active) return;
    this.autoScroll.active = false; this.autoScroll.paused = false;
    cancelAnimationFrame(this.autoScroll.frame); this.autoScroll.frame = 0;
    this.autoScroll.step = null;
    this.updateAutoScrollUI();
  }
  syncAwake() { this.screenAwake?.set((this.autoScroll.active && !this.autoScroll.paused) || this.listener?.status === 'playing'); }
  // 直接在点击事件内开始，手机浏览器才允许发声；界面随后再收起。
  toggleListening() {
    if (this.listener.active) { this.listener.stop(); return; }
    this.stopAutoScroll();
    if (!this.listener.start()) return;
    this.closeDirectory(); this.showReaderTools(false);
    if (this.panel.classList.contains('openDrawer')) this.host.toggleDrawer(this.toggle).catch(error => this.notice(error.message));
  }
  listenFromSelection(selected) {
    this.stopAutoScroll();
    if (!this.listener.startFromSelection(selected)) return false;
    this.closeDirectory(); this.showReaderTools(false);
    if (this.panel.classList.contains('openDrawer')) this.host.toggleDrawer(this.toggle).catch(error => this.notice(error.message));
    return true;
  }
  syncListening() {
    this.syncAwake();
    const text = this.listener.active ? '停止听书' : '开始听书';
    for (const button of [this.panel?.querySelector('[data-action="toggle-listen"]'), this.controlNodes?.get('listen')]) if (button) { button.textContent = text; button.setAttribute('aria-label', text); button.title = text; }
    this.readingSheet.querySelector('[data-sheet-action="listen"]').textContent = this.listener.active ? '停止听书' : '听书';
  }
  updateAutoScrollUI() {
    this.syncAwake();
    if (this.autoScrollPill) {
      this.autoScrollPill.hidden = !this.autoScroll.active;
      const label = this.autoScrollPill.querySelector('.fq-autoscroll-label');
      const btn = this.autoScrollPill.querySelector('[data-autoscroll="pause"]');
      if (label) label.textContent = this.autoScroll.paused ? '已暂停滚屏' : `自动滚屏 · ${this.state.autoScrollSpeed} 档`;
      if (btn) btn.textContent = this.autoScroll.paused ? '继续' : '暂停';
    }
    const panelBtn = this.panel?.querySelector('[data-action="toggle-autoscroll"]');
    if (panelBtn) panelBtn.textContent = this.autoScroll.active ? '停止自动滚屏' : '开启自动滚屏';
  }
  // 本机数据库与尚未写入的内存数据合并，供备份、备份提醒和摘录回顾使用。
  async collectChats() {
    await this.flushPendingChatData();
    const chats = {};
    for (const item of await chatDataStore('list')) if (item?.key) chats[item.key] = { record: normalizeRecord({ ...(item.record ?? {}), updatedAt: item.record?.updatedAt ?? item.updatedAt }), annotations: normalizeMarks(item.annotations ?? []) };
    for (const [key, rec] of Object.entries(this.state.records ?? {})) {
      chats[key] = { ...(chats[key] ?? {}), record: mergeRecords(chats[key]?.record, rec) };
    }
    for (const [key, ann] of Object.entries(this.state.annotations ?? {})) {
      chats[key] = { ...(chats[key] ?? {}), annotations: mergeMarks(chats[key]?.annotations, ann) };
    }
    return chats;
  }
  async readPersonalData(chats) {
    return personalData({ chats: chats ?? await this.collectChats(), notebook: exportNotebookData(), comments: exportCommentData(), editorial: exportEditorialData() });
  }
  scheduleBackupCheck(delay = 8000) {
    clearTimeout(this.backupTimer);
    if (this.active) this.backupTimer = setTimeout(() => this.checkBackup().catch(() => { /* 本机存储不可用时不提醒。 */ }), delay);
  }
  async checkBackup() {
    if (!this.active || document.visibilityState !== 'visible' || !backupDue(readBackupState(), this.state.backupReminder)) return;
    // 生成、编辑、自动滚屏或分享时不打断，稍后再看。
    if (this.isGenerating || this.editingMessage || this.autoScroll.active || this.listener.active || !this.undoToast.hidden || document.querySelector('dialog[open]')) { this.scheduleBackupCheck(60000); return; }
    const text = backupNotice(readBackupState(), await this.readPersonalData());
    if (!text || !this.active) return;
    saveBackupState({ remindedAt: Date.now() });
    this.offerAction(text, () => this.exportAllData(), { label: '立即备份', duration: 20000 });
  }
  async exportAllData(parts = BACKUP_PARTS.map(([id]) => id)) {
    const include = new Set(parts), full = BACKUP_PARTS.every(([id]) => include.has(id));
    this.flush();
    const payload = { format: 'fanqie-reader-backup', version: 2, exportedAt: new Date().toISOString(), parts: BACKUP_PARTS.map(([id]) => id).filter(id => include.has(id)) };
    const saved = this.savedState();
    if (include.has('settings')) {
      Object.assign(payload, { settings: themeSnapshot(saved), themes: saved.themes ?? [], presets: saved.presets ?? [], toolbar: saved.toolbar });
      const shareLibrary = exportShareLibrary(); if (shareLibrary) payload.shareLibrary = shareLibrary;
      const listenPrefs = exportListenPrefs(); if (listenPrefs) payload.listenPrefs = listenPrefs;
    }
    let chatCount = 0;
    if (include.has('chats')) {
      let chats;
      try {
        chats = await this.collectChats();
      } catch (cause) {
        throw new Error('无法完整备份阅读进度与摘录，请检查浏览器本机存储后重试。', { cause });
      }
      payload.chats = chats; chatCount = Object.keys(chats).length;
    }
    if (include.has('extras')) payload.readerExtras = { comments: exportCommentData(), notebook: exportNotebookData(), editorial: exportEditorialData() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const name = full ? '书籍模式完整备份' : `书籍模式备份-${payload.parts.map(id => ({ settings: '外观', chats: '进度摘录', extras: '段评书架' })[id]).join('+')}`;
    const url = URL.createObjectURL(blob), link = element('a', { href: url, download: `${name}-${new Date().toISOString().slice(0, 10)}.json` });
    link.click(); this.downloads ??= new Map();
    this.downloads.set(url, setTimeout(() => { URL.revokeObjectURL(url); this.downloads.delete(url); }, 1500));
    if (payload.chats && payload.readerExtras) saveBackupState({ at: Date.now(), sign: (await this.readPersonalData(payload.chats)).sign });
    const message = full ? `已导出全部阅读数据（含 ${chatCount} 个聊天的进度与摘录）。` : `已导出所选数据${include.has('chats') ? `（含 ${chatCount} 个聊天的进度与摘录）` : ''}。`;
    this.notice(message);
    return message;
  }
  // 面板中的「恢复全部数据」先读文件，再在数据管理中预览确认。
  async importAllData(input) {
    const file = input.files?.[0]; input.value = ''; if (!file) return;
    const data = await readBackupFile(file);
    if (!this.active) return;
    this.openDataManagerDialog({ data, name: file.name });
  }
  async applyBackup(data, parts, backupFirst = false) {
    if (backupFirst) await this.exportAllData();
    if (!this.active) return '';
    // 恢复前本机没有内容，或已先备份，恢复后的数据就都在备份文件里。
    const covered = parts.has('chats') && parts.has('extras') && data.chats && data.readerExtras && (backupFirst || !(await this.readPersonalData().catch(() => null))?.count);
    const define = (target, key, value) => Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
    const chats = parts.has('chats') && data.chats && typeof data.chats === 'object' && !Array.isArray(data.chats) ? data.chats : {};
    const bulk = [];
    for (const [key, entry] of Object.entries(chats)) {
      if (!key || key.length > 512 || !entry || typeof entry !== 'object' || Array.isArray(entry)
        || (!(entry.record && typeof entry.record === 'object' && !Array.isArray(entry.record)) && !Array.isArray(entry.annotations))) {
        throw new Error('备份中的聊天记录格式有误，已停止恢复。');
      }
      const rec = normalizeRecord(entry.record ?? {}), ann = normalizeMarks(entry.annotations ?? []);
      bulk.push({ key, record: rec, annotations: ann });
    }
    const extras = parts.has('extras') && data.readerExtras && typeof data.readerExtras === 'object' ? data.readerExtras : null;
    if (bulk.length) {
      // 恢复前先完成旧进度的延迟写入，避免它随后覆盖备份。
      if (!backupFirst) await this.flushPendingChatData();
      if (!this.active) return '';
      await chatDataStore('bulkPut', null, bulk);
      if (!this.active) return '';
    }
    if (extras) { importCommentData(extras.comments); importNotebookData(extras.notebook); importEditorialData(extras.editorial); this.enhancements?.reset(); }
    this.restoreGlobalBookPreset(false);
    const nextRecords = { ...(this.state.records ?? {}) }, nextAnnotations = { ...(this.state.annotations ?? {}) };
    for (const { key, record, annotations } of bulk) {
      if (key === this.chatKey || Object.hasOwn(nextRecords, key)) define(nextRecords, key, record);
      if (key === this.chatKey || Object.hasOwn(nextAnnotations, key)) define(nextAnnotations, key, annotations);
    }
    const settings = parts.has('settings') && data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings) ? data.settings : null;
    if (settings) {
      if (data.shareLibrary) importShareLibrary(data.shareLibrary);
      const prefs = importListenPrefs(data.listenPrefs);
      if (prefs) this.listener?.reloadPrefs(prefs);
      this.presetPreview = null; this.panel.fqPresetPreview = null;
      this.state = normalize({ ...settings, appearancePolicy: this.state.appearancePolicy, enabled: true, toolbar: Array.isArray(data.toolbar) ? data.toolbar : this.state.toolbar, themes: Array.isArray(data.themes) ? data.themes : this.state.themes, presets: Array.isArray(data.presets) ? data.presets : this.state.presets, records: nextRecords, annotations: nextAnnotations });
    } else { this.state.records = nextRecords; this.state.annotations = nextAnnotations; }
    this.activateBookPreset(false);
    this.apply(); this.annotations.render(); this.persist(); this.queueToc();
    if (covered) await this.readPersonalData().then(({ sign }) => saveBackupState({ at: Date.now(), sign }), () => {});
    const labels = BACKUP_PARTS.filter(([id]) => (id === 'settings' && settings) || (id === 'chats' && parts.has('chats') && data.chats) || (id === 'extras' && extras)).map(([, label]) => label);
    const message = `已恢复${labels.join('；') || '备份'}${bulk.length ? `（含 ${bulk.length} 个聊天的进度与摘录）` : ''}。`;
    this.notice(message);
    return message;
  }
  async storageUsage() {
    const size = value => { try { return new Blob([typeof value === 'string' ? value : JSON.stringify(value ?? null)]).size; } catch { return 0; } };
    const [images, fontRows, chats, estimate] = await Promise.all([
      imageStore('list').catch(() => []), fontStore('list').catch(() => []), chatDataStore('list').catch(() => []),
      navigator.storage?.estimate ? navigator.storage.estimate().catch(() => null) : Promise.resolve(null),
    ]);
    const imageBytes = images.reduce((sum, entry) => sum + (entry.bytes || 0), 0), fontBytes = fontRows.reduce((sum, entry) => sum + (entry.bytes || 0), 0);
    const rows = [
      { label: '背景图库', value: `${images.length} / 128 张 · ${formatBytes(imageBytes)} / 50 MB`, ratio: Math.max(images.length / 128, imageBytes / (50 * 1024 * 1024)) },
      { label: '字体库', value: `${fontRows.length} / 12 款 · ${formatBytes(fontBytes)}`, ratio: fontRows.length / 12 },
      { label: '阅读进度与摘录', value: `${chats.length} 个聊天 · ${formatBytes(size(chats))}` },
      { label: '设置、主题与方案', value: `主题 ${this.state.themes.length} / 20 · 方案 ${this.state.presets.length} / 12 · ${formatBytes(size(this.savedState()) + size(exportShareLibrary()) + size(exportListenPrefs()))}` },
      { label: '段评、手账与书架', value: formatBytes(size(exportCommentData()) + size(exportNotebookData()) + size(exportEditorialData())) },
    ];
    if (estimate?.quota) rows.push({ label: '浏览器为本站分配', value: `已用 ${formatBytes(estimate.usage)} / ${formatBytes(estimate.quota)}`, ratio: estimate.usage / estimate.quota });
    return rows;
  }
  openDataManagerDialog(pending) {
    if (!this.active) return;
    openDataManager({
      signal: this.abort.signal, pending, onToast: text => this.notice(text),
      loadUsage: () => this.storageUsage(),
      onExport: parts => this.exportAllData(parts),
      onImport: (data, parts, backupFirst) => this.applyBackup(data, new Set(parts), backupFirst),
      onGotoImages: () => this.openReadingPanel(false).then(() => this.panel.fqGoto('bg', '我的图库')).catch(error => this.notice(error.message)),
    });
  }
  openPalette() {
    if (!this.active) return;
    openCommandPalette({ commands: this.paletteCommands(), signal: this.abort.signal, onError: error => this.notice(error.message) });
  }
  paletteCommands() {
    const s = this.state, immersive = s.mode === 'immersive', act = name => () => this.action(name);
    const editorial = this.enhancements.editorial;
    const settings = () => {
      this.closeDirectory();
      return editorial.home ? editorial.openReadingSettings() : this.openReadingPanel(false);
    };
    const command = (group, label, run, extra = {}) => ({ group, label, run, ...extra });
    const book = (group, label, run, extra) => command(group, label, () => {
      if (editorial.home && !editorial.home.page) editorial.home.close();
      this.closeDirectory();
      this.showReaderTools(false);
      return run();
    }, editorial.home?.page ? { ...extra, disabled: '请先打开一本书' } : extra);
    return [
      book('阅读', '章节目录', act('directory'), { keywords: 'toc 目录 章节 跳转' }),
      book('阅读', '摘录本', act('excerpts'), { keywords: '划线 批注 摘录' }),
      book('阅读', '跳到最新章节', act('latest'), { keywords: 'latest 最新' }),
      book('阅读', '回到上次位置', act('position'), { keywords: '进度 继续阅读 书签' }),
      book('阅读', '前情定位', act('reading-recap'), { keywords: 'recap 回顾 前情' }),
      book('阅读', this.autoScroll.active ? '停止自动滚屏' : '开启自动滚屏', act('toggle-autoscroll'), { keywords: 'auto scroll 自动 滚动', ...(this.pager?.active() ? { disabled: '左右翻页时不可用' } : {}) }),
      book('阅读', this.listener.active ? '停止听书' : '开始听书', () => this.toggleListening(), { keywords: 'listen tts 朗读 语音 听' }),
      book('阅读', '分享本章', act('share'), { keywords: 'share 分享图 截图' }),
      command('阅读', '打开阅读设置', settings, { keywords: 'settings 设置 外观 面板' }),
      command('阅读', immersive ? '退出沉浸模式' : '进入沉浸模式', () => this.setting('mode', immersive ? this.returnMode ?? 'standard' : 'immersive'), { keywords: 'immersive 沉浸 全屏 模式', disabled: editorial.library ? '书架模式固定沉浸' : '' }),
      command('阅读', s.method === 'pages' ? '改为上下滑动' : '改为左右翻页', () => this.setting('method', s.method === 'pages' ? 'scroll' : 'pages'), { keywords: '翻页 滑动 阅读方式', ...(immersive ? {} : { hint: '沉浸模式下生效' }) }),
      command('外观', s.theme === 'night' ? '切换到日间' : '切换到夜间', () => this.toggleNight(), { keywords: 'night day 夜间 日间 深色 护眼' }),
      command('外观', '字号调大', () => this.setting('size', s.size + 1), { keywords: 'font size 字号 大', hint: `当前 ${s.size}px` }),
      command('外观', '字号调小', () => this.setting('size', s.size - 1), { keywords: 'font size 字号 小', hint: `当前 ${s.size}px` }),
      ...[...BUILTIN_PRESETS, ...s.presets].map(preset => command('方案', `应用方案：${preset.name}`, () => this.action('preset', { op: 'apply', id: preset.id }), { keywords: `preset 阅读方案 ${preset.note ?? ''}` })),
      command('外观', '从酒馆背景选择', act('native-backgrounds'), { keywords: 'background 背景 图片' }),
      command('外观', '重置背景', act('reset-background'), { keywords: 'background 背景 重置' }),
      command('书架', '我的书架', act('bookshelf'), { keywords: 'shelf 书架 继续阅读 最近' }),
      ...(editorial.library ? [command('书架', '管理书架', () => {
        if (editorial.home && !editorial.home.page) editorial.home.close();
        return editorial.openSavedShelf();
      }, { keywords: '封面 置顶 改名 备注 移出' })] : []),
      command('书架', '跨书搜索', act('cross-search'), { keywords: 'search 搜索 全部聊天 正文 找一句话' }),
      command('书架', '名场面手账本', act('notebook'), { keywords: 'notebook 手账' }),
      book('书架', '人物与词条', act('lore-editor'), { keywords: 'lore 词条 人物 设定' }),
      command('书架', '替换词典', act('text-replacer'), { keywords: 'replace 替换' }),
      book('书架', '阅读统计', act('reading-stats'), { keywords: 'stats 统计 报告' }),
      command('书架', '年度阅读报告', act('year-report'), { keywords: 'year 年度 年度报告 统计 报告 时长 时间 排行' }),
      command('数据', '数据管理', act('data-manager'), { keywords: 'storage 存储 占用 备份 恢复' }),
      command('数据', '备份全部数据', act('export-all-data'), { keywords: 'backup export 导出 备份' }),
      command('数据', '恢复备份…', act('import-all-data'), { keywords: 'restore import 导入 恢复' }),
      book('数据', '导出电子书', act('export-ebook'), { keywords: 'epub txt ebook 导出本书 下载 小说' }),
      book('数据', '导出摘录', act('export-notes'), { keywords: 'markdown notes 导出' }),
      ...this.panel.fqSettingCommands(settings),
    ];
  }
  findPreset(id) { return BUILTIN_PRESETS.find(preset => preset.id === id) ?? this.state.presets.find(preset => preset.id === id); }
  // 预览与撤销跨模式时需还原两套背景，用户保存的方案仍只记录当前生效的一套。
  presetBaseline() {
    const { background, customImage, fusionBackground, fusionCustomImage } = this.state;
    return { ...presetSnapshot(this.state), appearancePolicy: this.state.appearancePolicy, background, customImage, fusionBackground, fusionCustomImage };
  }
  applyPresetSettings(baseline, settings = {}, apply = true) {
    const s = { ...this.state, ...baseline }, previousMode = s.mode;
    this.state = { ...normalize(mergePreset(s, settings), false), records: s.records, annotations: s.annotations, themes: s.themes, presets: s.presets };
    if (this.state.mode === 'immersive' && previousMode !== 'immersive') this.returnMode = previousMode;
    if (apply) this.apply();
  }
  previewPreset(preset) {
    if (!this.presetPreview) { this.flush(); this.presetPreview = { snapshot: this.presetBaseline(), returnMode: this.returnMode }; }
    this.presetPreview.id = preset.id; this.panel.fqPresetPreview = preset.id;
    // 每次预览都从预览前的外观出发，避免上一个方案的字段残留。
    this.returnMode = this.presetPreview.returnMode;
    this.applyPresetSettings(this.presetPreview.snapshot, preset.settings);
    this.notice(`正在预览「${preset.name}」：点「保留」生效，点「还原」恢复原样。`);
  }
  endPresetPreview(commit) {
    const preview = this.presetPreview; if (!preview) return;
    this.presetPreview = null; this.panel.fqPresetPreview = null;
    if (commit) {
      const name = this.findPreset(preview.id)?.name ?? '方案';
      this.persist(); syncPanel(this.panel, this.state);
      this.offerUndo(`已应用方案「${name}」`, () => { this.applyPresetSettings(preview.snapshot); this.returnMode = preview.returnMode; this.persist(); });
    } else {
      this.applyPresetSettings(preview.snapshot); this.returnMode = preview.returnMode;
      this.notice('已还原预览前的外观。');
    }
  }
  async presetAction({ op, id, name } = {}) {
    if (op === 'refresh') { syncPanel(this.panel, this.state); return; }
    const preset = this.findPreset(id); if (!preset) return;
    if (op === 'preview') this.previewPreset(preset);
    else if (op === 'apply') {
      const preview = this.presetPreview, before = preview?.snapshot ?? this.presetBaseline(), returnMode = preview ? preview.returnMode : this.returnMode;
      this.presetPreview = null; this.panel.fqPresetPreview = null;
      this.returnMode = returnMode; this.applyPresetSettings(before, preset.settings); this.persist();
      this.offerUndo(`已应用方案「${preset.name}」`, () => { this.applyPresetSettings(before); this.returnMode = returnMode; this.persist(); });
    } else if (op === 'rename') {
      const custom = this.state.presets.find(item => item.id === id), next = String(name ?? '').trim().slice(0, 40);
      if (!custom || !next) { syncPanel(this.panel, this.state); return; }
      custom.name = next; this.persist(); syncPanel(this.panel, this.state); this.notice(`已重命名为「${next}」。`);
    } else if (op === 'delete') {
      const index = this.state.presets.findIndex(item => item.id === id); if (index < 0) return;
      if (this.presetPreview?.id === id) this.endPresetPreview(false);
      const [removed] = this.state.presets.splice(index, 1);
      this.persist(); syncPanel(this.panel, this.state);
      this.offerUndo(`已删除方案「${removed.name}」`, () => {
        if (this.state.presets.some(item => item.id === removed.id)) return;
        if (this.state.presets.length >= 12) throw new Error('方案已满 12 个，无法撤销删除。');
        this.state.presets.splice(Math.min(index, this.state.presets.length), 0, removed); this.persist(); syncPanel(this.panel, this.state);
      });
    }
  }
  markCurrent(resolvedAnchor) {
    if (!this.tocVisible()) return;
    const id = String((resolvedAnchor ?? this.anchor())?.id);
    for (const row of this.directorySheet.querySelectorAll('.fq-chapter')) row.setAttribute('aria-current', String(row.firstChild.dataset.jump === id));
  }
  async jump(id, ratio = 0) {
    if (!Number.isSafeInteger(id) || id < 0 || id >= (this.host.context().chat?.length ?? 0)) return;
    const scrollToken = this.beginScrollNavigation();
    const first = Number(this.chat.querySelector(':scope > .mes[mesid]')?.getAttribute('mesid'));
    if (Number.isFinite(first) && id < first) {
      if (!this.host.loadMore) { this.notice('此酒馆版本未提供历史加载接口，请先使用原生“显示更多消息”。'); return; }
      if (this.loadingHistory) return;
      this.loadingHistory = true;
      try { await this.host.loadMore(Math.min(100, first - id)); } finally { this.loadingHistory = false; }
      if (!this.active) return;
    }
    if (!this.canRestoreScroll(scrollToken)) return;
    if (!this.restoreAnchor({ id, ratio }, scrollToken)) { this.notice(`已分批加载 100 条历史；目标第${id}章还未载入，请再次点击该章节继续加载。`); return; }
    this.pager.reset(); this.queueLayout(true); this.markCurrent();
    this.notice(`已跳转到第${id}章。`);
    this.closeDirectory();
    if (this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle);
  }
  // 摘录可能在尚未加载的历史楼层，按批加载到目标楼层为止。
  async jumpToExcerpt(id, text) {
    const chatKey = this.chatKey, first = () => Number(this.chat.querySelector(':scope > .mes[mesid]')?.getAttribute('mesid'));
    if (id >= (this.host.context().chat?.length ?? 0)) { this.offerAction(`原文所在的第 ${id} 章已不存在`); return; }
    for (let batch = 0; batch < 10; batch++) {
      const before = first();
      await this.jump(id);
      if (!this.active || this.chatKey !== chatKey) return;
      if (id >= first() || first() === before) break;
    }
    if (id < first()) { this.offerAction(`第 ${id} 章还没加载到`, () => this.jumpToExcerpt(id, text), { label: '继续加载' }); return; }
    this.radarCleanup?.();
    const line = text.split('\n').find(part => part.trim()) ?? '';
    // 对白会被酒馆拆成单独的节点，整句找不到时改用其中最长的一段。
    const longest = line.split(/[“”"「」『』]/).reduce((best, part) => part.trim().length > best.trim().length ? part : best, '');
    for (const part of [line, longest, longest.trim().slice(0, 20)]) {
      this.radarCleanup = highlightTempKeyword(this.chat, id, part.trim());
      if (this.chat.querySelector('mark[data-fq-search-hit]')) break;
    }
  }
  async showCustomThumbnail() {
    const signature = `${effectiveImage(this.state)}:${this.imageRevision ?? 0}`;
    const wantGrid = !!this.panel.querySelector('[data-group="我的图库"]')?.open;
    if (signature === this.thumbnailSignature && (!wantGrid || this.gridSignature === signature)) return;
    const token = this.thumbnailToken = (this.thumbnailToken ?? 0) + 1;
    const entries = await imageStore('list');
    const data = await imageStore('get', null, effectiveImage(this.state));
    if (!this.active || token !== this.thumbnailToken) return;
    this.thumbnailSignature = signature;
    const select = this.panel.querySelector('#fq-image-library');
    select.replaceChildren(element('option', { value: '', text: '选择已上传背景' }), ...entries.map(entry => element('option', { value: entry.id, text: `${entry.name} · ${(entry.bytes / 1024 / 1024).toFixed(2)} MB` })));
    select.value = effectiveImage(this.state);
    select.disabled = !entries.length;
    this.panel.querySelector('#fq-library-info').textContent = `图库 ${entries.length} 张 · ${(entries.reduce((n, entry) => n + entry.bytes, 0) / 1024 / 1024).toFixed(2)} / 50 MB。旧图保留，可随时切换。`;
    if (this.thumbURL) URL.revokeObjectURL(this.thumbURL);
    const image = this.panel.querySelector('#fq-custom-thumb');
    image.hidden = !data?.thumb;
    if (data?.thumb) { this.thumbURL = URL.createObjectURL(data.thumb); image.src = this.thumbURL; }
    else { this.thumbURL = null; image.removeAttribute('src'); }
    if (wantGrid) await this.renderImageGrid(entries, signature, token);
  }
  // 缩略图只在「我的图库」展开时读取，并在重绘或停用时释放对象 URL。
  async renderImageGrid(entries, signature, token) {
    const grid = this.panel.querySelector('#fq-image-grid');
    const thumbs = entries.length ? await imageStore('thumbs').catch(() => new Map()) : new Map();
    if (!this.active || token !== this.thumbnailToken) return;
    for (const url of this.gridURLs ?? []) URL.revokeObjectURL(url);
    this.gridURLs = [];
    const current = effectiveImage(this.state);
    grid.replaceChildren(...entries.map(entry => {
      const thumb = thumbs.get(entry.id), url = thumb ? URL.createObjectURL(thumb) : '';
      if (url) this.gridURLs.push(url);
      return element('button', { type: 'button', class: 'fq-image-thumb', 'data-image-id': entry.id, 'aria-pressed': String(entry.id === current && effectiveBackground(this.state) === 'custom'), title: `${entry.name} · ${formatBytes(entry.bytes)}`, 'aria-label': `使用背景：${entry.name}` }, [
        url ? element('img', { src: url, alt: '', loading: 'lazy' }) : element('span', { class: 'fq-bg-symbol', 'aria-hidden': 'true', text: '▧' }),
        element('span', { class: 'fq-bg-name', text: entry.name }),
      ]);
    }), ...(entries.length ? [] : [element('p', { class: 'fq-note', text: '图库还是空的，可上传图片或从酒馆背景选择。' })]));
    this.gridSignature = signature;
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
      this.state[imageKey(this.state)] = id;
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
    this.presetPreview = null; this.panel.fqPresetPreview = null;
    this.state = normalize({ ...data.settings, appearancePolicy: this.state.appearancePolicy, enabled: true, records: this.state.records, annotations: this.state.annotations, themes: this.state.themes, presets: this.state.presets, toolbar: this.state.toolbar });
    this.apply(); this.persist(); this.notice('主题已导入；自定义图片需在本设备重新上传。');
  }
  async fetchCommentModels() {
    if (this.state.commentApiMode !== 'openai') return;
    this.commentModelsController?.abort();
    const controller = this.commentModelsController = new AbortController();
    const onAbort = () => controller.abort();
    const parentSignal = this.abort.signal;
    parentSignal.addEventListener('abort', onAbort, { once: true });
    const button = this.panel.querySelector('[data-action="fetch-comment-models"]');
    const baseUrl = this.state.commentApiBaseUrl, apiKey = loadCommentApiKey();
    const current = () => this.active && this.commentModelsController === controller && this.state.commentApiMode === 'openai' && this.state.commentApiBaseUrl === baseUrl && loadCommentApiKey() === apiKey;
    button.disabled = true; this.notice('正在获取段评模型列表…');
    try {
      const models = await fetchCommentModels({ baseUrl, apiKey, getContext: () => this.host.context() }, controller.signal);
      if (!current()) return;
      setCommentModels(this.panel, models);
      this.notice(`已获取 ${models.length} 个模型，请在「已获取的模型」中选择，也可手动填写模型名。`);
    } catch (error) {
      if (current() && !controller.signal.aborted) this.notice(`${error.message} 可继续手动填写模型名。`);
    } finally {
      parentSignal.removeEventListener('abort', onAbort);
      if (this.commentModelsController === controller) { button.disabled = false; this.commentModelsController = null; }
    }
  }
  async action(action, detail) {
    const s = this.state;
    if (action === 'palette') this.openPalette();
    if (action === 'data-manager') this.openDataManagerDialog();
    if (action === 'preset') await this.presetAction(detail);
    if (action === 'book-preset-toggle') this.toggleBookPreset();
    if (action === 'preset-commit') this.endPresetPreview(true);
    if (action === 'preset-cancel') this.endPresetPreview(false);
    if (action === 'preset-save') {
      const input = this.panel.querySelector('#fq-preset-name'), name = input.value.trim().slice(0, 40);
      if (!name) { this.notice('先填写一个方案名称。'); input.focus(); return; }
      const settings = presetSnapshot(this.state), existing = s.presets.find(preset => preset.name === name);
      if (existing) existing.settings = settings;
      else {
        if (s.presets.length >= 12) throw new Error('最多保存 12 个阅读方案，请先删除一个。');
        s.presets.push({ id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, settings });
      }
      input.value = ''; this.persist(); syncPanel(this.panel, this.state);
      this.notice(existing ? `已更新方案「${name}」。` : `已保存方案「${name}」，可随时一键应用。`);
    }
    if (action === 'fetch-comment-models') await this.fetchCommentModels();
    if (action === 'reading-recap') openReaderRecap({ chat: this.host.context().chat ?? [], record: this.record(), signal: this.enhancements.session?.signal ?? this.abort.signal, onJump: (id, ratio) => this.jump(id, ratio), onToast: text => this.notice(text), resolveTitle: id => this.resolvedChapterTitle(id) });
    if (action === 'bookshelf') this.enhancements.editorial.openShelf();
    if (action === 'lore-editor') await this.enhancements.editorial.openLore();
    if (action === 'text-replacer') this.enhancements.editorial.openReplacer();
    if (action === 'notebook') this.enhancements.openNotebook();
    if (action === 'save-comment-key' || action === 'clear-comment-key') {
      this.commentModelsController?.abort(); setCommentModels(this.panel);
      const input = this.panel.querySelector('#fq-comment-api-key');
      try { saveCommentApiKey(action === 'clear-comment-key' ? '' : input.value); input.value = loadCommentApiKey(); this.notice(action === 'clear-comment-key' ? '已清除本机 API Key。' : 'API Key 已保存到本机，不会随配置导出。'); } catch { this.notice('API Key 保存失败：本机存储不可用。'); }
    }
    if (action === 'directory') await this.openDirectory();
    if (action === 'excerpts') { this.tocTab = 'annotations'; this.onlyBookmarks = false; this.tocOffset = 0; await this.openDirectory(); }
    if (action === 'close-directory') this.closeDirectory();
    if (action === 'close') { if (this.panel.classList.contains('openDrawer')) await this.host.toggleDrawer(this.toggle); }
    if (action === 'toc') this.renderToc();
    if (action === 'latest') await this.jump(Math.max(0, (this.host.context().chat?.length ?? 1) - 1));
    if (action === 'position') { const record = this.record(); await this.jump(record.id, record.ratio); }
    if (['bookmarks', 'all-chapters', 'annotations', 'volumes', 'timeline', 'radar'].includes(action)) {
      this.tocTab = action === 'bookmarks' ? 'bookmarks' : action === 'annotations' ? 'annotations' : action === 'volumes' ? 'volumes' : action === 'timeline' ? 'timeline' : action === 'radar' ? 'radar' : 'all';
      this.onlyBookmarks = this.tocTab === 'bookmarks'; this.tocOffset = 0; this.renderToc();
    }
    if (action === 'toc-order') { this.tocDescending = !this.tocDescending; this.tocOffset = 0; this.renderToc(); }
    if (action === 'toc-next') { this.tocOffset = Math.min(Math.max(0, this.tocCount - 1), this.tocOffset + 60); this.renderToc(); }
    if (action === 'toc-prev') { this.tocOffset = Math.max(0, this.tocOffset - 60); this.renderToc(); }
    if (action === 'share') await this.annotations.openShare();
    if (action === 'year-report') openYearReport(this);
    if (action === 'reading-stats') {
      const context = this.host.context();
      const bookTitle = context.groups?.find(g => String(g.id) === String(context.groupId))?.name || context.characters?.[context.characterId]?.name || '未命名故事';
      openReadingReportDialog({ signal: this.abort.signal, bookTitle, messages: context.chat ?? [], record: this.record(), annotations: this.annotations.marks(), colors: this.panel.fqResolvedColors, onToast: text => this.notice(text) });
    }
    if (action === 'export-ebook') {
      this.closeDirectory();
      const context = this.host.context();
      const bookTitle = context.groups?.find(g => String(g.id) === String(context.groupId))?.name || context.characters?.[context.characterId]?.name || '未命名故事';
      openEbookDialog({ signal: this.abort.signal, context, bookKey: this.chatKey, currentChapterId: this.anchor(.5)?.id ?? this.record().id ?? 0, enableTextReplacer: this.state.enableTextReplacer, messages: context.chat ?? [], bookTitle, authorName: context.name1 || '', record: this.record(), annotations: this.annotations.marks(), coverColors: this.panel.fqResolvedColors, onToast: text => this.notice(text) });
    }
    if (action === 'export-notes') this.annotations.exportAnnotationsMarkdown();
    if (action === 'toggle-autoscroll') this.toggleAutoScroll();
    if (action === 'toggle-listen') this.toggleListening();
    if (action === 'cross-search') this.enhancements.editorial.openCrossSearch();
    if (action === 'export-all-data') await this.exportAllData();
    if (action === 'import-all-data') this.panel.querySelector('#fq-import-all').click();
    if (action === 'native-backgrounds') await this.customization.backgroundGallery();
    if (action === 'upload-font') this.panel.querySelector('#fq-font-upload').click();
    if (action === 'save-font') await this.customization.saveFont();
    if (action === 'rename-font') await this.customization.renameFont();
    if (action === 'delete-font') {
      const id = this.state.fontAsset; if (!id) { this.notice('请先在「已保存字体」中选择要删除的字体。'); return; }
      const row = this.customization.fontRows?.find(item => item.id === id);
      if (!await confirmReader({ title: '删除字体', message: `确定从字体库删除「${row?.name ?? '所选字体'}」吗？删除后无法撤销，正文会改用系统字体。`, confirmText: '删除', danger: true, signal: this.abort.signal })) return;
      await this.customization.deleteFont();
    }
    if (action === 'custom-colors') { this.setting('customColors', true); this.panel.querySelector('[data-setting="colors.paper"]').focus(); }
    if (action === 'upload') this.panel.querySelector('#fq-upload').click();
    if (action === 'import') this.panel.querySelector('#fq-import').click();
    if (action === 'images') await this.showCustomThumbnail();
    if (action === 'delete-image') {
      const id = effectiveImage(s), meta = (await imageStore('list')).find(entry => entry.id === id);
      if (!meta) { this.notice('当前没有选中已上传的图片。'); return; }
      if (!await confirmReader({ title: '删除背景图片', message: `确定从图库删除「${meta.name}」吗？删除后 8 秒内可撤销。`, confirmText: '删除', danger: true, signal: this.abort.signal }) || !this.active) return;
      const data = await imageStore('get', null, id);
      await imageStore('delete', null, id);
      const restore = [];
      for (const [image, background] of [['customImage', 'background'], ['fusionCustomImage', 'fusionBackground']]) {
        if (this.state[image] === id) { restore.push([image, background, this.state[background]]); this.state[image] = DEFAULTS[image]; if (this.state[background] === 'custom') this.state[background] = DEFAULTS[background]; }
      }
      this.imageRevision = (this.imageRevision ?? 0) + 1;
      this.apply(); this.persist();
      if (data?.blob) this.offerUndo(`已删除背景「${meta.name}」`, async () => {
        await imageStore('put', { ...data, name: meta.name }, id);
        if (!this.active) return;
        for (const [image, background, value] of restore) { this.state[image] = id; this.state[background] = value; }
        this.imageRevision = (this.imageRevision ?? 0) + 1; this.apply(); this.persist();
      });
    }
    if (action === 'reset-background') {
      for (const k of [backgroundKey(s), imageKey(s), 'bgOpacity', 'mask', 'fit', 'attachment', 'bgScope']) s[k] = DEFAULTS[k];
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
      if (action === 'delete-theme') {
        s.themes.splice(index, 1);
        this.offerUndo(`已删除主题「${item.name}」`, () => {
          if (this.state.themes.length >= 20) throw new Error('主题已满 20 个，无法撤销删除。');
          this.state.themes.splice(Math.min(index, this.state.themes.length), 0, item); syncPanel(this.panel, this.state); this.persist();
        });
      } else { this.presetPreview = null; this.panel.fqPresetPreview = null; this.state = normalize({ ...item.settings, appearancePolicy: s.appearancePolicy, enabled: true, records: s.records, annotations: s.annotations, themes: s.themes, presets: s.presets, toolbar: s.toolbar }); this.apply(); }
      syncPanel(this.panel, this.state); this.persist();
    }
    if (action === 'export') {
      const blob = new Blob([JSON.stringify({ format: 'fanqie-reader-theme', version: 1, settings: themeSnapshot(s) }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), link = element('a', { href: url, download: '书籍模式主题.json' });
      link.click(); this.downloads ??= new Map();
      this.downloads.set(url, setTimeout(() => { URL.revokeObjectURL(url); this.downloads.delete(url); }, 1000));
    }
    if (action === 'reset-all') {
      if (!await confirmReader({ title: '恢复全部默认', message: '配色、排版、背景选择、阅读方式与沉浸菜单将恢复默认。主题库、阅读方案、图库、收藏、摘录与阅读位置保留，8 秒内可撤销。', confirmText: '恢复默认', danger: true, signal: this.abort.signal }) || !this.active) return;
      const before = { ...themeSnapshot(this.savedState()), toolbar: this.state.toolbar };
      this.presetPreview = null; this.panel.fqPresetPreview = null;
      const restoreAll = settings => { this.restoreGlobalBookPreset(false); const t = this.state; this.state = normalize({ ...settings, records: t.records, annotations: t.annotations, themes: t.themes, presets: t.presets }); this.activateBookPreset(false); this.apply(); this.persist(); };
      restoreAll({});
      this.offerUndo('已恢复默认；主题库、阅读方案、划线、收藏、阅读位置和上传图片保留', () => restoreAll(before));
    }
    if (action === 'disable') this.host.setEnabled(false);
  }
  disable() {
    if (!this.active) return;
    this.readingTracker?.stop(); this.readingTracker = null; this.readingActivityBound = false;
    this.radarCleanup?.(); this.radarCleanup = null;
    this.stopAutoScroll(); this.listener.stop(); this.followGeneration = this.pageGenerationRestore = false; this.syncScrollOwner(false); this.capturePosition(); this.flush(); this.flushPendingChatData().catch(() => {}); this.active = false; this.bgToken++; this.thumbnailToken = (this.thumbnailToken ?? 0) + 1; this.thumbnailSignature = null;
    this.abort.abort(); this.drawerObserver?.disconnect(); this.resizeObserver?.disconnect(); this.messageResizeObserver?.disconnect();
    for (const unsubscribe of this.eventCleanup ?? []) unsubscribe();
    for (const timer of [this.backupTimer, this.saveTimer, this.searchTimer, this.positionTimer, this.viewportSettleTimer, this.userScrollSettleTimer]) clearTimeout(timer);
    this.positionTimer = 0;
    for (const entry of this.chatDataTimers?.values() ?? []) clearTimeout(entry.timer);
    this.chatDataTimers?.clear();
    this.layoutTextAnchor = this.composerMessages = null;
    this.lastViewport = null; this.syncViewport = null; this.lastScrollAt = this.lastAnchorAt = this.lastControlAt = -Infinity;
    for (const frame of [this.applyFrame, this.layoutFrame, this.scrollFrame, this.restoreFrame, this.draftFrame, this.generationFrame, this.tocFrame, this.viewportFrame]) cancelAnimationFrame(frame);
    if (this.draftHook) {
      const { input, own, get, set } = this.draftHook, current = Object.getOwnPropertyDescriptor(input, 'value');
      if (current?.get === get && current?.set === set) { if (own) Object.defineProperty(input, 'value', own); else delete input.value; }
      this.draftHook = null;
    }
    for (const [url, timer] of this.downloads ?? []) { clearTimeout(timer); URL.revokeObjectURL(url); }
    this.downloads?.clear();
    this.annotations?.clearDialogue?.();
    document.getElementById('fq-ebook-dialog')?.remove();
    document.getElementById('fq-report-dialog')?.remove();
    document.getElementById('fq-chapter-rename-dialog')?.remove();
    clearTimeout(this.undoTimer); this.undoAction = null;
    // 停用后宿主会直接保存 state，不能留下未确认的预览。
    if (this.presetPreview) {
      this.state = this.savedState(); this.returnMode = this.presetPreview.returnMode; this.presetPreview = null;
    }
    for (const url of this.gridURLs ?? []) URL.revokeObjectURL(url);
    this.gridURLs = []; this.gridSignature = null; this.toolbarSignature = null;
    this.pager?.destroy(); this.sheetAnimation?.cancel(); this.directoryAnimation?.cancel();
    for (const node of [this.drawer, this.sheet, this.readingBg, this.paperTexture, this.globalBg, this.eyeCareOverlay, this.undoToast, this.autoScrollPill, this.controls, this.readerTop, this.runningHead, this.readingProgress, this.readingSheet, this.composerHead, this.messageTools, this.directorySheet, this.directoryBackdrop, this.floorMenu, this.floorBackdrop]) node?.remove();
    this.ambient?.destroy(); this.floorActive?.classList.remove('fq-floor-active'); this.floorActive = this.floorTargets = this.floorMessage = null;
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
    this.applyFrame = this.layoutFrame = this.scrollFrame = this.draftFrame = 0; this.progressChat = this.progressId = this.observedList = this.messageNodes = this.messageIndex = this.controlNodes = this.sheld = this.containerSizes = this.pendingSettings = null; this.observedMessages?.clear(); this.tocCache = null; this.tocMetaKeys = null; this.searchIndex.clear(); this.moodCache.clear(); this.firstLayoutPending = this.layoutPending = this.scrollPending = false; this.tocFrame = this.viewportFrame = 0;
    closeAssetDatabase();
  }
}
