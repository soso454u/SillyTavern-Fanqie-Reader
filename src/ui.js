/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { DEFAULTS, COMMENT_VIBES, PALETTES, BACKGROUNDS, effectiveBackground, effectiveImage } from './config.js';
import { assetURL } from './assets.js';

const options = text => text.split('|').map(s => s.split(':'));
const schema = {
  theme: [
    ['readerStyle', '阅读风格', options('fanqie:番茄阅读|jjwxc:晋江文学城')],
    ['theme', '主题', [['auto', '跟随设备'], ...Object.entries(PALETTES).map(([k, v]) => [k, v[0]])]],
    ['nativeUI', '同步手机顶部颜色（全覆盖）', 'check'], ['customColors', '使用自己的配色', 'check'], ['unified', '面板与纸页同色', 'check'],
    ['paperOpacity', '纸页不透明度', [0, 1, .01]], ['panelOpacity', '面板不透明度', [0, 1, .01]],
    ['eyeCareWarmth', '暖色护眼', [0, 0.4, 0.02]], ['eyeCareDim', '柔光调暗', [0, 0.45, 0.02]],
    ['surfaces', '底色搭配', options('harmonious:自动柔和搭配|manual:分别设置颜色')],
    ...Object.entries({ paper: '阅读底色', ink: '正文文字', canvas: '全局底色', panel: '面板底色', accent: '界面强调', quote: '引用对话' }).map(([k, v]) => [`colors.${k}`, v, 'color']),
  ],
  typography: [
    ['size', '正文字号', [12, 30, 1], 'px'], ['leading', '行间距', [1.3, 3, .05]],
    ['paragraph', '段落间距', [0, 2, .1], 'em'], ['letter', '字间距', [0, 3, .1], 'px'],
    ['gutter', '左右留白', [0, 64, 1], 'px / 0 为原样'], ['floorGap', '楼层间距', [0, 60, 1], 'px'],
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
  ],
  reading: [
    ['mode', '阅读模式', options('native:保留酒馆外观|standard:标准模式|illustrated:插画阅读|light:轻阅读模式|immersive:沉浸模式')],
    ['method', '阅读方式', options('scroll:上下滑动|pages:左右翻页')],
    ['animation', '翻页效果', options('none:无动画|slide:轻量平移|paper:纸张翻页')],
    ['twoPage', '宽屏双页摊开', 'check'], ['pageSound', '翻页轻音效', 'check'],
    ['autoScrollSpeed', '自动滚屏速度', [1, 10, 1], '档'],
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
    ['textEdit', '单击正文编辑', options('off:关闭|immersive:只在沉浸模式|all:所有模式')], ['selectionTools', '选字后显示划线与分享', 'check'],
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
// 分组只组织控件；配置键、事件委托和保存入口保持统一。
const groups = {
  theme: [['阅读风格', 'readerStyle'], ['纸页配色', 'theme'], ['自己的配色', 'customColors colors.paper colors.ink colors.accent colors.quote paperOpacity'], ['护眼遮罩', 'eyeCareWarmth eyeCareDim'], ['更多颜色', 'unified surfaces panelOpacity colors.panel colors.canvas nativeUI']],
  typography: [['文字与节奏', 'size leading paragraph font globalFont'], ['自定义字体', 'fontSource customFont fontURL fontAsset'], ['更多排版', 'letter gutter width floorGap indent align dialogueHighlight dropCap separator']],
  background: [['画面与纸色', 'bgOpacity mask'], ['铺设方式', 'fit attachment bgScope']],
  reading: [['阅读模式', 'mode'], ['翻页方式', 'method animation twoPage pageSound'], ['自动滚屏', 'autoScrollSpeed'], ['单手操作', 'tapZoneMode desktopShortcuts'], ['阅读记忆', 'remember enableMoodRibbon'], ['书架与精装助手', 'enableBookshelf enableLorePopover enableTextReplacer enableVolumeFrontispiece'], ['段评与 AI 书友', 'enableParaComments commentApiMode commentVibe commentApiBaseUrl commentApiModel commentCustomPrompt'], ['专注与群像', 'dialogueTint focusSpotlight']],
  interface: [['消息信息', 'avatar name time tokens timer chapter actions modelIcon prompt'], ['正文操作', 'textEdit selectionTools hideNonGreetingSwipes'], ['正文区分', 'userStyle']],
};
const modeNotes = { native: '字体 · 排版 · 分享', standard: '头像 · 消息操作', illustrated: '横幅插画 · 柔和渐隐', light: '章节 · 底部输入', immersive: '全屏 · 独立书页' };
const readerStyleNotes = { fanqie: '暖纸 · 连续书页', jjwxc: '晋江绿 · 清爽章节' };
const interfaceChoices = ['avatar', 'name', 'time', 'tokens', 'timer', 'chapter', 'actions', 'modelIcon', 'prompt'];
export function buildPanel(signal, onAction, onSetting) {
  const button = (action, text) => element('button', { type: 'button', 'data-action': action, text });
  const note = text => element('p', { class: 'fq-note', text });
  const folded = new Set(['更多颜色', '自定义字体', '我的主题', '更多排版', '铺设方式', '我的图库', '段评与 AI 书友', '专注与群像']);
  const group = (title, children = [], className = '') => element(folded.has(title) ? 'details' : 'section', { class: `fq-group ${folded.has(title) ? 'fq-disclosure' : ''} ${className}`, 'data-group': title }, [element(folded.has(title) ? 'summary' : 'h4', { text: title }), ...children]);
  const drawer = element('div', { id: 'fq-reader-drawer', class: 'drawer' });
  const toggle = element('div', { class: 'drawer-toggle drawer-header' }, [
    element('button', { type: 'button', class: 'drawer-icon fa-solid fa-book-open-reader fa-fw closedIcon', title: '书籍模式 · 外观与阅读', 'aria-label': '书籍模式 · 外观与阅读', 'aria-controls': 'fq-reader-panel', 'aria-expanded': 'false' }),
  ]);
  const panel = element('div', { id: 'fq-reader-panel', class: 'drawer-content closedDrawer', 'aria-label': '外观与阅读' });
  panel.append(element('div', { class: 'fq-heading' }, [element('div', {}, [element('span', { class: 'fq-eyebrow', text: 'SELENE · READER' }), element('h3', { text: '外观与阅读' })]), button('close', '收起')]));
  const tabs = element('div', { class: 'fq-tabs', role: 'tablist', 'aria-label': '阅读设置分类' });
  const titles = { theme: '主题', typography: '排版', background: '背景', reading: '阅读', interface: '界面' };
  const panes = {}, fields = {};
  for (const [key, title] of Object.entries(titles)) {
    tabs.append(element('button', { id: `fq-tab-${key}`, role: 'tab', type: 'button', 'data-tab': key, 'aria-controls': `fq-pane-${key}`, 'aria-selected': String(key === 'theme'), tabindex: key === 'theme' ? '0' : '-1', text: title }));
    panes[key] = element('section', { id: `fq-pane-${key}`, role: 'tabpanel', 'aria-labelledby': `fq-tab-${key}`, ...(key !== 'theme' ? { hidden: '' } : {}) });
  }
  panel.append(tabs, ...Object.values(panes));
  for (const entries of Object.values(schema)) for (const [key, title, kind, unit = ''] of entries) {
    const id = `fq-${key.replace('.', '-')}`, inlineChoice = interfaceChoices.includes(key), isChoice = inlineChoice || ['readerStyle', 'theme', 'mode', 'method', 'animation', 'indent', 'align', 'tapZoneMode', 'commentVibe'].includes(key);
    const label = element(isChoice ? 'div' : 'label', { ...(isChoice ? { id: `${id}-label` } : { for: id }), text: title });
    let control;
    if (isChoice) {
      control = element('div', { id, class: `fq-choices fq-choices-${key}`, role: 'radiogroup', 'aria-labelledby': `${id}-label` }, kind.map(([value, text]) => {
        const choice = element('button', { type: 'button', role: 'radio', 'aria-checked': 'false', tabindex: '-1', 'data-choice': key, 'data-value': value }, [element('span', { text: inlineChoice && value === 'auto' ? '自动' : text })]);
        if (key === 'mode') choice.append(element('small', { text: modeNotes[value] }));
        if (key === 'readerStyle') choice.append(element('small', { text: readerStyleNotes[value] }));
        if (key === 'theme') choice.prepend(element('span', { class: `fq-swatch${value === 'auto' ? ' fq-swatch-auto' : ''}`, ...(PALETTES[value] ? { style: `--fq-swatch:${PALETTES[value][1]}` } : {}), 'aria-hidden': 'true' }));
        return choice;
      }));
    } else if (Array.isArray(kind) && typeof kind[0] === 'number') {
      control = element('input', { type: 'range', min: kind[0], max: kind[1], step: kind[2] });
      label.append(element('output', { 'data-output': key, for: id, 'data-unit': unit }));
    } else if (Array.isArray(kind)) control = element('select', {}, kind.map(([value, text]) => element('option', { value, text })));
    else control = element('input', { type: kind === 'check' ? 'checkbox' : kind, ...(['text', 'url'].includes(kind) ? { maxlength: kind === 'url' ? '2048' : key === 'commentCustomPrompt' ? '1000' : key === 'commentApiModel' ? '200' : '100' } : {}) });
    control.id = id;
    if (!isChoice) control.dataset.setting = key;
    fields[key] = element('div', { class: `fq-field${isChoice ? inlineChoice ? ' fq-inline-choice' : ' fq-choice-field' : ''}${kind === 'check' ? ' fq-switch-field' : ''}`, 'data-field': key }, [label, control, element('button', { type: 'button', class: 'fq-reset', 'data-reset': key, title: `恢复${title}默认值`, 'aria-label': `恢复${title}默认值`, text: '↺' })]);
  }
  for (const [tab, entries] of Object.entries(groups)) for (const [title, keys] of entries) {
    const content = [];
    let colorGrid = null;
    const colorFields = keys.split(' ').filter(key => key.startsWith('colors.')).map(key => fields[key]);
    for (const key of keys.split(' ')) {
      if (key.startsWith('colors.')) {
        if (!colorGrid && colorFields.length) {
          colorGrid = element('div', { class: `fq-color-grid${tab === 'theme' && title === '自己的配色' ? ' fq-primary-colors' : ''}` }, colorFields);
          content.push(colorGrid);
        }
      } else content.push(fields[key]);
    }
    panes[tab].append(group(title, content, tab === 'interface' ? 'fq-compact-group' : ''));
  }
  panes.theme.prepend(note('书籍配色独立于酒馆 UI 主题。全覆盖使用这里的配色；保留酒馆外观时，仅用于本插件面板。'));
  panes.theme.querySelector('[data-group="自己的配色"]').append(note('点选任一色块即自动启用；点上方预设可一键切回。'));
  panes.typography.querySelector('[data-group="自定义字体"]').append(element('div', { class: 'fq-actions' }, [element('input', { id: 'fq-font-name', type: 'text', maxlength: '100', placeholder: '自定义字体名称', 'aria-label': '自定义字体名称' }), button('save-font', '保存字体'), button('upload-font', '上传字体'), button('rename-font', '修改名称'), button('delete-font', '删除选中字体')]), element('input', { id: 'fq-font-upload', type: 'file', accept: '.woff2,.woff,.ttf,.otf', hidden: '' }), note('支持本机名称、字体直链、含 @font-face 的 CSS 接口及上传 WOFF2 / WOFF / TTF / OTF。最多保存 12 款，仅加载当前字体；上传文件保存在本设备。'));
  panes.interface.querySelector('[data-group="正文操作"]').append(note('单击编辑支持 user 和 char，延迟 350 毫秒确认；双击仍打开阅读设置。滑动、长按选字和收起面板不触发。'));
  panes.background.querySelector('[data-group="画面与纸色"]').prepend(element('div', { class: 'fq-actions' }, [button('native-backgrounds', '从酒馆背景选择')]));
  panes.theme.append(group('我的主题', [note('保存喜欢的配色与排版，随时带回书页。'), element('div', { class: 'fq-actions' }, [
    element('input', { id: 'fq-theme-name', type: 'text', maxlength: '40', placeholder: '给主题起个名字', 'aria-label': '自定义主题名称' }), button('save-theme', '保存'),
  ]), element('select', { id: 'fq-saved-themes', 'aria-label': '已保存主题' }), element('div', { class: 'fq-actions' }, [
    ...[['load-theme', '应用'], ['delete-theme', '删除'], ['export', '导出'], ['import', '导入']].map(([a, text]) => button(a, text)),
  ]), element('input', { type: 'file', accept: '.json,application/json', id: 'fq-import', hidden: '' })]));
  const gallery = element('div', { class: 'fq-backgrounds' });
  for (const [key, title] of BACKGROUNDS) {
    const frame = element('span', { class: `fq-bg-preview fq-bg-${key}` });
    if (!['none', 'native', 'custom'].includes(key)) frame.append(element('img', { src: assetURL(key, true), alt: '', loading: 'lazy', width: '160', height: '90' }));
    else frame.append(element('span', { class: 'fq-bg-symbol', 'aria-hidden': 'true', text: { none: '∅', native: '▧', custom: '＋' }[key] }));
    if (key === 'custom') frame.append(element('img', { id: 'fq-custom-thumb', alt: '', hidden: '' }));
    gallery.append(element('button', { type: 'button', 'data-background': key, 'aria-pressed': 'false' }, [frame, element('span', { class: 'fq-bg-name', text: key === 'native' ? '原生背景' : title })]));
  }
  panes.background.prepend(group('书页背景', [note('融合模式默认跟随酒馆背景，也可自选书页或全局背景；两种接管方式分别记忆背景。原生外观继续使用酒馆背景。'), gallery]));
  panes.background.append(group('我的图库', [
    element('select', { id: 'fq-image-library', 'data-setting': 'customImage', 'aria-label': '选择之前上传的背景' }), note('支持 JPG、PNG、WebP。上传会保留旧图，可随时切换。'),
    element('p', { id: 'fq-library-info', class: 'fq-note' }), element('div', { class: 'fq-actions' }, [button('upload', '上传图片'), button('delete-image', '删除选中图片'), button('reset-background', '重置背景')]),
    element('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'fq-upload', hidden: '' }),
  ]));
  panes.reading.querySelector('[data-group="自动滚屏"]').append(element('div', { class: 'fq-actions' }, [button('toggle-autoscroll', '开启自动滚屏')]), note('上下滑动时生效；触摸、滚轮或生成回复时自动暂停。'));
  panes.reading.querySelector('[data-group="段评与 AI 书友"]').append(
    element('label', { class: 'fq-field', text: 'API Key（仅保存在本机）' }, [element('input', { id: 'fq-comment-api-key', type: 'password', autocomplete: 'off', placeholder: '无密钥的本地接口可留空' })]),
    element('div', { class: 'fq-actions' }, [button('save-comment-key', '保存 Key'), button('clear-comment-key', '清除 Key'), button('fetch-comment-models', '获取模型')]),
    note('默认关闭。开启后可写私人段评；选择随正文生成时，通过正文请求钩子同时返回段评，不额外请求，正文优先，预算不足可省略段评；格式不对就跳过，不重试、不补发请求，评论仍会占用同次输出额度。其余模式仅在点击生成时请求并消耗接口额度；复用酒馆 API 时上下文遵循酒馆配置，书友与初始赞数均为虚构。自定义口吻留空时使用所选风格；已缓存的热评需重新生成才会改变口吻。自定义接口通过酒馆代理访问，支持获取模型或手填模型名；Key 不进入酒馆设置、主题或备份。'));
  const modelPicker = element('select', { id: 'fq-comment-models' }, [element('option', { value: '', text: '请选择已获取的模型' })]);
  fields.commentApiModel.before(element('div', { id: 'fq-comment-model-picker', class: 'fq-field', hidden: '' }, [element('label', { for: 'fq-comment-models', text: '已获取的模型' }), modelPicker]));
  modelPicker.addEventListener('change', () => { if (modelPicker.value) onSetting('commentApiModel', modelPicker.value); }, { signal });
  panes.reading.querySelector('[data-group="书架与精装助手"]').append(element('div', { class: 'fq-actions' }, [button('bookshelf', '我的书架'), button('lore-editor', '人物与词条'), button('text-replacer', '替换词典')]), note('默认关闭。书架可手动加入当前聊天；词条读取已关联的角色 / 世界书，不发送 AI 请求；选择文字和划线时，替换正文恢复原文。卷首扉页在每个卷标的首章显示，不计入正文。'));
  panes.reading.querySelector('[data-group="专注与群像"]').append(note('聚光灯仅在上下滑动时启用，点击普通段落聚焦；关闭后恢复原样。双栏沿用上方宽屏双页摊开，仅在宽屏沉浸分页时生效。'));
  panes.typography.append(note('留白与宽度设为 0 时自适应；卡片、代码和嵌入内容保持各自排版。'));
  panes.reading.append(note('保留酒馆外观：不覆盖原生主题，正文排版、字体、目录、划线与分享仍可使用。其他阅读模式直接使用插件自带外观，无需导入主题。'), note('沉浸：双击正文打开设置，中间的笔展开输入。单击编辑可在界面页关闭或用于所有模式。'), group('章节与分享', [element('div', { class: 'fq-actions' }, [button('directory', '打开章节目录'), button('share', '生成分享图'), button('export-ebook', '导出电子书'), button('notebook', '名场面手账本')])]));
  panes.interface.append(group('管理', [element('div', { class: 'fq-actions' }, [button('export-all-data', '备份全部数据'), button('import-all-data', '恢复全部数据'), button('reset-all', '恢复全部默认'), button('disable', '停用书籍模式')]), element('input', { type: 'file', accept: '.json,application/json', id: 'fq-import-all', hidden: '' }), note('备份包含主题、配色、排版、所有聊天的阅读进度、收藏、自定义章节名及划线批注。恢复默认保留图库、主题库、收藏与阅读位置。')]));
  panel.append(element('p', { id: 'fq-status', class: 'fq-toast', role: 'status', 'aria-live': 'polite' }));
  drawer.append(toggle, panel);
  const emitSetting = input => onSetting(input.dataset.setting, input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value);
  drawer.addEventListener('input', event => { const input = event.target.closest('[data-setting]'); if (input && input.type !== 'url') emitSetting(input); }, { signal });
  drawer.addEventListener('change', event => { const input = event.target.closest('[data-setting]'); if (input) emitSetting(input); }, { signal });
  drawer.addEventListener('click', event => {
    const btn = event.target.closest('button'); if (!btn) return;
    if (btn.dataset.tab) {
      for (const tab of tabs.children) { const selected = tab === btn; tab.setAttribute('aria-selected', selected); tab.tabIndex = selected ? 0 : -1; panes[tab.dataset.tab].hidden = !selected; }
      if (btn.dataset.tab === 'background') onAction('images');
    }
    if (btn.dataset.choice) onSetting(btn.dataset.choice, btn.dataset.value);
    if (btn.dataset.reset) {
      const [key, sub] = btn.dataset.reset.split('.');
      onSetting(btn.dataset.reset, key === 'colors' && sub ? '__FQ_PALETTE_RESET__' : sub ? DEFAULTS[key][sub] : DEFAULTS[key]);
    }
    if (btn.dataset.background) onSetting('background', btn.dataset.background);
    if (btn.dataset.action) onAction(btn.dataset.action);
  }, { signal });
  drawer.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const container = event.target.closest('[role="tablist"], [role="radiogroup"]'); if (!container) return;
    const list = [...container.children], index = list.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length;
    event.preventDefault(); list[next].click(); list[next].focus();
  }, { signal });
  return { drawer, toggle, panel };
}
// 原生 select 在手机上可明确点选；输入框继续支持任意手填模型名。
export function setCommentModels(panel, models = []) {
  const picker = panel.querySelector('#fq-comment-models');
  picker.replaceChildren(element('option', { value: '', text: '请选择已获取的模型' }), ...models.map(id => element('option', { value: id, text: id })));
  picker.value = models.includes(panel.querySelector('#fq-commentApiModel').value) ? panel.querySelector('#fq-commentApiModel').value : '';
  panel.querySelector('#fq-comment-model-picker').hidden = !models.length;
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
  for (const output of panel.querySelectorAll('[data-output]')) output.value = `${state[output.dataset.output]} ${output.dataset.unit}`;
  for (const button of panel.querySelectorAll('[data-background]')) button.setAttribute('aria-pressed', String(button.dataset.background === effectiveBackground(state)));
  for (const key of ['commentApiBaseUrl', 'commentApiModel']) panel.querySelector(`[data-field="${key}"]`).hidden = state.commentApiMode !== 'openai';
  const modelPicker = panel.querySelector('#fq-comment-models');
  panel.querySelector('#fq-comment-model-picker').hidden = state.commentApiMode !== 'openai' || modelPicker.options.length <= 1;
  modelPicker.value = [...modelPicker.options].some(option => option.value === state.commentApiModel) ? state.commentApiModel : '';
  panel.querySelector('#fq-comment-api-key').parentElement.hidden = state.commentApiMode !== 'openai';
  panel.querySelector('[data-action="fetch-comment-models"]').hidden = state.commentApiMode !== 'openai';
  panel.querySelector('[data-group="自定义字体"]').hidden = state.font !== 'custom';
  for (const [key, source] of [['customFont', 'local'], ['fontURL', 'url']]) panel.querySelector(`[data-field="${key}"]`).hidden = state.fontSource !== source;
  panel.querySelector('[data-field="surfaces"]').hidden = state.unified;
  panel.querySelector('[data-field="panelOpacity"]').hidden = state.unified;
  panel.querySelector('[data-field="colors.canvas"]').hidden = state.unified || state.surfaces !== 'manual';
  panel.querySelector('[data-field="colors.panel"]').hidden = state.unified || state.surfaces !== 'manual';
  panel.querySelector('[data-group="翻页方式"]').hidden = state.mode !== 'immersive';
  panel.querySelector('[data-field="chapter"]').hidden = state.mode === 'native';
  for (const key of ['nativeUI', 'separator', 'userStyle']) panel.querySelector(`[data-field="${key}"]`).hidden = state.mode === 'native' || state.appearancePolicy === 'fusion';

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
}

// 沉浸阅读的快捷设置：只呈现常用项，仍走同一个配置更新入口。
export function buildReadingSheet(signal, onSetting, onAction) {
  const btn = (action, text) => element('button', { type: 'button', 'data-sheet-action': action, text });
  const choices = (key, values) => element('div', { class: 'fq-sheet-segment', role: 'group', 'aria-label': key === 'method' ? '阅读方式' : '翻页动画' }, values.map(([value, text]) => element('button', { type: 'button', 'data-sheet-choice': key, 'data-value': value, 'aria-pressed': 'false', text })));
  const row = (title, controls) => element('div', { class: 'fq-sheet-row' }, [element('span', { class: 'fq-sheet-label', text: title }), ...controls]);
  const sheet = element('section', { id: 'fq-reading-sheet', class: 'fq-bottom-sheet', hidden: '', role: 'dialog', 'aria-modal': 'false', 'aria-label': '阅读快捷设置' }, [
    element('div', { class: 'fq-sheet-handle', 'aria-hidden': 'true' }),
    element('div', { class: 'fq-sheet-heading' }, [element('span', { text: '阅读设置' }), btn('close', '收起')]),
    row('字体', [element('div', { class: 'fq-sheet-size' }, [btn('smaller', 'A−'), element('output', { 'data-sheet-output': 'size', 'aria-label': '正文字号' }), btn('larger', 'A＋')]), element('select', { 'data-sheet-setting': 'font', 'aria-label': '正文字体' }, schema.typography.find(field => field[0] === 'font')[2].map(([value, text]) => element('option', { value, text })))]),
    row('颜色', [element('div', { class: 'fq-sheet-colors' }, Object.entries(PALETTES).map(([value, palette]) => element('button', { type: 'button', 'data-sheet-choice': 'theme', 'data-value': value, 'aria-label': palette[0], title: palette[0], 'aria-pressed': 'false', style: `--fq-swatch:${palette[1]}` })))]),
    row('背景', [element('div', { class: 'fq-sheet-backgrounds' }, BACKGROUNDS.filter(([key]) => key !== 'custom').map(([value, title]) => element('button', { type: 'button', 'data-sheet-choice': 'background', 'data-value': value, 'aria-label': title, title, 'aria-pressed': 'false' }, ['none', 'native'].includes(value) ? [element('span', { text: value === 'native' ? '原生' : '无' })] : [element('img', { src: assetURL(value, true), alt: '', loading: 'lazy' })])))]),
    row('行距', [element('input', { type: 'range', min: '1.3', max: '3', step: '.05', 'data-sheet-setting': 'leading', 'aria-label': '行间距' }), element('output', { 'data-sheet-output': 'leading' })]),
    row('翻页', [choices('method', [['pages', '左右'], ['scroll', '上下']]), choices('animation', [['none', '无动画'], ['slide', '平移'], ['paper', '纸张']])]),
    element('div', { class: 'fq-sheet-footer' }, [btn('directory', '目录'), btn('night', '夜间'), btn('advanced', '更多设置')]),
  ]);
  sheet.addEventListener('input', event => {
    const input = event.target.closest('[data-sheet-setting]'); if (!input) return;
    onSetting(input.dataset.sheetSetting, input.type === 'range' ? Number(input.value) : input.value);
  }, { signal });
  sheet.addEventListener('click', event => {
    const choice = event.target.closest('[data-sheet-choice]');
    if (choice) onSetting(choice.dataset.sheetChoice, choice.dataset.value);
    const action = event.target.closest('[data-sheet-action]'); if (action) onAction(action.dataset.sheetAction);
  }, { signal });
  return sheet;
}
export function syncReadingSheet(sheet, state) {
  for (const input of sheet.querySelectorAll('[data-sheet-setting]')) input.value = state[input.dataset.sheetSetting];
  for (const output of sheet.querySelectorAll('[data-sheet-output]')) output.value = state[output.dataset.sheetOutput];
  for (const button of sheet.querySelectorAll('[data-sheet-choice]')) {
    const key = button.dataset.sheetChoice, pressed = key === 'theme' ? !state.customColors && state.theme === button.dataset.value : (key === 'background' ? effectiveBackground(state) : state[key]) === button.dataset.value;
    button.setAttribute('aria-pressed', String(pressed));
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
    element('div', { class: 'fq-directory-shortcuts' }, [button('latest', '最新章节'), button('position', '上次位置'), button('reading-recap', '前情定位'), button('bookshelf', '我的书架'), button('lore-editor', '词条'), button('text-replacer', '替换词典'), button('export-ebook', '导出本书'), button('export-notes', '导出摘录'), button('reading-stats', '阅读统计'), button('notebook', '手账本'), button('toggle-autoscroll', '自动滚屏')]),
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
