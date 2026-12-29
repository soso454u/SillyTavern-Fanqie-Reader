/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { fitReaderOverlay, bindReaderModal, dismissOverlay, confirmReader, element } from './ui.js';

/**
 * Fanqie Reader v2.2 补丁模块：跨角色「名场面手账本」
 * - 全局聚合来自不同角色卡/聊天的划线、批注、书签与精选段评
 * - 支持按角色/书名、类型、关键词筛选
 * - 支持一键导出为干净的 Markdown 摘抄合集
 */

let closeNotebookDialog = null;
const NOTEBOOK_STORAGE_KEY = 'fq_v22_notebook_v1';

function loadNotebook(strict = false) {
    try {
        const raw = localStorage.getItem(NOTEBOOK_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) throw new Error('手账格式不正确。');
        const entries = parsed.filter(e => e && typeof e.id === 'string' && typeof e.text === 'string').slice(0, 1000);
        if (strict && entries.length !== parsed.length) throw new Error('手账有无法读取的条目。');
        return entries;
    } catch {
        if (strict) throw new Error('读取本机手账失败，请检查浏览器存储权限或手账数据。');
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
    const list = loadNotebook(true).filter((e) => e.id !== id);
    saveNotebook(list);
    return list;
}

export function updateNotebookEntry(id, patch = {}) {
    const list = loadNotebook(true);
    const index = list.findIndex((e) => e.id === id);
    if (index < 0) throw new Error('这条手账已不存在。');
    const prev = list[index];
    const next = {
        ...prev,
        ...(Object.hasOwn(patch, 'note') ? { note: String(patch.note ?? '').trim().slice(0, 2000) } : {}),
        ...(Array.isArray(patch.tags) ? { tags: patch.tags.filter(t => typeof t === 'string' && t.trim()).map(t => t.trim().slice(0, 24)).slice(0, 20) } : {}),
        updatedAt: Date.now(),
    };
    list[index] = next;
    saveNotebook(list);
    return next;
}

export function restoreNotebookEntry(entry, index = 0) {
    const list = loadNotebook(true);
    if (!entry?.id || typeof entry.text !== 'string' || list.some((e) => e.id === entry.id)) return list;
    if (list.length >= 1000) throw new Error('手账已达 1000 条，无法撤销恢复。');
    const at = Math.max(0, Math.min(Number(index) || 0, list.length));
    list.splice(at, 0, entry);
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

// 只生成本次预览的快照。目录收藏只记录位置，不复制楼层正文。
export function collectNotebookChapter({ bookKey, id, story, record, marks }, entries = loadNotebook(true)) {
    const custom = record.titles[id];
    const title = [story, `第 ${id} 章`, custom?.title, custom?.tag].filter(Boolean).join(' · ');
    const items = [];
    if (record.bookmarks.includes(id)) items.push({ source: '目录收藏', text: '已收藏本章' });
    for (const mark of marks.filter(mark => mark.id === id).sort((a, b) => a.start - b.start)) {
        items.push({ source: '划线', text: mark.quote, note: mark.note });
    }
    for (const entry of entries) {
        if (entry.bookKey !== bookKey || String(entry.mesId) !== String(id)) continue;
        const source = entry.kind === 'comment' ? '精选段评' : entry.kind === 'bookmark' ? '手账书签' : '手账摘抄';
        items.push({ source, text: entry.text, note: entry.note });
    }
    return { id, title, items };
}

export function chapterNotebookMarkdown({ title, items }) {
    const escape = text => String(text).replace(/[\\`*_{}\[\]()<>#!|~]/g, '\\$&');
    const quote = text => escape(text).replace(/\r\n?|\n/g, '\n> ');
    const lines = [`# ${escape(title).replace(/\s+/g, ' ')}`, ''];
    for (const item of items) {
        lines.push(`## ${item.source}`, '', `> ${quote(item.text)}`, '');
        if (item.note) lines.push(`> 批注：${quote(item.note)}`, '');
    }
    return lines.join('\n');
}

/**
 * 打开全局「名场面手账本」弹窗
 */
export function openNotebookDialog({ onToast = () => {}, signal, getChapter, resolveBook, onOpen, onShare, onUndo } = {}) {
    if (signal?.aborted) return;
    closeNotebookDialog?.();
    document.getElementById('fq-notebook-backdrop')?.remove();

    const backdrop = document.createElement('div');
    backdrop.id = 'fq-notebook-backdrop';
    backdrop.className = 'fq-drawer-backdrop';
    const dialogAbort = new AbortController();
    let restoreViewport = () => {}, releaseModal = () => {};
    const previousFocus = document.activeElement;
    const downloads = new Map();
    const close = () => {
        for (const [url, timer] of downloads) { clearTimeout(timer); URL.revokeObjectURL(url); }
        downloads.clear();
        dialogAbort.abort();
        restoreViewport(); releaseModal(); signal?.removeEventListener('abort', close); dismissOverlay(backdrop, signal);
        if (closeNotebookDialog === close) closeNotebookDialog = null;
        if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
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
    let chapter = null;
    let editingId = null;
    const status = document.createElement('div');
    status.className = 'fq-nb-note';
    status.setAttribute('role', 'status');
    const notify = text => { status.textContent = text; onToast(text); };
    const dialogHandle = { signal: dialogAbort.signal, close, report: notify };

    const render = () => {
        const all = chapter ? [] : loadNotebook();
        const chars = Array.from(new Set(all.map((e) => e.character).filter(Boolean)));
        const currentItems = () => chapter?.items ?? queryNotebookEntries({ character: selectedChar, kind: selectedKind, keyword });

        panel.innerHTML = '';

        const head = document.createElement('div');
        head.className = 'fq-drawer-head';
        const title = document.createElement('strong');

        const headBtns = document.createElement('div');
        headBtns.className = 'fq-nb-head-btns';

        const exportBtn = document.createElement('button');
        exportBtn.type = 'button';
        exportBtn.className = 'fq-cr-ai-btn';
        exportBtn.textContent = chapter ? '导出本章 Markdown' : '导出 Markdown';
        exportBtn.addEventListener('click', () => {
            try {
                const items = currentItems();
                if (!items.length) return notify('没有可导出的内容。');
                const md = chapter ? chapterNotebookMarkdown(chapter) : exportNotebookMarkdown(items);
                const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
                downloads.set(url, setTimeout(() => { URL.revokeObjectURL(url); downloads.delete(url); }, 1500));
                const name = chapter ? `本章手账_第${chapter.id}章` : '名场面手账本';
                element('a', { href: url, download: `${name}_${new Date().toISOString().slice(0, 10)}.md` }).click();
                notify(`已发起 Markdown 下载，共 ${items.length} 条。`);
            } catch (error) { notify(`导出失败：${error.message}`); }
        });

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'fq-drawer-close fq-dialog-close';
        closeBtn.textContent = '关闭';
        closeBtn.addEventListener('click', close);

        if (getChapter) {
            const organize = element('button', { type: 'button', class: 'fq-cr-ai-btn', 'data-nb-chapter': '', text: chapter ? '返回手账本' : '一键整理本章' });
            organize.addEventListener('click', () => {
                try {
                    chapter = chapter ? null : collectNotebookChapter(getChapter());
                    status.textContent = '';
                    render();
                    panel.querySelector('[data-nb-chapter]').focus({ preventScroll: true });
                } catch (error) { notify(error.message); }
            });
            headBtns.append(organize);
        }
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
        if (chapter) panel.append(element('strong', { class: 'fq-nb-note', text: chapter.title }));
        else panel.appendChild(filters);
        panel.append(status);

        const listBox = document.createElement('div');
        listBox.className = 'fq-drawer-list fq-nb-list';
        panel.appendChild(listBox);

        const renderListOnly = () => {
            const items = currentItems();
            title.textContent = `${chapter ? '本章手账' : '名场面手账本'}（${items.length}）`;
            listBox.innerHTML = '';
            if (items.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'fq-cr-empty';
                empty.textContent = chapter ? '本章还没有划线、批注、目录收藏或手账。' : '暂无匹配的手账，选中文字或评论后点「收进手账」即可收藏。';
                listBox.appendChild(empty);
                return;
            }
            for (const item of items) {
                const card = document.createElement('article');
                card.className = 'fq-nb-card';

                const meta = document.createElement('div');
                meta.className = 'fq-nb-meta';
                const floorText = Number(item.mesId) >= 0 ? `第 ${Number(item.mesId)} 章` : '';
                meta.textContent = chapter ? item.source : [...new Set([item.character, item.bookTitle, floorText].filter(Boolean))].join(' · ');

                const metaRow = document.createElement('div');
                metaRow.className = 'fq-comment-head fq-nb-source';
                metaRow.append(meta);
                if (!chapter) {
                    const actions = element('div', { class: 'fq-nb-actions' });
                    const mesId = Number(item.mesId);
                    const book = onOpen && Number.isSafeInteger(mesId) && mesId >= 0 ? resolveBook?.(item) : null;
                    if (book) {
                        const openBtn = element('button', { type: 'button', class: 'fq-comment-del', text: '看原文' });
                        openBtn.addEventListener('click', async () => {
                            openBtn.disabled = true;
                            try { await onOpen({ book, bookKey: item.bookKey, mesId, text: item.text }, dialogHandle); }
                            catch (error) { if (!dialogAbort.signal.aborted) notify(error.message || '打开原文失败'); }
                            finally { openBtn.disabled = false; }
                        });
                        actions.append(openBtn);
                    }
                    if (onShare) {
                        const shareBtn = element('button', { type: 'button', class: 'fq-comment-del', text: '做分享图' });
                        shareBtn.addEventListener('click', () => {
                            Promise.resolve().then(() => onShare({ bookKey: item.bookKey, mesId: Math.max(0, mesId || 0), text: item.text, note: item.note, name: item.character || item.bookTitle }))
                                .catch(error => notify(error.message || '打开分享图失败'));
                        });
                        actions.append(shareBtn);
                    }
                    const noteBtn = element('button', { type: 'button', class: 'fq-comment-del', text: item.note ? '改批注' : '写批注' });
                    noteBtn.addEventListener('click', () => { editingId = editingId === item.id ? null : item.id; renderListOnly(); });
                    actions.append(noteBtn);
                    const delBtn = element('button', { type: 'button', class: 'fq-comment-del', text: '移除' });
                    delBtn.addEventListener('click', async () => {
                        if (onUndo) {
                            try {
                                const origIdx = Math.max(0, loadNotebook(true).findIndex(e => e.id === item.id));
                                const snapshot = { ...item };
                                removeNotebookEntry(item.id);
                                render(); panel.focus({ preventScroll: true });
                                const snippet = String(snapshot.text).slice(0, 12);
                                onUndo(`已移出手账「${snippet}${snapshot.text.length > 12 ? '…' : ''}」`, () => {
                                    restoreNotebookEntry(snapshot, origIdx);
                                    if (panel.isConnected) render();
                                });
                            } catch (error) { notify(error.message); }
                            return;
                        }
                        if (!await confirmReader({ title: '移除手账', message: '确定从手账本移除此条收藏吗？移除后无法撤销。', confirmText: '移除', danger: true, signal }) || !delBtn.isConnected) return;
                        try { removeNotebookEntry(item.id); render(); panel.focus({ preventScroll: true }); notify('已从手账本移除。'); } catch (error) { notify(error.message); }
                    });
                    actions.append(delBtn);
                    metaRow.append(actions);
                }

                const quote = document.createElement('blockquote');
                quote.className = 'fq-nb-quote';
                quote.textContent = item.text;

                card.append(quote);
                if (!chapter && editingId === item.id) {
                    const input = element('textarea', { class: 'fq-cr-input', rows: '2', maxlength: '2000', placeholder: '写下批注或感受…' });
                    input.value = item.note || '';
                    const saveNote = element('button', { type: 'button', class: 'fq-cr-ai-btn', text: '保存' });
                    const cancelNote = element('button', { type: 'button', class: 'fq-comment-del', text: '取消' });
                    saveNote.addEventListener('click', () => {
                        try { updateNotebookEntry(item.id, { note: input.value }); editingId = null; render(); notify('已更新批注。'); }
                        catch (error) { notify(error.message); }
                    });
                    cancelNote.addEventListener('click', () => { editingId = null; renderListOnly(); });
                    card.append(element('div', { class: 'fq-nb-edit' }, [input, element('div', { class: 'fq-nb-edit-btns' }, [cancelNote, saveNote])]));
                    queueMicrotask(() => input.focus({ preventScroll: true }));
                } else if (item.note) {
                    const note = document.createElement('div');
                    note.className = 'fq-nb-note';
                    note.textContent = `批注：${item.note}`;
                    card.appendChild(note);
                }
                card.append(metaRow);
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
