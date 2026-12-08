/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 仅使用虚构文本；从发布文件加载实际代码，在测试模块内暴露内部函数。
window.__FQ_READER_TEST__=true;
const releaseURL=new URL('../index.js',import.meta.url).href;
const release=(await(await fetch(releaseURL)).text()).replaceAll('import.meta.url',JSON.stringify(releaseURL));
const entry=URL.createObjectURL(new Blob([release+'\nexport {Reader,prepareShare,renderShareImage,SHARE_FONTS,normalizeShare,privateTokens,shareSnapshot,sharePeople};'],{type:'text/javascript'}));
const api=await import(entry);URL.revokeObjectURL(entry);
const short='沈淮安推开窗，林清月正站在月台边。\n\n“淮安，风停了。”她说。\n\n沈总把未寄出的信收进书页。';
const long=Array.from({length:120},(_,i)=>`第${i+1}段。${short}`).join('\n\n');
const messages=[{name:'沈淮安',is_user:false,mes:short},{name:'林清月',is_user:true,mes:'“我们明天见。”'},{name:'沈淮安',is_user:false,mes:long}];
const native={blur_tint_color:'rgba(255, 192, 192, 0)'};
const events=new Map();const context={name1:'林清月',characterId:0,characters:[{name:'沈淮安',avatar:'fiction.png'}],chat:messages,chatId:'isolated-share-review',powerUserSettings:native,eventTypes:{},eventSource:{on:(key,fn)=>events.set(key,fn),removeListener:key=>events.delete(key)},saveSettingsDebounced:()=>{}};
for(const [id,m] of messages.entries()){
  const node=document.createElement('div');node.className='mes';node.setAttribute('mesid',id);node.setAttribute('is_user',m.is_user);node.setAttribute('ch_name',m.name);
  node.innerHTML='<div class="mesAvatarWrapper"><div class="avatar"></div></div><div class="mes_block"><div class="ch_name"><span class="name_text"></span><small class="timestamp">14:40</small><div class="mes_buttons"><button class="mes_edit mes_button">编辑</button></div></div><div class="mes_text"></div></div>';
  node.querySelector('.name_text').textContent=m.name;
  for(const paragraph of m.mes.split('\n\n')){const p=document.createElement('p');p.textContent=paragraph;node.querySelector('.mes_text').append(p);}document.querySelector('#chat').append(node);
}
let saved;const host={context:()=>context,load:()=>({theme:'apricot',mode:'standard'}),save:value=>{saved=structuredClone(value);},toggleDrawer:toggle=>toggle.parentElement.querySelector('.drawer-content')?.classList.toggle('openDrawer')};
const reader=new api.Reader(host);await reader.enable();
const results=[],exports=[];const check=(name,pass,data)=>{results.push({name,pass:Boolean(pass),data});if(!pass)throw new Error(name+': '+JSON.stringify(data));};
const people=[{id:'a',role:'char',original:'沈淮安',aliases:'淮安,沈总,小沈',mode:'anonymous',color:'#627b72'},{id:'b',role:'user',original:'林清月',aliases:'清月',mode:'custom',custom:'旅人',color:'#997e88'}];
const content={text:short,title:'沈淮安 · 山谷来信',chapter:'7',name:'沈淮安',role:'char',marks:[{start:0,end:18,style:'wavy'}],time:'14:40'};
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
const scene=new Image();scene.src=new URL('../assets/mountain.jpg',import.meta.url).href;await scene.decode();
try{
  for(const layout of ['paper','letter','journal','cinema','landscape','notebook']){
    const s=api.normalizeShare({layout,bodyPrivacy:true,ratio:'portrait',quality:2,...(layout==='cinema'?{palette:'night',paper:'#202928',ink:'#e5e2d5',accent:'#b8aa88',lineColor:'#b8aa88'}:{})});
    const model=api.prepareShare(ctx,s,content,people,api.SHARE_FONTS.song);const resources=['cinema','landscape'].includes(layout)?{scene}:{};api.renderShareImage(canvas,model,0,resources,2);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    check(`${layout} 实际 PNG、匿名姓名清除与化名`,png?.size>1000&&model.findings.length===0&&canvas.width===1600,{bytes:png?.size,pages:model.pages.length});
    exports.push({layout,url:canvas.toDataURL('image/png'),model,resources});
    const longModel=api.prepareShare(ctx,{...s,ratio:'long'}, {...content,text:long,marks:[]},[],api.SHARE_FONTS.song);
    const reproduced=longModel.pages.flat().flatMap(line=>line.tokens).map(t=>t.value).join('');
    api.renderShareImage(canvas,longModel,longModel.pages.length-1,resources,2);
    const longPNG=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    check(`${layout} 长章完整分页，未缩小字号`,longModel.pages.length>1&&longModel.overflow&&reproduced===long.replace(/\n/g,'')&&longPNG?.size>1000,{pages:longModel.pages.length,lastPNGBytes:longPNG?.size});
  }
  for(const maskStyle of ['blur','theme','ink','solid']){
    const m=api.prepareShare(ctx,api.normalizeShare({bodyPrivacy:true,maskStyle}),content,people,api.SHARE_FONTS.song);const drawn=[];
    const original=ctx.fillText;ctx.fillText=function(text,...args){drawn.push(text);return original.call(this,text,...args);};api.renderShareImage(canvas,m);ctx.fillText=original;
    check(`${maskStyle} 遮挡不绘制真实姓名`,!drawn.join('').includes('沈淮安')&&!drawn.join('').includes('淮安')&&m.pages.flat().flatMap(l=>l.tokens).filter(t=>t.mask).every(t=>t.width===30*3.5));
  }
  const noPrivacy=api.prepareShare(ctx,api.normalizeShare(),content,people,api.SHARE_FONTS.song);check('正文姓名替换默认关闭、导出检查提示遗漏',noPrivacy.findings.includes('沈淮安'));
  const hidden=api.prepareShare(ctx,api.normalizeShare({showCharName:false}),content,[{...people[0],mode:'original'}],api.SHARE_FONTS.song);check('关闭姓名时头部不占位、标题不会泄露姓名',hidden.name.length===0&&!hidden.titleLines.flatMap(l=>l.tokens).map(t=>t.value).join('').includes('沈淮安'));
  const swapped=api.privateTokens('沈淮安淮安林清月',[{...people[0],mode:'custom',custom:'林清月'},{...people[1],mode:'custom',custom:'沈淮安'}],true).map(t=>t.value).join('');
  check('长姓名优先、替换不会重复或循环',swapped==='林清月林清月沈淮安');
  const snapshot=api.shareSnapshot({...api.normalizeShare(),title:'沈淮安',signature:'林清月',text:short,people});check('公共模板白名单排除聊天与姓名',!JSON.stringify(snapshot).includes('沈淮安')&&!JSON.stringify(snapshot).includes('林清月')&&!('people' in snapshot)&&!('text' in snapshot));
  check('书籍外观临时联动颜色控件和手机顶部，不修改宿主主题',native.blur_tint_color==='rgba(255, 192, 192, 0)'&&document.querySelector('#blur-tint-color-picker').getAttribute('color')==='rgba(251, 247, 239, 1)'&&document.querySelector('meta[name=theme-color]').content==='#fbf7ef');
  document.querySelector('#blur-tint-color-picker').dispatchEvent(new CustomEvent('change',{detail:{rgba:'rgba(225, 235, 240, 0.8)'}}));
  check('原生颜色选择同步回面板',reader.state.colors.panel==='#e1ebf0'&&Math.abs(reader.state.panelOpacity-.8)<.01);
  reader.setting('theme','apricot');reader.state.customColors=false;reader.state.panelOpacity=1;reader.apply();
  const root=document.querySelector('.mes_text'),quote='推开窗';const start=root.textContent.indexOf(quote);reader.state.annotations[reader.chatKey]=[{id:0,start,end:start+quote.length,quote,style:'wavy'}];reader.annotations.render();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  check('兼容划线层存在、文字原样保留',!!root.querySelector('[data-fq-underline="wavy"]')&&root.textContent===short.replace(/\n/g,''));
  const picker=document.querySelector('#blur-tint-color-picker');reader.disable();
  check('停用恢复原生颜色与顶部',native.blur_tint_color==='rgba(255, 192, 192, 0)'&&document.querySelector('meta[name=theme-color]').content==='#ffc0c0'&&picker.getAttribute('color')==='rgba(225, 235, 240, 0.8)');
  await reader.enable();reader.annotations.openShare();
}catch(error){results.push({name:error.message,pass:false});}
window.review={api,reader,results,exports,short,long,people,content,native,context,getSaved:()=>saved};
document.querySelector('#results').textContent=results.map(r=>`${r.pass?'✓':'✗'} ${r.name}`).join('\n');document.querySelector('#results').style.whiteSpace='pre-wrap';
document.querySelector('#acceptance summary').textContent=`最小验收 · ${results.filter(r=>r.pass).length}/${results.length}`;
document.querySelector('#open-editor').onclick=()=>reader.annotations.openShare();
document.querySelector('#show-samples').onclick=()=>{reader.annotations.closeShare?.();const samples=document.querySelector('#samples');samples.style='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-content:start;padding:24px;background:#e9e3d7;position:fixed;inset:0;z-index:50;overflow:auto';samples.replaceChildren(...exports.map(item=>{const div=document.createElement('div'),img=new Image(),caption=document.createElement('p');img.src=item.url;img.style='width:100%;display:block';caption.textContent=({paper:'纸上故事',letter:'未寄出的信',journal:'文学期刊',cinema:'电影独白',landscape:'山水之间',notebook:'私藏手帐'})[item.layout];div.append(img,caption);return div;}));samples.onclick=()=>samples.style.display='none';};
