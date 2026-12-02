/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { DEFAULTS, PALETTES, BACKGROUNDS } from './config.js';
import { assetURL } from './assets.js';

const options = text => text.split('|').map(s => s.split(':'));
const schema = {
  theme: [
    ['theme', '主题', [['auto', '跟随设备'], ...Object.entries(PALETTES).map(([k, v]) => [k, v[0]])]],
    ['customColors', '使用自定义颜色', 'check'], ['unified', '全局与面板统一底色', 'check'],
    ...Object.entries({ paper: '阅读底色', ink: '正文颜色', canvas: '全局底色', panel: '面板底色', accent: '强调色', quote: '引用与对话' }).map(([k, v]) => [`colors.${k}`, v, 'color']),
  ],
  typography: [
    ['size', '正文字号', [12, 30, 1], 'px'], ['leading', '行间距', [1.3, 3, .05]],
    ['paragraph', '段落间距', [0, 2, .1], 'em'], ['letter', '字间距', [0, 3, .1], 'px'],
    ['gutter', '左右留白', [0, 64, 1], 'px / 0 为原样'], ['floorGap', '楼层间距', [0, 60, 1], 'px'],
    ['indent', '首行缩进', options('none:无|two:两字符')], ['align', '正文对齐', options('left:左对齐|justify:两端对齐')],
    ['width', '正文宽度', [0, 1600, 20], 'px / 0 自适应'],
    ['font', '正文字体', options('system:系统字体|song:宋体|hei:黑体|kai:楷体|custom:自定义字体')],
    ['customFont', '本机字体名称', 'text'], ['separator', '楼层分隔', options('none:无|line:细线|chapter:章节标题|ornament:简洁装饰')],
  ],
  background: [
    ['bgOpacity', '图片不透明度', [0, 1, .01]], ['mask', '纸色遮罩', [0, 1, .01]],
    ['fit', '图片布局', options('cover:铺满|contain:适应|tile:平铺|center:居中')],
    ['attachment', '背景移动', options('fixed:固定|scroll:随正文滚动')],
    ['bgScope', '背景区域', options('reading:阅读区域|global:全局背景')],
  ],
  reading: [
    ['mode', '阅读模式', options('standard:标准模式|light:轻阅读模式|immersive:沉浸模式')],
    ['method', '阅读方式', options('scroll:上下滑动|pages:左右翻页')],
    ['animation', '翻页效果', options('none:无动画|slide:轻量平移')],
    ['remember', '记忆阅读位置', 'check'],
  ],
  interface: [
    ...Object.entries({ avatar: '头像', name: '角色名称', time: '时间', tokens: 'Token', timer: '生成耗时', chapter: '章节编号', actions: '消息操作' }).map(([k, v]) => [k, v, options('auto:随模式及原生设置|show:显示|hide:隐藏')]),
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
export function buildPanel(signal, onAction, onSetting) {
  const drawer = element('div', { id: 'fq-reader-drawer', class: 'drawer' });
  const toggle = element('div', { class: 'drawer-toggle drawer-header' }, [
    element('button', { type: 'button', class: 'drawer-icon fa-solid fa-book-open-reader fa-fw closedIcon', title: '书籍模式 · 外观与阅读', 'aria-label': '书籍模式 · 外观与阅读', 'aria-controls': 'fq-reader-panel', 'aria-expanded': 'false' }),
  ]);
  const panel = element('div', { id: 'fq-reader-panel', class: 'drawer-content closedDrawer', 'aria-label': '外观与阅读' });
  panel.append(element('div', { class: 'fq-heading' }, [element('h3', { text: '书籍模式 · 外观与阅读' }), element('button', { 'data-action': 'close', text: '收起', type: 'button' })]));
  const tabs = element('div', { class: 'fq-tabs', role: 'tablist', 'aria-label': '阅读设置分类' });
  const titles = { theme: '主题', typography: '排版', background: '背景', reading: '阅读', interface: '界面' };
  const panes = {};
  for (const [key, title] of Object.entries(titles)) {
    tabs.append(element('button', { id: `fq-tab-${key}`, role: 'tab', type: 'button', 'data-tab': key, 'aria-controls': `fq-pane-${key}`, 'aria-selected': String(key === 'theme'), tabindex: key === 'theme' ? '0' : '-1', text: title }));
    panes[key] = element('section', { id: `fq-pane-${key}`, role: 'tabpanel', 'aria-labelledby': `fq-tab-${key}`, ...(key !== 'theme' ? { hidden: '' } : {}) });
  }
  panel.append(tabs, ...Object.values(panes));
  for (const [tab, fields] of Object.entries(schema)) {
    for (const [key, title, kind, unit = ''] of fields) {
      const id = `fq-${key.replace('.', '-')}`;
      const label = element('label', { for: id, text: title });
      let control;
      if (Array.isArray(kind) && typeof kind[0] === 'number') {
        control = element('input', { type: 'range', min: kind[0], max: kind[1], step: kind[2] });
        label.append(element('output', { 'data-output': key, for: id, 'data-unit': unit }));
      } else if (Array.isArray(kind)) {
        control = element('select', {}, kind.map(([value, text]) => element('option', { value, text })));
      } else control = element('input', { type: kind === 'check' ? 'checkbox' : kind, ...(kind === 'text' ? { maxlength: '100' } : {}) });
      control.id = id;
      control.dataset.setting = key;
      panes[tab].append(element('div', { class: 'fq-field' }, [label, control, element('button', { type: 'button', class: 'fq-reset', 'data-reset': key, title: `恢复${title}默认值`, 'aria-label': `恢复${title}默认值`, text: '↺' })]));
    }
  }
  panes.theme.prepend(element('p', { class: 'fq-note', text: '正文与面板分别校验对比度；过浅文字会自动使用可读颜色。手动主题不受系统深色模式覆盖。' }));
  panes.theme.append(element('div', { class: 'fq-actions' }, [
    element('input', { id: 'fq-theme-name', type: 'text', maxlength: '40', placeholder: '自定义主题名称', 'aria-label': '自定义主题名称' }),
    element('button', { type: 'button', 'data-action': 'save-theme', text: '保存当前主题' }),
  ]), element('select', { id: 'fq-saved-themes', 'aria-label': '已保存主题' }), element('div', { class: 'fq-actions' }, [
    ...[['load-theme', '应用'], ['delete-theme', '删除'], ['export', '导出主题'], ['import', '导入主题']].map(([a, text]) => element('button', { type: 'button', 'data-action': a, text })),
  ]), element('input', { type: 'file', accept: '.json,application/json', id: 'fq-import', hidden: '' }));
  const gallery = element('div', { class: 'fq-backgrounds' });
  for (const [key, title] of BACKGROUNDS) {
    const btn = element('button', { type: 'button', 'data-background': key, 'aria-pressed': 'false' });
    if (!['none', 'native', 'custom'].includes(key)) btn.append(element('img', { src: assetURL(key, true), alt: '', loading: 'lazy', width: '160', height: '58' }));
    if (key === 'custom') btn.append(element('img', { id: 'fq-custom-thumb', alt: '', hidden: '' }));
    btn.append(document.createTextNode(title)); gallery.append(btn);
  }
  panes.background.prepend(gallery);
  panes.background.append(element('div', { class: 'fq-field' }, [element('label', { for: 'fq-image-library', text: '已上传背景' }), element('select', { id: 'fq-image-library', 'data-setting': 'customImage', 'aria-label': '选择之前上传的背景' }), element('span')]));
  panes.background.append(element('p', { id: 'fq-library-info', class: 'fq-note' }));
  panes.background.append(element('p', { class: 'fq-note', text: '支持 JPG / PNG / WebP，原图最大 20 MB、3200 万像素；自动优化至通常 1.25 MB 内，最长边不超过 2560。小图保留原文件。每次上传新增到图库，保留旧图；只解码当前背景。图库上限 128 张 / 50 MB，满时提示手动删除，不会自动覆盖。遮罩低于 0.35 时，高对比图片可能影响阅读。' }), element('div', { class: 'fq-actions' }, [
    ...[['upload', '上传／更换'], ['delete-image', '删除当前图片'], ['reset-background', '恢复背景默认值']].map(([a, text]) => element('button', { type: 'button', 'data-action': a, text })),
  ]), element('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: 'fq-upload', hidden: '' }));
  panes.typography.append(element('p', { class: 'fq-note', text: '左右留白 0、正文宽度 0 表示沿用原来的自适应布局。正文缩放独立于酒馆界面；卡片、代码和嵌入内容保留各自排版。' }));
  panes.reading.append(element('p', { class: 'fq-note', text: '沉浸时按 Esc、Alt+R 或点阅读区顶部边缘唤出顶栏。翻页支持 ← →、左右留白点击与边缘滑动，保留原消息 DOM；大卡片会回退连续滑动。目录一次最多展示 60 条，历史跳转每次最多加载 100 条。' }),
    element('h4', { text: '章节目录' }), element('input', { type: 'search', id: 'fq-search', placeholder: '搜索章节编号、角色或正文片段', 'aria-label': '搜索章节' }),
    element('div', { class: 'fq-actions' }, [
      ...[['latest', '最新章节'], ['position', '上次位置'], ['bookmarks', '只看收藏']].map(([a, text]) => element('button', { type: 'button', 'data-action': a, text })),
    ]), element('div', { id: 'fq-toc', class: 'fq-toc', 'aria-label': '章节列表' }), element('div', { class: 'fq-actions' }, [
      element('button', { type: 'button', 'data-action': 'toc-prev', text: '上一组' }), element('span', { id: 'fq-toc-count' }), element('button', { type: 'button', 'data-action': 'toc-next', text: '下一组' }),
    ]));
  panes.interface.append(element('div', { class: 'fq-actions' }, [element('button', { type: 'button', 'data-action': 'reset-all', text: '恢复全部默认' }), element('button', { type: 'button', 'data-action': 'disable', text: '停用书籍模式' })]), element('p', { class: 'fq-note', text: '停用后可在原生「扩展设置 → 书籍模式」重新启用。旧自定义 CSS 需先备份并移除，否则酒馆仍会应用它。恢复默认保留已上传图片和主题库。' }));
  panel.append(element('p', { id: 'fq-status', class: 'fq-toast', role: 'status', 'aria-live': 'polite' }));
  drawer.append(toggle, panel);
  drawer.addEventListener('input', event => {
    const input = event.target.closest('[data-setting]');
    if (!input) return;
    onSetting(input.dataset.setting, input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value);
  }, { signal });
  drawer.addEventListener('click', event => {
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.dataset.tab) {
      for (const tab of tabs.children) { const selected = tab === btn; tab.setAttribute('aria-selected', selected); tab.tabIndex = selected ? 0 : -1; panes[tab.dataset.tab].hidden = !selected; }
      if (btn.dataset.tab === 'reading') onAction('toc');
      if (btn.dataset.tab === 'background') onAction('images');
    }
    if (btn.dataset.reset) { const [key, sub] = btn.dataset.reset.split('.'); onSetting(btn.dataset.reset, sub ? DEFAULTS[key][sub] : DEFAULTS[key]); }
    if (btn.dataset.background) onSetting('background', btn.dataset.background);
    if (btn.dataset.action) onAction(btn.dataset.action);
  }, { signal });
  tabs.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const list = [...tabs.children]; const index = list.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length;
    event.preventDefault(); list[next].click(); list[next].focus();
  }, { signal });
  return { drawer, toggle, panel };
}
export function syncPanel(panel, state) {
  for (const input of panel.querySelectorAll('[data-setting]')) {
    const [key, sub] = input.dataset.setting.split('.'); const value = sub ? state[key][sub] : state[key];
    if (input.type === 'checkbox') input.checked = value;
    else input.value = value;
  }
  for (const output of panel.querySelectorAll('[data-output]')) output.value = `${state[output.dataset.output]} ${output.dataset.unit}`;
  for (const button of panel.querySelectorAll('[data-background]')) button.setAttribute('aria-pressed', String(button.dataset.background === state.background));
  const saved = panel.querySelector('#fq-saved-themes');
  const selected = saved.value;
  saved.replaceChildren(...state.themes.map((t, i) => element('option', { value: i, text: t.name })));
  if (selected) saved.value = selected;
}
