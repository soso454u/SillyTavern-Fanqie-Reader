/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { originalReadingText } from './text-replacer.js';
import { fitReaderOverlay, bindReaderModal, dismissOverlay } from './ui.js';

/**
 * Fanqie Reader v2.2 补丁模块：番茄灵魂「段评 + 章节热评」（支持私人手写 + AI 自动生成）
 * - 支持两种 API 模式：
 *   1. 'st-quiet'：复用酒馆当前主 API（SillyTavern.getContext().generateQuietPrompt），零配置开箱即用
 *   2. 'openai'  ：自定义独立 OpenAI 兼容接口（Base URL + API Key + Model），适合挂便宜快速的小模型刷段评
 * - 数据按 bookKey + mesId 持久化到 localStorage，二刷不重复消耗 token
 * - 私人段评与 AI 读者段评共存，支持点赞、回复、删除、重生成，并可导出给分享图模块使用
 */

import { COMMENT_VIBES } from './config.js';
import { generateCommentText } from './comment-api.js';

let closeParagraphDrawer = null;
const STORAGE_KEY = 'fq_v22_comments_v1';
const MAX_STORED_CHAPTERS = 120;

export const READER_VIBE_PRESETS = COMMENT_VIBES;

function loadStore() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && parsed.chapters && typeof parsed.chapters === 'object' && !Array.isArray(parsed.chapters) ? parsed : { chapters: {} };
    } catch {
        return { chapters: {} };
    }
}

function commentChapterFlags(entry) {
    let hasUser = false, hasLiked = false;
    const scan = rows => {
        if (!Array.isArray(rows)) return;
        for (const row of rows) {
            if (row?.isUser === true) hasUser = true;
            if (row?.liked === true) hasLiked = true;
            if (hasUser && hasLiked) return;
        }
    };
    scan(entry?.chapterReviews);
    if (entry?.paragraphs && typeof entry.paragraphs === 'object') {
        for (const rows of Object.values(entry.paragraphs)) {
            scan(rows);
            if (hasUser && hasLiked) break;
        }
    }
    return { hasUser, hasLiked };
}

export function pruneCommentChapters(chapters, max = MAX_STORED_CHAPTERS, protectedKey = '') {
    if (!chapters || typeof chapters !== 'object') return 0;
    const keys = Object.keys(chapters);
    let excess = keys.length - max;
    if (excess <= 0) return 0;
    const candidates = [];
    for (const key of keys) {
        if (key === protectedKey) continue;
        const entry = chapters[key];
        const { hasUser, hasLiked } = commentChapterFlags(entry);
        // 手写段评绝不自动淘汰。
        if (hasUser) continue;
        candidates.push({ key, tier: hasLiked ? 1 : 0, updatedAt: Number(entry?.updatedAt) || 0 });
    }
    candidates.sort((a, b) => a.tier - b.tier || a.updatedAt - b.updatedAt);
    let removed = 0;
    for (const item of candidates) {
        if (excess <= 0) break;
        delete chapters[item.key];
        excess--; removed++;
    }
    return removed;
}

function saveStore(store) {
    try {
        if (Object.keys(store.chapters).length > MAX_STORED_CHAPTERS) throw new Error('手写段评已达 120 章，请先备份并整理。');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
        throw new Error(error?.message || '段评保存失败：本机存储空间不足或不可用。');
    }
}

export function exportCommentData() { return loadStore().chapters; }

function normalizeCommentRows(rows) {
    return Array.isArray(rows) ? rows.filter(row => row && typeof row.id === 'string' && typeof row.text === 'string').slice(0, 200).map(row => ({
        id: row.id.slice(0, 100), text: row.text.slice(0, 2000), author: String(row.author || '书友').slice(0, 40), tag: String(row.tag || '段评').slice(0, 40),
        likes: Math.max(0, Math.min(9999, Number(row.likes) || 0)), liked: row.liked === true, isUser: row.isUser === true, createdAt: Number(row.createdAt) || 0,
    })) : [];
}

