/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { DEFAULTS, COMMENT_VIBES, PALETTES, BACKGROUNDS, READING_FONTS, TOOLBAR_ITEMS, BUILTIN_PRESETS, effectiveBackground, effectiveImage } from './config.js';
import { assetURL } from './assets.js';
import { canKeepScreenAwake } from './screen-awake.js';

const options = text => text.split('|').map(s => s.split(':'));
const schema = {
  theme: [
    ['readerStyle', '阅读风格', options('fanqie:番茄阅读|jjwxc:晋江文学城')],
    ['theme', '主题', [['auto', '跟随设备'], ...Object.entries(PALETTES).map(([k, v]) => [k, v[0]])]],
    ['nativeUI', '状态栏跟随页面颜色', 'check'], ['customColors', '使用自己的配色', 'check'], ['unified', '面板与纸页同色', 'check'],
    ['paperGrain', '纸张颗粒', 'check'], ['paperOpacity', '纸页不透明度', [0, 1, .01]], ['panelOpacity', '面板不透明度', [0, 1, .01]],
    ['eyeCareWarmth', '暖色护眼', [0, 0.4, 0.02]], ['eyeCareDim', '柔光调暗', [0, 0.45, 0.02]],
    ['surfaces', '底色搭配', options('harmonious:自动柔和搭配|manual:分别设置颜色')],
    ...Object.entries({ paper: '阅读底色', ink: '正文文字', canvas: '全局底色', panel: '面板底色', accent: '界面强调', quote: '引用对话' }).map(([k, v]) => [`colors.${k}`, v, 'color']),
  ],
  typography: [
    ['size', '正文字号', [12, 30, 1], 'px'], ['leading', '行间距', [1.3, 3, .05]],
    ['paragraph', '段落间距', [0, 2, .1], 'em'], ['letter', '字间距', [0, 3, .1], 'px'],
    ['gutter', '左右留白', [0, 64, 1], 'px'], ['floorGap', '楼层间距', [0, 60, 1], 'px'],
    ['indent', '首行缩进', options('none:无|two:两字符')], ['align', '正文对齐', options('left:左对齐|justify:两端对齐')],
    ['width', '正文宽度', [0, 1600, 20], 'px / 0 自适应'],
    ['font', '正文字体', options('system:系统字体|song:宋体|hei:黑体|kai:楷体|custom:自定义字体')],
    ['globalFont', '应用到整个酒馆', 'check'],
    ['dialogueHighlight', '对话轻染色', 'check'], ['dropCap', '章节首字下沉', 'check'],
    ['fontSource', '字体来源', options('local:本机字体名称|url:字体直链 / CSS 接口|upload:字体库')],
    ['customFont', '本机字体名称', 'text'], ['fontURL', '字体直链 / CSS 接口', 'url'], ['fontAsset', '已保存字体', []], ['separator', '楼层分隔', options('none:无|line:细线|chapter:章节标题|ornament:简洁装饰')],
  ],
  background: [
    ['bgOpacity', '图片不透明度', [0, 1, .01]], ['mask', '纸色遮罩', [0, 1, .01]],
    ['fit', '图片布局', options('cover:铺满|contain:适应|tile:平铺|center:居中')],
    ['attachment', '背景移动', options('fixed:固定|scroll:随正文滚动')],
    ['bgScope', '背景区域', options('reading:阅读区域|global:全局背景')],
    ['ambientEffect', '全屏氛围动效', options('off:关闭|rain:小雨|storm:暴雨|snow:小雪|meteor:流星|petal:花瓣|bamboo:竹叶|heart:小心心')],
  ],
  reading: [
    ['mode', '阅读模式', options('native:原生布局|standard:标准模式|illustrated:插画阅读|light:轻阅读模式|immersive:沉浸模式')],
    ['method', '阅读方式', options('scroll:上下滑动|pages:左右翻页')],
    ['animation', '翻页效果', options('none:无动画|slide:轻量平移|paper:纸张翻页')],
    ['twoPage', '宽屏双页摊开', 'check'], ['pageSound', '翻页轻音效', 'check'],
    ['autoScrollSpeed', '自动滚屏速度', [1, 10, 1], '档'],
    ['generationFollow', '生成时自动跟随最新正文', 'check'],
    ['immersiveAutoHide', '阅读时自动隐藏沉浸界面', 'check'],
    ['readingProgress', '显示轻量阅读进度条', 'check'],
    ['progressChapter', '显示章节名', 'check'], ['progressFloor', '当前楼层 / 总楼层', 'check'],
    ['progressPercent', '显示进度百分比', 'check'], ['progressRemaining', '显示剩余章节数', 'check'],
    ['tapZoneMode', '单手点击热区', options('edge:仅边缘翻页|onehand-right:右手单手|onehand-left:左手单手|swipe-only:仅滑动翻页')],
    ['desktopShortcuts', '启用桌面快捷键', 'check'],
    ['remember', '记忆阅读位置', 'check'],
    ['enableMoodRibbon', '目录情绪色带（关键词粗分类）', 'check'],
    ['enableBookshelf', '自动记录到我的书架', 'check'],
    ['enableLorePopover', '人物 / 词条小卡（可能包含设定剧透）', 'check'],
    ['enableTextReplacer', '启用阅读替换词典', 'check'],
    ['enableVolumeFrontispiece', '启用卷首扉页（按目录卷标）', 'check'],
    ['enableParaComments', '启用私人段评与 AI 热评', 'check'],
    ['commentApiMode', 'AI 段评接口', options('st-quiet:单独生成 · 复用当前 API|main-hook:随正文生成（同一请求）|openai:自定义 OpenAI 兼容 API')],
    ['commentVibe', '书友氛围', Object.entries(COMMENT_VIBES).map(([key, item]) => [key, item.label])],
    ['commentApiBaseUrl', '自定义 API Base URL', 'url'], ['commentApiModel', '自定义模型名', 'text'],
    ['commentCustomPrompt', '书友口吻（可选）', 'text'],
    ['dialogueTint', '群像台词侧边色条', 'check'], ['focusSpotlight', '聚光灯专注（上下滑动）', 'check'],
  ],
  interface: [
    ...Object.entries({ avatar: '头像', name: '角色名称', time: '时间', tokens: 'Token', timer: '生成耗时', chapter: '章节编号', actions: '消息操作', modelIcon: '模型图标（问号）', prompt: '提示词查看按钮' }).map(([k, v]) => [k, v, options('auto:随模式及原生设置|show:显示|hide:隐藏')]),
    ['hideNonGreetingSwipes', '隐藏非开场白切换箭头', 'check'],
    ['textEdit', '单击正文', options('off:不响应|menu:弹出楼层菜单（沉浸模式）|immersive:直接编辑（沉浸模式）|all:直接编辑（所有模式）')], ['immersiveInput', '沉浸模式输入框', options('toggle:点笔形按钮展开|pinned:一直显示')], ['selectionTools', '选字后显示划线与分享', 'check'], ['dailyExcerpt', '在书架显示今日摘录', 'check'],
    ['backupReminder', '多久没备份时提醒', options('off:不提醒|7:7 天|14:14 天|30:30 天')],
    ['userStyle', '用户消息样式', options('line:细竖线区分|unified:与正文统一')],
  ],
};
export function element(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value;
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}
// 仅在自有弹窗打开期间跟随可视视口；键盘收放时保持面板和关闭入口可见。
export function fitReaderOverlay(node, signal) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  let frame = 0, disposed = false;
  const apply = () => {
    frame = 0;
    if (disposed || viewport.scale !== 1) return;
    for (const [key, value] of Object.entries({ width: viewport.width, height: viewport.height, left: viewport.offsetLeft, top: viewport.offsetTop })) {
      const text = `${Math.round(value)}px`, property = `--fq-overlay-${key}`;
      if (node.style.getPropertyValue(property) !== text) node.style.setProperty(property, text);
    }
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(apply); };
  const cleanup = () => { disposed = true; cancelAnimationFrame(frame); viewport.removeEventListener('resize', queue); viewport.removeEventListener('scroll', queue); signal?.removeEventListener('abort', cleanup); };
  viewport.addEventListener('resize', queue, { passive: true }); viewport.addEventListener('scroll', queue, { passive: true });
  signal?.addEventListener('abort', cleanup, { once: true }); apply(); return cleanup;
}
// 为自有遮罩弹窗补齐 Esc 关闭、焦点恢复和背景滚动锁。锁按计数叠加，嵌套弹窗不会提前解锁；返回的释放函数可重复调用。
let readerModalLocks = 0;
// escape: false 用于已自带 Esc 处理（或原生 dialog）的弹窗，只叠加滚动锁与焦点恢复。
export function bindReaderModal(node, close, signal, { escape = true } = {}) {
  const prior = document.activeElement, root = document.scrollingElement;
  const top = root?.scrollTop ?? 0, left = root?.scrollLeft ?? 0;
  let released = false;
  const onKey = event => {
    if (event.key !== 'Escape' || event.isComposing) return;
    event.preventDefault(); event.stopPropagation(); close();
  };
  const release = () => {
    if (released) return;
    released = true;
    node.removeEventListener('keydown', onKey); signal?.removeEventListener('abort', release);
    if (--readerModalLocks <= 0) { readerModalLocks = 0; document.documentElement.removeAttribute('data-fq-modal-open'); }
    if (root && (root.scrollTop !== top || root.scrollLeft !== left)) root.scrollTo(left, top);
    const active = document.activeElement;
    if ((!active || active === document.body || node.contains(active)) && prior?.isConnected && prior !== document.body) prior.focus?.({ preventScroll: true });
  };
  if (escape) node.addEventListener('keydown', onKey);
  if (readerModalLocks++ === 0) document.documentElement.setAttribute('data-fq-modal-open', '');
  signal?.addEventListener('abort', release, { once: true });
  return release;
}
// 关闭时让自有弹窗淡出后移除。停用、减少动态效果或浏览器不支持时立即移除。
export function dismissOverlay(overlay, signal) {
  const card = overlay.firstElementChild;
  if (signal?.aborted || !overlay.isConnected || typeof card?.animate !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { overlay.remove(); return; }
  overlay.inert = true; overlay.style.pointerEvents = 'none';
  const timing = { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' };
  card.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px)' }], timing);
  const fade = overlay.animate([{}, { backgroundColor: 'transparent' }], timing);
  const remove = () => { signal?.removeEventListener('abort', remove); overlay.remove(); };
  signal?.addEventListener('abort', remove, { once: true });
  fade.finished.then(remove, remove);
}
// 分组只组织控件；配置键、事件委托和保存入口保持统一。同一主题的设置放在同一分类，互相联动的分组相邻。
const groups = {
  plan: [['阅读风格', 'readerStyle']],
  color: [['纸页配色', 'theme'], ['手机状态栏', 'nativeUI'], ['自己的配色', 'customColors colors.paper colors.ink colors.accent colors.quote paperOpacity'], ['更多颜色', 'paperGrain unified surfaces panelOpacity colors.panel colors.canvas'], ['护眼遮罩', 'eyeCareWarmth eyeCareDim']],
  type: [['文字与节奏', 'size leading paragraph font globalFont'], ['自定义字体', 'fontSource customFont fontURL fontAsset'], ['更多排版', 'letter gutter width floorGap indent align dialogueHighlight dropCap separator']],
  bg: [['画面与纸色', 'bgOpacity mask'], ['铺设方式', 'fit attachment bgScope'], ['氛围动效', 'ambientEffect']],
  read: [['阅读模式', 'mode'], ['翻页方式', 'method animation twoPage pageSound tapZoneMode'], ['沉浸辅助', 'immersiveAutoHide'], ['自动滚屏', 'autoScrollSpeed generationFollow'], ['听书', ''], ['阅读记忆', 'remember readingProgress progressChapter progressFloor progressPercent progressRemaining'], ['专注与群像', 'dialogueTint focusSpotlight']],
  tools: [['摘录与批注', 'selectionTools dailyExcerpt'], ['剧情辅助', 'enableMoodRibbon enableLorePopover enableTextReplacer enableVolumeFrontispiece'], ['段评与 AI 书友', 'enableParaComments commentApiMode commentVibe commentApiBaseUrl commentApiModel commentCustomPrompt']],
  more: [['消息信息', 'avatar name time tokens timer chapter actions modelIcon prompt'], ['正文操作', 'textEdit immersiveInput hideNonGreetingSwipes'], ['正文区分', 'userStyle'], ['快捷键', 'desktopShortcuts'], ['备份提醒', 'backupReminder']],
};
// 「常用」不是独立分类，只从其他分类中挑出最常改的几项。
const tabTitles = {
  common: ['常用', '最常改的几项'], plan: ['方案', '一键换整套外观'], color: ['配色', '纸色、文字色、护眼'], type: ['文字', '字号、字体、排版'],
  bg: ['背景', '图片、图库、动效'], read: ['阅读', '模式、翻页、进度'], tools: ['功能', '书架、摘录、段评、导出'], more: ['更多', '消息信息、备份、停用'],
};
const commonPanes = ['plan', 'color', 'type', 'bg', 'read'];
const percentSettings = new Set(['bgOpacity', 'mask', 'paperOpacity', 'panelOpacity', 'eyeCareWarmth', 'eyeCareDim']);
function formatSetting(key, value, unit = '', full = false) {
  if (key === 'gutter') return value ? `${value} px` : '自动';
  if (percentSettings.has(key)) return `${Math.round(value * 100)}%`;
  const suffix = full ? unit : unit.split(' / ')[0];
  return suffix ? `${value} ${suffix}` : String(value);
}
const fontNames = Object.fromEntries(schema.typography.find(field => field[0] === 'font')[2]);
const toolbarLabels = Object.fromEntries(TOOLBAR_ITEMS);
const modeNotes = { native: '保留聊天布局', standard: '头像 · 消息操作', illustrated: '横幅插画 · 柔和渐隐', light: '章节 · 底部输入', immersive: '全屏 · 独立书页' };
const readerStyleNotes = { fanqie: '暖纸 · 连续书页', jjwxc: '晋江绿 · 清爽章节' };
const searchAliases = {
  gutter: '左右边距 页边距 两侧距离 页边留白 正文边距',
  nativeUI: '顶栏 顶栏颜色 顶部颜色 状态栏颜色 电量 时间 自动跟随 手机 iPhone',
  font: '字体 上传字体 自定义字体 字体大小', enableTextReplacer: '替换词典 屏蔽词 敏感词',
  enableLorePopover: '人物 词条 世界书', enableParaComments: '段评 评论 书友',
  immersiveInput: '输入框 常驻输入框 发送框', selectionTools: '选字 长按 划线 摘抄 批注',
  theme: '夜间 夜间模式 深色 暗色 配色', size: '字体大小 文字大小', leading: '行距 行高',
  generationFollow: '生成 跟随 最新正文 自动滚动', autoScrollSpeed: '自动阅读 滚动速度',
  immersiveAutoHide: '沉浸 自动隐藏 工具栏 专注', readingProgress: '进度 百分比 阅读条 章节名 楼层 剩余章节',
  customColors: '自定义颜色 DIY', paperGrain: '纸纹 纹理 质感 肌理 颗粒', eyeCareWarmth: '护眼 暖色 夜间', eyeCareDim: '护眼 亮度 夜间',
  commentApiMode: 'AI 接口 模型 段评', desktopShortcuts: '键盘 快捷键', remember: '进度 阅读位置',
  dailyExcerpt: '每日 随机 划线 手账 回顾', backupReminder: '备份 丢失 数据 导出',
};
// 主题以小书页呈现：纸色底、墨线与强调色圆点，仅作示意，不参与读屏。
function themeSwatch(value) {
  const palette = PALETTES[value];
  return element('span', { class: `fq-swatch${palette ? '' : ' fq-swatch-auto'}`, 'aria-hidden': 'true', ...(palette ? { style: `--fq-swatch:${palette[1]};--fq-swatch-ink:${palette[4]};--fq-swatch-accent:${palette[7]}` } : {}) },
    ['line', 'line', 'line', 'dot'].map(kind => element('i', { class: `fq-swatch-${kind}` })));
}
const interfaceChoices = ['avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions', 'modelIcon', 'prompt'];
export function buildPanel(signal, onAction, onSetting) {
  const button = (action, text) => element('button', { type: 'button', 'data-action': action, text });
  const note = text => element('p', { class: 'fq-note', text });
  const folded = new Set(['自定义字体', '我的图库', '沉浸工具栏', '段评与 AI 书友', '顶栏图标']);
  const group = (title, children = [], className = '') => element(folded.has(title) ? 'details' : 'section', { class: `fq-group ${folded.has(title) ? 'fq-disclosure' : ''} ${className}`, 'data-group': title }, [element(folded.has(title) ? 'summary' : 'h4', { text: title }), ...children]);
  const drawer = element('div', { id: 'fq-reader-drawer', class: 'drawer' });
  const toggle = element('div', { class: 'drawer-toggle drawer-header' }, [
    element('button', { type: 'button', class: 'drawer-icon fa-solid fa-book-open-reader fa-fw closedIcon', title: '书籍模式 · 外观与阅读', 'aria-label': '书籍模式 · 外观与阅读', 'aria-controls': 'fq-reader-panel', 'aria-expanded': 'false' }),
  ]);
  const panel = element('div', { id: 'fq-reader-panel', class: 'drawer-content closedDrawer', 'aria-label': '外观与阅读' });
  const heading = element('div', { class: 'fq-heading' }, [element('div', {}, [element('span', { class: 'fq-eyebrow', text: 'SELENE · READER' }), element('h3', { text: '外观与阅读' })]), button('close', '收起')]);
  const search = element('input', { type: 'search', id: 'fq-settings-search', placeholder: '搜索设置，如 字号', 'aria-label': '搜索全部设置', autocomplete: 'off', enterkeyhint: 'search' });
  const quick = element('div', { class: 'fq-quick-actions', role: 'toolbar', 'aria-label': '常用操作' }, [button('directory', '目录'), button('excerpts', '摘录'), button('share', '分享'), button('latest', '最新'), element('button', { type: 'button', 'data-action': 'palette', text: '全部功能', title: '全部功能' })]);
  const tabs = element('div', { class: 'fq-tabs', role: 'tablist', 'aria-label': '阅读设置分类' });
  const panes = {}, fields = {};
  for (const [key, [title, hint]] of Object.entries(tabTitles)) {
    const selected = key === 'common';
    tabs.append(element('button', { id: `fq-tab-${key}`, role: 'tab', type: 'button', 'data-tab': key, 'aria-controls': selected ? commonPanes.map(name => `fq-pane-${name}`).join(' ') : `fq-pane-${key}`, 'aria-selected': String(selected), tabindex: selected ? '0' : '-1' }, [element('span', { text: title }), element('small', { text: hint })]));
    if (!selected) panes[key] = element('section', { id: `fq-pane-${key}`, role: 'tabpanel', 'aria-labelledby': `fq-tab-${key}`, 'data-title': title });
  }
  const searchEmpty = element('p', { id: 'fq-search-empty', class: 'fq-note', role: 'status', hidden: '', text: '没有找到匹配的设置，换个关键词试试。' });
  // 窄屏时外层容器不生成盒子，内容仍按单列排布；宽屏时分为左侧导航和右侧内容。
  const side = element('div', { class: 'fq-panel-side' }, [heading, element('div', { class: 'fq-search-row' }, [search]), quick, tabs]);
  const headTitle = element('strong'), headHint = element('small');
  const main = element('div', { class: 'fq-panel-main' }, [searchEmpty, ...Object.values(panes)]);
  panel.append(side, element('div', { class: 'fq-panel-head', 'aria-hidden': 'true' }, [headTitle, headHint]), main);
  for (const entries of Object.values(schema)) for (const [key, title, kind, unit = ''] of entries) {
    const id = `fq-${key.replace('.', '-')}`, inlineChoice = interfaceChoices.includes(key), isChoice = inlineChoice || ['readerStyle', 'theme', 'mode', 'method', 'animation', 'indent', 'align', 'tapZoneMode', 'commentVibe'].includes(key);
    const label = element(isChoice ? 'div' : 'label', { ...(isChoice ? { id: `${id}-label` } : { for: id }), text: title });
    let control;
    if (isChoice) {
      control = element('div', { id, class: `fq-choices fq-choices-${key}`, role: 'radiogroup', 'aria-labelledby': `${id}-label` }, kind.map(([value, text]) => {
        const choice = element('button', { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: '-1', 'data-choice': key, 'data-value': value }, [element('span', { text: inlineChoice && value === 'auto' ? '自动' : text })]);
        if (key === 'mode') choice.append(element('small', { text: modeNotes[value] }));
        if (key === 'readerStyle') choice.append(element('small', { text: readerStyleNotes[value] }));
        if (key === 'theme') choice.prepend(themeSwatch(value));
        return choice;
      }));
    } else if (Array.isArray(kind) && typeof kind[0] === 'number') {
      control = element('input', { type: 'range', min: kind[0], max: kind[1], step: kind[2] });
      label.append(element('output', { 'data-output': key, for: id, 'data-unit': unit }));
    } else if (Array.isArray(kind)) control = element('select', {}, kind.map(([value, text]) => element('option', { value, text })));
    else control = element('input', { type: kind === 'check' ? 'checkbox' : kind, ...(['text', 'url'].includes(kind) ? { maxlength: kind === 'url' ? '2048' : key === 'commentCustomPrompt' ? '1000' : key === 'commentApiModel' ? '200' : '100' } : {}) });
    control.id = id;
    if (!isChoice) control.dataset.setting = key;
    const [rootKey, subKey] = key.split('.'), base = subKey ? null : DEFAULTS[rootKey];
    const resetTitle = Array.isArray(kind) && typeof kind[0] === 'number' ? `恢复${title}默认值（${formatSetting(key, base, unit)}）` : `恢复${title}默认值`;
    fields[key] = element('div', { class: `fq-field${isChoice ? inlineChoice ? ' fq-inline-choice' : ` fq-choice-field${choiceLayout[key] ?? ''}` : ''}${kind === 'check' ? ' fq-switch-field' : ''}`, 'data-field': key }, [label, control, element('button', { type: 'button', class: 'fq-reset', 'data-reset': key, title: resetTitle, 'aria-label': resetTitle, text: '↺' })]);
  }
  for (const [tab, entries] of Object.entries(groups)) for (const [title, keys] of entries) {
    const content = [];
    let colorGrid = null;
    const colorFields = keys.split(' ').filter(key => key.startsWith('colors.')).map(key => fields[key]);
    for (const key of keys.split(' ')) {
      if (key.startsWith('colors.')) {
        if (!colorGrid && colorFields.length) {
          colorGrid = element('div', { class: 'fq-color-grid' }, colorFields);
          content.push(colorGrid);
        }
      } else content.push(fields[key]);
    }
    panes[tab].append(group(title, content, tab === 'more' ? 'fq-compact-group' : ''));
  }
  const section = title => Object.values(panes).map(pane => pane.querySelector(`[data-group="${title}"]`)).find(Boolean);
  const goto = (tab, groupName, text) => element('button', { type: 'button', class: 'fq-goto', 'data-goto': tab, 'data-goto-group': groupName, text });
  // 书页预览直接取当前配色与排版；只做展示，不参与读屏与搜索。
  const preview = element('div', { id: 'fq-preview', class: 'fq-preview', role: 'img', 'aria-label': '当前书页效果预览' }, [
    element('div', { class: 'fq-preview-page' }, [
      element('span', { class: 'fq-preview-chapter', text: '第一章 · 雨夜来信' }),
      element('p', { text: '雨声忽然轻了下来。她合上书，灯影落在纸页上，像一条安静的河。' }),
      element('p', {}, [element('span', { class: 'fq-preview-quote', text: '“你来得正好。”' }), document.createTextNode('他把信放在桌角。')]),
    ]),
    element('small', { class: 'fq-preview-meta' }),
  ]);
  const presetBar = element('div', { id: 'fq-preset-bar', class: 'fq-preset-bar', role: 'status', hidden: '' }, [element('span', { class: 'fq-preset-bar-text' }), button('preset-commit', '保留'), button('preset-cancel', '还原')]);
  const presets = group('阅读方案', [
    element('div', { id: 'fq-preset-list', class: 'fq-preset-list' }),
    element('div', { class: 'fq-actions' }, [element('input', { id: 'fq-preset-name', type: 'text', maxlength: '40', placeholder: '给当前外观起个方案名', 'aria-label': '阅读方案名称' }), button('preset-save', '保存为方案')]),
    note('方案只记录配色、字体排版、背景与阅读方式，不含聊天进度、主题库和功能开关。预览不会保存，点「保留」或改动任一设置后生效。'),
  ]);
  const bookPreset = element('div', { id: 'fq-book-preset', class: 'fq-group fq-book-preset', 'data-group': '本书阅读方案' }, [
    element('div', { class: 'fq-book-preset-text' }, [element('strong', { text: '本书阅读方案' }), element('small', { text: '当前跟随全局设置。' })]),
    element('div', { class: 'fq-actions' }, [button('book-preset-toggle', '使用本书独立方案')]),
  ]);
  searchEmpty.before(presetBar); searchEmpty.after(preview);
  section('阅读风格').after(presets, bookPreset);
  section('纸页配色').append(note('书籍配色独立于酒馆主题；保留酒馆外观时，只用于本插件面板。'), goto('color', '纸页配色', '更多配色设置 ›'));
  section('文字与节奏').append(goto('type', '文字与节奏', '更多文字设置 ›'));
  section('阅读记忆').append(goto('read', '阅读模式', '更多阅读设置 ›'));
  section('手机状态栏').append(note('阅读时跟随纸页，进入书架或工具页后跟随面板。实际显示取决于系统和浏览器。'));
  section('自己的配色').append(note('开启后可调整纸页与文字颜色。点上方任一主题可一键切回。'));
  section('自定义字体').append(element('div', { class: 'fq-actions' }, [element('input', { id: 'fq-font-name', type: 'text', maxlength: '100', placeholder: '自定义字体名称', 'aria-label': '自定义字体名称' }), button('save-font', '保存字体'), button('upload-font', '上传字体'), button('rename-font', '修改名称'), button('delete-font', '删除选中字体')]), element('input', { id: 'fq-font-upload', type: 'file', accept: '.woff2,.woff,.ttf,.otf', hidden: '' }), note('支持本机字体名、字体直链、@font-face CSS 接口，或上传 WOFF2 / WOFF / TTF / OTF。最多 12 款，文件只存本设备。'));
  section('更多排版').append(note('左右留白滑到最左端恢复自动，宽度设为 0 时自适应；卡片、代码和嵌入内容保持各自排版。'));
  section('正文操作').append(note('楼层菜单包含编辑、复制、分支、翻译、朗读等这一层的全部操作。单击约 0.3 秒后确认；双击仍打开阅读设置，滑动和长按选字不触发。'));
  section('自动滚屏').append(note('生成跟随只在非原生的上下滚动阅读中生效；主动向上阅读、选字和编辑时会暂停。'));
  section('沉浸辅助').append(note('默认关闭。向下阅读或翻页后隐藏工具区，向上回滚或轻点正文唤出；生成、编辑、选字、输入和弹窗期间始终保留。'));
  section('阅读记忆').append(note('开启后默认只显示细线，轻点打开目录。楼层从 1 开始计数，百分比按全聊天楼层与层内位置估算。'));
  panes.plan.append(group('我的主题', [note('保存喜欢的配色与排版，随时带回书页。'), element('div', { class: 'fq-actions' }, [
    element('input', { id: 'fq-theme-name', type: 'text', maxlength: '40', placeholder: '给主题起个名字', 'aria-label': '自定义主题名称' }), button('save-theme', '保存'),
  ]), element('select', { id: 'fq-saved-themes', 'aria-label': '已保存主题' }), element('div', { class: 'fq-actions' }, [
    ...[['load-theme', '应用'], ['delete-theme', '删除'], ['export', '导出'], ['import', '导入']].map(([a, text]) => button(a, text)),
  ]), element('input', { type: 'file', accept: '.json,application/json', id: 'fq-import', hidden: '' })]));
  panes.more.append(group('顶栏图标', [note('给酒馆顶栏的每个按钮换成自己的图片。上传的图片会缩小后存进酒馆设置；也可以填写图片链接。'), element('div', { class: 'fq-top-icon-list', role: 'group', 'aria-label': '顶栏图标' }), element('div', { class: 'fq-actions' }, [element('button', { type: 'button', 'data-top-icon-op': 'reset-all', text: '全部恢复默认' })]), element('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', id: 'fq-top-icon-upload', hidden: '' })]));
  const gallery = element('div', { class: 'fq-backgrounds' });
  for (const [key, title] of BACKGROUNDS) {
    const frame = element('span', { class: `fq-bg-preview fq-bg-${key}` });
    if (!['none', 'native', 'custom'].includes(key)) frame.append(element('img', { src: assetURL(key, true), alt: '', loading: 'lazy', width: '160', height: '90' }));
    else frame.append(element('span', { class: 'fq-bg-symbol', 'aria-hidden': 'true', text: { none: '∅', native: '▧', custom: '＋' }[key] }));
    if (key === 'custom') frame.append(element('img', { id: 'fq-custom-thumb', alt: '', hidden: '' }));
    gallery.append(element('button', { type: 'button', 'data-background': key, 'aria-pressed': 'false' }, [frame, element('span', { class: 'fq-bg-name', text: key === 'native' ? '原生背景' : title })]));
  }
  section('画面与纸色').before(group('书页背景', [note('保留酒馆外观时默认跟随酒馆背景，也可自行更换。全覆盖和书架共用另一套背景。'), gallery, element('div', { class: 'fq-actions' }, [button('native-backgrounds', '从酒馆背景选择')]), goto('bg', '书页背景', '更多背景设置 ›')]), group('我的图库', [
    element('div', { id: 'fq-image-grid', class: 'fq-image-grid', role: 'group', 'aria-label': '已上传背景' }, [element('p', { class: 'fq-note', text: '正在读取图库…' })]),
    element('select', { id: 'fq-image-library', 'data-setting': 'customImage', 'aria-label': '选择之前上传的背景' }), note('支持 JPG、PNG、WebP。上传会保留旧图，可随时切换。'),
    element('p', { id: 'fq-library-info', class: 'fq-note' }), element('div', { class: 'fq-actions' }, [button('upload', '上传图片'), button('delete-image', '删除选中图片'), button('reset-background', '重置背景')]),
    element('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'fq-upload', hidden: '' }),
  ]));
  section('阅读模式').append(note('沉浸模式：双击正文打开设置，底部笔形按钮展开输入；可在「更多 → 正文操作」改为输入框一直显示。'));
  panes.read.append(group('沉浸工具栏', [
    note('沉浸模式右下角「···」菜单显示哪些项目、按什么顺序；未勾选的项目隐藏。全部隐藏时保留「阅读设置」。'),
    element('div', { id: 'fq-toolbar-editor', class: 'fq-toolbar-editor', role: 'group', 'aria-label': '菜单项目与顺序' }),
    element('div', { class: 'fq-actions' }, [element('button', { type: 'button', class: 'fq-toolbar-reset', 'data-reset': 'toolbar', text: '恢复默认菜单' })]),
  ]));
  section('自动滚屏').append(element('div', { class: 'fq-actions' }, [button('toggle-autoscroll', '开启自动滚屏')]), note(`上下滑动时生效；触摸、滚轮或生成回复时自动暂停。${canKeepScreenAwake() ? '滚动时屏幕保持常亮，暂停后恢复。' : '当前浏览器或访问地址不支持屏幕常亮，通常需要 https 地址。'}`));
  section('听书').append(
    element('label', { class: 'fq-field fq-switch-field', text: '仅本机朗读' }, [element('input', { id: 'fq-listen-local-only', type: 'checkbox' })]),
    element('div', { class: 'fq-actions' }, [button('toggle-listen', '开始听书')]),
    note('点「音色」可试听、分角色选声、调整语速和定时。联网声音会将文字交给语音服务商处理。仅本机模式只用浏览器标为本机的声音，找不到时暂停。iPhone 切到后台可能暂停。'),
  );
  section('摘录与批注').append(element('div', { class: 'fq-actions' }, [button('excerpts', '打开摘录本'), button('notebook', '名场面手账本')]));
  section('摘录与批注').before(group('书架与检索', [fields.enableBookshelf, element('div', { class: 'fq-actions' }, [button('bookshelf', '我的书架'), button('cross-search', '跨书搜索')])]));
  panes.tools.append(group('统计与导出', [element('div', { class: 'fq-actions' }, [button('reading-stats', '阅读统计'), button('year-report', '年度阅读报告'), button('export-ebook', '导出电子书'), button('export-notes', '导出摘录')])]));
  section('段评与 AI 书友').append(
    element('label', { class: 'fq-field', text: 'API Key（仅保存在本机）' }, [element('input', { id: 'fq-comment-api-key', type: 'password', autocomplete: 'off', placeholder: '无密钥的本地接口可留空' })]),
    element('div', { id: 'fq-comment-api-actions', class: 'fq-actions' }, [button('save-comment-key', '保存 Key'), button('clear-comment-key', '清除 Key'), button('fetch-comment-models', '获取模型')]),
    note('默认关闭。「随正文生成」不额外请求，但会占用同次输出额度，格式不符时直接跳过；其他模式在点击生成时请求接口并消耗额度。书友与赞数均为虚构，修改口吻后需重新生成热评。自定义接口经酒馆代理访问，Key 只存本机，不进入酒馆设置、主题或备份。'));
  const modelPicker = element('select', { id: 'fq-comment-models' }, [element('option', { value: '', text: '请选择已获取的模型' })]);
  fields.commentApiModel.before(element('div', { id: 'fq-comment-model-picker', class: 'fq-field', hidden: '' }, [element('label', { for: 'fq-comment-models', text: '已获取的模型' }), modelPicker]));
  modelPicker.addEventListener('change', () => { if (modelPicker.value) onSetting('commentApiModel', modelPicker.value); }, { signal });
  section('剧情辅助').append(element('div', { class: 'fq-actions' }, [button('lore-editor', '人物与词条'), button('text-replacer', '替换词典')]), note('默认关闭。词条读取已关联的角色 / 世界书，不发送 AI 请求；选字和划线时替换词恢复原文；卷首扉页显示在各卷标的首章。'));
  section('专注与群像').append(note('聚光灯仅在上下滑动时生效，点击普通段落聚焦，关闭后恢复原样。'));
  section('备份提醒').append(note('有新的摘录、收藏、章节名、手账或段评，且超过所选天数没备份时提醒一次。备份时间按本浏览器记录。'));
  panes.more.append(group('管理', [element('div', { class: 'fq-actions' }, [button('data-manager', '数据管理'), button('export-all-data', '备份全部数据'), button('import-all-data', '恢复全部数据'), button('reset-all', '恢复全部默认'), button('disable', '停用书籍模式')]), element('input', { type: 'file', accept: '.json,application/json', id: 'fq-import-all', hidden: '' }), note('备份包含主题、阅读方案、配色、排版、所有聊天的阅读进度、收藏、自定义章节名及划线批注；「数据管理」可查看占用并分类备份。恢复前会先预览内容。恢复默认保留图库、主题库、阅读方案、收藏与阅读位置。')]));
  const status = element('p', { id: 'fq-status', class: 'fq-toast', role: 'status', 'aria-live': 'polite' });
  panel.append(status);
  drawer.append(toggle, panel);
  // 折叠内容收进单一容器，展开动画只作用于容器高度。
  for (const box of panel.querySelectorAll('details.fq-disclosure')) box.append(element('div', { class: 'fq-disclosure-body' }, [...box.children].slice(1)));
  // 常用视图只筛选原控件，保留当前分类、方案预览和各项的条件显隐。
  for (const key of ['mode', 'theme', 'size', 'leading', 'font', 'method', 'remember']) {
    fields[key].classList.add('fq-common');
    fields[key].closest('.fq-group').classList.add('fq-common');
  }
  gallery.closest('.fq-group').classList.add('fq-common');
  // 样张只在能改变纸色或排版的页面常驻。
  let currentTab = 'common';
  const syncView = () => {
    const searching = !!search.value.trim();
    preview.hidden = searching || !['common', 'plan', 'color', 'type'].includes(currentTab);
    [headTitle.textContent, headHint.textContent] = searching ? ['搜索结果', '来自全部分类'] : tabTitles[currentTab];
  };
  // 宽屏由右侧内容区滚动，窄屏由整个面板滚动。
  const scroller = () => main.getClientRects().length ? main : panel;
  const showTab = key => {
    currentTab = key; panel.toggleAttribute('data-fq-common', key === 'common'); syncView();
    [...tabs.children].forEach((tab, index) => {
      const selected = tab.dataset.tab === key;
      tab.setAttribute('aria-selected', selected); tab.tabIndex = selected ? 0 : -1;
      if (selected) tabs.style.setProperty('--fq-seg-index', index);
    });
    for (const [name, pane] of Object.entries(panes)) pane.hidden = key === 'common' ? !commonPanes.includes(name) : name !== key;
  };
  const selectTab = key => {
    if (search.value) { search.value = ''; runSearch(); }
    showTab(key); status.textContent = '';
    const box = scroller();
    // 窄屏保持分类栏吸顶，只把内容拉回开头。
    box.scrollTop = box === main ? 0 : Math.min(box.scrollTop, quick.offsetTop + quick.offsetHeight);
    if (['common', 'bg'].includes(key)) onAction('images');
  };
  panel.fqGoto = (tab, name) => {
    selectTab(tab);
    const target = panes[tab]?.querySelector(`[data-group="${name}"]`);
    if (!target || target.hidden) return;
    if (target.tagName === 'DETAILS') target.open = true;
    const box = scroller();
    box.scrollTop += target.getBoundingClientRect().top - box.getBoundingClientRect().top - (parseFloat(getComputedStyle(box).scrollPaddingTop) || 0);
    target.querySelector('summary, input, select, button')?.focus({ preventScroll: true });
  };
  // 功能导航按需读取现有分组，沿用设置页的关键词、条件显隐和定位逻辑。
  panel.fqSettingCommands = open => Object.entries(panes).flatMap(([tab, pane]) =>
    [...pane.querySelectorAll('.fq-group[data-group]:not([hidden])')].map(box => {
      const label = box.dataset.group;
      const terms = [...box.querySelectorAll('[data-field]')].map(field =>
        field.firstElementChild.textContent + ' ' + (searchAliases[field.dataset.field] ?? ''));
      return { group: '设置', label, keywords: terms.join(' '), hint: '设置 · ' + tabTitles[tab][0],
        run: async () => { await open(); if (!signal.aborted) panel.fqGoto(tab, label); } };
    }));
  // 搜索跨全部分类匹配字段、分组标题与按钮文字；不改动 hidden，以免与按状态显隐的字段冲突。
  const searchOpened = new Set();
  const runSearch = () => {
    const query = search.value.trim().toLowerCase();
    panel.toggleAttribute('data-fq-searching', !!query); syncView();
    if (!query) {
      for (const box of searchOpened) box.open = false;
      searchOpened.clear();
    }
    let total = 0;
    for (const pane of Object.values(panes)) {
      let paneHits = 0;
      for (const box of pane.querySelectorAll('.fq-group')) {
        const titleHit = !!query && box.dataset.group.toLowerCase().includes(query);
        let hits = 0;
        for (const item of box.querySelectorAll('[data-field], .fq-actions > button, .fq-toolbar-row, .fq-preset-card')) {
          const field = item.dataset.field ?? '';
          const hit = !query || titleHit || `${item.textContent} ${field} ${searchAliases[field] ?? ''}`.replace(/↺/g, '').toLowerCase().includes(query);
          item.classList.toggle('fq-search-miss', !hit);
          // 未选中的标签页也参与搜索，仍排除组内按设置隐藏的控件。
          if (hit && query && !item.closest('.fq-group [hidden]')) hits++;
        }
        const visible = !query || ((titleHit || hits > 0) && !box.hidden);
        box.classList.toggle('fq-search-miss', !visible);
        box.classList.toggle('fq-search-title', titleHit);
        if (query && visible && box.tagName === 'DETAILS' && !box.open) {
          searchOpened.add(box); box.open = true;
        }
        if (query && visible) paneHits++;
      }
      pane.classList.toggle('fq-search-miss', !!query && !paneHits);
      total += paneHits;
    }
    searchEmpty.hidden = !query || total > 0;
  };
  search.addEventListener('input', runSearch, { signal });
  search.addEventListener('keydown', event => { if (event.key === 'Escape' && search.value) { event.preventDefault(); event.stopPropagation(); search.value = ''; runSearch(); } }, { signal });
  showTab('common');
  panel.fqRunSearch = () => { if (search.value) runSearch(); };
  const emitSetting = input => onSetting(input.dataset.setting, input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value);
  drawer.addEventListener('input', event => { const input = event.target.closest('[data-setting]'); if (input && input.type !== 'url') emitSetting(input); }, { signal });
  drawer.addEventListener('change', event => {
    const toggleItem = event.target.closest('[data-toolbar-toggle]');
    if (toggleItem) {
      const id = toggleItem.dataset.toolbarToggle, current = panel.fqToolbar ?? [];
      onSetting('toolbar', toggleItem.checked ? [...current.filter(x => x !== id), id] : current.filter(x => x !== id));
      return;
    }
    const input = event.target.closest('[data-setting]'); if (input) emitSetting(input);
  }, { signal });
  const renamePreset = (card, commit) => {
    const input = card.querySelector('.fq-preset-rename'); if (!input || input.fqDone) return;
    input.fqDone = true;
    const name = input.value.trim();
    if (commit && name && name !== input.defaultValue) onAction('preset', { op: 'rename', id: card.dataset.presetId, name });
    else { panel.fqPresetSignature = null; onAction('preset', { op: 'refresh' }); }
  };
  drawer.addEventListener('keydown', event => {
    const input = event.target.closest('.fq-preset-rename'); if (!input || event.isComposing) return;
    if (event.key === 'Enter') { event.preventDefault(); renamePreset(input.closest('.fq-preset-card'), true); }
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); renamePreset(input.closest('.fq-preset-card'), false); }
  }, { signal });
  drawer.addEventListener('focusout', event => { const input = event.target.closest?.('.fq-preset-rename'); if (input) renamePreset(input.closest('.fq-preset-card'), true); }, { signal });
  drawer.addEventListener('click', event => {
    const btn = event.target.closest('button'); if (!btn) return;
    if (btn.dataset.presetOp) {
      const card = btn.closest('.fq-preset-card'), id = card?.dataset.presetId;
      if (btn.dataset.presetOp === 'rename' && card) {
        const name = card.querySelector('.fq-preset-text strong');
        const input = element('input', { type: 'text', class: 'fq-preset-rename', maxlength: '40', value: name.textContent, 'aria-label': '新的方案名称' });
        input.defaultValue = name.textContent; name.replaceWith(input); input.focus(); input.select();
      } else if (id) onAction('preset', { op: btn.dataset.presetOp, id });
      return;
    }
    if (btn.dataset.toolbarMove) {
      const id = btn.dataset.toolbarId, list = [...(panel.fqToolbar ?? [])], index = list.indexOf(id), next = index + Number(btn.dataset.toolbarMove);
      if (index < 0 || next < 0 || next >= list.length) return;
      [list[index], list[next]] = [list[next], list[index]];
      panel.fqToolbarFocus = `[data-toolbar-move="${btn.dataset.toolbarMove}"][data-toolbar-id="${id}"]`;
      onSetting('toolbar', list); return;
    }
    if (btn.dataset.imageId) { onSetting('customImage', btn.dataset.imageId); return; }
    if (btn.dataset.tab) selectTab(btn.dataset.tab);
    if (btn.dataset.goto) panel.fqGoto(btn.dataset.goto, btn.dataset.gotoGroup);
    if (btn.dataset.choice) onSetting(btn.dataset.choice, btn.dataset.value);
    if (btn.dataset.reset) {
      const [key, sub] = btn.dataset.reset.split('.');
      onSetting(btn.dataset.reset, key === 'colors' && sub ? '__FQ_PALETTE_RESET__' : sub ? DEFAULTS[key][sub] : DEFAULTS[key]);
    }
    if (btn.dataset.background) onSetting('background', btn.dataset.background);
    if (btn.dataset.action) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      const result = onAction(btn.dataset.action);
      // 较慢的操作（读写图库、备份、网络）显示处理中，并防止重复点击。
      if (result?.finally) {
        const timer = setTimeout(() => btn.setAttribute('aria-busy', 'true'), 160);
        result.finally(() => { clearTimeout(timer); btn.removeAttribute('aria-busy'); });
      }
    }
  }, { signal });
  drawer.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const container = event.target.closest('[role="tablist"], [role="radiogroup"]'); if (!container) return;
    const list = [...container.children], index = list.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : (index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + list.length) % list.length;
    event.preventDefault(); list[next].click(); list[next].focus();
  }, { signal });
  return { drawer, toggle, panel };
}
// 原生 select 在手机上可明确点选；输入框继续支持任意手填模型名。
export function setCommentModels(panel, models = []) {
  const picker = panel.querySelector('#fq-comment-models');
  picker.replaceChildren(element('option', { value: '', text: '请选择已获取的模型' }), ...models.map(id => element('option', { value: id, text: id })));
  picker.value = models.includes(panel.querySelector('#fq-commentApiModel').value) ? panel.querySelector('#fq-commentApiModel').value : '';
  const customApi = !panel.querySelector('[data-field="commentApiBaseUrl"]').hidden;
  panel.querySelector('#fq-comment-model-picker').hidden = !customApi || !models.length;
}
const choiceLayout = { theme: ' fq-choice-cards fq-choice-full', mode: ' fq-choice-cards fq-choice-full', readerStyle: ' fq-choice-cards fq-choice-full', commentVibe: ' fq-choice-full' };
function markSegment(list, attribute) {
  const buttons = [...list.children], at = buttons.findIndex(button => button.getAttribute(attribute) === 'true');
  list.style.setProperty('--fq-seg-count', buttons.length);
  list.style.setProperty('--fq-seg-index', Math.max(0, at));
  list.style.setProperty('--fq-seg-on', at < 0 ? 0 : 1);
}
// 连续拖动排版滑块时，主面板和阅读浮层只需同步同一项。
export function syncTypographySlider(panel, sheet, state, key) {
  const field = panel.querySelector(`[data-field="${key}"]`);
  const input = field.querySelector('[data-setting]'), output = field.querySelector('output');
  const value = state[key];
  if (input.value !== String(value)) input.value = value;
  output.value = formatSetting(key, value, output.dataset.unit, true);
  field.querySelector('[data-reset]').disabled = value === DEFAULTS[key];
  if (!sheet.hidden) {
    const slider = sheet.querySelector(`[data-sheet-setting="${key}"]`);
    const label = sheet.querySelector(`[data-sheet-output="${key}"]`);
    if (slider && slider.value !== String(value)) slider.value = value;
    if (label) label.value = formatSetting(key, value);
  }
  panel.fqRunSearch?.();
}

