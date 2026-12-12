/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { fitReaderOverlay, bindReaderModal } from './ui.js';

/**
 * Fanqie Reader v2.2 补丁模块：跨角色「名场面手账本」
 * - 全局聚合来自不同角色卡/聊天的划线、批注、书签与精选段评
 * - 支持按角色/书名、类型、关键词筛选
 * - 支持一键导出为干净的 Markdown 摘抄合集
 */

let closeNotebookDialog = null;
const NOTEBOOK_STORAGE_KEY = 'fq_v22_notebook_v1';

function loadNotebook() {
    try {
        const raw = localStorage.getItem(NOTEBOOK_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.filter(e => e && typeof e.id === 'string' && typeof e.text === 'string').slice(0, 1000) : [];
    } catch {
        return [];
    }
}

export function exportNotebookData() { return loadNotebook(); }

export function importNotebookData(entries) {
    if (!Array.isArray(entries)) return;
    const incoming = entries.filter(e => e && typeof e.id === 'string' && typeof e.text === 'string').map(e => ({
        id: e.id.slice(0, 100), bookKey: String(e.bookKey || '').slice(0, 512), bookTitle: String(e.bookTitle || '未命名故事').slice(0, 200), character: String(e.character || '').slice(0, 200),
        mesId: Number.isSafeInteger(Number(e.mesId)) ? Number(e.mesId) : -1, kind: ['highlight', 'bookmark', 'comment'].includes(e.kind) ? e.kind : 'highlight',
        text: e.text.slice(0, 10000), note: String(e.note || '').slice(0, 2000), tags: Array.isArray(e.tags) ? e.tags.filter(t => typeof t === 'string').slice(0, 20) : [], createdAt: Number(e.createdAt) || Date.now(), updatedAt: Number(e.updatedAt) || Date.now(),
    }));
    const merged = [...new Map([...incoming, ...loadNotebook()].map(e => [e.id, e])).values()];
    if (merged.length > 1000) throw new Error('导入后的手账超过 1000 条，请先整理。');
    saveNotebook(merged);
}

function saveNotebook(entries) {
    try {
        localStorage.setItem(NOTEBOOK_STORAGE_KEY, JSON.stringify(entries));
    } catch {
        throw new Error('手账保存失败：本机存储空间不足或不可用，请先导出已有手账。');
    }
}

/**
 * 收藏一条名场面到全局手账本（自动按 bookKey + mesId + text 去重）
 * @param {object} item
 * @param {string} item.bookKey
 * @param {string} item.bookTitle
 * @param {string} [item.character]
 * @param {number | string} [item.mesId]
 * @param {'highlight' | 'bookmark' | 'comment'} [item.kind='highlight']
 * @param {string} item.text
 * @param {string} [item.note='']
 * @param {string[]} [item.tags=[]]
 */
export function addNotebookEntry(item) {
    const text = String(item?.text || '').trim();
    if (!text) return null;

    const list = loadNotebook();
    const dupIdx = list.findIndex(
        (e) => e.bookKey === item.bookKey && String(e.mesId) === String(item.mesId) && e.text === text,
    );

    const entry = {
        id: dupIdx >= 0 ? list[dupIdx].id : `nb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        bookKey: item.bookKey || 'default',
        bookTitle: item.bookTitle || '未命名故事',
        character: item.character || item.bookTitle || '未知角色',
        mesId: item.mesId ?? -1,
        kind: item.kind || 'highlight',
        text: text.slice(0, 10000),
        note: String(item.note || '').trim(),
        tags: Array.isArray(item.tags) ? item.tags.filter(Boolean) : [],
        createdAt: dupIdx >= 0 ? list[dupIdx].createdAt : Date.now(),
        updatedAt: Date.now(),
    };

    if (dupIdx >= 0) {
        list[dupIdx] = entry;
    } else {
        if (list.length >= 1000) throw new Error('手账已达 1000 条，请先导出并整理。');
        list.unshift(entry);
    }
    saveNotebook(list);
    return entry;
}

export function removeNotebookEntry(id) {
    const list = loadNotebook().filter((e) => e.id !== id);
    saveNotebook(list);
    return list;
}

/**
 * 查询与筛选全局手账本
 */
export function queryNotebookEntries({ character = 'ALL', kind = 'ALL', keyword = '' } = {}) {
    const q = String(keyword || '').trim().toLowerCase();
    return loadNotebook().filter((e) => {
        if (character !== 'ALL' && e.character !== character) return false;
        if (kind !== 'ALL' && e.kind !== kind) return false;
        if (q) {
            const hay = `${e.bookTitle} ${e.character} ${e.text} ${e.note} ${(e.tags || []).join(' ')}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
}

/**
 * 导出手账本为 Markdown 文本
 */
export function exportNotebookMarkdown(entries = loadNotebook()) {
    const grouped = new Map();
    for (const e of entries) {
        const key = e.bookTitle || e.character || '未命名故事';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(e);
    }

    const lines = ['# 名场面手账本', ''];
    for (const [bookTitle, list] of grouped.entries()) {
        lines.push(`## ${bookTitle}`, '');
        for (const item of list) {
            const date = new Date(item.createdAt || Date.now()).toLocaleDateString();
            const floor = Number(item.mesId) >= 0 ? `第 ${Number(item.mesId)} 章` : '';
            lines.push(`> ${item.text.replace(/\n+/g, '\n> ')}`);
            if (item.note) lines.push(`- 批注：${item.note}`);
            const meta = [item.character, floor, date].filter(Boolean).join(' · ');
            if (meta) lines.push(`- 来源：${meta}`);
            lines.push('');
        }
    }
    return lines.join('\n').trim() + '\n';
}

/**
 * 打开全局「名场面手账本」弹窗
 */
export function openNotebookDialog({ onToast = () => {}, signal } = {}) {
    closeNotebookDialog?.();
    document.getElementById('fq-notebook-backdrop')?.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'fq-notebook-backdrop';
    backdrop.className = 'fq-drawer-backdrop';
    let restoreViewport = () => {}, releaseModal = () => {};
    const previousFocus = document.activeElement;
    const close = () => { restoreViewport(); releaseModal(); signal?.removeEventListener('abort', close); backdrop.remove(); if (closeNotebookDialog === close) closeNotebookDialog = null; if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true }); };
    closeNotebookDialog = close;

    const panel = document.createElement('div');
    panel.className = 'fq-notebook-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', '名场面手账本');
    panel.setAttribute('aria-modal', 'true');
    panel.tabIndex = -1;
    panel.addEventListener('click', (e) => e.stopPropagation());

    let selectedChar = 'ALL';
    let selectedKind = 'ALL';
    let keyword = '';

    const render = () => {
        const all = loadNotebook();
        const chars = Array.from(new Set(all.map((e) => e.character).filter(Boolean)));
        const filtered = queryNotebookEntries({ character: selectedChar, kind: selectedKind, keyword });

        panel.innerHTML = '';

        const head = document.createElement('div');
        head.className = 'fq-drawer-head';
        const title = document.createElement('strong');
        title.textContent = `名场面手账本（${filtered.length}）`;

        const headBtns = document.createElement('div');
        headBtns.className = 'fq-nb-head-btns';

        const exportBtn = document.createElement('button');
        exportBtn.type = 'button';
        exportBtn.className = 'fq-cr-ai-btn';
        exportBtn.textContent = '导出 Markdown';
        exportBtn.addEventListener('click', () => {
            const md = exportNotebookMarkdown(queryNotebookEntries({ character: selectedChar, kind: selectedKind, keyword }));
            const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `名场面手账本_${new Date().toISOString().slice(0, 10)}.md`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            onToast(`已导出 ${filtered.length} 条摘抄`);
        });

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'fq-drawer-close';
        closeBtn.textContent = '关闭';
        closeBtn.addEventListener('click', close);

        headBtns.append(exportBtn, closeBtn);
        head.append(title, headBtns);
        panel.appendChild(head);

        // 筛选栏
        const filters = document.createElement('div');
        filters.className = 'fq-nb-filters';

        const charSel = document.createElement('select');
        charSel.className = 'fq-nb-select';
        for (const [value, label] of [['ALL', '全部角色/书目'], ...chars.map(c => [c, c])]) {
            const option = document.createElement('option'); option.value = value; option.textContent = label; charSel.append(option);
        }
        charSel.value = selectedChar;
        charSel.addEventListener('change', () => {
            selectedChar = charSel.value;
            render();
        });

        const kindSel = document.createElement('select');
        kindSel.className = 'fq-nb-select';
        kindSel.innerHTML = [
            '<option value="ALL">全部类型</option>',
            '<option value="highlight">划线摘抄</option>',
            '<option value="bookmark">书签节点</option>',
            '<option value="comment">精选段评</option>',
        ].join('');
        kindSel.value = selectedKind;
        kindSel.addEventListener('change', () => {
            selectedKind = kindSel.value;
            render();
        });

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'fq-cr-input';
        searchInput.placeholder = '搜金句、角色或批注…';
        searchInput.value = keyword;
        searchInput.addEventListener('input', () => {
            keyword = searchInput.value;
            renderListOnly();
        });

        filters.append(charSel, kindSel, searchInput);
        panel.appendChild(filters);

        const listBox = document.createElement('div');
        listBox.className = 'fq-drawer-list fq-nb-list';
        panel.appendChild(listBox);

        const renderListOnly = () => {
            const items = queryNotebookEntries({ character: selectedChar, kind: selectedKind, keyword });
            title.textContent = `名场面手账本（${items.length}）`;
            listBox.innerHTML = '';
            if (items.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'fq-cr-empty';
                empty.textContent = '手账本还是空的，选中文字或评论后点「收进手账」即可收藏。';
                listBox.appendChild(empty);
                return;
            }
            for (const item of items) {
                const card = document.createElement('article');
                card.className = 'fq-nb-card';

                const meta = document.createElement('div');
                meta.className = 'fq-nb-meta';
                const floorText = Number(item.mesId) >= 0 ? `#${Number(item.mesId)}` : '';
                meta.textContent = `${item.bookTitle} · ${item.character}${floorText ? ` · ${floorText}` : ''}`;

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'fq-comment-del';
                delBtn.textContent = '×';
                delBtn.title = '从手账本移除';
                delBtn.addEventListener('click', () => {
                    try { removeNotebookEntry(item.id); render(); } catch (error) { onToast(error.message); }
                });

                const metaRow = document.createElement('div');
                metaRow.className = 'fq-comment-head';
                metaRow.append(meta, delBtn);

                const quote = document.createElement('blockquote');
                quote.className = 'fq-nb-quote';
                quote.textContent = item.text;

                card.append(metaRow, quote);
                if (item.note) {
                    const note = document.createElement('div');
                    note.className = 'fq-nb-note';
                    note.textContent = `批注：${item.note}`;
                    card.appendChild(note);
                }
                listBox.appendChild(card);
            }
        };

        renderListOnly();
    };

    backdrop.addEventListener('click', close);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);
    restoreViewport = fitReaderOverlay(backdrop, signal);
    releaseModal = bindReaderModal(backdrop, close, signal, { escape: false });
    render();
    signal?.addEventListener('abort', close, { once: true });
    backdrop.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } });
    panel.focus({ preventScroll: true });
}
