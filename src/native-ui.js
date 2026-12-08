/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 只在书籍外观内临时联动原生颜色控件和手机 theme-color，不写入原生主题配置。
let parseCtx;
export class NativeUIColorBridge {
  constructor(reader, signal) {
    this.reader=reader;this.signal=signal;this.original=undefined;this.applied=undefined;this.updating=false;
    this.picker=document.getElementById('blur-tint-color-picker');
    this.picker?.addEventListener('change', event=>{
      const value=event.detail?.rgba;
      if(this.updating||signal.aborted||!reader.state.nativeUI||reader.state.mode==='native'||reader.state.appearancePolicy!=='full'||typeof value!=='string')return;
      const color=this.parse(value);if(!color||color.hex===this.lastHex&&Math.abs(color.alpha-this.lastAlpha)<.005)return;
      if(this.original)this.original.picker=value;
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
    if(!this.reader.state.nativeUI||this.reader.state.mode==='native'||this.reader.state.appearancePolicy!=='full'){this.restore();return;}
    const reader=this.reader;
    if(this.original===undefined)this.original={picker:this.picker?.getAttribute('color')??null,meta:[...document.querySelectorAll('meta[name="theme-color"]')].map(node=>[node,node.getAttribute('content')])};
    const hex=colors.panel, channels=hex.match(/[\da-f]{2}/gi).map(n=>parseInt(n,16));
    const value=`rgba(${channels.join(', ')}, ${reader.state.panelOpacity})`;
    this.lastHex=hex;this.lastAlpha=reader.state.panelOpacity;this.applied=value;
    this.updating=true;
    try{
      if(this.picker&&this.picker.getAttribute('color')!==value)this.picker.setAttribute('color',value);
      let metas=[...document.querySelectorAll('meta[name="theme-color"]')];
      if(!metas.length){this.ownMeta=document.createElement('meta');this.ownMeta.name='theme-color';document.head.append(this.ownMeta);metas=[this.ownMeta];}
      // 浏览器主题色始终不透明，沉浸时与纸页一致。
      const themeColor=reader.state.mode==='immersive'&&reader.state.background!=='native'?colors.immersivePaper:hex;
      for(const meta of metas) {
        if(!this.original.meta.some(([node])=>node===meta)&&meta!==this.ownMeta)this.original.meta.push([meta,meta.getAttribute('content')]);
        if(meta.getAttribute('content')!==themeColor)meta.setAttribute('content',themeColor);
      }
      this.appliedMeta=themeColor;
    }finally{this.updating=false;}
  }
  restore(){
    if(!this.original)return;this.updating=true;
    try{
      const {picker,meta}=this.original;
      if(this.picker?.getAttribute('color')===this.applied){if(picker===null)this.picker.removeAttribute('color');else this.picker.setAttribute('color',picker);}
      for(const [node,content] of meta)if(node.getAttribute('content')===this.appliedMeta){if(content===null)node.removeAttribute('content');else node.setAttribute('content',content);}
      this.ownMeta?.remove();this.ownMeta=null;this.original=undefined;
    }finally{this.updating=false;}
  }
}

// ST 的自定义主题 CSS 由 #custom-style 挂载。只暂停 CSSOM，不修改主题内容或宿主设置。
export class NativeThemeIsolation {
  constructor(signal) {
    this.active = false;
    this.observer = new MutationObserver(() => this.refresh());
    signal.addEventListener('abort', () => this.sync(false), { once: true });
  }
  sync(active) {
    if (!active) {
      this.active = false;
      this.observer.disconnect();
      this.restore();
      this.node = null;
      return;
    }
    if (!this.active) {
      this.active = true;
      this.observer.observe(document.head, { childList: true });
    }
    this.refresh();
  }
  restore() {
    if (this.sheet) this.sheet.disabled = this.wasDisabled;
    this.sheet = null;
  }
  refresh() {
    if (!this.active) return;
    const node = document.querySelector('style#custom-style');
    if (node !== this.node) {
      this.observer.disconnect();
      this.observer.observe(document.head, { childList: true });
      if (node) this.observer.observe(node, { childList: true, characterData: true, subtree: true });
      this.node = node;
    }
    // 应用另一主题时 CSSStyleSheet 可能被重建。
    const sheet = node?.sheet ?? null;
    if (sheet !== this.sheet) {
      this.restore();
      if (sheet) { this.sheet = sheet; this.wasDisabled = sheet.disabled; }
    }
    if (this.sheet && !this.sheet.disabled) this.sheet.disabled = true;
  }
}
