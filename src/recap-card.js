/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element, fitReaderOverlay, dismissOverlay } from './ui.js';

function cleanPlainText(raw = '') {
    return String(raw || '')
        .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, ' ')
        .replace(/<details\b[^>]*>[\s\S]*?<\/details>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * 从某楼层文本提取末尾两句作为「上次停在这里」的原文锚点
 */
export function extractAnchorSentences(rawText = '') {
    const clean = cleanPlainText(rawText);
    if (!clean) return '';
    const sentences = clean.split(/(?<=[。！？!?…”」』])\s*/).filter(Boolean);
    if (sentences.length <= 2) return clean.slice(-140);
    return sentences.slice(-2).join('').slice(-160);
}

/**
 * 按阅读进度比例提取停留位置前后的两句上下文
 */
export function extractRatioAnchorSentences(rawText = '', ratio = 0) {
    const clean = cleanPlainText(rawText);
    if (!clean) return '';
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    if (clean.length <= 160) return clean;
    const sentences = clean.split(/(?<=[。！？!?…”」』])\s*/).filter(Boolean);
    if (sentences.length <= 2) {
        const center = Math.floor(clean.length * clamped);
        const start = Math.max(0, Math.min(center - 60, clean.length - 160));
        return (start > 0 ? '…' : '') + clean.slice(start, start + 160) + (start + 160 < clean.length ? '…' : '');
    }
    const target = Math.floor(clean.length * clamped);
    let cursor = 0, hit = sentences.length - 1;
    for (let i = 0; i < sentences.length; i++) {
        cursor += sentences[i].length;
        if (cursor >= target) { hit = i; break; }
    }
    const from = Math.max(0, hit - (hit > 0 && sentences[hit].length < 48 ? 1 : 0));
    const to = Math.min(sentences.length, from + 2);
    const snippet = sentences.slice(from, to).join('').slice(0, 160);
    return (from > 0 ? '…' : '') + snippet + (to < sentences.length ? '…' : '');
}

// 手动回顾已读章节，不发送请求、不写入聊天或另一份阅读记录。
let closeReaderRecap = null;
export function openReaderRecap({ chat = [], record, signal, onJump, onToast, resolveTitle }) {
    closeReaderRecap?.();
    if (signal?.aborted) return;
    const id = Math.max(0, Math.min(chat.length - 1, Number(record?.id) || 0));
    const ratio = Math.max(0, Math.min(1, Number(record?.ratio) || 0));
    const current = chat[id];
    const currentSnippet = current && !current.is_system ? extractRatioAnchorSentences(current.mes, ratio) : '';
    const recent = [];
    for (let index = id - 1; index >= 0 && recent.length < 3; index--) {
        const message = chat[index];
        if (message && !message.is_system && !message.is_user) recent.unshift({ message, index });
    }
    const labelOf = index => resolveTitle?.(index) || record?.titles?.[index]?.title || `第 ${index} 章`;
    const previousFocus = document.activeElement;
    const overlay = element('div', { class: 'fq-ebook-overlay', id: 'fq-recap-dialog' });
    const card = element('section', { class: 'fq-ebook-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fq-recap-heading', tabindex: '-1' });
    const heading = element('strong', { id: 'fq-recap-heading', text: '前情定位 · 已读片段' });
    card.append(element('div', { class: 'fq-ebook-head' }, [heading]),
        element('p', { class: 'fq-note', text: '本章片段按上次进度估算，点击可跳回对应位置。' }));
    const close = element('button', { type: 'button', class: 'fq-button', text: '关闭' });
    const jump = element('button', { type: 'button', class: 'fq-button fq-primary', text: '继续阅读' });
    let restoreViewport = () => {};
    const dismiss = () => {
        restoreViewport(); signal?.removeEventListener('abort', dismiss); dismissOverlay(overlay, signal);
        if (closeReaderRecap === dismiss) closeReaderRecap = null;
        if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
    closeReaderRecap = dismiss;
    const go = async (targetId, targetRatio) => {
        dismiss();
        try { await onJump(targetId, targetRatio); } catch (error) { onToast(error.message || '跳转失败'); }
    };
    if (currentSnippet) {
        const currentBtn = element('button', { type: 'button', class: 'fq-recap-excerpt fq-recap-jump fq-recap-current' }, [
            element('small', { text: `上次停在 · ${labelOf(id)}（约 ${Math.round(ratio * 100)}%）` }),
            element('span', { text: currentSnippet }),
        ]);
        currentBtn.addEventListener('click', () => go(id, ratio));
        card.append(currentBtn);
    }
    for (const { message, index } of recent) {
        const rowBtn = element('button', { type: 'button', class: 'fq-recap-excerpt fq-recap-jump' }, [
            element('small', { text: labelOf(index) }),
            element('span', { text: extractAnchorSentences(message.mes) }),
        ]);
        rowBtn.addEventListener('click', () => go(index, 0));
        card.append(rowBtn);
    }
    if (!currentSnippet && !recent.length) card.append(element('p', { text: '当前位置之前还没有可回顾的已读章节。' }));
    close.addEventListener('click', dismiss);
    jump.addEventListener('click', () => go(id, ratio));
    overlay.addEventListener('click', event => { if (event.target === overlay) dismiss(); });
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); }
        if (event.key === 'Tab') {
            const focusables = [...card.querySelectorAll('button:not(:disabled)')];
            if (!focusables.length) return;
            const first = focusables[0], last = focusables.at(-1);
            if (event.shiftKey && (document.activeElement === first || document.activeElement === card)) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    card.append(element('div', { class: 'fq-ebook-foot' }, [close, jump]));
    overlay.append(card); document.body.append(overlay);
    restoreViewport = fitReaderOverlay(overlay, signal);
    signal?.addEventListener('abort', dismiss, { once: true }); close.focus({ preventScroll: true });
}