export function importCommentData(chapters) {
    if (!chapters || typeof chapters !== 'object' || Array.isArray(chapters)) return;
    const store = loadStore();
    const merge = (incoming, existing) => [...new Map([...normalizeCommentRows(incoming), ...normalizeCommentRows(existing)].map(row => [row.id, row])).values()];
    for (const [key, entry] of Object.entries(chapters)) {
        if (!key.includes('::') || key.length > 700 || !entry || typeof entry !== 'object') continue;
        const existing = Object.hasOwn(store.chapters, key) ? store.chapters[key] : {};
        const paragraphs = { ...(existing.paragraphs || {}) };
        for (const [paraKey, rows] of Object.entries(entry.paragraphs || {})) {
            if (!/^(p_\d+_[a-z0-9]+|\d+)$/.test(paraKey)) continue;
            paragraphs[paraKey] = merge(rows, paragraphs[paraKey]);
        }
        if (Object.values(paragraphs).some(rows => rows.length > 200)) throw new Error('导入后的单段评论超过 200 条。');
        const chapterReviews = merge(entry.chapterReviews, existing.chapterReviews);
        if (chapterReviews.length > 200) throw new Error('导入后的单章评论超过 200 条。');
        store.chapters[key] = { paragraphs, chapterReviews, updatedAt: Date.now() };
    }
    pruneCommentChapters(store.chapters, MAX_STORED_CHAPTERS);
    saveStore(store);
}

function makeChapterKey(bookKey, mesId) {
    return `${bookKey || 'default'}::${mesId}`;
}

function makeId(prefix = 'c') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * 读取指定章节的段评与章末评论数据
 * @param {string} bookKey
 * @param {number | string} mesId
 * @returns {{ paragraphs: Record<string, Array<object>>, chapterReviews: Array<object>, updatedAt: number }}
 */
export function getChapterComments(bookKey, mesId, chapters = exportCommentData()) {
    const entry = chapters[makeChapterKey(bookKey, mesId)];
    if (!entry) {
        return { paragraphs: {}, chapterReviews: [], updatedAt: 0 };
    }
    return {
        paragraphs: Object.fromEntries(Object.entries(entry.paragraphs || {}).filter(([key]) => /^(p_\d+_[a-z0-9]+|\d+)$/.test(key)).map(([key, rows]) => [key, normalizeCommentRows(rows)])),
        chapterReviews: normalizeCommentRows(entry.chapterReviews),
        updatedAt: entry.updatedAt || 0,
    };
}

/**
 * 保存指定章节的段评与章末评论数据
 */
export function setChapterComments(bookKey, mesId, data) {
    const store = loadStore();
    store.chapters = store.chapters || {};
    const key = makeChapterKey(bookKey, mesId);
    if (!data.chapterReviews?.length && !Object.values(data.paragraphs || {}).some(rows => rows?.length)) {
        delete store.chapters[key]; saveStore(store); return;
    }
    if ((data.chapterReviews?.length || 0) > 200 || Object.values(data.paragraphs || {}).some(rows => rows?.length > 200)) throw new Error('单段或单章评论超过 200 条，请先整理。');
    store.chapters[key] = {
        paragraphs: data.paragraphs || {},
        chapterReviews: Array.isArray(data.chapterReviews) ? data.chapterReviews : [],
        updatedAt: Date.now(),
    };
    pruneCommentChapters(store.chapters, MAX_STORED_CHAPTERS, key);
    saveStore(store);
}

/**
 * 添加一条用户手写段评
 */
export function addUserParagraphComment(bookKey, mesId, paraIndex, text, authorName = '我') {
    const clean = String(text || '').trim().slice(0, 2000);
    if (!clean) return null;
    const data = getChapterComments(bookKey, mesId);
    const key = String(paraIndex);
    data.paragraphs[key] = data.paragraphs[key] || [];
    const comment = {
        id: makeId('up'),
        author: authorName,
        tag: '我的段评',
        text: clean,
        likes: 0,
        liked: false,
        isUser: true,
        createdAt: Date.now(),
    };
    if (data.paragraphs[key].length >= 200) throw new Error('本段评论已达 200 条，请先整理。');
    data.paragraphs[key].unshift(comment);
    setChapterComments(bookKey, mesId, data);
    return comment;
}

/**
 * 添加一条用户手写章节评论
 */
