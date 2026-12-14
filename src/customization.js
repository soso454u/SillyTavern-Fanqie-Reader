/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { fontStore, imageStore, prepareImage } from './assets.js';
import { element, bindReaderModal } from './ui.js';
import { loadFontResource } from './fonts.js';

export class ReaderCustomization {
  constructor(reader, signal) {
    this.reader = reader; this.signal = signal;
    signal.addEventListener('abort', () => { this.token = null; this.fontRequest?.abort(); this.resource?.dispose(); this.resource = null; this.gallery?.remove(); }, { once: true });
  }
  fontSignature() { const s = this.reader.state; return `${s.font}:${s.fontSource}:${s.fontURL}:${s.fontAsset}:${s.customFont}:${this.fontRevision ?? 0}`; }
  readingFamily() {
    const s = this.reader.state;
    const family = s.fontSource === 'local' ? s.customFont : this.signature === this.fontSignature() ? this.resource?.family : '';
    return family ? `${JSON.stringify(family)}, "PingFang SC", system-ui, sans-serif` : '"PingFang SC", system-ui, sans-serif';
  }
  async applyFont() {
    const reader = this.reader, s = reader.state, signature = this.fontSignature();
    if (signature === this.signature) return;
    this.signature = signature; const token = this.token = {};
    this.fontRequest?.abort(); this.fontRequest = new AbortController();
    this.resource?.dispose(); this.resource = null;
    if (s.font !== 'custom' || s.fontSource === 'local') return;
    let resource;
    try {
      const record = s.fontSource === 'upload' ? await fontStore('get', null, s.fontAsset) : { source: 'url', url: s.fontURL };
      if (this.token !== token || this.signal.aborted) return;
      if (!record || !(record.blob || record.url || record.source === 'local')) { reader.notice('请先选择已保存的字体。'); return; }
      resource = await loadFontResource(record, this.fontRequest.signal);
      if (this.token !== token || this.signal.aborted) { resource.dispose(); return; }
      this.resource = resource;
      const scrollToken = reader.scrollGeneration, anchor = reader.layoutAnchor(); reader.style(reader.chat, '--fq-reading-font', this.readingFamily()); reader.syncGlobalFont();
      if (anchor) reader.restoreLayoutAnchor(anchor, scrollToken); else reader.queueLayout(true);
      // 只验证少量常用字符；其余分片由浏览器随实际正文加载。
      await document.fonts.load(`18px ${JSON.stringify(resource.family)}`, '书籍模式 Aa 0123');
      if (this.token === token && !this.signal.aborted) { reader.queueLayout(true); reader.notice(`自定义字体已应用${resource.originalFamily ? '：' + resource.originalFamily : ''}。`); }
    } catch (error) {
      resource?.dispose();
      if (this.token === token && !this.signal.aborted) {
        this.resource = null; this.signature = null;
        reader.style(reader.chat, '--fq-reading-font', '"PingFang SC", system-ui, sans-serif'); reader.syncGlobalFont(); reader.queueLayout(true);
        reader.notice(`字体未能加载：${error.message} 请确认链接允许跨域访问。`);
      }
    }
  }
  async listFonts() {
    const rows = await fontStore('list'); if (this.signal.aborted) return;
    // 旧网络字体仍按原字段生效，同时保留到字体库，避免更换链接后丢失。
    const s = this.reader.state;
    if (!this.migratedLegacy && s.fontURL && !rows.some(row => row.url === s.fontURL) && rows.length < 12) {
      const record = { id: `font-${crypto.randomUUID()}`, name: s.customFont || new URL(s.fontURL).hostname, source: 'url', url: s.fontURL };
      await fontStore('put', record); if (this.signal.aborted) return; rows.push(record);
    }
    this.migratedLegacy = true; this.fontRows = rows;
    const select = this.reader.panel.querySelector('#fq-fontAsset');
    select.replaceChildren(element('option', { value: '', text: '选择已保存字体' }), ...rows.map(row => element('option', { value: row.id, text: row.name })));
    select.value = this.reader.state.fontAsset;
    this.syncFontName();
  }
  syncFontName() {
    const row = this.fontRows?.find(row => row.id === this.reader.state.fontAsset);
    this.reader.panel.querySelector('#fq-font-name').value = row?.name ?? '';
  }
  async saveFont() {
    const s = this.reader.state;
    if (s.fontSource === 'upload') { await this.renameFont(); return; }
    if (s.fontSource === 'url' ? !s.fontURL : !s.customFont) throw new Error('请先填写字体链接或本机字体名称。');
    const rows = await fontStore('list');
    const old = rows.find(row => s.fontSource === 'url' ? row.url === s.fontURL : row.source === 'local' && row.family === s.customFont);
    if (!old && rows.length >= 12) throw new Error('最多保留 12 个字体，请先删除不用的字体。');
    const name = this.reader.panel.querySelector('#fq-font-name').value.trim();
    const record = { id: old?.id ?? `font-${crypto.randomUUID()}`, name: name || this.resource?.originalFamily || s.customFont || new URL(s.fontURL).hostname, source: s.fontSource, ...(s.fontSource === 'url' ? { url: s.fontURL } : { family: s.customFont }) };
    await fontStore('put', record); if (this.signal.aborted) return;
    this.reader.state.fontSource = 'upload'; this.reader.setting('fontAsset', record.id); await this.listFonts(); this.reader.notice('字体已保存，可随时切换。');
  }
  async renameFont() {
    const id = this.reader.state.fontAsset, name = this.reader.panel.querySelector('#fq-font-name').value.trim();
    if (!id || !name) throw new Error('请先选择字体并填写自定义名称。');
    const record = await fontStore('get', null, id); if (!record || this.signal.aborted) return;
    await fontStore('put', { ...record, name: name.slice(0, 100) }); if (!this.signal.aborted) await this.listFonts();
  }
  async uploadFont(input) {
    const file = input.files?.[0]; input.value = ''; if (!file) return;
    if (!/\.(woff2?|ttf|otf)$/i.test(file.name) || file.size > 8 * 1024 * 1024) throw new Error('请选择不超过 8 MB 的 WOFF2、WOFF、TTF 或 OTF 字体。');
    const rows = await fontStore('list'); if (rows.length >= 12) throw new Error('最多保留 12 个字体，请先删除不用的字体。');
    const bytes = await file.arrayBuffer(); await new FontFace('FQReaderValidation', bytes).load();
    if (this.signal.aborted) return;
    const id = `font-${crypto.randomUUID()}`, name = this.reader.panel.querySelector('#fq-font-name').value.trim() || file.name;
    await fontStore('put', { id, name, blob: file, source: 'upload' }); if (this.signal.aborted) return;
    this.reader.state.fontAsset = id; this.reader.state.fontSource = 'upload'; this.reader.setting('font', 'custom'); await this.listFonts();
  }
  async deleteFont() {
    const id = this.reader.state.fontAsset; if (!id) return;
    const row = this.fontRows?.find(row => row.id === id);
    await fontStore('delete', null, id); if (this.signal.aborted) return;
    if (row?.url && this.reader.state.fontURL === row.url) this.reader.state.fontURL = '';
    this.fontRevision = (this.fontRevision ?? 0) + 1;
    this.reader.state.fontAsset = ''; this.reader.state.fontSource = 'upload'; this.reader.setting('font', 'system'); await this.listFonts();
  }
  async backgroundGallery() {
    this.galleryRelease?.(); this.gallery?.remove();
    const close = element('button', { type: 'button', text: '收起' });
    const grid = element('div', { class: 'fq-native-bg-grid' });
    const status = element('p', { role: 'status', text: '正在读取酒馆背景…' });
    const dialog = this.gallery = element('dialog', { id: 'fq-native-backgrounds', 'aria-label': '酒馆背景图库' }, [element('div', { class: 'fq-share-heading' }, [element('strong', { text: '复用酒馆背景' }), close]), status, grid]);
    document.body.append(dialog);
    const releaseModal = this.galleryRelease = bindReaderModal(dialog, () => dialog.close(), this.signal, { escape: false });
    dialog.showModal(); close.onclick = () => dialog.close();
    dialog.addEventListener('close', () => { releaseModal(); dialog.remove(); }, { once: true });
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
            this.reader.setting('customImage', id); await this.reader.showCustomThumbnail(); dialog.close(); this.reader.notice('已复用并优化酒馆背景，原图保留。');
          } catch (error) { if (!this.signal.aborted) status.textContent = error.message; }
          finally { button.disabled = false; }
        }, { signal: this.signal }); grid.append(button);
      }
      offset += 24; more.hidden = offset >= urls.length;
    };
    more.addEventListener('click', render, { signal: this.signal }); dialog.append(more); render();
  }
}
