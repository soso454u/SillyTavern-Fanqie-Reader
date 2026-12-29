/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { collectLoreEntries, annotateLoreTerms, clearLoreAnnotations, openLoreEditor } from './lore-popover.js';
import { getReplacementRules, applyTextReplacements, restoreReplacedText, restoreReplacementSelection, openReplacerDialog } from './text-replacer.js';
import { mountVolumeFrontispieces, clearVolumeFrontispieces } from './volume-frontispiece.js';
import { perfStart, perfEnd } from './perf.js';
import { exportNotebookData } from './notebook.js';
import { collectExcerpts } from './daily-excerpt.js';
import { renderLibraryShortcuts, upsertShelfBook, listShelfBooks, openBookshelfDialog, openLibraryHome, openLibraryBookSwitcher, readShelfHistory, shelfContextFile, shelfFileId, shelfHasGroup } from './bookshelf.js';
import { openCrossSearch } from './cross-search.js';
import { element } from './ui.js';
import { chatDataStore } from './assets.js';

export class ReaderEditorial {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal; this.reset();
    this.libraryState = { view: '角色', selectedType: '', selectedId: '', sort: 'default', favoritesOnly: false, untagged: false, filters: [], search: '', scrollTop: 0 };
    signal.addEventListener('abort', () => { this.syncLibrary(false); this.reset(); this.session.abort(); }, { once: true });
  }
  reset() {
    this.session?.abort(); this.session = new AbortController();
    this.syncDecorations({});
    this.cache = new WeakMap(); this.paused = new WeakSet(); this.entries = []; this.loreState = null; this.loreToken = (this.loreToken || 0) + 1;
    this.chatKey = this.reader.chatKey; this.shelfSignature = this.shelfWords = null; this.shelfPending = false;
  }
  prepareMessage(message) {
    const root = message?.querySelector(':scope > .mes_block > .mes_text'); if (!root) return;
    this.paused.add(root); restoreReplacedText(root);
  }
  stripInlineDecorations(root) {
    if (!root) return;
    restoreReplacedText(root);
    clearLoreAnnotations(root);
    this.cache.delete(root);
  }
  restoreForSelection(selection) {
    const node = selection?.rangeCount ? selection.getRangeAt(0).startContainer : null;
    const root = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('.mes_text');
    if (root && restoreReplacementSelection(selection, root)) this.paused.add(root);
  }
  async reloadLore() {
    const reader = this.reader, key = reader.chatKey, token = ++this.loreToken;
    this.loreState = 'loading';
    let worldModule;
    try { worldModule = await import('/scripts/world-info.js'); } catch { /* 基础角色卡及 context.loadWorldInfo 仍可使用。 */ }
    const entries = await collectLoreEntries(key, reader.host.context(), { worldModule, onToast: text => { if (key === reader.chatKey && token === this.loreToken) reader.notice(text); } });
    if (this.signal.aborted || this.session.signal.aborted || key !== reader.chatKey || token !== this.loreToken) return;
    this.entries = entries; this.loreState = 'ready'; this.cache = new WeakMap(); reader.enhancements.schedule();
  }
  // 只在对应功能关闭或切换聊天时清理曾经挂载的节点。
  syncDecorations(state) {
    const root = this.reader.chat;
    if (this.replacing && !state.enableTextReplacer) restoreReplacedText(root);
    if (this.annotating && !state.enableLorePopover) clearLoreAnnotations(root);
    if (this.volumes && !state.enableVolumeFrontispiece) clearVolumeFrontispieces(root);
    this.replacing = state.enableTextReplacer;
    this.annotating = state.enableLorePopover;
    this.volumes = state.enableVolumeFrontispiece;
  }
  sync(changedMessages = null) {
    const reader = this.reader, s = reader.state;
    if (!reader.active || this.signal.aborted) return;
    if (this.chatKey !== reader.chatKey) this.reset();
    this.syncDecorations(s);
    if (reader.isGenerating) return;
    this.syncShelfAfterLoad();
    if (s.enableLorePopover && !this.loreState) this.reloadLore().catch(error => { this.loreState = 'failed'; reader.notice(error.message || '词条读取失败，可手动补充。'); });
    if (!s.enableTextReplacer && !s.enableLorePopover && !s.enableVolumeFrontispiece) { this.cache = new WeakMap(); return; }
    const context = reader.host.context(), rules = s.enableTextReplacer ? getReplacementRules(reader.chatKey) : [];
    const marked = new Set(reader.annotations?.marks()?.map(x => x.id) || []), titles = reader.record().titles;
    const settings = JSON.stringify([s.enableLorePopover, this.loreState, s.enableTextReplacer, rules, s.enableVolumeFrontispiece, titles]);
    let changed = false;
    const onToast = text => reader.notice(text);
    const applyPass = () => {
      for (const message of changedMessages ?? reader.getMessages()) {
        const id = Number(message.getAttribute('mesid')), root = message.querySelector(':scope > .mes_block > .mes_text');
        if (!root) continue;
        if (message.querySelector('.edit_textarea')) { this.prepareMessage(message); clearLoreAnnotations(message); this.cache.delete(root); continue; }
        const source = context.chat?.[id]?.mes, replace = s.enableTextReplacer && !marked.has(id) && !this.paused.has(root);
        const old = this.cache.get(root);
        if (old && old.source === source && old.settings === settings && old.replace === replace && old.children.length === root.children.length && old.children.every((node, i) => node === root.children[i])) continue;
        reader.enhancements?.tintCache?.delete(root);
        restoreReplacedText(root); clearLoreAnnotations(root);
        if (replace) applyTextReplacements(message, rules);
        if (s.enableLorePopover) annotateLoreTerms(message, { entries: this.entries, signal: this.session.signal, onToast });
        if (s.enableVolumeFrontispiece) mountVolumeFrontispieces(message, { bookKey: reader.chatKey, titles, signal: this.session.signal, onToast: text => reader.notice(text), onLayout: () => reader.queueLayout(true) });
        this.cache.set(root, { source, settings, replace, children: [...root.children] }); changed = true;
      }
    };
    if (reader.annotations?.withoutObserver) reader.annotations.withoutObserver(applyPass);
    else applyPass();
    if (changed) reader.queueLayout(true);
  }
  refresh() { this.cache = new WeakMap(); this.paused = new WeakSet(); this.reader.enhancements.schedule(); }
  syncShelfAfterLoad() {
    const r = this.reader;
    // 首屏滚动已有停稳回调，等它取到实际楼层再写书架，避免先用默认的第 0 层覆盖旧进度。
    if (this.library && !this.home && r.state.enableBookshelf && r.state.remember && r.positionTimer && r.entryScrollGeneration != null) {
      this.shelfPending = true;
      return;
    }
    try { this.syncShelf(); } catch (error) { r.notice(error.message); }
  }
  syncShelf(force = false) {
    this.shelfPending = false;
    const r = this.reader; if ((!r.state.enableBookshelf && !force) || !r.chatKey || !r.active) return;
    if (r.chatDataPendingKey === r.chatKey) { if (force) throw new Error('正在读取阅读进度，请稍后再加入书架。'); return; }
    const c = r.host.context(), record = r.record(), char = c.characters?.[c.characterId], group = c.groups?.find(x => String(x.id) === String(c.groupId));
    // CHAT_CHANGED 结算旧阅读时长时，酒馆上下文可能已是下一本。
    const chatFile = shelfContextFile(c);
    if (!chatFile || !c.chat?.length || r.chatKey !== r.getChatKey(c)) return;
    const signature = JSON.stringify([r.chatKey, record.id, Math.floor((record.ratio || 0)*10), c.chat.length, record.endAt]);
    if (!force && this.shelfSignature === signature) return;
    if (force || this.shelfWords?.chat !== c.chat || this.shelfWords.length !== c.chat.length || this.shelfWords.revision !== r.tocRevision) {
      this.shelfWords = { chat: c.chat, length: c.chat.length, revision: r.tocRevision, count: c.chat.reduce((sum,m) => sum + String(m?.mes || '').length, 0) };
    }
    upsertShelfBook({ bookKey: r.chatKey, title: `${group?.name || char?.name || '未命名故事'} · ${chatFile}`, characterName: group?.name || char?.name || '', avatar: char?.avatar || '', groupId: c.groupId ?? null, chatFile: String(chatFile), currentId: record.id, ratio: record.ratio || 0, endAt: record.endAt, totalChapters: c.chat.length, coverUrl: !group && char?.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(char.avatar)}` : '', wordCount: this.shelfWords.count }, force);
    this.shelfSignature = signature;
  }
  syncLibrary(enabled) {
    if (!!this.library === enabled) return;
    if (!enabled) {
      this.home?.close();
      clearTimeout(this.toolsTimer);
      this.drawerWatch.disconnect();
      this.library.events.abort();
      this.toolPage?.remove(); this.toolPage = null;
      this.library = null;
      this.toolOrigin = null;
      document.body.removeAttribute('data-fq-library');
      document.body.removeAttribute('data-fq-native-tools');
      return;
    }
    // 书架模式不显示酒馆顶栏；工具从「我的」打开为整页，抽屉全部关闭后回到来源页。
    this.library = { events: new AbortController(), expanded: false };
    document.body.setAttribute('data-fq-library', '');
    // 关闭成功后、酒馆异步加载欢迎页之前就显示书架，不拦截关闭按钮或保存流程。
    const { eventSource, eventTypes, event_types } = this.reader.host.context();
    const changed = (eventTypes ?? event_types)?.CHAT_CHANGED;
    const off = eventSource?.removeListener ?? eventSource?.off;
    if (changed && eventSource?.makeFirst && off) {
      const showShelf = () => { if (!this.reader.getChatKey()) this.syncLibraryPage(); };
      eventSource.makeFirst(changed, showShelf);
      this.library.events.signal.addEventListener('abort', () => off.call(eventSource, changed, showShelf), { once: true });
    }
    const back = element('button', { type: 'button', class: 'fq-tool-back' }, [element('span', { class: 'fq-tool-back-label', text: '返回' })]);
    this.toolPage = element('div', { id: 'fq-tool-page', 'aria-hidden': 'true' }, [element('header', {}, [back, element('strong', { class: 'fq-tool-title' }), element('span', { class: 'fq-tool-spacer', 'aria-hidden': 'true' })])]);
    back.addEventListener('click', () => this.leaveTool().catch(error => this.reader.notice(error.message)), { signal: this.library.events.signal });
    document.body.append(this.toolPage);
    const navbar = document.getElementById('top-settings-holder');
    const touch = () => this.resetToolsTimer();
    // 只监听原生面板自身的开关，避免观察角色列表或聊天正文的变化。
    this.drawerWatch = new MutationObserver(touch);
    for (const panel of navbar.querySelectorAll(':scope > .drawer > .drawer-content')) {
      this.drawerWatch.observe(panel, { attributes: true, attributeFilter: ['class'] });
    }
    for (const event of ['pointerdown', 'keydown', 'focusin']) {
      navbar.addEventListener(event, touch, { signal: this.library.events.signal, passive: true });
    }
    this.resetToolsTimer();
    this.refreshShortcuts();
    this.syncLibraryPage();
  }
  refreshShortcuts() { renderLibraryShortcuts(this); }
  // 固定在侧边的抽屉不算打开的工具页。
  openTools() { return [...document.querySelectorAll('#top-settings-holder > .drawer > .drawer-content.openDrawer:not(.pinnedOpen)')]; }
  toolsOpen() { return this.openTools().length > 0; }
  syncToolPage() {
    const page = this.toolPage; if (!page) return;
    const drawer = this.openTools()[0]?.parentElement;
    const icon = drawer?.querySelector(':scope > .drawer-toggle .drawer-icon');
    const title = drawer?.id === 'fq-reader-drawer' ? '阅读设置' : (icon?.getAttribute('title') || drawer?.querySelector(':scope > .drawer-toggle')?.getAttribute('title') || '').trim();
    if (drawer) page.querySelector('.fq-tool-title').textContent = title || '酒馆工具';
    page.querySelector('.fq-tool-back-label').textContent = this.toolOrigin || '返回';
    page.setAttribute('aria-hidden', String(!this.library?.expanded));
  }
  async leaveTool() {
    clearTimeout(this.toolsTimer);
    for (const panel of this.openTools()) {
      const toggle = panel.parentElement.querySelector(':scope > .drawer-toggle');
      if (toggle && panel.classList.contains('openDrawer')) await this.reader.host.toggleDrawer(toggle);
    }
    if (this.library && !this.toolsOpen()) this.closeTools();
  }
  syncHomeTools() {
    if (!this.home?.page) return;
    this.home.overlay.classList.toggle('fq-tools-visible', !!this.library?.expanded);
    this.reader.nativeUI.sync();
  }
  setToolsExpanded(expanded) {
    const library = this.library;
    if (!library || library.expanded === expanded) return;
    library.expanded = expanded;
    document.body.toggleAttribute('data-fq-native-tools', expanded);
    this.syncToolPage();
  }
  resetToolsTimer() {
    clearTimeout(this.toolsTimer);
    if (!this.library) return;
    if (this.toolsOpen()) this.setToolsExpanded(true);
    // 切换抽屉时会短暂全部关闭，稍等再收起，避免顶栏闪动。
    else if (this.library.expanded) this.toolsTimer = setTimeout(() => { if (this.library && !this.toolsOpen()) this.closeTools(); }, 700);
    this.syncToolPage();
    this.syncHomeTools();
  }
  closeTools() {
    this.setToolsExpanded(false);
    this.syncHomeTools();
    const origin = this.toolOrigin;
    this.toolOrigin = null;
    if (origin && origin !== '阅读' && !this.home && this.library) this.openShelf(origin);
  }
  expandTools(expanded) {
    if (!this.library) return;
    this.setToolsExpanded(expanded);
    this.resetToolsTimer();
  }
  async openNativeTool(drawer, origin = '我的') {
    const toggle = drawer?.querySelector(':scope > .drawer-toggle'), panel = drawer?.querySelector(':scope > .drawer-content');
    if (!toggle || !panel) throw new Error('未找到这个酒馆工具的入口。');
    this.toolOrigin = this.library ? origin : null;
    if (!this.home?.page) this.home?.close();
    this.expandTools(true);
    if (!panel.classList.contains('openDrawer')) await this.reader.host.toggleDrawer(toggle);
    this.resetToolsTimer();
    return panel;
  }
  openReadingSettings() {
    this.toolOrigin = this.library ? '我的' : null;
    if (!this.home?.page) this.home?.close();
    this.expandTools(true);
    return this.reader.openReadingPanel(false);
  }
  async openCharacters(origin = '我的', current = false) {
    const holder = document.getElementById('rightNavDrawerIcon')?.closest('.drawer');
    if (!holder || !document.getElementById('right-nav-panel')) throw new Error('当前酒馆未找到角色管理入口。');
    const panel = await this.openNativeTool(holder, origin);
    if (!panel.classList.contains('openDrawer')) return;
    const menu = this.reader.host.core?.menu_type || panel.dataset.menuType;
    if (current) {
      const c = this.reader.host.context();
      if (shelfHasGroup(c.groupId) || c.characters?.[c.characterId]) {
        // 酒馆自己的当前角色标签也会处理群聊，且不重新加载存档。
        if (menu !== (shelfHasGroup(c.groupId) ? 'group_edit' : 'character_edit')) document.getElementById('rm_button_selected_ch')?.click();
        return;
      }
    }
    if (menu !== 'characters') document.getElementById('rm_button_characters')?.click();
  }
  isLibraryHomepage() {
    const r = this.reader;
    if (r.getChatKey()) return false;
    // 无存档的临时对话也要能返回阅读。
    return !!r.chat.querySelector('.welcomePanel') || !r.host.context().chat?.some(message => message?.is_user);
  }
  syncLibraryPage() {
    // 选角色可能先载入它的默认存档，等目标聊天就绪再露出正文。
    if (!this.library || this.openingBook) return;
    if (!this.isLibraryHomepage()) this.home?.close();
    else if (!this.home?.page) {
      this.home?.close();
      this.openShelf();
    }
  }
  async verifyArchive(book, id, dialog) {
    const host = this.reader.host, c = host.context();
    const headers = c.getRequestHeaders ?? host.core?.getRequestHeaders;
    const knownName = dialog.archive?.get(book.bookKey);
    let rows;
    // 复用本页已解析的存档。原生 openCharacterChat 会创建不存在的文件，
    // 所以点击时仍用酒馆书签功能同款的 simple 请求核实文件名，不重读全部聊天元数据。
    if (headers) {
      const start = perfStart();
      try {
        const res = await fetch('/api/characters/chats', {
          method: 'POST', headers: headers(), signal: dialog.signal,
          body: JSON.stringify({ avatar_url: book.avatar, simple: true }),
        });
        if (!res.ok) throw new Error('无法核对聊天存档，请稍后重试。');
        const data = await res.json();
        rows = data?.error ? [] : Object.values(data);
      } finally { perfEnd('shelf.verifyNames', start); }
    } else {
      if (!(host.core?.getPastCharacterChats ?? c.getPastCharacterChats)) throw new Error('当前酒馆缺少存档校验接口。');
      rows = await readShelfHistory(host, id);
    }
    if (knownName) {
      if (rows.some(row => row.file_name === knownName)) return book.chatFile;
      throw new Error('这个聊天存档已不存在或改名，请返回角色列表刷新。');
    }
    const file = book.bookKey.slice(('char:' + book.avatar + ':').length);
    const exact = rows.find(row => shelfFileId(row) === file);
    const match = exact ?? rows.find(row => row?.file_name === file);
    if (!match) throw new Error('这个聊天存档已不存在或改名，请返回角色列表刷新。');
    return shelfFileId(match);
  }
  // 原生异步方法可能先返回，或先加载角色的默认聊天。由 Reader 的 CHAT_CHANGED
  // 在安装本次 chatDataLoading 后通知；同步完成的版本无需额外等待。
  waitForChat(matches, signal) {
    const r = this.reader;
    const ready = () => !!r.chatKey && r.chatKey === r.getChatKey() && matches(r.host.context());
    if (signal.aborted || this.signal.aborted) return Promise.resolve(false);
    if (ready()) return Promise.resolve(true);
    return new Promise((resolve, reject) => {
      const finish = (ok, error) => {
        clearTimeout(timer);
        this.chatReady = null;
        signal.removeEventListener('abort', cancel);
        this.signal.removeEventListener('abort', cancel);
        if (error) reject(error); else resolve(ok);
      };
      const cancel = () => finish(false);
      this.chatReady = () => { if (ready()) finish(true); };
      signal.addEventListener('abort', cancel, { once: true });
      this.signal.addEventListener('abort', cancel, { once: true });
      const timer = setTimeout(() => finish(false, new Error('酒馆未确认目标聊天，请检查存档后重试。')), 8000);
    });
  }
  prepareChatSwitch() {
    const r = this.reader;
    if (r.chatKey) r.capturePosition();
    r.pendingPosition = null;
    r.flush();
  }
  async createCharacterChat(avatar, dialog, busy) {
    const r = this.reader, { core, context } = r.host, c = context();
    const id = c.characters?.findIndex(char => char?.avatar === avatar);
    const owns = ctx => !shelfHasGroup(ctx.groupId) && ctx.characters?.[ctx.characterId]?.avatar === avatar;
    const select = c.selectCharacterById ?? core?.selectCharacterById;
    const create = core?.doNewChat ?? c.doNewChat;
    if (!avatar || id == null || id < 0) throw new Error('角色已不存在，请返回全部角色重新选择。');
    if (!create || (!owns(c) && !select)) throw new Error('当前酒馆缺少新建对话接口，请更新酒馆。');
    if (core?.isChatSaving || core?.menu_type === 'create' || r.chatKey !== r.getChatKey(c)) throw new Error('酒馆正在忙，请稍后再新建对话。');
    dialog.report('正在新建对话…');
    this.prepareChatSwitch();
    let previous;
    if (!owns(c)) {
      // 选角色时的默认存档不计入最近阅读。若它就是首聊，由 openBook 收尾时补读。
      this.pendingDisplay = () => {
        if (previous && owns(context()) && r.chatKey !== previous) this.pendingDisplay = null;
      };
      // 首次选中角色时酒馆会自动创建首聊。等原生事件确认，避免重复创建或误把旧聊天当新聊天。
      const { eventSource, eventTypes, event_types } = c;
      const created = (eventTypes ?? event_types)?.CHAT_CREATED;
      const off = eventSource?.removeListener ?? eventSource?.off;
      let freshKey;
      const onCreated = () => { if (owns(context())) freshKey = r.getChatKey(); };
      const listen = created && eventSource?.on && off;
      if (listen) eventSource.on(created, onCreated);
      try {
        if (await select(id, { switchMenu: false }) === false) throw new Error('酒馆暂时无法切换角色。');
        if (!await this.waitForChat(owns, dialog.signal)) return;
      } finally {
        if (listen) off.call(eventSource, created, onCreated);
      }
      if (dialog.signal.aborted || this.signal.aborted) return;
      const current = context();
      if (!owns(current) || r.chatKey !== r.getChatKey(current)) throw new Error('角色已切换，请重新选择。');
      // 没有开场白时酒馆会保存空对话，但不会发出 CHAT_CREATED。
      if (freshKey === r.chatKey || (dialog.archive?.size === 0 && current.chat?.length === 0)) return dialog.close();
      if (busy()) throw new Error('请先结束正文生成或编辑，再新建对话。');
    }
    previous = r.chatKey;
    await create({ deleteCurrentChat: false });
    if (dialog.signal.aborted || this.signal.aborted) return;
    const target = r.getChatKey();
    if (!owns(context()) || !target || target === previous) throw new Error('酒馆未能新建对话，请检查连接后重试。');
    if (await this.waitForChat(ctx => owns(ctx) && r.chatKey === target, dialog.signal)) dialog.close();
  }
  async openBook(book, dialog, { newChat = false } = {}) {
    const resume = !this.library;
    const r = this.reader, startKey = r.chatKey;
    const busy = () => r.isGenerating || r.editingMessage || r.pager?.editing || r.chat.querySelector('.edit_textarea');
    if (this.openingBook || dialog.signal.aborted) return;
    if (busy()) {
      if (!newChat && !resume && book.bookKey === startKey) return dialog.close();
      throw new Error('请先结束正文生成或编辑，再切换书架。');
    }
    const started = perfStart();
    const signal = dialog === this.home ? dialog.signal : this.signal;
    this.openingBook = true;
    let target = book.bookKey, displayed = false;
    const display = () => {
      if (displayed || signal.aborted || this.signal.aborted || r.chatKey !== target || r.getChatKey() !== target) return;
      displayed = true;
      this.pendingDisplay = null;
      if (!dialog.signal.aborted) dialog.close();
      if (started) requestAnimationFrame(() => {
        if (!this.signal.aborted && r.chatKey === target) perfEnd('shelf.displayFrame', started);
      });
    };
    try {
      if (newChat) return await this.createCharacterChat(book.avatar, dialog, busy);
      const c = r.host.context();
      if (target !== startKey || target !== r.getChatKey(c)) {
        dialog.report?.('正在打开聊天…');
        const groupChat = shelfHasGroup(book.groupId);
        const prefix = groupChat ? 'group:' + book.groupId + ':' : 'char:' + book.avatar + ':';
        const keyedFile = target?.startsWith(prefix) ? target.slice(prefix.length) : '';
        if (!keyedFile || !book.chatFile || shelfFileId({ file_name: keyedFile }) !== shelfFileId({ file_name: book.chatFile })) {
          throw new Error('书架记录与存档标识不符，请从角色列表重新选择。');
        }
        let select, open, file, owns;
        if (groupChat) {
          const group = c.groups?.find(x => String(x.id) === String(book.groupId));
          const chats = group?.chats ?? [];
          file = chats.find(x => String(x) === keyedFile) ?? chats.find(x => String(x) === shelfFileId({ file_name: keyedFile }));
          if (file == null) throw new Error('这个群聊或存档已不存在，请手动在酒馆确认。');
          owns = ctx => String(ctx.groupId) === String(group.id);
          if (!owns(c)) {
            const openGroup = c.openGroupById ?? (await import('/scripts/group-chats.js')).openGroupById;
            if (!openGroup) throw new Error('当前酒馆缺少群组切换接口。');
            select = () => openGroup(group.id);
          }
          if (!c.openGroupChat) throw new Error('当前酒馆不支持安全切换群聊，请手动打开。');
          open = () => r.host.context().openGroupChat(group.id, file);
        } else {
          const id = c.characters?.findIndex(x => x?.avatar === book.avatar);
          if (!book.avatar || id == null || id < 0) throw new Error('这张角色卡已不存在，请手动确认。');
          const choose = c.selectCharacterById ?? r.host.core?.selectCharacterById;
          const load = c.openCharacterChat ?? r.host.core?.openCharacterChat;
          owns = ctx => !shelfHasGroup(ctx.groupId) && ctx.characters?.[ctx.characterId]?.avatar === book.avatar;
          if (!load || (!owns(c) && !choose)) throw new Error('当前酒馆缺少聊天切换接口。');
          // 原生 getChat 也会补全精简角色卡。与文件名校验并行，二者完成前不切换角色或打开文件。
          const unshallow = r.host.core?.unshallowCharacter;
          if (!resume && !owns(c) && c.characters[id].shallow && typeof unshallow === 'function') {
            [file] = await Promise.all([this.verifyArchive(book, id, dialog), unshallow(id)]);
          } else file = await this.verifyArchive(book, id, dialog);
          if (r.host.context().characters?.[id]?.avatar !== book.avatar) throw new Error('角色列表已变动，请重新打开书架。');
          if (!owns(c)) select = () => choose(id, { switchMenu: false });
          open = () => load(file);
        }
        target = prefix + file;
        if (this.signal.aborted || dialog.signal.aborted) return;
        if (r.chatKey !== startKey || r.getChatKey() !== startKey) throw new Error('聊天已切换，请重新选择存档。');
        if (busy()) throw new Error('请先结束正文生成或编辑，再切换书架。');
        if (dialog !== this.home) dialog.close();
        this.prepareChatSwitch();
        // 原生已打印目标正文时即可显示，不等后续插件监听器和角色保存完成。
        if (!resume) {
          r.firstLayoutPending = true;
          this.pendingDisplay = () => { if (owns(r.host.context())) display(); };
        }
        const switchAt = perfStart();
        try {
          if (select) {
            const at = perfStart();
            try {
              // 原生角色选择在保存期间会直接返回，避免随后空等 CHAT_CHANGED 超时。
              if (!groupChat && r.host.core?.isChatSaving) throw new Error('酒馆正在保存聊天，请保存完成后再切换角色。');
              if (await select() === false) throw new Error('酒馆暂时无法切换，请稍后重试。');
              if (displayed || !await this.waitForChat(owns, signal)) return;
            } finally { perfEnd('shelf.select', at); }
          }
          if (displayed || signal.aborted || this.signal.aborted) return;
          if (!owns(r.host.context()) || (select && busy())) throw new Error('聊天状态已改变，请稍后重试。');
          if (r.getChatKey() !== target) {
            const at = perfStart();
            try { await open(); } finally { perfEnd('shelf.openFile', at); }
          }
          if (!displayed && !await this.waitForChat(ctx => owns(ctx) && r.chatKey === target, signal)) return;
        } finally { perfEnd('shelf.switch', switchAt); }
      } else if (!resume) {
        // 同一聊天不会触发酒馆的 printMessages，直接复用它的滚动设置。
        const scroll = c.scrollChatToBottom ?? r.host.core?.scrollChatToBottom;
        if (typeof scroll === 'function') {
          // 翻页用的末尾占位不属于聊天内容。
          const tail = r.pager.active() && r.pager.tail.isConnected ? r.pager.tail : null;
          if (tail) tail.style.display = 'none';
          try { scroll(); } finally { tail?.style.removeProperty('display'); }
        }
      }
      if (resume) await r.chatDataLoading;
      if (this.signal.aborted || signal.aborted) return;
      if (r.chatKey !== target || r.getChatKey() !== target) throw new Error('当前聊天与书架记录不一致，已停止跳转。');
      display();
      if (!resume) {
        if (r.firstLayoutPending) r.queueLayout(true);
        return;
      }
      const progress = r.state.records[target] ?? r.state.records[book.bookKey];
      const id = progress?.id ?? book.currentId;
      if (id == null) return;
      cancelAnimationFrame(r.restoreFrame);
      await r.jump(id, progress?.ratio ?? book.ratio ?? 0);
    } catch (error) {
      if (this.signal.aborted || (!displayed && signal.aborted)) return;
      if (!dialog.signal.aborted && dialog.report) dialog.report(error.message);
      else r.notice(error.message || '书架续读失败');
    }
    finally {
      this.openingBook = false;
      if (this.pendingDisplay) {
        this.pendingDisplay = null;
        if (r.active && !this.signal.aborted) {
          // 目标未打开时，为酒馆实际停留的聊天补读数据。
          if (r.chatDataLoading === null && r.chatKey === r.getChatKey()) r.startChatDataLoad();
          r.queueLayout(true);
        }
      }
      if (this.library && !r.getChatKey() && !this.home) this.syncLibraryPage();
    }
  }
  async loadExcerpts() {
    const r = this.reader;
    if (!r.state.dailyExcerpt) return [];
    const { characters, groups } = r.host.context();
    // 数据库读取失败时仍可展示手账中的摘录。
    return collectExcerpts({ chats: await r.collectChats().catch(() => ({})), notebook: exportNotebookData(), books: listShelfBooks(), characters: characters ?? [], groups: groups ?? [] });
  }
  shareExcerpt(item) {
    return this.reader.annotations.openShare(true, { selection: { id: item.mesId, quote: item.text }, excerpt: item });
  }
  async openExcerpt(item, dialog) {
    const r = this.reader;
    await this.openBook(item.book, dialog);
    if (this.signal.aborted || r.chatKey !== item.bookKey || r.getChatKey() !== item.bookKey) return;
    await r.chatDataLoading;
    if (this.signal.aborted || r.chatKey !== item.bookKey) return;
    cancelAnimationFrame(r.restoreFrame);
    await r.jumpToExcerpt(item.mesId, item.text);
  }
  // shelf 是发起搜索的书架窗口；书架首页始终可从 this.home 取得。
  openCrossSearch(query = '', shelf = null) {
    const r = this.reader, host = r.host, context = host.context(), headers = context.getRequestHeaders ?? host.core?.getRequestHeaders;
    if (!headers) { r.notice('当前酒馆缺少读取聊天的接口。'); return; }
    this.crossSearch ??= {};
    openCrossSearch({ context, headers, signal: this.signal, saved: this.crossSearch, query, onToast: text => r.notice(text), onOpen: (item, dialog) => this.openCrossResult(item, dialog, shelf) });
  }
  async openCrossResult(item, dialog, shelf) {
    const below = shelf && !shelf.signal.aborted ? shelf : this.home;
    if (!below) return this.openExcerpt(item, dialog);
    // 由下层书架负责打开聊天：打开后书架关闭，搜索窗口跟着关；失败则留在结果里显示原因。
    const { report } = below;
    below.signal.addEventListener('abort', dialog.close, { once: true, signal: dialog.signal });
    below.report = dialog.report;
    try { await this.openExcerpt(item, below); } finally { below.report = report; }
  }
  openShelf(tab = '书架') {
    if (this.home) { this.home.navigate?.(tab); return this.home; }
    // 用户可能在滚动停稳前就返回书架。读取一次当前位置，不触发任何滚动。
    const r = this.reader, key = r.chatKey;
    if (key && r.state.remember && !this.pendingDisplay && !r.isGenerating && !r.editingMessage && !r.pager?.editing && r.getChatKey() === key) {
      if (r.chatDataPendingKey === key) {
        const loading = r.chatDataLoading, anchor = r.anchor();
        loading?.then(() => {
          if (!anchor || !this.home || !r.active || r.chatDataLoading !== loading || r.chatKey !== key || r.getChatKey() !== key) return;
          if (r.capturePosition(anchor)) r.persist();
          this.home.refreshProgress?.();
        });
      } else if (r.capturePosition()) r.persist();
    }
    if (!this.library) return this.openSavedShelf();
    if (!this.toolsOpen()) this.expandTools(false);
    this.home = openLibraryHome(this, tab);
    if (this.home.page) this.syncHomeTools();
    else this.reader.nativeUI.sync();
    this.home.signal.addEventListener('abort', () => {
      this.home = null;
      this.reader.nativeUI.sync();
    }, { once: true });
    return this.home;
  }
  openSavedShelf() {
    const loadStats = async keys => {
      const rows = await chatDataStore('getMany', keys.filter(key => key.length <= 512));
      const map = new Map(rows.map(row => [row.key, { bookmarks: row.record?.bookmarks?.length ?? 0, marks: row.annotations?.length ?? 0 }]));
      const r = this.reader;
      if (r.chatKey && keys.includes(r.chatKey)) map.set(r.chatKey, { bookmarks: r.record().bookmarks?.length ?? 0, marks: r.annotations?.marks().length ?? 0 });
      return map;
    };
    const excerpts = { load: () => this.loadExcerpts(), share: item => this.shareExcerpt(item), open: (item, dialog) => this.openExcerpt(item, dialog) };
    return openBookshelfDialog({ signal: this.session.signal, loadStats, excerpts, onUndo: (text, undo) => this.reader.offerUndo?.(text, undo), onToast: text => this.reader.notice(text), onAddCurrent: () => this.syncShelf(true), onRemoved: book => { if (book.bookKey === this.reader.chatKey) this.shelfSignature = JSON.stringify([book.bookKey, this.reader.record().id, Math.floor((this.reader.record().ratio || 0)*10), this.reader.host.context().chat?.length, this.reader.record().endAt]); }, onCrossSearch: (query, dialog) => this.openCrossSearch(query, dialog), onOpenBook: (book, dialog) => this.openBook(book, dialog) });
  }
  async openNotebookEntry(item, dialog) {
    const home = this.home;
    if (home && !home.signal.aborted) {
      const { report } = home;
      home.signal.addEventListener('abort', dialog.close, { once: true, signal: dialog.signal });
      home.report = dialog.report;
      try { await this.openExcerpt(item, home); }
      finally {
        home.signal.removeEventListener('abort', dialog.close);
        home.report = report;
      }
      return;
    }
    return this.openExcerpt(item, dialog);
  }
  async openBookSwitcher() {
    if (!this.reader.chatKey) return this.openShelf();
    return openLibraryBookSwitcher(this);
  }
  async openLore(initialKey = '') {
    if (!this.reader.chatKey) return this.reader.notice('请先打开聊天。');
    const key = this.reader.chatKey, session = this.session;
    await this.reloadLore(); if (session.signal.aborted || this.signal.aborted || this.reader.chatKey !== key) return;
    openLoreEditor({
      bookKey: this.reader.chatKey, entries: this.entries, initialKey, signal: this.session.signal,
      onChanged: action => {
        if (action === 'save' && initialKey && !this.reader.state.enableLorePopover) this.reader.setting('enableLorePopover', true);
        this.reloadLore().catch(error => this.reader.notice(error.message));
      },
      onToast: text => this.reader.notice(text),
    });
  }
  openReplacer(initialFind = '') {
    openReplacerDialog({
      bookKey: this.reader.chatKey, initialFind, signal: this.session.signal,
      onChanged: action => {
        if (action === 'save' && initialFind && !this.reader.state.enableTextReplacer) this.reader.setting('enableTextReplacer', true);
        else this.refresh();
      },
      onToast: text => this.reader.notice(text),
    });
  }
}