export function addUserChapterReview(bookKey, mesId, text, authorName = '我') {
    const clean = String(text || '').trim().slice(0, 2000);
    if (!clean) return null;
    const data = getChapterComments(bookKey, mesId);
    const review = {
        id: makeId('ur'),
        author: authorName,
        tag: '我的书评',
        text: clean,
        likes: 0,
        liked: false,
        isUser: true,
        createdAt: Date.now(),
    };
    if (data.chapterReviews.length >= 200) throw new Error('本章评论已达 200 条，请先整理。');
    data.chapterReviews.unshift(review);
    setChapterComments(bookKey, mesId, data);
    return review;
}

/**
 * 点赞/取消点赞某条段评或章评
 */
export function toggleCommentLike(bookKey, mesId, commentId, paraIndex = null) {
    const data = getChapterComments(bookKey, mesId);
    const list = paraIndex === null
        ? data.chapterReviews
        : (data.paragraphs[String(paraIndex)] || []);
    const target = list.find((c) => c.id === commentId);
    if (!target) return null;
    target.liked = !target.liked;
    target.likes = Math.max(0, (Number(target.likes) || 0) + (target.liked ? 1 : -1));
    setChapterComments(bookKey, mesId, data);
    return target;
}

/**
 * 删除某条段评或章评
 */
export function deleteComment(bookKey, mesId, commentId, paraIndex = null) {
    const data = getChapterComments(bookKey, mesId);
    if (paraIndex === null) {
        data.chapterReviews = data.chapterReviews.filter((c) => c.id !== commentId);
    } else {
        const key = String(paraIndex);
        data.paragraphs[key] = (data.paragraphs[key] || []).filter((c) => c.id !== commentId);
    }
    setChapterComments(bookKey, mesId, data);
}

/**
 * 提取某章节的热门段评（供分享卡片模块引用）
 */
export function getTopCommentsForShare(bookKey, mesId, limit = 3) {
    const data = getChapterComments(bookKey, mesId);
    const all = [];
    for (const [pIdx, list] of Object.entries(data.paragraphs)) {
        for (const c of list) {
            all.push({ ...c, paragraphKey: pIdx, paraIndex: /^\d+$/.test(pIdx) ? Number(pIdx) : null });
        }
    }
    all.sort((a, b) => (b.isUser ? 1 : 0) - (a.isUser ? 1 : 0) || (b.likes || 0) - (a.likes || 0));
    return all.slice(0, limit);
}

/**
 * 构造发送给 LLM 的结构化 JSON 提示词
 * @param {string[]} paragraphs 章节段落数组
 * @param {object} options
 */
export function commentParagraphKey(text) {
    let hash = 2166136261;
    for (const char of String(text)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
    return `p_${String(text).length}_${hash.toString(36)}`;
}

export function buildCommentPrompt(paragraphs, options = {}) {
    const {
        vibe = 'mixed',
        customPrompt = '',
        maxParaTargets = 6,
        chapterReviewCount = 4,
    } = options;

    const vibeDesc = customPrompt?.trim()
        || READER_VIBE_PRESETS[vibe]?.instruction
        || READER_VIBE_PRESETS.mixed.instruction;

    const numbered = paragraphs
        .map((p, idx) => `[P${idx}] ${p.slice(0, 260)}`)
        .join('\n');

    return [
        '你是一个小说社区读者评论生成器。请根据下面给出的小说章节段落，生成“段评”和“章末热评”。',
        `读者风格要求：${vibeDesc}`,
        `数量要求：挑选最有看点的最多 ${maxParaTargets} 个段落索引（0-based），每个段落给 2~3 条简短段评（每条 8~45 字）；另外在章末生成 ${chapterReviewCount} 条章节评论（每条 20~90 字）。`,
        '严格只输出合法 JSON，不要包含 Markdown 代码块或任何解释文字，格式如下：',
        '{"paragraphs":[{"index":0,"comments":[{"author":"网名","tag":"嗑学家","text":"评论内容","likes":128}]}],"chapterReviews":[{"author":"网名","tag":"热评","text":"章节评论内容","likes":356}]}',
        '章节正文如下：',
        numbered,
    ].join('\n\n');
}

/**
 * 容错解析 LLM 返回的 JSON（自动剥离 ```json 代码块与前后杂文）
 */
export function parseGeneratedCommentsJson(rawText = '') {
    const stripped = String(rawText || '')
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();

    const firstBrace = stripped.indexOf('{');
    const lastBrace = stripped.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) {
        throw new Error('模型未返回有效的 JSON 格式');
    }

    const parsed = JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
    const paragraphs = {};
    if (Array.isArray(parsed.paragraphs)) {
        for (const item of parsed.paragraphs.slice(0, 6)) {
            const idx = Number(item?.index);
            if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(item.comments)) continue;
            paragraphs[String(idx)] = item.comments.slice(0, 3)
                .filter((c) => c && typeof c.text === 'string' && c.text.trim())
                .map((c) => ({
                    id: makeId('ai_p'),
                    author: String(c.author || '番茄书友').slice(0, 16),
                    tag: String(c.tag || '段评').slice(0, 8),
                    text: c.text.trim().slice(0, 500),
                    likes: Math.max(1, Math.min(9999, Number(c.likes) || Math.floor(Math.random() * 180 + 12))),
                    liked: false,
                    isUser: false,
                    createdAt: Date.now(),
                }));
        }
    }

    const chapterReviews = Array.isArray(parsed.chapterReviews)
        ? parsed.chapterReviews.slice(0, 8)
            .filter((r) => r && typeof r.text === 'string' && r.text.trim())
            .map((r) => ({
                id: makeId('ai_r'),
                author: String(r.author || '追更书友').slice(0, 16),
                tag: String(r.tag || '热评').slice(0, 8),
                text: r.text.trim().slice(0, 1000),
                likes: Math.max(1, Math.min(9999, Number(r.likes) || Math.floor(Math.random() * 400 + 25))),
                liked: false,
                isUser: false,
                createdAt: Date.now(),
            }))
        : [];

    return { paragraphs, chapterReviews };
}

