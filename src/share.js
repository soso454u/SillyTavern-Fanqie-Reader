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
const chapterInOrnament = layout => ['journal', 'archive', 'diary', 'dunhuang'].includes(layout);

export function shareGeometry(s) {
  const x = s.marginX, width = shareWidth - x * 2;
  const variants = {
    paper: { x, width, titleX: 400, titleWidth: width, titleY: s.marginY + 40, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 54, footer: 80 },
    journal: { x: x + 140, width: width - 140, titleX: x + 140, titleWidth: width - 140, titleY: s.marginY + 39, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 70, footer: 84 },
    cinema: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 118, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.system, gap: 66, footer: 88 },
    landscape: { x: x + 24, width: width - 48, titleX: x + 24, titleWidth: width - 48, titleY: s.marginY + 44, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 60, footer: 102 },
    notebook: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 36, titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 50, footer: 90 },
    archive: { x: x + 46, width: width - 92, titleX: x + 46, titleWidth: width - 92, titleY: s.marginY + 102, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 52, footer: 114 },
    cat: { x: x + 26, width: width - 52, titleX: 400, titleWidth: width - 72, titleY: s.marginY + 74, titleSize: 33, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 56, footer: 106 },
    butterfly: { x: x + 26, width: width - 52, titleX: x + 26, titleWidth: width - 156, titleY: s.marginY + 46, titleSize: 35, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 60, footer: 108 },
    dunhuang: { x: x + 28, width: width - 56, titleX: 400, titleWidth: width - 80, titleY: s.marginY + 86, titleSize: 35, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 60, footer: 114 },
    diary: { x: x + 36, width: width - 56, titleX: x + 36, titleWidth: width - 56, titleY: s.marginY + 76, titleSize: 32, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 50, footer: 92 },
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
  const titleLetter = s.layout === 'dunhuang' ? 2.5 : 1;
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
  const framedNew = ['archive', 'cat', 'butterfly', 'dunhuang', 'diary'].includes(s.layout);
  const footerX = s.layout === 'journal' || framedNew ? g.x : s.marginX;
  const footerRight = framedNew ? (800 - g.x - g.width) : s.marginX;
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
  const basePaper = s.paper;
  ctx.fillStyle = basePaper; ctx.fillRect(0, 0, 800, height);
  const clipToCard = ['archive', 'cat'].includes(s.layout);
  if (image && !clipToCard) {
    ctx.save(); ctx.globalAlpha = s.bgOpacity * (1 - s.fade); ctx.filter = `blur(${s.blur}px)`;
    sharePhoto(ctx, image, 0, 0, 800, height, s.fit, s.posX, s.posY); ctx.restore();
  }
  if (!clipToCard) {
    ctx.save(); ctx.fillStyle = s.overlay; ctx.globalAlpha = image ? s.overlayOpacity : 0; ctx.fillRect(0,0,800,height); ctx.restore();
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
function drawCatPaw(ctx, cx, cy, scale, angle, color, alpha = .22) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.fillStyle = color; ctx.globalAlpha = alpha;
  // 肉垫主掌心
  ctx.beginPath(); ctx.ellipse(0, 4, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  // 三颗小指垫
  for (const [tx, ty, rot] of [[-9, -6, -.35], [0, -9, 0], [9, -6, .35]]) {
    ctx.beginPath(); ctx.ellipse(tx, ty, 3.6, 4.8, rot, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawPeekingCat(ctx, cx, edgeY, furColor, lineColor, blushColor, stripeColor) {
  ctx.save(); ctx.translate(cx, edgeY);
  // 头部轮廓（探出卡片上缘的圆润小猫）
  ctx.fillStyle = furColor; ctx.strokeStyle = lineColor; ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-42, 2);
  ctx.bezierCurveTo(-44, -22, -34, -36, -24, -40);
  // 左耳
  ctx.lineTo(-30, -64);
  ctx.quadraticCurveTo(-28, -70, -21, -66);
  ctx.lineTo(-8, -48);
  // 头顶弧线
  ctx.quadraticCurveTo(0, -51, 8, -48);
  // 右耳
  ctx.lineTo(21, -66);
  ctx.quadraticCurveTo(28, -70, 30, -64);
  ctx.lineTo(24, -40);
  ctx.bezierCurveTo(34, -36, 44, -22, 42, 2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 粉色内耳
  ctx.fillStyle = blushColor; ctx.globalAlpha = .72;
  ctx.beginPath(); ctx.moveTo(-24, -44); ctx.lineTo(-26, -60); ctx.lineTo(-13, -48); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -44); ctx.lineTo(26, -60); ctx.lineTo(13, -48); ctx.closePath(); ctx.fill();
  // 额头三道温柔虎斑
  ctx.globalAlpha = .55; ctx.strokeStyle = stripeColor; ctx.lineWidth = 2;
  for (const [sx, len] of [[-7, 9], [0, 12], [7, 9]]) {
    ctx.beginPath(); ctx.moveTo(sx, -48); ctx.lineTo(sx * .85, -48 + len); ctx.stroke();
  }
  // 弯弯笑眼
  ctx.globalAlpha = .88; ctx.strokeStyle = lineColor; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-15, -24, 5.5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.beginPath(); ctx.arc(15, -24, 5.5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  // 腮红
  ctx.fillStyle = blushColor; ctx.globalAlpha = .58;
  ctx.beginPath(); ctx.ellipse(-25, -16, 6.5, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(25, -16, 6.5, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  // 粉红小鼻与 ω 嘴
  ctx.globalAlpha = .95; ctx.fillStyle = blushColor;
  ctx.beginPath(); ctx.moveTo(-3.2, -18); ctx.lineTo(3.2, -18); ctx.lineTo(0, -14.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = lineColor; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(-3.5, -12, 3.5, 0, Math.PI * .9); ctx.stroke();
  ctx.beginPath(); ctx.arc(3.5, -12, 3.5, Math.PI * .1, Math.PI); ctx.stroke();
  // 两侧细胡须
  ctx.globalAlpha = .58; ctx.lineWidth = 1.25;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 32, -21); ctx.lineTo(dir * 52, -24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 34, -15); ctx.lineTo(dir * 54, -15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 32, -9); ctx.lineTo(dir * 50, -6); ctx.stroke();
  }
  // 搭在卡片上沿的两只圆润小猫爪
  ctx.globalAlpha = 1; ctx.fillStyle = furColor; ctx.strokeStyle = lineColor; ctx.lineWidth = 2;
  for (const px of [-54, 54]) {
    ctx.beginPath(); ctx.ellipse(px, 2, 13, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(px - 4, 3); ctx.lineTo(px - 4, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + 4, 3); ctx.lineTo(px + 4, 10); ctx.stroke();
    ctx.lineWidth = 2;
  }
  ctx.restore();
}
function drawButterfly(ctx, cx, cy, scale, angle, wingMain, wingSoft, inkColor, alpha = .88) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  // 左右对称绘翼
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1);
    // 上翅
    ctx.globalAlpha = alpha * .26; ctx.fillStyle = wingMain;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.bezierCurveTo(18, -36, 54, -44, 58, -16);
    ctx.bezierCurveTo(60, 2, 34, 12, 4, 4);
    ctx.closePath(); ctx.fill();
    // 上翅内层柔色光晕
    ctx.globalAlpha = alpha * .22; ctx.fillStyle = wingSoft;
    ctx.beginPath();
    ctx.moveTo(6, -3);
    ctx.bezierCurveTo(18, -24, 42, -28, 44, -12);
    ctx.bezierCurveTo(45, -1, 26, 6, 6, 2);
    ctx.closePath(); ctx.fill();
    // 上翅细线勾边与翅脉
    ctx.globalAlpha = alpha * .78; ctx.strokeStyle = wingMain; ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.bezierCurveTo(18, -36, 54, -44, 58, -16);
    ctx.bezierCurveTo(60, 2, 34, 12, 4, 4);
    ctx.stroke();
    ctx.globalAlpha = alpha * .36; ctx.lineWidth = .75;
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(28, -22, 49, -20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(28, -6, 46, -4); ctx.stroke();
    // 下翅
    ctx.globalAlpha = alpha * .22; ctx.fillStyle = wingSoft;
    ctx.beginPath();
    ctx.moveTo(3, 4);
    ctx.bezierCurveTo(32, 6, 44, 24, 30, 36);
    ctx.bezierCurveTo(18, 44, 6, 28, 2, 10);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha * .74; ctx.strokeStyle = wingMain; ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.globalAlpha = alpha * .35; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.moveTo(4, 7); ctx.quadraticCurveTo(20, 18, 26, 29); ctx.stroke();
    // 翅端星点斑纹
    ctx.globalAlpha = alpha * .55; ctx.fillStyle = wingMain;
    ctx.beginPath(); ctx.arc(46, -15, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 26, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 蝶身与触须
  ctx.globalAlpha = alpha * .86; ctx.fillStyle = inkColor;
  ctx.beginPath(); ctx.ellipse(0, 3, 2.3, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = inkColor; ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 1, -10);
    ctx.quadraticCurveTo(side * 8, -24, side * 15, -26);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 15.5, -26, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawDunhuangLotus(ctx, cx, cy, scale, lapis, malachite, cinnabar, gold) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  // 外层石绿莲瓣
  for (const ang of [-1.15, -.68, -.24, .24, .68, 1.15]) {
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = malachite; ctx.globalAlpha = .78;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-11, -16, -8, -32, 0, -40);
    ctx.bezierCurveTo(8, -32, 11, -16, 0, 0);
    ctx.fill();
    ctx.strokeStyle = gold; ctx.globalAlpha = .85; ctx.lineWidth = .9; ctx.stroke();
    ctx.restore();
  }
  // 中层石青莲瓣
  for (const ang of [-.86, -.43, 0, .43, .86]) {
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = lapis; ctx.globalAlpha = .86;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-9, -13, -7, -26, 0, -33);
    ctx.bezierCurveTo(7, -26, 9, -13, 0, 0);
    ctx.fill();
    ctx.strokeStyle = gold; ctx.globalAlpha = .9; ctx.lineWidth = .9; ctx.stroke();
    ctx.restore();
  }
  // 内层朱砂宝相花瓣
  for (const ang of [-.52, 0, .52]) {
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = cinnabar; ctx.globalAlpha = .9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-7, -9, -5, -18, 0, -23);
    ctx.bezierCurveTo(5, -18, 7, -9, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  // 泥金莲蓬花蕊
  ctx.fillStyle = gold; ctx.globalAlpha = .96;
  ctx.beginPath(); ctx.arc(0, -3, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cinnabar; ctx.globalAlpha = .9;
  ctx.beginPath(); ctx.arc(0, -3, 2.8, 0, Math.PI * 2); ctx.fill();
  // 两侧忍冬卷草云纹
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1);
    ctx.strokeStyle = gold; ctx.globalAlpha = .82; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(28, -4);
    ctx.bezierCurveTo(52, -16, 74, -14, 92, -4);
    ctx.bezierCurveTo(106, 4, 122, -10, 138, -4);
    ctx.stroke();
    ctx.strokeStyle = lapis; ctx.globalAlpha = .65; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(46, -4);
    ctx.quadraticCurveTo(60, 8, 78, -3);
    ctx.stroke();
    ctx.fillStyle = cinnabar; ctx.globalAlpha = .72;
    ctx.beginPath(); ctx.arc(92, -4, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(140, -4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawDiaryWeatherIcons(ctx, x, y, ink, accent) {
  ctx.save(); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1.2;
  // 四个手帐天气小图标：晴 / 云 / 雨 / 月，圈出第一个表示今日天气
  const gap = 28;
  // 1. 晴天（被强调色轻圈）
  ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = .75; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, 10.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 6.2, y + Math.sin(a) * 6.2); ctx.lineTo(x + Math.cos(a) * 8.2, y + Math.sin(a) * 8.2); ctx.stroke();
  }
  ctx.restore();
  // 2. 多云
  ctx.save(); ctx.globalAlpha = .38;
  const cx = x + gap;
  ctx.beginPath();
  ctx.arc(cx - 3.5, y + 1, 3.6, Math.PI * .5, Math.PI * 1.5);
  ctx.arc(cx + .5, y - 1.8, 4.4, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(cx + 4.8, y + 1, 3.2, Math.PI * 1.5, Math.PI * .5);
  ctx.closePath(); ctx.stroke();
  ctx.restore();
  // 3. 小雨
  ctx.save(); ctx.globalAlpha = .38;
  const rx = x + gap * 2;
  ctx.beginPath(); ctx.arc(rx, y - 2, 4.5, Math.PI, 0); ctx.stroke();
  for (const dx of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(rx + dx, y + 1.5); ctx.lineTo(rx + dx - 1, y + 5.5); ctx.stroke(); }
  ctx.restore();
  // 4. 弯月
  ctx.save(); ctx.globalAlpha = .38;
  const mx = x + gap * 3;
  ctx.beginPath(); ctx.arc(mx, y, 5.2, .35 * Math.PI, 1.65 * Math.PI);
  ctx.quadraticCurveTo(mx - 1.5, y, mx + 2.4, y + 4.6); ctx.stroke();
  ctx.restore();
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
    // 档案书签：切角书签造型、顶部黄铜穿孔与丝绳、图书档案索引栏、复古归档椭圆形印章
    const mat = mixHex(s.paper, s.ink, isDarkSurface(s.paper) ? .26 : .15);
    ctx.fillStyle = mat; ctx.fillRect(0, 0, 800, height);
    const bx = 54, by = 24, bw = 692, bh = height - 48, cut = 46;
    const bookmarkPath = () => {
      ctx.beginPath();
      ctx.moveTo(bx + cut, by);
      ctx.lineTo(bx + bw - cut, by);
      ctx.lineTo(bx + bw, by + cut);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx, by + cut);
      ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = isDarkSurface(s.paper) ? 'rgba(0,0,0,.45)' : 'rgba(30,22,14,.18)';
    ctx.shadowBlur = 22; ctx.shadowOffsetY = 7;
    ctx.fillStyle = s.paper; bookmarkPath(); ctx.fill();
    ctx.restore();
    if (resources.background) {
      ctx.save(); bookmarkPath(); ctx.clip();
      ctx.globalAlpha = s.bgOpacity * (1 - s.fade); ctx.filter = `blur(${s.blur}px)`;
      sharePhoto(ctx, resources.background, bx, by, bw, bh, s.fit, s.posX, s.posY);
      ctx.filter = 'none'; ctx.fillStyle = s.overlay; ctx.globalAlpha = s.overlayOpacity; ctx.fillRect(bx, by, bw, bh);
      ctx.restore();
    }
    // 顶部书签丝绳与黄铜穿孔
    ctx.save();
    ctx.strokeStyle = mixHex(s.accent, '#8c6b3f', .5); ctx.globalAlpha = .72; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(395, 0); ctx.quadraticCurveTo(394, 30, 398, 56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(405, 0); ctx.quadraticCurveTo(406, 30, 402, 56); ctx.stroke();
    ctx.fillStyle = '#c5a264'; ctx.globalAlpha = .92;
    ctx.beginPath(); ctx.arc(400, 62, 13.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mat; ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(400, 62, 7.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .25; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(400, 62, 13.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // 书签内细框
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .22; ctx.lineWidth = 1;
    ctx.strokeRect(bx + 18, by + 68, bw - 36, bh - 86);
    ctx.restore();
    // 顶部档案索引表头
    const ty = by + 68, th = 48, tx = bx + 18, tw = bw - 36;
    ctx.save();
    ctx.fillStyle = s.ink; ctx.globalAlpha = .04; ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .26; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx, ty + th); ctx.lineTo(tx + tw, ty + th); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + tw * .34, ty); ctx.lineTo(tx + tw * .34, ty + th); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx + tw * .72, ty); ctx.lineTo(tx + tw * .72, ty + th); ctx.stroke();
    ctx.fillStyle = s.ink; ctx.globalAlpha = .48; ctx.font = '9px system-ui, sans-serif';
    ctx.fillText('ARCHIVE NO.', tx + 14, ty + 9);
    ctx.fillText('CATALOG', tx + tw * .34 + 14, ty + 9);
    ctx.fillText('FOLIO', tx + tw * .72 + 14, ty + 9);
    ctx.globalAlpha = .82; ctx.font = '12px Georgia, serif';
    ctx.fillText(s.showChapter ? `ARC-${chapterPad}` : 'ARC-EXCERPT', tx + 14, ty + 25);
    ctx.fillText('藏书摘录档案', tx + tw * .34 + 14, ty + 24);
    ctx.fillText(s.showPage ? `P. ${String(pageIdx).padStart(2, '0')} / ${String(model.pages.length).padStart(2, '0')}` : 'ARCHIVED', tx + tw * .72 + 14, ty + 25);
    ctx.restore();
    // 左侧轻孔虚线
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .14; ctx.lineWidth = 1;
    if (ctx.setLineDash) ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.moveTo(g.x - 16, ty + th + 12); ctx.lineTo(g.x - 16, footerHeight - 86); ctx.stroke();
    ctx.restore();
    shareRule(ctx, g.x, top - 22, g.width, s.ink, .16, .8);
    shareRule(ctx, tx, footerHeight - 84, tw, s.ink, .22, .8);
    // 右下角复古归档印章
    ctx.save();
    ctx.translate(bx + bw - 88, footerHeight - 118); ctx.rotate(-.18);
    ctx.strokeStyle = '#a33c2e'; ctx.globalAlpha = .36; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 21, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = .8;
    ctx.beginPath(); ctx.ellipse(0, 0, 35, 16, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#a33c2e'; ctx.font = '10px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('ARCHIVED', 0, -5);
    ctx.restore();
  } else if (s.layout === 'cat') {
    // 软萌小猫：柔粉/奶杏外衬 + 探出头的小猫与小爪 + 虚线手账圆角内卡 + 小脚印与卷猫尾
    const mat = mixHex(s.paper, s.accent, isDarkSurface(s.paper) ? .16 : .14);
    ctx.fillStyle = mat; ctx.fillRect(0, 0, 800, height);
    const cx = 34, cy = 84, cw = 732, ch = height - 116;
    ctx.save();
    ctx.shadowColor = isDarkSurface(s.paper) ? 'rgba(0,0,0,.38)' : 'rgba(90,62,48,.12)';
    ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.fillStyle = s.paper; roundShareRect(ctx, cx, cy, cw, ch, 22);
    ctx.restore();
    if (resources.background) {
      ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, 22); else ctx.rect(cx, cy, cw, ch); ctx.clip();
      ctx.globalAlpha = s.bgOpacity * (1 - s.fade); ctx.filter = `blur(${s.blur}px)`;
      sharePhoto(ctx, resources.background, cx, cy, cw, ch, s.fit, s.posX, s.posY);
      ctx.filter = 'none'; ctx.fillStyle = s.overlay; ctx.globalAlpha = s.overlayOpacity; ctx.fillRect(cx, cy, cw, ch);
      ctx.restore();
    }
    // 内层柔和虚线缝边
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .34; ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 5]);
    strokeRoundRect(ctx, cx + 12, cy + 12, cw - 24, ch - 24, 15);
    ctx.restore();
    // 趴在卡片顶部的可爱小猫
    const fur = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .14) : mixHex(s.paper, '#fffdf9', .6);
    const lineC = isDarkSurface(s.paper) ? s.ink : mixHex(s.ink, '#5a3d2e', .5);
    drawPeekingCat(ctx, 400, cy, fur, lineC, '#f2b2ae', s.accent);
    // 标题下方柔和波点分割线
    shareRule(ctx, 310, top - 28, 72, s.accent, .36, 1);
    drawCatPaw(ctx, 400, top - 28, .62, 0, s.accent, .55);
    shareRule(ctx, 418, top - 28, 72, s.accent, .36, 1);
    // 右下角俏皮小猫脚印轨迹
    drawCatPaw(ctx, 686, footerHeight - 134, .82, -.28, s.accent, .2);
    drawCatPaw(ctx, 712, footerHeight - 104, .74, .18, s.accent, .16);
    drawCatPaw(ctx, 676, footerHeight - 84, .65, -.15, s.accent, .14);
    shareRule(ctx, g.x, footerHeight - 86, g.width, s.accent, .22, 1);
  } else if (s.layout === 'butterfly') {
    // 蝶栖书页：植物图鉴内凹花角框 + 精细贝塞尔展翅蝴蝶 + 虚线飞舞轨迹与微光星点
    const fx = 30, fy = 30, fw = 740, fh = height - 60, cr = 20;
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .34; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(fx + cr, fy);
    ctx.lineTo(fx + fw - cr, fy);
    ctx.arc(fx + fw, fy, cr, Math.PI, Math.PI * .5, true);
    ctx.lineTo(fx + fw, fy + fh - cr);
    ctx.arc(fx + fw, fy + fh, cr, Math.PI * 1.5, Math.PI, true);
    ctx.lineTo(fx + cr, fy + fh);
    ctx.arc(fx, fy + fh, cr, 0, Math.PI * 1.5, true);
    ctx.lineTo(fx, fy + cr);
    ctx.arc(fx, fy, cr, Math.PI * .5, 0, true);
    ctx.closePath(); ctx.stroke();
    ctx.restore();
    // 飞舞虚线轨迹
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .24; ctx.lineWidth = 1;
    if (ctx.setLineDash) ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(540, top - 16);
    ctx.bezierCurveTo(600, top - 34, 646, s.marginY + 120, 660, s.marginY + 86);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(116, footerHeight - 108);
    ctx.bezierCurveTo(160, footerHeight - 124, 198, footerHeight - 92, 240, footerHeight - 100);
    ctx.stroke();
    ctx.restore();
    // 右上主蝴蝶 + 左下轻盈小蝶
    const wingSoft = mixHex(s.accent, isDarkSurface(s.paper) ? '#d8c8f0' : '#a995cf', .45);
    drawButterfly(ctx, 666, s.marginY + 68, 1.02, -.32, s.accent, wingSoft, s.ink, .9);
    drawButterfly(ctx, 110, footerHeight - 116, .54, .42, s.accent, wingSoft, s.ink, .78);
    // 散落细微星点
    drawStar4(ctx, 594, s.marginY + 34, 5.5, s.accent, .48);
    drawStar4(ctx, 718, s.marginY + 124, 4, s.accent, .36);
    drawStar4(ctx, 166, footerHeight - 126, 4.5, s.accent, .4);
    shareRule(ctx, g.x, top - 26, g.width, s.accent, .24, .85);
    shareRule(ctx, g.x, footerHeight - 82, g.width, s.accent, .22, .85);
  } else if (s.layout === 'dunhuang') {
    // 敦煌遗韵：石青/石绿/朱砂/泥金矿物彩 + 联珠双边 + 宝相莲花顶饰 + 飞天飘带 + 仰莲底纹
    const lapis = '#2c586e', malachite = '#3e7366', cinnabar = '#b3452d', gold = '#c49442';
    // 轻透飞天飘带（左右流动弧线，不遮正文）
    ctx.save();
    ctx.strokeStyle = malachite; ctx.globalAlpha = .15; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(46, s.marginY + 60); ctx.bezierCurveTo(140, s.marginY + 12, 180, s.marginY + 100, 260, s.marginY + 58); ctx.stroke();
    ctx.strokeStyle = cinnabar; ctx.globalAlpha = .13; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(540, footerHeight - 140); ctx.bezierCurveTo(620, footerHeight - 180, 680, footerHeight - 105, 754, footerHeight - 146); ctx.stroke();
    ctx.strokeStyle = lapis; ctx.globalAlpha = .12; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(46, footerHeight - 130); ctx.bezierCurveTo(120, footerHeight - 96, 180, footerHeight - 160, 250, footerHeight - 122); ctx.stroke();
    ctx.restore();
    // 外朱砂框 + 内泥金石青框
    ctx.save();
    ctx.strokeStyle = cinnabar; ctx.globalAlpha = .68; ctx.lineWidth = 2.2;
    ctx.strokeRect(26, 26, 748, height - 52);
    ctx.strokeStyle = lapis; ctx.globalAlpha = .58; ctx.lineWidth = 1;
    ctx.strokeRect(36, 36, 728, height - 72);
    ctx.strokeStyle = gold; ctx.globalAlpha = .65; ctx.lineWidth = .8;
    ctx.strokeRect(41, 41, 718, height - 82);
    ctx.restore();
    // 上下联珠纹（敦煌经典珠点边）
    ctx.save(); ctx.fillStyle = gold; ctx.globalAlpha = .72;
    for (let px = 52; px <= 748; px += 18) {
      ctx.beginPath(); ctx.arc(px, 31, 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px, height - 31, 2.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 顶部居中敦煌宝相莲花与卷草
    drawDunhuangLotus(ctx, 400, s.marginY + 46, .92, lapis, malachite, cinnabar, gold);
    // 标题下方石青泥金分隔与卷次
    const divY = top - 28;
    shareRule(ctx, g.x, divY, (g.width - 110) / 2, gold, .58, 1);
    shareRule(ctx, 400 + 55, divY, (g.width - 110) / 2, gold, .58, 1);
    ctx.save(); ctx.fillStyle = cinnabar; ctx.globalAlpha = .88;
    ctx.font = `12px ${SHARE_FONTS.song}`; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `第 ${chapterPad} 卷` : '敦 煌 遗 韵', 400, divY - 7);
    ctx.restore();
    // 底部仰莲小花边
    ctx.save(); ctx.strokeStyle = malachite; ctx.globalAlpha = .45; ctx.lineWidth = 1;
    const fy = footerHeight - 86;
    shareRule(ctx, 41, fy, 718, gold, .55, .9);
    for (let lx = 58; lx <= 734; lx += 28) {
      ctx.beginPath(); ctx.arc(lx + 14, fy, 11, Math.PI, 0); ctx.stroke();
    }
    ctx.restore();
  } else if (s.layout === 'diary') {
    // 拾光日记：5mm 手帐点阵纸 + 左侧装订缝线 + 日期天气眉栏 + 荧光笔标题底色
    ctx.save(); ctx.fillStyle = s.ink; ctx.globalAlpha = .13;
    for (let dy = 38; dy < height - 36; dy += 22) {
      for (let dx = 66; dx < 764; dx += 22) {
        ctx.beginPath(); ctx.arc(dx, dy, .85, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    // 左侧装订线与小书脊
    ctx.save();
    ctx.fillStyle = s.ink; ctx.globalAlpha = .035; ctx.fillRect(0, 0, 44, height);
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .28; ctx.lineWidth = 1;
    if (ctx.setLineDash) ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(44, 24); ctx.lineTo(44, height - 24); ctx.stroke();
    ctx.restore();
    // 顶部日记眉栏：左侧大号篇次/日期 + 右侧天气心情图标
    const hy = s.marginY + 6;
    ctx.save();
    ctx.fillStyle = s.accent; ctx.globalAlpha = .9;
    ctx.font = '300 38px Georgia, serif';
    ctx.fillText(s.showChapter ? chapterPad : '01', g.x, hy);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .52; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('DAILY JOURNAL', g.x + 56, hy + 8);
    ctx.globalAlpha = .72; ctx.font = `12px ${SHARE_FONTS.kai}`;
    ctx.fillText('拾光手记', g.x + 56, hy + 24);
    ctx.restore();
    drawDiaryWeatherIcons(ctx, g.x + g.width - 96, hy + 20, s.ink, s.accent);
    shareRule(ctx, g.x, hy + 48, g.width, s.ink, .2, 1);
    // 标题后柔和荧光笔横涂
    if (model.titleLines.length) {
      const firstLine = model.titleLines[0];
      const hw = Math.min(g.titleWidth, (firstLine.width || 160) + 14);
      ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .14;
      roundShareRect(ctx, g.titleX - 6, g.titleY + g.titleSize * .56, hw, g.titleSize * .52, 4);
      ctx.restore();
    }
    // 底部虚线落款线与小星点
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .18; ctx.lineWidth = 1;
    if (ctx.setLineDash) ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(g.x, footerHeight - 76); ctx.lineTo(g.x + g.width, footerHeight - 76); ctx.stroke();
    ctx.restore();
    drawStar4(ctx, g.x + g.width - 6, footerHeight - 76, 5, s.accent, .55);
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
  const titleInk = s.layout==='cinema' ? readable(s.paper,shareCinemaColor(s)) : readable(s.ink,s.paper);
  const centeredMeta = ['paper', 'cat', 'dunhuang'].includes(s.layout);
  for(let i=0;i<model.titleLines.length;i++){
    const line=model.titleLines[i], x=g.titleAlign==='center'?g.titleX-g.titleWidth/2:g.titleX;
    drawShareLine(ctx,line,x,g.titleY+i*g.titleSize*1.45,{...s,lineStyle:'none',ink:titleInk},g.titleFont,g.titleSize,g.titleAlign,g.titleWidth,titleInk);
  }
  const drawSmall=(tokens,x,y,size=17,color=titleInk,width=g.width,align='left')=>{
    const lines=wrapShareTokens(ctx,tokens,width,{...s,letter:0,paragraph:0},family,size,0);
    for(let i=0;i<lines.length;i++)drawShareLine(ctx,lines[i],x,y+i*size*1.5,{...s,lineStyle:'none'},family,size,align,width,color);
  };
  const metaX = ['journal', 'archive', 'butterfly', 'diary'].includes(s.layout) ? g.titleX : g.x;
  const metaW = ['journal', 'archive', 'butterfly', 'diary'].includes(s.layout) ? g.titleWidth : g.width;
  drawSmall(model.metaTokens,metaX,model.metaY,14,titleInk,metaW,centeredMeta?'center':'left');
  let nameX = ['archive', 'butterfly', 'diary'].includes(s.layout) ? g.titleX : g.x;
  if(model.hasAvatar && resources.avatar){ctx.save();ctx.beginPath();ctx.arc(nameX+14,model.nameY+14,14,0,Math.PI*2);ctx.clip();ctx.drawImage(resources.avatar,nameX,model.nameY,28,28);ctx.restore();nameX+=40;}
  drawSmall(model.name,nameX,model.nameY+4,16,titleInk,g.width-(nameX-g.x),centeredMeta&&!model.hasAvatar?'center':'left');
  const bodyInk = readable(s.ink,s.paper);
  for(const line of model.pages[page] ?? [])drawShareLine(ctx,line,g.x,line.y,s,family,s.size,s.align,g.width,bodyInk);
  const framedNew = ['archive', 'cat', 'butterfly', 'dunhuang', 'diary'].includes(s.layout);
  const footerOffset = s.layout==='landscape' ? 64 : s.layout==='archive' ? 66 : s.layout==='cat' ? 66 : s.layout==='dunhuang' ? 66 : s.layout==='butterfly' ? 62 : s.layout==='diary' ? 56 : 45;
  const footerY=height-footerOffset-model.footerExtra;
  const footerX = s.layout==='journal' || framedNew ? g.x : s.marginX;
  const footerRight = framedNew ? (800-g.x-g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
  const creditAlign = ['paper','cat','dunhuang'].includes(s.layout) ? 'center' : 'left';
  if(s.layout==='notebook'){ctx.save();ctx.translate(0,footerY);ctx.rotate(-.012);}
  drawSmall(model.credit,footerX,s.layout==='notebook'?0:footerY,13,s.accent,Math.max(120,footerWidth),creditAlign);
  if(s.layout==='notebook')ctx.restore();
  if(s.showPage && s.layout!=='archive'){
    ctx.font='13px system-ui';ctx.fillStyle=bodyInk;ctx.textAlign='right';
    const pageRightX = framedNew ? g.x + g.width : 800 - s.marginX;
    const pageLabel = `${page+1} / ${model.pages.length}`;
    ctx.fillText(pageLabel,pageRightX,s.layout==='notebook'?s.marginY+44:footerY);
    ctx.textAlign='left';
  }
  return {width:canvas.width,height:canvas.height};
}
