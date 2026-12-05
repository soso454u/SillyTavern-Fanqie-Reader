/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 原生 UI 背景同时控制 theme-color。联动只接管这一项，不改其他主题设置。
let parseCtx;
export class NativeUIColorBridge {
  constructor(reader, signal) {
    this.reader=reader;this.signal=signal;this.original=undefined;this.applied=undefined;this.updating=false;
    this.picker=document.getElementById('blur-tint-color-picker');
    this.picker?.addEventListener('change', event=>{
      const value=event.detail?.rgba;
      if(this.updating||signal.aborted||!reader.state.nativeUI||typeof value!=='string')return;
      const color=this.parse(value);if(!color||color.hex===this.lastHex&&Math.abs(color.alpha-this.lastAlpha)<.005)return;
      const current=reader.panel.fqResolvedColors;
      // 从当前解析色复制，避免开启自定义时其它纸色突然回到默认。
      for(const key of Object.keys(reader.state.colors))if(current[key])reader.state.colors[key]=current[key];
      Object.assign(reader.state,{customColors:true,unified:false,surfaces:'manual',panelOpacity:color.alpha});
      reader.state.colors.panel=color.hex;reader.apply('nativeUI');reader.persist();
    },{signal});
    signal.addEventListener('abort',()=>this.restore(),{once:true});
  }
  parse(value){
    if(!CSS.supports('color',value))return null;
    if(!parseCtx){const canvas=document.createElement('canvas');canvas.width=canvas.height=1;parseCtx=canvas.getContext('2d',{willReadFrequently:true});}
    parseCtx.clearRect(0,0,1,1);parseCtx.fillStyle=value;parseCtx.fillRect(0,0,1,1);const c=parseCtx.getImageData(0,0,1,1).data;
    return {hex:'#'+[...c.slice(0,3)].map(n=>n.toString(16).padStart(2,'0')).join(''),alpha:c[3]/255};
  }
  sync(colors){
    if(!this.reader.state.nativeUI){this.restore();return;}
    const reader=this.reader, native=reader.host.context().powerUserSettings;
    if(this.original===undefined)this.original={settings:native,value:native?.blur_tint_color,picker:this.picker?.getAttribute('color')??null,meta:[...document.querySelectorAll('meta[name="theme-color"]')].map(node=>[node,node.getAttribute('content')])};
    const hex=colors.panel, channels=hex.match(/[\da-f]{2}/gi).map(n=>parseInt(n,16));
    const value=`rgba(${channels.join(', ')}, ${reader.state.panelOpacity})`;
    this.lastHex=hex;this.lastAlpha=reader.state.panelOpacity;this.applied=value;
    this.updating=true;
    try{
      if(native)native.blur_tint_color=value;
      if(this.picker&&this.picker.getAttribute('color')!==value)this.picker.setAttribute('color',value);
      reader.style(document.documentElement,'--SmartThemeBlurTintColor',value);
      let metas=[...document.querySelectorAll('meta[name="theme-color"]')];
      if(!metas.length){this.ownMeta=document.createElement('meta');this.ownMeta.name='theme-color';document.head.append(this.ownMeta);metas=[this.ownMeta];}
      // 浏览器主题色始终不透明，沉浸时与纸页一致。
      const themeColor=reader.state.mode==='immersive'&&reader.state.background!=='native'?colors.immersivePaper:hex;
      for(const meta of metas)reader.attribute(meta,'content',themeColor);
      this.appliedMeta=themeColor;
    }finally{this.updating=false;}
  }
  restore(){
    if(!this.original)return;this.updating=true;
    try{
      const {settings,value,picker,meta}=this.original;
      let changed=false;
      if(settings&&settings.blur_tint_color===this.applied){settings.blur_tint_color=value;changed=value!==this.applied;}
      if(this.picker?.getAttribute('color')===this.applied){if(picker===null)this.picker.removeAttribute('color');else this.picker.setAttribute('color',picker);}
      for(const [node,content] of meta)if(node.getAttribute('content')===this.appliedMeta){if(content===null)node.removeAttribute('content');else node.setAttribute('content',content);}
      if(document.documentElement.style.getPropertyValue('--SmartThemeBlurTintColor')===this.applied)document.documentElement.style.removeProperty('--SmartThemeBlurTintColor');
      this.ownMeta?.remove();this.ownMeta=null;this.original=undefined;
      if(changed)this.reader.host.context().saveSettingsDebounced?.();
    }finally{this.updating=false;}
  }
}
