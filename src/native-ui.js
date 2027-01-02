/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 原生 UI 色板属于酒馆主题，不参与书籍配色。各模式只临时同步手机顶部 theme-color。
export class NativeUIColorBridge {
  constructor(reader, signal) {
    this.reader = reader;
    this.signal = signal;
    this.original = new Map();
    this.observer = new MutationObserver(() => this.refresh());
    signal.addEventListener('abort', () => this.restore(), { once: true });
  }
  sync(colors = this.reader.panel?.fqResolvedColors) {
    if (!colors || this.signal.aborted) return;
    const { state } = this.reader;
    if (!state.nativeUI) return this.restore();
    const library = state.appearancePolicy === 'library' && state.mode === 'immersive';
    const editorial = this.reader.enhancements?.editorial;
    // 书架与整页工具共用面板色。阅读页隐藏酒馆顶栏，不能沿用之前的展开状态。
    const reading = state.mode === 'immersive' && (library
      ? !editorial?.home && !editorial?.library?.expanded
      : !document.body?.hasAttribute('data-fq-revealed'));
    const followHost = state.mode === 'native' || state.appearancePolicy === 'fusion' || (reading && state.background === 'native');
    document.documentElement?.toggleAttribute('data-fq-panel-top', !followHost && !reading);
    if (followHost) {
      if (!document.body) return this.restore();
      this.followHost();
      return;
    }
    this.stopFollowingHost();
    this.setColor(reading ? colors.immersivePaper : colors.panel);
  }
  setColor(next) {
    if (this.color === next) return;
    if (!next) return this.restoreMeta();
    this.color = next;
    this.refresh();
  }
  followHost() {
    if (this.hostWatch) return this.scheduleSample();
    this.hostEvents = new AbortController();
    const { signal } = this.hostEvents;
    const schedule = () => this.scheduleSample();
    this.hostWatch = new MutationObserver(schedule);
    this.hostWatch.observe(document.head, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['href', 'media', 'disabled'] });
    for (const node of [document.documentElement, document.body, document.getElementById('top-bar'), document.getElementById('top-settings-holder')]) {
      if (!node) continue;
      this.hostWatch.observe(node, { attributes: true, attributeFilter: ['style', 'class', 'data-theme', 'data-color-scheme'] });
      node.addEventListener('transitionend', event => {
        if (event.target === node && event.propertyName === 'background-color') schedule();
      }, { signal });
    }
    document.head.addEventListener('load', schedule, { capture: true, signal });
    window.addEventListener('resize', schedule, { passive: true, signal });
    this.reader.media?.addEventListener('change', schedule, { signal });
    schedule();
  }
  scheduleSample() {
    if (this.sampleFrame) return;
    this.sampleFrame = requestAnimationFrame(() => {
      this.sampleFrame = 0;
      this.setColor(this.hostColor());
    });
  }
  stopFollowingHost() {
    if (!this.hostWatch) return;
    this.hostWatch.disconnect();
    this.hostWatch = null;
    this.hostEvents.abort();
    cancelAnimationFrame(this.sampleFrame);
    this.sampleFrame = 0;
  }
  hostColor() {
    // 只把 CSS 颜色叠在一个像素上，不载入壁纸，也不读取聊天内容。
    if (!this.pixel) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      this.pixel = canvas.getContext('2d', { willReadFrequently: true });
    }
    const ctx = this.pixel;
    if (!ctx) return null;
    ctx.clearRect(0, 0, 1, 1);
    const paint = color => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
    };
    const layer = node => {
      if (!node) return false;
      const css = getComputedStyle(node);
      if (css.display === 'none' || css.visibility !== 'visible' || Number(css.opacity) === 0) return false;
      ctx.globalAlpha = Number(css.opacity);
      paint(css.backgroundColor);
      const gradient = css.backgroundImage;
      if (gradient.startsWith('linear-gradient(')) {
        const stops = gradient.match(/(?:rgba?|oklch|oklab|lab|lch|color)\([^()]+\)/g);
        const upwards = /^linear-gradient\((?:to top|0deg)/.test(gradient);
        if (stops?.length) paint(upwards ? stops.at(-1) : stops[0]);
      }
      return true;
    };
    layer(document.documentElement);
    layer(document.body);
    layer(document.getElementById('bg1'));
    layer(document.getElementById('bg_custom'));
    const top = document.getElementById('top-bar');
    const holder = document.getElementById('top-settings-holder');
    if (this.reader.state.mode === 'immersive' && (this.reader.state.appearancePolicy === 'library' || !document.body.hasAttribute('data-fq-revealed'))) {
      layer(this.reader.sheld);
      layer(this.reader.chat);
      layer(this.reader.readerTop);
    } else {
      layer(top);
      layer(holder);
    }
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return a ? '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('') : null;
  }
  resume() {
    if (this.hostWatch) return this.scheduleSample();
    if (!this.color || this.resumeFrame) return;
    // 从后台或页面缓存恢复时，系统栏可能仍使用旧色，即使 DOM 里的值没变。
    this.resumeFrame = requestAnimationFrame(() => {
      this.resumeFrame = 0;
      this.refresh(true);
    });
  }
  refresh(reapply = false) {
    if (!this.color) return;
    this.observer.disconnect();
    const metas = [];
    for (const meta of document.head.querySelectorAll('meta')) {
      if (meta === this.ownMeta) continue;
      // 酒馆可能先插入空标签，再补 name。只监听标签，不观察样式表或正文变化。
      if (meta.name.toLowerCase() === 'theme-color') metas.push(meta);
      else this.observer.observe(meta, { attributes: true, attributeFilter: ['name'] });
    }
    // 只有条件配色时，补一条无条件的后备色，避免切换明暗时回落到宿主主题。
    if (!metas.some(meta => !meta.getAttribute('media'))) {
      this.ownMeta ??= document.createElement('meta');
      this.ownMeta.name = 'theme-color';
      this.ownMeta.removeAttribute('media');
      if (this.ownMeta.parentNode !== document.head) document.head.append(this.ownMeta);
      metas.push(this.ownMeta);
    } else if (this.ownMeta) {
      this.ownMeta.remove();
      this.ownMeta = null;
    }
    for (const [meta] of this.original) if (!metas.includes(meta)) this.original.delete(meta);
    for (const meta of metas) {
      const now = meta.getAttribute('content');
      // 外部更新时记录最新原生值；退出全覆盖不会恢复为旧主题的颜色。
      const previous = this.original.get(meta);
      if (meta !== this.ownMeta && (!previous || now !== previous.applied)) {
        this.original.set(meta, { content: now, applied: this.color });
      } else if (previous) previous.applied = this.color;
      if (reapply || now !== this.color) meta.setAttribute('content', this.color);
      this.observer.observe(meta, { attributes: true, attributeFilter: ['name', 'content', 'media'] });
    }
    this.observer.observe(document.head, { childList: true });
  }
  restore() {
    document.documentElement?.removeAttribute('data-fq-panel-top');
    this.stopFollowingHost();
    this.restoreMeta();
  }
  restoreMeta() {
    if (this.resumeFrame) cancelAnimationFrame(this.resumeFrame);
    this.resumeFrame = 0;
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
