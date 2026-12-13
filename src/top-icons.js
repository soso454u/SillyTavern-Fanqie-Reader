/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';

// 顶栏图标单独存放，不进入阅读主题、方案和「恢复全部默认」。
const TOP_ICON_STORE = 'fanqie_reader_top_icons';
const TOP_ICON_MAX = 160 * 1024;
const TOP_ICON_SIZE = 128;
const TOP_ICON_KEY = /^[\w-]{1,80}$/;

export function topIconDrawers() {
  return [...document.querySelectorAll('#top-settings-holder > .drawer')].flatMap(drawer => {
    const toggle = drawer.querySelector(':scope > .drawer-toggle'), icon = toggle?.querySelector('.drawer-icon');
    const key = drawer.id || icon?.id;
    if (!icon || !key || !TOP_ICON_KEY.test(key)) return [];
    const label = drawer.id === 'fq-reader-drawer' ? '书籍模式' : (icon.getAttribute('title') || toggle.getAttribute('title') || key).trim();
    const glyph = [...icon.classList].filter(name => name.startsWith('fa-') && name !== 'fa-fw').join(' ');
    return [{ drawer, icon, key, label, glyph }];
  });
}
function validTopIcon(src) {
  if (typeof src !== 'string' || !src || src.length > TOP_ICON_MAX * 1.4) return '';
  if (/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(src)) return src;
  try {
    const url = new URL(src, location.href);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    // 站内路径保留相对写法，换设备或换地址访问酒馆时仍可用。
    return src.startsWith('/') && !src.startsWith('//') ? src : url.href;
  } catch { return ''; }
}
export function topIconMap(context) {
  const raw = context?.extensionSettings?.[TOP_ICON_STORE], map = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, src] of Object.entries(raw)) { const value = validTopIcon(src); if (TOP_ICON_KEY.test(key) && value) map[key] = value; }
  }
  return map;
}
const topIconCSS = src => `url("${src.replace(/["\\\n\r]/g, c => encodeURIComponent(c))}")`;
const readTopIconFile = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error('读取图片失败，请换一张试试。'));
  reader.readAsDataURL(file);
});
async function topIconData(file) {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file?.type || '')) throw new Error('请选择 PNG、JPG、WebP、GIF 或 SVG 图片。');
  if (file.type === 'image/svg+xml') {
    if (file.size > TOP_ICON_MAX) throw new Error('SVG 图标太大，请控制在 160 KB 以内。');
    return readTopIconFile(file);
  }
  if (file.size > 20 * 1024 * 1024) throw new Error('图片太大，请选择 20 MB 以内的图片。');
  // 位图缩到图标尺寸再保存，避免把原图写进酒馆设置。
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, TOP_ICON_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = element('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const data = canvas.toDataURL('image/png');
  if (data.length > TOP_ICON_MAX * 1.4) throw new Error('图标压缩后仍然太大，请换一张更简单的图片。');
  return data;
}
export class TopIconCustomizer {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal; this.touched = new Set(); this.pending = null;
    signal.addEventListener('abort', () => this.clear(), { once: true });
  }
  context() { return this.reader.host.context(); }
  sync() {
    const map = topIconMap(this.context());
    for (const { icon, key } of topIconDrawers()) {
      const src = map[key];
      if (src) { icon.setAttribute('data-fq-custom-icon', ''); icon.style.setProperty('--fq-top-icon', topIconCSS(src)); this.touched.add(icon); }
      else if (this.touched.has(icon)) { icon.removeAttribute('data-fq-custom-icon'); icon.style.removeProperty('--fq-top-icon'); this.touched.delete(icon); }
    }
  }
  clear() {
    for (const icon of this.touched) { icon.removeAttribute('data-fq-custom-icon'); icon.style.removeProperty('--fq-top-icon'); }
    this.touched.clear();
  }
  write(key, src) {
    const context = this.context(), map = topIconMap(context);
    if (src) map[key] = src; else delete map[key];
    if (Object.keys(map).length) context.extensionSettings[TOP_ICON_STORE] = map;
    else delete context.extensionSettings[TOP_ICON_STORE];
    context.saveSettingsDebounced?.();
    this.refresh();
  }
  refresh() {
    this.sync(); this.render();
    this.reader.enhancements?.editorial?.refreshShortcuts();
    this.reader.enhancements?.editorial?.home?.refreshMine?.();
  }
  mount(group) {
    this.group = group; this.list = group.querySelector('.fq-top-icon-list'); this.file = group.querySelector('input[type="file"]');
    const signal = this.signal, notice = text => this.reader.notice(text);
    group.addEventListener('toggle', () => { if (group.open) this.render(); }, { signal });
    group.addEventListener('click', event => {
      const button = event.target.closest('[data-top-icon-op]'); if (!button) return;
      const op = button.dataset.topIconOp, row = button.closest('[data-top-icon]'), key = row?.dataset.topIcon;
      if (op === 'reset-all') {
        const context = this.context(); delete context.extensionSettings[TOP_ICON_STORE]; context.saveSettingsDebounced?.();
        this.refresh(); notice('顶栏图标已全部恢复默认。'); return;
      }
      if (!key) return;
      if (op === 'upload') { this.pending = key; this.file.value = ''; this.file.click(); }
      if (op === 'reset') { this.write(key, ''); notice(`「${row.dataset.label}」已恢复默认图标。`); }
      if (op === 'link') {
        const form = row.querySelector('.fq-top-icon-link'); form.hidden = !form.hidden;
        if (!form.hidden) form.querySelector('input').focus();
      }
    }, { signal });
    group.addEventListener('submit', event => {
      const form = event.target.closest('.fq-top-icon-link'); if (!form) return;
      event.preventDefault();
      const row = form.closest('[data-top-icon]'), value = validTopIcon(form.querySelector('input').value.trim());
      if (!value) { notice('请填写 http(s) 图片链接，或以 / 开头的酒馆内图片路径。'); return; }
      this.write(row.dataset.topIcon, value); notice(`「${row.dataset.label}」已换成链接图片。`);
    }, { signal });
    this.file.addEventListener('change', async () => {
      const key = this.pending, file = this.file.files?.[0]; this.pending = null;
      if (!key || !file) return;
      try { this.write(key, await topIconData(file)); notice('顶栏图标已更换。'); }
      catch (error) { notice(error.message); }
    }, { signal });
  }
  render() {
    if (!this.list || !this.group?.open) return;
    const map = topIconMap(this.context());
    this.list.replaceChildren(...topIconDrawers().map(({ key, label, glyph }) => {
      const src = map[key];
      const preview = element('span', { class: 'fq-top-icon-preview', 'aria-hidden': 'true' }, [src ? element('img', { src, alt: '' }) : element('i', { class: `fa-solid ${glyph}` })]);
      const op = (name, text) => element('button', { type: 'button', 'data-top-icon-op': name, text });
      const reset = op('reset', '默认'); reset.hidden = !src;
      return element('div', { class: 'fq-top-icon-row', 'data-top-icon': key, 'data-label': label }, [
        preview, element('span', { class: 'fq-top-icon-name', text: label }),
        element('div', { class: 'fq-top-icon-actions' }, [op('upload', '上传'), op('link', '链接'), reset]),
        element('form', { class: 'fq-top-icon-link', hidden: '', novalidate: '' }, [element('input', { type: 'text', inputmode: 'url', autocomplete: 'off', spellcheck: 'false', maxlength: '2048', placeholder: 'https://… 或 /user/images/…', 'aria-label': `${label}图标链接`, value: src && !src.startsWith('data:') ? src : '' }), element('button', { type: 'submit', text: '使用' })]),
      ]);
    }));
  }
}
