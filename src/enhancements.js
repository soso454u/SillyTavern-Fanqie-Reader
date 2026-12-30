/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { mountChapterCommentsUI, exportCommentData } from './para-comments.js';
import { addNotebookEntry, openNotebookDialog } from './notebook.js';
import { applyDialogueTint, clearDialogueTint, prepareDialogueSpeakers } from './dialogue-tint.js';
import { perfStart, perfEnd } from './perf.js';
import { ReaderEditorial } from './editorial.js';
import { originalReadingText } from './text-replacer.js';
import { resolveExcerptBook } from './daily-excerpt.js';
import { listShelfBooks } from './bookshelf.js';
import { FocusSpotlightController } from './reading-modes.js';

const commentSecretKey = 'fanqie_reader_comment_api_key';
export function loadCommentApiKey() {
  try { return localStorage.getItem(commentSecretKey) || ''; } catch { return ''; }
}
export function saveCommentApiKey(value) {
  if (value) localStorage.setItem(commentSecretKey, value.trim());
  else localStorage.removeItem(commentSecretKey);
}

// 章头和正文可能共用一个容器。只给紧随卡片或空行的正文补空白，不包裹正文或改写消息。
function indentAfterCards(scope) {
  const root = '#chat > .mes > .mes_block > .mes_text';
  const starts = scope.querySelectorAll(
    `${root} > :is(div, section, article, header, details, iframe, pre), ` +
    `${root} > p:not([class], [id], [style], [role], [onclick]) > :is(iframe, style, span[style]:first-child, br:first-child)`
  );
  const blank = node => node.nodeType === Node.COMMENT_NODE ||
    (node.nodeType === Node.TEXT_NODE && !/[^ \t\r\n]/.test(node.data));
  for (const card of starts) {
    // :first-child 不计文本节点，排除普通段落中途的手动换行。
    if (card.tagName === 'BR' && card.previousSibling && !blank(card.previousSibling)) continue;
    if (card.tagName === 'SPAN' && card.style.display !== 'block') continue;
    let node = card.nextSibling;
    while (node && (node.nodeName === 'BR' || blank(node))) node = node.nextSibling;
    if (!node || (node.nodeType !== Node.TEXT_NODE && !node.matches?.('q, em, strong, b, i, [data-fq-dialogue]'))) continue;
    if (/^[ \t\r\n]*[\u3000\u00a0]/.test(node.textContent)) continue;
    const spacer = document.createElement('span');
    spacer.className = 'fq-prose-indent';
    spacer.setAttribute('aria-hidden', 'true');
    node.before(spacer);
  }
}

