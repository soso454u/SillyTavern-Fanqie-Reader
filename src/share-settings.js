/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { ART_BACKGROUNDS, BUILTIN_BACKGROUNDS } from './config.js';

export const SHARE_LAYOUTS = {
  vogue: '时尚画刊', kinfolk: '慢生活志', brutalist: '先锋特集', broadsheet: '文艺副刊',
  filmstrip: '双格胶片', lookbook: '双图画册',
  editorial: '瑞士画报', director: '银幕金句', bauhaus: '艺术馆签', moonlit: '月影诗签',
  polaroid: '胶片画报', cinnabar: '宣纸朱砂', ticket: '黑金票根', auroraglass: '暮色流光', botanical: '植物标本',
  forestquote: '森间油画', inkletter: '手稿批注', berlin: '柏林红笺', bookspread: '杂志跨页',
  paper: '纸上故事', journal: '文学期刊', landscape: '山水之间', cinema: '电影独白', 'cinema-strip': '电影三格字幕条',
  archive: '藏书票签', starlight: '蓝梦兔影', butterfly: '蝶栖书页',
  clipping: '报刊剪报', airmail: '航空信笺', vinyl: '黑胶唱片', vertical: '竖排诗笺',
  calendar: '日签台历', sticky: '软木便签墙', radio: '深夜电台', library: '图书借阅卡',
  chiikawa: '吉伊小可爱', christmas: '圣诞童话', diary: '拾光手记', notebook: '私藏手帐', cat: '软萌小猫',
  typewriter: '打字机密函', starchart: '星象航海图', dialogue: '双人剧本',
};
export const SHARE_LAYOUT_GROUPS = Object.freeze([
  ['recent', '最近', null],
  ['all', '全部', null],
  ['magazine', '杂志画报', ['vogue', 'kinfolk', 'brutalist', 'broadsheet', 'lookbook', 'editorial', 'berlin', 'bookspread', 'journal', 'clipping']],
  ['literary', '书卷信笺', ['dialogue', 'bauhaus', 'cinnabar', 'botanical', 'inkletter', 'paper', 'landscape', 'archive', 'airmail', 'vertical', 'library', 'typewriter']],
  ['cinema', '光影胶片', ['filmstrip', 'cinema-strip', 'director', 'moonlit', 'polaroid', 'ticket', 'auroraglass', 'forestquote', 'cinema', 'starlight', 'vinyl', 'radio', 'starchart']],
  ['cute', '手帐可爱', ['chiikawa', 'christmas', 'diary', 'notebook', 'butterfly', 'cat', 'calendar', 'sticky']],
]);
// 合并同题材重复模板与旧版移除键，确保用户已保存模板自动无缝映射。
export const SHARE_LAYOUT_ALIASES = Object.freeze({
  oilquote: 'forestquote', manuscript: 'inkletter', redposter: 'berlin', avant: 'bookspread',
  letter: 'paper', dunhuang: 'cinnabar',
});
// 每款书签拥有独立默认配色与排版基线，切换版式时互不污染，仍可在「外观／排版」自由改色。
export const SHARE_LAYOUT_PRESETS = Object.freeze({
  vogue: { palette: 'white', paper: '#f9f6f0', ink: '#171615', accent: '#9e2a22', lineColor: '#9e2a22', overlay: '#f9f6f0', size: 26, letter: .25, leading: 1.76, paragraph: .58, marginX: 66, marginY: 46, align: 'justify' },
  kinfolk: { palette: 'white', paper: '#f6f3ec', ink: '#262522', accent: '#7d7463', lineColor: '#7d7463', overlay: '#f6f3ec', size: 25, letter: .35, leading: 1.84, paragraph: .64, marginX: 76, marginY: 52, align: 'justify' },
  brutalist: { palette: 'white', paper: '#f2f1ec', ink: '#141514', accent: '#1f4e8c', lineColor: '#1f4e8c', overlay: '#f2f1ec', size: 25, letter: .2, leading: 1.72, paragraph: .56, marginX: 60, marginY: 44, align: 'left' },
  broadsheet: { palette: 'apricot', paper: '#f3ede0', ink: '#211e1a', accent: '#8c3b2b', lineColor: '#8c3b2b', overlay: '#f3ede0', size: 26, letter: .25, leading: 1.78, paragraph: .58, marginX: 64, marginY: 48, align: 'justify' },
  filmstrip: { palette: 'white', paper: '#f7f4ec', ink: '#1e1f1d', accent: '#9e6240', lineColor: '#9e6240', overlay: '#f7f4ec', size: 26, letter: .3, leading: 1.78, paragraph: .58, marginX: 64, marginY: 46, align: 'justify' },
  lookbook: { palette: 'white', paper: '#f8f6f1', ink: '#1b1a18', accent: '#8c3b2f', lineColor: '#8c3b2f', overlay: '#f8f6f1', size: 25, letter: .25, leading: 1.78, paragraph: .58, marginX: 66, marginY: 46, align: 'justify' },
  editorial: { palette: 'white', paper: '#eff0ef', ink: '#191a19', accent: '#4a4d4a', lineColor: '#191a19', overlay: '#eff0ef', size: 25, letter: .25, leading: 1.72, paragraph: .6, marginX: 68, marginY: 46, align: 'left' },
  director: { palette: 'apricot', paper: '#faf7ef', ink: '#141413', accent: '#c81e17', lineColor: '#c81e17', overlay: '#faf7ef', size: 32, letter: .2, leading: 1.5, paragraph: .52, marginX: 68, marginY: 46, align: 'left' },
  bauhaus: { palette: 'white', paper: '#f7f4ec', ink: '#1d1e1c', accent: '#c84b31', lineColor: '#264e86', overlay: '#f7f4ec', size: 26, letter: .3, leading: 1.78, paragraph: .6, marginX: 66, marginY: 50, align: 'justify' },
  moonlit: { palette: 'indigo', paper: '#182030', ink: '#f2ecdf', accent: '#d8ba7e', lineColor: '#d8ba7e', overlay: '#182030', size: 26, letter: .35, leading: 1.8, paragraph: .62, marginX: 66, marginY: 50, align: 'justify' },
  polaroid: { palette: 'white', paper: '#f8f5ee', ink: '#232422', accent: '#9e6647', lineColor: '#9e6647', overlay: '#f8f5ee', size: 26, letter: .3, leading: 1.78, paragraph: .58, marginX: 66, marginY: 48, align: 'justify' },
  cinnabar: { palette: 'dunhuang', paper: '#f5eedc', ink: '#2b231d', accent: '#b03a2e', lineColor: '#b03a2e', overlay: '#f5eedc', size: 27, letter: .4, leading: 1.82, paragraph: .64, marginX: 66, marginY: 52, align: 'justify' },
  ticket: { palette: 'night', paper: '#16171b', ink: '#f2ece1', accent: '#d4b27a', lineColor: '#d4b27a', overlay: '#16171b', size: 26, letter: .3, leading: 1.78, paragraph: .6, marginX: 66, marginY: 50, align: 'justify' },
  auroraglass: { palette: 'pink', paper: '#faf5f7', ink: '#2e2b38', accent: '#86699e', lineColor: '#86699e', overlay: '#faf5f7', size: 26, letter: .3, leading: 1.8, paragraph: .6, marginX: 66, marginY: 50, align: 'justify' },
  botanical: { palette: 'bamboo', paper: '#f4f3eb', ink: '#2b352c', accent: '#687d5f', lineColor: '#687d5f', overlay: '#f4f3eb', size: 26, letter: .3, leading: 1.8, paragraph: .62, marginX: 66, marginY: 50, align: 'justify' },
  forestquote: { palette: 'night', paper: '#25291a', ink: '#fffdf5', accent: '#d4b47c', lineColor: '#e1d9c2', overlay: '#25291a', size: 33, letter: .35, leading: 1.48, paragraph: .45, marginX: 68, marginY: 36, align: 'center' },
  inkletter: { palette: 'white', paper: '#efefec', ink: '#171717', accent: '#3c3c3c', lineColor: '#171717', overlay: '#efefec', size: 26, letter: .25, leading: 1.66, paragraph: .6, marginX: 66, marginY: 50, align: 'justify' },
  berlin: { palette: 'dunhuang', paper: '#be110b', ink: '#110d0d', accent: '#110d0d', lineColor: '#110d0d', overlay: '#be110b', size: 27, letter: .3, leading: 1.72, paragraph: .58, marginX: 66, marginY: 48, align: 'justify' },
  bookspread: { palette: 'apricot', paper: '#eae8df', ink: '#141414', accent: '#2b2b2b', lineColor: '#2b2b2b', overlay: '#eae8df', size: 23, letter: .2, leading: 1.6, paragraph: .52, marginX: 66, marginY: 42, align: 'justify' },
  paper: { palette: 'apricot', paper: '#f5efdf', ink: '#3f3b33', accent: '#a0644b', lineColor: '#a0644b', overlay: '#f5efdf', size: 27, letter: .35, leading: 1.8, paragraph: .62, marginX: 66, marginY: 54, align: 'justify' },
  journal: { palette: 'apricot', paper: '#f6f1e5', ink: '#35322c', accent: '#9e563d', lineColor: '#9e563d', overlay: '#f6f1e5', size: 27, letter: .3, leading: 1.78, paragraph: .62, marginX: 66, marginY: 54, align: 'justify' },
  landscape: { palette: 'bamboo', paper: '#f3efe4', ink: '#363b34', accent: '#8e5141', lineColor: '#8e5141', overlay: '#f3efe4', size: 27, letter: .35, leading: 1.82, paragraph: .62, marginX: 66, marginY: 54, align: 'justify' },
  cinema: { palette: 'night', paper: '#202928', ink: '#e5e2d5', accent: '#b8aa88', lineColor: '#b8aa88', overlay: '#202928', size: 26, letter: .3, leading: 1.78, paragraph: .6, marginX: 66, marginY: 50, align: 'justify' },
  'cinema-strip': { palette: 'night', paper: '#0e0f12', ink: '#f5efe1', accent: '#f5d97e', lineColor: '#393b40', overlay: '#0e0f12', size: 24, letter: .1, leading: 1.55, paragraph: .4, marginX: 32, marginY: 32, align: 'center' },
  archive: { palette: 'apricot', paper: '#f2eadb', ink: '#2f271f', accent: '#9a3d2e', lineColor: '#9a3d2e', overlay: '#f2eadb', size: 26, letter: .25, leading: 1.76, paragraph: .58, marginX: 64, marginY: 52, align: 'justify' },
  starlight: { palette: 'indigo', paper: '#0e285a', ink: '#f2f6ff', accent: '#9ecbff', lineColor: '#9ecbff', overlay: '#0e285a', size: 27, letter: .35, leading: 1.8, paragraph: .6, marginX: 66, marginY: 50, align: 'center' },
  butterfly: { palette: 'lilac', paper: '#f8f7fb', ink: '#2b2536', accent: '#7a6b99', lineColor: '#7a6b99', overlay: '#f8f7fb', size: 26, letter: .35, leading: 1.78, paragraph: .58, marginX: 66, marginY: 48, align: 'justify' },
  chiikawa: { palette: 'blush', paper: '#fffaf5', ink: '#4c3b35', accent: '#f08ca4', lineColor: '#f08ca4', overlay: '#fffaf5', size: 26, letter: .3, leading: 1.78, paragraph: .58, marginX: 66, marginY: 50, align: 'justify' },
  christmas: { palette: 'apricot', paper: '#fbf6ee', ink: '#2e3a34', accent: '#b9483b', lineColor: '#b9483b', overlay: '#fbf6ee', size: 26, letter: .3, leading: 1.78, paragraph: .58, marginX: 66, marginY: 50, align: 'justify' },
  diary: { palette: 'white', paper: '#fbf9f3', ink: '#3a3731', accent: '#6b8e78', lineColor: '#6b8e78', overlay: '#fbf9f3', size: 26, letter: .3, leading: 1.78, paragraph: .6, marginX: 66, marginY: 50, align: 'justify' },
  notebook: { palette: 'apricot', paper: '#f7f1e4', ink: '#3f3a32', accent: '#a0644b', lineColor: '#a0644b', overlay: '#f7f1e4', size: 27, letter: .3, leading: 1.8, paragraph: .6, marginX: 66, marginY: 52, align: 'justify' },
  clipping: { palette: 'apricot', paper: '#efe6d0', ink: '#25211b', accent: '#a63227', lineColor: '#a63227', overlay: '#efe6d0', size: 21, font: 'song', letter: 0, leading: 1.72, paragraph: 0.45, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  airmail: { palette: 'white', paper: '#fbf8f0', ink: '#2b2d3a', accent: '#8e2a24', lineColor: '#8e2a24', overlay: '#fbf8f0', size: 24, font: 'kai', letter: 0, leading: 1.95, paragraph: 0.25, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  vinyl: { palette: 'night', paper: '#121010', ink: '#f2ebde', accent: '#c9a77c', lineColor: '#c9a77c', overlay: '#121010', size: 22, font: 'song', letter: 0, leading: 1.9, paragraph: 0.55, indent: 0, marginX: 66, marginY: 50, align: 'left' },
  vertical: { palette: 'dunhuang', paper: '#f2ead8', ink: '#2a2018', accent: '#b8483a', lineColor: '#b8483a', overlay: '#f2ead8', size: 28, font: 'song', letter: 0, leading: 1.3, paragraph: 0, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  calendar: { palette: 'white', paper: '#fbf9f4', ink: '#2f2b25', accent: '#b8402f', lineColor: '#b8402f', overlay: '#fbf9f4', size: 23, font: 'song', letter: 0, leading: 1.85, paragraph: 0.45, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  sticky: { palette: 'apricot', paper: '#f6e27a', ink: '#3b3424', accent: '#a72d23', lineColor: '#a72d23', overlay: '#f6e27a', size: 24, font: 'kai', letter: 0, leading: 1.85, paragraph: 0.35, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  radio: { palette: 'indigo', paper: '#0d1530', ink: '#f2f5ff', accent: '#9fb4e8', lineColor: '#9fb4e8', overlay: '#0d1530', size: 22, font: 'song', letter: 0, leading: 1.95, paragraph: 0.55, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  library: { palette: 'apricot', paper: '#ecdcb4', ink: '#2b2620', accent: '#8c3027', lineColor: '#8c3027', overlay: '#ecdcb4', size: 21, font: 'song', letter: 0, leading: 1.8, paragraph: 0.38, indent: 2, marginX: 66, marginY: 50, align: 'left' },
  cat: { palette: 'blush', paper: '#fdf9f4', ink: '#3d302a', accent: '#c47882', lineColor: '#c47882', overlay: '#fdf9f4', size: 26, letter: .3, leading: 1.78, paragraph: .58, marginX: 66, marginY: 48, align: 'justify' },
  typewriter: { palette: 'white', paper: '#ece4d4', ink: '#2b2b30', accent: '#a8342a', lineColor: '#a8342a', overlay: '#ece4d4', size: 23, font: 'song', letter: .18, leading: 1.92, paragraph: .58, indent: 2, marginX: 72, marginY: 54, align: 'left' },
  starchart: { palette: 'indigo', paper: '#0d1730', ink: '#f0e8d6', accent: '#d8b273', lineColor: '#d8b273', overlay: '#0d1730', size: 22, font: 'song', letter: .22, leading: 1.94, paragraph: .5, indent: 2, marginX: 76, marginY: 54, align: 'left' },
  dialogue: { palette: 'white', paper: '#faf8f2', ink: '#262421', accent: '#9e4733', lineColor: '#9e4733', overlay: '#faf8f2', size: 24, letter: .2, leading: 1.76, paragraph: .46, indent: 0, marginX: 62, marginY: 48, align: 'left' },
});
export const SHARE_ART_PRESETS = SHARE_LAYOUT_PRESETS;
export const SHARE_ART_ASSETS = Object.freeze({ editorial: 'share-pages', director: 'share-architect', filmstrip: 'share-architect', lookbook: 'share-architect', vogue: 'share-magazine', kinfolk: 'share-magazine', brutalist: 'share-architect', broadsheet: 'share-pages', forestquote: 'share-forest', inkletter: 'share-crumpled', berlin: 'share-pages', bookspread: 'share-pages', cat: 'share-kitten', butterfly: 'share-butterfly', clipping: 'share-architect', airmail: 'share-cinema', vinyl: 'share-magazine', sticky: 'share-cinema' });
export const SHARE_SCENE_ASSETS = Object.freeze({ director: 'share-cinema', filmstrip: 'share-cinema', 'cinema-strip': 'share-cinema', lookbook: 'share-magazine', polaroid: 'share-cinema', cinema: 'share-cinema', landscape: 'mountain', cinnabar: 'paper' });
export const SHARE_DUAL_PHOTO_LAYOUTS = Object.freeze(['director', 'filmstrip', 'lookbook']);
export const SHARE_SINGLE_PHOTO_LAYOUTS = Object.freeze(['vogue', 'kinfolk', 'brutalist', 'editorial', 'polaroid', 'cinema', 'cinema-strip', 'bookspread', 'berlin', 'cat', 'butterfly', 'landscape', 'clipping', 'airmail', 'vinyl', 'sticky']);
export const SHARE_BUILTIN_PHOTOS = Object.freeze([
  ['auto', '跟随版式默认'], ['none', '无配图（纯色渐层）'],
  ['share-cinema', '落日列车 · 胶片'], ['share-magazine', '玉兰陶器 · 静物'],
  ['share-architect', '巴黎拱廊 · 光影'], ['share-butterfly', '晨光书页 · 蝶影'],
  ['share-kitten', '奶油小猫 · 插画'], ['share-pages', '卷页书影 · 黑白'],
  ['share-forest', '暮色森林 · 油画'], ['share-crumpled', '微皱白纸 · 肌理'], ['share-starchart', '航海图羊皮 · 老纸'],
  ['mountain', '远山烟雨 · 水墨'], ['bamboo', '疏影竹墨 · 东方'],
  ['linen', '亚麻织纹 · 纸感'], ['night', '墨色夜读 · 深色'], ...ART_BACKGROUNDS,
]);
export const SHARE_DECORATION_GROUPS = Object.freeze([
  ['印章徽记', [['waxseal', '火漆蜡印', '⚜'], ['cinnabarseal', '朱文藏印', '印'], ['postmark', '复古邮戳', '◎'], ['exlibris', '藏书票章', '◈'], ['approved', '珍藏方戳', '▣'],
    ['sticker-postage-stamp', '齿孔邮票', '▧', ['left', .21]], ['sticker-wax-seal', '火漆封缄', '⚜', ['right', .79]]]],
  ['手帐装帧', [['bookmarkhole', '穿孔丝带', '◉'], ['tape', '和纸胶带', '▤'], ['paperclip', '回形别针', '📎'], ['ribbon', '芭蕾丝带', '⋈'], ['foldedcorner', '书页折角', '◢'],
    ['sticker-pressed-flower', '压花枝条', '❧', ['left', .6]], ['sticker-washi-tape', '和纸胶带贴纸', '▤', ['left', .4]],
    ['sticker-paperclip-pin', '回形针与图钉', '📎', ['right', .21]]]],
  ['光影肌理', [['dappledlight', '树影窗光', '◐'], ['filmleak', '胶片漏光', '☀'], ['coffeering', '咖啡杯印', '◯'], ['sparkles', '星芒微光', '✦'], ['golddust', '微尘金粉', '✧'],
    ['sticker-coffee-ring', '咖啡杯印贴纸', '◯', ['left', .79]]]],
  ['出版符号', [['giantquote', '悬挂引号', '❝'], ['musicbar', '音乐播条', '♫'], ['viewfinder', '取景框码', '⌜'], ['barcode', '刊号条码', '▮'], ['cropmarks', '裁切十字', '✛'],
    ['sticker-film-strip', '胶片小条', '▥', ['right', .4]], ['sticker-ticket-stub', '电影票根', '▱', ['right', .6]]]],
]);
export const SHARE_DECORATIONS = Object.freeze(Object.fromEntries(SHARE_DECORATION_GROUPS.flatMap(([, items]) => items.map(([k, label]) => [k, label]))));
export const SHARE_IMAGE_DECORATIONS = Object.freeze(Object.fromEntries(
  SHARE_DECORATION_GROUPS.flatMap(([, items]) => items.filter(([, , , placement]) => placement).map(([key, , , placement]) => [key, placement])),
));
export const SHARE_BUILTIN_STICKERS = Object.freeze([
  ['sticker:chiikawa-coffee', '吉伊 · 捧咖啡乌萨奇'],
  ['sticker:chiikawa-cupid', '吉伊 · 丘比特乌萨奇'],
  ['sticker:chiikawa-hachi', '吉伊 · 小八猫'],
  ['sticker:chiikawa-lying', '吉伊 · 三小只趴趴'],
  ['sticker:chiikawa-trio', '吉伊 · 三小只蹦跳'],
  ['sticker:christmas-chiikawa', '圣诞 · 吉伊雪球'],
  ['sticker:sticker-wax-seal', '贴纸 · 火漆封缄'],
  ['sticker:sticker-postage-stamp', '贴纸 · 齿孔邮票'],
  ['sticker:sticker-pressed-flower', '贴纸 · 压花枝条'],
  ['sticker:sticker-washi-tape', '贴纸 · 和纸胶带'],
  ['sticker:sticker-paperclip-pin', '贴纸 · 回形针与图钉'],
  ['sticker:sticker-coffee-ring', '贴纸 · 咖啡杯印'],
  ['sticker:sticker-film-strip', '贴纸 · 胶片小条'],
  ['sticker:sticker-ticket-stub', '贴纸 · 电影票根'],
]);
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
  photo1: 'auto', photo2: 'auto', photo1Filter: 'auto', photo2Filter: 'auto', cardFrame: 'none', paperTexture: 'auto',
  font: 'song', fontAsset: '', size: 30, letter: 0, leading: 1.85, paragraph: .75, indent: 2, marginX: 70, marginY: 64, align: 'justify',
  ratio: 'long', quality: 1, lineStyle: 'original', showTitle: true, showChapter: true, showCharName: true, showUserName: true,
  showCharAvatar: false, showUserAvatar: false, showTime: false, showPage: true, showCredit: true, title: '', signature: '',
  comment: '', includeParaComments: false, moodTag: '', decorations: '', decorOpacity: .85, decorPositions: {}, stickerLayers: [],
  bodyPrivacy: false, maskStyle: 'blur', maskColorMode: 'theme', maskColor: '#707769', maskRadius: 5, maskBlur: 7, maskWidth: 3.5,
});
const shareBackgroundKeys = ['posX', 'posY', 'bgOpacity', 'fade', 'blur', 'overlayOpacity', 'overlay'];
export const shareBackgroundValues = settings => Object.fromEntries(shareBackgroundKeys.map(key => [key, settings[key]]));
export function shareBackgroundDefaults(layout) {
  const preset = SHARE_LAYOUT_PRESETS[layout];
  return Object.fromEntries(shareBackgroundKeys.map(key => [key, preset?.[key] ?? SHARE_DEFAULTS[key]]));
}
const shareRanges = { posX: [0,100], posY: [0,100], bgOpacity: [0,1], fade: [0,1], blur: [0,20], overlayOpacity: [0,1], size: [18,44], letter: [0,6], leading: [1.3,2.6], paragraph: [0,2], indent: [0,2], marginX: [36,140], marginY: [24,110], quality: [1,2], decorOpacity: [.15,1], maskRadius: [0,20], maskBlur: [0,14], maskWidth: [2,7] };
const shareChoices = { layout: Object.keys(SHARE_LAYOUTS), palette: Object.keys(SHARE_PALETTES), fit: ['cover','contain','tile'], photo1Filter: ['auto','original','bw','warm','cool'], photo2Filter: ['auto','original','bw','warm','cool'], cardFrame: ['none','mat','doubleline','shadow'], paperTexture: ['auto','cotton','linen','grid','ruled','vintage'], font: ['song','hei','kai','system','reading','uploaded'], align: ['left','center','justify'], ratio: ['landscape','square','portrait','poster','pages','tall','long','compact'], lineStyle: ['original','solid','wavy','highlight','none'], maskStyle: ['blur','theme','ink','solid'], maskColorMode: ['theme','person','manual'] };
const clampNum = (value, min, max, fallback) => typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const shareBackgroundAssets = new Set(BUILTIN_BACKGROUNDS.map(([key]) => key));
const libraryImagePattern = /^(img-[\w-]+|custom|native:\/[^\s]{1,2048})$/;
const validShareBackground = value => value === 'none' || shareBackgroundAssets.has(value) || libraryImagePattern.test(value);
const validSharePhoto = value => value === 'auto' || validShareBackground(value) || /^share-[a-z]+$/.test(value);
export function normalizeShare(input = {}) {
  const out = { ...SHARE_DEFAULTS, decorPositions: {}, stickerLayers: [] };
  const rawLayout = typeof input?.layout === 'string' && Object.hasOwn(SHARE_LAYOUT_ALIASES, input.layout) ? SHARE_LAYOUT_ALIASES[input.layout] : input?.layout;
  for (const key of Object.keys(out)) {
    const value = key === 'layout' ? rawLayout : input?.[key];
    if (shareRanges[key] && typeof value === 'number' && Number.isFinite(value)) out[key] = Math.max(shareRanges[key][0], Math.min(shareRanges[key][1], value));
    else if (shareChoices[key]?.includes(value)) out[key] = value;
    else if (typeof out[key] === 'boolean' && typeof value === 'boolean') out[key] = value;
    else if (['paper','ink','accent','lineColor','overlay','maskColor'].includes(key) && /^#[\da-f]{6}$/i.test(value)) out[key] = value;
    else if (['title','signature'].includes(key) && typeof value === 'string') out[key] = value.slice(0,160);
    else if (key === 'comment' && typeof value === 'string') out[key] = value.slice(0,400);
    else if (key === 'moodTag' && typeof value === 'string') out[key] = value.slice(0,60);
    else if (key === 'fontAsset' && typeof value === 'string' && /^[\w-]{0,100}$/.test(value)) out[key] = value;
    else if (key === 'background' && typeof value === 'string' && validShareBackground(value)) out[key] = value;
    else if (['photo1', 'photo2'].includes(key) && typeof value === 'string' && validSharePhoto(value)) out[key] = value;
    else if (key === 'decorations' && typeof value === 'string') {
      const valid = [...new Set(value.split(',').map(v => v.trim()).filter(v => Object.hasOwn(SHARE_DECORATIONS, v)))];
      out[key] = valid.join(',');
    } else if (key === 'decorPositions' && value && typeof value === 'object' && !Array.isArray(value)) {
      out.decorPositions = Object.fromEntries(Object.entries(value)
        .filter(([key, point]) => Object.hasOwn(SHARE_DECORATIONS, key) && point && typeof point === 'object' && Number.isFinite(point.x) && Number.isFinite(point.y))
        .slice(0, Object.keys(SHARE_DECORATIONS).length)
        .map(([key, point]) => [key, { x: clampNum(point.x, 0, 100, 50), y: clampNum(point.y, 0, 100, 50) }]));
    } else if (key === 'stickerLayers' && Array.isArray(value)) {
      out.stickerLayers = value.slice(0, 4).filter(item => item && typeof item === 'object' && typeof item.asset === 'string' && /^(img-[\w-]+|custom|sticker:[\w-]+)$/.test(item.asset)).map(item => ({
        asset: item.asset,
        x: clampNum(item.x, 0, 100, 82),
        y: clampNum(item.y, 0, 100, 14),
        size: clampNum(item.size, 6, 80, 20),
        rotate: clampNum(item.rotate, -180, 180, 0),
        opacity: clampNum(item.opacity, .05, 1, 1),
        layer: ['under', 'over'].includes(item.layer) ? item.layer : 'over',
        scope: ['all', 'first', 'last'].includes(item.scope) ? item.scope : 'all',
      }));
    }
  }
  out.quality=out.quality>=1.5?2:1;
  return out;
}
// 白名单快照不收录正文、标题、署名、人物身份、原名、别名或化名。
export function shareSnapshot(settings) {
  const copy = normalizeShare(settings); copy.title = ''; copy.signature = ''; copy.comment = ''; copy.moodTag = '';
  if (copy.background.startsWith('native:')) copy.background = 'none';
  if (copy.photo1.startsWith('native:')) copy.photo1 = 'auto';
  if (copy.photo2.startsWith('native:')) copy.photo2 = 'auto';
  return copy;
}
export const shareStorageKey = 'fanqie_reader_share_v2';
export function safeSharePolicies(people = []) {
  return (Array.isArray(people)?people:[]).slice(0,100).filter(p=>p&&typeof p==='object').map(p => ({ role: ['char','user','npc'].includes(p.role) ? p.role : 'npc', mode: ['original','hidden','anonymous','custom'].includes(p.mode) ? p.mode : 'original', color: /^#[\da-f]{6}$/i.test(p.color) ? p.color : '#7c8273' }));
}
function cleanShareLibrary(data, snapshot = false) {
  const last = snapshot ? shareSnapshot(data?.last) : normalizeShare(data?.last);
  const backgroundByLayout = {};
  for (const layout of Object.keys(SHARE_LAYOUTS)) {
    const saved = data?.backgroundByLayout?.[layout];
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) continue;
    backgroundByLayout[layout] = shareBackgroundValues(normalizeShare({ ...shareBackgroundDefaults(layout), ...saved }));
  }
  // 兼容只保存了最后一个版式的旧数据。
  if (data?.last) backgroundByLayout[last.layout] = shareBackgroundValues(last);
  const recentLayouts = Array.isArray(data?.recentLayouts) ? [...new Set(data.recentLayouts.filter(key => Object.hasOwn(SHARE_LAYOUTS, key)))].slice(0, 6) : [];
  const templates = Array.isArray(data?.templates) ? data.templates.slice(0, 50)
    .filter(t => typeof t?.name === 'string' && t.name.trim())
    .map(t => ({ name: t.name.slice(0, 40), settings: shareSnapshot(t.settings), policies: safeSharePolicies(t.policies) })) : [];
  return { last, backgroundByLayout, recentLayouts, templates };
}
export function readShareLibrary() {
  try { return cleanShareLibrary(JSON.parse(localStorage.getItem(shareStorageKey))); }
  catch { return cleanShareLibrary(null); }
}
export function exportShareLibrary() {
  try {
    const saved = JSON.parse(localStorage.getItem(shareStorageKey));
    return saved ? cleanShareLibrary(saved, true) : null;
  } catch { return null; }
}
export function importShareLibrary(incoming) {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return null;
  const existing = exportShareLibrary();
  const clean = cleanShareLibrary(incoming, true);
  // 本机允许同名模板。先保留原顺序及所有本机条目，再用剩余名额补充其他模板。
  const templates = existing?.templates ?? [];
  const names = new Set(templates.map(t => t.name));
  for (const template of clean.templates) {
    if (templates.length >= 50) break;
    if (!names.has(template.name)) templates.push(template);
  }
  const merged = {
    last: existing?.last ?? clean.last,
    backgroundByLayout: { ...clean.backgroundByLayout, ...existing?.backgroundByLayout },
    recentLayouts: [...new Set([...(existing?.recentLayouts ?? []), ...clean.recentLayouts])].slice(0, 6),
    templates,
  };
  localStorage.setItem(shareStorageKey, JSON.stringify(merged));
  return merged;
}
