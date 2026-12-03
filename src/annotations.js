/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { SHARE_STYLES, shareProfile, wrapShareText, renderShareImage } from './share.js';

const nodeElement = node => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
function textRange(root, start, end) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let node, offset = 0, first, last;
  while ((node = walker.nextNode())) {
    const next = offset + node.length;
    if (!first && start < next) first = [node, Math.max(0, start - offset)];
    if (end <= next) { last = [node, Math.max(0, end - offset)]; break; }
    offset = next;
  }
  if (!first || !last) return null;
  const range = document.createRange(); range.setStart(...first); range.setEnd(...last); return range;
}
export class ReaderAnnotations {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal; this.urls = new Set();
    const button = (action, text) => element('button', { type: 'button', 'data-selection-action': action, text });
    this.toolbar = element('div', { id: 'fq-selection-tools', hidden: '', role: 'toolbar', 'aria-label': '选中文字操作' }, [button('copy', '复制'), button('underline', '直线'), button('wave', '波浪线'), button('clear', '取消划线'), button('share', '分享选段'), button('chapter', '分享本章')]);
    document.body.append(this.toolbar);
    this.toolbar.addEventListener('pointerdown', event => event.preventDefault(), { signal });
    this.toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-selection-action]')?.dataset.selectionAction; if (!action || !this.selection) return;
      if (action === 'copy') navigator.clipboard.writeText(this.selection.quote).catch(() => this.reader.notice('复制失败，请使用系统复制菜单。'));
      if (action === 'underline') this.toggleUnderline('solid');
      if (action === 'wave') this.toggleUnderline('wavy');
      if (action === 'clear') this.toggleUnderline(null);
      if (action === 'share' || action === 'chapter') this.openShare(action === 'share');
    }, { signal });
    document.addEventListener('selectionchange', () => {
      clearTimeout(this.selectionTimer); this.selectionTimer = setTimeout(() => this.readSelection(), 140);
    }, { signal });
    const reposition = () => {
      if (this.toolbar.hidden || this.positionFrame) return;
      this.positionFrame = requestAnimationFrame(() => { this.positionFrame = 0; if (!signal.aborted) this.positionToolbar(); });
    };
    window.addEventListener('scroll', reposition, { signal, passive: true, capture: true });
    window.addEventListener('resize', reposition, { signal, passive: true });
    for (const type of ['resize', 'scroll']) window.visualViewport?.addEventListener(type, reposition, { signal, passive: true });
    signal.addEventListener('abort', () => {
      clearTimeout(this.selectionTimer); cancelAnimationFrame(this.renderFrame); cancelAnimationFrame(this.positionFrame); this.toolbar.remove(); this.closeShare?.();
      CSS.highlights?.delete('fq-reader-underline'); CSS.highlights?.delete('fq-reader-wave'); this.clearFallback(); for (const url of this.urls) URL.revokeObjectURL(url);
    }, { once: true });
  }
  marks() { const key = this.reader.chatKey; return key && Object.hasOwn(this.reader.state.annotations, key) ? this.reader.state.annotations[key] : []; }
  readSelection() {
    const selection = window.getSelection();
    if (!this.reader.state.selectionTools || !selection?.rangeCount || selection.isCollapsed || this.dialog?.open) { this.toolbar.hidden = true; return; }
    const range = selection.getRangeAt(0), root = nodeElement(range.startContainer)?.closest('#chat > .mes .mes_text');
    if (!root || !root.contains(range.endContainer) || nodeElement(range.startContainer)?.closest('pre,code,button,textarea,input,select,script,style')) { this.toolbar.hidden = true; return; }
    const quote = range.toString(); if (!quote.trim() || quote.length > 10000) { this.toolbar.hidden = true; return; }
    const before = range.cloneRange(); before.selectNodeContents(root); before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length, id = Number(root.closest('.mes').getAttribute('mesid'));
    this.selection = { id, start, end: start + quote.length, quote, root, range: range.cloneRange() };
    const marked = this.marks().some(mark => mark.id === id && mark.start < start + quote.length && mark.end > start);
    this.toolbar.querySelector('[data-selection-action="clear"]').hidden = !marked;
    this.toolbar.hidden = false;
    this.positionToolbar();
  }
  positionToolbar() {
    const { root, range } = this.selection ?? {};
    if (!root?.isConnected || !range || range.collapsed || window.getSelection()?.isCollapsed !== false) { this.toolbar.hidden = true; return; }
    const viewport = window.visualViewport, inset = 8, gap = 12;
    const view = { left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0, width: viewport?.width ?? innerWidth, height: viewport?.height ?? innerHeight };
    const chat = this.reader.chat.getBoundingClientRect();
    const cut = this.reader.pager.active() ? parseFloat(getComputedStyle(this.reader.chat).getPropertyValue('--fq-page-clip')) || 0 : 0;
    const topEdge = Math.max(view.top + inset, chat.top), bottomEdge = Math.min(view.top + view.height - inset, chat.bottom - cut);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0 && rect.bottom > topEdge && rect.top < bottomEdge && rect.right > view.left && rect.left < view.left + view.width);
    if (!rects.length) { this.toolbar.hidden = true; return; }
    this.toolbar.style.setProperty('--fq-selection-max-width', `${Math.max(1, view.width - inset * 2)}px`);
    this.toolbar.style.setProperty('--fq-selection-max-height', `${Math.max(1, view.height - inset * 2)}px`);
    const box = this.toolbar.getBoundingClientRect(), first = rects[0], last = rects.at(-1);
    const popupTop = Math.max(view.top + inset, chat.top + 4), popupBottom = Math.min(view.top + view.height - inset, chat.bottom - 4);
    const above = Math.max(first.top, topEdge) - gap - box.height;
    const below = Math.min(last.bottom, bottomEdge) + gap;
    const placement = above >= popupTop ? 'above' : below + box.height <= popupBottom ? 'below' : first.top - popupTop >= popupBottom - last.bottom ? 'above' : 'below';
    const anchor = placement === 'above' ? first : last, center = (anchor.left + anchor.right) / 2;
    const x = Math.max(view.left + inset, Math.min(center - box.width / 2, view.left + view.width - box.width - inset));
    const y = Math.max(popupTop, Math.min(placement === 'above' ? above : below, popupBottom - box.height));
    this.toolbar.style.setProperty('--fq-selection-x', `${Math.round(x)}px`);
    this.toolbar.style.setProperty('--fq-selection-y', `${Math.round(y)}px`);
    this.toolbar.style.setProperty('--fq-selection-arrow', `${Math.max(12, Math.min(box.width - 12, center - x))}px`);
    this.toolbar.dataset.placement = placement;
  }
  toggleUnderline(style = 'solid') {
    const mark = this.selection; if (!mark || !this.reader.chatKey) return;
    const rows = this.marks(), overlaps = row => row.id === mark.id && row.start < mark.end && row.end > mark.start;
    const next = rows.filter(row => !overlaps(row));
    if (style) next.push({ id: mark.id, start: mark.start, end: mark.end, quote: mark.quote, style });
    if (next.length > 300) next.splice(0, next.length - 300);
    Object.defineProperty(this.reader.state.annotations, this.reader.chatKey, { value: next, enumerable: true, writable: true, configurable: true });
    const keys = Object.keys(this.reader.state.annotations); if (keys.length > 30) delete this.reader.state.annotations[keys[0]];
    this.reader.persist(); window.getSelection()?.removeAllRanges(); this.toolbar.hidden = true; this.render();
  }
  clearFallback() { for (const span of this.reader.chat.querySelectorAll('span[data-fq-underline]')) span.replaceWith(...span.childNodes); }
  render() {
    if (this.renderFrame || this.signal.aborted) return;
    this.renderFrame = requestAnimationFrame(() => {
      this.renderFrame = 0; if (this.signal.aborted) return;
      this.clearFallback(); const ranges = [];
      const messages = new Map([...this.reader.chat.querySelectorAll(':scope > .mes[mesid]')].map(node => [Number(node.getAttribute('mesid')), node]));
      for (const mark of this.marks()) {
        const message = messages.get(mark.id); if (!message || message.querySelector('.edit_textarea')) continue;
        const root = message.querySelector('.mes_text'); if (!root) continue;
        const text = root.textContent; let start = mark.start;
        if (text.slice(start, start + mark.quote.length) !== mark.quote) start = text.indexOf(mark.quote);
        if (start < 0) continue;
        const range = textRange(root, start, start + mark.quote.length); if (!range) continue;
        if (nodeElement(range.startContainer)?.closest('style,script,button,textarea,pre,code')) continue;
        ranges.push({ range, style: mark.style ?? 'solid' });
      }
      if (CSS.highlights && globalThis.Highlight) {
        CSS.highlights.set('fq-reader-underline', new Highlight(...ranges.filter(mark => mark.style !== 'wavy').map(mark => mark.range)));
        CSS.highlights.set('fq-reader-wave', new Highlight(...ranges.filter(mark => mark.style === 'wavy').map(mark => mark.range)));
      }
      else {
        // 老浏览器仅包裹文本节点，不替换卡片和它们的事件处理。
        for (const { range, style } of ranges.reverse()) {
          const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT), nodes = []; let node;
          if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) nodes.push(range.commonAncestorContainer);
          else while ((node = walker.nextNode())) if (range.intersectsNode(node)) nodes.push(node);
          for (const text of nodes.reverse()) {
            if (text.parentElement.closest('style,script,button,textarea,pre,code,[data-fq-underline]')) continue;
            const part = document.createRange(); part.setStart(text, text === range.startContainer ? range.startOffset : 0); part.setEnd(text, text === range.endContainer ? range.endOffset : text.length);
            if (part.collapsed) continue;
            const span = element('span', { 'data-fq-underline': style }); part.surroundContents(span);
          }
        }
      }
    });
  }
  story() { const c = this.reader.host.context(); return c.groups?.find(group => String(group.id) === String(c.groupId))?.name || c.characters?.[c.characterId]?.name || '故事摘记'; }
  async openShare(useSelection = false) {
    const selected = this.selection ? { ...this.selection } : null;
    const reader = this.reader, messages = [...reader.chat.querySelectorAll(':scope > .mes[mesid]')];
    if (!messages.length) { reader.notice('当前没有可以分享的章节。'); return; }
    this.closeShare?.(); this.toolbar.hidden = true; window.getSelection()?.removeAllRanges();
    const controller = new AbortController(), signal = controller.signal;
    const prefs = this.sharePrefs ?? { style: 'paper', layout: 'long', lineStyle: 'original' };
    const button = (action, text) => element('button', { type: 'button', 'data-share-action': action, text });
    const source = element('select', { 'aria-label': '分享内容' }, [element('option', { value: 'chapter', text: '整章 / 当前楼层' }), ...(selected ? [element('option', { value: 'selection', text: '选中的文字' })] : [])]);
    source.value = useSelection && selected ? 'selection' : 'chapter';
    const chapter = element('select', { 'aria-label': '分享章节' }, messages.map(message => element('option', { value: message.getAttribute('mesid'), text: `第${message.getAttribute('mesid')}章 · ${message.getAttribute('is_user') === 'true' ? 'user' : 'char'}` })));
    const current = reader.pager.active() ? reader.pager.current()?.node.getAttribute('mesid') : reader.anchor(.5)?.id;
    chapter.value = String(useSelection && selected ? selected.id : current ?? messages.at(-1).getAttribute('mesid'));
    const style = element('select', { 'aria-label': '分享图片样式' }, Object.entries(SHARE_STYLES).map(([key, palette]) => element('option', { value: key, text: palette.label })));
    const layout = element('select', { 'aria-label': '图片排版' }, [element('option', { value: 'long', text: '整章长图 · 一张到底' }), element('option', { value: 'cards', text: '分页卡片' })]);
    const lineStyle = element('select', { 'aria-label': '分享划线样式' }, [['original', '跟随原文划线'], ['solid', '统一直线'], ['wavy', '统一波浪线']].map(([value, text]) => element('option', { value, text })));
    style.value = prefs.style; layout.value = prefs.layout; lineStyle.value = prefs.lineStyle;
    const underline = element('input', { type: 'checkbox', checked: '' });
    const canvas = element('canvas', { width: '800', height: '1100', 'aria-label': '分享图片预览' });
    const preview = element('div', { class: 'fq-share-preview' }, [canvas]);
    const count = element('span', { role: 'status' }), status = element('p', { class: 'fq-share-note', role: 'status' });
    const prev = button('prev', '‹'), next = button('next', '›'), save = button('save', '保存整张长图');
    prev.setAttribute('aria-label', '上一张'); next.setAttribute('aria-label', '下一张');
    const dialog = this.dialog = element('dialog', { id: 'fq-share-dialog', 'aria-label': '生成分享图片' }, [
      element('div', { class: 'fq-share-heading' }, [element('strong', { text: '把故事带走' }), button('close', '收起')]),
      element('div', { class: 'fq-share-options' }, [source, chapter, style, layout, lineStyle, element('label', {}, [underline, document.createTextNode('显示划线')])]),
      preview, element('div', { class: 'fq-share-footer' }, [prev, count, next, save]), status,
    ]);
    const urls = new Set();
    let closed = false;
    const cleanup = () => {
      if (closed) return; closed = true; controller.abort(); dialog.remove(); canvas.width = canvas.height = 1;
      for (const url of urls) { URL.revokeObjectURL(url); this.urls.delete(url); }
      this.signal.removeEventListener('abort', cleanup);
      if (this.closeShare === cleanup) this.closeShare = null;
    };
    this.closeShare = cleanup; this.signal.addEventListener('abort', cleanup, { once: true });
    dialog.addEventListener('close', cleanup, { once: true });
    document.body.append(dialog); dialog.showModal();
    let page = 0, pages = [], text = '', marks = [], profile, family;
    const ctx = canvas.getContext('2d');
    const draw = () => {
      const long = layout.value === 'long'; dialog.dataset.shareLayout = layout.value;
      const result = renderShareImage(canvas, { profile, lines: pages[page] ?? [], text, marks, family, title: this.story(), chapter: chapter.value, excerpt: source.value === 'selection', page, count: pages.length, layout: layout.value, includeMarks: underline.checked, lineStyle: lineStyle.value });
      count.textContent = long ? `长图 · ${canvas.width} × ${canvas.height}` : `${page + 1} / ${pages.length}`;
      prev.hidden = next.hidden = long; prev.disabled = page === 0; next.disabled = page >= pages.length - 1;
      save.textContent = long ? '保存整张长图' : '保存这张卡片'; lineStyle.disabled = !underline.checked;
      status.textContent = long ? (result.scale < .98 ? '全部内容已排成一张长图，并等比例缩小。需要更大字号可切换分页卡片。' : '从上到下一张完整长图；可在预览里上下查看后保存。') : pages.length > 1 ? `共 ${pages.length} 张卡片，切换后逐张保存。` : 'PNG 图片，可保存到设备后分享。';
      this.sharePrefs = { style: style.value, layout: layout.value, lineStyle: lineStyle.value };
    };
    const prepare = () => {
      chapter.disabled = source.value === 'selection'; if (chapter.disabled && selected) chapter.value = String(selected.id);
      const node = messages.find(message => message.getAttribute('mesid') === chapter.value)?.querySelector('.mes_text');
      text = source.value === 'selection' && selected ? selected.quote : node?.innerText?.trim() ?? '';
      profile = shareProfile(style.value);
      family = reader.state.font === 'custom' ? getComputedStyle(reader.chat).getPropertyValue('--fq-reading-font') : (profile.font ?? getComputedStyle(reader.chat).getPropertyValue('--fq-reading-font')) || 'serif';
      const lines = wrapShareText(ctx, text, profile, family);
      pages = [];
      if (layout.value === 'long') pages.push(lines);
      else for (let i = 0; i < lines.length; i += 18) pages.push(lines.slice(i, i + 18));
      page = 0; marks = [];
      for (const mark of this.marks().filter(mark => String(mark.id) === chapter.value)) {
        const at = text.indexOf(mark.quote), decoration = mark.style ?? 'solid';
        if (at >= 0) marks.push({ start: at, end: at + mark.quote.length, style: decoration });
        else if (source.value === 'selection' && selected && mark.start < selected.end && mark.end > selected.start) marks.push({ start: Math.max(0, mark.start - selected.start), end: Math.min(text.length, mark.end - selected.start), style: decoration });
      }
      draw(); preview.scrollTop = 0;
    };
    for (const node of [source, chapter, style, layout]) node.addEventListener('change', prepare, { signal });
    for (const node of [lineStyle, underline]) node.addEventListener('change', draw, { signal });
    dialog.addEventListener('click', async event => {
      const action = event.target.closest('[data-share-action]')?.dataset.shareAction;
      if (action === 'close') dialog.close();
      if (action === 'prev' || action === 'next') { page = Math.max(0, Math.min(pages.length - 1, page + (action === 'next' ? 1 : -1))); draw(); preview.scrollTop = 0; }
      if (action === 'save') {
        save.disabled = true;
        const suffix = layout.value === 'long' ? '长图' : `卡片${page + 1}`;
        const filename = `${this.story().replace(/[\\/:*?"<>|]/g, '').slice(0, 35)}-第${chapter.value}章-${suffix}.png`;
        try {
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (closed || this.signal.aborted) return;
          if (!blob) throw new Error('此设备未能生成图片，可切换分页卡片后重试。');
          const url = URL.createObjectURL(blob); this.urls.add(url); urls.add(url);
          const link = element('a', { href: url, download: filename }); document.body.append(link); link.click(); link.remove();
          status.textContent = '图片已生成。手机若打开图片预览，可长按保存。';
        } catch (error) { if (!closed) status.textContent = error.message; }
        finally { if (!closed) save.disabled = false; }
      }
    }, { signal });
    prepare();
  }
}
