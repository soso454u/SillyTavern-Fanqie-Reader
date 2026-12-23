/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { BUILTIN_BACKGROUNDS } from './config.js';
import { element, fitReaderOverlay, bindReaderModal } from './ui.js';
import { assetURL, stickerURL, imageStore, prepareImage, fontStore } from './assets.js';
import { SHARE_LAYOUTS, SHARE_LAYOUT_GROUPS, SHARE_LAYOUT_PRESETS, SHARE_ART_ASSETS, SHARE_SCENE_ASSETS, SHARE_DUAL_PHOTO_LAYOUTS, SHARE_SINGLE_PHOTO_LAYOUTS, SHARE_BUILTIN_PHOTOS, SHARE_BUILTIN_STICKERS, SHARE_IMAGE_DECORATIONS, SHARE_DECORATION_GROUPS, SHARE_DECORATIONS, SHARE_PALETTES, SHARE_DEFAULTS, normalizeShare, shareSnapshot, shareStorageKey, readShareLibrary, shareBackgroundDefaults, shareBackgroundValues, safeSharePolicies } from './share-settings.js';
import { sharePeople } from './share-privacy.js';
import { loadFontResource } from './fonts.js';
import { getTopCommentsForShare } from './para-comments.js';
import { SHARE_FONTS, prepareShare, renderShareImage, safeShareScale, shareDecorationAnchor } from './share.js';

