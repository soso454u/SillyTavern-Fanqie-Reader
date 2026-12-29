/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

/**
 * Fanqie Reader v2.2 补丁模块：沉浸阅读三件套
 * 1. FocusSpotlightController：深夜「聚光灯专注模式」（点击哪段亮哪段，其余段落自动压暗防串行）
 * 自动滚屏与双栏复用 Reader 现有实现，避免重复监听器与配置。
 */

/* =========================================================================
 * 1. 深夜聚光灯专注模式
 * ========================================================================= */
const SPOTLIGHT_RICH_SELECTOR = 'button:not(.fq-para-bubble),a,input,textarea,select,iframe,details,canvas,table,pre,img,video,audio,svg,form,[role="button"],[role="dialog"],[onclick]';
const SPOTLIGHT_SKIP_PARENT = 'think, details, .fq-chapter-reviews';
const isSpotlightParagraph = p => p && p.tagName === 'P' && !p.matches('[class],[id],[style],[role],[onclick]') && !p.closest(SPOTLIGHT_SKIP_PARENT) && !p.querySelector(SPOTLIGHT_RICH_SELECTOR);

export class FocusSpotlightController {
    /**
     * @param {() => HTMLElement | null} getContainer 返回阅读正文容器（如 #chat）
     */
    constructor(getContainer, getMessages) {
        this.getMessages = getMessages;
        this.getContainer = getContainer;
        this._enabled = false;
        this._focusedEl = null;
        this._abort = null;
        this._scrollTimer = 0;
        this._manualUntil = 0;
    }

    setEnabled(enabled, changedMessages = null) {
        if (this._enabled === Boolean(enabled)) {
            if (this._enabled) this.refresh(changedMessages);
            return;
        }
        const container = this.getContainer?.();
        if (!container) { this.dispose(); return; }
        this._enabled = Boolean(enabled);

        if (this._enabled) {
            this._abort?.abort();
            const controller = this._abort = new AbortController();
            const { signal } = controller;
            container.classList.add('fq-spotlight-active');
            this.refresh();
            container.addEventListener('click', e => this._handleClick(e), { signal });
            container.addEventListener('scroll', () => this._handleScroll(), { signal, passive: true });
            window.addEventListener('keydown', e => this._handleKeyDown(e), { signal });
        } else {
            this.dispose();
        }
    }

    refresh(changedMessages = null) {
        const container = this.getContainer?.();
        if (!this._enabled || !container) return;
        const roots = changedMessages ?? this.getMessages?.() ?? container.querySelectorAll(':scope > .mes');
        for (const mes of roots) {
            if (changedMessages && !container.contains(mes)) continue;
            for (const p of mes.querySelectorAll(':scope > .mes_block > .mes_text > p')) {
                if (isSpotlightParagraph(p)) {
                    if (!p.hasAttribute('data-fq-spotlight-item')) p.setAttribute('data-fq-spotlight-item', '');
                } else if (p.hasAttribute('data-fq-spotlight-item')) {
                    p.removeAttribute('data-fq-spotlight-item');
                    if (this._focusedEl === p) { p.removeAttribute('data-fq-spotlight-focus'); this._focusedEl = null; }
                }
            }
        }
        if (!this._focusedEl?.isConnected) this.syncToViewport(container);
    }

    _focusParagraph(pEl) {
        if (!pEl) return;
        if (this._focusedEl && this._focusedEl !== pEl) {
            this._focusedEl.removeAttribute('data-fq-spotlight-focus');
        }
        this._focusedEl = pEl;
        this._focusedEl.setAttribute('data-fq-spotlight-focus', '');
    }

    _handleScroll() {
        if (!this._enabled || performance.now() < this._manualUntil) return;
        clearTimeout(this._scrollTimer);
        this._scrollTimer = setTimeout(() => {
            this._scrollTimer = 0;
            if (!this._enabled || performance.now() < this._manualUntil) return;
            this.syncToViewport();
        }, 120);
    }

    syncToViewport(container = this.getContainer?.()) {
        if (!container) return;
        const messages = this.getMessages?.() ?? container.querySelectorAll(':scope > .mes[mesid]');
        if (!messages.length) return;
        const view = container.getBoundingClientRect();
        const viewTop = view.height ? view.top : 0;
        const viewBottom = view.height ? view.bottom : window.innerHeight;
        const readingLine = viewTop + (viewBottom - viewTop) * 0.32;
        // 先二分定位跨越阅读线的楼层，再只测量附近可见楼层内的段落。
        let low = 0, high = messages.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            const rect = messages[mid].getBoundingClientRect();
            if (rect.bottom <= readingLine) low = mid + 1;
            else high = mid;
        }
        const anchorIdx = Math.min(low, messages.length - 1);
        let best = null, bestDist = Infinity;
        for (let i = Math.max(0, anchorIdx - 1); i <= Math.min(messages.length - 1, anchorIdx + 1); i++) {
            for (const p of messages[i].querySelectorAll(':scope > .mes_block > .mes_text > p[data-fq-spotlight-item]')) {
                const rect = p.getBoundingClientRect();
                if (rect.bottom <= viewTop || rect.top >= viewBottom) continue;
                const dist = rect.top <= readingLine && rect.bottom >= readingLine ? 0 : Math.min(Math.abs(rect.top - readingLine), Math.abs(rect.bottom - readingLine));
                if (dist < bestDist) { bestDist = dist; best = p; if (dist === 0) break; }
            }
            if (bestDist === 0) break;
        }
        const target = best || messages[anchorIdx]?.querySelector(':scope > .mes_block > .mes_text > p[data-fq-spotlight-item]') || container.querySelector('p[data-fq-spotlight-item]');
        if (target && target !== this._focusedEl) this._focusParagraph(target);
    }

    _handleClick(e) {
        if (e.target?.closest?.('button,a,input,textarea,select,[contenteditable],details,[data-fq-lore-key],[data-fq-underline]') || globalThis.getSelection?.()?.isCollapsed === false) return;
        const p = e.target?.closest?.('.mes_text > p[data-fq-spotlight-item]');
        if (p && p.parentElement?.parentElement?.parentElement?.parentElement === this.getContainer()) {
            this._manualUntil = performance.now() + 450;
            this._focusParagraph(p);
        }
    }

    _handleKeyDown(e) {
        if (!this._enabled || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return;
        if (!this.getContainer()?.contains(e.target)) return;
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const tag = e.target?.tagName;
        if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;

        const container = this.getContainer?.();
        if (!container) return;
        const list = Array.from(container.querySelectorAll(':scope > .mes > .mes_block > .mes_text > p[data-fq-spotlight-item]'));
        if (list.length === 0) return;

        const curIdx = this._focusedEl ? list.indexOf(this._focusedEl) : -1;
        const nextIdx = e.key === 'ArrowDown'
            ? Math.min(list.length - 1, curIdx + 1)
            : Math.max(0, curIdx - 1);

        e.preventDefault();
        this._manualUntil = performance.now() + 450;
        this._focusParagraph(list[nextIdx]);
        list[nextIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    dispose() {
        this._manualUntil = 0;
        clearTimeout(this._scrollTimer); this._scrollTimer = 0;
        this._abort?.abort(); this._abort = null;
        const container = this.getContainer?.();
        if (container) {
            container.classList.remove('fq-spotlight-active');
            container.querySelectorAll('p[data-fq-spotlight-item]').forEach(p => p.removeAttribute('data-fq-spotlight-item'));
        }
        if (this._focusedEl) {
            this._focusedEl.removeAttribute('data-fq-spotlight-focus');
            this._focusedEl = null;
        }
        this._enabled = false;
    }
}
