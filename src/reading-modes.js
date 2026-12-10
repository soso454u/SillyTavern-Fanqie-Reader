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
export class FocusSpotlightController {
    /**
     * @param {() => HTMLElement | null} getContainer 返回阅读正文容器（如 #chat）
     */
    constructor(getContainer) {
        this.getContainer = getContainer;
        this._enabled = false;
        this._focusedEl = null;
        this._onClick = this._handleClick.bind(this);
        this._onKeyDown = this._handleKeyDown.bind(this);
    }

    setEnabled(enabled) {
        const container = this.getContainer?.();
        if (this._enabled === Boolean(enabled)) {
            if (this._enabled && !this._focusedEl?.isConnected) this._focusFirstVisible(container);
            return;
        }
        this._enabled = Boolean(enabled);
        if (!container) return;

        if (this._enabled) {
            container.classList.add('fq-spotlight-active');
            container.addEventListener('click', this._onClick);
            window.addEventListener('keydown', this._onKeyDown);
            if (!this._focusedEl?.isConnected) this._focusFirstVisible(container);
        } else {
            this.dispose();
        }
    }

    _focusParagraph(pEl) {
        if (!pEl) return;
        if (this._focusedEl && this._focusedEl !== pEl) {
            this._focusedEl.removeAttribute('data-fq-spotlight-focus');
        }
        this._focusedEl = pEl;
        this._focusedEl.setAttribute('data-fq-spotlight-focus', '');
    }

    _focusFirstVisible(container) {
        const paragraphs = Array.from(container.querySelectorAll(':scope > .mes > .mes_block > .mes_text > p:not([class], [id], [style], [role], [onclick]):not(:has(button:not(.fq-para-bubble), a, input, textarea, iframe, details, canvas, table, pre))'));
        const viewportMid = window.innerHeight * 0.35;
        const hit = paragraphs.find((p) => {
            const rect = p.getBoundingClientRect();
            return rect.bottom > viewportMid && rect.top < window.innerHeight;
        }) || paragraphs[0];
        if (hit) this._focusParagraph(hit);
    }

    _handleClick(e) {
        if (e.target?.closest?.('button,a,input,textarea,select,[contenteditable],details') || window.getSelection()?.isCollapsed === false) return;
        const p = e.target?.closest?.('.mes_text > p');
        if (p && !p.matches('[class],[id]') && p.parentElement?.parentElement?.parentElement?.parentElement === this.getContainer() && !p.matches('[style],[role],[onclick]') && !p.querySelector('button:not(.fq-para-bubble),a,input,textarea,iframe,details,canvas')) {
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
        const list = Array.from(container.querySelectorAll(':scope > .mes > .mes_block > .mes_text > p:not([class], [id], [style], [role], [onclick]):not(:has(button:not(.fq-para-bubble), a, input, textarea, iframe, details, canvas, table, pre))'))
            .filter((p) => !p.closest('think, details, .fq-chapter-reviews'));
        if (list.length === 0) return;

        const curIdx = this._focusedEl ? list.indexOf(this._focusedEl) : -1;
        const nextIdx = e.key === 'ArrowDown'
            ? Math.min(list.length - 1, curIdx + 1)
            : Math.max(0, curIdx - 1);

        e.preventDefault();
        this._focusParagraph(list[nextIdx]);
        list[nextIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    dispose() {
        const container = this.getContainer?.();
        if (container) {
            container.classList.remove('fq-spotlight-active');
            container.removeEventListener('click', this._onClick);
        }
        window.removeEventListener('keydown', this._onKeyDown);
        if (this._focusedEl) {
            this._focusedEl.removeAttribute('data-fq-spotlight-focus');
            this._focusedEl = null;
        }
        this._enabled = false;
    }
}