export function syncPanel(panel, state) {
  for (const input of panel.querySelectorAll('[data-setting]')) {
    const [key, sub] = input.dataset.setting.split('.'), value = sub ? state[key][sub] : key === 'customImage' ? effectiveImage(state) : state[key];
    if (input.type === 'checkbox') { if (input.checked !== value) input.checked = value; } else if (input.value !== String(value)) input.value = value;
  }
  for (const button of panel.querySelectorAll('[data-choice]')) {
    const key = button.dataset.choice, match = state[key] === button.dataset.value;
    const selected = key === 'theme' ? !state.customColors && match : match;
    if (button.getAttribute('aria-checked') !== String(selected)) button.setAttribute('aria-checked', String(selected));
    button.tabIndex = (key === 'theme' ? match : selected) ? 0 : -1;
  }
  for (const list of panel.querySelectorAll('.fq-choices:not(.fq-choices-mode, .fq-choices-theme, .fq-choices-commentVibe)')) markSegment(list, 'aria-checked');
  for (const output of panel.querySelectorAll('[data-output]')) { const text = formatSetting(output.dataset.output, state[output.dataset.output], output.dataset.unit, true); if (output.value !== text) output.value = text; }
  for (const reset of panel.querySelectorAll('[data-reset]')) {
    const [key] = reset.dataset.reset.split('.');
    const isDefault = key === 'colors' ? !state.customColors : JSON.stringify(state[key]) === JSON.stringify(DEFAULTS[key]);
    if (reset.disabled !== isDefault) reset.disabled = isDefault;
  }
  const palette = panel.querySelector('[data-action="palette"]');
  palette.title = state.desktopShortcuts ? '全部功能（Alt+K）' : '全部功能';
  if (state.desktopShortcuts) palette.setAttribute('aria-keyshortcuts', 'Alt+K');
  else palette.removeAttribute('aria-keyshortcuts');
  syncToolbarEditor(panel, state); syncPresetList(panel, state);
  for (const button of panel.querySelectorAll('[data-background]')) button.setAttribute('aria-pressed', String(button.dataset.background === effectiveBackground(state)));
  const paged = state.mode === 'immersive' && state.method === 'pages';
  const scrollReading = state.mode !== 'native' && state.appearancePolicy !== 'library' && !paged;
  const customApi = state.enableParaComments && state.commentApiMode === 'openai';
  for (const key of ['commentApiMode', 'commentVibe', 'commentCustomPrompt']) panel.querySelector(`[data-field="${key}"]`).hidden = !state.enableParaComments;
  for (const key of ['commentApiBaseUrl', 'commentApiModel']) panel.querySelector(`[data-field="${key}"]`).hidden = !customApi;
  const modelPicker = panel.querySelector('#fq-comment-models');
  panel.querySelector('#fq-comment-model-picker').hidden = !customApi || modelPicker.options.length <= 1;
  modelPicker.value = [...modelPicker.options].some(option => option.value === state.commentApiModel) ? state.commentApiModel : '';
  panel.querySelector('#fq-comment-api-key').parentElement.hidden = !customApi;
  panel.querySelector('#fq-comment-api-actions').hidden = !customApi;
  panel.querySelector('[data-group="自定义字体"]').hidden = state.font !== 'custom';
  for (const [key, source] of [['customFont', 'local'], ['fontURL', 'url'], ['fontAsset', 'upload']]) panel.querySelector(`[data-field="${key}"]`).hidden = state.fontSource !== source;
  panel.querySelector('[data-group="自己的配色"] .fq-color-grid').hidden = !state.customColors;
  panel.querySelector('[data-field="unified"]').hidden = !state.customColors;
  panel.querySelector('[data-field="surfaces"]').hidden = !state.customColors || state.unified;
  panel.querySelector('[data-field="panelOpacity"]').hidden = !state.customColors || state.unified;
  panel.querySelector('[data-field="colors.canvas"]').hidden = !state.customColors || state.unified || state.surfaces !== 'manual';
  panel.querySelector('[data-field="colors.panel"]').hidden = !state.customColors || state.unified || state.surfaces !== 'manual';
  panel.querySelector('[data-group="翻页方式"]').hidden = state.mode !== 'immersive';
  panel.querySelector('[data-group="沉浸辅助"]').hidden = state.mode !== 'immersive';
  for (const key of ['progressChapter', 'progressFloor', 'progressPercent', 'progressRemaining']) panel.querySelector(`[data-field="${key}"]`).hidden = !state.readingProgress;
  for (const key of ['animation', 'twoPage', 'pageSound', 'tapZoneMode']) panel.querySelector(`[data-field="${key}"]`).hidden = !paged;
  panel.querySelector('[data-group="自动滚屏"]').hidden = !scrollReading;
  panel.querySelector('[data-field="focusSpotlight"]').hidden = !scrollReading;
  panel.querySelector('[data-group="阅读模式"]').hidden = state.appearancePolicy === 'library' && state.mode !== 'native';
  panel.querySelector('[data-field="chapter"]').hidden = state.mode === 'native';
  for (const key of ['separator', 'userStyle']) panel.querySelector(`[data-field="${key}"]`).hidden = state.mode === 'native' || state.appearancePolicy === 'fusion';

  for (const key of ['paper', 'ink', 'accent', 'quote', 'canvas', 'panel']) {
    const input = panel.querySelector(`[data-setting="colors.${key}"]`);
    if (input && !state.customColors && panel.fqResolvedColors?.[key]) input.value = panel.fqResolvedColors[key];
  }
  if (state.font === 'custom' && panel.fqFont !== 'custom') panel.querySelector('[data-group="自定义字体"]').open = true;
  panel.fqFont = state.font;
  const saved = panel.querySelector('#fq-saved-themes'), selected = saved.value;
  const names = JSON.stringify(state.themes.map(theme => theme.name));
  if (saved.fqThemeNames !== names) {
    saved.replaceChildren(...state.themes.map((t, i) => element('option', { value: i, text: t.name })));
    if (selected) saved.value = selected; saved.fqThemeNames = names;
  }
  panel.fqRunSearch?.();
}
function syncToolbarEditor(panel, state) {
  const editor = panel.querySelector('#fq-toolbar-editor'); if (!editor) return;
  panel.fqToolbar = state.toolbar;
  const signature = state.toolbar.join(); if (editor.fqSignature === signature) return;
  editor.fqSignature = signature;
  const focus = panel.fqToolbarFocus ?? (editor.contains(document.activeElement) && document.activeElement.dataset.toolbarToggle ? `[data-toolbar-toggle="${document.activeElement.dataset.toolbarToggle}"]` : null);
  panel.fqToolbarFocus = null;
  const order = [...state.toolbar, ...TOOLBAR_ITEMS.map(([id]) => id).filter(id => !state.toolbar.includes(id))];
  editor.replaceChildren(...order.map(id => {
    const on = state.toolbar.includes(id), index = state.toolbar.indexOf(id), label = toolbarLabels[id];
    const move = (step, text) => element('button', { type: 'button', class: 'fq-toolbar-move', 'data-toolbar-move': String(step), 'data-toolbar-id': id, 'aria-label': `${step < 0 ? '上移' : '下移'}「${label}」`, title: step < 0 ? '上移' : '下移', text, ...(!on || index + step < 0 || index + step >= state.toolbar.length ? { disabled: '' } : {}) });
    return element('div', { class: 'fq-toolbar-row', 'data-toolbar-row': id, 'data-on': String(on) }, [
      element('label', { class: 'fq-toolbar-label' }, [element('input', { type: 'checkbox', 'data-toolbar-toggle': id, ...(on ? { checked: '' } : {}) }), element('span', { text: label })]),
      element('span', { class: 'fq-toolbar-index', text: on ? String(index + 1) : '隐藏' }), move(-1, '↑'), move(1, '↓'),
    ]);
  }));
  if (focus) { const target = editor.querySelector(focus); (target && !target.disabled ? target : editor.querySelector(`[data-toolbar-toggle="${focus.match(/"([^"]+)"\]$/)?.[1]}"]`))?.focus({ preventScroll: true }); }
}
function presetColors(settings) {
  if (settings.customColors && settings.colors) return [settings.colors.paper, settings.colors.ink];
  if (!settings.theme) return null;
  const palette = PALETTES[settings.theme] ?? PALETTES[settings.readerStyle === 'jjwxc' ? 'jjwxc' : 'apricot'];
  return palette ? [palette[1], palette[4]] : null;
}
function syncPresetList(panel, state) {
  const list = panel.querySelector('#fq-preset-list'); if (!list) return;
  const previewId = panel.fqPresetPreview ?? null;
  const signature = JSON.stringify([state.presets.map(p => [p.id, p.name, p.settings.theme, p.settings.customColors, p.settings.colors?.paper, p.settings.size]), previewId]);
  const bar = panel.querySelector('#fq-preset-bar');
  bar.hidden = !previewId;
  if (previewId) bar.querySelector('.fq-preset-bar-text').textContent = `正在预览「${[...BUILTIN_PRESETS, ...state.presets].find(p => p.id === previewId)?.name ?? '方案'}」`;
  if (panel.fqPresetSignature === signature) return;
  panel.fqPresetSignature = signature;
  const op = (name, text, label) => element('button', { type: 'button', 'data-preset-op': name, text, 'aria-label': label });
  const card = (preset, custom) => {
    const colors = presetColors(preset.settings) ?? presetColors(state);
    const note = custom ? `${preset.settings.size}px · ${fontNames[preset.settings.font] ?? '字体'} · ${preset.settings.method === 'pages' ? '左右翻页' : '上下滑动'}` : preset.note;
    return element('div', { class: 'fq-preset-card', 'data-preset-id': preset.id, 'aria-current': String(previewId === preset.id) }, [
      element('span', { class: 'fq-preset-swatch', 'aria-hidden': 'true', text: '文', ...(colors ? { style: `--fq-swatch:${colors[0]};--fq-swatch-ink:${colors[1]}` } : {}) }),
      element('span', { class: 'fq-preset-text' }, [element('strong', { text: preset.name }), element('small', { text: note })]),
      element('span', { class: 'fq-preset-ops' }, [op('preview', '预览', `预览「${preset.name}」`), op('apply', '应用', `应用「${preset.name}」`), ...(custom ? [op('rename', '改名', `重命名「${preset.name}」`), op('delete', '删除', `删除「${preset.name}」`)] : [])]),
    ]);
  };
  list.replaceChildren(...BUILTIN_PRESETS.map(p => card(p, false)), ...state.presets.map(p => card(p, true)));
}
// 书页预览按实际字体、字号、行距与纸色绘制，不读取正文。
export function syncPreview(panel, state, colors = panel?.fqResolvedColors, family = '') {
  const node = panel?.querySelector('#fq-preview'); if (!node || !colors) return;
  const vars = {
    '--fqp-paper': colors.paper, '--fqp-ink': colors.ink, '--fqp-muted': colors.readingMuted ?? colors.muted, '--fqp-accent': colors.quote ?? colors.accent, '--fqp-line': colors.line,
    '--fqp-size': `${state.size}px`, '--fqp-leading': String(state.leading), '--fqp-letter': `${state.letter}px`, '--fqp-gap': `${state.paragraph}em`,
    '--fqp-indent': state.indent === 'two' ? '2em' : '0', '--fqp-align': state.align, '--fqp-font': family || READING_FONTS[state.font] || READING_FONTS.system,
  };
  for (const [key, value] of Object.entries(vars)) if (node.style.getPropertyValue(key) !== value) node.style.setProperty(key, value);
  node.toggleAttribute('data-dialogue', !!state.dialogueHighlight);
  node.toggleAttribute('data-drop-cap', !!state.dropCap);
  node.toggleAttribute('data-grain', !!state.paperGrain);
  const meta = `${state.size}px · 行距 ${state.leading} · ${fontNames[state.font] ?? '系统字体'}${state.indent === 'two' ? ' · 首行缩进' : ''}`;
  const label = node.querySelector('.fq-preview-meta'); if (label.textContent !== meta) label.textContent = meta;
}
// 自有确认框：默认焦点在「取消」，Esc、点遮罩或插件停用都视为取消。
export function confirmReader({ title, message, confirmText = '确定', danger = false, signal }) {
  return new Promise(resolve => {
    if (signal?.aborted) { resolve(false); return; }
    const titleId = `fq-confirm-title-${Date.now().toString(36)}`;
    const overlay = element('div', { class: 'fq-ebook-overlay fq-confirm-overlay' });
    const cancel = element('button', { type: 'button', class: 'fq-button', text: '取消' });
    const ok = element('button', { type: 'button', class: `fq-button fq-primary${danger ? ' fq-danger' : ''}`, text: confirmText });
    overlay.append(element('div', { class: 'fq-ebook-card fq-confirm-card', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [
      element('div', { class: 'fq-ebook-head' }, [element('div', { id: titleId, class: 'fq-sheet-title', text: title })]),
      element('p', { class: 'fq-confirm-message', text: message }),
      element('div', { class: 'fq-ebook-foot' }, [cancel, ok]),
    ]));
    let release = () => {}, restoreViewport = () => {};
    const finish = value => { release(); restoreViewport(); signal?.removeEventListener('abort', onAbort); dismissOverlay(overlay, signal); resolve(value); };
    const onAbort = () => finish(false);
    cancel.addEventListener('click', () => finish(false)); ok.addEventListener('click', () => finish(true));
    overlay.addEventListener('click', event => { if (event.target === overlay) finish(false); });
    overlay.addEventListener('keydown', event => { if (event.key === 'Tab') { event.preventDefault(); (document.activeElement === ok ? cancel : ok).focus(); } });
    release = bindReaderModal(overlay, () => finish(false), signal);
    signal?.addEventListener('abort', onAbort, { once: true });
    document.body.append(overlay); restoreViewport = fitReaderOverlay(overlay, signal); cancel.focus({ preventScroll: true });
  });
}

// 沉浸阅读的快捷设置：只呈现常用项，仍走同一个配置更新入口。
export function buildReadingSheet(signal, onSetting, onAction) {
  const btn = (action, text) => element('button', { type: 'button', 'data-sheet-action': action, text });
  const choices = (key, values) => element('div', { class: 'fq-sheet-segment', role: 'group', 'aria-label': key === 'method' ? '阅读方式' : '翻页动画' }, values.map(([value, text]) => element('button', { type: 'button', 'data-sheet-choice': key, 'data-value': value, 'aria-pressed': 'false', text })));
  const row = (title, controls) => element('div', { class: 'fq-sheet-row' }, [element('span', { class: 'fq-sheet-label', text: title }), ...controls]);
  const sheet = element('section', { id: 'fq-reading-sheet', class: 'fq-bottom-sheet', hidden: '', role: 'dialog', 'aria-modal': 'false', 'aria-label': '阅读快捷设置' }, [
    element('div', { class: 'fq-sheet-handle', 'aria-hidden': 'true' }),
    element('div', { class: 'fq-sheet-heading' }, [element('span', { text: '阅读设置' }), btn('close', '收起')]),
    row('方案', [element('div', { class: 'fq-sheet-presets', role: 'group', 'aria-label': '阅读方案' })]),
    row('字体', [element('div', { class: 'fq-sheet-size' }, [btn('smaller', 'A−'), element('output', { 'data-sheet-output': 'size', 'aria-label': '正文字号' }), btn('larger', 'A＋')]), element('select', { 'data-sheet-setting': 'font', 'aria-label': '正文字体' }, schema.typography.find(field => field[0] === 'font')[2].map(([value, text]) => element('option', { value, text })))]),
    row('颜色', [element('div', { class: 'fq-sheet-colors' }, Object.entries(PALETTES).map(([value, palette]) => element('button', { type: 'button', 'data-sheet-choice': 'theme', 'data-value': value, 'aria-label': palette[0], title: palette[0], 'aria-pressed': 'false', style: `--fq-swatch:${palette[1]}` })))]),
    row('背景', [element('div', { class: 'fq-sheet-backgrounds' }, BACKGROUNDS.filter(([key]) => key !== 'custom').map(([value, title]) => element('button', { type: 'button', 'data-sheet-choice': 'background', 'data-value': value, 'aria-label': title, title, 'aria-pressed': 'false' }, ['none', 'native'].includes(value) ? [element('span', { text: value === 'native' ? '原生' : '无' })] : [element('img', { src: assetURL(value, true), alt: '', loading: 'lazy' })])))]),
    row('行距', [element('input', { type: 'range', min: '1.3', max: '3', step: '.05', 'data-sheet-setting': 'leading', 'aria-label': '行间距' }), element('output', { 'data-sheet-output': 'leading' })]),
    row('留白', [element('input', { type: 'range', min: '0', max: '64', step: '1', 'data-sheet-setting': 'gutter', 'aria-label': '正文左右留白' }), element('output', { 'data-sheet-output': 'gutter' })]),
    row('翻页', [choices('method', [['pages', '左右'], ['scroll', '上下']]), choices('animation', [['none', '无动画'], ['slide', '平移'], ['paper', '纸张']])]),
    element('div', { class: 'fq-sheet-footer' }, [btn('directory', '目录'), btn('listen', '听书'), btn('night', '夜间'), btn('advanced', '更多设置'), btn('palette', '全部功能')]),
  ]);
  sheet.addEventListener('input', event => {
    const input = event.target.closest('[data-sheet-setting]'); if (!input) return;
    onSetting(input.dataset.sheetSetting, input.type === 'range' ? Number(input.value) : input.value);
  }, { signal });
  sheet.addEventListener('click', event => {
    const preset = event.target.closest('[data-sheet-preset]');
    if (preset) { onAction(`preset:${preset.dataset.sheetPreset}`); return; }
    const choice = event.target.closest('[data-sheet-choice]');
    if (choice) onSetting(choice.dataset.sheetChoice, choice.dataset.value);
    const action = event.target.closest('[data-sheet-action]'); if (action) onAction(action.dataset.sheetAction);
  }, { signal });
  return sheet;
}
export function syncReadingSheet(sheet, state) {
  // 打开快捷设置时会先取消隐藏，再按最新状态同步。
  if (sheet.hidden) return;
  for (const input of sheet.querySelectorAll('[data-sheet-setting]')) input.value = state[input.dataset.sheetSetting];
  for (const output of sheet.querySelectorAll('[data-sheet-output]')) {
    const key = output.dataset.sheetOutput;
    output.value = formatSetting(key, state[key]);
  }
  for (const button of sheet.querySelectorAll('[data-sheet-choice]')) {
    const key = button.dataset.sheetChoice, pressed = key === 'theme' ? !state.customColors && state.theme === button.dataset.value : (key === 'background' ? effectiveBackground(state) : state[key]) === button.dataset.value;
    button.setAttribute('aria-pressed', String(pressed));
  }
  for (const list of sheet.querySelectorAll('.fq-sheet-segment')) markSegment(list, 'aria-pressed');
  const presetBox = sheet.querySelector('.fq-sheet-presets');
  if (presetBox) {
    const allPresets = [...BUILTIN_PRESETS, ...(state.presets ?? [])];
    const sig = allPresets.map(p => `${p.id}:${p.name}`).join('\u0001');
    if (presetBox.fqPresetSig !== sig) {
      presetBox.fqPresetSig = sig;
      presetBox.replaceChildren(...allPresets.map(p => element('button', { type: 'button', 'data-sheet-preset': p.id, 'aria-pressed': 'false', text: p.name })));
    }
    const current = { ...state, background: effectiveBackground(state), customImage: effectiveImage(state) };
    allPresets.forEach((preset, index) => {
      const btn = presetBox.children[index];
      const active = Object.entries(preset.settings).every(([key, value]) =>
        current[key] === value || (value && typeof value === 'object' && JSON.stringify(current[key]) === JSON.stringify(value)));
      if (btn.getAttribute('aria-pressed') !== String(active)) btn.setAttribute('aria-pressed', String(active));
    });
  }
  sheet.querySelector('[data-sheet-action="night"]').textContent = state.theme === 'night' ? '日间' : '夜间';
}


// 目录与阅读设置分开，保留章节搜索、收藏和分组加载入口。
export function buildDirectorySheet(signal, onAction) {
  const button = (action, text, props = {}) => element('button', { type: 'button', 'data-action': action, text, ...props });
  const sheet = element('section', { id: 'fq-directory-sheet', hidden: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fq-directory-heading' }, [
    element('div', { class: 'fq-directory-handle', 'aria-hidden': 'true' }),
    element('div', { class: 'fq-directory-heading' }, [element('h3', { id: 'fq-directory-heading', text: '章节目录' }), button('close-directory', '收起')]),
    element('p', { id: 'fq-directory-story' }),
    element('input', { type: 'search', id: 'fq-search', placeholder: '搜索章节、角色或正文片段', 'aria-label': '搜索章节' }),
    element('div', { class: 'fq-directory-toolbar' }, [
      element('div', { class: 'fq-directory-tabs', role: 'group', 'aria-label': '章节范围' }, [button('all-chapters', '目录', { 'aria-pressed': 'true' }), button('bookmarks', '收藏', { 'aria-pressed': 'false' }), button('annotations', '摘录本', { 'aria-pressed': 'false' }), button('volumes', '分卷', { 'aria-pressed': 'false' }), button('timeline', '时间线', { 'aria-pressed': 'false' }), button('radar', '检索雷达', { 'aria-pressed': 'false' })]),
      element('span', { id: 'fq-directory-total' }), button('toc-order', '倒序'),
    ]),
    element('div', { class: 'fq-directory-shortcuts' }, [button('latest', '最新章节'), button('position', '上次位置'), button('reading-recap', '前情定位'), button('palette', '全部功能')]),
    element('div', { id: 'fq-directory-mood', hidden: '' }),
    element('p', { id: 'fq-directory-status', role: 'status', 'aria-live': 'polite' }),
    element('div', { id: 'fq-toc', class: 'fq-toc', 'aria-label': '章节列表' }),
    element('div', { class: 'fq-directory-paging' }, [button('toc-prev', '上一组'), element('span', { id: 'fq-toc-count' }), button('toc-next', '下一组')]),
  ]);
  sheet.addEventListener('click', event => {
    const action = event.target.closest('[data-action]'); if (action) onAction(action.dataset.action);
  }, { signal });
  return sheet;
}
