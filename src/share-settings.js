/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const SHARE_LAYOUTS = {
  editorial: '瑞士画报', director: '银幕金句', bauhaus: '艺术馆签', moonlit: '月影诗签',
  polaroid: '胶片画报', cinnabar: '宣纸朱砂', ticket: '黑金票根', auroraglass: '暮色流光', botanical: '植物标本',
  forestquote: '森间油画', inkletter: '手稿批注', berlin: '柏林红笺', bookspread: '杂志跨页',
  paper: '纸上故事', journal: '文学期刊', landscape: '山水之间', cinema: '电影独白',
  archive: '藏书票签', starlight: '蓝梦兔影', butterfly: '蝶栖书页',
  chiikawa: '吉伊小可爱', christmas: '圣诞童话', diary: '拾光手记', notebook: '私藏手帐', cat: '软萌小猫',
};
export const SHARE_LAYOUT_GROUPS = Object.freeze([
  ['all', '全部', null],
  ['featured', '精选', ['editorial', 'director', 'bauhaus', 'moonlit', 'polaroid', 'cinnabar', 'ticket', 'auroraglass', 'botanical', 'forestquote', 'inkletter', 'berlin', 'bookspread']],
  ['literary', '书卷', ['editorial', 'bauhaus', 'cinnabar', 'botanical', 'paper', 'journal', 'landscape', 'archive', 'inkletter', 'bookspread']],
  ['cinema', '光影', ['director', 'moonlit', 'polaroid', 'ticket', 'auroraglass', 'forestquote', 'berlin', 'cinema', 'starlight']],
  ['cute', '手帐', ['chiikawa', 'christmas', 'diary', 'notebook', 'butterfly', 'cat']],
]);
// 合并同题材重复模板与旧版移除键，确保用户已保存模板自动无缝映射。
export const SHARE_LAYOUT_ALIASES = Object.freeze({
  oilquote: 'forestquote', manuscript: 'inkletter', redposter: 'berlin', avant: 'bookspread',
  letter: 'paper', dunhuang: 'cinnabar',
});
// 每款书签拥有独立默认配色与排版基线，切换版式时互不污染，仍可在「外观／排版」自由改色。
export const SHARE_LAYOUT_PRESETS = Object.freeze({
  editorial: { palette: 'white', paper: '#eff0ef', ink: '#191a19', accent: '#4a4d4a', lineColor: '#191a19', overlay: '#eff0ef', size: 26, leading: 1.72, paragraph: .65, marginY: 48, align: 'left' },
  director: { palette: 'apricot', paper: '#faf7ef', ink: '#141413', accent: '#c81e17', lineColor: '#c81e17', overlay: '#faf7ef', size: 33, leading: 1.48, paragraph: .52, marginY: 48, align: 'left' },
  bauhaus: { palette: 'white', paper: '#f7f4ec', ink: '#1d1e1c', accent: '#c84b31', lineColor: '#264e86', overlay: '#f7f4ec', size: 28, leading: 1.85, paragraph: .72, marginY: 56, align: 'left' },
  moonlit: { palette: 'indigo', paper: '#182030', ink: '#f2ecdf', accent: '#d8ba7e', lineColor: '#d8ba7e', overlay: '#182030', size: 29, leading: 1.88, paragraph: .75, marginY: 58, align: 'left' },
  polaroid: { palette: 'white', paper: '#f8f5ee', ink: '#232422', accent: '#9e6647', lineColor: '#9e6647', overlay: '#f8f5ee', size: 29, leading: 1.85, paragraph: .72, marginY: 56, align: 'left' },
  cinnabar: { palette: 'dunhuang', paper: '#f5eedc', ink: '#2b231d', accent: '#b03a2e', lineColor: '#b03a2e', overlay: '#f5eedc', size: 30, leading: 1.9, paragraph: .78, marginY: 60, align: 'left' },
  ticket: { palette: 'night', paper: '#16171b', ink: '#f2ece1', accent: '#d4b27a', lineColor: '#d4b27a', overlay: '#16171b', size: 29, leading: 1.85, paragraph: .72, marginY: 58, align: 'left' },
  auroraglass: { palette: 'pink', paper: '#faf5f7', ink: '#2e2b38', accent: '#86699e', lineColor: '#86699e', overlay: '#faf5f7', size: 29, leading: 1.88, paragraph: .75, marginY: 58, align: 'left' },
  botanical: { palette: 'bamboo', paper: '#f4f3eb', ink: '#2b352c', accent: '#687d5f', lineColor: '#687d5f', overlay: '#f4f3eb', size: 29, leading: 1.88, paragraph: .75, marginY: 58, align: 'left' },
  forestquote: { palette: 'night', paper: '#25291a', ink: '#fffdf5', accent: '#d4b47c', lineColor: '#e1d9c2', overlay: '#25291a', size: 34, leading: 1.45, paragraph: .45, marginY: 36, align: 'center' },
  inkletter: { palette: 'white', paper: '#efefec', ink: '#171717', accent: '#3c3c3c', lineColor: '#171717', overlay: '#efefec', size: 28, leading: 1.62, paragraph: .7, marginY: 56, align: 'left' },
  berlin: { palette: 'dunhuang', paper: '#be110b', ink: '#110d0d', accent: '#110d0d', lineColor: '#110d0d', overlay: '#be110b', size: 29, leading: 1.72, paragraph: .65, marginY: 52, align: 'left' },
  bookspread: { palette: 'apricot', paper: '#eae8df', ink: '#141414', accent: '#2b2b2b', lineColor: '#2b2b2b', overlay: '#eae8df', size: 24, leading: 1.58, paragraph: .55, marginY: 42, align: 'left' },
  paper: { palette: 'apricot', paper: '#f5efdf', ink: '#3f3b33', accent: '#a0644b', lineColor: '#a0644b', overlay: '#f5efdf', size: 30, leading: 1.85, paragraph: .75, marginY: 64, align: 'left' },
  journal: { palette: 'apricot', paper: '#f6f1e5', ink: '#35322c', accent: '#9e563d', lineColor: '#9e563d', overlay: '#f6f1e5', size: 30, leading: 1.85, paragraph: .75, marginY: 64, align: 'left' },
  landscape: { palette: 'bamboo', paper: '#f3efe4', ink: '#363b34', accent: '#8e5141', lineColor: '#8e5141', overlay: '#f3efe4', size: 30, leading: 1.88, paragraph: .75, marginY: 64, align: 'left' },
  cinema: { palette: 'night', paper: '#202928', ink: '#e5e2d5', accent: '#b8aa88', lineColor: '#b8aa88', overlay: '#202928', size: 29, leading: 1.85, paragraph: .75, marginY: 56, align: 'left' },
  archive: { palette: 'apricot', paper: '#f2eadb', ink: '#2f271f', accent: '#9a3d2e', lineColor: '#9a3d2e', overlay: '#f2eadb', size: 29, leading: 1.82, paragraph: .72, marginY: 58, align: 'left' },
  starlight: { palette: 'indigo', paper: '#0e285a', ink: '#f2f6ff', accent: '#9ecbff', lineColor: '#9ecbff', overlay: '#0e285a', size: 29, leading: 1.82, paragraph: .7, marginY: 54, align: 'center' },
  butterfly: { palette: 'lilac', paper: '#f4f1f9', ink: '#352e42', accent: '#7c6aa8', lineColor: '#7c6aa8', overlay: '#f4f1f9', size: 29, leading: 1.85, paragraph: .75, marginY: 60, align: 'left' },
  chiikawa: { palette: 'blush', paper: '#fffaf5', ink: '#4c3b35', accent: '#f08ca4', lineColor: '#f08ca4', overlay: '#fffaf5', size: 29, leading: 1.85, paragraph: .72, marginY: 56, align: 'left' },
  christmas: { palette: 'apricot', paper: '#fbf6ee', ink: '#2e3a34', accent: '#b9483b', lineColor: '#b9483b', overlay: '#fbf6ee', size: 29, leading: 1.85, paragraph: .72, marginY: 54, align: 'left' },
  diary: { palette: 'white', paper: '#fbf9f3', ink: '#3a3731', accent: '#6b8e78', lineColor: '#6b8e78', overlay: '#fbf9f3', size: 29, leading: 1.85, paragraph: .75, marginY: 56, align: 'left' },
  notebook: { palette: 'apricot', paper: '#f7f1e4', ink: '#3f3a32', accent: '#a0644b', lineColor: '#a0644b', overlay: '#f7f1e4', size: 30, leading: 1.88, paragraph: .75, marginY: 62, align: 'left' },
  cat: { palette: 'blush', paper: '#fdf5ee', ink: '#4a372c', accent: '#d47f6a', lineColor: '#d47f6a', overlay: '#fdf5ee', size: 29, leading: 1.85, paragraph: .75, marginY: 58, align: 'left' },
});
export const SHARE_ART_PRESETS = SHARE_LAYOUT_PRESETS;
export const SHARE_ART_ASSETS = { editorial: 'share-pages', director: 'share-forest', forestquote: 'share-forest', inkletter: 'share-crumpled', berlin: 'share-pages', bookspread: 'share-pages' };
export const SHARE_PALETTES = {
  apricot: ['米杏', '#f5efdf', '#3f3b33', '#a0644b'], white: ['纯白', '#fcfcfa', '#323934', '#737c67'],
  pink: ['柔粉', '#f8eeef', '#514146', '#ad7b83'], blue: ['雾蓝', '#ecf1f4', '#384b55', '#6d899b'],
  bamboo: ['竹青', '#edf1e7', '#3d4a3b', '#748467'], lilac: ['浅紫', '#f1edf6', '#4c435b', '#9785a9'],
  dunhuang: ['敦煌砂', '#efe0c4', '#3c2b1e', '#b3452d'], blush: ['奶桃', '#fdf5ee', '#4a372c', '#d47f6a'],
  night: ['墨夜', '#202928', '#e5e2d5', '#b8aa88'], indigo: ['靛青', '#1b2430', '#e6e8ec', '#9cb4cc'],
};
export const SHARE_DEFAULTS = Object.freeze({
  layout: 'paper', palette: 'apricot', paper: '#f5efdf', ink: '#3f3b33', accent: '#a0644b', lineColor: '#a0644b',
  background: 'none', fit: 'cover', posX: 50, posY: 50, bgOpacity: .35, fade: .25, blur: 0, overlay: '#f5efdf', overlayOpacity: .55,
  font: 'song', fontAsset: '', size: 30, letter: 0, leading: 1.85, paragraph: .75, indent: 2, marginX: 70, marginY: 64, align: 'left',
  ratio: 'long', quality: 1, lineStyle: 'original', showTitle: true, showChapter: true, showCharName: true, showUserName: true,
  showCharAvatar: false, showUserAvatar: false, showTime: false, showPage: true, showCredit: true, title: '', signature: '',
  bodyPrivacy: false, maskStyle: 'blur', maskColorMode: 'theme', maskColor: '#707769', maskRadius: 5, maskBlur: 7, maskWidth: 3.5,
});
const shareRanges = { posX: [0,100], posY: [0,100], bgOpacity: [0,1], fade: [0,1], blur: [0,20], overlayOpacity: [0,1], size: [18,44], letter: [0,6], leading: [1.3,2.6], paragraph: [0,2], indent: [0,2], marginX: [36,140], marginY: [24,110], quality: [1,2], maskRadius: [0,20], maskBlur: [0,14], maskWidth: [2,7] };
const shareChoices = { layout: Object.keys(SHARE_LAYOUTS), palette: Object.keys(SHARE_PALETTES), fit: ['cover','contain','tile'], font: ['song','hei','kai','system','reading','uploaded'], align: ['left','center','justify'], ratio: ['landscape','square','portrait','poster','long','pages'], lineStyle: ['original','solid','wavy','highlight','none'], maskStyle: ['blur','theme','ink','solid'], maskColorMode: ['theme','person','manual'] };
export function normalizeShare(input = {}) {
  const out = { ...SHARE_DEFAULTS };
  const rawLayout = typeof input?.layout === 'string' && Object.hasOwn(SHARE_LAYOUT_ALIASES, input.layout) ? SHARE_LAYOUT_ALIASES[input.layout] : input?.layout;
  for (const key of Object.keys(out)) {
    const value = key === 'layout' ? rawLayout : input?.[key];
    if (shareRanges[key] && typeof value === 'number' && Number.isFinite(value)) out[key] = Math.max(shareRanges[key][0], Math.min(shareRanges[key][1], value));
    else if (shareChoices[key]?.includes(value)) out[key] = value;
    else if (typeof out[key] === 'boolean' && typeof value === 'boolean') out[key] = value;
    else if (['paper','ink','accent','lineColor','overlay','maskColor'].includes(key) && /^#[\da-f]{6}$/i.test(value)) out[key] = value;
    else if (['title','signature'].includes(key) && typeof value === 'string') out[key] = value.slice(0,160);
    else if (key === 'fontAsset' && typeof value === 'string' && /^[\w-]{0,100}$/.test(value)) out[key] = value;
    else if (key === 'background' && typeof value === 'string' && /^(none|paper|bamboo|mountain|linen|night|img-[\w-]+|custom|native:\/[^\s]{1,2048})$/.test(value)) out[key] = value;
  }
  out.quality=out.quality>=1.5?2:1;
  return out;
}
// 白名单快照不收录正文、标题、署名、人物身份、原名、别名或化名。
export function shareSnapshot(settings) {
  const copy = normalizeShare(settings); copy.title = ''; copy.signature = '';
  if (copy.background.startsWith('native:')) copy.background = 'none';
  return copy;
}
export const shareStorageKey = 'fanqie_reader_share_v2';
export function readShareLibrary() {
  try {
    const data = JSON.parse(localStorage.getItem(shareStorageKey) || '{}');
    return { last: normalizeShare(data.last), templates: Array.isArray(data.templates) ? data.templates.slice(0,50).filter(t => typeof t?.name === 'string').map(t => ({ name: t.name.slice(0,40), settings: shareSnapshot(t.settings), policies: safeSharePolicies(t.policies) })) : [] };
  } catch { return { last: normalizeShare(), templates: [] }; }
}
export function safeSharePolicies(people = []) {
  return (Array.isArray(people)?people:[]).slice(0,100).filter(p=>p&&typeof p==='object').map(p => ({ role: ['char','user','npc'].includes(p.role) ? p.role : 'npc', mode: ['original','hidden','anonymous','custom'].includes(p.mode) ? p.mode : 'original', color: /^#[\da-f]{6}$/i.test(p.color) ? p.color : '#7c8273' }));
}
