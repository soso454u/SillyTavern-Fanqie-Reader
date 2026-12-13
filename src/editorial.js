/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { collectLoreEntries, annotateLoreTerms, clearLoreAnnotations, openLoreEditor } from './lore-popover.js';
import { getReplacementRules, applyTextReplacements, restoreReplacedText, restoreReplacementSelection, openReplacerDialog } from './text-replacer.js';
import { mountVolumeFrontispieces, clearVolumeFrontispieces } from './volume-frontispiece.js';
import { upsertShelfBook, openBookshelfDialog, openLibraryHome } from './bookshelf.js';
import { element } from './ui.js';
import { chatDataStore } from './assets.js';

export class ReaderEditorial {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal; this.reset();
    signal.addEventListener('abort', () => { this.syncLibrary(false); this.reset(); this.session.abort(); }, { once: true });
  }
  reset() {
    this.session?.abort(); this.session = new AbortController();
    restoreReplacedText(this.reader.chat); clearLoreAnnotations(this.reader.chat); clearVolumeFrontispieces(this.reader.chat);
    this.cache = new WeakMap(); this.paused = new WeakSet(); this.entries = []; this.loreState = null; this.loreToken = (this.loreToken || 0) + 1;
    this.chatKey = this.reader.chatKey; this.shelfSignature = null;
  }
  prepareMessage(message) {
    const root = message?.querySelector(':scope > .mes_block > .mes_text'); if (!root) return;
    this.paused.add(root); restoreReplacedText(root);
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
  sync() {
    const reader = this.reader, s = reader.state;
    if (!reader.active || this.signal.aborted) return;
    if (this.chatKey !== reader.chatKey) this.reset();
    if (!s.enableTextReplacer) restoreReplacedText(reader.chat);
    if (!s.enableLorePopover) clearLoreAnnotations(reader.chat);
    if (!s.enableVolumeFrontispiece) clearVolumeFrontispieces(reader.chat);
    if (reader.isGenerating) return;
    try { this.syncShelf(); } catch (error) { reader.notice(error.message); }
    if (s.enableLorePopover && !this.loreState) this.reloadLore().catch(error => { this.loreState = 'failed'; reader.notice(error.message || '词条读取失败，可手动补充。'); });
    if (!s.enableTextReplacer && !s.enableLorePopover && !s.enableVolumeFrontispiece) { this.cache = new WeakMap(); return; }
    const context = reader.host.context(), rules = s.enableTextReplacer ? getReplacementRules(reader.chatKey) : [];
    const marked = new Set(reader.annotations?.marks()?.map(x => x.id) || []), titles = reader.record().titles;
    const settings = JSON.stringify([s.enableLorePopover, this.loreState, s.enableTextReplacer, rules, s.enableVolumeFrontispiece, titles]);
    let changed = false;
    for (const message of reader.getMessages()) {
      const id = Number(message.getAttribute('mesid')), root = message.querySelector(':scope > .mes_block > .mes_text');
      if (!root) continue;
      if (message.querySelector('.edit_textarea')) { this.prepareMessage(message); clearLoreAnnotations(message); this.cache.delete(root); continue; }
      const source = context.chat?.[id]?.mes, signature = `${settings}:${marked.has(id)}:${this.paused.has(root)}`;
      const old = this.cache.get(root);
      if (old?.source === source && old.signature === signature && old.children.length === root.children.length && old.children.every((node, i) => node === root.children[i])) continue;
      restoreReplacedText(root); clearLoreAnnotations(root);
      if (s.enableTextReplacer && !marked.has(id) && !this.paused.has(root)) applyTextReplacements(message, rules);
      if (s.enableLorePopover) annotateLoreTerms(message, { entries: this.entries, signal: this.session.signal, onToast: text => reader.notice(text) });
      if (s.enableVolumeFrontispiece) mountVolumeFrontispieces(message, { bookKey: reader.chatKey, titles, signal: this.session.signal, onToast: text => reader.notice(text), onLayout: () => reader.queueLayout(true) });
      this.cache.set(root, { source, signature, children: [...root.children] }); changed = true;
    }
    if (changed) reader.queueLayout(true);
  }
  refresh() { this.cache = new WeakMap(); this.paused = new WeakSet(); this.reader.enhancements.schedule(); }
  syncShelf(force = false) {
    const r = this.reader; if ((!r.state.enableBookshelf && !force) || !r.chatKey || !r.active) return;
    if (r.chatDataPendingKey === r.chatKey) { if (force) throw new Error('正在读取阅读进度，请稍后再加入书架。'); return; }
    const c = r.host.context(), record = r.record(), char = c.characters?.[c.characterId], group = c.groups?.find(x => String(x.id) === String(c.groupId));
    const chatFile = c.chatId ?? c.getCurrentChatId?.(); if (!chatFile || !c.chat?.length) return;
    const signature = JSON.stringify([r.chatKey, record.id, Math.floor((record.ratio || 0)*10), c.chat.length]);
    if (!force && this.shelfSignature === signature) return;
    upsertShelfBook({ bookKey: r.chatKey, title: `${group?.name || char?.name || '未命名故事'} · ${chatFile}`, characterName: group?.name || char?.name || '', avatar: char?.avatar || '', groupId: c.groupId || null, chatFile: String(chatFile), currentId: record.id, ratio: record.ratio || 0, totalChapters: c.chat.length, coverUrl: !group && char?.avatar ? `/thumbnail?type=avatar&file=${encodeURIComponent(char.avatar)}` : '', wordCount: c.chat.reduce((sum,m) => sum + String(m?.mes || '').length, 0) }, force);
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
    this.syncLibraryPage();
  }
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
    if (origin && !this.home && this.library) this.openShelf(origin);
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
  async openCharacters() {
    const holder = document.getElementById('rightNavDrawerIcon')?.closest('.drawer');
    if (!holder || !document.getElementById('right-nav-panel')) throw new Error('当前酒馆未找到角色管理入口。');
    const panel = await this.openNativeTool(holder);
    if (!panel.classList.contains('openDrawer')) return;
    if (this.reader.host.core?.menu_type !== 'characters') document.getElementById('rm_button_characters')?.click();
  }
  isLibraryHomepage() {
    const r = this.reader;
    if (r.getChatKey()) return false;
    // 无存档的临时对话也要能返回阅读。
    return !!r.chat.querySelector('.welcomePanel') || !r.host.context().chat?.some(message => message?.is_user);
  }
  syncLibraryPage() {
    if (!this.library) return;
    if (!this.isLibraryHomepage()) this.home?.close();
    else if (!this.openingBook && !this.home?.page) {
      this.home?.close();
      this.openShelf();
    }
  }  async openBook(book, dialog) {
    const r = this.reader, startKey = r.chatKey;
    if (this.openingBook || r.isGenerating || r.editingMessage || r.chat.querySelector('.edit_textarea')) throw new Error('请先结束正文生成或编辑，再切换书架。');
    this.openingBook = true;
    try {
      const c = r.host.context();
      if (book.bookKey !== r.chatKey) {
        if (book.groupId) {
          const group = c.groups?.find(x => String(x.id) === String(book.groupId));
          if (!group?.chats?.includes(book.chatFile)) throw new Error('这个群聊或存档已不存在，请手动在酒馆确认。');
          if (typeof c.openGroupChat !== 'function') throw new Error('当前酒馆不支持安全切换群聊，请手动打开。');
          let groups;
          if (String(c.groupId) !== String(group.id)) { groups = await import('/scripts/group-chats.js'); if (typeof groups.openGroupById !== 'function') throw new Error('当前酒馆缺少群组切换接口。'); }
          if (r.chatKey !== startKey || r.isGenerating || this.signal.aborted || dialog.signal.aborted) return;
          if (!dialog.page) dialog.close();
          r.capturePosition(); r.flush();
          if (groups) { await groups.openGroupById(group.id); if (String(r.host.context().groupId) !== String(group.id)) throw new Error('酒馆未完成群组切换，请稍后重试。'); }
          await r.host.context().openGroupChat(group.id, book.chatFile);
        } else {
          const id = c.characters?.findIndex(x => x.avatar === book.avatar);
          if (id == null || id < 0) throw new Error('这张角色卡已不存在，请手动确认。');
          const select = c.selectCharacterById || r.host.core?.selectCharacterById, open = c.openCharacterChat || r.host.core?.openCharacterChat;
          const history = r.host.core?.getPastCharacterChats;
          if (typeof select !== 'function' || typeof open !== 'function' || typeof history !== 'function') throw new Error('当前酒馆缺少安全切换与存档校验接口，请手动打开该聊天。');
          const rows = await history(id);
          if (!rows.some(x => String(x.file_name || '').replace(/\.jsonl$/, '') === book.chatFile.replace(/\.jsonl$/, ''))) throw new Error('这个聊天存档已不存在或改名，请手动在酒馆确认。');
          if (r.chatKey !== startKey || r.isGenerating || this.signal.aborted || dialog.signal.aborted) return;
          if (r.host.context().characters?.[id]?.avatar !== book.avatar) throw new Error('角色列表已变动，请重新打开书架。');
          if (!dialog.page) dialog.close();
          r.capturePosition(); r.flush();
          await select(id, { switchMenu: false });
          if (r.host.context().characters?.[r.host.context().characterId]?.avatar !== book.avatar || r.host.context().groupId) throw new Error('酒馆未完成角色切换，请稍后重试。');
          if (r.host.context().chatId !== book.chatFile) await open(book.chatFile);
        }
        await r.chatDataLoading;
        if (r.chatKey !== book.bookKey || this.signal.aborted) throw new Error('当前聊天与书架记录不一致，已停止跳转。');
      } else dialog.close();
      const progress = r.state.records[book.bookKey];
      const id = progress?.id ?? book.currentId;
      if (id == null) return;
      cancelAnimationFrame(r.restoreFrame);
      await r.jump(id, progress?.ratio ?? book.ratio ?? 0);
    } catch (error) {
      if (!dialog.signal.aborted && dialog.report) dialog.report(error.message);
      else r.notice(error.message || '书架续读失败');
    }
    finally { this.openingBook = false; if (this.library && !r.getChatKey() && !this.home) this.syncLibraryPage(); }
  }
  openShelf(tab = '书架') {
    if (!this.library) return this.openSavedShelf();
    if (this.home) { this.home.navigate?.(tab); return this.home; }
    if (!this.toolsOpen()) this.expandTools(false);
    this.home = openLibraryHome(this, tab);    if (this.home.page) this.syncHomeTools();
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
    return openBookshelfDialog({ signal: this.session.signal, loadStats, onUndo: (text, undo) => this.reader.offerUndo?.(text, undo), onToast: text => this.reader.notice(text), onAddCurrent: () => this.syncShelf(true), onRemoved: book => { if (book.bookKey === this.reader.chatKey) this.shelfSignature = JSON.stringify([book.bookKey, this.reader.record().id, Math.floor((this.reader.record().ratio || 0)*10), this.reader.host.context().chat?.length]); }, onOpenBook: (book, dialog) => this.openBook(book, dialog) });
  }
  async openLore() {
    if (!this.reader.chatKey) return this.reader.notice('请先打开聊天。');
    const key = this.reader.chatKey, session = this.session;
    await this.reloadLore(); if (session.signal.aborted || this.signal.aborted || this.reader.chatKey !== key) return;
    openLoreEditor({ bookKey: this.reader.chatKey, entries: this.entries, signal: this.session.signal, onChanged: () => this.reloadLore().catch(error => this.reader.notice(error.message)), onToast: text => this.reader.notice(text) });
  }
  openReplacer() { if (!this.reader.chatKey) return this.reader.notice('请先打开聊天。'); openReplacerDialog({ bookKey: this.reader.chatKey, signal: this.session.signal, onChanged: () => this.refresh(), onToast: text => this.reader.notice(text) }); }
}
