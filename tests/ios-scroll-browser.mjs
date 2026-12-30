/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve(fileURLToPath(new URL('..',import.meta.url))),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=http.createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(path!==root&&!path.startsWith(root+sep))throw 0;res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.statusCode=404;res.end('not found');}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/tests/ios-scroll-browser.html`;
const scenarios={
  'generation-follow-pause-resume':async page=>{
    await page.evaluate(()=>{window.r=createReader();r.bindScrollManagement(r.abort.signal);chat.scrollTop=bottom();r.generating(true);document.querySelector('.mes[mesid="2"] p').textContent+='，新增正文'.repeat(30);r.queueLayout();});
    await page.evaluate(()=>frames());
    if(!await page.evaluate(()=>Math.abs(chat.scrollTop-bottom())<2&&r.followGeneration))throw Error('未跟随底部');
    await page.evaluate(()=>{wheel(-120);chat.scrollTop=100;chat.dispatchEvent(new Event('scroll'));document.querySelector('.mes[mesid="2"] p').textContent+='，继续生成'.repeat(20);r.queueLayout();});
    await page.waitForTimeout(80);
    if(!await page.evaluate(()=>Math.abs(chat.scrollTop-100)<2&&!r.followGeneration))throw Error('用户滚动被覆盖');
    await page.evaluate(()=>{chat.scrollTop=bottom();chat.dispatchEvent(new Event('scroll'));});
    await page.waitForTimeout(230);
    if(!await page.evaluate(()=>r.followGeneration))throw Error('回到底部未恢复');
    await page.evaluate(()=>r.generating(false));await page.evaluate(()=>frames());
    if(!await page.evaluate(()=>!r.followGeneration&&Math.abs(chat.scrollTop-bottom())<2))throw Error('结束校准失败');
  },
  'stale-restore-generation-guard':async page=>{
    const result=await page.evaluate(async()=>{
      window.r=createReader();r.bindScrollManagement(r.abort.signal);r.state.remember=true;r.state.records[r.chatKey]={id:1,ratio:0};
      const token=r.scrollGeneration;r.restorePosition();wheel(-100);chat.scrollTop=100;chat.dispatchEvent(new Event('scroll'));
      const restored=r.restoreAnchor({id:1,ratio:0},token);await frames();return{restored,top:chat.scrollTop,generation:r.scrollGeneration};
    });
    if(result.restored||result.top!==100||result.generation<1)throw Error(JSON.stringify(result));
  },
  'selection-and-editing-pause-follow':async page=>{
    await page.evaluate(()=>{window.r=createReader();chat.scrollTop=bottom();r.generating(true);const range=document.createRange();range.selectNodeContents(document.querySelector('.mes[mesid="0"] p'));const selection=getSelection();selection.removeAllRanges();selection.addRange(range);window.oldBottom=bottom();document.querySelector('.mes[mesid="2"] p').textContent+='，新增'.repeat(40);r.queueLayout();});
    await page.evaluate(()=>frames());
    if(!await page.evaluate(()=>chat.scrollTop===oldBottom))throw Error('选区时发生跟随');
    await page.evaluate(()=>{getSelection().removeAllRanges();r.editingMessage=document.querySelector('.mes');r.queueGenerationFollow();});await page.evaluate(()=>frames());
    if(!await page.evaluate(()=>chat.scrollTop===oldBottom))throw Error('编辑时发生跟随');
    await page.evaluate(()=>{r.editingMessage=null;r.queueGenerationFollow();});await page.evaluate(()=>frames());
    if(!await page.evaluate(()=>Math.abs(chat.scrollTop-bottom())<2))throw Error('暂停后未恢复');
  },
  'scroll-owner-lifecycle':async page=>{
    const result=await page.evaluate(()=>{
      window.r=createReader();r.state.mode='native';r.syncScrollOwner();const native=document.body.dataset.fqScrollOwner||'';
      r.state.mode='immersive';r.syncScrollOwner();const owned=document.body.dataset.fqScrollOwner;
      r.state.appearancePolicy='library';r.syncScrollOwner();const library=document.body.dataset.fqScrollOwner||'';
      r.state.appearancePolicy='full';r.syncScrollOwner();r.capturePosition=()=>{};r.flush=()=>{};r.flushPendingChatData=()=>Promise.resolve();r.disable();const cleared=document.body.dataset.fqScrollOwner||'';return{native,owned,library,cleared};
    });
    if(result.native||result.owned!=='reader'||result.library||result.cleared)throw Error(JSON.stringify(result));
  },
  'keyboard-close-never-resets-window':async page=>{
    const result=await page.evaluate(async()=>{
      window.r=createReader();window.scrollCalls=0;const original=window.scrollTo;window.scrollTo=(...args)=>{scrollCalls++;return original.apply(window,args);};
      chat.scrollTop=100;document.querySelector('#send_textarea').focus();r.compose(false);await new Promise(resolve=>setTimeout(resolve,450));return{scrollCalls,top:chat.scrollTop};
    });
    if(result.scrollCalls||result.top!==100)throw Error(JSON.stringify(result));
  },
  'multiline-input-compact-and-capped':async page=>{
    await page.evaluate(()=>{window.r=createReader();const input=document.querySelector('#send_textarea');input.value='一行';input.dispatchEvent(new Event('input',{bubbles:true}));});await page.evaluate(()=>frames());
    const single=await page.locator('#send_textarea').evaluate(el=>({height:el.getBoundingClientRect().height,font:getComputedStyle(el).fontSize}));
    await page.evaluate(()=>{const input=document.querySelector('#send_textarea');input.value=Array(12).fill('多行正文').join('\n');input.dispatchEvent(new Event('input',{bubbles:true}));});await page.evaluate(()=>frames());
    const multi=await page.locator('#send_textarea').evaluate(el=>({height:el.getBoundingClientRect().height,overflow:getComputedStyle(el).overflowY}));
    await page.evaluate(()=>{const input=document.querySelector('#send_textarea');input.value=Array(80).fill('超长正文').join('\n');input.dispatchEvent(new Event('input',{bubbles:true}));});await page.evaluate(()=>frames());
    const capped=await page.locator('#send_textarea').evaluate(el=>({height:el.getBoundingClientRect().height,overflow:getComputedStyle(el).overflowY}));
    if(single.height<40||single.height>48||parseFloat(single.font)!==16||multi.height<=single.height||capped.height>141||capped.overflow!=='auto')throw Error(JSON.stringify({single,multi,capped}));
  },
  'viewport-keyboard-and-address-bar':async page=>{
    const result=await page.evaluate(async()=>{
      window.r=createReader();const listeners=new Map();window.fakeViewport={width:390,height:600,offsetTop:0,scale:1,addEventListener:(type,fn)=>listeners.set(type,fn)};
      Object.defineProperty(window,'visualViewport',{configurable:true,value:fakeViewport});window.scrollCalls=0;window.scrollTo=()=>scrollCalls++;
      document.body.dataset.fqComposing='';document.querySelector('#send_textarea').focus();r.bindViewport(document.querySelector('#send_textarea'),r.abort.signal);
      const keyboard=document.querySelector('#sheld').style.getPropertyValue('--fq-visible-height');
      delete document.body.dataset.fqComposing;document.querySelector('#send_textarea').blur();fakeViewport.height=844;listeners.get('resize')();await frames();
      const closed=document.querySelector('#sheld').style.getPropertyValue('--fq-visible-height'),calls=r.layoutCalls;
      fakeViewport.height=800;listeners.get('resize')();await frames();return{keyboard,closed,scrollCalls,stable:calls===r.layoutCalls,top:chat.scrollTop};
    });
    if(result.keyboard!=='600px'||result.closed||result.scrollCalls||!result.stable)throw Error(JSON.stringify(result));
  },
  'touch-click-vs-scroll-and-native-anchor':async page=>{
    const result=await page.evaluate(()=>{
      window.r=createReader();r.bindScrollManagement(r.abort.signal);touch('touchstart');touch('touchend');const clickGeneration=r.scrollGeneration;
      const move=touch('touchmove',20,80);touch('touchstart');touch('touchmove',20,40);
      return{clickGeneration,after:r.scrollGeneration,active:r.userScrollActive,allowed:!move.defaultPrevented,anchor:getComputedStyle(chat).overflowAnchor,scrolling:getComputedStyle(chat).webkitOverflowScrolling};
    });
    if(result.clickGeneration!==0||result.after!==1||!result.active||!result.allowed||result.anchor!=='auto')throw Error(JSON.stringify(result));
  },
  'reading-taps-and-scroll':async page=>{
    await page.evaluate(async()=>{
      const {installReadingInteractions}=await import('../src/interactions.js');
      const {resolveTapZone}=await import('../src/ergonomics.js');
      window.r=createReader();delete document.body.dataset.fqComposing;
      window.actions=[];
      r.pager.active=()=>r.state.method==='pages';
      r.pager.edge=event=>resolveTapZone(event.clientX,event.clientY,r.chat.getBoundingClientRect());
      r.openFloorMenu=message=>actions.push('menu:'+message.getAttribute('mesid'));
      r.showReaderTools=open=>{actions.push(open?'settings':'close');r.readingSheet.hidden=!open;};
      r.compose=()=>{};
      installReadingInteractions(r,r.abort.signal);
      r.chat.addEventListener('scroll',r.onReadingScroll,{signal:r.abort.signal});
    });
    const text=page.locator('.mes[mesid="0"] p');
    const expect=async expected=>{
      await page.waitForTimeout(360);
      const actions=await page.evaluate(()=>window.actions.splice(0));
      if(actions.join()!==expected)throw Error(JSON.stringify({expected,actions}));
    };
    await page.evaluate(()=>{r.chat.scrollTop=8;return frames();});
    await text.tap();await expect('menu:0');
    await page.evaluate(()=>{r.state.method='pages';});
    await text.click();await expect('menu:0');
    await text.tap();await text.tap();await expect('settings');
    await text.tap();await text.tap();await expect('close');
    await text.dblclick();await expect('settings');
    await page.evaluate(()=>{r.readingSheet.hidden=true;});
    await text.tap();await page.evaluate(()=>{r.chat.scrollTop+=12;});await expect('');
  },
  'message-edit-finish-respects-user-scroll':async page=>{
    const result=await page.evaluate(async()=>{
      const {installReadingInteractions}=await import('../src/interactions.js');window.r=createReader();delete document.body.dataset.fqComposing;r.bindScrollManagement(r.abort.signal);installReadingInteractions(r,r.abort.signal);
      const message=document.querySelector('.mes[mesid="0"]'),button=message.querySelector('.mes_edit');chat.scrollTop=100;button.click();
      const editor=document.createElement('textarea');editor.className='edit_textarea';message.querySelector('.mes_block').append(editor);await frames();editor.remove();await new Promise(resolve=>setTimeout(resolve,60));const normal=chat.scrollTop;
      button.click();const second=document.createElement('textarea');second.className='edit_textarea';message.querySelector('.mes_block').append(second);await frames();wheel(-100);chat.scrollTop=180;chat.dispatchEvent(new Event('scroll'));second.remove();await new Promise(resolve=>setTimeout(resolve,60));return{normal,after:chat.scrollTop};
    });
    if(Math.abs(result.normal-100)>2||result.after!==180)throw Error(JSON.stringify(result));
  },
  'swipe-restore-and-stale-guard':async page=>{
    const result=await page.evaluate(async()=>{
      window.r=createReader();r.bindScrollManagement(r.abort.signal);const message=document.querySelector('.mes[mesid="0"]'),button=document.createElement('button');button.className='swipe_right';message.querySelector('.ch_name').append(button);
      chat.scrollTop=100;r.captureSwipeRestore(button);message.querySelector('p').textContent+='，Swipe 新正文'.repeat(20);r.restoreSwipeAfterNative(0);await frames();const normal=chat.scrollTop;
      r.captureSwipeRestore(button);wheel(-100);chat.scrollTop=180;chat.dispatchEvent(new Event('scroll'));r.restoreSwipeAfterNative(0);await frames();return{normal,after:chat.scrollTop};
    });
    if(Math.abs(result.normal-100)>2||result.after!==180)throw Error(JSON.stringify(result));
  },
  'history-load-stale-jump-cancelled':async page=>{
    const result=await page.evaluate(async()=>{
      window.r=createReader();r.bindScrollManagement(r.abort.signal);const messages=[...document.querySelectorAll('#chat > .mes')];messages.forEach((node,index)=>node.setAttribute('mesid',String(index+10)));
      r.host.context=()=>({chat:Array(13).fill({})});r.host.loadMore=()=>new Promise(resolve=>{window.finishHistory=()=>{const node=document.createElement('div');node.className='mes';node.setAttribute('mesid','5');node.innerHTML='<div class="mes_block"><div class="mes_text"><p>历史章节</p></div></div>';document.querySelector('#chat').prepend(node);resolve();};});
      const pending=r.jump(5);wheel(-100);chat.scrollTop=100;chat.dispatchEvent(new Event('scroll'));finishHistory();await pending;return{top:chat.scrollTop,loaded:!!document.querySelector('.mes[mesid="5"]')};
    });
    if(!result.loaded||result.top!==100)throw Error(JSON.stringify(result));
  },
  'pager-compensation-generation-guard':async page=>{
    const result=await page.evaluate(async()=>{
      const {ViewportPager}=await import('../src/pager.js');let token=0;const chat=document.querySelector('#chat');chat.scrollTop=100;
      const pager=new ViewportPager(chat,()=>({mode:'immersive',method:'pages'}),()=>{},new AbortController().signal,undefined,null,{token:()=>token,canRestore:value=>value===token});
      pager.metrics();const before=chat.scrollTop;document.querySelector('.mes[mesid="0"]').style.paddingTop='100px';token++;pager.dirty=true;pager.metrics();const after=chat.scrollTop;pager.destroy();return{before,after};
    });
    if(result.before!==result.after)throw Error(JSON.stringify(result));
  },
};
const names=process.argv.slice(2),browserNames=names.length?names:['chromium','webkit'],results=[];
try{for(const name of browserNames){const type=name==='chromium'?chromium:name==='webkit'?webkit:null;if(!type)throw Error(name);const browser=await type.launch({headless:true,...(name==='chromium'?{channel:'chrome'}:{})});try{for(const[scenario,run]of Object.entries(scenarios)){const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',error=>console.error(`PAGEERROR ${name} ${scenario}: ${error.message}`));try{await page.goto(url);await run(page);results.push({browser:name,scenario,pass:true});console.log(`PASS ${name} ${scenario}`);}catch(error){results.push({browser:name,scenario,pass:false,error:error.message});console.error(`FAIL ${name} ${scenario}: ${error.message.split('\n')[0]}`);}finally{await context.close();}}}finally{await browser.close();}}}finally{await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify(results,null,2));if(results.some(result=>!result.pass))process.exitCode=1;
