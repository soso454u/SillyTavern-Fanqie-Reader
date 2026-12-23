/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const KEY = 'fanqie_reader';
export const VERSION = 1;
export const PALETTES = {
  white: ['纸白', '#faf9f5', '#efeee9', '#ffffff', '#333631', '#6c7368', '#daddd4', '#60745b', '#eef0e9'],
  apricot: ['米杏', '#f6f0e3', '#e9e3d7', '#fbf7ef', '#39372f', '#70695e', '#d8d0c0', '#af452f', '#eee7d9'],
  bamboo: ['竹青', '#edf2e7', '#e0e7db', '#f5f8ef', '#344235', '#687663', '#cdd8c6', '#526c43', '#e1e9d8'],
  blue: ['雾蓝', '#edf1f4', '#dfe5eb', '#f6f8fa', '#35414c', '#6a7681', '#cbd5df', '#526f8a', '#e1e7ee'],
  pink: ['淡粉', '#f8eef0', '#eddee2', '#fff7f8', '#4c3c42', '#826b74', '#e2cfd6', '#966174', '#f0e0e6'],
  jjwxc: ['晋江绿', '#edf7ef', '#edf7ef', '#edf7ef', '#3f4b43', '#6b786e', '#d2dfd5', '#566e5c', '#e3f0e6'],
  night: ['夜墨', '#242523', '#1c1e1c', '#2b2d29', '#d2c7b5', '#aaa596', '#484b42', '#efaa85', '#33362f'],
};
export const ART_BACKGROUNDS = [
  ['piano-shadow', '窗边琴影'], ['rain-moon', '雨窗夜月'], ['velvet-rose', '暗红玫瑰'],
];
export const BUILTIN_BACKGROUNDS = [
  ['paper', '原色纸张'], ['bamboo', '疏影竹墨'], ['mountain', '远山烟雨'],
  ['linen', '亚麻纸纹'], ['night', '墨色夜读'], ...ART_BACKGROUNDS,
];
export const BACKGROUNDS = [
  ['none', '无背景'], ['native', '跟随酒馆原生背景'],
  ...BUILTIN_BACKGROUNDS, ['custom', '自定义上传'],
];
export const MARK_STYLES = ['solid', 'wavy', 'hl-amber', 'hl-sage', 'hl-rose', 'hl-slate'];
export const COMMENT_VIBES = {
    mixed: {
        label: '真实番茄风',
        instruction: '模拟番茄小说真实读者群像：混合嗑糖尖叫、细节推理、玩梗吐槽、心疼角色和催更党，语气自然口语化，像真人在熬夜追更。',
    },
    ship: {
        label: '嗑糖发疯',
        instruction: '读者全是嗑学家和感情线狂热粉，专注抓眼神拉丝、醋意、口是心非和宿命感，适当带点可爱的尖叫与颜文字，但不要油腻。',
    },
    detective: {
        label: '伏笔推理党',
        instruction: '读者全是拿着放大镜看文的细节控，擅长分析人物动机、前后伏笔、台词潜台词和世界观线索，评论精炼有料。',
    },
    meme: {
        label: '沙雕玩梗',
        instruction: '读者全是段子手和弹幕神评，擅长用简短反差感吐槽、玩梗接龙，每条不超过 35 字，节奏轻快。',
    },
    blend: {
        label: '四种混合',
        instruction: '同时模拟四组书友：真实番茄风的自然追更感想、嗑糖发疯的感情线讨论、伏笔推理党的细节分析、沙雕玩梗的轻松吐槽。段评和章评整体须覆盖这四种口吻，均衡分配，不要所有评论都写成同一种风格。',
    },
};
export const READING_FONTS = {
  system: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
  song: '"Noto Serif CJK SC", "Songti SC", SimSun, serif',
  hei: '"Heiti SC", SimHei, "Microsoft YaHei", sans-serif',
  kai: '"Kaiti SC", KaiTi, STKaiti, serif',
};
// 沉浸模式「···」菜单的可选项；toolbar 数组即显示顺序，未列出的项目隐藏。
export const TOOLBAR_ITEMS = [
  ['directory', '章节目录'], ['settings', '阅读设置'], ['share', '分享本章'], ['listen', '听书'], ['excerpts', '摘录本'], ['palette', '快捷指令'], ['bookshelf', '我的书架'],
  ['scroll', '连续滑动'], ['pages', '左右翻页'], ['resume', '恢复翻页'], ['reveal', '唤出顶栏'], ['exit', '退出沉浸'],
];
export const DEFAULT_TOOLBAR = Object.freeze(['directory', 'settings', 'share', 'listen', 'scroll', 'pages', 'resume', 'reveal', 'exit']);
const toolbarIds = new Set(TOOLBAR_ITEMS.map(([id]) => id));
// 阅读方案只含外观字段；聊天记录、主题库、图库与功能开关不在其中。
export const PRESET_KEYS = Object.freeze([
  'readerStyle', 'theme', 'customColors', 'colors', 'unified', 'surfaces', 'paperOpacity', 'panelOpacity', 'paperGrain', 'eyeCareWarmth', 'eyeCareDim',
  'size', 'leading', 'paragraph', 'letter', 'gutter', 'floorGap', 'indent', 'align', 'width', 'font', 'customFont', 'fontSource', 'fontURL', 'fontAsset', 'separator', 'dropCap', 'dialogueHighlight',
  'background', 'customImage', 'bgOpacity', 'mask', 'fit', 'attachment', 'bgScope', 'mode', 'method', 'animation', 'twoPage',
]);
export const BUILTIN_PRESETS = Object.freeze([
  { id: 'day', name: '日间', note: '米杏纸色 · 关闭护眼', settings: { theme: 'apricot', customColors: false, eyeCareWarmth: 0, eyeCareDim: 0 } },
  { id: 'night', name: '夜间', note: '夜墨纸色 · 微暖', settings: { theme: 'night', customColors: false, eyeCareWarmth: 0.06, eyeCareDim: 0 } },
  { id: 'focus', name: '专注', note: '沉浸全屏 · 无背景', settings: { mode: 'immersive', background: 'none', dialogueHighlight: false, dropCap: false, leading: 2.05, paragraph: 1, width: 760 } },
  { id: 'mobile', name: '手机', note: '19px · 上下滑动', settings: { size: 19, leading: 1.9, paragraph: 0.8, letter: 0, gutter: 14, width: 0, method: 'scroll', animation: 'none', twoPage: false } },
  // 成套预设会互相切换，未强调的排版项也写明中性值，避免残留上一套的缩进、留白或首字下沉。
  { id: 'classic', name: '宋刻古籍', note: '宋体 · 首字下沉 · 章题', settings: { theme: 'apricot', customColors: false, eyeCareWarmth: 0, eyeCareDim: 0, font: 'song', leading: 2, paragraph: 0.6, letter: 0.5, gutter: 0, width: 0, indent: 'two', align: 'justify', separator: 'chapter', dropCap: true } },
  { id: 'bunko', name: '文库本', note: '16px · 窄栏留白 · 细线', settings: { theme: 'white', customColors: false, eyeCareWarmth: 0, eyeCareDim: 0, size: 16, font: 'system', leading: 1.75, paragraph: 0.5, letter: 0, gutter: 32, width: 0, indent: 'two', align: 'left', separator: 'line', dropCap: false } },
  { id: 'magazine', name: '现代杂志', note: '18px · 宽松段距 · 雾蓝', settings: { theme: 'blue', customColors: false, eyeCareWarmth: 0, eyeCareDim: 0, size: 18, font: 'system', leading: 2.1, paragraph: 1.2, letter: 0, gutter: 0, width: 820, indent: 'none', align: 'left', separator: 'ornament', dropCap: false } },
  { id: 'nightread', name: '夜读', note: '夜墨 · 宋体 · 暖光', settings: { theme: 'night', customColors: false, eyeCareWarmth: 0.08, eyeCareDim: 0, size: 18, font: 'song', leading: 2, paragraph: 0.8, letter: 0, gutter: 0, width: 0, indent: 'none', align: 'left', separator: 'line', dropCap: false } },
]);
export const DEFAULTS = Object.freeze({
  version: VERSION, enabled: true, nativeUI: true, readerStyle: 'fanqie', theme: 'auto', customColors: false, unified: true,
  colors: { paper: '#f6f0e3', ink: '#39372f', canvas: '#e9e3d7', panel: '#fbf7ef', accent: '#af452f', quote: '#af452f' },
  size: 18, leading: 1.95, paragraph: 0.9, letter: 0, gutter: 0, floorGap: 0,
  indent: 'none', align: 'left', width: 0, font: 'system', globalFont: false, customFont: '', fontSource: 'local', fontURL: '', fontAsset: '', separator: 'line',
  background: 'none', customImage: 'custom', bgOpacity: 0.18, mask: 0.55, fit: 'cover', attachment: 'fixed', bgScope: 'reading',
  appearancePolicy: 'full', fusionBackground: 'native', fusionCustomImage: 'custom', libraryReturnMode: '',
  mode: 'native', method: 'pages', animation: 'none', userStyle: 'line',
  avatar: 'auto', name: 'auto', time: 'auto', tokens: 'auto', timer: 'auto', chapter: 'auto', actions: 'auto', prompt: 'auto', modelIcon: 'auto',
  textEdit: 'menu', immersiveInput: 'toggle', ambientEffect: 'off', selectionTools: true, dailyExcerpt: true, backupReminder: '14', paperOpacity: 1, panelOpacity: 1, paperGrain: false, surfaces: 'harmonious',
  enableBookshelf: false, enableLorePopover: false, enableTextReplacer: false, enableVolumeFrontispiece: false, hideNonGreetingSwipes: false, enableMoodRibbon: false, enableParaComments: false, dialogueTint: false, focusSpotlight: false,
  commentApiMode: 'st-quiet', commentApiBaseUrl: '', commentApiModel: '', commentVibe: 'mixed', commentCustomPrompt: '',
  dialogueHighlight: false, dropCap: false, twoPage: false, pageSound: false,
  eyeCareWarmth: 0, eyeCareDim: 0, autoScrollSpeed: 3, generationFollow: true,
  immersiveAutoHide: false, readingProgress: false,
  progressChapter: false, progressFloor: false, progressPercent: false, progressRemaining: false,
  tapZoneMode: 'edge', desktopShortcuts: false,
  remember: true, toolbar: [...DEFAULT_TOOLBAR], themes: [], presets: [], records: {}, annotations: {},
});
const ranges = {
  size: [12, 30], leading: [1.3, 3], paragraph: [0, 2], letter: [0, 3], gutter: [0, 64], floorGap: [0, 60], width: [0, 1600],
  bgOpacity: [0, 1], mask: [0, 1], paperOpacity: [0, 1], panelOpacity: [0, 1],
  eyeCareWarmth: [0, 0.4], eyeCareDim: [0, 0.45], autoScrollSpeed: [1, 10],
};
const choices = { backupReminder: ['off', '7', '14', '30'], commentApiMode: ['st-quiet', 'main-hook', 'openai'], commentVibe: Object.keys(COMMENT_VIBES), tapZoneMode: ['edge', 'onehand-right', 'onehand-left', 'swipe-only'], appearancePolicy: ['full', 'fusion', 'library'], libraryReturnMode: ['standard', 'illustrated', 'light'], immersiveInput: ['toggle', 'pinned'], ambientEffect: ['off', 'rain', 'storm', 'snow', 'meteor', 'petal', 'bamboo', 'heart'], fusionBackground: BACKGROUNDS.map(x => x[0]), readerStyle: ['fanqie', 'jjwxc'], theme: ['auto', ...Object.keys(PALETTES)], indent: ['none', 'two'], align: ['left', 'justify'], font: ['system', 'song', 'hei', 'kai', 'custom'], separator: ['none', 'line', 'chapter', 'ornament'], background: BACKGROUNDS.map(x => x[0]), fit: ['cover', 'contain', 'tile', 'center'], attachment: ['fixed', 'scroll'], bgScope: ['reading', 'global'], mode: ['native', 'standard', 'illustrated', 'light', 'immersive'], method: ['scroll', 'pages'], animation: ['none', 'slide', 'paper'], userStyle: ['line', 'unified'], ...Object.fromEntries(['avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions'].map(k => [k, ['auto', 'show', 'hide']])) };
// 保留酒馆外观沿用旧融合模式的背景键，和全覆盖、书架分开保存。
export function backgroundKey(state) {
  return state.appearancePolicy === 'fusion' || state.mode === 'native' ? 'fusionBackground' : 'background';
}
export function effectiveBackground(state) { return state[backgroundKey(state)]; }
export function imageKey(state) { return backgroundKey(state) === 'fusionBackground' ? 'fusionCustomImage' : 'customImage'; }
export function effectiveImage(state) { return state[imageKey(state)]; }
export function normalizeMarks(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter(mark => Number.isSafeInteger(mark?.id) && mark.id >= 0 && Number.isSafeInteger(mark.start) && Number.isSafeInteger(mark.end) && mark.start >= 0 && mark.end > mark.start && typeof mark.quote === 'string' && mark.quote.length > 0 && mark.quote.length <= 10000)
    .slice(-500)
    .map(({ id, start, end, quote, style, note, updatedAt }) => {
      const clean = { id, start, end, quote, style: MARK_STYLES.includes(style) ? style : 'solid' };
      if (typeof note === 'string' && note.trim()) clean.note = note.trim().slice(0, 1000);
      if (Number.isSafeInteger(updatedAt) && updatedAt > 0) clean.updatedAt = updatedAt;
      return clean;
    });
}
function normalizeReadingDays(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const days = Object.entries(value).filter(([day, seconds]) => /^\d{4}-\d\d-\d\d$/.test(day) && Number.isSafeInteger(seconds) && seconds > 0)
    .sort(([a], [b]) => a < b ? -1 : 1).slice(-1100).map(([day, seconds]) => [day, Math.min(86400, seconds)]);
  return days.length ? Object.fromEntries(days) : null;
}
export function normalizeRecord(record) {
  if (!record || typeof record !== 'object') return { id: 0, ratio: 0, readingSeconds: 0, bookmarks: [], titles: {} };
  const n = Number(record.id);
  const ratio = Number(record.ratio);
  const titles = {};
  if (record.titles && typeof record.titles === 'object' && !Array.isArray(record.titles)) {
    for (const [floorKey, entry] of Object.entries(record.titles).slice(0, 500)) {
      if (!/^\d+$/.test(floorKey) || !entry) continue;
      if (typeof entry === 'string') {
        const title = entry.trim().slice(0, 60);
        if (title) titles[floorKey] = { title, tag: '' };
      } else if (typeof entry === 'object') {
        const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 60) : '';
        const tag = typeof entry.tag === 'string' ? entry.tag.trim().slice(0, 20) : '';
        if (title || tag) titles[floorKey] = { title, tag };
      }
    }
  }
  const normalized = {
    id: Number.isSafeInteger(n) ? Math.max(0, n) : 0,
    ratio: Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0,
    bookmarks: Array.isArray(record.bookmarks) ? [...new Set(record.bookmarks.filter(x => Number.isSafeInteger(x) && x >= 0))].slice(0, 500) : [],
    readingSeconds: Number.isSafeInteger(record.readingSeconds) ? Math.max(0, Math.min(31536000, record.readingSeconds)) : 0,
    titles,
  };
  const readingDays = normalizeReadingDays(record.readingDays);
  if (readingDays) normalized.readingDays = readingDays;
  if (record.bookPreset && typeof record.bookPreset === 'object' && !Array.isArray(record.bookPreset)) {
    normalized.bookPreset = {
      active: record.bookPreset.active === true,
      settings: presetSnapshot(normalize(record.bookPreset.settings ?? {}, false)),
    };
  }
  if (Number.isSafeInteger(record.updatedAt) && record.updatedAt > 0) normalized.updatedAt = record.updatedAt;
  // 末屏可能同时显示多层。保留原定位锚点，用读到末尾时的总层数判断是否仍已读完。
  if (Number.isSafeInteger(record.endAt) && record.endAt > normalized.id) normalized.endAt = record.endAt;
  return normalized;
}
export function mergeRecords(primary, secondary) {
  const a = primary ? normalizeRecord(primary) : null;
  const b = secondary ? normalizeRecord(secondary) : null;
  if (!a) return b ?? normalizeRecord({});
  if (!b) return a;
  const aTime = a.updatedAt ?? 0, bTime = b.updatedAt ?? 0;
  const preferred = aTime !== bTime ? aTime > bTime ? a : b : a.id !== b.id ? a.id > b.id ? a : b : a.ratio !== b.ratio ? a.ratio > b.ratio ? a : b : a;
  const fallback = preferred === a ? b : a;
  if (!preferred.endAt) delete fallback.endAt;
  const readingDays = a.readingDays || b.readingDays ? { ...b.readingDays } : null;
  for (const [day, seconds] of Object.entries(a.readingDays ?? {})) readingDays[day] = Math.max(readingDays[day] ?? 0, seconds);
  const mergedReadingDays = normalizeReadingDays(readingDays);
  return {
    ...fallback, ...preferred,
    bookmarks: [...new Set([...fallback.bookmarks, ...preferred.bookmarks])].slice(-500),
    readingSeconds: Math.max(a.readingSeconds, b.readingSeconds),
    ...(mergedReadingDays ? { readingDays: mergedReadingDays } : {}),
    titles: { ...fallback.titles, ...preferred.titles },
  };
}
export function mergeMarks(primary, secondary) {
  const map = new Map();
  for (const mark of [...normalizeMarks(secondary), ...normalizeMarks(primary)]) {
    const key = `${mark.id}:${mark.start}:${mark.end}:${mark.quote}`;
    const previous = map.get(key);
    if (!previous || (mark.updatedAt ?? 0) >= (previous.updatedAt ?? 0)) map.set(key, mark);
  }
  return [...map.values()].sort((a, b) => a.id - b.id || a.start - b.start).slice(-500);
}
export function normalize(input = {}, includeLibrary = true) {
  const value = structuredClone(DEFAULTS);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return value;
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const n = input[key];
    if (typeof n === 'number' && Number.isFinite(n)) value[key] = Math.max(min, Math.min(max, n));
  }
  if (value.gutter > 0) value.gutter = Math.max(8, value.gutter);
  if (value.width > 0) value.width = Math.max(320, value.width);
  for (const [key, options] of Object.entries({ ...choices, prompt: ['auto', 'show', 'hide'], modelIcon: ['auto', 'show', 'hide'], textEdit: ['off', 'menu', 'immersive', 'all'], fontSource: ['local', 'url', 'upload'], surfaces: ['harmonious', 'manual'] })) if (options.includes(input[key])) value[key] = input[key];
  for (const key of ['enableBookshelf', 'enableLorePopover', 'enableTextReplacer', 'enableVolumeFrontispiece', 'hideNonGreetingSwipes', 'enableMoodRibbon', 'enableParaComments', 'dialogueTint', 'focusSpotlight', 'desktopShortcuts', 'enabled', 'nativeUI', 'remember', 'customColors', 'unified', 'selectionTools', 'dailyExcerpt', 'globalFont', 'dialogueHighlight', 'dropCap', 'paperGrain', 'twoPage', 'pageSound', 'generationFollow', 'immersiveAutoHide', 'readingProgress']) if (typeof input[key] === 'boolean') value[key] = input[key];
  for (const key of ['progressChapter', 'progressFloor', 'progressPercent', 'progressRemaining']) if (typeof input[key] === 'boolean') value[key] = input[key];
  for (const key of ['customImage', 'fusionCustomImage']) if (typeof input[key] === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(input[key])) value[key] = input[key];
  for (const key of ['commentApiModel', 'commentCustomPrompt']) if (typeof input[key] === 'string') value[key] = input[key].trim().slice(0, key === 'commentCustomPrompt' ? 1000 : 200);
  if (typeof input.commentApiBaseUrl === 'string' && input.commentApiBaseUrl.trim()) { try { const url = new URL(input.commentApiBaseUrl.trim()); if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) value.commentApiBaseUrl = url.href.slice(0, 2048).replace(/\/+$/, ''); } catch {} }
  if (typeof input.customFont === 'string') value.customFont = input.customFont.replace(/[;{}<>\n\r]/g, '').slice(0, 100);
  if (typeof input.fontURL === 'string') { try { const url = new URL(input.fontURL); if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) value.fontURL = url.href.slice(0, 2048); } catch { /* 空链接继续用系统字体。 */ } }
  if (typeof input.fontAsset === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(input.fontAsset)) value.fontAsset = input.fontAsset;
  for (const key of Object.keys(value.colors)) if (/^#[\da-f]{6}$/i.test(input.colors?.[key])) value.colors[key] = input.colors[key];
  if (Array.isArray(input.toolbar)) value.toolbar = [...new Set(input.toolbar.filter(id => toolbarIds.has(id)))];
  if (includeLibrary) {
    if (input.annotations && typeof input.annotations === 'object') {
      for (const [key, entries] of Object.entries(input.annotations).slice(-30)) {
        if (!Array.isArray(entries)) continue;
        Object.defineProperty(value.annotations, key, { value: normalizeMarks(entries), enumerable: true, writable: true, configurable: true });
      }
    }
    if (Array.isArray(input.themes)) value.themes = input.themes.slice(0, 20).filter(t => typeof t?.name === 'string').map(t => ({ name: t.name.slice(0, 40), settings: normalize(t.settings, false) }));
    if (Array.isArray(input.presets)) {
      const presets = new Map();
      for (const p of input.presets) if (typeof p?.id === 'string' && /^[\w-]{1,40}$/.test(p.id) && typeof p.name === 'string' && p.name.trim() && !presets.has(p.id) && presets.size < 12) presets.set(p.id, { id: p.id, name: p.name.trim().slice(0, 40), settings: presetFields(normalize(p.settings, false)) });
      value.presets = [...presets.values()];
    }
    if (input.records && typeof input.records === 'object') {
      for (const [key, record] of Object.entries(input.records).slice(-30)) {
        if (!record || typeof record !== 'object') continue;
        Object.defineProperty(value.records, key, { value: normalizeRecord(record), enumerable: true, writable: true, configurable: true });
      }
    }
  }
  return value;
}
export function luminance(hex) {
  const c = hex.match(/[\da-f]{2}/gi).map(v => parseInt(v, 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
}
export function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function mix(a, b, amount) {
  const channels = hex => hex.match(/[\da-f]{2}/gi).map(x => parseInt(x, 16));
  const x = channels(a), y = channels(b);
  return '#' + x.map((v, i) => Math.round(v * (1 - amount) + y[i] * amount).toString(16).padStart(2, '0')).join('');
}
export function readable(ink, paper) {
  if (contrast(ink, paper) >= 4.5) return ink;
  const rgb = ink.match(/[\da-f]{2}/gi).map(v => parseInt(v, 16));
  const chroma = Math.max(...rgb) - Math.min(...rgb);
  if (chroma <= 14 && contrast(ink, paper) < 2.2) {
    const dark = contrast('#242523', paper), light = contrast('#faf9f5', paper);
    if (Math.max(dark, light) >= 4.5) return dark >= light ? '#242523' : '#faf9f5';
    return contrast('#000000', paper) >= contrast('#ffffff', paper) ? '#000000' : '#ffffff';
  }
  const pole = contrast('#000000', paper) >= contrast('#ffffff', paper) ? '#000000' : '#ffffff';
  if (contrast(pole, paper) < 4.5) return pole;
  let low = 0, high = 1;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (contrast(mix(ink, pole, mid), paper) >= 4.52) high = mid;
    else low = mid;
  }
  const adjusted = mix(ink, pole, high);
  return contrast(adjusted, paper) >= 4.5 ? adjusted : pole;
}
export function resolveColors(state, dark) {
  const autoTheme = dark ? 'night' : state.readerStyle === 'jjwxc' ? 'jjwxc' : 'apricot';
  const p = PALETTES[state.theme === 'auto' ? autoTheme : state.theme];
  const colors = Object.fromEntries(['paper', 'canvas', 'panel', 'ink', 'muted', 'line', 'accent', 'soft'].map((k, i) => [k, p[i + 1]]));
  colors.quote = colors.accent;
  if (state.customColors) {
    Object.assign(colors, state.colors);
    if (state.unified) colors.canvas = colors.panel = colors.paper;
    else if (state.surfaces === 'harmonious') {
      colors.canvas = mix(colors.paper, readable(colors.ink, colors.paper), .06);
      colors.panel = mix(colors.paper, luminance(colors.paper) < .18 ? '#30322e' : '#ffffff', .35);
    }
  }
  colors.ink = readable(colors.ink, colors.paper);
  colors.immersivePaper = mix(colors.canvas, colors.paper, state.paperOpacity);
  colors.uiInk = readable(colors.ink, colors.panel);
  colors.uiAccent = readable(colors.accent, colors.panel);
  colors.canvasInk = readable(colors.ink, colors.canvas);
  colors.quote = readable(colors.quote, colors.paper);
  colors.readingMuted = readable(colors.muted, colors.paper);
  colors.muted = readable(colors.muted, colors.panel);
  colors.onAccent = readable('#ffffff', colors.accent);
  colors.selection = mix(colors.paper, colors.accent, .30);
  if (contrast(colors.selection, colors.paper) < 1.2) colors.selection = mix(colors.paper, colors.ink, .22);
  colors.selectionInk = contrast('#20241f', colors.selection) > contrast('#fffdf7', colors.selection) ? '#20241f' : '#fffdf7';
  if (contrast(colors.selectionInk, colors.selection) < 7) colors.selection = mix(colors.selection, colors.selectionInk === '#20241f' ? '#ffffff' : '#151715', .35);
  colors.readingSoft = state.customColors ? mix(colors.paper, colors.ink, .06) : colors.soft;
  if (state.customColors) {
    colors.soft = mix(colors.panel, colors.uiInk, .06);
    colors.line = mix(colors.panel, colors.uiInk, .22);
  }
  colors.scheme = luminance(colors.panel) < 0.18 ? 'dark' : 'light';
  return colors;
}
export function themeSnapshot(state) {
  const copy = normalize(state, false);
  delete copy.records; delete copy.themes; delete copy.annotations; delete copy.enabled; delete copy.toolbar; delete copy.presets;
  return copy;
}
// 已保存的方案只有一套背景，重新加载时直接读取，避免从默认配置再次选取。
function presetFields(state) {
  const copy = {};
  for (const key of PRESET_KEYS) copy[key] = structuredClone(state[key]);
  return copy;
}
export function presetSnapshot(state) {
  return { ...presetFields(state), background: effectiveBackground(state), customImage: effectiveImage(state) };
}
export function mergePreset(state, settings = {}) {
  const next = { ...state };
  for (const key of PRESET_KEYS) if (Object.hasOwn(settings, key) && key !== 'background' && key !== 'customImage') next[key] = structuredClone(settings[key]);
  if (Object.hasOwn(settings, 'background')) next[backgroundKey(next)] = settings.background;
  if (Object.hasOwn(settings, 'customImage')) next[imageKey(next)] = settings.customImage;
  return next;
}