/**
 * 调用 API 生成本章 AI 段评与章节热评，并与已有用户手写评论合并后写入缓存
 *
 * @param {object} params
 * @param {string} params.bookKey
 * @param {number | string} params.mesId
 * @param {string[]} params.paragraphs         当前章节段落纯文本数组
 * @param {object} params.apiConfig            { mode: 'st-quiet' | 'openai', baseUrl, apiKey, model, vibe, customPrompt }
 * @param {boolean} [params.replaceOldAi=true] 是否替换旧的 AI 评论（始终保留用户自己写的评论）
 */
export async function generateChapterAiComments({
    bookKey,
    mesId,
    paragraphs,
    apiConfig = {},
    replaceOldAi = true,
    signal,
    isCurrent = () => true,
}) {
    if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
        throw new Error('当前章节没有可评论的正文段落');
    }

    paragraphs = paragraphs.slice(0, 120);
    const prompt = buildCommentPrompt(paragraphs, {
        vibe: apiConfig.vibe || 'mixed',
        customPrompt: apiConfig.customPrompt || '',
    });

    const rawOutput = await generateCommentText(apiConfig, prompt, signal);

    if (signal?.aborted || !isCurrent()) throw new Error('章节已变化或段评已关闭，本次结果未保存。');
    return storeGeneratedChapterComments({ bookKey, mesId, paragraphs, generated: parseGeneratedCommentsJson(rawOutput), replaceOldAi });
}

export function storeGeneratedChapterComments({ bookKey, mesId, paragraphs, generated, replaceOldAi = true }) {
    generated.paragraphs = Object.fromEntries(Object.entries(generated.paragraphs).filter(([idx]) => Number(idx) < paragraphs.length).map(([idx, rows]) => [commentParagraphKey(paragraphs[Number(idx)]), rows]));
    const existing = getChapterComments(bookKey, mesId);

    // 合并：永远保留用户自己手写的段评与章评
    const mergedParagraphs = {};
    const allKeys = new Set([
        ...Object.keys(existing.paragraphs),
        ...Object.keys(generated.paragraphs),
    ]);

    for (const key of allKeys) {
        const prevList = existing.paragraphs[key] || [];
        const kept = replaceOldAi ? prevList.filter((c) => c.isUser) : prevList;
        const added = generated.paragraphs[key] || [];
        const combined = [...kept, ...added];
        if (combined.length > 0) mergedParagraphs[key] = combined;
    }

    const keptReviews = replaceOldAi
        ? existing.chapterReviews.filter((r) => r.isUser)
        : existing.chapterReviews;
    const mergedReviews = [...keptReviews, ...generated.chapterReviews];

    const finalData = {
        paragraphs: mergedParagraphs,
        chapterReviews: mergedReviews,
    };
    setChapterComments(bookKey, mesId, finalData);
    return finalData;
}

