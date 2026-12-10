/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { originalReadingText } from './text-replacer.js';
import { COMMENT_VIBES } from './config.js';
import { parseGeneratedCommentsJson, storeGeneratedChapterComments } from './para-comments.js';

// 只处理本插件在当前正文请求中生成的带随机标识的末尾评论块；不扫描或改写历史。
export class ReaderCommentHook {
  constructor(reader, signal) {
    this.reader = reader; this.pending = new Map(); this.ready = new Map(); this.type = null; this.streamDisplays = new WeakMap();
    const guard = callback => (...args) => { try { return callback(...args); } catch { reader.notice('段评钩子处理失败，正文生成继续；本次未追加段评请求。'); } };
    this.maskStreaming = guard(records => this.maskStreamRecords(records));
    reader.onNative('GENERATION_STARTED', (type, options, dryRun) => {
      this.type = !dryRun && !['quiet', 'impersonate'].includes(type) ? type || 'normal' : null;
      this.pending.clear(); this.ready.clear(); this.streamId = null; this.streamDisplays = new WeakMap();
    });
    reader.onNative('STREAM_TOKEN_RECEIVED', () => {
      if (this.pending.size && this.type) this.streamId = reader.host.context().chat.length - 1;
    });
    reader.onNative('GENERATE_AFTER_DATA', guard((data, dryRun) => this.inject(data, dryRun)));
    reader.onNative('MESSAGE_RECEIVED', guard((id, type) => this.extract(id, type)));
    reader.onNative('CHARACTER_MESSAGE_RENDERED', guard(id => this.save(id)));
    // 流式生成会先结束 UI，再发送 MESSAGE_RECEIVED；保留本次标识供随后提取。
    reader.onNative('GENERATION_ENDED', () => { this.type = null; });
    reader.onNative('GENERATION_STOPPED', guard(() => {
      this.type = null;
      if (this.streamId !== null && this.streamId !== undefined) this.extract(this.streamId);
      // 保留标识到下次生成，停止后的宿主最终重绘仍需清理。
    }));
    reader.onNative('CHAT_CHANGED', () => { this.type = null; this.pending.clear(); this.ready.clear(); });
    signal.addEventListener('abort', () => { this.type = null; this.pending.clear(); this.ready.clear(); }, { once: true });
  }
  inject(data, dryRun) {
    const r = this.reader, s = r.state;
    if (dryRun || !this.type || !r.active || !s.enableParaComments || s.commentApiMode !== 'main-hook' || !r.chatKey || data?.cache_memory_internal) return;
    const key = Array.isArray(data?.prompt) || typeof data?.prompt === 'string' ? 'prompt' : Array.isArray(data?.messages) ? 'messages' : null;
    if (!key) { r.notice('当前接口未提供可适配的正文请求，未注入段评指令。'); return; }
    if (typeof r.host.core?.updateMessageBlock !== 'function' || typeof r.host.core?.messageFormatting !== 'function') { r.notice('当前酒馆缺少安全的正文重绘接口，未启用同请求段评。'); return; }
    const nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
    const instruction = [
      '正文优先：严格遵循原有小说要求、篇幅与格式，先完整输出正文。段评是最低优先级的可选附加内容，不得为段评缩短、改写正文或提前结束情节。',
      s.commentCustomPrompt || COMMENT_VIBES[s.commentVibe]?.instruction || COMMENT_VIBES.mixed.instruction,
      `仅在本次回答末尾追加以下隐藏块，保留标识：<details data-fq-reader-comments="${nonce}" hidden>{JSON}</details>`,
      'JSON 格式：{"paragraphs":[{"quote":"本次正文中某个完整段落的纯文本（不含 Markdown 标记）","comments":[{"author":"虚构网名","tag":"段评","text":"简短评论","likes":0}]}],"chapterReviews":[{"author":"虚构网名","tag":"书评","text":"简短章评","likes":0}]}。',
      '完整正文结束后，请在上述隐藏块中选 1 至 3 段各写 1 条段评，另加 1 条章评，每条不超过 35 字；quote 必须精确引用本次正文。不要在小说正文中解释评论或输出段落编号。',
      '若预算不足、要求冲突或无法保证格式正确，完全省略段评，只返回完整正文；不得为评论预留正文额度。隐藏块不得放入 Markdown 代码围栏，评论内容只能出现在隐藏块内。',
    ].join('\n');
    if (Array.isArray(data[key])) data[key] = [...data[key], { role: 'system', content: instruction }];
    else data[key] += `\n\n[书籍模式·本次输出要求]\n${instruction}`;
    this.pending.set(nonce, { chatKey: r.chatKey });
  }
  suffix(text, nonce, partial = false) {
    const marker = `<details data-fq-reader-comments="${nonce}"`;
    // HTML 属性顺序、空白和单/双引号可变化，但随机标识必须与本次请求完全一致。
    const tags = /<details\b[^>]*>/gi;
    let start = -1;
    for (const match of text.matchAll(tags)) {
      const value = match[0].match(/\bdata-fq-reader-comments\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      if (value && (value[1] ?? value[2] ?? value[3]) === nonce) start = match.index;
    }
    if (start >= 0) return start;
    // 标准输出的开标签尚未收全时也能识别精确随机标识。
    const canonical = text.lastIndexOf(marker);
    if (canonical >= 0) return canonical;
    // 只遮住本次协议特有的标签前缀；不匹配普通 <details> 或正文里的小于号。
    if (partial) {
      const index = text.lastIndexOf('<details data-fq-reader-comments');
      if (index >= 0 && marker.startsWith(text.slice(index))) return index;
    }
    return -1;
  }
  splitBlock(text, start) {
    const closing = /<\/details\s*>/i.exec(text.slice(start));
    const end = closing ? start + closing.index + closing[0].length : text.length;
    return { body: text.slice(0, start) + text.slice(end), block: text.slice(start, end) };
  }
  validData(data) {
    const comment = item => item && typeof item === 'object' && !Array.isArray(item) && typeof item.text === 'string' && item.text.trim();
    return data && typeof data === 'object' && !Array.isArray(data)
      && Array.isArray(data.paragraphs) && Array.isArray(data.chapterReviews)
      && data.paragraphs.every(row => row && typeof row.quote === 'string' && row.quote.trim() && Array.isArray(row.comments) && row.comments.every(comment))
      && data.chapterReviews.every(comment);
  }
  maskStreamRecords(records) {
    if (!this.pending.size || this.streamId == null) return;
    const r = this.reader, node = [...r.chat.children].find(n => n.getAttribute('mesid') === String(this.streamId));
    const root = node?.querySelector('.mes_text'), message = r.host.context().chat?.[this.streamId];
    if (!root || !message || message.is_user || !records.some(record => record.target === root || root.contains(record.target))) return;
    for (const [nonce, request] of this.pending) {
      if (request.chatKey !== r.chatKey) continue;
      const start = this.suffix(message.mes, nonce, true);
      if (start < 0) continue;
      // 复用现有正文观察器，在绘制前只处理显示；流式累积文本留给宿主继续接收。
      const body = this.splitBlock(message.mes, start).body, cached = this.streamDisplays.get(root);
      const html = cached?.body === body ? cached.html : r.host.core.messageFormatting(body, message.name, message.is_system, false, this.streamId, {}, false);
      this.streamDisplays.set(root, { body, html });
      if (root.innerHTML !== html) root.innerHTML = html;
      return;
    }
  }
  extract(id, type) {
    if (type === 'first_message' || !Number.isSafeInteger(Number(id))) return;
    const r = this.reader, message = r.host.context().chat?.[Number(id)];
    if (!message || message.is_user || typeof message.mes !== 'string') return;
    for (const [nonce, request] of this.pending) {
      if (request.chatKey !== r.chatKey) continue;
      const start = this.suffix(message.mes, nonce, true);
      if (start < 0) continue;
      const { body: cleanBody, block: tail } = this.splitBlock(message.mes, start);
      const match = tail.match(/^<details\b[^>]*>([\s\S]*?)<\/details\s*>\s*$/i);
      let data;
      try { if (match) data = JSON.parse(match[1].trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '')); }
      catch { /* 已确认属于本次请求的评论后缀仍要剥离，不能留在正文或下次上下文中。 */ }
      const original = message.mes, body = cleanBody.trimEnd();
      // 仅剥离本次响应中带匹配随机标识的评论块，保留块后的正文，沿用宿主保存时机。
      message.mes = body;
      if (Array.isArray(message.swipes) && message.swipes[message.swipe_id] === original) message.swipes[message.swipe_id] = body;
      if (typeof message.extra?.display_text === 'string') {
        const displayStart = this.suffix(message.extra.display_text, nonce, true);
        if (displayStart >= 0) message.extra.display_text = this.splitBlock(message.extra.display_text, displayStart).body.trimEnd();
      }
      if (this.validData(data) && body.trim()) this.ready.set(Number(id), { chatKey: r.chatKey, data });
      else r.notice('本次段评格式无效或未完整返回，已跳过并保留正文；不会补发请求。');
      const node = [...r.chat.children].find(n => n.getAttribute('mesid') === String(id));
      if (node) { r.host.core.updateMessageBlock(Number(id), message); this.save(id); }
      return;
    }
  }
  save(id) {
    const r = this.reader, entry = this.ready.get(Number(id));
    if (!entry || entry.chatKey !== r.chatKey) return;
    const message = [...r.chat.children].find(n => n.getAttribute('mesid') === String(id));
    const paragraphs = [...(message?.querySelectorAll(':scope > .mes_block > .mes_text > p:not([class],[id],[style],[role],[onclick])') ?? [])].map(p => originalReadingText(p).trim()).filter(text => text.length >= 4).slice(0, 120);
    if (!message) return;
    const matchText = text => String(text || '').replace(/\s+/g, ' ').trim();
    const rows = entry.data.paragraphs.slice(0, 3).map(row => ({ ...row, comments: row.comments.slice(0, 1), index: paragraphs.findIndex(text => matchText(text) === matchText(row.quote)) })).filter(row => row.index >= 0);
    try {
      const generated = parseGeneratedCommentsJson(JSON.stringify({ paragraphs: rows, chapterReviews: entry.data.chapterReviews.slice(0, 1) }));
      // 无可用段评时跳过，不能用空结果清掉之前的有效评论。
      if (!Object.values(generated.paragraphs).some(list => list.length) && !generated.chapterReviews.length) {
        this.ready.delete(Number(id)); return;
      }
      storeGeneratedChapterComments({ bookKey: r.chatKey, mesId: id, paragraphs, generated });
      this.ready.delete(Number(id)); r.enhancements?.refreshComments(id);
    } catch (error) { this.ready.delete(Number(id)); r.notice(`正文已保留，段评保存失败：${error.message}`); }
  }
}
