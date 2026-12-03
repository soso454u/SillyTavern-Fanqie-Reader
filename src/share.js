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
const chapterInOrnament = layout => ['journal', 'archive', 'cat', 'diary', 'dunhuang'].includes(layout);

export function shareGeometry(s) {
  const x = s.marginX, width = shareWidth - x * 2;
  const variants = {
    paper: { x, width, titleX: 400, titleWidth: width, titleY: s.marginY + 40, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 54, footer: 80 },
    journal: { x: x + 140, width: width - 140, titleX: x + 140, titleWidth: width - 140, titleY: s.marginY + 39, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 70, footer: 84 },
    cinema: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 118, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.system, gap: 66, footer: 88 },
    landscape: { x: x + 24, width: width - 48, titleX: x + 24, titleWidth: width - 48, titleY: s.marginY + 44, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 60, footer: 102 },
    notebook: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 36, titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 50, footer: 90 },
    // 档案书签：无外背景，左侧深色装订书脊 + 右侧宽幅档案卷宗
    archive: { x: Math.max(138, x + 68), width: shareWidth - Math.max(138, x + 68) - Math.max(44, x - 20), titleX: Math.max(138, x + 68), titleWidth: shareWidth - Math.max(138, x + 68) - Math.max(44, x - 20) - 120, titleY: s.marginY + 86, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 48, footer: 86 },
    // 软萌小猫：波浪色块顶栏 + 底部大幅萌猫插画留白
    cat: { x: x + 12, width: width - 24, titleX: x + 12, titleWidth: width - 140, titleY: s.marginY + 52, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 58, footer: 210 },
    // 蝶栖书页：右侧巨幅半裁蝶翼 + 戏剧化非对称海报排版
    butterfly: { x: x + 20, width: width - 56, titleX: x + 20, titleWidth: width - 210, titleY: s.marginY + 52, titleSize: 40, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 64, footer: 112 },
    // 敦煌遗韵：顶部深石青藻井拱顶壁画 + 金色居中题额 + 底部朱砂回纹带
    dunhuang: { x: x + 20, width: width - 40, titleX: 400, titleWidth: width - 100, titleY: s.marginY + 122, titleSize: 36, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 72, footer: 120 },
    // 拾光日记：歪斜拼贴便利贴 + 网格手帐 + 随性涂鸦排版
    diary: { x: x + 14, width: width - 28, titleX: x + 14, titleWidth: width - 28, titleY: s.marginY + 114, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 46, footer: 98 },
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
  const titleLetter = s.layout === 'dunhuang' ? 3 : s.layout === 'butterfly' ? 2 : 1;
  const titleLines = title.length ? wrapShareTokens(ctx, title, g.titleWidth, { ...s, leading: 1.42, letter: titleLetter, paragraph: 0 }, g.titleFont, g.titleSize, 0) : [];
  const metadata = [s.showChapter && !chapterInOrnament(s.layout) ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  const metaY = titleLines.length ? g.titleY + titleLines.length * g.titleSize * 1.42 + 12 : g.titleY;
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaLines = metaTokens.length ? wrapShareTokens(ctx,metaTokens,g.width,{...s,letter:0,paragraph:0},family,16,0) : [];
  const nameY = metaY + metaLines.length * 24 + (metaLines.length ? 8 : 0);
  const nameLines = name.length ? wrapShareTokens(ctx,name,g.width-(hasAvatar?40:0),{...s,letter:0,paragraph:0},family,18,0) : [];
  const headerEnd = nameY + Math.max(nameLines.length*27,hasAvatar?32:0) + (name.length||hasAvatar?12:0);
  const minTop = s.layout === 'cinema' ? s.marginY + 304 : s.layout === 'dunhuang' ? s.marginY + 236 : 0;
  const top = Math.max(headerEnd + g.gap, minTop);
  const lines = wrapShareTokens(ctx, body, g.width, s, family);
  const scale = s.quality >= 1.5 ? 2 : 1;
  const safeHeight = Math.floor(Math.min(4096 / scale, 8_000_000 / (800 * scale * scale)));
  const total = lines.reduce((n, line) => n + line.advance, 0);
  const desired = s.ratio === 'square' ? 800 : s.ratio === 'poster' ? Math.round(800 * 16 / 9) : 1067;
  const useG = ['journal', 'archive', 'cat', 'butterfly', 'dunhuang', 'diary'].includes(s.layout);
  const footerX = useG ? g.x : s.marginX;
  const footerRight = useG ? (800 - g.x - g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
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
  ctx.fillStyle = s.paper; ctx.fillRect(0, 0, 800, height);
  if (image) {
    ctx.save(); ctx.globalAlpha = s.bgOpacity * (1 - s.fade); ctx.filter = `blur(${s.blur}px)`;
    sharePhoto(ctx, image, 0, 0, 800, height, s.fit, s.posX, s.posY); ctx.restore();
  }
  ctx.save(); ctx.fillStyle = s.overlay; ctx.globalAlpha = image ? s.overlayOpacity : 0; ctx.fillRect(0,0,800,height); ctx.restore();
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
function drawStar4(ctx, cx, cy, r, color, alpha = .65) {
  ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawCatPaw(ctx, cx, cy, scale, angle, color, alpha = .26) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.ellipse(0, 5, 10, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  for (const [tx, ty, rot] of [[-10, -6, -.35], [0, -10, 0], [10, -6, .35]]) {
    ctx.beginPath(); ctx.ellipse(tx, ty, 3.8, 5.2, rot, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawLoungingCat(ctx, cx, cy, scale, fur, patch, lineC, blush) {
  // 大幅圆润趴卧萌猫插画（带尾巴、花斑、圆耳朵、小毛线球）
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  // 蓬松卷尾巴
  ctx.strokeStyle = lineC; ctx.lineWidth = 2.6;
  ctx.fillStyle = patch; ctx.globalAlpha = .82;
  ctx.beginPath();
  ctx.moveTo(42, 34);
  ctx.bezierCurveTo(96, 36, 118, -8, 92, -32);
  ctx.bezierCurveTo(78, -44, 64, -26, 78, -14);
  ctx.bezierCurveTo(92, -2, 76, 18, 42, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // 圆滚滚趴卧身体
  ctx.globalAlpha = 1; ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(12, 26, 56, 36, -.05, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // 背部暖橘/焦糖色斑块
  ctx.fillStyle = patch; ctx.globalAlpha = .58;
  ctx.beginPath(); ctx.ellipse(26, 14, 24, 16, .25, 0, Math.PI * 2); ctx.fill();
  // 大圆脑袋（微微歪头）
  ctx.save(); ctx.translate(-34, -8); ctx.rotate(-.12);
  ctx.globalAlpha = 1; ctx.fillStyle = fur; ctx.strokeStyle = lineC; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-40, 12);
  ctx.bezierCurveTo(-46, -16, -34, -36, -24, -40);
  // 左耳
  ctx.lineTo(-32, -68); ctx.quadraticCurveTo(-28, -76, -19, -70); ctx.lineTo(-7, -48);
  ctx.quadraticCurveTo(0, -51, 7, -48);
  // 右耳
  ctx.lineTo(19, -70); ctx.quadraticCurveTo(28, -76, 32, -68); ctx.lineTo(24, -40);
  ctx.bezierCurveTo(34, -36, 46, -16, 40, 12);
  ctx.bezierCurveTo(32, 30, -32, 30, -40, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // 粉色内耳
  ctx.fillStyle = blush; ctx.globalAlpha = .78;
  ctx.beginPath(); ctx.moveTo(-24, -44); ctx.lineTo(-27, -62); ctx.lineTo(-12, -48); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -44); ctx.lineTo(27, -62); ctx.lineTo(12, -48); ctx.closePath(); ctx.fill();
  // 额头三道萌萌虎斑
  ctx.strokeStyle = patch; ctx.globalAlpha = .85; ctx.lineWidth = 2.6;
  for (const [sx, len] of [[-8, 10], [0, 14], [8, 10]]) {
    ctx.beginPath(); ctx.moveTo(sx, -48); ctx.lineTo(sx * .85, -48 + len); ctx.stroke();
  }
  // 亮晶晶大圆眼（带高光点）
  ctx.globalAlpha = 1; ctx.fillStyle = lineC;
  for (const ex of [-16, 16]) {
    ctx.beginPath(); ctx.arc(ex, -16, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex - 1.8, -18, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lineC;
  }
  // 腮红
  ctx.fillStyle = blush; ctx.globalAlpha = .62;
  ctx.beginPath(); ctx.ellipse(-28, -7, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(28, -7, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  // 小粉鼻与 ω 笑嘴
  ctx.globalAlpha = 1; ctx.fillStyle = blush;
  ctx.beginPath(); ctx.moveTo(-4, -10); ctx.lineTo(4, -10); ctx.lineTo(0, -5.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = lineC; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-4.2, -2, 4.2, 0, Math.PI * .9); ctx.stroke();
  ctx.beginPath(); ctx.arc(4.2, -2, 4.2, Math.PI * .1, Math.PI); ctx.stroke();
  // 胡须
  ctx.globalAlpha = .65; ctx.lineWidth = 1.5;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 34, -12); ctx.lineTo(dir * 58, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 36, -5); ctx.lineTo(dir * 60, -5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 34, 2); ctx.lineTo(dir * 56, 6); ctx.stroke();
  }
  ctx.restore();
  // 两只并拢前爪
  ctx.globalAlpha = 1; ctx.fillStyle = fur; ctx.strokeStyle = lineC; ctx.lineWidth = 2.4;
  for (const px of [-54, -22]) {
    ctx.beginPath(); ctx.ellipse(px, 48, 14, 9.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // 旁边一颗滚落的毛线球
  ctx.fillStyle = blush; ctx.globalAlpha = .88; ctx.strokeStyle = lineC; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-104, 42, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = .55; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(-104, 42, 12, .2, 2.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-104, 42, 9, 2.6, 5.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-118, 48); ctx.bezierCurveTo(-142, 56, -158, 38, -182, 46); ctx.stroke();
  ctx.restore();
}
function drawArtButterfly(ctx, cx, cy, scale, angle, wingMain, wingSoft, highlight, inkColor, alpha = .92) {
  // 戏剧化海报级彩绘蝴蝶（多层半透明渐变翅面、精致翅脉、翼缘眼斑）
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1);
    // 上翅主色
    ctx.globalAlpha = alpha * .32; ctx.fillStyle = wingMain;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.bezierCurveTo(22, -44, 66, -54, 72, -18);
    ctx.bezierCurveTo(74, 4, 42, 16, 4, 4);
    ctx.closePath(); ctx.fill();
    // 上翅叠色内晕
    ctx.globalAlpha = alpha * .28; ctx.fillStyle = wingSoft;
    ctx.beginPath();
    ctx.moveTo(8, -3);
    ctx.bezierCurveTo(24, -30, 52, -36, 54, -14);
    ctx.bezierCurveTo(56, 0, 32, 8, 8, 2);
    ctx.closePath(); ctx.fill();
    // 上翅轮廓与放射翅脉
    ctx.globalAlpha = alpha * .84; ctx.strokeStyle = wingMain; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.bezierCurveTo(22, -44, 66, -54, 72, -18);
    ctx.bezierCurveTo(74, 4, 42, 16, 4, 4);
    ctx.stroke();
    ctx.globalAlpha = alpha * .42; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(34, -28, 62, -24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(36, -10, 60, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 2); ctx.quadraticCurveTo(30, 6, 52, 4); ctx.stroke();
    // 下翅（带优雅燕尾弧）
    ctx.globalAlpha = alpha * .26; ctx.fillStyle = wingSoft;
    ctx.beginPath();
    ctx.moveTo(3, 4);
    ctx.bezierCurveTo(38, 6, 54, 28, 36, 46);
    ctx.bezierCurveTo(22, 56, 8, 34, 2, 12);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha * .78; ctx.strokeStyle = wingMain; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.globalAlpha = alpha * .38; ctx.lineWidth = .75;
    ctx.beginPath(); ctx.moveTo(4, 8); ctx.quadraticCurveTo(24, 22, 32, 38); ctx.stroke();
    // 发光翼缘眼斑
    ctx.globalAlpha = alpha * .78; ctx.fillStyle = highlight;
    ctx.beginPath(); ctx.arc(54, -18, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(44, -28, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(28, 32, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = alpha * .88; ctx.fillStyle = inkColor;
  ctx.beginPath(); ctx.ellipse(0, 4, 2.6, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = inkColor; ctx.lineWidth = 1.1;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 1, -12); ctx.quadraticCurveTo(side * 10, -28, side * 19, -32); ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 19.5, -32, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawDunhuangLotus(ctx, cx, cy, scale, lapis, malachite, cinnabar, gold) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  for (const ang of [-1.2, -.72, -.24, .24, .72, 1.2]) {
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = malachite; ctx.globalAlpha = .88;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-12, -18, -9, -36, 0, -45); ctx.bezierCurveTo(9, -36, 12, -18, 0, 0); ctx.fill();
    ctx.strokeStyle = gold; ctx.globalAlpha = .92; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  for (const ang of [-.86, -.43, 0, .43, .86]) {
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = cinnabar; ctx.globalAlpha = .92;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-9, -14, -7, -28, 0, -35); ctx.bezierCurveTo(7, -28, 9, -14, 0, 0); ctx.fill();
    ctx.strokeStyle = gold; ctx.globalAlpha = .95; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = gold; ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(0, -4, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lapis;
  ctx.beginPath(); ctx.arc(0, -4, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawWashiTape(ctx, cx, cy, w, h, angle, color, alpha = .32) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = color; ctx.globalAlpha = alpha;
  // 带锯齿边缘的手撕纸胶带
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let yy = -h / 2; yy <= h / 2; yy += 5) ctx.lineTo(w / 2 + (yy % 10 === 0 ? 3 : -2), yy);
  ctx.lineTo(-w / 2, h / 2);
  for (let yy = h / 2; yy >= -h / 2; yy -= 5) ctx.lineTo(-w / 2 + (yy % 10 === 0 ? -3 : 2), yy);
  ctx.closePath(); ctx.fill();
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
  } else if (s.layout === 'archive') {
    // 档案书签（无外背景！满版书籍卷宗）：左侧深色书脊 + 三孔装订 + 条形码 + 粗体档案表头 + 大号倾斜红印章
    const spineW = 94;
    const spineBg = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .12) : mixHex(s.ink, '#1e1b18', .35);
    const spineInk = readable(s.paper, spineBg);
    ctx.fillStyle = spineBg; ctx.fillRect(0, 0, spineW, height);
    // 书脊压痕金/红细线
    ctx.fillStyle = s.accent; ctx.globalAlpha = .85; ctx.fillRect(spineW, 0, 4, height);
    // 书脊上三个金属活页穿孔
    ctx.globalAlpha = 1;
    for (const hy of [140, Math.round(height / 2), height - 140]) {
      ctx.fillStyle = s.paper; ctx.beginPath(); ctx.arc(spineW / 2, hy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(spineW / 2, hy, 11, 0, Math.PI * 2); ctx.stroke();
    }
    // 书脊纵排大号档案编号
    ctx.save();
    ctx.translate(spineW / 2 - 7, 220); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = spineInk; ctx.globalAlpha = .82;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`ARCHIVE  //  BOOKMARK  NO.${chapterPad}`, 0, 0);
    ctx.restore();
    // 书脊底部条形码
    ctx.save(); ctx.fillStyle = spineInk; ctx.globalAlpha = .68;
    const bars = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 3, 1, 2];
    let by = height - 96;
    for (let i = 0; i < bars.length; i++) {
      if (i % 2 === 0) ctx.fillRect(24, by, 46, bars[i] * 2);
      by += bars[i] * 2.2;
    }
    ctx.restore();
    // 右侧顶部粗线条档案分类栏
    const rx = g.x, rw = g.width, ry = s.marginY - 12;
    ctx.save();
    ctx.fillStyle = s.ink; ctx.globalAlpha = .9; ctx.fillRect(rx, ry, 116, 26);
    ctx.fillStyle = s.paper; ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`DOSSIER · ${chapterPad}`, rx + 12, ry + 6);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .65; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`FOLIO ${String(pageIdx).padStart(2, '0')} / ${String(model.pages.length).padStart(2, '0')}   ·   CLASSIFIED EXCERPT`, rx + 130, ry + 7);
    ctx.restore();
    shareRule(ctx, rx, ry + 34, rw, s.ink, .82, 2.2);
    shareRule(ctx, rx, ry + 39, rw, s.ink, .25, .8);
    // 右上角大胆倾斜红色「归档」双框印章
    ctx.save();
    ctx.translate(706, s.marginY + 96); ctx.rotate(-.24);
    ctx.strokeStyle = '#b53226'; ctx.globalAlpha = .68; ctx.lineWidth = 2.4;
    strokeRoundRect(ctx, -56, -24, 112, 48, 4);
    ctx.lineWidth = 1; strokeRoundRect(ctx, -50, -18, 100, 36, 2);
    ctx.fillStyle = '#b53226'; ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('ARCHIVED', 0, -10);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`NO. 00${chapterPad}`, 0, 6);
    ctx.restore();
    // 正文左侧细红记号边线与底部粗双线
    ctx.save(); ctx.strokeStyle = '#b53226'; ctx.globalAlpha = .26; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(rx - 14, top - 16); ctx.lineTo(rx - 14, footerHeight - 72); ctx.stroke();
    ctx.restore();
    shareRule(ctx, rx, top - 20, rw, s.ink, .2, 1);
    shareRule(ctx, rx, footerHeight - 70, rw, s.ink, .7, 2);
  } else if (s.layout === 'cat') {
    // 软萌小猫（无外框，大胆波普插画风）：满版柔和底 + 顶部波浪糖果色块 + 猫耳贴纸标 + 底部超大趴卧萌猫与毛线球
    const waveH = s.marginY + 122;
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .16;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(800, waveH);
    for (let wx = 800; wx >= 0; wx -= 80) {
      ctx.quadraticCurveTo(wx - 40, waveH + 22, wx - 80, waveH);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // 右上角俏皮歪斜猫耳小贴纸
    ctx.save(); ctx.translate(672, s.marginY + 56); ctx.rotate(.14);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .9;
    // 贴纸上的两只小猫耳
    ctx.beginPath(); ctx.moveTo(-36, -16); ctx.lineTo(-42, -34); ctx.lineTo(-20, -20); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(36, -16); ctx.lineTo(42, -34); ctx.lineTo(20, -20); ctx.closePath(); ctx.fill();
    roundShareRect(ctx, -46, -20, 92, 36, 18);
    ctx.fillStyle = '#fffdf9'; ctx.globalAlpha = 1; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`MEOW · ${chapterPad}`, 0, -7);
    ctx.restore();
    // 散落小猫爪印与星点
    drawCatPaw(ctx, 738, top + 64, .95, .28, s.accent, .22);
    drawCatPaw(ctx, 48, top + 180, .82, -.34, s.accent, .18);
    drawCatPaw(ctx, 84, footerHeight - 170, .9, .16, s.accent, .22);
    drawStar4(ctx, 706, top + 14, 7, s.accent, .48);
    drawStar4(ctx, 134, footerHeight - 130, 6, s.accent, .42);
    // 底部大幅趴卧萌猫 + 毛线球！
    const fur = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .18) : '#fffbf4';
    const patch = mixHex(s.accent, '#e89b63', .4);
    const lineC = isDarkSurface(s.paper) ? s.ink : mixHex(s.ink, '#4e3528', .5);
    drawLoungingCat(ctx, 610, footerHeight - 126, 1.15, fur, patch, lineC, '#f5a8a3');
    shareRule(ctx, g.x, footerHeight - 72, 340, s.accent, .32, 1.5);
  } else if (s.layout === 'butterfly') {
    // 蝶栖书页（大胆艺术海报风）：斜向紫雾色带 + 右上巨幅半裁彩绘蝶翼 + 纵排法文水印 + 蝶群飞舞轨迹
    // 斜向梦幻色带
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .1;
    ctx.beginPath();
    ctx.moveTo(460, 0); ctx.lineTo(800, 0); ctx.lineTo(800, 440);
    ctx.bezierCurveTo(600, 480, 260, 680, 0, height - 180);
    ctx.lineTo(0, height - 380);
    ctx.bezierCurveTo(220, 420, 420, 220, 460, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // 左侧边缘超大淡色纵排字母水印
    ctx.save();
    ctx.translate(32, top + 20); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .11;
    ctx.font = '300 44px Georgia, serif';
    ctx.fillText('P A P I L L O N', 0, 0);
    ctx.restore();
    // 右上角巨幅半裁艺术彩绘蝴蝶（破框而出！）
    const wingSoft = mixHex(s.accent, isDarkSurface(s.paper) ? '#e0cfff' : '#b79ae0', .5);
    const hi = isDarkSurface(s.paper) ? '#fff6d6' : '#ffffff';
    drawArtButterfly(ctx, 712, s.marginY + 86, 2.25, -.46, s.accent, wingSoft, hi, s.ink, .92);
    // 中下部两只轻盈呼应飞舞的小蝴蝶
    drawArtButterfly(ctx, 114, footerHeight - 122, .82, .48, s.accent, wingSoft, hi, s.ink, .86);
    drawArtButterfly(ctx, 694, footerHeight - 186, .52, -.28, s.accent, wingSoft, hi, s.ink, .72);
    // 虚线飘逸飞行轨迹与微光星芒
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .32; ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(148, footerHeight - 140);
    ctx.bezierCurveTo(320, footerHeight - 190, 560, footerHeight - 120, 678, footerHeight - 186);
    ctx.stroke();
    ctx.restore();
    for (const [sx, sy, sr] of [[530, s.marginY + 34, 7], [588, s.marginY + 148, 5], [220, footerHeight - 150, 6], [648, footerHeight - 144, 4.5]]) {
      drawStar4(ctx, sx, sy, sr, s.accent, .55);
    }
    // 标题下粗细对比装饰条
    ctx.fillStyle = s.accent; ctx.globalAlpha = .82; ctx.fillRect(g.x, top - 28, 54, 3);
    shareRule(ctx, g.x + 62, top - 26.5, 140, s.accent, .35, 1);
    shareRule(ctx, g.x, footerHeight - 76, g.width, s.accent, .28, 1);
  } else if (s.layout === 'dunhuang') {
    // 敦煌遗韵（大胆满幅壁画风）：顶部深石青藻井拱顶 + 辐射金光背光 + 宝相莲花 + 飞天五彩飘带 + 底部朱砂回纹带
    const lapis = '#1f4559', malachite = '#2f6d5f', cinnabar = '#b34128', gold = '#d4a148';
    const archH = s.marginY + 206;
    // 顶部深石青藻井壁画穹顶（带莲瓣弧形下缘）
    ctx.save();
    ctx.fillStyle = lapis;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(800, archH - 26);
    ctx.quadraticCurveTo(600, archH + 18, 400, archH - 8);
    ctx.quadraticCurveTo(200, archH + 18, 0, archH - 26);
    ctx.closePath(); ctx.fill();
    // 穹顶内辐射泥金佛光同心圆
    ctx.strokeStyle = gold;
    for (const [r, a] of [[68, .48], [104, .32], [146, .2], [192, .12]]) {
      ctx.globalAlpha = a; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(400, s.marginY + 62, r, 0, Math.PI * 2); ctx.stroke();
    }
    // 穹顶金色联珠拱边
    ctx.globalAlpha = .88; ctx.strokeStyle = gold; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, archH - 26);
    ctx.quadraticCurveTo(200, archH + 18, 400, archH - 8);
    ctx.quadraticCurveTo(600, archH + 18, 800, archH - 26);
    ctx.stroke();
    ctx.fillStyle = gold; ctx.globalAlpha = .85;
    for (let px = 20; px <= 780; px += 22) {
      ctx.beginPath(); ctx.arc(px, 16, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 穹顶上方居中的盛放宝相莲花
    drawDunhuangLotus(ctx, 400, s.marginY + 96, 1.05, lapis, malachite, cinnabar, gold);
    // 左右大幅飞天五彩飘带（石绿 + 朱砂 + 泥金）
    ctx.save();
    ctx.strokeStyle = malachite; ctx.globalAlpha = .24; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(-10, archH + 40); ctx.bezierCurveTo(90, archH + 10, 60, archH + 160, 14, archH + 250); ctx.stroke();
    ctx.strokeStyle = cinnabar; ctx.globalAlpha = .2; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(810, archH + 80); ctx.bezierCurveTo(710, archH + 120, 748, archH + 260, 796, archH + 340); ctx.stroke();
    ctx.strokeStyle = gold; ctx.globalAlpha = .34; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(790, archH + 92); ctx.bezierCurveTo(722, archH + 132, 748, archH + 250, 788, archH + 324); ctx.stroke();
    ctx.restore();
    // 底部满幅朱砂泥金壁画基座带 + 仰莲拱纹
    const baseH = 92;
    ctx.save();
    ctx.fillStyle = cinnabar; ctx.globalAlpha = .92;
    ctx.fillRect(0, height - baseH, 800, baseH);
    ctx.fillStyle = gold; ctx.globalAlpha = .88;
    ctx.fillRect(0, height - baseH, 800, 3);
    ctx.fillRect(0, height - baseH + 8, 800, 1.2);
    // 基座上方仰莲拱瓣
    ctx.strokeStyle = gold; ctx.globalAlpha = .68; ctx.lineWidth = 1.4;
    for (let lx = 16; lx <= 768; lx += 36) {
      ctx.beginPath(); ctx.arc(lx + 18, height - baseH, 15, Math.PI, 0); ctx.stroke();
    }
    // 底部卷次金标
    if (s.showChapter) {
      ctx.fillStyle = '#fdf3dc'; ctx.globalAlpha = .85;
      ctx.font = `12px ${SHARE_FONTS.song}`; ctx.textAlign = 'left';
      ctx.fillText(`莫高第 ${chapterPad} 卷`, g.x, height - 54);
    }
    ctx.restore();
  } else if (s.layout === 'diary') {
    // 拾光日记（大胆拼贴手帐风 / 随性乱中有序）：方格笔记本底 + 歪斜便利贴日期卡 + 歪斜纸胶带 + 歪斜天气小票 + 荧光笔斜涂标题
    // 清晰 24px 方格手帐纸
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .07; ctx.lineWidth = .8;
    for (let gx = 24; gx < 800; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, height); ctx.stroke(); }
    for (let gy = 24; gy < height; gy += 24) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(800, gy); ctx.stroke(); }
    ctx.restore();
    // 左上角歪斜 (-3.5°) 暖黄便利贴日期卡 + 手撕纸胶带
    ctx.save();
    ctx.translate(154, s.marginY + 34); ctx.rotate(-.06);
    ctx.shadowColor = 'rgba(40,30,20,.14)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .14) : '#fff6cf';
    roundShareRect(ctx, -84, -36, 168, 72, 3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = s.accent; ctx.font = '700 32px Georgia, serif';
    ctx.fillText(chapterPad, -68, -22);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .72; ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('MY DIARY', -14, -16);
    ctx.font = `12px ${SHARE_FONTS.kai}`;
    ctx.fillText('今日碎碎念', -14, 2);
    ctx.restore();
    drawWashiTape(ctx, 152, s.marginY - 4, 86, 20, .09, s.accent, .42);
    // 右上角歪斜 (+4.5°) 天气/心情小票贴纸
    ctx.save();
    ctx.translate(648, s.marginY + 42); ctx.rotate(.08);
    ctx.shadowColor = 'rgba(40,30,20,.12)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .1) : '#ffffff';
    roundShareRect(ctx, -78, -30, 156, 60, 6);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .5; ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 3]);
    strokeRoundRect(ctx, -72, -24, 144, 48, 4);
    ctx.setLineDash?.([]);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .62; ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('MOOD & WEATHER', -58, -16);
    // 手绘小太阳 + 小爱心
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .9; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-40, 8, 6.5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(-40 + Math.cos(a) * 9, 8 + Math.sin(a) * 9); ctx.lineTo(-40 + Math.cos(a) * 12, 8 + Math.sin(a) * 12); ctx.stroke();
    }
    ctx.fillStyle = s.accent; ctx.globalAlpha = .82; ctx.font = `13px ${SHARE_FONTS.kai}`;
    ctx.fillText('晴 · 好心情 ♥', -16, 1);
    ctx.restore();
    drawWashiTape(ctx, 700, s.marginY + 12, 62, 16, -.45, '#e89b63', .48);
    // 标题背后随性粗荧光笔斜涂
    if (model.titleLines.length) {
      const hw = Math.min(g.titleWidth, (model.titleLines[0].width || 160) + 28);
      ctx.save(); ctx.translate(g.titleX - 8, g.titleY + g.titleSize * .55); ctx.rotate(-.015);
      ctx.fillStyle = s.accent; ctx.globalAlpha = .22;
      roundShareRect(ctx, 0, 0, hw, g.titleSize * .56, 6);
      ctx.restore();
    }
    // 边缘手绘涂鸦波浪线与小星星
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .45; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let wx = 0; wx <= 96; wx += 4) {
      const wy = footerHeight - 96 + Math.sin(wx / 6) * 4;
      if (!wx) ctx.moveTo(g.x + wx, wy); else ctx.lineTo(g.x + wx, wy);
    }
    ctx.stroke();
    ctx.restore();
    drawStar4(ctx, 738, top + 40, 8, s.accent, .5);
    drawStar4(ctx, 718, top + 66, 5, '#e89b63', .6);
    // 底部歪斜纸胶带贴住落款
    drawWashiTape(ctx, 684, footerHeight - 54, 110, 22, -.05, s.accent, .26);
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
  drawShareBackground(ctx,s,height,resources.background);shareOrnaments(ctx,{...model,renderPage:page},resources);
  const titleInk = s.layout==='cinema' ? readable(s.paper,shareCinemaColor(s)) : s.layout==='dunhuang' ? '#f7e6bf' : readable(s.ink,s.paper);
  const centeredMeta = ['paper', 'dunhuang'].includes(s.layout);
  for(let i=0;i<model.titleLines.length;i++){
    const line=model.titleLines[i], x=g.titleAlign==='center'?g.titleX-g.titleWidth/2:g.titleX;
    drawShareLine(ctx,line,x,g.titleY+i*g.titleSize*1.42,{...s,lineStyle:'none',ink:titleInk},g.titleFont,g.titleSize,g.titleAlign,g.titleWidth,titleInk);
  }
  const drawSmall=(tokens,x,y,size=17,color=titleInk,width=g.width,align='left')=>{
    const lines=wrapShareTokens(ctx,tokens,width,{...s,letter:0,paragraph:0},family,size,0);
    for(let i=0;i<lines.length;i++)drawShareLine(ctx,lines[i],x,y+i*size*1.5,{...s,lineStyle:'none'},family,size,align,width,color);
  };
  const metaX = ['journal', 'archive', 'cat', 'butterfly', 'diary'].includes(s.layout) ? g.titleX : g.x;
  const metaW = ['journal', 'archive', 'cat', 'butterfly', 'diary'].includes(s.layout) ? g.titleWidth : g.width;
  drawSmall(model.metaTokens,metaX,model.metaY,14,titleInk,metaW,centeredMeta?'center':'left');
  let nameX = ['archive', 'cat', 'butterfly', 'diary'].includes(s.layout) ? g.titleX : g.x;
  if(model.hasAvatar && resources.avatar){ctx.save();ctx.beginPath();ctx.arc(nameX+14,model.nameY+14,14,0,Math.PI*2);ctx.clip();ctx.drawImage(resources.avatar,nameX,model.nameY,28,28);ctx.restore();nameX+=40;}
  drawSmall(model.name,nameX,model.nameY+4,16,titleInk,g.width-(nameX-g.x),centeredMeta&&!model.hasAvatar?'center':'left');
  const bodyInk = readable(s.ink,s.paper);
  for(const line of model.pages[page] ?? [])drawShareLine(ctx,line,g.x,line.y,s,family,s.size,s.align,g.width,bodyInk);
  const useG = ['journal', 'archive', 'cat', 'butterfly', 'dunhuang', 'diary'].includes(s.layout);
  const footerOffset = s.layout==='landscape' ? 64 : s.layout==='archive' ? 52 : s.layout==='cat' ? 52 : s.layout==='dunhuang' ? 54 : s.layout==='butterfly' ? 54 : s.layout==='diary' ? 54 : 45;
  const footerY=height-footerOffset-model.footerExtra;
  const footerX = useG ? g.x : s.marginX;
  const footerRight = useG ? (800-g.x-g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
  const creditColor = s.layout==='dunhuang' ? '#f7e6bf' : s.accent;
  const creditAlign = ['paper','dunhuang'].includes(s.layout) ? 'center' : 'left';
  if(s.layout==='notebook'){ctx.save();ctx.translate(0,footerY);ctx.rotate(-.012);}
  drawSmall(model.credit,footerX,s.layout==='notebook'?0:footerY,13,creditColor,Math.max(120,footerWidth),creditAlign);
  if(s.layout==='notebook')ctx.restore();
  if(s.showPage && s.layout!=='archive'){
    ctx.font='13px system-ui';ctx.fillStyle=s.layout==='dunhuang'?'#f7e6bf':bodyInk;ctx.textAlign='right';
    const pageRightX = useG ? g.x + g.width : 800 - s.marginX;
    ctx.fillText(`${page+1} / ${model.pages.length}`,pageRightX,s.layout==='notebook'?s.marginY+44:footerY);
    ctx.textAlign='left';
  }
  return {width:canvas.width,height:canvas.height};
}