/**
 * 为某个楼层 DOM 注入「段尾评论气泡」与「章末热评区」
 *
 * @param {HTMLElement} mesTextEl   楼层正文容器 (.mes_text)
 * @param {object} ctx
 * @param {string} ctx.bookKey
 * @param {number | string} ctx.mesId
 * @param {() => object} ctx.getApiConfig
 * @param {(msg: string) => void} [ctx.onToast]
 */
export function mountChapterCommentsUI(mesTextEl, ctx, chapters) {
    if (!mesTextEl) return;
    const { bookKey, mesId, getApiConfig, onToast = () => {}, signal, isCurrent = () => true, onSave } = ctx;
    if (signal?.aborted || !isCurrent()) return;
    ctx.cleanup?.();

    // 清理旧挂载，支持重复刷新
    mesTextEl.querySelectorAll('.fq-para-bubble, .fq-chapter-reviews').forEach((el) => el.remove());

    const pEls = Array.from(mesTextEl.querySelectorAll(':scope > p:not([class], [id], [role], [onclick])'))
        .filter((p) => (!p.hasAttribute('style') || p.dataset.fqDialogueTint) && !p.querySelector('button:not(.fq-para-bubble),a,input,textarea,iframe,details,canvas,table,pre,img,video,audio,[onclick],[role]') && originalReadingText(p).trim().length >= 4).slice(0, 120);
    const paraTexts = pEls.map(p => originalReadingText(p).trim());
    const badges = []; let mountedSection;
    ctx.cleanup = () => { badges.forEach(b => b.remove()); mountedSection?.remove(); };
    const refresh = () => { if (!signal?.aborted && isCurrent()) { mountChapterCommentsUI(mesTextEl, ctx); ctx.onLayout?.(); } };

    const data = getChapterComments(bookKey, mesId, chapters);

    // 1. 段尾评论气泡
    pEls.forEach((pEl, idx) => {
        const key = commentParagraphKey(paraTexts[idx]);
        const list = data.paragraphs[key] || [];
        const badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'fq-para-bubble' + (list.length > 0 ? ' has-comments' : '');
        badge.dataset.paraIndex = key;
        badge.dataset.count = list.length > 0 ? String(list.length) : '';
        badge.setAttribute('aria-label', `第 ${idx + 1} 段评论 ${list.length} 条`);
        badge.title = list.length > 0 ? `查看本段 ${list.length} 条段评` : '写一条段评';

        badge.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openParagraphDrawer({
                bookKey,
                mesId,
                paraIndex: key,
                paraExcerpt: (pEl.textContent || '').trim().slice(0, 80),
                onChanged: refresh, onToast, signal, onSave,
            });
        });
        pEl.appendChild(badge); badges.push(badge);
    });

    // 2. 章末热评区
    const section = document.createElement('section');
    section.className = 'fq-chapter-reviews';
    section.dataset.fqIgnoreCopy = '1';
    mountedSection = section;

    const header = document.createElement('div');
    header.className = 'fq-cr-header';

    const title = document.createElement('span');
    title.className = 'fq-cr-title';
    title.textContent = `本章讨论 · ${data.chapterReviews.length}`;

    const aiBtn = document.createElement('button');
    aiBtn.type = 'button';
    aiBtn.className = 'fq-cr-ai-btn';
    aiBtn.disabled = Boolean(ctx.pending);
    aiBtn.textContent = data.chapterReviews.length > 0 ? '换一批书友' : '邀请 AI 书友';
    if (getApiConfig?.().mode === 'main-hook') { aiBtn.disabled = true; aiBtn.textContent = '随正文生成'; }
    aiBtn.addEventListener('click', async () => {
        if (ctx.pending || !isCurrent()) return;
        ctx.pending = true;
        aiBtn.disabled = true;
        const oldLabel = aiBtn.textContent;
        aiBtn.textContent = '书友正在赶来…';
        try {
            if (ctx.isGenerating?.()) throw new Error('请等待聊天生成结束再生成段评。');
            ctx.onGenerating?.(true);
            await generateChapterAiComments({
                bookKey,
                mesId,
                paragraphs: paraTexts,
                apiConfig: getApiConfig?.() || {},
                replaceOldAi: true, signal,
                isCurrent: () => isCurrent() && paraTexts.every((text, i) => pEls[i]?.isConnected && pEls[i].textContent.trim() === text),
            });
            ctx.pending = false;
            onToast('本章段评与热评已生成');
            refresh();
        } catch (err) {
            onToast(err?.message || '生成评论失败');
        } finally {
            ctx.onGenerating?.(false); ctx.pending = false; aiBtn.disabled = false; aiBtn.textContent = oldLabel;
        }
    });

    header.append(title, aiBtn);
    section.appendChild(header);

    const listEl = document.createElement('div');
    listEl.className = 'fq-cr-list';
    if (data.chapterReviews.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'fq-cr-empty';
        empty.textContent = '还没有章评，可以自己写一条，或点右上角让 AI 书友来聊聊这一章。';
        listEl.appendChild(empty);
    } else {
        for (const review of data.chapterReviews.slice(0, 3)) {
            listEl.appendChild(renderCommentItem(review, {
                onLike: () => {
                    toggleCommentLike(bookKey, mesId, review.id, null);
                    refresh();
                },
                onDelete: () => {
                    deleteComment(bookKey, mesId, review.id, null);
                    refresh();
                },
                onSave: () => onSave?.(review),
                onReply: () => { input.value = `回复 @${review.author}：`; input.focus(); },
            }));
        }
    }
    section.appendChild(listEl);
    if (data.chapterReviews.length > 3) {
      const all = document.createElement('button'); all.type = 'button'; all.className = 'fq-cr-all'; all.textContent = `查看全部 ${data.chapterReviews.length} 条评论`;
      all.addEventListener('click', () => openParagraphDrawer({ bookKey, mesId, paraIndex: null, onChanged: refresh, onToast, signal, onSave })); section.append(all);
    }

    // 用户章评输入框
    const form = document.createElement('form');
    form.className = 'fq-cr-form';
    const input = document.createElement('textarea');
    input.rows = 2; input.maxLength = 2000;
    input.className = 'fq-cr-input';
    input.placeholder = '写下你对这一章的感想…';
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'fq-cr-submit';
    submit.textContent = '发表';
    form.append(input, submit);
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!input.value.trim()) return;
        try { addUserChapterReview(bookKey, mesId, input.value); refresh(); } catch (error) { onToast(error.message); }
    });
    section.appendChild(form);

    mesTextEl.after(section);
    const notice = document.createElement('small'); notice.textContent = 'AI 书友及初始赞数均为虚构；仅点击生成时发送本章正文。'; section.prepend(notice);
}

