/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { fontStore, imageStore, prepareImage } from './assets.js';
import { element } from './ui.js';

export class ReaderCustomization {
  constructor(reader, signal) { this.reader = reader; this.signal = signal; signal.addEventListener('abort', () => { this.token = null; if (this.face) document.fonts.delete(this.face); this.gallery?.remove(); }, { once: true }); }
  async applyFont() {
    const reader = this.reader, s = reader.state;
    const signature = `${s.font}:${s.fontSource}:${s.fontURL}:${s.fontAsset}`;
    if (signature === this.signature) return;
    this.signature = signature; const token = this.token = {};
    if (this.face) { document.fonts.delete(this.face); this.face = null; }
    if (s.font !== 'custom' || s.fontSource === 'local') return;
    let source;
    try {
      if (s.fontSource === 'upload') {
        const record = await fontStore('get', null, s.fontAsset);
        if (!record?.blob) { reader.notice('请先上传并选择一个字体文件。'); return; }
        source = await record.blob.arrayBuffer();
      } else {
        if (!s.fontURL) return;
        const url = new URL(s.fontURL); if (!['https:', 'http:'].includes(url.protocol)) return;
        source = `url(${JSON.stringify(url.href)})`;
      }
      const face = new FontFace('FQReaderCustom', source, { display: 'swap' });
      await face.load();
      if (this.token !== token || this.signal.aborted) return;
      this.face = face; document.fonts.add(face);
      const anchor = reader.anchor(); reader.style(reader.chat, '--fq-reading-font', '"FQReaderCustom", "PingFang SC", system-ui, sans-serif');
      if (anchor) reader.restoreAnchor(anchor); reader.queueLayout(); reader.notice('自定义字体已应用。');
    } catch { if (this.token === token && !this.signal.aborted) reader.notice('字体未能加载，已保留系统字体。链接需直达字体文件并允许跨域访问。'); }
  }
  async listFonts() {
    const rows = await fontStore('list'); if (this.signal.aborted) return;
    const select = this.reader.panel.querySelector('#fq-fontAsset');
    select.replaceChildren(element('option', { value: '', text: '选择已上传字体' }), ...rows.map(row => element('option', { value: row.id, text: row.name })));
    select.value = this.reader.state.fontAsset;
  }
  async uploadFont(input) {
    const file = input.files?.[0]; input.value = ''; if (!file) return;
    if (!/\.(woff2?|ttf|otf)$/i.test(file.name) || file.size > 8 * 1024 * 1024) throw new Error('请选择不超过 8 MB 的 WOFF2、WOFF、TTF 或 OTF 字体。');
    const rows = await fontStore('list'); if (rows.length >= 12) throw new Error('最多保留 12 个字体，请先删除不用的字体。');
    const bytes = await file.arrayBuffer(); await new FontFace('FQReaderValidation', bytes).load();
    if (this.signal.aborted) return;
    const id = `font-${crypto.randomUUID()}`;
    await fontStore('put', { id, name: file.name, blob: file }); if (this.signal.aborted) return;
    this.reader.state.fontAsset = id; this.reader.state.fontSource = 'upload'; this.reader.setting('font', 'custom'); await this.listFonts();
  }
  async deleteFont() {
    await fontStore('delete', null, this.reader.state.fontAsset); this.reader.setting('fontAsset', ''); await this.listFonts();
  }
  async backgroundGallery() {
    this.gallery?.remove();
    const close = element('button', { type: 'button', text: '收起' });
    const grid = element('div', { class: 'fq-native-bg-grid' });
    const status = element('p', { role: 'status', text: '正在读取酒馆背景…' });
    const dialog = this.gallery = element('dialog', { id: 'fq-native-backgrounds', 'aria-label': '酒馆背景图库' }, [element('div', { class: 'fq-share-heading' }, [element('strong', { text: '复用酒馆背景' }), close]), status, grid]);
    document.body.append(dialog); dialog.showModal(); close.onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    let data;
    try {
      const response = await fetch('/api/backgrounds/all', { method: 'POST', headers: this.reader.host.context().getRequestHeaders?.() ?? { 'Content-Type': 'application/json' }, body: '{}', signal: this.signal });
      if (!response.ok) throw new Error('无法读取酒馆背景图库，请确认已登录酒馆。');
      data = await response.json();
    } catch (error) { if (!this.signal.aborted) status.textContent = error.message; return; }
    if (this.signal.aborted || !dialog.open) return;
    const urls = (Array.isArray(data) ? data : data.images ?? []).map(row => { const name = typeof row === 'string' ? row : row.filename; return name ? { name, url: new URL(`/backgrounds/${encodeURIComponent(name)}`, location.origin).href, thumb: `/thumbnail?type=bg&file=${encodeURIComponent(name)}` } : null; }).filter(Boolean);
    for (const url of this.reader.host.context().chatMetadata?.chat_backgrounds ?? []) {
      try { const parsed = new URL(url, location.origin); if (parsed.origin === location.origin) urls.push({ name: '聊天背景', url: parsed.href }); } catch { /* 忽略旧的无效链接。 */ }
    }
    status.textContent = urls.length ? '选择后自动压缩并复制到阅读图库，保留酒馆原图。' : '酒馆里还没有背景，请先在原生背景页上传。';
    let offset = 0;
    const more = element('button', { type: 'button', class: 'fq-gallery-more', text: '再显示 24 张' });
    const render = () => {
      for (const entry of urls.slice(offset, offset + 24)) {
        const button = element('button', { type: 'button', title: entry.name }, [element('img', { src: entry.thumb ?? entry.url, loading: 'lazy', alt: entry.name })]);
        button.addEventListener('click', async () => {
          button.disabled = true; status.textContent = '正在压缩并保存背景…';
          try {
            const image = await fetch(entry.url, { signal: this.signal }); if (!image.ok) throw new Error('背景下载失败。');
            const blob = await image.blob(), file = new File([blob], entry.name, { type: blob.type });
            const prepared = await prepareImage(file); if (this.signal.aborted) return;
            prepared.name = entry.name; const id = await imageStore('put', prepared); if (this.signal.aborted) return;
            this.reader.state.customImage = id; await this.reader.showCustomThumbnail(); this.reader.setting('background', 'custom'); dialog.close(); this.reader.notice('已复用并优化酒馆背景，原图保留。');
          } catch (error) { if (!this.signal.aborted) status.textContent = error.message; }
          finally { button.disabled = false; }
        }, { signal: this.signal }); grid.append(button);
      }
      offset += 24; more.hidden = offset >= urls.length;
    };
    more.addEventListener('click', render, { signal: this.signal }); dialog.append(more); render();
  }
}
