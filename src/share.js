/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { readable, contrast } from './config.js';
import { SHARE_LAYOUTS } from './share-settings.js';
import { privateTokens, privateHeader, privacyFindings } from './share-privacy.js';

export const SHARE_FONTS = { song: '"Noto Serif CJK SC", "Songti SC", SimSun, serif', hei: '"Heiti SC", "Microsoft YaHei", sans-serif', kai: '"Kaiti SC", KaiTi, STKaiti, serif', system: 'system-ui, sans-serif' };
export const SHARE_STYLES = SHARE_LAYOUTS;
const closingPunctuation = /^[，。！？；：、）》」』】…,.!?;:%]/;
const openingPunctuation = /^[（《「『【(]$/;
const shareWidth = 800;
const shareCinemaColor = s => contrast(s.ink, '#ffffff') >= 4.5 ? s.ink : '#182220';
const hexRgb = hex => {
  const n = parseInt(String(hex || '#000000').slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixHex = (a, b, t) => {
  const [ar, ag, ab] = hexRgb(a), [br, bg, bb] = hexRgb(b);
  const c = (u, v) => Math.round(u + (v - u) * t).toString(16).padStart(2, '0');
  return `#${c(ar, br)}${c(ag, bg)}${c(ab, bb)}`;
};
const isDarkSurface = hex => contrast(hex, '#ffffff') >= 4.5;
const nocturneColors = s => isDarkSurface(s.paper)
  ? { paper: s.paper, ink: readable(s.ink, s.paper), accent: s.accent }
  : { paper: '#15181e', ink: '#e8e2d5', accent: '#c9ae7e' };
const chapterInOrnament = layout => ['journal', 'folio', 'broadsheet', 'gallery', 'letterpress', 'songscroll'].includes(layout);

export function shareGeometry(s) {
  const x = s.marginX, width = shareWidth - x * 2;
  const variants = {
    paper: { x, width, titleX: 400, titleWidth: width, titleY: s.marginY + 40, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 54, footer: 80 },
    letter: { x: x + 34, width: width - 104, titleX: x + 34, titleWidth: width - 104, titleY: s.marginY + 45, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 66, footer: 110 },
    journal: { x: x + 140, width: width - 140, titleX: x + 140, titleWidth: width - 140, titleY: s.marginY + 39, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 70, footer: 84 },
    cinema: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 118, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.system, gap: 66, footer: 88 },
    landscape: { x: x + 24, width: width - 48, titleX: x + 24, titleWidth: width - 48, titleY: s.marginY + 44, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 60, footer: 102 },
    notebook: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 36, titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 50, footer: 90 },
    folio: { x: x + 26, width: width - 52, titleX: 400, titleWidth: width - 72, titleY: s.marginY + 62, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 62, footer: 96 },
    broadsheet: { x: x + 28, width: width - 36, titleX: x, titleWidth: width, titleY: s.marginY + 48, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 56, footer: 86 },
    gallery: { x: x + 150, width: width - 150, titleX: x + 150, titleWidth: width - 150, titleY: s.marginY + 34, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 54, footer: 82 },
    nocturne: { x: x + 24, width: width - 48, titleX: 400, titleWidth: width - 64, titleY: s.marginY + 84, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 68, footer: 92 },
    letterpress: { x: x + 42, width: width - 84, titleX: x + 56, titleWidth: width - 160, titleY: s.marginY + 56, titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 56, footer: 108 },
    songscroll: { x: x + 28, width: width - 56, titleX: x + 28, titleWidth: width - 124, titleY: s.marginY + 54, titleSize: 35, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 62, footer: 96 },
  };
  return variants[s.layout];
}
export function wrapShareTokens(ctx, tokens, width, s, family, size = s.size, indent = s.indent) {
  ctx.font = `${size}px ${family}`;
  const lines = []; let row = [], used = indent * size, first = true;
  const widthOf = token => token.mask ? size * s.maskWidth : Math.max(0, ctx.measureText(token.value).width + s.letter);
  const flush = (paragraph = false) => {
    lines.push({ tokens: row, width: used, indent: first ? indent * size : 0, paragraph, advance: size * s.leading + (paragraph ? size * s.paragraph : 0) });
    row = []; used = 0; first = false;
  };
  for (const token of tokens) {
    if (token.value === '\r') continue;
    if (token.value === '\n') {
      if(row.length || !lines.length) flush(true);
      else if(lines.at(-1).paragraph) lines.at(-1).advance += size*s.paragraph*.15;
      first = true; used = indent * size; continue;
    }
    const item = { ...token, width: widthOf(token) };
    if (row.length && used + item.width > width && !closingPunctuation.test(token.value)) {
      let carry;
      if (openingPunctuation.test(row.at(-1).value) && row.length > 1) { carry = row.pop(); used -= carry.width; }
      flush(); if (carry) { row.push(carry); used += carry.width; }
    }
    row.push(item); used += item.width;
  }
  if (row.length || !lines.length || tokens.at(-1)?.value === '\n') flush();
  return lines;
}
export function prepareShare(ctx, s, content, people, family) {
  const g = shareGeometry(s), speaker = people.find(p => p.id === content.personId) ?? people.find(p => p.original === content.name && p.role === content.role);
  const body = privateTokens(content.text, people, s.bodyPrivacy, content.marks);
  // 标题和署名永远遵守人物策略；正文是否处理由独立开关控制。
  const metaPeople=people.map(p => (p.role==='user'?!s.showUserName:!s.showCharName)?{...p,mode:'hidden'}:p);
  const nameVisible = content.role === 'user' ? s.showUserName : s.showCharName;
  if(!nameVisible&&content.name&&!metaPeople.some(p=>p.original===content.name))metaPeople.push({original:content.name,mode:'hidden',aliases:'',role:content.role});
  const title = s.showTitle ? privateTokens(s.title || content.title, metaPeople, true) : [];
  let name = nameVisible ? privateHeader(speaker, people) : [];
  const labelKey=tokens=>tokens.map(t=>t.mask?`[anonymous:${t.mask.index}]`:t.value).join('');
  if(name.length && title.length && labelKey(name)===labelKey(title))name=[];
  const credit = s.showCredit ? privateTokens(s.signature || 'SELENE · 故事摘记', metaPeople, true) : [];
  const titleLetter = s.layout === 'nocturne' ? 3 : s.layout === 'folio' ? 2 : 1;
  const titleLines = title.length ? wrapShareTokens(ctx, title, g.titleWidth, { ...s, leading: 1.45, letter: titleLetter, paragraph: 0 }, g.titleFont, g.titleSize, 0) : [];
  const metadata = [s.showChapter && !chapterInOrnament(s.layout) ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  const metaY = titleLines.length ? g.titleY + titleLines.length * g.titleSize * 1.45 + 14 : g.titleY;
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaLines = metaTokens.length ? wrapShareTokens(ctx,metaTokens,g.width,{...s,letter:0,paragraph:0},family,16,0) : [];
  const nameY = metaY + metaLines.length * 24 + (metaLines.length ? 8 : 0);
  const nameLines = name.length ? wrapShareTokens(ctx,name,g.width-(hasAvatar?40:0),{...s,letter:0,paragraph:0},family,18,0) : [];
  const headerEnd = nameY + Math.max(nameLines.length*27,hasAvatar?32:0) + (name.length||hasAvatar?12:0);
  const top = Math.max(headerEnd + g.gap, s.layout === 'cinema' ? s.marginY + 304 : 0);
  const lines = wrapShareTokens(ctx, body, g.width, s, family);
  const scale = s.quality >= 1.5 ? 2 : 1;
  const safeHeight = Math.floor(Math.min(4096 / scale, 8_000_000 / (800 * scale * scale)));
  const total = lines.reduce((n, line) => n + line.advance, 0);
  const desired = s.ratio === 'square' ? 800 : s.ratio === 'poster' ? Math.round(800 * 16 / 9) : 1067;
  const footerX = ['journal', 'gallery'].includes(s.layout) ? g.x : ['folio', 'nocturne', 'letterpress', 'songscroll'].includes(s.layout) ? g.x : s.marginX;
  const footerRight = ['folio', 'nocturne', 'letterpress', 'songscroll'].includes(s.layout) ? (800 - g.x - g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='broadsheet'?82:0)-(s.layout==='landscape'?65:0);
  const creditLines=credit.length?wrapShareTokens(ctx,credit,Math.max(120,footerWidth),{...s,letter:0,paragraph:0},family,13,0).length:0;
  const footerExtra=Math.max(0,creditLines-1)*19.5;
  const footerSpace = g.footer + s.marginY / 2 + footerExtra;
  const overflow = s.ratio === 'long' && top + total + footerSpace > safeHeight;
  const height = s.ratio === 'long' && !overflow ? Math.max(650, Math.ceil(top + total + footerSpace)) : desired;
  const capacity = height - top - footerSpace;
  if (capacity < s.size * s.leading) throw new Error('标题或页边距占用过多，请减小留白、缩短标题或使用较长比例。');
  const pages = []; let page = [], y = 0;
  for (const line of lines) {
    const inkHeight = s.size * s.leading;
    if (page.length && y + inkHeight > capacity) { pages.push(page); page = []; y = 0; }
    page.push({ ...line, y: top + y }); y += line.advance;
  }
  if (page.length) pages.push(page);
  return { s, g, pages, height, top, family, titleLines, metaTokens, metaY, name, nameY, credit, speaker, hasAvatar, content, overflow, footerExtra, findings: privacyFindings([body, title, name, metaTokens, credit], people) };
}
function roundShareRect(ctx, x, y, w, h, r = 0) {
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill();
}
function strokeRoundRect(ctx, x, y, w, h, r = 0) {
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.stroke();
}
function sharePhoto(ctx, image, x, y, width, height, fit, posX, posY) {
  const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip();
  if (fit === 'tile') {
    const size = Math.min(1, 800 / iw), tw = iw * size, th = ih * size;
    const ox = (posX / 100 * tw) % tw, oy = (posY / 100 * th) % th;
    for (let yy = y - th + oy; yy < y + height; yy += th) for (let xx = x - tw + ox; xx < x + width; xx += tw) ctx.drawImage(image, xx, yy, tw, th);
  } else {
    const scale = fit === 'contain' ? Math.min(width / iw, height / ih) : Math.max(width / iw, height / ih);
    const w = iw * scale, h = ih * scale;
    ctx.drawImage(image, x + (width - w) * posX / 100, y + (height - h) * posY / 100, w, h);
  }
  ctx.restore();
}
export function drawShareBackground(ctx, s, height, image) {
  const basePaper = s.layout === 'nocturne' ? nocturneColors(s).paper : s.paper;
  ctx.fillStyle = basePaper; ctx.fillRect(0, 0, 800, height);
  if (image && s.layout !== 'letterpress') {
    ctx.save(); ctx.globalAlpha = s.bgOpacity * (1 - s.fade); ctx.filter = `blur(${s.blur}px)`;
    sharePhoto(ctx, image, 0, 0, 800, height, s.fit, s.posX, s.posY); ctx.restore();
  }
  if (s.layout !== 'letterpress') {
    ctx.save(); ctx.fillStyle = s.layout === 'nocturne' ? basePaper : s.overlay; ctx.globalAlpha = image ? s.overlayOpacity : 0; ctx.fillRect(0,0,800,height); ctx.restore();
  }
}
function shareRule(ctx, x, y, width, color, alpha = .28, lineWidth = 1) {
  ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = lineWidth; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+width,y); ctx.stroke(); ctx.restore();
}
function shareMountains(ctx, y, color) {
  for (let layer = 0; layer < 3; layer++) {
    ctx.save(); ctx.globalAlpha = .035 + layer * .022; ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0,y+60);
    for (let x=0; x<=800; x+=10) ctx.lineTo(x, y - Math.sin(x/135 + layer*1.9)*31 - Math.sin(x/57+layer)*12 + layer*24);
    ctx.lineTo(800,y+100); ctx.lineTo(0,y+100); ctx.fill(); ctx.restore();
  }
}
function drawDiamond(ctx, cx, cy, r, color, alpha = .75) {
  ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawFishtail(ctx, cx, y, dir, color, alpha = .72) {
  // 宋版书版心鱼尾：极简几何燕尾
  ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(cx - 14, y);
  ctx.lineTo(cx + 14, y);
  ctx.lineTo(cx + 14, y + dir * 10);
  ctx.lineTo(cx, y + dir * 5);
  ctx.lineTo(cx - 14, y + dir * 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
function shareOrnaments(ctx, model, resources) {
  const { s, g, height, top } = model;
  const footerHeight=height-model.footerExtra;
  const chapterPad = String(model.content.chapter).padStart(2, '0');
  const pageIdx = (model.renderPage ?? 0) + 1;
  ctx.save();
  if (s.layout === 'paper') {
    ctx.fillStyle = s.ink; ctx.globalAlpha = .025;
    for (let y=20;y<height;y+=11) for(let x=20+(y%31);x<800;x+=43) ctx.fillRect(x,y,.8,.8);
    ctx.globalAlpha = 1;
    shareRule(ctx, 366, s.marginY, 68, s.accent, .45);
    shareRule(ctx,g.x,footerHeight-69,g.width,s.accent,.2);
  } else if (s.layout === 'letter') {
    ctx.save();ctx.fillStyle=s.paper;ctx.globalAlpha=.38;ctx.shadowColor='rgba(50,40,25,.1)';ctx.shadowBlur=10;ctx.shadowOffsetY=3;ctx.fillRect(38,26,724,height-58);ctx.restore();
    shareRule(ctx,31,height-25,738,s.ink,.12); shareRule(ctx,25,height-31,740,s.ink,.08);
    ctx.save();ctx.strokeStyle=s.ink;ctx.globalAlpha=.08;ctx.beginPath();ctx.moveTo(769,25);ctx.lineTo(769,height-25);ctx.stroke();ctx.restore();
    shareRule(ctx,g.x,s.marginY+18,92,s.accent,.45);
    shareRule(ctx,g.x,footerHeight-99,80,s.accent,.28);
  } else if (s.layout === 'journal') {
    ctx.fillStyle=s.accent; ctx.font='96px Georgia, serif';
    const chapterWidth=ctx.measureText(chapterPad).width;
    ctx.font=`${96*Math.min(1,120/Math.max(1,chapterWidth))}px Georgia,serif`;
    if(s.showChapter) ctx.fillText(chapterPad,s.marginX,s.marginY+27);
    shareRule(ctx,s.marginX,s.marginY-4,800-2*s.marginX,s.ink,.6);
    ctx.save(); ctx.translate(s.marginX-14,top+8); ctx.rotate(-Math.PI/2); ctx.fillStyle=s.accent; ctx.font='12px system-ui'; if(s.showCredit)ctx.fillText('L I T E R A R Y   N O T E S',-206,0);ctx.restore();
    shareRule(ctx,g.x,footerHeight-70,g.width,s.ink,.5);
  } else if (s.layout === 'cinema') {
    const band = model.top - 38;
    ctx.fillStyle=shareCinemaColor(s); ctx.fillRect(0,0,800,band);
    if(resources.background || resources.scene) {
      ctx.save();ctx.globalAlpha=.86;sharePhoto(ctx,resources.background || resources.scene,0,0,800,band,'cover',s.posX,resources.background?s.posY:82);ctx.fillStyle=shareCinemaColor(s);ctx.globalAlpha=.65;ctx.fillRect(0,0,800,band);ctx.restore();
    }
    ctx.save();ctx.globalAlpha=.18;ctx.fillStyle=s.paper;ctx.fillRect(s.marginX,s.marginY,36,2);ctx.restore();
    shareRule(ctx,g.x,footerHeight-74,64,s.accent,.6);
  } else if (s.layout === 'landscape') {
    if(resources.scene){
      const sceneY=Math.max(model.top+100,height-365);ctx.save();ctx.globalAlpha=.28;sharePhoto(ctx,resources.scene,0,sceneY,800,height-sceneY,'cover',50,90);ctx.restore();
    }else shareMountains(ctx,footerHeight-210,s.ink);
    ctx.fillStyle='#aa5142'; ctx.globalAlpha=.82;roundShareRect(ctx,800-s.marginX-54,footerHeight-123,40,44,2);ctx.globalAlpha=1;
    ctx.font=`17px ${SHARE_FONTS.kai}`;ctx.fillStyle='#fff3df';ctx.fillText('留',800-s.marginX-43,footerHeight-117);ctx.fillText('白',800-s.marginX-43,footerHeight-97);
    ctx.strokeStyle=s.accent;ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(33,footerHeight-38);ctx.quadraticCurveTo(51,footerHeight-105,37,footerHeight-166);ctx.stroke();
    for(let i=0;i<6;i++){ctx.save();ctx.translate(39+i%2*7,footerHeight-70-i*16);ctx.rotate(i%2 ? -.6 : .7);ctx.globalAlpha=.16;ctx.fillStyle=s.accent;ctx.beginPath();ctx.ellipse(0,0,25,3,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  } else if (s.layout === 'notebook') {
    ctx.save();ctx.strokeStyle=s.accent;ctx.globalAlpha=.11;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(g.x-19,s.marginY+15);ctx.lineTo(g.x-19,footerHeight-62);ctx.stroke();ctx.restore();
    ctx.save();ctx.translate(s.marginX+48,40);ctx.rotate(-.08);ctx.fillStyle=s.accent;ctx.globalAlpha=.12;ctx.fillRect(-32,0,108,18);ctx.restore();
    for(const line of model.pages[model.renderPage??0]??[]) shareRule(ctx,g.x-5,line.y+s.size+12,g.width+10,s.accent,.11);
    shareRule(ctx,g.x,footerHeight-72,35,s.accent,.28);
  } else if (s.layout === 'folio') {
    // 典藏扉页：精细双框、几何角饰、章节眉题与菱形花饰
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .24; ctx.lineWidth = 1.2;
    ctx.strokeRect(28, 28, 744, height - 56);
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .32; ctx.lineWidth = .75;
    ctx.strokeRect(36, 36, 728, height - 72);
    // 四角细微交叉线刻痕
    for (const [cx, cy] of [[36, 36], [764, 36], [36, height - 36], [764, height - 36]]) {
      drawDiamond(ctx, cx, cy, 3, s.accent, .48);
    }
    if (s.showChapter) {
      ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .82;
      ctx.font = '12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(`C H A P T E R   ${chapterPad.split('').join(' ')}`, 400, s.marginY + 26);
      ctx.restore();
    }
    const divY = top - 30;
    shareRule(ctx, 290, divY, 92, s.accent, .42, .85);
    drawDiamond(ctx, 400, divY, 3.8, s.accent, .72);
    shareRule(ctx, 418, divY, 92, s.accent, .42, .85);
    shareRule(ctx, g.x, footerHeight - 84, g.width, s.ink, .16, .75);
    shareRule(ctx, 360, footerHeight - 80, 80, s.accent, .38, .75);
  } else if (s.layout === 'broadsheet') {
    // 晨报副刊：双栏报头线、刊号眉栏、左侧竖线导读与浅水印引号
    const rw = 800 - 2 * s.marginX;
    shareRule(ctx, s.marginX, s.marginY, rw, s.ink, .72, 2.4);
    shareRule(ctx, s.marginX, s.marginY + 5, rw, s.ink, .35, .8);
    ctx.save(); ctx.fillStyle = s.ink; ctx.globalAlpha = .56; ctx.font = '11px system-ui, sans-serif';
    const leftMeta = ['L I T E R A R Y   F E U I L L E T O N', s.showChapter ? `NO. ${chapterPad}` : ''].filter(Boolean).join('   ·   ');
    ctx.fillText(leftMeta, s.marginX, s.marginY + 14);
    if (s.showPage) {
      ctx.textAlign = 'right';
      ctx.fillText(`P. ${String(pageIdx).padStart(2, '0')} / ${String(model.pages.length).padStart(2, '0')}`, 800 - s.marginX, s.marginY + 14);
    }
    ctx.restore();
    shareRule(ctx, s.marginX, top - 24, rw, s.ink, .22, .8);
    const pageLines = model.pages[model.renderPage ?? 0] ?? [];
    const lastLine = pageLines.at(-1);
    const railEnd = lastLine ? lastLine.y + s.size * 1.15 : top + 80;
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .62;
    ctx.fillRect(g.x - 18, top + 3, 2.2, Math.max(40, railEnd - top));
    ctx.restore();
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .11;
    ctx.font = '88px Georgia, serif';
    ctx.fillText('“', g.x - 4, top - 18);
    ctx.restore();
    shareRule(ctx, s.marginX, footerHeight - 66, rw, s.ink, .26, .8);
    shareRule(ctx, s.marginX, footerHeight - 62, rw, s.ink, .62, 2);
  } else if (s.layout === 'gallery') {
    // 美术馆标牌：瑞士网格非对称双栏、左侧巨型编号轨与冷静展签留白
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .08; ctx.lineWidth = 1;
    ctx.strokeRect(20, 20, 760, height - 40);
    ctx.restore();
    // 左侧纵轴细线
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .14; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(g.x - 26, s.marginY + 18); ctx.lineTo(g.x - 26, footerHeight - 48); ctx.stroke();
    ctx.restore();
    if (s.showChapter) {
      ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .9;
      ctx.font = `300 62px ${SHARE_FONTS.system}`;
      const numW = ctx.measureText(chapterPad).width;
      const scaleF = Math.min(1, 108 / Math.max(1, numW));
      ctx.font = `300 ${Math.round(62 * scaleF)}px ${SHARE_FONTS.system}`;
      ctx.fillText(chapterPad, s.marginX, g.titleY - 6);
      ctx.fillRect(s.marginX, g.titleY + 66, 28, 2.5);
      ctx.fillStyle = s.ink; ctx.globalAlpha = .45; ctx.font = '10px system-ui, sans-serif';
      ctx.fillText('E X H I B I T', s.marginX, g.titleY + 80);
      ctx.restore();
    }
    shareRule(ctx, g.x, top - 26, 42, s.accent, .65, 2);
    shareRule(ctx, g.x, footerHeight - 64, g.width, s.ink, .16, .8);
  } else if (s.layout === 'nocturne') {
    // 暗夜诗集：月晕微光、鎏金拱门细线、中轴星点与诗集纵韵
    const nc = nocturneColors(s);
    const glow = ctx.createRadialGradient(400, s.marginY + 70, 12, 400, s.marginY + 70, 380);
    glow.addColorStop(0, mixHex(nc.paper, nc.accent, .16));
    glow.addColorStop(1, nc.paper);
    ctx.save(); ctx.fillStyle = glow; ctx.globalAlpha = .72; ctx.fillRect(0, 0, 800, height); ctx.restore();
    // 细金线拱框
    ctx.save(); ctx.strokeStyle = nc.accent; ctx.globalAlpha = .28; ctx.lineWidth = .9;
    const fx = 34, fy = 34, fw = 732, fh = height - 68, ar = 48;
    ctx.beginPath();
    ctx.moveTo(fx, fy + ar);
    ctx.quadraticCurveTo(fx, fy, fx + ar, fy);
    ctx.lineTo(fx + fw - ar, fy);
    ctx.quadraticCurveTo(fx + fw, fy, fx + fw, fy + ar);
    ctx.lineTo(fx + fw, fy + fh);
    ctx.lineTo(fx, fy + fh);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    // 顶部垂线与星芒菱形
    ctx.save(); ctx.strokeStyle = nc.accent; ctx.globalAlpha = .45; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(400, fy); ctx.lineTo(400, s.marginY + 46); ctx.stroke();
    ctx.restore();
    drawDiamond(ctx, 400, s.marginY + 54, 4.2, nc.accent, .78);
    // 标题与正文之间的竖向细线
    ctx.save(); ctx.strokeStyle = nc.accent; ctx.globalAlpha = .45; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(400, top - 44); ctx.lineTo(400, top - 18); ctx.stroke();
    ctx.restore();
    shareRule(ctx, 355, footerHeight - 78, 90, nc.accent, .38, .8);
  } else if (s.layout === 'letterpress') {
    // 活版书签：外层质感裱衬 + 浮雕立体棉纸内卡 + 标题竖条与右上编号章
    const matColor = mixHex(mixHex(s.paper, s.ink, isDarkSurface(s.paper) ? .25 : .14), s.accent, .18);
    ctx.save(); ctx.fillStyle = matColor; ctx.fillRect(0, 0, 800, height); ctx.restore();
    const cx = 36, cy = 30, cw = 728, ch = height - 60;
    ctx.save();
    ctx.shadowColor = isDarkSurface(s.paper) ? 'rgba(0,0,0,.42)' : 'rgba(30,24,16,.16)';
    ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; roundShareRect(ctx, cx, cy, cw, ch, 4);
    ctx.restore();
    if (resources.background) {
      ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, 4); else ctx.rect(cx, cy, cw, ch); ctx.clip();
      ctx.globalAlpha = s.bgOpacity * (1 - s.fade); ctx.filter = `blur(${s.blur}px)`;
      sharePhoto(ctx, resources.background, cx, cy, cw, ch, s.fit, s.posX, s.posY);
      ctx.filter = 'none'; ctx.fillStyle = s.overlay; ctx.globalAlpha = s.overlayOpacity; ctx.fillRect(cx, cy, cw, ch);
      ctx.restore();
    }
    // 压凹细边
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .09; ctx.lineWidth = .8;
    strokeRoundRect(ctx, cx + 11, cy + 11, cw - 22, ch - 22, 2);
    ctx.restore();
    // 标题左侧厚重色条
    const barH = Math.max(32, model.titleLines.length * g.titleSize * 1.38);
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .88;
    roundShareRect(ctx, g.titleX - 15, g.titleY + 3, 4, barH, 2);
    ctx.restore();
    // 右上角线框编号章
    if (s.showChapter) {
      ctx.save();
      const bx = cx + cw - 102, by = g.titleY + 3, bw = 72, bh = 24;
      ctx.strokeStyle = s.accent; ctx.globalAlpha = .58; ctx.lineWidth = 1;
      strokeRoundRect(ctx, bx, by, bw, bh, 2);
      ctx.fillStyle = s.accent; ctx.globalAlpha = .9; ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.fillText(`NO. ${chapterPad}`, bx + bw / 2, by + 6);
      ctx.restore();
    }
    shareRule(ctx, g.x, top - 24, g.width, s.ink, .14, .8);
    shareRule(ctx, g.x, footerHeight - 84, g.width, s.ink, .12, .8);
  } else if (s.layout === 'songscroll') {
    // 宋版书韵：四周双边、版心鱼尾、题栏分隔与右上卷次牌记
    ctx.save();
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .52; ctx.lineWidth = 2.4;
    ctx.strokeRect(32, 30, 736, height - 60);
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .34; ctx.lineWidth = .8;
    ctx.strokeRect(38, 36, 724, height - 72);
    ctx.restore();
    drawFishtail(ctx, 400, 36, 1, s.accent, .72);
    drawFishtail(ctx, 400, height - 36, -1, s.accent, .72);
    // 右上角精致卷次牌记
    if (s.showChapter) {
      ctx.save();
      const rx = 762 - 96, ry = g.titleY - 2, rw = 66, rh = 30;
      ctx.strokeStyle = s.accent; ctx.globalAlpha = .58; ctx.lineWidth = .9;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.strokeRect(rx + 2.5, ry + 2.5, rw - 5, rh - 5);
      ctx.fillStyle = s.accent; ctx.globalAlpha = .9;
      ctx.font = `13px ${SHARE_FONTS.song}`; ctx.textAlign = 'center';
      ctx.fillText(`第${chapterPad}章`, rx + rw / 2, ry + 8);
      ctx.restore();
    }
    shareRule(ctx, 38, top - 28, 724, s.ink, .22, .8);
    shareRule(ctx, 38, footerHeight - 82, 724, s.ink, .2, .8);
  }
  ctx.restore();
}
export function drawShareMask(ctx, token, x, y, size, s) {
  const mask = token.mask, width = token.width || size*s.maskWidth, h = size*.86;
  const color = s.maskColorMode === 'person' ? mask.color : s.maskColorMode === 'manual' ? s.maskColor : s.accent;
  ctx.save();ctx.fillStyle=color;
  // 从未绘制真实姓名；模糊的是随机纹理和无字底块。
  if(s.maskStyle==='blur') {
    ctx.globalAlpha=.58;ctx.filter=`blur(${s.maskBlur}px)`;roundShareRect(ctx,x+3,y+3,width-6,h,s.maskRadius);ctx.filter='none';ctx.globalAlpha=.22;roundShareRect(ctx,x,y+2,width,h,s.maskRadius);
  } else if(s.maskStyle==='ink') {
    ctx.globalAlpha=.84;
    for(let i=0;i<5;i++){ctx.save();ctx.translate(x+width/2,y+size*.48+i*.8);ctx.rotate((i-2)*.018);roundShareRect(ctx,-width/2,-h/2+i*1.3,width,h/2+9,4);ctx.restore();}
  } else {ctx.globalAlpha=s.maskStyle==='theme'?.7:1;roundShareRect(ctx,x,y+2,width,h,s.maskRadius);}
  ctx.filter='none';ctx.globalAlpha=1;ctx.fillStyle=readable('#ffffff',color);ctx.font=`${Math.max(11,size*.42)}px system-ui`;ctx.textAlign='center';
  ctx.fillText(String(mask.index+1).padStart(2,'0'),x+width/2,y+size*.3);ctx.restore();
}
function shareUnderline(ctx,x,y,width,style,color,size) {
  ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=Math.max(1.5,size/17);
  if(style==='highlight'){ctx.globalAlpha=.23;roundShareRect(ctx,x,y-size*.57,width,size*.72,3);}
  else {ctx.beginPath();if(style==='wavy')for(let at=0;at<=width;at+=1){const yy=y+Math.sin((x+at)/3.4)*2.2;if(!at)ctx.moveTo(x,yy);else ctx.lineTo(x+at,yy);}else{ctx.moveTo(x,y);ctx.lineTo(x+width,y);}ctx.stroke();}ctx.restore();
}
export function drawShareLine(ctx,line,x,y,s,family,size=s.size,align=s.align,width=line.width,ink=s.ink) {
  const used=line.width || line.tokens.reduce((n,t)=>n+t.width,0), remaining=width-used;
  const justify=align==='justify' && !line.paragraph && line.tokens.length>1 ? Math.max(0,remaining)/(line.tokens.length-1) : 0;
  let xx=x+(line.indent||0)+(align==='center'?Math.max(0,remaining)/2:align==='right'?Math.max(0,remaining):0);
  ctx.font=`${size}px ${family}`;ctx.textBaseline='top';ctx.textAlign='left';ctx.fillStyle=ink;
  for(const token of line.tokens){
    const mark=s.lineStyle==='none'?null:s.lineStyle==='original'?token.mark:token.mark?s.lineStyle:null;
    if(mark==='highlight')shareUnderline(ctx,xx,y+size+5,token.width+justify,mark,s.lineColor,size);
    if(token.mask)drawShareMask(ctx,token,xx,y,size,s);else{ctx.font=`${size}px ${family}`;ctx.fillStyle=ink;ctx.fillText(token.value,xx,y);}
    if(mark&&mark!=='highlight')shareUnderline(ctx,xx,y+size+6,token.width+justify,mark,s.lineColor,size);
    xx+=token.width+justify;
  }
}
export function renderShareImage(canvas, model, page = 0, resources = {}, scale = 1) {
  const {s,g,height,family}=model;
  if(800*height*scale*scale>8_000_000 || height*scale>4096)throw new Error('图片超过设备安全尺寸，请使用分页图。');
  canvas.width=Math.round(800*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.textBaseline='top';
  const nc = s.layout === 'nocturne' ? nocturneColors(s) : null;
  const effectivePaper = nc ? nc.paper : s.paper;
  const effectiveAccent = nc ? nc.accent : s.accent;
  const effectiveS = nc ? { ...s, paper: nc.paper, ink: nc.ink, accent: nc.accent, lineColor: s.lineColor === s.accent ? nc.accent : s.lineColor } : s;
  drawShareBackground(ctx,s,height,resources.background);shareOrnaments(ctx,{...model,renderPage:page},resources);
  const titleInk = s.layout==='cinema' ? readable(s.paper,shareCinemaColor(s)) : nc ? nc.ink : readable(s.ink,effectivePaper);
  const centeredMeta = ['paper', 'folio', 'nocturne'].includes(s.layout);
  for(let i=0;i<model.titleLines.length;i++){
    const line=model.titleLines[i], x=g.titleAlign==='center'?g.titleX-g.titleWidth/2:g.titleX;
    drawShareLine(ctx,line,x,g.titleY+i*g.titleSize*1.45,{...effectiveS,lineStyle:'none',ink:titleInk},g.titleFont,g.titleSize,g.titleAlign,g.titleWidth,titleInk);
  }
  const drawSmall=(tokens,x,y,size=17,color=titleInk,width=g.width,align='left')=>{
    const lines=wrapShareTokens(ctx,tokens,width,{...effectiveS,letter:0,paragraph:0},family,size,0);
    for(let i=0;i<lines.length;i++)drawShareLine(ctx,lines[i],x,y+i*size*1.5,{...effectiveS,lineStyle:'none'},family,size,align,width,color);
  };
  const metaX = ['journal', 'gallery', 'broadsheet', 'letterpress', 'songscroll'].includes(s.layout) ? g.titleX : g.x;
  const metaW = ['journal', 'gallery', 'broadsheet', 'letterpress', 'songscroll'].includes(s.layout) ? g.titleWidth : g.width;
  drawSmall(model.metaTokens,metaX,model.metaY,14,titleInk,metaW,centeredMeta?'center':'left');
  let nameX = ['broadsheet', 'letterpress', 'songscroll'].includes(s.layout) ? g.titleX : g.x;
  if(model.hasAvatar && resources.avatar){ctx.save();ctx.beginPath();ctx.arc(nameX+14,model.nameY+14,14,0,Math.PI*2);ctx.clip();ctx.drawImage(resources.avatar,nameX,model.nameY,28,28);ctx.restore();nameX+=40;}
  drawSmall(model.name,nameX,model.nameY+4,16,titleInk,g.width-(nameX-g.x),centeredMeta&&!model.hasAvatar?'center':'left');
  const bodyInk = nc ? nc.ink : readable(s.ink,effectivePaper);
  for(const line of model.pages[page] ?? [])drawShareLine(ctx,line,g.x,line.y,effectiveS,family,s.size,s.align,g.width,bodyInk);
  const footerOffset = s.layout==='letter' ? 75 : s.layout==='landscape' ? 64 : s.layout==='letterpress' ? 64 : s.layout==='songscroll' ? 64 : s.layout==='folio' ? 62 : s.layout==='nocturne' ? 62 : 45;
  const footerY=height-footerOffset-model.footerExtra;
  const footerX=['journal','gallery','folio','nocturne','letterpress','songscroll'].includes(s.layout)?g.x:s.marginX;
  const footerRight=['folio','nocturne','letterpress','songscroll'].includes(s.layout)?(800-g.x-g.width):s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='broadsheet'?82:0)-(s.layout==='landscape'?65:0);
  const creditAlign = s.layout==='letter' ? 'right' : ['paper','folio','nocturne'].includes(s.layout) ? 'center' : 'left';
  if(s.layout==='notebook'){ctx.save();ctx.translate(0,footerY);ctx.rotate(-.012);}
  drawSmall(model.credit,footerX,s.layout==='notebook'?0:footerY,13,effectiveAccent,Math.max(120,footerWidth),creditAlign);
  if(s.layout==='notebook')ctx.restore();
  if(s.showPage && s.layout!=='broadsheet'){
    ctx.font='13px system-ui';ctx.fillStyle=bodyInk;ctx.textAlign='right';
    const pageRightX = ['folio','nocturne','letterpress','songscroll'].includes(s.layout) ? g.x + g.width : 800 - s.marginX;
    const pageLabel = ['folio','nocturne'].includes(s.layout) ? `· ${page+1} / ${model.pages.length} ·` : `${page+1} / ${model.pages.length}`;
    ctx.fillText(pageLabel,pageRightX,s.layout==='notebook'?s.marginY+44:footerY);
    ctx.textAlign='left';
  }
  return {width:canvas.width,height:canvas.height};
}