function renderCommentItem(comment, { onLike, onDelete, onSave, onReply }) {
    const row = document.createElement('div');
    row.className = 'fq-comment-item' + (comment.isUser ? ' is-user' : '');

    const head = document.createElement('div');
    head.className = 'fq-comment-head';

    const author = document.createElement('span');
    author.className = 'fq-comment-author';
    author.textContent = comment.author || '书友';

    const tag = document.createElement('span');
    tag.className = 'fq-comment-tag';
    tag.textContent = (comment.isUser ? '' : 'AI · ') + (comment.tag || '段评');

    const actions = document.createElement('div');
    actions.className = 'fq-comment-actions';

    const likeBtn = document.createElement('button');
    likeBtn.type = 'button';
    likeBtn.className = 'fq-comment-like' + (comment.liked ? ' is-liked' : '');
    likeBtn.textContent = `♥ ${comment.likes || 0}`;
    likeBtn.addEventListener('click', () => { try { onLike(); } catch (error) { window.alert(error.message); } });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'fq-comment-del';
    delBtn.textContent = '删除';
    delBtn.title = '删除这条评论';
    delBtn.addEventListener('click', () => { try { onDelete(); } catch (error) { window.alert(error.message); } });

    for (const [label, callback] of [['回复', onReply], ['收进手账', onSave]]) {
        if (!callback) continue;
        const button = document.createElement('button'); button.type = 'button'; button.className = 'fq-comment-like'; button.textContent = label; button.addEventListener('click', callback); actions.append(button);
    }
    actions.append(likeBtn, delBtn);
    head.append(author, tag);

    const body = document.createElement('div');
    body.className = 'fq-comment-body';
    body.textContent = comment.text;

    row.append(head, body, actions);
    return row;
}