// excerpt 为书架摘录：来自任意一本书，不依赖当前打开的聊天。
export function openShareEditor(annotations, useSelection = false, { selection = annotations.selectionRange(), excerpt = null } = {}) {
  const reader = annotations.reader, selected = selection ? { ...selection } : null;
  const messages = excerpt ? [] : [...reader.chat.querySelectorAll(':scope > .mes[mesid]')];
  if (!messages.length && !excerpt) { reader.notice('当前没有可以分享的章节。'); return; }
  annotations.closeShare?.(); annotations.clearSelection({ native: true });
  const controller = new AbortController(), signal = controller.signal, hostContext = reader.host.context();
  const context = excerpt ? { ...hostContext, chat: [], groups: [], groupId: null, characterId: 0, characters: [{ name: excerpt.name, avatar: excerpt.avatar || 'excerpt' }] } : hostContext;
  const bookKey = excerpt ? excerpt.bookKey : reader.chatKey;
  const library = readShareLibrary(); let settings = library.last, templates = library.templates;
  const backgroundByLayout = library.backgroundByLayout;
  const recentLayouts = library.recentLayouts.length ? [...library.recentLayouts] : [library.last.layout];
  let backgroundPending = false;
  function rememberLayoutBackground() {
    backgroundByLayout[settings.layout] = shareBackgroundValues(settings);
  }
  function chooseLayout(layout) {
    rememberLayoutBackground();
    settings = normalizeShare({
      ...settings, layout, ...SHARE_LAYOUT_PRESETS[layout],
      ...(backgroundByLayout[layout] ?? shareBackgroundDefaults(layout)),
    });
    noteRecentLayout(layout);
    backgroundPending = true;
    sync(); schedule();
  }
  let people = sharePeople(context, messages), page = 0, model, timer, job = 0, closed = false, busy = false, outputURL, draggingCanvasItem = null;
  let restoreViewport = () => {}, releaseModal = () => {};
  let canvasFrame = 0, pendingDragPoint = null, stickerPreviewDirty = false, stickerBarSignature = '';
  const privateKey = bookKey ? `${shareStorageKey}:people:${bookKey}` : '';
  let keepPeople = false, suppressed = [];
  const cleanPerson = p => ({ anonIndex: Number.isSafeInteger(p.anonIndex)&&p.anonIndex>=0 ? p.anonIndex : Math.max(-1,...people.map((person,i)=>person.anonIndex??i))+1, id: String(p.id || crypto.randomUUID()).slice(0,160), original: String(p.original || '').slice(0,100), aliases: String(p.aliases || '').slice(0,1500), custom: String(p.custom || '').slice(0,100), hiddenWord: String(p.hiddenWord || '某位人物').slice(0,100), ...safeSharePolicies([p])[0] });
  try {
    const saved = privateKey && JSON.parse(localStorage.getItem(privateKey) || 'null');
    const savedPeople = Array.isArray(saved) ? saved : saved?.people;
    if (Array.isArray(savedPeople)) {
      suppressed = Array.isArray(saved?.suppressed) ? saved.suppressed.filter(id=>typeof id==='string').slice(0,100) : [];
      const restored=savedPeople.slice(0,100).map((p,i)=>cleanPerson({...p,anonIndex:p.anonIndex??i}));
      let nextIndex=Math.max(-1,...restored.map(p=>p.anonIndex))+1;
      const newcomers=people.filter(p=>!restored.some(old=>old.id===p.id)&&!suppressed.includes(p.id)).map(p=>({...p,anonIndex:nextIndex++}));
      people=[...restored,...newcomers].slice(0,100);keepPeople=true;
    }
  } catch { /* 坏配置不影响打开。 */ }
  const urls = new Set(), images = new Map(), faces = new Map();
  const make = element, btn = (text, fn, attrs = {}) => { const node = make('button', { type: 'button', text, ...attrs }); if(fn)node.addEventListener('click', fn, { signal }); return node; };
  const note = text => make('p', { class: 'fq-share-note', text });
  const panels = {}, controls = new Map();
  const canvas = make('canvas', { 'aria-label': '最终分享图片预览' });
  const preview = make('div', { class: 'fq-share-preview', tabindex: '0', 'aria-label': '图片预览，可上下滚动' }, [canvas]);
  const status = make('p', { class: 'fq-share-note fq-share-status', role: 'status', 'aria-live': 'polite' });
  const counter = make('span', { class: 'fq-share-counter' });
  const dims = make('span', { class: 'fq-share-dims' });
  const lastOutput = make('a', { class: 'fq-share-open-link', text: '打开 PNG', hidden: '', target: '_blank', rel: 'noopener' });
  // 窄屏的「看大图」会收起设置，只看不拖；点任意分类回到编辑。
  const narrow=matchMedia('(max-width: 760px)');
  let previewZoom=false;
  const zoom=btn('',()=>setZoom(!previewZoom),{class:'fq-share-zoom'});
  const viewing=()=>previewZoom&&narrow.matches;
  function setZoom(value) {
    previewZoom=value;
    preview.dataset.fit=value?'width':'page';
    preview.parentElement?.parentElement?.toggleAttribute('data-viewing',value);
    zoom.textContent=narrow.matches?value?'返回编辑':'看大图':value?'整页':'放大';
    zoom.setAttribute('aria-pressed',String(value));
    preview.scrollTop=preview.scrollLeft=0;
    if(model)syncCanvasGestures();
  }
  const previous = btn('‹', () => changePage(-1), { 'aria-label': '上一张' }), next = btn('›', () => changePage(1), { 'aria-label': '下一张' });
  const sources = excerpt ? [] : [['chapter', '整章'], ['dialogue', '双人对话（多楼）']];
  if (selected) sources.push(['selection', excerpt ? '今日摘录' : '选中文字']);
  sources.push(['paste', '粘贴摘录']);
  const source = make('select', { 'aria-label': '分享范围' }, sources.map(([value,text]) => make('option',{value,text})));
  source.value = useSelection && selected ? 'selection' : 'chapter';
  const customTitles = reader.state.records?.[bookKey]?.titles ?? {};
  const chapter = make('select', { 'aria-label': '分享章节' }, messages.map(m => {
    const id = m.getAttribute('mesid');
    const custom = customTitles[id]?.title;
    return make('option', { value: id, text: custom ? `第 ${id} 章 · ${custom}` : `第 ${id} 章 · ${m.getAttribute('is_user') === 'true' ? 'User' : '角色'}` });
  }));
  if (excerpt) chapter.append(make('option', { value: String(excerpt.mesId), text: `第 ${excerpt.mesId} 章` }));
  chapter.value = String(selected?.id ?? (reader.pager.active() ? reader.pager.current()?.node.getAttribute('mesid') : reader.anchor(.5)?.id) ?? messages.at(-1).getAttribute('mesid'));
  const dialogueSpan = make('select', { 'aria-label': '连选楼层数', hidden: '' }, [2, 3, 4, 5, 6].map(n => make('option', { value: String(n), text: `连选 ${n} 层` })));
  dialogueSpan.value = '4';
  const tabs = make('div', { class: 'fq-share-tabs', role: 'tablist', 'aria-label': '分享设置' });
  const editor = make('div', { class: 'fq-share-controls' });
  const tabLabels = { layout:'版式', appearance:'外观', typography:'排版', elements:'装饰', content:'内容', favorites:'模板' };
  for(const [id,label] of Object.entries(tabLabels)) {
    const tab = btn(label, () => activate(id), { role:'tab', id:`fq-share-tab-${id}`, 'aria-controls':`fq-share-panel-${id}`, 'aria-selected':String(id==='layout') });
    const panel = panels[id] = make('section', { id:`fq-share-panel-${id}`, role:'tabpanel', 'aria-labelledby':tab.id });
    panel.hidden = id !== 'layout'; tabs.append(tab); editor.append(panel);
  }
  function revealRatio() {
    const chosen=dialog.querySelector('[data-segment-key="ratio"][aria-checked="true"]'),row=chosen?.closest('.fq-share-segment-field');
    if(!row?.clientWidth)return;
    const box=chosen.getBoundingClientRect(),view=row.getBoundingClientRect();
    if(box.left<view.left||box.right>view.right)row.scrollLeft+=box.left+box.width/2-view.left-view.width/2;
  }
  function activate(id) { if(viewing())setZoom(false); for(const [key,panel] of Object.entries(panels)){panel.hidden=key!==id;tabs.querySelector(`[aria-controls="${panel.id}"]`).setAttribute('aria-selected',String(key===id));} if(id==='layout')revealRatio(); }
  tabs.addEventListener('keydown', event => {
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();
    const list=[...tabs.children], at=list.indexOf(document.activeElement), target=list[(at+(event.key==='ArrowRight'?1:-1)+list.length)%list.length];target.click();target.focus();
  },{signal});
  const save = btn('保存图片', () => exportPNG('save'), { class:'fq-share-primary' });
  const copyPNG = btn('复制图片', () => exportPNG('copy'), { class:'fq-share-secondary' });
  const saveAll = btn('保存全部', () => exportPNG('all'), { class:'fq-share-secondary', hidden:'' });
  const saveTemplate = btn('存为模板', () => { activate('favorites'); templateName.focus(); }, { class:'fq-share-ghost' });
  const dialog = annotations.dialog = make('dialog', { id:'fq-share-dialog', tabindex:'-1', 'aria-label':'分享图编辑器' }, [
    make('header',{class:'fq-share-heading'},[
      make('strong',{text:'分享图'}),
      make('div',{class:'fq-share-source'},[source,chapter,dialogueSpan]),
      btn('×',()=>dialog.close(),{class:'fq-share-close','aria-label':'关闭分享编辑器'}),
    ]),
    make('div',{class:'fq-share-workspace'},[
      make('div',{class:'fq-share-settings'},[tabs,editor]),
      make('div',{class:'fq-share-stage'},[
        preview,
        make('div',{class:'fq-share-stage-bar'},[
          make('div',{class:'fq-share-pagination'},[previous,counter,next]),
          dims,
          zoom,
        ]),
        status,
      ]),
    ]),
    make('footer',{class:'fq-share-footer'},[
      make('div',{class:'fq-share-footer-left'},[saveTemplate,lastOutput]),
      make('div',{class:'fq-share-footer-right'},[copyPNG,saveAll,save]),
    ]),
  ]);
  function listen(node, type, fn) { node.addEventListener(type, fn, {signal}); }
  function field(parent, key, label, kind = 'text', choices, resetLayoutDefault = false) {
    let input;
    if(Array.isArray(choices))input=make('select',{},choices.map(([value,text])=>make('option',{value,text})));
    else input=make('input',{type:kind});
    if(choices && !Array.isArray(choices))for(const [attr,value] of Object.entries(choices))input.setAttribute(attr,value);
    input.dataset.shareSetting=key;input.setAttribute('aria-label',label);if(kind==='checkbox')input.setAttribute('role','switch');
    if(kind==='checkbox')input.checked=settings[key];else input.value=String(settings[key]);
    const output=kind==='range'?make('output',{text:String(settings[key])}):null;
    const row=make('label',{class:`fq-share-field${kind==='checkbox'?' fq-share-check':kind==='text'?' fq-share-stacked':''}`},[make('span',{text:label}),input,...(output?[output]:[])]);
    if (resetLayoutDefault) {
      const resetLabel = `恢复${label}的版式默认值`;
      const reset = btn('↺', () => {
        settings[key] = shareBackgroundDefaults(settings.layout)[key];
        backgroundPending = true;
        sync(); schedule();
      }, { class: 'fq-share-reset', title: resetLabel, 'aria-label': resetLabel });
      parent.append(make('div', { class: 'fq-share-reset-row' }, [row, reset]));
    } else parent.append(row);
    controls.set(key,input);if(kind==='range')input.style.setProperty('--fq-range-fill',`${(settings[key]-Number(input.min))/(Number(input.max)-Number(input.min))*100}%`);
    listen(input,kind==='range'||kind==='text'||kind==='color'?'input':'change',()=>{
      settings[key]=kind==='checkbox'?input.checked:kind==='range'||kind==='number'||key==='quality'?Number(input.value):input.value;
      if (resetLayoutDefault) backgroundPending = true;
      settings=normalizeShare(settings);if(output){output.value=String(settings[key]);input.style.setProperty('--fq-range-fill',`${(settings[key]-Number(input.min))/(Number(input.max)-Number(input.min))*100}%`);}
      if (key==='font' || key==='showCredit') sync();
      schedule(['range','text','color'].includes(kind) ? 120 : 0);
    });return input;
  }
  function advanced(parent, label) { const inner=make('div',{class:'fq-share-advanced-body'});parent.append(make('details',{class:'fq-share-disclosure'},[make('summary',{},[make('span',{text:label})]),inner]));return inner; }
  function group(parent,title,description=''){const node=make('div',{class:'fq-share-group'},[...(title?[make('h3',{text:title})]:[]),...(description?[note(description)]:[])]);parent.append(node);return node;}
  function segments(parent,key,label,choices,figures=false){const row=make('div',{class:'fq-share-segment-field'},[make('span',{text:label})]);const list=make('div',{class:`fq-share-segments${figures?' fq-share-ratios':''}`,role:'radiogroup','aria-label':label});for(const [value,text,ratio] of choices){const choice=btn('',()=>{settings[key]=typeof SHARE_DEFAULTS[key]==='number'?Number(value):value;sync();schedule();},{role:'radio','aria-checked':String(String(settings[key])===String(value)),'data-segment-key':key,'data-segment-value':String(value)});if(figures)choice.append(make('i',{style:`--fq-ratio:${ratio}`,'aria-hidden':'true'}));choice.append(make('span',{text}));list.append(choice);}row.append(list);parent.append(row);return row;}

  // 版式：分类筛选 + 模板缩略图网格 + 画幅与清晰度
  // 先出主预览。仅为可见及即将滚入的卡片排版，每帧启动一个，旧 WebView 分帧兜底。
  const thumbnails = new Set();
  let thumbnailFrame = 0;
  const thumbnailObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) thumbnails.add(target);
      else thumbnails.delete(target);
    }
    queueThumbnail();
  }, {root: editor, rootMargin: '120px 0px'}) : null;
  function queueThumbnail() {
    if (closed || thumbnailFrame || !thumbnails.size) return;
    thumbnailFrame = requestAnimationFrame(() => {
      thumbnailFrame = 0;
      const card = thumbnails.values().next().value;
      if (!card || closed) return;
      thumbnails.delete(card);
      thumbnailObserver?.unobserve(card);
      renderThumbnail(card).catch(() => {
        if (!closed) card.querySelector('.fq-share-thumb-wrap').textContent = '暂无预览';
      });
      queueThumbnail();
    });
  }
  async function layoutStickers(key) {
    const names = key === 'chiikawa' ? {top:'chiikawa-coffee',mid:'chiikawa-trio',bottom:'chiikawa-lying',cupid:'chiikawa-cupid'}
      : key === 'christmas' ? {hero:'christmas-chiikawa'} : null;
    if (!names) return null;
    return Object.fromEntries(await Promise.all(Object.entries(names).map(async ([slot, id]) =>
      [slot, await loadImage(`sticker:${id}`).catch(() => null)])));
  }
  async function renderThumbnail(card) {
    const key = card.dataset.shareLayoutCard;
    const [art, scene, stickers] = await Promise.all([
      loadImage(SHARE_ART_ASSETS[key]).catch(() => null),
      loadImage(SHARE_SCENE_ASSETS[key]).catch(() => null),
      layoutStickers(key),
    ]);
    if (closed) return;
    const thumb = card.querySelector('canvas');
    const style = normalizeShare({...SHARE_DEFAULTS,layout:key,ratio:'portrait',...SHARE_LAYOUT_PRESETS[key]});
    const sampleModel = prepareShare(thumb.getContext('2d'),style,sample,[],SHARE_FONTS.song);
    renderShareImage(thumb,sampleModel,0,{art,scene,stickers},.18);
  }
  let activeGroup='recent';
  const categoryBar=make('div',{class:'fq-share-layout-cats',role:'tablist','aria-label':'分享图版式分类'});
  const layoutGrid = make('div',{class:'fq-share-layout-grid'});
  function filterLayouts(groupId){
    activeGroup=groupId;
    const allowed=groupId==='recent'?recentLayouts:SHARE_LAYOUT_GROUPS.find(g=>g[0]===groupId)?.[2]||null;
    for(const pill of categoryBar.children)pill.setAttribute('aria-selected',String(pill.dataset.layoutGroup===groupId));
    for(const node of layoutGrid.children){
      const at=allowed?.indexOf(node.dataset.shareLayoutCard)??-1;
      node.hidden=Boolean(allowed&&at<0);
      node.style.order=groupId==='recent'&&at>=0?String(at):'';
    }
  }
  function noteRecentLayout(layout) {
    recentLayouts.splice(0, recentLayouts.length, layout, ...recentLayouts.filter(key => key !== layout));
    recentLayouts.length = Math.min(6, recentLayouts.length);
    filterLayouts(activeGroup);
  }
  for(const [groupId,groupLabel] of SHARE_LAYOUT_GROUPS){
    categoryBar.append(btn(groupLabel,()=>filterLayouts(groupId),{role:'tab','data-layout-group':groupId,'aria-selected':String(groupId===activeGroup)}));
  }
  panels.layout.append(categoryBar,layoutGrid);
  const sample = {text:'风从山谷来，穿过书页的留白。\n\n我们把平凡的一天写成故事，等岁月慢慢回信。',title:'山谷来信',chapter:'07',marks:[{start:0,end:7,style:'wavy'}],name:'',role:'char',time:''};
  for(const [key,label] of Object.entries(SHARE_LAYOUTS)) {
    const thumbnail=make('canvas',{'aria-hidden':'true',width:'1',height:'1'});
    const card=btn('',()=>chooseLayout(key),{'aria-label':label,'aria-pressed':String(settings.layout===key),'data-share-layout-card':key});
    card.append(make('span',{class:'fq-share-thumb-wrap'},[thumbnail]),make('span',{class:'fq-share-thumb-name',text:label}));
    layoutGrid.append(card);
    if (thumbnailObserver) thumbnailObserver.observe(card);
    else thumbnails.add(card);
  }
  filterLayouts(activeGroup);
  const formatGroup=group(panels.layout,'');
  formatGroup.classList.add('fq-share-format');
  // 宽屏放在预览下方；窄屏放到「版式」顶部，把高度留给预览。
  function placeFormat() {
    if(narrow.matches)panels.layout.prepend(formatGroup);
    else preview.after(formatGroup);
    setZoom(previewZoom);
  }
  placeFormat();
  listen(narrow,'change',placeFormat);
  segments(formatGroup,'ratio','画幅',[['landscape','横图 3:2','3 / 2'],['square','方图 1:1','1'],['portrait','书卡 3:4','3 / 4'],['poster','海报 9:16','9 / 16'],['pages','书页 5:8','5 / 8'],['tall','长签 1:2','1 / 2'],['long','长图','1 / 2.3'],['compact','多字长卷','1 / 2.6']],true);
  segments(formatGroup,'quality','清晰度',[[1,'标准 800px'],[2,'高清 1600px']]);

  // 外观：配色、背景、配图与装裱分别成组。
  const colorGroup=group(panels.appearance,'配色');
  const palettes=make('div',{class:'fq-share-palettes','aria-label':'配色'});colorGroup.append(palettes);
  for(const [key,[label,paper,ink,accent]] of Object.entries(SHARE_PALETTES))palettes.append(btn(label,()=>{Object.assign(settings,{palette:key,paper,ink,accent,lineColor:accent,overlay:paper});backgroundPending=true;sync();schedule();},{style:`--fq-share-swatch:${paper}`,'data-share-palette':key,'aria-pressed':String(settings.palette===key)}));
  const colorGrid=make('div',{class:'fq-share-color-grid'});colorGroup.append(colorGrid);
  for(const [key,label] of [['paper','底色'],['ink','文字'],['accent','强调'],['lineColor','划线']])field(colorGrid,key,label,'color');
  const bgGroup=group(panels.appearance,'背景');
  const bgOptions = [['none', '纯色背景'], ...BUILTIN_BACKGROUNDS];
  const background=field(bgGroup,'background','背景图','select',bgOptions);
  const upload=make('input',{type:'file',accept:'image/png,image/jpeg,image/webp',hidden:''});
  bgGroup.append(make('div',{class:'fq-share-actions'},[btn('上传背景',()=>upload.click()),btn('酒馆图库',loadNativeGallery),upload]));
  const nativeGallery=make('div',{class:'fq-share-native-gallery',hidden:''});bgGroup.append(nativeGallery);
  listen(upload,'change',async()=>{
    if(!upload.files?.[0])return;
    try {status.textContent='正在处理背景…';const file=upload.files[0],prepared=await prepareImage(file);if(closed)return;prepared.name=file.name;const id=await imageStore('put',prepared);if(closed)return;await loadLibraryImages();settings.background=id;sync();schedule();}catch(error){status.textContent=error.message;}finally{upload.value='';}
  });
  field(bgGroup,'fit','适配方式','select',[['cover','填充 · 保持比例'],['contain','适应 · 完整图片'],['tile','平铺纹理']]);
  const bgAdvanced=advanced(bgGroup,'背景位置与遮罩');
  const photoGroup = group(panels.appearance, '版式配图');
  const photoHint = note('');
  photoGroup.append(photoHint);
  const photo1Wrap = make('div', { class: 'fq-share-photo-slot' });
  const photo1Select = field(photo1Wrap, 'photo1', '主图 / 槽位 1', 'select', SHARE_BUILTIN_PHOTOS);
  const uploadPhoto1 = make('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: '' });
  photo1Wrap.append(make('div', { class: 'fq-share-actions' }, [btn('+ 上传主图', () => uploadPhoto1.click()), uploadPhoto1]));
  listen(uploadPhoto1, 'change', async () => {
    if (!uploadPhoto1.files?.[0]) return;
    try { status.textContent = '正在处理主图…'; const file = uploadPhoto1.files[0], prepared = await prepareImage(file); if (closed) return; prepared.name = file.name; const id = await imageStore('put', prepared); if (closed) return; await loadLibraryImages(); settings.photo1 = id; settings = normalizeShare(settings); sync(); schedule(); } catch (error) { status.textContent = error.message; } finally { uploadPhoto1.value = ''; }
  });
  field(photo1Wrap, 'photo1Filter', '主图色调', 'select', [['auto', '随版式默认'], ['original', '原图色彩'], ['bw', '黑白银盐'], ['warm', '暖阳胶片'], ['cool', '清冷蓝调']]);
  const photo2Wrap = make('div', { class: 'fq-share-photo-slot' });
  const photo2Select = field(photo2Wrap, 'photo2', '副图 / 槽位 2', 'select', SHARE_BUILTIN_PHOTOS);
  const uploadPhoto2 = make('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: '' });
  photo2Wrap.append(make('div', { class: 'fq-share-actions' }, [btn('+ 上传副图', () => uploadPhoto2.click()), uploadPhoto2]));
  listen(uploadPhoto2, 'change', async () => {
    if (!uploadPhoto2.files?.[0]) return;
    try { status.textContent = '正在处理副图…'; const file = uploadPhoto2.files[0], prepared = await prepareImage(file); if (closed) return; prepared.name = file.name; const id = await imageStore('put', prepared); if (closed) return; await loadLibraryImages(); settings.photo2 = id; settings = normalizeShare(settings); sync(); schedule(); } catch (error) { status.textContent = error.message; } finally { uploadPhoto2.value = ''; }
  });
  field(photo2Wrap, 'photo2Filter', '副图色调', 'select', [['auto', '随版式默认'], ['original', '原图色彩'], ['bw', '黑白银盐'], ['warm', '暖阳胶片'], ['cool', '清冷蓝调']]);
  photoGroup.append(photo1Wrap, photo2Wrap);
  const frameGroup=group(panels.appearance,'装裱与纸张');
  field(frameGroup, 'cardFrame', '装裱外框', 'select', [['none', '无外框'], ['mat', '画廊留白衬框'], ['doubleline', '复古双细线框'], ['shadow', '立体纸阶阴影']]);
  field(frameGroup, 'paperTexture', '纸张肌理', 'select', [['auto', '随版式默认'], ['cotton', '绵纸微粒'], ['linen', '十字亚麻纹'], ['grid', '手帐浅方格'], ['ruled', '信笺细横线'], ['vintage', '复古纸边晕']]);
  for(const [key,label,min,max,step] of [['posX','水平位置',0,100,1],['posY','垂直位置',0,100,1],['bgOpacity','背景透明度',0,1,.01],['fade','背景淡化',0,1,.01],['blur','背景模糊',0,20,1],['overlayOpacity','遮罩透明度',0,1,.01]])field(bgAdvanced,key,label,'range',{min,max,step},true);
  field(bgAdvanced,'overlay','遮罩颜色','color',undefined,true);

  // 排版：常用项在前，细节设置保持折叠。
  const typeGroup=group(panels.typography,'字体与段落');
  const font=field(typeGroup,'font','字体','select',[['song','宋体'],['hei','黑体'],['kai','楷体'],['system','系统字体'],['reading','跟随阅读字体'],['uploaded','自定义字体库']]);
  const fontSelect=field(typeGroup,'fontAsset','已保存字体','select',[]);
  for(const [key,label,min,max,step] of [['size','字号',18,44,1],['leading','行距',1.3,2.6,.05],['paragraph','段距',0,2,.05]])field(typeGroup,key,label,'range',{min,max,step});
  field(typeGroup,'lineStyle','划线','select',[['original','跟随原文'],['solid','直线'],['wavy','波浪线'],['highlight','荧光标记'],['none','不显示']]);
  const typeAdvanced=advanced(panels.typography,'字距、缩进与边距');
  for(const [key,label,min,max,step] of [['letter','字距',0,6,.25],['indent','首行缩进',0,2,1],['marginX','左右边距',36,140,2],['marginY','上下边距',24,110,2]])field(typeAdvanced,key,label,'range',{min,max,step});
  field(typeAdvanced,'align','对齐方式','select',[['left','左对齐'],['center','居中'],['justify','两端对齐']]);

  // 元素：分类装饰元素与自定义透明贴图
  const decorGroup = group(panels.elements, '装饰元素', '点选即可叠加；添加后可在预览图上直接拖动，多页共用相对位置。');
  const decorHost = make('div', { class: 'fq-share-decor-groups' });
  const getDecorSet = () => new Set(String(settings.decorations || '').split(',').map(v => v.trim()).filter(Boolean));
  const decorButtons = [];
  for (const [catName, items] of SHARE_DECORATION_GROUPS) {
    decorHost.append(make('h4', { class: 'fq-share-decor-cat', text: catName }));
    const grid = make('div', { class: 'fq-share-decor-grid', role: 'group', 'aria-label': catName });
    for (const [key, label, icon] of items) {
      const b = btn(`${icon} ${label}`, () => {
        const set = getDecorSet();
        if (set.has(key)) set.delete(key); else set.add(key);
        settings.decorations = [...set].join(',');
        b.setAttribute('aria-pressed', String(set.has(key)));
        syncCanvasGestures(set);
        schedule();
      }, { 'data-share-decor': key, 'aria-pressed': String(getDecorSet().has(key)) });
      grid.append(b);
      decorButtons.push(b);
    }
    decorHost.append(grid);
  }
  decorGroup.append(decorHost);
  field(decorGroup, 'decorOpacity', '元素浓度', 'range', { min: .15, max: 1, step: .05 });
  decorGroup.append(make('div', { class: 'fq-share-actions' }, [
    btn('重置位置', () => { settings.decorPositions = {}; settings = normalizeShare(settings); sync(); schedule(); }),
    btn('清空元素', () => { settings.decorations = ''; settings = normalizeShare(settings); sync(); schedule(); }),
  ]));

  const stickerGroup = group(panels.elements, '贴纸与透明贴图', '可选内置贴纸或上传透明底 PNG / WebP（最多叠放 4 张），添加后可在预览图上直接拖动摆放。');
  let activeSticker = 0;
  const stickerUpload = make('input', { type: 'file', accept: 'image/png,image/webp,image/jpeg', hidden: '' });
  const builtinOptGroup = make('optgroup', { label: '内置透明贴纸' }, SHARE_BUILTIN_STICKERS.map(([v, t]) => make('option', { value: v, text: t })));
  const stickerSelect = make('select', { 'aria-label': '选择贴纸或已上传贴图' }, [make('option', { value: '', text: '选择内置贴纸或图库…' }), builtinOptGroup]);
  const addStickerFromAsset = asset => {
    if (!asset || !/^(img-[\w-]+|custom|sticker:[\w-]+)$/.test(asset)) return;
    const layers = [...(settings.stickerLayers || [])];
    const preset = [
      { x: 84, y: 14, size: 22, rotate: -6 },
      { x: 18, y: 84, size: 20, rotate: 5 },
      { x: 82, y: 86, size: 18, rotate: 0 },
      { x: 50, y: 50, size: 26, rotate: 0 },
    ][layers.length] || { x: 82, y: 16, size: 20, rotate: 0 };
    const entry = { asset, ...preset, opacity: 1, layer: 'over', scope: 'all' };
    if (layers.length >= 4) {
      layers[Math.min(activeSticker, layers.length - 1)] = entry;
    } else {
      layers.push(entry);
      activeSticker = layers.length - 1;
    }
    settings = normalizeShare({ ...settings, stickerLayers: layers });
    sync(); schedule();
  };
  stickerGroup.append(
    make('div', { class: 'fq-share-actions' }, [btn('＋ 上传透明贴图', () => stickerUpload.click()), btn('加入画布', () => addStickerFromAsset(stickerSelect.value)), stickerUpload]),
    make('label', { class: 'fq-share-field' }, [make('span', { text: '已存图库' }), stickerSelect]),
  );
  listen(stickerUpload, 'change', async () => {
    const file = stickerUpload.files?.[0];
    if (!file) return;
    try {
      status.textContent = '正在处理透明贴图…';
      const prepared = await prepareImage(file);
      if (closed) return;
      prepared.name = file.name;
      const id = await imageStore('put', prepared);
      if (closed) return;
      await loadLibraryImages();
      stickerSelect.value = id;
      addStickerFromAsset(id);
    } catch (error) { status.textContent = error.message; }
    finally { stickerUpload.value = ''; }
  });
  const stickerBar = make('div', { class: 'fq-share-sticker-bar' });
  const stickerControls = make('div', { class: 'fq-share-sticker-controls', hidden: '' });
  const posGrid = make('div', { class: 'fq-share-pos-grid' });
  for (const [label, px, py] of [['左上', 16, 12], ['右上', 84, 12], ['居中', 50, 50], ['左下', 16, 86], ['右下', 84, 86], ['落款旁', 78, 91]]) {
    posGrid.append(btn(label, () => {
      const layer = settings.stickerLayers?.[activeSticker];
      if (!layer) return;
      layer.x = px; layer.y = py;
      settings = normalizeShare(settings);
      sync(); schedule();
    }));
  }
  const stickerFieldMap = new Map();
  const addStickerField = (prop, label, kind, cfg) => {
    const input = Array.isArray(cfg)
      ? make('select', {}, cfg.map(([v, t]) => make('option', { value: v, text: t })))
      : make('input', { type: kind, ...cfg });
    input.setAttribute('aria-label', label);
    const output = kind === 'range' ? make('output', { text: '0' }) : null;
    const row = make('label', { class: 'fq-share-field' }, [make('span', { text: label }), input, ...(output ? [output] : [])]);
    stickerControls.append(row);
    stickerFieldMap.set(prop, { input, output, kind });
    listen(input, kind === 'range' ? 'input' : 'change', () => {
      const target = settings.stickerLayers?.[activeSticker];
      if (!target) return;
      target[prop] = kind === 'range' ? Number(input.value) : input.value;
      settings = normalizeShare(settings);
      if (output) {
        const val = settings.stickerLayers[activeSticker]?.[prop] ?? target[prop];
        output.value = String(val);
        input.style.setProperty('--fq-range-fill', `${(Number(val) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%`);
      }
      updateStickerPreview();
      if (kind !== 'range' && stickerPreviewDirty) persist();
    });
    if (kind === 'range') listen(input, 'change', () => { if (stickerPreviewDirty) persist(); });
  };
  stickerControls.append(note('快捷摆放位置：'), posGrid);
  addStickerField('x', '水平位置', 'range', { min: 0, max: 100, step: 1 });
  addStickerField('y', '垂直位置', 'range', { min: 0, max: 100, step: 1 });
  addStickerField('size', '贴图大小', 'range', { min: 6, max: 80, step: 1 });
  addStickerField('rotate', '旋转角度', 'range', { min: -180, max: 180, step: 2 });
  addStickerField('opacity', '不透明度', 'range', { min: .05, max: 1, step: .05 });
  addStickerField('layer', '叠放层级', 'select', [['over', '盖在文字上方'], ['under', '衬在文字下方']]);
  addStickerField('scope', '多页显示', 'select', [['all', '每页显示'], ['first', '仅首页'], ['last', '仅末页']]);
  stickerGroup.append(stickerBar, stickerControls);

  // 内容：页上信息、落款与隐私
  const pageInfo=group(panels.content,'页上信息');
  field(pageInfo,'title','自定义标题','text',{maxlength:160,placeholder:'留空跟随当前故事'});
  field(pageInfo,'moodTag','心情 / 日期小签','text',{maxlength:60,placeholder:'可选，如：✦ 深夜拾光'});
  const moodPills = make('div', { class: 'fq-share-mood-pills', role: 'group', 'aria-label': '快速小签' });
  for (const [tagLabel, tagValue] of [['✦ 心动摘录', '✦ 心动摘录'], ['☾ 深夜共鸣', '☾ 深夜共鸣'], ['☕ 午后拾光', '☕ 午后拾光'], ['🎞 宿命感', '🎞 宿命感'], ['📅 今日日期', '__DATE__']]) {
    moodPills.append(btn(tagLabel, () => {
      const d = new Date();
      const val = tagValue === '__DATE__' ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}` : tagValue;
      settings.moodTag = settings.moodTag === val ? '' : val;
      settings = normalizeShare(settings); sync(); schedule();
    }));
  }
  pageInfo.append(moodPills);
  const displayGroup=group(panels.content,'显示项目');
  const visible=make('div',{class:'fq-share-visibility'});displayGroup.append(visible);
  for(const [key,label] of [['showTitle','标题'],['showChapter','章节号'],['showCharName','角色名'],['showUserName','我的名'],['showCharAvatar','角色头像'],['showUserAvatar','我的头像'],['showTime','时间'],['showPage','页码']])field(visible,key,label,'checkbox');
  const noteGroup = group(panels.content, '书摘批注与摘录微调');
  const commentInput = make('textarea', { class: 'fq-share-textarea', rows: '2', maxlength: '400', placeholder: '写下一句此刻的读后感、吐槽或书评…', 'aria-label': '书摘批注' });
  commentInput.value = settings.comment || '';
  listen(commentInput, 'input', () => { settings.comment = commentInput.value; settings = normalizeShare(settings); schedule(120); });
  const includeComments = field(noteGroup, 'includeParaComments', '附带当前章节段评（最多 3 条）', 'checkbox');
  noteGroup.append(note('开启后附带所选章节的热门段评，每条最多 80 字；粘贴摘录不附带聊天段评。评论会经过现有隐私处理，不保存到公共模板。'));
  noteGroup.append(make('label', { class: 'fq-share-field fq-share-stacked' }, [make('span', { text: '书摘批注 / 随感' }), commentInput]));
  let draftDirty = false, lastBaseText = '';
  const excerptBody = advanced(noteGroup, '微调本次摘录文字（不改动原章节）');
  const draftBody = make('textarea', { class: 'fq-share-textarea', rows: '4', maxlength: '8000', 'aria-label': '微调摘录文字' });
  const revealPaste = () => {
    const pasting = source.value === 'paste';
    draftBody.placeholder = pasting ? '用系统菜单拷贝选中的正文，再粘贴到这里。' : '将自动载入当前摘录原文，可直接增删或换行…';
    if (pasting) {
      activate('content');
      excerptBody.closest('details').open = true;
    }
  };
  listen(draftBody, 'input', () => { draftDirty = draftBody.value !== lastBaseText; schedule(120); });
  const resetDraft = btn('恢复原文', () => { draftDirty = false; draftBody.value = lastBaseText; schedule(); });
  excerptBody.append(draftBody, make('div', { class: 'fq-share-actions' }, [resetDraft]));
  const signatureGroup=group(panels.content,'落款');
  field(signatureGroup,'showCredit','显示署名','checkbox');
  field(signatureGroup,'signature','署名文字','text',{maxlength:160,placeholder:'留空使用默认署名'});
  const privacyGroup=group(panels.content,'姓名与隐私');
  field(privacyGroup,'bodyPrivacy','替换正文姓名','checkbox');
  const peopleArea=advanced(privacyGroup,'管理人物与称呼');
  const peopleCount=make('small',{class:'fq-share-count'});peopleArea.parentElement.querySelector('summary').append(peopleCount);
  peopleArea.append(make('div',{class:'fq-share-actions fq-share-person-actions'},[
    btn('全隐藏',()=>bulk('hidden')),btn('全匿名',()=>bulk('anonymous')),btn('复原',()=>bulk('original')),
    btn('＋ 添加',()=>{if(people.length>=100){status.textContent='最多登记 100 位人物。';return;}people.push(cleanPerson({id:`npc:${crypto.randomUUID()}`,original:'',role:'npc',mode:'anonymous'}));renderPeople();schedule();}),
  ]));
  const peopleList=make('div',{class:'fq-share-people'});peopleArea.append(peopleList);
  const remember=make('input',{type:'checkbox'});remember.checked=keepPeople;remember.disabled=!privateKey;
  peopleArea.append(make('label',{class:'fq-share-check fq-share-remember'},[make('span',{text:'记住本次聊天的人物设置'}),remember]));
  listen(remember,'change',()=>{keepPeople=remember.checked;try{if(!keepPeople)localStorage.removeItem(privateKey);else persistPeople();}catch{status.textContent='人物配置无法保存，请检查本地存储空间。';}});
  const mappingArea=advanced(peopleArea,'额外姓名映射');
  const rules=make('textarea',{'aria-label':'额外姓名替换规则',placeholder:'沈淮安 → 沈先生\n林清月 → 旅人',rows:3});
  mappingArea.append(note('每行一条「原称呼 → 化名」。'),rules,btn('添加映射',()=>{
    for(const row of rules.value.split('\n')){const [original,custom]=row.split(/→|->/).map(v=>v.trim());if(original&&custom&&people.length<100)people.push(cleanPerson({original,custom,role:'npc',mode:'custom'}));}
    rules.value='';renderPeople();schedule();
  }));
  const maskAdvanced=advanced(privacyGroup,'匿名遮挡样式');
  field(maskAdvanced,'maskStyle','遮挡样式','select',[['blur','高斯模糊块'],['theme','主题色条'],['ink','墨迹遮挡'],['solid','实心遮挡']]);
  field(maskAdvanced,'maskColorMode','遮挡配色','select',[['theme','跟随主题色'],['person','人物独立色'],['manual','手动指定']]);
  field(maskAdvanced,'maskColor','指定颜色','color');
  for(const [key,label,min,max,step] of [['maskRadius','圆角',0,20,1],['maskBlur','模糊度',0,14,1],['maskWidth','宽度（字）',2,7,.25]])field(maskAdvanced,key,label,'range',{min,max,step});

  // 模板：保存、应用与导入导出集中在一页。
  const templateGroup=group(panels.favorites,'我的模板','只保存样式与匿名策略，不保存姓名和聊天正文。');
  const templateName=make('input',{type:'text',maxlength:40,placeholder:'输入模板名称','aria-label':'模板名称'}), templateList=make('div',{class:'fq-share-template-list'});
  const importFile=make('input',{type:'file',accept:'application/json,.json',hidden:''});
  templateGroup.append(
    make('div',{class:'fq-share-actions fq-share-save-row'},[templateName,btn('保存样式',()=>{
      if(templates.length>=50){status.textContent='最多保存 50 个模板，请先删除不用的模板。';return;}
      templates.push({name:templateName.value.trim()||`我的模板 ${templates.length+1}`,settings:shareSnapshot(settings),policies:safeSharePolicies(people)});templateName.value='';persist();renderTemplates();status.textContent='已保存样式与策略（不含人物姓名与正文）。';
    })]),
    templateList,
    make('div',{class:'fq-share-actions fq-share-fav-tools'},[btn('导入',()=>importFile.click()),btn('导出全部',()=>downloadJSON()),btn('恢复默认',()=>{rememberLayoutBackground();settings=normalizeShare();noteRecentLayout(settings.layout);backgroundPending=true;sync();schedule();}),importFile]),
  );
  listen(importFile,'change',async()=>{
    try{const file=importFile.files?.[0];if(!file)return;if(file.size>512*1024)throw new Error('模板文件不能超过 512 KB。');
      const data=JSON.parse(await file.text());if(data?.format!=='selene-share-v2'||!Array.isArray(data.templates))throw new Error('不是支持的分享模板文件。');
      const incoming=data.templates.filter(t=>typeof t?.name==='string').slice(0,50-templates.length).map(t=>({name:t.name.slice(0,40),settings:shareSnapshot(t.settings),policies:safeSharePolicies(Array.isArray(t.policies)?t.policies:[])}));
      templates.push(...incoming);persist();renderTemplates();status.textContent=`已导入 ${incoming.length} 个模板。`;
    }catch(error){status.textContent=error.message;}finally{importFile.value='';}
  });
  function syncCanvasGestures(decorSet = new Set(String(settings.decorations || '').split(',').filter(Boolean))) {
    const hasDraggable = !viewing() && (settings.stickerLayers.length > 0 || decorSet.size > 0);
    canvas.style.cursor = draggingCanvasItem ? 'grabbing' : hasDraggable ? 'grab' : '';
    canvas.style.touchAction = hasDraggable ? 'pinch-zoom' : '';
  }
  function sync() {
    for(const [key,input] of controls){if(input.type==='checkbox')input.checked=settings[key];else input.value=String(settings[key]);const output=input.parentElement.querySelector('output');if(output){output.value=String(settings[key]);input.style.setProperty('--fq-range-fill',`${(settings[key]-Number(input.min))/(Number(input.max)-Number(input.min))*100}%`);}}
    for(const node of layoutGrid.children)node.setAttribute('aria-pressed',String(node.dataset.shareLayoutCard===settings.layout));
    for(const node of palettes.children)node.setAttribute('aria-pressed',String(node.dataset.sharePalette===settings.palette));
    const decorSet = getDecorSet();
    for(const node of decorButtons)node.setAttribute('aria-pressed',String(decorSet.has(node.dataset.shareDecor)));
    const isDual = SHARE_DUAL_PHOTO_LAYOUTS.includes(settings.layout);
    const isSingle = SHARE_SINGLE_PHOTO_LAYOUTS.includes(settings.layout);
    photo1Wrap.hidden = !(isDual || isSingle);
    photo2Wrap.hidden = !isDual;
    photoHint.textContent = isDual
      ? '当前版式支持两张独立配图，可分别选择或上传主图与副图。'
      : isSingle
        ? '当前版式含 1 处配图区域，可自由替换主图或调整色调。'
        : '当前版式为纯文字排版，可选择装裱外框与纸张肌理，或切换含配图版式。';
    if (commentInput.value !== (settings.comment || '')) commentInput.value = settings.comment || '';
    includeComments.disabled = source.value === 'paste';
    saveAll.hidden = !model || model.pages.length <= 1;
    const layers = settings.stickerLayers || [];
    if (activeSticker >= layers.length) activeSticker = Math.max(0, layers.length - 1);
    const barSignature = `${layers.length}:${activeSticker}`;
    if (stickerBarSignature !== barSignature) {
      stickerBarSignature = barSignature;
      stickerBar.replaceChildren(
      ...layers.map((item, idx) => btn(`贴图 ${idx + 1}`, () => { activeSticker = idx; sync(); }, { 'aria-pressed': String(idx === activeSticker) })),
      ...(layers.length ? [btn('移除当前', () => {
        const next = [...(settings.stickerLayers || [])]; next.splice(activeSticker, 1);
        activeSticker = Math.max(0, Math.min(activeSticker, next.length - 1));
        settings = normalizeShare({ ...settings, stickerLayers: next });
        sync(); schedule();
      }, { class: 'fq-share-delete' })] : [note('尚未添加透明贴图。')]),
    );
    }
    const activeLayer = layers[activeSticker];
    stickerControls.hidden = !activeLayer;
    if (activeLayer) {
      for (const [prop, { input, output, kind }] of stickerFieldMap) {
        input.value = String(activeLayer[prop]);
        if (kind === 'range' && output) {
          output.value = String(activeLayer[prop]);
          input.style.setProperty('--fq-range-fill', `${(Number(activeLayer[prop]) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%`);
        }
      }
    }
    syncCanvasGestures(decorSet);
    fontSelect.disabled=settings.font!=='uploaded';fontSelect.closest('label').hidden=settings.font!=='uploaded';
    controls.get('signature').closest('label').hidden=!settings.showCredit;
    for(const button of dialog.querySelectorAll('[data-segment-key]'))button.setAttribute('aria-checked',String(String(settings[button.dataset.segmentKey])===button.dataset.segmentValue));
    revealRatio();
  }
  function persistPeople(){if(keepPeople&&privateKey)localStorage.setItem(privateKey,JSON.stringify({people:people.map(cleanPerson),suppressed}));}
  function persist() {
    rememberLayoutBackground();
    try {
      localStorage.setItem(shareStorageKey, JSON.stringify({ last: shareSnapshot(settings), templates, backgroundByLayout, recentLayouts }));
      backgroundPending = false; stickerPreviewDirty = false;
      persistPeople();
    } catch {
      status.textContent = '本地存储已满，当前调整仍可导出，但未能记忆。';
    }
  }
  function bulk(mode){for(const p of people)p.mode=mode;renderPeople();schedule();}
  listen(peopleArea.parentElement, 'toggle', () => {
    if (peopleArea.parentElement.open && !peopleList.childElementCount) renderPeople();
  });
  function renderPeople(){
    peopleList.replaceChildren();peopleCount.textContent=String(people.length);
    if (!peopleArea.parentElement.open) return;
    people.forEach((p,index)=>{
      const identity=make('span',{class:'fq-share-person-name',text:p.original||'未命名人物'});
      const strategy=make('small',{class:'fq-share-person-strategy',text:({original:'原名',hidden:'隐藏',anonymous:'匿名',custom:'化名'})[p.mode]});
      const heading=make('summary',{},[make('span',{class:'fq-share-person-index',text:String((p.anonIndex??index)+1).padStart(2,'0')}),make('span',{class:'fq-share-person-identity'},[identity,make('small',{text:p.role==='user'?'我的身份':p.role==='char'?'角色':'剧情人物'})]),strategy]);
      const block=make('details',{class:'fq-share-person'},[heading]);
      const personField=(key,label,type='text',options)=>{
        const input=options?make('select',{},options.map(([value,text])=>make('option',{value,text}))):make('input',{type,maxlength:key==='aliases'?1500:100});input.value=p[key];input.setAttribute('aria-label',`${index+1} · ${label}`);
        block.append(make('label',{class:`fq-share-field${type==='text'?' fq-share-stacked':''}`},[make('span',{text:label}),input]));
        listen(input,options?'change':'input',()=>{p[key]=input.value;if(key==='original')identity.textContent=p.original||'未命名人物';if(key==='mode')strategy.textContent=({original:'原名',hidden:'隐藏',anonymous:'匿名',custom:'化名'})[p.mode];schedule(options ? 0 : 120);});
      };
      personField('original','原始姓名');personField('aliases','别名 / 称呼（逗号分隔）');
      personField('mode','姓名策略','select',[['original','原始姓名'],['hidden','隐藏头部姓名'],['anonymous','匿名遮挡'],['custom','自定义化名']]);
      personField('custom','自定义姓名');personField('hiddenWord','隐藏时正文替代词');personField('color','独立遮挡颜色','color');
      block.append(btn('移除此人物',()=>{suppressed.push(p.id);people.splice(index,1);renderPeople();schedule();},{class:'fq-share-delete'}));peopleList.append(block);
    });
  }
  function renderTemplates(){
    templateList.replaceChildren();
    templates.forEach((template,index)=>{
      const rename=make('input',{value:template.name,'aria-label':`模板 ${index+1} 名称`,maxlength:40});
      listen(rename,'change',()=>{template.name=rename.value.trim()||'未命名模板';persist();});
      templateList.append(make('div',{class:'fq-share-template'},[rename,make('div',{class:'fq-share-actions'},[
        btn('应用',()=>{rememberLayoutBackground();settings=normalizeShare(template.settings);noteRecentLayout(settings.layout);backgroundPending=true;for(const [i,p] of people.entries()){const policy=template.policies?.[i];if(policy&&policy.role===p.role){p.mode=policy.mode;p.color=policy.color;}}renderPeople();sync();schedule();}),
        btn('复制',()=>{if(templates.length>=50)return;templates.push({...structuredClone(template),name:`${template.name} 副本`.slice(0,40)});persist();renderTemplates();}),
        btn('导出',()=>downloadJSON([template])),btn('删除',()=>{templates.splice(index,1);persist();renderTemplates();}),
      ])]));
    });
    if(!templates.length)templateList.append(note('还没有保存模板。调整好后，在上方输入名称并保存。'));
  }
  function downloadJSON(items=templates){const safe=items.map(t=>({name:t.name,settings:shareSnapshot(t.settings),policies:safeSharePolicies(t.policies)}));downloadBlob(new Blob([JSON.stringify({format:'selene-share-v2',templates:safe},null,2)],{type:'application/json'}),'Selene-分享样式.json');}
  function downloadBlob(blob,filename){const url=URL.createObjectURL(blob);urls.add(url);const a=make('a',{href:url,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>{if(urls.delete(url))URL.revokeObjectURL(url);},30000);return url;}
  async function loadLibraryImages(){
    const entries=await imageStore('list');if(closed)return;
    const targets=[background,photo1Select,photo2Select,stickerSelect];
    for(const sel of targets){
      for(const option of [...sel.options])if(option.dataset.library)option.remove();
      for(const entry of entries)sel.append(make('option',{value:entry.id,text:entry.name,'data-library':''}));
    }
    background.value=settings.background;
    photo1Select.value=settings.photo1;
    photo2Select.value=settings.photo2;
  }
  async function loadNativeGallery(){
    nativeGallery.hidden=false;nativeGallery.textContent='正在读取酒馆图库…';
    try{
      const response=await fetch('/api/backgrounds/all',{method:'POST',headers:context.getRequestHeaders?.()??{'Content-Type':'application/json'},body:'{}',signal});if(!response.ok)throw new Error('酒馆图库读取失败。');
      const data=await response.json();if(closed)return;nativeGallery.replaceChildren();
      const entries=(Array.isArray(data)?data:data.images??[]).map(row=>{const name=typeof row==='string'?row:row.filename;return name?{name,url:`/backgrounds/${encodeURIComponent(name)}`,thumb:`/thumbnail?type=bg&file=${encodeURIComponent(name)}`}:null;}).filter(Boolean);
      for(const item of context.chatMetadata?.chat_backgrounds??[]){try{const u=new URL(item,location.origin);if(u.origin===location.origin)entries.push({name:'聊天背景',url:u.pathname+u.search,thumb:u.href});}catch{/* 无效旧记录 */}}
      let offset=0;const grid=make('div',{class:'fq-native-bg-grid'}),more=btn('再显示 24 张',append);nativeGallery.append(grid,more);
      function append(){for(const entry of entries.slice(offset,offset+24)){const button=btn('',()=>{const value=`native:${entry.url}`;if(![...background.options].some(o=>o.value===value))background.append(make('option',{value,text:entry.name}));settings.background=value;sync();schedule();nativeGallery.hidden=true;},{'aria-label':entry.name});button.append(make('img',{src:entry.thumb,alt:entry.name,loading:'lazy'}));grid.append(button);}offset+=24;more.hidden=offset>=entries.length;}
      append();if(!entries.length)nativeGallery.append(note('酒馆图库中暂无图片。'));
    }catch(error){if(!closed)nativeGallery.textContent=error.message;}
  }
  async function loadImage(key){
    if(!key||key==='none')return null;
    if(images.has(key))return images.get(key);
    const promise=(async()=>{
      let url,owned=false;
      if(key.startsWith('img-')||key==='custom'){const data=await imageStore('get',null,key);if(!data?.blob)throw new Error('背景引用在本设备不存在，请重新选择图库图片。');url=URL.createObjectURL(data.blob);urls.add(url);owned=true;}
      else if(key.startsWith('native:'))url=key.slice(7);else if(key.startsWith('avatar:'))url=key.slice(7);else if(key.startsWith('sticker:'))url=stickerURL(key.slice(8));else url=assetURL(key);
      const resolved=new URL(url,location.href);if(!owned&&resolved.origin!==location.origin)throw new Error('分享图片仅加载酒馆同源资源，请将背景上传至图库。');
      const image=new Image();image.decoding='async';
      try { await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('图片加载失败，请检查图库引用。'));image.src=url;});return image; }
      finally { if(owned){urls.delete(url);URL.revokeObjectURL(url);} }
    })();
    images.set(key,promise);try{const image=await promise;if(images.size>8){const oldest=images.keys().next().value;if(oldest!==key)images.delete(oldest);}return image;}catch(error){images.delete(key);throw error;}
  }
  async function familyFor(s,text){
    for(const [id,pending] of faces)if(s.font!=='uploaded'||id!==s.fontAsset){faces.delete(id);pending.then(resource=>resource.dispose()).catch(()=>{});}
    if(s.font==='reading')return getComputedStyle(reader.chat).getPropertyValue('--fq-reading-font').trim()||'serif';
    if(s.font!=='uploaded')return SHARE_FONTS[s.font]||SHARE_FONTS.song;
    if(!s.fontAsset)throw new Error('请先选择字体库中的字体，或在阅读设置中保存字体。');
    if(!faces.has(s.fontAsset)){
      const pending=(async()=>{
        const record=await fontStore('get',null,s.fontAsset);if(!record)throw new Error('字体引用在本设备不存在，请重新选择。');
        if(closed)throw new DOMException('分享已关闭','AbortError');
        return loadFontResource(record,signal);
      })();
      faces.set(s.fontAsset,pending);
      pending.then(resource=>{if(closed||faces.get(s.fontAsset)!==pending)resource.dispose();},()=>{if(faces.get(s.fontAsset)===pending)faces.delete(s.fontAsset);});
    }
    const resource=await faces.get(s.fontAsset);
    await document.fonts.load(`18px ${JSON.stringify(resource.family)}`,text);
    return JSON.stringify(resource.family);
  }
  function content(){
    if(excerpt){
      lastBaseText=source.value==='paste'?'':excerpt.text;
      if(!draftDirty&&document.activeElement!==draftBody&&draftBody.value!==lastBaseText)draftBody.value=lastBaseText;
      return {text:draftDirty?draftBody.value:lastBaseText,marks:[],paragraphComments:'',title:customTitles[excerpt.mesId]?.title||excerpt.name,chapter:String(excerpt.mesId),role:'char',name:excerpt.name,time:'',avatar:excerpt.avatar?`/thumbnail?type=avatar&file=${encodeURIComponent(excerpt.avatar)}`:''};
    }
    const message=messages.find(m=>m.getAttribute('mesid')===chapter.value)||messages.at(-1),root=message.querySelector('.mes_text'), role=message.getAttribute('is_user')==='true'?'user':'char';
    let baseText='';
    if(source.value==='paste') baseText='';
    else if(source.value==='selection'&&selected) baseText=selected.quote;
    else if(source.value==='dialogue'){
      const startIdx=Math.max(0,messages.indexOf(message));
      const count=Math.max(2,Math.min(6,Number(dialogueSpan.value)||4));
      const slice=messages.slice(startIdx,startIdx+count);
      baseText=slice.map(m=>{
        const sp=m.getAttribute('ch_name')||m.querySelector('.name_text')?.textContent?.trim()||(m.getAttribute('is_user')==='true'?'我':'角色');
        const body=(m.querySelector('.mes_text')?.innerText??'').trim();
        return `〔${sp}〕\n${body}`;
      }).filter(Boolean).join('\n\n');
    } else baseText=root?.innerText??'';
    lastBaseText=baseText;
    if(!draftDirty&&document.activeElement!==draftBody&&draftBody.value!==baseText)draftBody.value=baseText;
    const text=draftDirty?draftBody.value:baseText;
    const marks=[];
    const chapterMarks = draftDirty || source.value==='dialogue' || source.value==='paste'
      ? [] : annotations.marks().filter(m=>String(m.id)===chapter.value);
    if(chapterMarks.length){
      // 将 DOM textContent 的笔记坐标映射到 innerText 的段落换行，不使用 indexOf 匹配重复句。
      const raw=root?.textContent??'', positions=[];let cursor=0;
      for(let i=0;i<baseText.length;i++){const char=baseText[i];if(raw[cursor]===char){positions[cursor++]=i;}else if(!/\s/.test(char)){const at=raw.indexOf(char,cursor);if(at>=cursor){while(cursor<=at)positions[cursor++]=i;}}}
      for(const mark of chapterMarks){
        let start=mark.start,end=mark.end;
        if(source.value==='selection'&&selected){start=Math.max(0,start-selected.start);end=Math.min(baseText.length,end-selected.start);}
        else {if(raw.slice(start,end)!==mark.quote){start=raw.indexOf(mark.quote);end=start+mark.quote.length;}if(start<0)continue;const a=positions[start],b=positions[end-1];if(a===undefined||b===undefined)continue;start=a;end=b+1;}
        if(end>start)marks.push({start,end,style:mark.style||'solid'});
      }
    }
    const name=message.getAttribute('ch_name')||message.querySelector('.name_text')?.textContent?.trim()||context.chat?.[Number(chapter.value)]?.name||'';
    const customTitle=customTitles[chapter.value]?.title;
    const paragraphComments = settings.includeParaComments && source.value !== 'paste'
      ? getTopCommentsForShare(reader.chatKey, chapter.value, 3).map(comment => `[段评 · ${String(comment.author || '书友').slice(0, 20)}${comment.isUser ? '' : ' / AI'}] ${comment.text.slice(0, 80)}${comment.text.length > 80 ? '…' : ''}`).join('\n')
      : '';
    return {text,marks,paragraphComments,title:customTitle||annotations.story(),chapter:chapter.value,role,name,time:message.querySelector('.timestamp')?.textContent?.trim()||'',avatar:message.querySelector('.avatar img')?.getAttribute('src')||''};
  }
  let resources={};
  function setExportDisabled(disabled){save.disabled=copyPNG.disabled=saveAll.disabled=disabled;}
  async function prepare(){
    const token=++job;busy=true;setExportDisabled(true);status.textContent='正在排版…';
    try{
      chapter.hidden=chapter.disabled=source.value==='selection';if(chapter.disabled&&selected)chapter.value=String(selected.id);
      dialogueSpan.hidden=source.value!=='dialogue';
      dialogueSpan.parentElement.parentElement.toggleAttribute('data-dialogue',!dialogueSpan.hidden);
      const snapshot=normalizeShare(settings),data=content();
      if (source.value === 'paste' && !data.text.trim()) {
        model = null; canvas.width = canvas.height = 1; sync();
        status.textContent = '请粘贴摘录文字，再生成分享图。';
        return;
      }
      const family=await familyFor(snapshot,data.text);if(closed||token!==job)return;
      if (snapshot.font === 'reading') await document.fonts.ready;
      if(closed||token!==job)return;
      const result=prepareShare(canvas.getContext('2d'),snapshot,data,people,family);
      const sceneKey = SHARE_SCENE_ASSETS[snapshot.layout];
      const needsScene = ['landscape','polaroid','director','filmstrip','lookbook'].includes(snapshot.layout) || snapshot.background==='none';
      const [backgroundImage,photo1Img,photo2Img,avatar,scene,art,stickers]=await Promise.all([
        loadImage(snapshot.background),
        loadImage(snapshot.photo1==='auto'?null:snapshot.photo1),
        loadImage(snapshot.photo2==='auto'?null:snapshot.photo2),
        result.hasAvatar ? loadImage(`avatar:${data.avatar}`) : null,
        needsScene ? loadImage(sceneKey) : null,
        loadImage(SHARE_ART_ASSETS[snapshot.layout]),
        layoutStickers(snapshot.layout),
      ]);
      if(closed||token!==job)return;
      const decorationImages = new Map();
      const decorationKeys = snapshot.decorations.split(',').filter(key => Object.hasOwn(SHARE_IMAGE_DECORATIONS, key));
      await Promise.all(decorationKeys.map(async key => {
        decorationImages.set(key, await loadImage(`sticker:${key}`));
      }));
      const userStickers = new Map();
      if (snapshot.stickerLayers?.length) {
        const assetIds = [...new Set(snapshot.stickerLayers.map(item => item.asset))];
        await Promise.all(assetIds.map(async id => {
          const img = await loadImage(id).catch(() => null);
          if (img) userStickers.set(id, img);
        }));
      }
      if(closed||token!==job)return;
      resources={background:backgroundImage,avatar,scene,art,photo1:photo1Img,photo2:photo2Img,stickers,userStickers,decorationImages};model=result;page=Math.min(page,model.pages.length-1);draw();persist();
    }catch(error){if(!closed&&token===job){model=null;canvas.width=canvas.height=1;status.textContent=error.message;}}
    finally{if(!closed&&token===job){busy=false;setExportDisabled(!model);}}
  }
  function draw(syncControls = true){
    const exportScale=safeShareScale(model.height,model.s.quality);
    renderShareImage(canvas,model,page,resources,Math.min(1,Math.max(.5,preview.clientWidth*(window.devicePixelRatio||1)/800)));
    if (!syncControls) return;
    saveAll.hidden = model.pages.length <= 1;
    dialog.dataset.shareLayout=settings.ratio;
    counter.textContent=`${page+1} / ${model.pages.length}`;
    dims.textContent=`${Math.round(800*exportScale)} × ${Math.round(model.height*exportScale)}`;
    previous.disabled=page===0;next.disabled=page>=model.pages.length-1;
    status.textContent=model.overflow
      ? '内容超长，已自动转为分页导出。'
      : model.pages.length>1 ? `共 ${model.pages.length} 张，可翻页逐张保存。` : '';
  }
  function applyDragPoint() {
    if (!draggingCanvasItem || !pendingDragPoint || !model) return;
    const point = pendingDragPoint; pendingDragPoint = null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const coord = value => Math.round(Math.max(0, Math.min(100, value)) * 100) / 100;
    const x = coord((point.x - rect.left) / rect.width * 100 + draggingCanvasItem.offsetX);
    const y = coord((point.y - rect.top) / rect.height * 100 + draggingCanvasItem.offsetY);
    if (draggingCanvasItem.type === 'sticker') {
      const layer = settings.stickerLayers?.[draggingCanvasItem.idx];
      if (!layer) return;
      layer.x = x; layer.y = y;
      if (model.s.stickerLayers?.[draggingCanvasItem.idx]) Object.assign(model.s.stickerLayers[draggingCanvasItem.idx], { x, y });
    } else {
      const key = draggingCanvasItem.key;
      settings.decorPositions = { ...settings.decorPositions, [key]: { x, y } };
      model.s.decorPositions = { ...model.s.decorPositions, [key]: { x, y } };
    }
    stickerPreviewDirty = true;
  }
  function queueCanvasPreview() {
    if (canvasFrame || closed) return;
    canvasFrame = requestAnimationFrame(() => {
      canvasFrame = 0;
      if (closed || !model) return;
      applyDragPoint();
      draw(false);
    });
  }
  function updateStickerPreview() {
    if (!model || busy) { schedule(); return; }
    model.s.stickerLayers = settings.stickerLayers.map(layer => ({ ...layer }));
    stickerPreviewDirty = true; lastOutput.hidden = true;
    dialog.querySelector('.fq-share-privacy-review')?.remove();
    queueCanvasPreview();
  }
  function schedule(delay = 0) {
    if (draggingCanvasItem) stopDrag({pointerId: draggingCanvasItem.pointerId});
    cancelAnimationFrame(canvasFrame); canvasFrame = 0;
    clearTimeout(timer); job++; busy = true; setExportDisabled(true);
    dialog.querySelector('.fq-share-privacy-review')?.remove(); lastOutput.hidden = true;
    timer = setTimeout(prepare, delay);
  }
  function changePage(delta){if(!model||busy)return;page=Math.max(0,Math.min(model.pages.length-1,page+delta));draw();preview.scrollTop=0;}
  async function renderPageBlob(target, targetPage){
    const output=make('canvas');
    try{
      const exportScale=safeShareScale(target.height,target.s.quality);
      renderShareImage(output,target,targetPage,resources,exportScale);
      const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
      if(!blob)throw new Error('设备未能生成 PNG，请改用标准清晰度或分页图。');
      return blob;
    }finally{output.width=output.height=1;}
  }
  async function exportPNG(action='save'){
    if(busy||!model)return;
    const run = action==='copy' ? copyImagePNG : action==='all' ? saveAllPNG : writePNG;
    if(model.findings.length){
      const check=make('div',{class:'fq-share-privacy-review',role:'alert'},[make('strong',{text:'导出前姓名检查'}),note(`正文、标题或署名中仍包含：${model.findings.join('、')}。`),
        btn('返回内容设置',()=>{check.remove();activate('content');}),btn('确认继续',()=>{check.remove();run();},{class:'fq-share-primary'})]);
      dialog.querySelector('.fq-share-privacy-review')?.remove();dialog.querySelector('.fq-share-footer').before(check);return;
    }
    await run();
  }
  // TT 下载桥接直接读取 download。同一次批量导出共用随机码，不含人物或章节名。
  function pngPrefix() {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    return 'Selene-故事摘记-' + Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
  }
  async function writePNG(){
    if(busy||!model)return;const target=model,targetPage=page;setExportDisabled(true);
    try{
      const blob=await renderPageBlob(target,targetPage);if(closed)return;
      if(outputURL){urls.delete(outputURL);URL.revokeObjectURL(outputURL);}outputURL=URL.createObjectURL(blob);urls.add(outputURL);
      lastOutput.href=outputURL;lastOutput.hidden=false;
      const link=make('a',{href:outputURL,download:`${pngPrefix()}-${targetPage+1}.png`});document.body.append(link);link.click();link.remove();status.textContent='PNG 已生成，手机端可点「打开 PNG」长按保存。';
    }catch(error){if(!closed)status.textContent=error.message;}finally{if(!closed)setExportDisabled(busy||!model);}
  }
  async function copyImagePNG(){
    if(busy||!model)return;const target=model,targetPage=page;setExportDisabled(true);
    try{
      if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw new Error('当前浏览器不支持直接复制图片，请点击「保存图片」。');
      const blob=await renderPageBlob(target,targetPage);if(closed)return;
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
      if(!closed)status.textContent='已复制到剪贴板，可直接粘贴分享。';
    }catch(error){if(!closed)status.textContent=error?.name==='NotAllowedError'?'剪贴板权限受限，请点击「保存图片」后保存。':(error?.message||'复制失败，请点击「保存图片」。');}
    finally{if(!closed)setExportDisabled(busy||!model);}
  }
  async function saveAllPNG(){
    if(busy||!model||model.pages.length<=1)return;const target=model;setExportDisabled(true);
    try{
      const prefix=pngPrefix();
      for(let i=0;i<target.pages.length;i++){
        if(closed)return;
        status.textContent=`正在保存第 ${i+1} / ${target.pages.length} 张…`;
        const blob=await renderPageBlob(target,i);if(closed)return;
        downloadBlob(blob,`${prefix}-${i+1}of${target.pages.length}.png`);
        if(i+1<target.pages.length)await new Promise(resolve=>setTimeout(resolve,120));
      }
      if(!closed)status.textContent=`已完成全部 ${target.pages.length} 张 PNG 导出。`;
    }catch(error){if(!closed)status.textContent=error.message;}
    finally{if(!closed)setExportDisabled(busy||!model);}
  }
  const cleanup=()=>{
    if(closed)return;
    applyDragPoint();
    if (backgroundPending || stickerPreviewDirty) persist();
    cancelAnimationFrame(canvasFrame); canvasFrame = 0; pendingDragPoint = null; draggingCanvasItem = null;
    closed=true;restoreViewport();releaseModal();controller.abort();clearTimeout(timer);job++;dialog.remove();canvas.width=canvas.height=1;
    thumbnailObserver?.disconnect(); cancelAnimationFrame(thumbnailFrame); thumbnails.clear();
    for(const thumb of layoutGrid.querySelectorAll('canvas')) thumb.width=thumb.height=1;
    for(const url of urls)URL.revokeObjectURL(url);urls.clear();images.clear();for(const pending of faces.values())pending.then(resource=>resource.dispose()).catch(()=>{});faces.clear();
    reader.abort?.signal.removeEventListener('abort',cleanup);annotations.signal.removeEventListener('abort',cleanup);if(annotations.closeShare===cleanup)annotations.closeShare=null;annotations.dialog=null;
  };
  // 贴纸与装饰共用画布拖拽；装饰未移动过时继续使用原版式锚点。
  listen(canvas, 'pointerdown', event => {
    if (!model || busy || viewing() || draggingCanvasItem || event.button !== 0 || event.isPrimary === false) return;
    const layers = settings.stickerLayers || [];
    const decorations = String(model.s.decorations || '').split(',').filter(key => Object.hasOwn(SHARE_DECORATIONS, key));
    if (!layers.length && !decorations.length) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = ((event.clientX - rect.left) / rect.width) * 800;
    const py = ((event.clientY - rect.top) / rect.height) * model.height;
    let hit = null, bestDist = Infinity;
    for (const key of decorations) {
      const saved = settings.decorPositions?.[key];
      const anchor = saved ? { x: saved.x * 8, y: (saved.y / 100) * model.height } : shareDecorationAnchor(key, model);
      const distance = Math.hypot(anchor.x - px, anchor.y - py);
      if (distance < 64 && distance < bestDist) { bestDist = distance; hit = { type: 'decoration', key }; }
    }
    layers.forEach((layer, idx) => {
      const distance = Math.hypot(layer.x * 8 - px, (layer.y / 100) * model.height - py);
      const radius = Math.max(40, Math.min(110, layer.size * 4.8));
      if (distance < radius && distance < bestDist) { bestDist = distance; hit = { type: 'sticker', idx }; }
    });
    if (!hit) return;
    if (hit.type === 'sticker') activeSticker = hit.idx;
    const anchor = hit.type === 'sticker'
      ? { x: layers[hit.idx].x * 8, y: layers[hit.idx].y / 100 * model.height }
      : settings.decorPositions?.[hit.key]
        ? { x: settings.decorPositions[hit.key].x * 8, y: settings.decorPositions[hit.key].y / 100 * model.height }
        : shareDecorationAnchor(hit.key, model);
    draggingCanvasItem = { pointerId: event.pointerId, offsetX: (anchor.x - px) / 8, offsetY: (anchor.y - py) / model.height * 100, ...hit };
    lastOutput.hidden = true; dialog.querySelector('.fq-share-privacy-review')?.remove();
    canvas.setPointerCapture?.(event.pointerId);
    canvas.style.cursor = 'grabbing';
    event.preventDefault();
  });
  listen(canvas, 'pointermove', event => {
    if (!draggingCanvasItem || event.pointerId !== draggingCanvasItem.pointerId || !model) return;
    pendingDragPoint = { x: event.clientX, y: event.clientY };
    queueCanvasPreview();
  });
  const stopDrag = event => {
    if (!draggingCanvasItem || event.pointerId !== draggingCanvasItem.pointerId) return;
    if (event.type === 'pointerup') pendingDragPoint = { x: event.clientX, y: event.clientY };
    cancelAnimationFrame(canvasFrame); canvasFrame = 0;
    applyDragPoint();
    const pointerId = draggingCanvasItem.pointerId;
    draggingCanvasItem = null;
    if (canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId);
    settings = normalizeShare(settings);
    draw(false); persist(); sync();
  };
  listen(canvas, 'pointerup', stopDrag);
  listen(canvas, 'pointercancel', stopDrag);
  listen(canvas, 'lostpointercapture', stopDrag);
  annotations.closeShare=cleanup;annotations.signal.addEventListener('abort',cleanup,{once:true});listen(dialog,'close',cleanup);
  for(const node of [source,chapter,dialogueSpan])listen(node,'change',()=>{draftDirty=false;draftBody.value='';page=0;if(node===source){includeComments.disabled=source.value==='paste';revealPaste();if(source.value==='dialogue'&&settings.layout!=='dialogue')chooseLayout('dialogue');}schedule();});
  document.body.append(dialog);restoreViewport=fitReaderOverlay(dialog,signal);releaseModal=bindReaderModal(dialog,()=>dialog.close(),signal,{escape:false});dialog.showModal();dialog.focus({preventScroll:true});renderPeople();renderTemplates();sync();
  revealPaste();
  schedule();
  queueThumbnail();
  Promise.all([
    loadLibraryImages(),
    fontStore('list').then(rows=>{if(closed)return;for(const row of rows)fontSelect.append(make('option',{value:row.id,text:row.name}));fontSelect.value=settings.fontAsset;}),
  ]).catch(error=>{if(!closed)status.textContent=error.message;});
}
