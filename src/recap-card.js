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

// 手动回顾已读章节，不发送请求、不写入聊天或另一份阅读记录。
let closeReaderRecap = null;
export function openReaderRecap({ chat = [], record, signal, onJump, onToast }) {
    closeReaderRecap?.();
    if (signal?.aborted) return;
    const id = Math.max(0, Math.min(chat.length - 1, record.id));
    const recent = chat.slice(0, id).map((message, index) => ({ message, index }))
        .filter(({ message }) => message && !message.is_system && !message.is_user).slice(-3);
    const previousFocus = document.activeElement;
    const overlay = element('div', { class: 'fq-ebook-overlay', id: 'fq-recap-dialog' });
    const card = element('section', { class: 'fq-ebook-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fq-recap-heading', tabindex: '-1' });
    const heading = element('strong', { id: 'fq-recap-heading', text: '前情定位 · 已读片段' });
    card.append(element('div', { class: 'fq-ebook-head' }, [heading]),
        element('p', { class: 'fq-note', text: '摘取当前位置之前最多三章的末尾片段，不含当前章及后续内容。' }));
    for (const { message, index } of recent) {
        const title = record.titles?.[index]?.title || `第 ${index + 1} 章`;
        card.append(element('p', { class: 'fq-recap-excerpt', text: `${title}：${extractAnchorSentences(message.mes)}` }));
    }
    if (!recent.length) card.append(element('p', { text: '当前位置之前还没有可回顾的已读章节。' }));
    const close = element('button', { type: 'button', class: 'fq-button', text: '关闭' });
    const jump = element('button', { type: 'button', class: 'fq-button fq-primary', text: '继续阅读' });
    let restoreViewport = () => {};
    const dismiss = () => {
        restoreViewport(); signal?.removeEventListener('abort', dismiss); dismissOverlay(overlay, signal);
        if (closeReaderRecap === dismiss) closeReaderRecap = null;
        if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
    closeReaderRecap = dismiss;
    close.addEventListener('click', dismiss);
    jump.addEventListener('click', async () => {
        dismiss();
        try { await onJump(id, record.ratio); } catch (error) { onToast(error.message || '跳转失败'); }
    });
    overlay.addEventListener('click', event => { if (event.target === overlay) dismiss(); });
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); }
        if (event.key === 'Tab') {
            event.preventDefault(); (document.activeElement === close && !event.shiftKey || document.activeElement === card && event.shiftKey ? jump : close).focus();
        }
    });
    card.append(element('div', { class: 'fq-ebook-foot' }, [close, jump]));
    overlay.append(card); document.body.append(overlay);
    restoreViewport = fitReaderOverlay(overlay, signal);
    signal?.addEventListener('abort', dismiss, { once: true }); close.focus({ preventScroll: true });
}
