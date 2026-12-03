/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const SHARE_LAYOUTS = {
  paper: '纸上故事', journal: '文学期刊', cinema: '电影独白', landscape: '山水之间', notebook: '私藏手帐',
  archive: '档案书签', cat: '软萌小猫', butterfly: '蝶栖书页', diary: '拾光日记',
  starlight: '蓝梦兔影', chiikawa: '吉伊小可爱', christmas: '圣诞童话',
  forestquote: '森间絮语', inkletter: '墨迹来信', redposter: '红白诗笺', bookspread: '卷页艺刊',
  manuscript: '笔迹手稿', berlin: '柏林红笺', avant: '杂志跨页', oilquote: '油画金句',
};
// 新增参考版式使用独立 layout 键，保留原来的四款及其配置。
export const SHARE_ART_PRESETS = {
  forestquote: { paper: '#25291a', ink: '#fffdf5', accent: '#d4b47c', lineColor: '#e1d9c2', ratio: 'landscape', size: 36, leading: 1.3, paragraph: .3, marginY: 28, align: 'center' },
  inkletter: { paper: '#efefec', ink: '#171717', accent: '#171717', lineColor: '#171717', ratio: 'portrait', size: 27, leading: 1.5, paragraph: .7, marginY: 58, align: 'left' },
  redposter: { paper: '#fcfcfa', ink: '#121212', accent: '#b4100d', lineColor: '#121212', ratio: 'landscape', size: 24, leading: 1.3, paragraph: .3, marginY: 36, align: 'center' },
  bookspread: { paper: '#eae8df', ink: '#101010', accent: '#101010', lineColor: '#101010', ratio: 'landscape', size: 22, leading: 1.4, paragraph: .45, marginY: 38, align: 'left' },
};
export const SHARE_ART_ASSETS = { forestquote: 'share-forest', inkletter: 'share-crumpled', redposter: 'share-pages', bookspread: 'share-pages' };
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
  for (const key of Object.keys(out)) {
    const value = input?.[key];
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