/**
 * 打开段落评论底部抽屉
 */
export function openParagraphDrawer({ bookKey, mesId, paraIndex, paraExcerpt = '', onChanged = () => {}, onToast = () => {}, signal, onSave }) {
    closeParagraphDrawer?.();
    document.getElementById('fq-para-drawer-backdrop')?.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'fq-para-drawer-backdrop';
    backdrop.className = 'fq-drawer-backdrop';
    let restoreViewport = () => {}, releaseModal = () => {};
    const previousFocus = document.activeElement;
    const close = () => { restoreViewport(); releaseModal(); signal?.removeEventListener('abort', close); dismissOverlay(backdrop, signal); if (closeParagraphDrawer === close) closeParagraphDrawer = null; if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true }); };
    closeParagraphDrawer = close;

    const drawer = document.createElement('div');
    drawer.className = 'fq-para-drawer';
    drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-label', '段落评论'); drawer.tabIndex = -1;
    drawer.addEventListener('click', (e) => e.stopPropagation());

    const renderBody = () => {
        drawer.innerHTML = '';
        const data = getChapterComments(bookKey, mesId);
        const list = paraIndex === null ? data.chapterReviews : data.paragraphs[String(paraIndex)] || [];

        const head = document.createElement('div');
        head.className = 'fq-drawer-head';
        const hTitle = document.createElement('strong');
        hTitle.textContent = `${paraIndex === null ? '本章讨论' : '段落讨论'} · ${list.length}`;
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'fq-drawer-close fq-dialog-close';
        closeBtn.textContent = '关闭';
        closeBtn.addEventListener('click', close);
        head.append(hTitle, closeBtn);
        drawer.appendChild(head);

        if (paraExcerpt) {
            const quote = document.createElement('div');
            quote.className = 'fq-drawer-quote';
            quote.textContent = `“${paraExcerpt}…”`;
            drawer.appendChild(quote);
        }

        const listBox = document.createElement('div');
        listBox.className = 'fq-drawer-list';
        if (list.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'fq-cr-empty';
            empty.textContent = '这段还没有段评，来抢个沙发吧～';
            listBox.appendChild(empty);
        } else {
            for (const c of list) {
                listBox.appendChild(renderCommentItem(c, {
                    onLike: () => {
                        toggleCommentLike(bookKey, mesId, c.id, paraIndex);
                        renderBody();
                        onChanged();
                    },
                    onSave: () => onSave?.(c),
                    onReply: () => { input.value = `回复 @${c.author}：`; input.focus(); },
                    onDelete: () => {
                        deleteComment(bookKey, mesId, c.id, paraIndex);
                        renderBody();
                        onChanged();
                    },
                }));
            }
        }
        drawer.appendChild(listBox);

        const form = document.createElement('form');
        form.className = 'fq-cr-form';
        const input = document.createElement('textarea');
        input.rows = 2; input.maxLength = 2000;
        input.className = 'fq-cr-input';
        input.placeholder = '发一条段评吐槽或嗑糖…';
        const btn = document.createElement('button');
        btn.type = 'submit';
        btn.className = 'fq-cr-submit';
        btn.textContent = '发送';
        form.append(input, btn);
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!input.value.trim()) return;
            try { if (paraIndex === null) addUserChapterReview(bookKey, mesId, input.value); else addUserParagraphComment(bookKey, mesId, paraIndex, input.value); renderBody(); onChanged(); } catch (error) { onToast(error.message); }
        });
        drawer.appendChild(form);
    };

    backdrop.addEventListener('click', close);
    backdrop.appendChild(drawer);
    document.body.appendChild(backdrop);
    restoreViewport = fitReaderOverlay(backdrop, signal);
    releaseModal = bindReaderModal(backdrop, close, signal, { escape: false });
    renderBody();
    signal?.addEventListener('abort', close, { once: true });
    backdrop.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } });
    drawer.focus({ preventScroll: true });
}
