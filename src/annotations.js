/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';

const SHARE_STYLES = {
  paper: ['纸笺', '#f6f0e3', '#39372f', '#af452f'],
  mist: ['晨光', '#fff0e2', '#37484c', '#607b83', '#e5f4f3'],
  night: ['夜读', '#242523', '#eee6d8', '#efaa85'],
  plain: ['留白', '#ffffff', '#262a28', '#75836d'],
};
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
    this.toolbar = element('div', { id: 'fq-selection-tools', hidden: '', role: 'toolbar', 'aria-label': '选中文字操作' }, [button('copy', '复制'), button('underline', '划线'), button('share', '分享选段'), button('chapter', '分享本章')]);
    document.body.append(this.toolbar);
    this.toolbar.addEventListener('pointerdown', event => event.preventDefault(), { signal });
    this.toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-selection-action]')?.dataset.selectionAction; if (!action || !this.selection) return;
      if (action === 'copy') navigator.clipboard.writeText(this.selection.quote).catch(() => this.reader.notice('复制失败，请使用系统复制菜单。'));
      if (action === 'underline') this.toggleUnderline();
      if (action === 'share' || action === 'chapter') this.openShare(action === 'share');
    }, { signal });
    document.addEventListener('selectionchange', () => {
      clearTimeout(this.selectionTimer); this.selectionTimer = setTimeout(() => this.readSelection(), 140);
    }, { signal });
    reader.chat.addEventListener('scroll', () => { this.toolbar.hidden = true; }, { signal, passive: true });
    signal.addEventListener('abort', () => {
      clearTimeout(this.selectionTimer); cancelAnimationFrame(this.renderFrame); this.toolbar.remove(); this.dialog?.remove();
      CSS.highlights?.delete('fq-reader-underline'); this.clearFallback(); for (const url of this.urls) URL.revokeObjectURL(url);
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
    this.selection = { id, start, end: start + quote.length, quote, root };
    const marked = this.marks().some(mark => mark.id === id && mark.start < start + quote.length && mark.end > start);
    this.toolbar.querySelector('[data-selection-action="underline"]').textContent = marked ? '取消划线' : '划线';
    this.toolbar.hidden = false;
  }
  toggleUnderline() {
    const mark = this.selection; if (!mark || !this.reader.chatKey) return;
    const rows = this.marks(), overlaps = row => row.id === mark.id && row.start < mark.end && row.end > mark.start;
    const next = rows.some(overlaps) ? rows.filter(row => !overlaps(row)) : [...rows, { id: mark.id, start: mark.start, end: mark.end, quote: mark.quote }].slice(-300);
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
        ranges.push(range);
      }
      if (CSS.highlights && globalThis.Highlight) CSS.highlights.set('fq-reader-underline', new Highlight(...ranges));
      else {
        // 老浏览器仅包裹文本节点，不替换卡片和它们的事件处理。
        for (const range of ranges.reverse()) {
          const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT), nodes = []; let node;
          if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) nodes.push(range.commonAncestorContainer);
          else while ((node = walker.nextNode())) if (range.intersectsNode(node)) nodes.push(node);
          for (const text of nodes.reverse()) {
            if (text.parentElement.closest('style,script,button,textarea,pre,code,[data-fq-underline]')) continue;
            const part = document.createRange(); part.setStart(text, text === range.startContainer ? range.startOffset : 0); part.setEnd(text, text === range.endContainer ? range.endOffset : text.length);
            if (part.collapsed) continue;
            const span = element('span', { 'data-fq-underline': '' }); part.surroundContents(span);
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
    this.dialog?.remove(); this.toolbar.hidden = true; window.getSelection()?.removeAllRanges();
    const button = (action, text) => element('button', { type: 'button', 'data-share-action': action, text });
    const source = element('select', { 'aria-label': '分享内容' }, [element('option', { value: 'chapter', text: '整章 / 当前楼层' }), ...(selected ? [element('option', { value: 'selection', text: '选中的文字' })] : [])]);
    source.value = useSelection && selected ? 'selection' : 'chapter';
    const chapter = element('select', { 'aria-label': '分享章节' }, messages.map(message => element('option', { value: message.getAttribute('mesid'), text: `第 ${message.getAttribute('mesid')} 章 · ${message.getAttribute('is_user') === 'true' ? 'user' : 'char'}` })));
    chapter.value = String(useSelection && selected ? selected.id : reader.anchor(.5)?.id ?? messages.at(-1).getAttribute('mesid'));
    const style = element('select', { 'aria-label': '分享图片样式' }, Object.entries(SHARE_STYLES).map(([key, palette]) => element('option', { value: key, text: palette[0] })));
    const underline = element('input', { type: 'checkbox', checked: '' });
    const canvas = element('canvas', { width: '800', height: '1100', 'aria-label': '分享图片预览' });
    const count = element('span', { role: 'status' }), status = element('p', { class: 'fq-share-note', role: 'status' });
    const prev = button('prev', '‹'), next = button('next', '›'); prev.setAttribute('aria-label', '上一张'); next.setAttribute('aria-label', '下一张');
    const dialog = this.dialog = element('dialog', { id: 'fq-share-dialog', 'aria-label': '生成分享图片' }, [
      element('div', { class: 'fq-share-heading' }, [element('strong', { text: '把故事带走' }), button('close', '收起')]),
      element('div', { class: 'fq-share-options' }, [source, chapter, style, element('label', {}, [underline, document.createTextNode('显示划线')])]),
      element('div', { class: 'fq-share-preview' }, [canvas]),
      element('div', { class: 'fq-share-footer' }, [prev, count, next, button('save', '保存这张图片')]), status,
    ]);
    document.body.append(dialog); dialog.showModal();
    let page = 0, pages = [], text = '', palette, marks = [];
    const ctx = canvas.getContext('2d');
    const draw = () => {
      palette = SHARE_STYLES[style.value]; const lines = pages[page] ?? [];
      canvas.height = Math.max(560, 220 + lines.length * 51);
      const h = canvas.height;
      if (palette[4]) { const gradient = ctx.createLinearGradient(0, 0, 800, h); gradient.addColorStop(0, palette[1]); gradient.addColorStop(1, palette[4]); ctx.fillStyle = gradient; } else ctx.fillStyle = palette[1];
      ctx.fillRect(0, 0, 800, h); ctx.fillStyle = palette[2]; ctx.textBaseline = 'top';
      ctx.font = '500 25px system-ui'; ctx.fillText(this.story().slice(0, 25), 60, 48, 680);
      ctx.globalAlpha = .55; ctx.font = '18px system-ui'; ctx.fillText(`第 ${chapter.value} 章 · ${source.value === 'selection' ? '文字摘录' : '故事片段'}`, 60, 88); ctx.globalAlpha = 1;
      ctx.font = `30px ${getComputedStyle(reader.chat).getPropertyValue('--fq-reading-font') || 'serif'}`;
      for (let index = 0; index < lines.length; index++) {
        const line = lines[index], y = 146 + index * 51; ctx.fillStyle = palette[2]; ctx.fillText(line.text, 60, y);
        if (underline.checked) for (const mark of marks) {
          const a = Math.max(mark.start, line.start), b = Math.min(mark.end, line.end); if (b <= a) continue;
          const x = 60 + ctx.measureText(text.slice(line.start, a)).width, width = ctx.measureText(text.slice(a, b)).width;
          ctx.strokeStyle = palette[3]; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(x, y + 38); ctx.lineTo(x + width, y + 38); ctx.stroke();
        }
      }
      ctx.globalAlpha = .3; ctx.strokeStyle = palette[3]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(60, h - 62); ctx.lineTo(740, h - 62); ctx.stroke();
      ctx.globalAlpha = .6; ctx.fillStyle = palette[2]; ctx.font = '15px system-ui'; ctx.fillText('SELENE · 故事摘记', 60, h - 42); ctx.textAlign = 'right'; ctx.fillText(`${page + 1} / ${pages.length}`, 740, h - 42); ctx.textAlign = 'left'; ctx.globalAlpha = 1;
      count.textContent = `${page + 1} / ${pages.length}`; prev.disabled = page === 0; next.disabled = page >= pages.length - 1;
    };
    const prepare = () => {
      const node = messages.find(message => message.getAttribute('mesid') === chapter.value)?.querySelector('.mes_text');
      text = source.value === 'selection' && selected ? selected.quote : node?.innerText?.trim() ?? '';
      chapter.disabled = source.value === 'selection'; if (chapter.disabled && selected) chapter.value = String(selected.id);
      ctx.font = `30px ${getComputedStyle(reader.chat).getPropertyValue('--fq-reading-font') || 'serif'}`;
      const lines = []; let line = '', start = 0, offset = 0;
      for (const char of text) {
        if (char === '\n' || line && ctx.measureText(line + char).width > 680) {
          lines.push({ text: line, start, end: offset }); line = ''; start = offset + (char === '\n' ? 1 : 0);
          if (char === '\n') { offset++; continue; }
        }
        line += char; offset += char.length;
      }
      if (line || !lines.length) lines.push({ text: line, start, end: offset });
      pages = []; for (let i = 0; i < lines.length; i += 18) pages.push(lines.slice(i, i + 18)); page = 0;
      marks = [];
      for (const mark of this.marks().filter(mark => String(mark.id) === chapter.value)) {
        let at = text.indexOf(mark.quote); if (at >= 0) marks.push({ start: at, end: at + mark.quote.length });
        else if (source.value === 'selection' && selected && mark.start < selected.end && mark.end > selected.start) marks.push({ start: Math.max(0, mark.start - selected.start), end: Math.min(text.length, mark.end - selected.start) });
      }
      status.textContent = pages.length > 1 ? `本章自动排成 ${pages.length} 张，切换后逐张保存。只保存到设备，不自动发布。` : 'PNG 图片，可保存到设备后分享。'; draw();
    };
    for (const node of [source, chapter]) node.addEventListener('change', prepare, { signal: this.signal });
    for (const node of [style, underline]) node.addEventListener('change', draw, { signal: this.signal });
    dialog.addEventListener('click', async event => {
      const action = event.target.closest('[data-share-action]')?.dataset.shareAction;
      if (action === 'close') dialog.close();
      if (action === 'prev' || action === 'next') { page = Math.max(0, Math.min(pages.length - 1, page + (action === 'next' ? 1 : -1))); draw(); }
      if (action === 'save') {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); if (!blob || this.signal.aborted) return;
        const url = URL.createObjectURL(blob); this.urls.add(url);
        const link = element('a', { href: url, download: `${this.story().replace(/[\\/:*?"<>|]/g, '').slice(0, 35)}-第${chapter.value}章-${page + 1}.png` }); document.body.append(link); link.click(); link.remove();
        status.textContent = '图片已生成。手机若打开预览，可长按图片保存。';
      }
    }, { signal: this.signal });
    dialog.addEventListener('close', () => { dialog.remove(); for (const url of this.urls) URL.revokeObjectURL(url); this.urls.clear(); }, { once: true });
    prepare();
  }
}
