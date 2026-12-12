/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 原生 UI 色板属于酒馆主题，不参与书籍配色。全覆盖和书架模式只临时同步手机顶部 theme-color。
export class NativeUIColorBridge {
  constructor(reader, signal) {
    this.reader = reader;
    this.original = new Map();
    this.observer = new MutationObserver(() => this.refresh());
    signal.addEventListener('abort', () => this.restore(), { once: true });
  }
  sync(colors = this.reader.panel?.fqResolvedColors) {
    if (!colors || !this.reader.active) return;
    const { state } = this.reader;
    if (!state.nativeUI || state.mode === 'native' || state.appearancePolicy === 'fusion') {
      this.restore();
      return;
    }
    const home = state.appearancePolicy === 'library' && this.reader.enhancements?.editorial.home;
    const paper = state.mode === 'immersive' && state.background !== 'native' && !document.body.hasAttribute('data-fq-revealed');
    const next = home ? colors.soft : paper ? colors.immersivePaper : colors.panel;
    if (this.color === next) return;
    this.color = next;
    this.refresh();
  }
  refresh() {
    if (!this.color) return;
    this.observer.disconnect();
    this.observer.observe(document.head, { childList: true });
    let metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    if (!metas.length) {
      this.ownMeta = document.createElement('meta');
      this.ownMeta.name = 'theme-color';
      document.head.append(this.ownMeta);
      metas = [this.ownMeta];
    }
    for (const [meta] of this.original) if (!metas.includes(meta)) this.original.delete(meta);
    for (const meta of metas) {
      const now = meta.getAttribute('content');
      // 外部更新时记录最新原生值；退出全覆盖不会恢复为旧主题的颜色。
      const previous = this.original.get(meta);
      if (meta !== this.ownMeta && (!previous || now !== previous.applied)) {
        this.original.set(meta, { content: now, applied: this.color });
      } else if (previous) previous.applied = this.color;
      if (now !== this.color) meta.setAttribute('content', this.color);
      this.observer.observe(meta, { attributes: true, attributeFilter: ['content'] });
    }
  }
  restore() {
    this.color = null;
    this.observer.disconnect();
    for (const [meta, { content, applied }] of this.original) {
      if (meta.getAttribute('content') !== applied) continue;
      if (content === null) meta.removeAttribute('content');
      else meta.setAttribute('content', content);
    }
    this.original.clear();
    this.ownMeta?.remove();
    this.ownMeta = null;
  }
}

// ST 切换主题会重写 #custom-style.textContent，CSSStyleSheet 实例会被重建。
// 使用 style 元素自身的 media 限制：重写 CSS 不会解除隔离，也不改动原始主题内容。
export class NativeThemeIsolation {
  constructor(signal) {
    this.active = false;
    this.observer = new MutationObserver(() => this.refresh());
    signal.addEventListener('abort', () => this.sync(false), { once: true });
  }
  sync(active) {
    if (!active) {
      this.active = false;
      this.observer.disconnect();
      this.restore();
      return;
    }
    if (!this.active) {
      this.active = true;
      this.observer.observe(document.head, { childList: true });
    }
    this.refresh();
  }
  restore() {
    if (this.node?.getAttribute('media') === 'not all') {
      if (this.originalMedia === null) this.node.removeAttribute('media');
      else this.node.setAttribute('media', this.originalMedia);
    }
    this.node = null;
  }
  refresh() {
    if (!this.active) return;
    const node = document.querySelector('style#custom-style');
    if (node !== this.node) {
      this.restore();
      this.node = node;
      this.originalMedia = node?.getAttribute('media') ?? null;
      this.observer.disconnect();
      this.observer.observe(document.head, { childList: true });
      if (node) this.observer.observe(node, { attributes: true, attributeFilter: ['media'] });
    }
    if (node && node.getAttribute('media') !== 'not all') {
      // 如果宿主重设 media，保留其新值供退出全覆盖时恢复。
      this.originalMedia = node.getAttribute('media');
      node.setAttribute('media', 'not all');
    }
  }
}