// 复用原有消息观察器及帧合并，不增加全聊天轮询或另一套滚屏器。
export class ReaderEnhancements {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal; this.mounts = new Map(); this.tintCache = new WeakMap();
    this.editorial = new ReaderEditorial(reader, signal);
    this.spotlight = new FocusSpotlightController(() => reader.chat, () => reader.getMessages());
    signal.addEventListener('abort', () => this.dispose(), { once: true });
  }
  saveSelection(selected, kind = 'highlight', note = '') {
    const reader = this.reader, context = reader.host.context();
    if (!reader.chatKey) return reader.notice('请先打开一个聊天。');
    const character = context.groups?.find(g => String(g.id) === String(context.groupId))?.name || context.characters?.[context.characterId]?.name || '未命名故事';
    try {
      if (addNotebookEntry({ bookKey: reader.chatKey, bookTitle: character, character, mesId: selected.id, text: selected.quote, kind, note })) reader.notice('已收进名场面手账本。');
    } catch (error) { reader.notice(error.message); }
  }
  openNotebook() {
    const reader = this.reader, bookKey = reader.chatKey;
    const context = reader.host.context();
    const sources = { books: listShelfBooks(), characters: context.characters ?? [], groups: context.groups ?? [] };
    const books = new Map();
    openNotebookDialog({
      signal: this.session?.signal ?? this.signal, onToast: text => reader.notice(text),
      resolveBook: item => {
        if (!books.has(item.bookKey)) books.set(item.bookKey, resolveExcerptBook(item.bookKey, sources).book);
        return books.get(item.bookKey);
      },
      onOpen: (item, dialog) => this.editorial.openNotebookEntry(item, dialog),
      onShare: item => this.editorial.shareExcerpt(item),
      onUndo: (text, undo) => reader.offerUndo?.(text, undo),
      getChapter: () => {
        const context = reader.host.context();
        if (!bookKey || reader.chatKey !== bookKey || reader.getChatKey(context) !== bookKey) throw new Error('请先打开要整理的聊天。');
        if (reader.chatDataPendingKey === bookKey) throw new Error('正在读取本书的摘录，请稍后重试。');
        const id = reader.tocVisible() ? reader.directoryAnchor : reader.anchor(.5)?.id;
        if (!Number.isSafeInteger(id) || id < 0 || !context.chat?.[id]) throw new Error('未定位到当前章节，请回到正文后重试。');
        return { bookKey, id, story: reader.annotations.story(), record: reader.record(), marks: reader.annotations.marks() };
      },
    });
  }
  reset() {
    cancelAnimationFrame(this.frame); this.frame = 0; this.changedMessages = null;
    this.session?.abort(); this.session = new AbortController(); this.editorial?.reset();
    if (this.indentEnabled) this.clearIndents();
    if (this.tintEnabled) clearDialogueTint(this.reader.chat);
    this.tintCache = new WeakMap();
    this.commentsEnabled = this.tintEnabled = false;
    const hadComments = this.mounts.size > 0;
    for (const ctx of this.mounts.values()) ctx.cleanup?.();
    this.mounts.clear();
    if (hadComments && this.reader.active && !this.signal.aborted) this.reader.queueLayout(true);
    this.spotlight.dispose();
    document.getElementById('fq-para-drawer-backdrop')?.remove();
    document.getElementById('fq-notebook-backdrop')?.remove();
    this.chatKey = this.reader.chatKey;
  }
  schedule(messages = null) {
    if (this.signal.aborted || this.reader.firstLayoutPending) return;
    // 帧内合并局部变化。结构、设置或聊天切换的全量同步优先。
    if (this.frame) {
      if (!messages) this.changedMessages = null;
      else if (this.changedMessages) for (const message of messages) this.changedMessages.add(message);
      return;
    }
    this.changedMessages = messages;
    this.frame = requestAnimationFrame(() => {
      const changed = this.changedMessages;
      this.frame = 0; this.changedMessages = null;
      if (this.reader.firstLayoutPending) return;
      const started = perfStart();
      try { this.sync(changed); } finally { perfEnd('chat.enhancements', started); }
    });
  }
  clearIndents() {
    this.reader.chat.querySelectorAll('.fq-prose-indent').forEach(node => node.remove());
    this.indentEnabled = false;
  }
  sync(changedMessages = null) {
    const reader = this.reader, state = reader.state;
    if (this.signal.aborted || !reader.active) return;
    if (this.chatKey !== reader.chatKey || !this.session) { this.reset(); changedMessages = null; }
    const enabled = state.enableParaComments && !!reader.chatKey;
    const tint = state.dialogueTint && !reader.isGenerating;
    // 先卸载旧段评，再恢复本轮词典和词条，避免关闭段评时一并清掉正文装饰。
    if (!enabled && this.commentsEnabled) { this.reset(); changedMessages = null; }
    this.commentsEnabled = enabled;
    if (state.indent !== 'two') {
      if (this.indentEnabled) this.clearIndents();
    } else if (!reader.isGenerating) {
      if (changedMessages && this.indentEnabled) {
        for (const message of changedMessages) indentAfterCards(message);
      } else indentAfterCards(reader.chat);
      this.indentEnabled = true;
    }
    this.editorial.sync(changedMessages);
    this.spotlight.setEnabled(state.focusSpotlight && !reader.isGenerating && !reader.editingMessage && !reader.pager?.active(), changedMessages);
    if (!tint && this.tintEnabled) {
      clearDialogueTint(reader.chat);
      this.tintCache = new WeakMap();
    }
    this.tintEnabled = tint;
    if (reader.isGenerating || (!enabled && !tint)) return;
    const context = reader.host.context();
    if (tint) {
      const speakers = prepareDialogueSpeakers([context.name1, context.name2, ...(context.chat ?? []).slice(-200).map(m => m?.name)]);
      if (speakers.length !== this.speakers?.length || speakers.some((name, i) => name !== this.speakers[i])) {
        this.speakers = speakers;
        this.tintCache = new WeakMap();
        changedMessages = null;
      }
    }
    const nodes = changedMessages ?? reader.getMessages();
    if (!changedMessages && this.mounts.size) {
      const present = new Set(nodes);
      for (const [message, ctx] of this.mounts) if (!present.has(message)) { ctx.cleanup?.(); this.mounts.delete(message); }
    }
    let changed = false, chapters;
    for (const message of nodes) {
      const editing = !!message.querySelector('.edit_textarea');
      const text = message.querySelector(':scope > .mes_block > .mes_text');
      const id = message.getAttribute('mesid');
      if (tint && !editing && text) {
        const rawMes = context.chat?.[Number(id)]?.mes;
        const cachedTint = this.tintCache.get(text);
        if (!cachedTint || cachedTint.rawMes !== rawMes || cachedTint.childCount !== text.childElementCount || changedMessages) {
          applyDialogueTint(message, { sortedSpeakers: this.speakers });
          this.tintCache.set(text, { rawMes, childCount: text.childElementCount });
        }
      }
      if (!enabled) continue;
      const old = this.mounts.get(message);
      if (!text || editing || message.getAttribute('is_system') === 'true') {
        if (old) { old.cleanup?.(); this.mounts.delete(message); changed = true; }
        continue;
      }
      // 内容未变时保留输入草稿、焦点、按钮和请求状态；流式生成期间不挂载。
      const signature = originalReadingText(text);
      const paragraphs = [...text.querySelectorAll(':scope > p')];
      if (old?.apiMode === state.commentApiMode && old?.text === text && old.mesId === id && old.signature === signature && paragraphs.length === old.paragraphs.length && paragraphs.every((p, i) => p === old.paragraphs[i]) && text.nextElementSibling?.classList.contains('fq-chapter-reviews')) continue;
      old?.cleanup?.();
      const ctx = { apiMode: state.commentApiMode, bookKey: reader.chatKey, mesId: id, signature, paragraphs, text,
        signal: this.session.signal,
        getApiConfig: () => ({ getContext: () => reader.host.context(), mode: reader.state.commentApiMode, baseUrl: reader.state.commentApiBaseUrl, model: reader.state.commentApiModel, apiKey: loadCommentApiKey(), vibe: reader.state.commentVibe, customPrompt: reader.state.commentCustomPrompt }),
        isCurrent: () => this.mounts.get(message) === ctx && reader.chatKey === ctx.bookKey && reader.state.enableParaComments && !this.signal.aborted && message.isConnected && message.getAttribute('mesid') === id && !message.querySelector('.edit_textarea'),
        isGenerating: () => reader.isGenerating || this.aiPending,
        onGenerating: value => { this.aiPending = value; },
        onToast: text => reader.notice(text), onLayout: () => reader.queueLayout(true),
        onSave: comment => this.saveSelection({ id: Number(id), quote: comment.text }, 'comment', `书友：${comment.author}`),
      };
      // 只在当前同步批次共用快照。之后单层刷新仍读取最新段评。
      chapters ??= exportCommentData();
      this.mounts.set(message, ctx); mountChapterCommentsUI(text, ctx, chapters); changed = true;
    }
    if (changed) reader.queueLayout(true);
  }
  refreshComments(id) {
    // 评论数据变化不一定改变正文；只使对应楼层失效，保留其他楼层及输入草稿。
    for (const [message, ctx] of this.mounts) if (ctx.mesId === String(id)) {
      ctx.cleanup?.(); this.mounts.delete(message);
    }
    this.schedule();
  }
  dispose() {
    this.reset(); this.session?.abort();
  }
}
