/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 全屏氛围动效：粒子只用 CSS 动画驱动，不占用脚本帧循环；层不接收指针事件。
const rand = (min, max) => min + Math.random() * (max - min);
const pick = list => list[Math.floor(Math.random() * list.length)];
const svg = (viewBox, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none" focusable="false">${body}</svg>`;
const PETALS = ['#f7b6c6', '#f4a3b8', '#fbd0da', '#eea0b5', '#f9c4d2'];
const LEAVES = ['#7fae6e', '#6c9e5e', '#9cc28a', '#5f8f55', '#8db87a'];
const HEARTS = ['#ff8fab', '#ff6f91', '#ffb3c6', '#f7a1b5', '#ff9eb8'];
const rain = storm => () => {
  const h = rand(storm ? 26 : 16, storm ? 44 : 30), d = storm ? rand(.38, .62) : rand(.6, 1.05);
  return { vars: { x: `${rand(-8, storm ? 125 : 112)}%`, w: '1.4px', h: `${h}px`, d: `${d}s`, delay: `${-rand(0, d)}s`, dx: storm ? '-24vw' : '-6vw', r: storm ? '13deg' : '4deg', o: rand(.38, .72).toFixed(2) },
    markup: svg('0 0 2 40', '<line x1="1" y1="1" x2="1" y2="39" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>') };
};
const EFFECTS = {
  rain: { count: 60, make: rain(false) },
  storm: { count: 120, make: rain(true), flash: true },
  snow: { count: 46, make() {
    const s = rand(4, 11), d = rand(9, 18), flake = Math.random() < .45;
    return { vars: { x: `${rand(0, 100)}%`, w: `${s}px`, h: `${s}px`, d: `${d}s`, delay: `${-rand(0, d)}s`, dx: `${rand(-6, 6).toFixed(1)}vw`, r: `${rand(-180, 180).toFixed(0)}deg`, o: rand(.55, .95).toFixed(2) },
      markup: flake
        ? svg('0 0 20 20', '<path d="M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9" fill="none" stroke="#8fa3ba" stroke-width="1" stroke-linecap="round"/>')
        : svg('0 0 20 20', '<circle cx="10" cy="10" r="8" fill="#fff" stroke="#9fb1c5" stroke-width="2"/>') };
  } },
  meteor: { count: 10, make(index) {
    const d = rand(4.5, 8.5), len = rand(110, 190), id = `fq-ambient-meteor-${index}`;
    return { vars: { x: `${rand(25, 115)}%`, y: `${rand(-8, 38)}%`, w: `${len}px`, h: '3px', d: `${d}s`, delay: `${-rand(0, d)}s`, o: rand(.7, 1).toFixed(2) },
      markup: svg('0 0 100 4', `<defs><linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".15" stop-color="currentColor" stop-opacity=".75"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><rect x="0" y="1" width="100" height="2" rx="1" fill="url(#${id})"/>`) };
  } },
  petal: { count: 22, make() {
    const s = rand(10, 18), d = rand(9, 16);
    return { vars: { x: `${rand(-5, 105)}%`, w: `${s}px`, h: `${s}px`, d: `${d}s`, delay: `${-rand(0, d)}s`, dx: `${rand(-26, 10).toFixed(1)}vw`, r: `${rand(240, 720).toFixed(0)}deg`, ft: `${rand(1.1, 2.3).toFixed(2)}s`, o: rand(.7, .95).toFixed(2) },
      markup: svg('0 0 20 20', `<path d="M10 3.2C12.6.6 18.4 3.4 17.3 10.2 16.4 15.7 12 19.2 10 19.4 8 19.2 3.6 15.7 2.7 10.2 1.6 3.4 7.4.6 10 3.2Z" fill="${pick(PETALS)}"/><path d="M10 6.5V15" stroke="#fff" stroke-opacity=".45" stroke-width=".8" stroke-linecap="round"/>`) };
  } },
  bamboo: { count: 16, make() {
    const s = rand(18, 30), d = rand(10, 17);
    return { vars: { x: `${rand(-5, 105)}%`, w: `${s}px`, h: `${(s * .34).toFixed(1)}px`, d: `${d}s`, delay: `${-rand(0, d)}s`, dx: `${rand(-22, 14).toFixed(1)}vw`, r: `${rand(160, 540).toFixed(0)}deg`, ft: `${rand(1.4, 2.6).toFixed(2)}s`, o: rand(.7, .95).toFixed(2) },
      markup: svg('0 0 32 11', `<path d="M.8 5.5C6.5.9 20 .3 31.2 5.5 20 10.7 6.5 10.1.8 5.5Z" fill="${pick(LEAVES)}"/><path d="M3 5.5H28" stroke="#fff" stroke-opacity=".38" stroke-width=".7" stroke-linecap="round"/>`) };
  } },
  heart: { count: 18, make() {
    const s = rand(9, 17), d = rand(7, 13);
    return { vars: { x: `${rand(0, 100)}%`, w: `${s}px`, h: `${s}px`, d: `${d}s`, delay: `${-rand(0, d)}s`, dx: `${rand(-9, 9).toFixed(1)}vw`, r: `${rand(-25, 25).toFixed(0)}deg`, o: rand(.55, .9).toFixed(2) },
      markup: svg('0 0 20 18', `<path d="M10 17C4.3 12.6 1 9.5 1 5.6 1 3 3 1 5.5 1 7.4 1 9 2.1 10 3.7 11 2.1 12.6 1 14.5 1 17 1 19 3 19 5.6 19 9.5 15.7 12.6 10 17Z" fill="${pick(HEARTS)}"/>`) };
  } },
};
export const AMBIENT_EFFECTS = Object.freeze(Object.keys(EFFECTS));

export class AmbientEffects {
  constructor() { this.layer = null; this.effect = 'off'; }
  sync(effect) {
    const next = EFFECTS[effect] ? effect : 'off';
    if (next === this.effect && (next === 'off' || this.layer?.isConnected)) return;
    this.effect = next;
    if (next === 'off') { this.layer?.remove(); this.layer = null; return; }
    const config = EFFECTS[next];
    // 窄屏减少粒子数量，手机上保持流畅。
    const count = Math.max(4, Math.round(config.count * Math.min(1, Math.max(.55, innerWidth / 1100))));
    const particles = Array.from({ length: count }, (_, index) => {
      const { vars, markup } = config.make(index);
      const node = document.createElement('span');
      node.className = `fq-ambient-particle fq-ambient-${next}`;
      for (const [name, value] of Object.entries(vars)) node.style.setProperty(`--fq-amb-${name}`, String(value));
      node.innerHTML = markup;
      return node;
    });
    if (config.flash) particles.push(Object.assign(document.createElement('i'), { className: 'fq-ambient-flash' }));
    this.layer ??= Object.assign(document.createElement('div'), { id: 'fq-ambient' });
    this.layer.setAttribute('aria-hidden', 'true');
    this.layer.dataset.effect = next;
    this.layer.replaceChildren(...particles);
    if (!this.layer.isConnected) document.body.append(this.layer);
  }
  destroy() { this.sync('off'); }
}
