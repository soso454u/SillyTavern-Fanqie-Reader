/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { COMMENT_VIBES } from './config.js';
import { parseGeneratedCommentsJson, storeGeneratedChapterComments } from './para-comments.js';

// 只处理本插件在当前正文请求中生成的带随机标识的末尾评论块；不扫描或改写历史。
export class ReaderCommentHook {
  constructor(reader, signal) {
    this.reader = reader; this.pending = new Map(); this.ready = new Map(); this.type = null;
    const guard = callback => (...args) => { try { return callback(...args); } catch { reader.notice('段评钩子处理失败，正文生成继续；本次未追加段评请求。'); } };
    reader.onNative('GENERATION_STARTED', (type, options, dryRun) => {
      this.type = !dryRun && !['quiet', 'impersonate'].includes(type) ? type || 'normal' : null;
      this.pending.clear(); this.ready.clear();
    });
    reader.onNative('GENERATE_AFTER_DATA', guard((data, dryRun) => this.inject(data, dryRun)));
    reader.onNative('MESSAGE_RECEIVED', guard((id, type) => this.extract(id, type)));
    reader.onNative('CHARACTER_MESSAGE_RENDERED', guard(id => this.save(id)));
    // 流式生成会先结束 UI，再发送 MESSAGE_RECEIVED；保留本次标识供随后提取。
    reader.onNative('GENERATION_ENDED', () => { this.type = null; });
    reader.onNative('GENERATION_STOPPED', () => { this.type = null; this.pending.clear(); this.ready.clear(); });
    reader.onNative('CHAT_CHANGED', () => { this.type = null; this.pending.clear(); this.ready.clear(); });
    signal.addEventListener('abort', () => { this.type = null; this.pending.clear(); this.ready.clear(); }, { once: true });
  }
  inject(data, dryRun) {
    const r = this.reader, s = r.state;
    if (dryRun || !this.type || !r.active || !s.enableParaComments || s.commentApiMode !== 'main-hook' || !r.chatKey || data?.cache_memory_internal) return;
    const key = Array.isArray(data?.prompt) || typeof data?.prompt === 'string' ? 'prompt' : Array.isArray(data?.messages) ? 'messages' : null;
    if (!key) { r.notice('当前接口未提供可适配的正文请求，未注入段评指令。'); return; }
    if (typeof r.host.core?.updateMessageBlock !== 'function') { r.notice('当前酒馆缺少安全的正文重绘接口，未启用同请求段评。'); return; }
    const nonce = Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
    const instruction = [
      '继续按原有要求生成本次小说正文。正文完成后，额外生成虚构书友评论，不要改变正文格式。',
      s.commentCustomPrompt || COMMENT_VIBES[s.commentVibe]?.instruction || COMMENT_VIBES.mixed.instruction,
      `仅在本次回答末尾追加以下隐藏块，保留标识：<details data-fq-reader-comments="${nonce}" hidden>{JSON}</details>`,
      'JSON 格式：{"paragraphs":[{"quote":"本次正文中某个完整段落的纯文本（不含 Markdown 标记）","comments":[{"author":"虚构网名","tag":"段评","text":"简短评论","likes":0}]}],"chapterReviews":[{"author":"虚构网名","tag":"书评","text":"简短章评","likes":0}]}。',
      '最多选择 3 个正文段落，每段 2 条评论，另加 3 条章评；quote 必须精确引用本次正文。不要在小说正文中解释评论或输出段落编号。',
    ].join('\n');
    if (Array.isArray(data[key])) data[key] = [...data[key], { role: 'system', content: instruction }];
    else data[key] += `\n\n[书籍模式·本次输出要求]\n${instruction}`;
    this.pending.set(nonce, { chatKey: r.chatKey });
  }
  extract(id, type) {
    if (type === 'first_message' || !Number.isSafeInteger(Number(id))) return;
    const r = this.reader, message = r.host.context().chat?.[Number(id)];
    if (!message || message.is_user || typeof message.mes !== 'string') return;
    for (const [nonce, request] of this.pending) {
      if (request.chatKey !== r.chatKey) continue;
      const marker = `<details data-fq-reader-comments="${nonce}"`;
      const start = message.mes.lastIndexOf(marker);
      if (start < 0) continue;
      const tail = message.mes.slice(start);
      const match = tail.match(/^<details\b[^>]*>([\s\S]*?)<\/details>\s*$/);
      if (!match) continue;
      let data;
      try { data = JSON.parse(match[1].trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '')); }
      catch { r.notice('本次同请求段评格式无效，正文已保留。'); return; }
      if (!data || typeof data !== 'object') return;
      const original = message.mes, body = original.slice(0, start).trimEnd();
      if (!body.trim()) { r.notice('本次回答没有正文，未提取段评。'); return; }
      // 仅剥离本次响应中带匹配随机标识的独立末尾块，沿用宿主随后的保存时机。
      message.mes = body;
      if (Array.isArray(message.swipes) && message.swipes[message.swipe_id] === original) message.swipes[message.swipe_id] = body;
      this.pending.delete(nonce); this.ready.set(Number(id), { chatKey: r.chatKey, data });
      const node = [...r.chat.children].find(n => n.getAttribute('mesid') === String(id));
      if (node) { r.host.core.updateMessageBlock(Number(id), message); this.save(id); }
      return;
    }
  }
  save(id) {
    const r = this.reader, entry = this.ready.get(Number(id));
    if (!entry || entry.chatKey !== r.chatKey) return;
    const message = [...r.chat.children].find(n => n.getAttribute('mesid') === String(id));
    const paragraphs = [...(message?.querySelectorAll(':scope > .mes_block > .mes_text > p:not([class],[id],[style],[role],[onclick])') ?? [])].map(p => p.textContent.trim()).filter(text => text.length >= 4).slice(0, 120);
    if (!message) return;
    const matchText = text => String(text || '').replace(/\s+/g, ' ').trim();
    const rows = (Array.isArray(entry.data.paragraphs) ? entry.data.paragraphs : []).filter(row => row && typeof row.quote === 'string' && Array.isArray(row.comments)).map(row => ({ ...row, index: paragraphs.findIndex(text => matchText(text) === matchText(row.quote)) })).filter(row => row.index >= 0);
    try {
      const generated = parseGeneratedCommentsJson(JSON.stringify({ paragraphs: rows, chapterReviews: entry.data.chapterReviews }));
      storeGeneratedChapterComments({ bookKey: r.chatKey, mesId: id, paragraphs, generated });
      this.ready.delete(Number(id)); r.enhancements?.schedule();
    } catch (error) { this.ready.delete(Number(id)); r.notice(`正文已保留，段评保存失败：${error.message}`); }
  }
}
