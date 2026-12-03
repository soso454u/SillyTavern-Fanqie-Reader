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
const chapterInOrnament = layout => ['journal', 'archive', 'cat', 'diary', 'dunhuang', 'starlight', 'chiikawa', 'christmas'].includes(layout);
const midInterludeHeight = layout => layout === 'chiikawa' ? 148 : layout === 'christmas' ? 156 : 0;

export function shareGeometry(s) {
  const x = s.marginX, width = shareWidth - x * 2;
  const variants = {
    paper: { x, width, titleX: 400, titleWidth: width, titleY: s.marginY + 40, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 54, footer: 80 },
    journal: { x: x + 140, width: width - 140, titleX: x + 140, titleWidth: width - 140, titleY: s.marginY + 39, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 70, footer: 84 },
    cinema: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 118, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.system, gap: 66, footer: 88 },
    landscape: { x: x + 24, width: width - 48, titleX: x + 24, titleWidth: width - 48, titleY: s.marginY + 44, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 60, footer: 102 },
    notebook: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 36, titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 50, footer: 90 },
    archive: { x: Math.max(138, x + 68), width: shareWidth - Math.max(138, x + 68) - Math.max(44, x - 20), titleX: Math.max(138, x + 68), titleWidth: shareWidth - Math.max(138, x + 68) - Math.max(44, x - 20) - 120, titleY: s.marginY + 86, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 48, footer: 86 },
    cat: { x: x + 12, width: width - 24, titleX: x + 12, titleWidth: width - 140, titleY: s.marginY + 52, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 58, footer: 210 },
    butterfly: { x: x + 20, width: width - 56, titleX: x + 20, titleWidth: width - 210, titleY: s.marginY + 52, titleSize: 40, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 64, footer: 112 },
    dunhuang: { x: x + 20, width: width - 40, titleX: 400, titleWidth: width - 100, titleY: s.marginY + 122, titleSize: 36, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 72, footer: 120 },
    diary: { x: x + 14, width: width - 28, titleX: x + 14, titleWidth: width - 28, titleY: s.marginY + 114, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 46, footer: 98 },
    // 蓝梦兔影：顶部星尘兔影视觉区 + 中部居中白字正文 + 底部书名落款（参考梦幻深蓝书签）
    starlight: { x: x + 16, width: width - 32, titleX: 400, titleWidth: width - 48, titleY: s.marginY + 40, titleSize: 24, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 44, footer: 162 },
    // 吉伊小可爱：顶部小可爱挥手 + 上半正文 + 中段吉伊伙伴插画带 + 下半正文
    chiikawa: { x: x + 16, width: width - 32, titleX: x + 128, titleWidth: width - 160, titleY: s.marginY + 46, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 52, footer: 84 },
    // 圣诞童话：顶部松林星灯雪夜 + 上半正文 + 中段圣诞老人/圣诞树/小麋鹿雪坡插画带 + 下半正文
    christmas: { x: x + 16, width: width - 32, titleX: 400, titleWidth: width - 64, titleY: s.marginY + 44, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 64, footer: 88 },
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
  const rawTitle = s.layout === 'starlight' && (s.title || content.title) ? `《${s.title || content.title}》` : (s.title || content.title);
  const title = s.showTitle ? privateTokens(rawTitle, metaPeople, true) : [];
  let name = nameVisible ? privateHeader(speaker, people) : [];
  const labelKey=tokens=>tokens.map(t=>t.mask?`[anonymous:${t.mask.index}]`:t.value).join('');
  if(name.length && title.length && labelKey(name)===labelKey(title))name=[];
  const credit = s.showCredit ? privateTokens(s.signature || 'SELENE · 故事摘记', metaPeople, true) : [];
  const titleLetter = s.layout === 'dunhuang' ? 3 : s.layout === 'butterfly' ? 2 : s.layout === 'starlight' ? 2 : 1;
  const titleLines = title.length ? wrapShareTokens(ctx, title, g.titleWidth, { ...s, leading: 1.42, letter: titleLetter, paragraph: 0 }, g.titleFont, g.titleSize, 0) : [];
  const metadata = [s.showChapter && !chapterInOrnament(s.layout) ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  const metaY = titleLines.length ? g.titleY + titleLines.length * g.titleSize * 1.42 + 12 : g.titleY;
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaLines = metaTokens.length ? wrapShareTokens(ctx,metaTokens,g.width,{...s,letter:0,paragraph:0},family,16,0) : [];
  const nameY = metaY + metaLines.length * 24 + (metaLines.length ? 8 : 0);
  const nameLines = name.length ? wrapShareTokens(ctx,name,g.width-(hasAvatar?40:0),{...s,letter:0,paragraph:0},family,18,0) : [];
  const headerEnd = nameY + Math.max(nameLines.length*27,hasAvatar?32:0) + (name.length||hasAvatar?12:0);
  const minTop = s.layout === 'cinema' ? s.marginY + 304 : s.layout === 'dunhuang' ? s.marginY + 236 : s.layout === 'starlight' ? 388 : s.layout === 'christmas' ? s.marginY + 132 : 0;
  const top = s.layout === 'starlight' ? minTop : Math.max(headerEnd + g.gap, minTop);
  const bodyIndent = s.layout === 'starlight' ? 0 : s.indent;
  const lines = wrapShareTokens(ctx, body, g.width, s, family, s.size, bodyIndent);
  const interludeH = midInterludeHeight(s.layout);
  const scale = s.quality >= 1.5 ? 2 : 1;
  const safeHeight = Math.floor(Math.min(4096 / scale, 8_000_000 / (800 * scale * scale)));
  const total = lines.reduce((n, line) => n + line.advance, 0) + interludeH;
  const desired = s.ratio === 'square' ? 800 : s.ratio === 'poster' ? Math.round(800 * 16 / 9) : 1067;
  const useG = ['journal', 'archive', 'cat', 'butterfly', 'dunhuang', 'diary', 'starlight', 'chiikawa', 'christmas'].includes(s.layout);
  const footerX = useG ? g.x : s.marginX;
  const footerRight = useG ? (800 - g.x - g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
  const creditLines=credit.length?wrapShareTokens(ctx,credit,Math.max(120,footerWidth),{...s,letter:0,paragraph:0},family,13,0).length:0;
  const footerExtra=Math.max(0,creditLines-1)*19.5;
  const footerSpace = g.footer + s.marginY / 2 + footerExtra;
  const overflow = s.ratio === 'long' && top + total + footerSpace > safeHeight;
  const height = s.ratio === 'long' && !overflow ? Math.max(650, Math.ceil(top + total + footerSpace)) : desired;
  const capacity = height - top - footerSpace;
  const pageCap = capacity - (interludeH && capacity > interludeH + s.size * s.leading * 2 ? interludeH : 0);
  if (pageCap < s.size * s.leading) throw new Error('标题或页边距占用过多，请减小留白、缩短标题或使用较长比例。');
  const pages = []; let page = [], y = 0;
  for (const line of lines) {
    const inkHeight = s.size * s.leading;
    if (page.length && y + inkHeight > pageCap) { pages.push(page); page = []; y = 0; }
    page.push({ ...line, y: top + y }); y += line.advance;
  }
  if (page.length) pages.push(page);
  // 中段插画带：在每页上半段与下半段之间自动留出插画空间，不遮挡一行正文
  const interludeYs = pages.map(pg => {
    if (!interludeH || !pg.length) return null;
    if (pg.length === 1) return pg[0].y + s.size * s.leading + 14;
    let split = pg.findIndex((ln, idx) => idx >= 0 && idx < pg.length - 1 && ln.paragraph);
    if (split < 0) split = Math.max(0, Math.floor(pg.length / 2) - 1);
    const bandY = pg[split].y + s.size * s.leading + 12;
    for (let i = split + 1; i < pg.length; i++) pg[i].y += interludeH;
    return bandY;
  });
  return { s, g, pages, interludeYs, height, top, family, titleLines, metaTokens, metaY, name, nameY, credit, speaker, hasAvatar, content, overflow, footerExtra, findings: privacyFindings([body, title, name, metaTokens, credit], people) };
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
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.strokeStyle = lineC; ctx.lineWidth = 2.6;
  ctx.fillStyle = patch; ctx.globalAlpha = .82;
  ctx.beginPath();
  ctx.moveTo(42, 34); ctx.bezierCurveTo(96, 36, 118, -8, 92, -32);
  ctx.bezierCurveTo(78, -44, 64, -26, 78, -14); ctx.bezierCurveTo(92, -2, 76, 18, 42, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(12, 26, 56, 36, -.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = patch; ctx.globalAlpha = .58;
  ctx.beginPath(); ctx.ellipse(26, 14, 24, 16, .25, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(-34, -8); ctx.rotate(-.12);
  ctx.globalAlpha = 1; ctx.fillStyle = fur; ctx.strokeStyle = lineC; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-40, 12); ctx.bezierCurveTo(-46, -16, -34, -36, -24, -40);
  ctx.lineTo(-32, -68); ctx.quadraticCurveTo(-28, -76, -19, -70); ctx.lineTo(-7, -48);
  ctx.quadraticCurveTo(0, -51, 7, -48);
  ctx.lineTo(19, -70); ctx.quadraticCurveTo(28, -76, 32, -68); ctx.lineTo(24, -40);
  ctx.bezierCurveTo(34, -36, 46, -16, 40, 12); ctx.bezierCurveTo(32, 30, -32, 30, -40, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = blush; ctx.globalAlpha = .78;
  ctx.beginPath(); ctx.moveTo(-24, -44); ctx.lineTo(-27, -62); ctx.lineTo(-12, -48); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -44); ctx.lineTo(27, -62); ctx.lineTo(12, -48); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = patch; ctx.globalAlpha = .85; ctx.lineWidth = 2.6;
  for (const [sx, len] of [[-8, 10], [0, 14], [8, 10]]) {
    ctx.beginPath(); ctx.moveTo(sx, -48); ctx.lineTo(sx * .85, -48 + len); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = lineC;
  for (const ex of [-16, 16]) {
    ctx.beginPath(); ctx.arc(ex, -16, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex - 1.8, -18, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lineC;
  }
  ctx.fillStyle = blush; ctx.globalAlpha = .62;
  ctx.beginPath(); ctx.ellipse(-28, -7, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(28, -7, 8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = blush;
  ctx.beginPath(); ctx.moveTo(-4, -10); ctx.lineTo(4, -10); ctx.lineTo(0, -5.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = lineC; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-4.2, -2, 4.2, 0, Math.PI * .9); ctx.stroke();
  ctx.beginPath(); ctx.arc(4.2, -2, 4.2, Math.PI * .1, Math.PI); ctx.stroke();
  ctx.globalAlpha = .65; ctx.lineWidth = 1.5;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 34, -12); ctx.lineTo(dir * 58, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 36, -5); ctx.lineTo(dir * 60, -5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 34, 2); ctx.lineTo(dir * 56, 6); ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1; ctx.fillStyle = fur; ctx.strokeStyle = lineC; ctx.lineWidth = 2.4;
  for (const px of [-54, -22]) {
    ctx.beginPath(); ctx.ellipse(px, 48, 14, 9.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = blush; ctx.globalAlpha = .88; ctx.strokeStyle = lineC; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-104, 42, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = .55; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(-104, 42, 12, .2, 2.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-104, 42, 9, 2.6, 5.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-118, 48); ctx.bezierCurveTo(-142, 56, -158, 38, -182, 46); ctx.stroke();
  ctx.restore();
}
function drawArtButterfly(ctx, cx, cy, scale, angle, wingMain, wingSoft, highlight, inkColor, alpha = .92) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1);
    ctx.globalAlpha = alpha * .32; ctx.fillStyle = wingMain;
    ctx.beginPath(); ctx.moveTo(2, -4); ctx.bezierCurveTo(22, -44, 66, -54, 72, -18); ctx.bezierCurveTo(74, 4, 42, 16, 4, 4); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha * .28; ctx.fillStyle = wingSoft;
    ctx.beginPath(); ctx.moveTo(8, -3); ctx.bezierCurveTo(24, -30, 52, -36, 54, -14); ctx.bezierCurveTo(56, 0, 32, 8, 8, 2); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha * .84; ctx.strokeStyle = wingMain; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(2, -4); ctx.bezierCurveTo(22, -44, 66, -54, 72, -18); ctx.bezierCurveTo(74, 4, 42, 16, 4, 4); ctx.stroke();
    ctx.globalAlpha = alpha * .42; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(34, -28, 62, -24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(36, -10, 60, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, 2); ctx.quadraticCurveTo(30, 6, 52, 4); ctx.stroke();
    ctx.globalAlpha = alpha * .26; ctx.fillStyle = wingSoft;
    ctx.beginPath(); ctx.moveTo(3, 4); ctx.bezierCurveTo(38, 6, 54, 28, 36, 46); ctx.bezierCurveTo(22, 56, 8, 34, 2, 12); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha * .78; ctx.strokeStyle = wingMain; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.globalAlpha = alpha * .38; ctx.lineWidth = .75;
    ctx.beginPath(); ctx.moveTo(4, 8); ctx.quadraticCurveTo(24, 22, 32, 38); ctx.stroke();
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
  ctx.fillStyle = lapis; ctx.beginPath(); ctx.arc(0, -4, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawWashiTape(ctx, cx, cy, w, h, angle, color, alpha = .32) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2);
  for (let yy = -h / 2; yy <= h / 2; yy += 5) ctx.lineTo(w / 2 + (yy % 10 === 0 ? 3 : -2), yy);
  ctx.lineTo(-w / 2, h / 2);
  for (let yy = h / 2; yy >= -h / 2; yy -= 5) ctx.lineTo(-w / 2 + (yy % 10 === 0 ? -3 : 2), yy);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawStarlightBunny(ctx, cx, cy, scale) {
  // 梦幻星尘兔子剪影（参考蓝梦书签：柔和发散光晕 + 圆润坐姿兔影 + 倾斜星尘光环 + 放射时钟刻度）
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  // 放射状微光时钟刻度环
  ctx.save(); ctx.strokeStyle = '#9ecbff';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 12 === 0;
    ctx.globalAlpha = major ? .42 : .18;
    ctx.lineWidth = major ? 2 : 1.1;
    const r0 = major ? 128 : 138, r1 = 158;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
  }
  ctx.restore();
  // 柔光发光兔子剪影（多层叠晕模拟梦幻柔焦）
  const bunnyPath = () => {
    ctx.beginPath();
    // 坐姿兔子：头、双长耳、圆润背、蓬松圆尾巴
    ctx.moveTo(-58, 52);
    ctx.bezierCurveTo(-76, 48, -74, 24, -56, 12);
    ctx.bezierCurveTo(-74, -2, -74, -26, -54, -34);
    // 左长耳
    ctx.bezierCurveTo(-66, -72, -62, -108, -46, -110);
    ctx.bezierCurveTo(-34, -110, -28, -76, -34, -44);
    // 右长耳
    ctx.bezierCurveTo(-24, -76, -8, -104, 6, -98);
    ctx.bezierCurveTo(18, -92, 6, -58, -10, -34);
    // 圆润后背与身体
    ctx.bezierCurveTo(32, -32, 74, -8, 76, 30);
    // 小圆球尾巴
    ctx.bezierCurveTo(94, 28, 98, 52, 78, 56);
    ctx.bezierCurveTo(64, 64, -36, 62, -58, 52);
    ctx.closePath();
  };
  for (const [blur, alpha] of [[24, .32], [12, .45], [4, .7]]) {
    ctx.save();
    ctx.shadowColor = '#b8deff'; ctx.shadowBlur = blur;
    ctx.fillStyle = '#c8e4ff'; ctx.globalAlpha = alpha;
    bunnyPath(); ctx.fill();
    ctx.restore();
  }
  // 倾斜星尘椭圆光环（绕过兔身）
  ctx.save(); ctx.rotate(-.08);
  for (const [lw, a, rx, ry] of [[2.6, .62, 118, 36], [1.2, .38, 124, 40], [1, .28, 112, 32]]) {
    ctx.strokeStyle = '#e8f4ff'; ctx.globalAlpha = a; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(4, 18, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 星尘微粒与亮星
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 42; i++) {
    const t = (i / 42) * Math.PI * 2;
    const jitter = ((i * 37) % 13) - 6;
    const sx = 4 + Math.cos(t) * (118 + jitter), sy = 18 + Math.sin(t) * (36 + jitter * .4);
    ctx.globalAlpha = .35 + (i % 5) * .14;
    ctx.beginPath(); ctx.arc(sx, sy, i % 7 === 0 ? 2.1 : 1.1, 0, Math.PI * 2); ctx.fill();
  }
  drawStar4(ctx, 118, 4, 8, '#ffffff', .95);
  drawStar4(ctx, -106, 26, 6, '#d6ecff', .85);
  ctx.restore();
  ctx.restore();
}
function drawChiikawaBuddy(ctx, cx, cy, scale, kind) {
  // 还原经典吉伊卡哇手绘风格：粗圆黑线、宽糯米团子身形、高光大眼+下月牙、粉腮红+斜黑线、动态小短线
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ink = '#1b1614', blush = '#f8b9c6', blue = '#76a4be';
  const bodyColor = kind === 'usagi' ? '#fff3cf' : '#ffffff';
  const lw = 3.1;

  // 角色小尾巴（在身体后层）
  ctx.strokeStyle = ink; ctx.lineWidth = lw;
  if (kind === 'hachiware') {
    ctx.fillStyle = blue;
    ctx.beginPath(); ctx.ellipse(32, 26, 11, 5.2, -.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (kind === 'chiikawa') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(28, 25, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // 长兔耳（乌萨奇）
  if (kind === 'usagi') {
    for (const [ex, rot] of [[-8, .12], [8, .22]]) {
      ctx.save(); ctx.translate(ex, -34); ctx.rotate(rot);
      ctx.fillStyle = bodyColor; ctx.strokeStyle = ink; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(0, -14, 7.5, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8c3ce';
      ctx.beginPath(); ctx.ellipse(0, -13, 3.6, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // 宽圆糯米团子整体轮廓（含吉伊一体小圆耳）
  ctx.fillStyle = bodyColor; ctx.strokeStyle = ink; ctx.lineWidth = lw;
  ctx.beginPath();
  if (kind === 'chiikawa') {
    ctx.moveTo(-36, 4);
    ctx.bezierCurveTo(-40, -18, -30, -32, -22, -35);
    // 左小圆耳
    ctx.bezierCurveTo(-25, -45, -13, -46, -11, -36);
    ctx.quadraticCurveTo(0, -39, 11, -36);
    // 右小圆耳
    ctx.bezierCurveTo(13, -46, 25, -45, 22, -35);
    ctx.bezierCurveTo(30, -32, 40, -18, 36, 4);
  } else {
    ctx.moveTo(-36, 4);
    ctx.bezierCurveTo(-40, -22, -24, -37, 0, -37);
    ctx.bezierCurveTo(24, -37, 40, -22, 36, 4);
  }
  ctx.bezierCurveTo(36, 22, 22, 34, 0, 34);
  ctx.bezierCurveTo(-22, 34, -36, 22, -36, 4);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // 小八标志性雾蓝猫耳帽与弧形八字刘海
  if (kind === 'hachiware') {
    ctx.fillStyle = blue; ctx.strokeStyle = ink; ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(-31, -18);
    ctx.quadraticCurveTo(-28, -38, -20, -47);
    ctx.quadraticCurveTo(-15, -51, -8, -42);
    ctx.quadraticCurveTo(0, -39, 8, -42);
    ctx.quadraticCurveTo(15, -51, 20, -47);
    ctx.quadraticCurveTo(28, -38, 31, -18);
    ctx.quadraticCurveTo(14, -18, 0, -28);
    ctx.quadraticCurveTo(-14, -18, -31, -18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // 两只圆润小短脚 + 活泼小短手
  ctx.fillStyle = bodyColor; ctx.strokeStyle = ink; ctx.lineWidth = lw;
  for (const fx of [-12, 10]) {
    ctx.beginPath(); ctx.ellipse(fx, 35, 6.2, 7.2, fx < 0 ? .18 : -.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // 左手外伸、右手贴身小弯钩（经典蹦跳姿势）
  ctx.beginPath(); ctx.arc(-33, 14, 6.2, .35 * Math.PI, 1.75 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(16, 15, 6, 1.1 * Math.PI, .4 * Math.PI); ctx.fill(); ctx.stroke();

  // 经典粉红腮红 + 三道粗黑斜线 (///)
  ctx.fillStyle = blush; ctx.globalAlpha = .88;
  ctx.beginPath(); ctx.ellipse(-22, 1, 9.2, 5.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(22, 1, 9.2, 5.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.strokeStyle = ink; ctx.lineWidth = 1.7;
  for (const bx of [-22, 22]) {
    for (const dx of [-4, 0, 4]) {
      ctx.beginPath(); ctx.moveTo(bx + dx + 1.5, -1.8); ctx.lineTo(bx + dx - 1.5, 3.4); ctx.stroke();
    }
  }

  // 灵魂大眼睛：纯黑圆瞳 + 上方大白高光点 + 下方细白月牙反光
  for (const ex of [-11.5, 11.5]) {
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(ex, -6, 5.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(ex - .6, -7.8, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(ex, -5.6, 3.2, .2 * Math.PI, .8 * Math.PI); ctx.stroke();
  }

  // 角色专属眉毛
  ctx.strokeStyle = ink;
  if (kind === 'usagi') {
    // 乌萨奇招牌大弧形长眉
    ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.arc(-15, -6, 16, Math.PI * 1.05, Math.PI * 1.48); ctx.stroke();
    ctx.beginPath(); ctx.arc(15, -6, 16, Math.PI * 1.52, Math.PI * 1.95); ctx.stroke();
  } else if (kind === 'chiikawa') {
    ctx.lineWidth = 2.1;
    ctx.beginPath(); ctx.moveTo(-15, -17); ctx.lineTo(-9, -17.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -17.5); ctx.lineTo(15, -17); ctx.stroke();
  } else {
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(-11.5, -17, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11.5, -17, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  // 经典 ω 开心小嘴 + 小粉舌 + 下巴小短线
  ctx.strokeStyle = ink; ctx.lineWidth = 2.1;
  ctx.beginPath(); ctx.arc(-3, 0.5, 3, 0, Math.PI * .95); ctx.stroke();
  ctx.beginPath(); ctx.arc(3, 0.5, 3, Math.PI * .05, Math.PI); ctx.stroke();
  if (kind !== 'usagi') {
    ctx.fillStyle = '#f48fa4';
    ctx.beginPath(); ctx.moveTo(-3.6, 3); ctx.quadraticCurveTo(0, 11.5, 3.6, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(0, 4.2, 2.6, .1 * Math.PI, .95 * Math.PI); ctx.stroke();
  }
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-2, 12.5); ctx.lineTo(2, 12.5); ctx.stroke();

  // 招牌手绘动态小短线（蹦跳抖动感！）
  ctx.strokeStyle = ink; ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.moveTo(41, -18); ctx.quadraticCurveTo(45, -13, 44, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(46, -19); ctx.quadraticCurveTo(50, -14, 49, -9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-35, 31); ctx.quadraticCurveTo(-32, 36, -27, 38); ctx.stroke();
  if (kind === 'usagi') {
    for (const [ax, ay, bx, by] of [[32, 25, 38, 22], [33, 31, 40, 32], [29, 36, 34, 41]]) {
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawChristmasScene(ctx, cx, bandY) {
  // 中段圣诞童话插画带：雪坡 + Q版可爱圣诞老人 + 柔和北欧圣诞树 + 红鼻子小麋鹿
  ctx.save();
  const baseY = bandY + 126;
  // 柔和雪白山坡
  ctx.fillStyle = '#eef4f1'; ctx.globalAlpha = .92;
  ctx.beginPath();
  ctx.moveTo(64, baseY); ctx.quadraticCurveTo(240, baseY - 26, 400, baseY - 12);
  ctx.quadraticCurveTo(580, baseY - 28, 736, baseY);
  ctx.lineTo(736, baseY + 12); ctx.lineTo(64, baseY + 12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9dbd3'; ctx.lineWidth = 1.2; ctx.stroke();
  const ink = '#3b332d';
  // 1. 中央：可爱圆润三层北欧圣诞树
  ctx.save(); ctx.translate(cx, baseY - 12);
  ctx.fillStyle = '#8b634b'; roundShareRect(ctx, -8, -14, 16, 18, 3);
  for (const [ty, w, h, col] of [[-12, 54, 40, '#4d7c6b'], [-36, 44, 36, '#5c8f7c'], [-58, 32, 32, '#6fa38e']]) {
    ctx.fillStyle = col; ctx.strokeStyle = '#385e50'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, ty - h); ctx.quadraticCurveTo(w * .75, ty - h * .25, w, ty);
    ctx.quadraticCurveTo(0, ty + 8, -w, ty); ctx.quadraticCurveTo(-w * .75, ty - h * .25, 0, ty - h);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // 树顶金色小星星 + 彩球
  drawStar4(ctx, 0, -96, 10, '#e8b954', 1);
  for (const [bx, by, bc] of [[-18, -22, '#d96b5c'], [16, -18, '#f0c46c'], [10, -44, '#f4b6bc'], [-12, -52, '#f0c46c'], [2, -68, '#d96b5c']]) {
    ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(bx, by, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // 2. 左侧：Q版圆滚滚可爱圣诞老人
  ctx.save(); ctx.translate(cx - 156, baseY - 14);
  ctx.fillStyle = '#c85245'; ctx.strokeStyle = ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -14, 28, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 暖杏小圆脸
  ctx.fillStyle = '#ffe6d4'; ctx.beginPath(); ctx.arc(0, -44, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 蓬松白云大胡子
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-12, -32, 11, 0, Math.PI * 2); ctx.arc(0, -28, 13, 0, Math.PI * 2); ctx.arc(12, -32, 11, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  // 弯帽 + 白色毛球
  ctx.fillStyle = '#c85245';
  ctx.beginPath(); ctx.moveTo(-22, -54); ctx.quadraticCurveTo(-4, -88, 24, -72); ctx.quadraticCurveTo(16, -56, 22, -54); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; roundShareRect(ctx, -24, -58, 48, 10, 5); strokeRoundRect(ctx, -24, -58, 48, 10, 5);
  ctx.beginPath(); ctx.arc(26, -70, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 小眼睛、红脸蛋与红鼻子
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.arc(-8, -45, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -45, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4a4a0'; ctx.globalAlpha = .72;
  ctx.beginPath(); ctx.ellipse(-14, -40, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(14, -40, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = '#d9584a';
  ctx.beginPath(); ctx.arc(0, -40, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 3. 右侧：软萌红鼻子小麋鹿
  ctx.save(); ctx.translate(cx + 156, baseY - 14);
  const fur = '#c9976c', darkFur = '#7a5438';
  // 小鹿角
  ctx.strokeStyle = darkFur; ctx.lineWidth = 2.8;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 10, -60); ctx.lineTo(dir * 18, -82); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 15, -72); ctx.lineTo(dir * 25, -75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 14, -69); ctx.lineTo(dir * 8, -78); ctx.stroke();
  }
  // 小身体 + 红围巾
  ctx.fillStyle = fur; ctx.strokeStyle = ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -14, 24, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c85245'; roundShareRect(ctx, -18, -28, 36, 9, 4); strokeRoundRect(ctx, -18, -28, 36, 9, 4);
  // 小耳朵 + 圆脑袋
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(-22, -52, 9, 5, -.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(22, -52, 9, 5, .4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -44, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 浅奶白口鼻区 + 发光小红鼻
  ctx.fillStyle = '#faecd8'; ctx.beginPath(); ctx.ellipse(0, -37, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.arc(-8, -47, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -47, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0483e';
  ctx.beginPath(); ctx.arc(0, -39, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-1.4, -40.5, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 散落雪花与小礼物点缀
  for (const [sx, sy, sr] of [[112, bandY + 26, 5], [312, bandY + 18, 4.5], [488, bandY + 24, 5.5], [684, bandY + 32, 4]]) {
    drawStar4(ctx, sx, sy, sr, '#e8b954', .78);
  }
  ctx.restore();
}
function shareOrnaments(ctx, model, resources) {
  const { s, g, height, top } = model;
  const footerHeight=height-model.footerExtra;
  const chapterPad = String(model.content.chapter).padStart(2, '0');
  const pageIdx = (model.renderPage ?? 0) + 1;
  const interludeY = model.interludeYs?.[model.renderPage ?? 0] ?? null;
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
    const spineW = 94;
    const spineBg = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .12) : mixHex(s.ink, '#1e1b18', .35);
    const spineInk = readable(s.paper, spineBg);
    ctx.fillStyle = spineBg; ctx.fillRect(0, 0, spineW, height);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .85; ctx.fillRect(spineW, 0, 4, height);
    ctx.globalAlpha = 1;
    for (const hy of [140, Math.round(height / 2), height - 140]) {
      ctx.fillStyle = s.paper; ctx.beginPath(); ctx.arc(spineW / 2, hy, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(spineW / 2, hy, 11, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save(); ctx.translate(spineW / 2 - 7, 220); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = spineInk; ctx.globalAlpha = .82; ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`ARCHIVE  //  BOOKMARK  NO.${chapterPad}`, 0, 0); ctx.restore();
    ctx.save(); ctx.fillStyle = spineInk; ctx.globalAlpha = .68;
    const bars = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 3, 1, 2];
    let by = height - 96;
    for (let i = 0; i < bars.length; i++) { if (i % 2 === 0) ctx.fillRect(24, by, 46, bars[i] * 2); by += bars[i] * 2.2; }
    ctx.restore();
    const rx = g.x, rw = g.width, ry = s.marginY - 12;
    ctx.save();
    ctx.fillStyle = s.ink; ctx.globalAlpha = .9; ctx.fillRect(rx, ry, 116, 26);
    ctx.fillStyle = s.paper; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText(`DOSSIER · ${chapterPad}`, rx + 12, ry + 6);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .65; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`FOLIO ${String(pageIdx).padStart(2, '0')} / ${String(model.pages.length).padStart(2, '0')}   ·   CLASSIFIED EXCERPT`, rx + 130, ry + 7);
    ctx.restore();
    shareRule(ctx, rx, ry + 34, rw, s.ink, .82, 2.2); shareRule(ctx, rx, ry + 39, rw, s.ink, .25, .8);
    ctx.save(); ctx.translate(706, s.marginY + 96); ctx.rotate(-.24);
    ctx.strokeStyle = '#b53226'; ctx.globalAlpha = .68; ctx.lineWidth = 2.4; strokeRoundRect(ctx, -56, -24, 112, 48, 4);
    ctx.lineWidth = 1; strokeRoundRect(ctx, -50, -18, 100, 36, 2);
    ctx.fillStyle = '#b53226'; ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('ARCHIVED', 0, -10); ctx.font = '10px system-ui, sans-serif'; ctx.fillText(`NO. 00${chapterPad}`, 0, 6);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = '#b53226'; ctx.globalAlpha = .26; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(rx - 14, top - 16); ctx.lineTo(rx - 14, footerHeight - 72); ctx.stroke(); ctx.restore();
    shareRule(ctx, rx, top - 20, rw, s.ink, .2, 1); shareRule(ctx, rx, footerHeight - 70, rw, s.ink, .7, 2);
  } else if (s.layout === 'cat') {
    const waveH = s.marginY + 122;
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .16;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(800, waveH);
    for (let wx = 800; wx >= 0; wx -= 80) ctx.quadraticCurveTo(wx - 40, waveH + 22, wx - 80, waveH);
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(672, s.marginY + 56); ctx.rotate(.14);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.moveTo(-36, -16); ctx.lineTo(-42, -34); ctx.lineTo(-20, -20); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(36, -16); ctx.lineTo(42, -34); ctx.lineTo(20, -20); ctx.closePath(); ctx.fill();
    roundShareRect(ctx, -46, -20, 92, 36, 18);
    ctx.fillStyle = '#fffdf9'; ctx.globalAlpha = 1; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`MEOW · ${chapterPad}`, 0, -7); ctx.restore();
    drawCatPaw(ctx, 738, top + 64, .95, .28, s.accent, .22);
    drawCatPaw(ctx, 48, top + 180, .82, -.34, s.accent, .18);
    drawCatPaw(ctx, 84, footerHeight - 170, .9, .16, s.accent, .22);
    drawStar4(ctx, 706, top + 14, 7, s.accent, .48); drawStar4(ctx, 134, footerHeight - 130, 6, s.accent, .42);
    const fur = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .18) : '#fffbf4';
    const patch = mixHex(s.accent, '#e89b63', .4);
    const lineC = isDarkSurface(s.paper) ? s.ink : mixHex(s.ink, '#4e3528', .5);
    drawLoungingCat(ctx, 610, footerHeight - 126, 1.15, fur, patch, lineC, '#f5a8a3');
    shareRule(ctx, g.x, footerHeight - 72, 340, s.accent, .32, 1.5);
  } else if (s.layout === 'butterfly') {
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .1;
    ctx.beginPath(); ctx.moveTo(460, 0); ctx.lineTo(800, 0); ctx.lineTo(800, 440);
    ctx.bezierCurveTo(600, 480, 260, 680, 0, height - 180); ctx.lineTo(0, height - 380);
    ctx.bezierCurveTo(220, 420, 420, 220, 460, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(32, top + 20); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .11; ctx.font = '300 44px Georgia, serif'; ctx.fillText('P A P I L L O N', 0, 0); ctx.restore();
    const wingSoft = mixHex(s.accent, isDarkSurface(s.paper) ? '#e0cfff' : '#b79ae0', .5);
    const hi = isDarkSurface(s.paper) ? '#fff6d6' : '#ffffff';
    drawArtButterfly(ctx, 712, s.marginY + 86, 2.25, -.46, s.accent, wingSoft, hi, s.ink, .92);
    drawArtButterfly(ctx, 114, footerHeight - 122, .82, .48, s.accent, wingSoft, hi, s.ink, .86);
    drawArtButterfly(ctx, 694, footerHeight - 186, .52, -.28, s.accent, wingSoft, hi, s.ink, .72);
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .32; ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 7]);
    ctx.beginPath(); ctx.moveTo(148, footerHeight - 140); ctx.bezierCurveTo(320, footerHeight - 190, 560, footerHeight - 120, 678, footerHeight - 186); ctx.stroke(); ctx.restore();
    for (const [sx, sy, sr] of [[530, s.marginY + 34, 7], [588, s.marginY + 148, 5], [220, footerHeight - 150, 6], [648, footerHeight - 144, 4.5]]) drawStar4(ctx, sx, sy, sr, s.accent, .55);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .82; ctx.fillRect(g.x, top - 28, 54, 3);
    shareRule(ctx, g.x + 62, top - 26.5, 140, s.accent, .35, 1); shareRule(ctx, g.x, footerHeight - 76, g.width, s.accent, .28, 1);
  } else if (s.layout === 'dunhuang') {
    const lapis = '#1f4559', malachite = '#2f6d5f', cinnabar = '#b34128', gold = '#d4a148';
    const archH = s.marginY + 206;
    ctx.save(); ctx.fillStyle = lapis;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(800, archH - 26);
    ctx.quadraticCurveTo(600, archH + 18, 400, archH - 8); ctx.quadraticCurveTo(200, archH + 18, 0, archH - 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = gold;
    for (const [r, a] of [[68, .48], [104, .32], [146, .2], [192, .12]]) { ctx.globalAlpha = a; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(400, s.marginY + 62, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = .88; ctx.strokeStyle = gold; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, archH - 26); ctx.quadraticCurveTo(200, archH + 18, 400, archH - 8); ctx.quadraticCurveTo(600, archH + 18, 800, archH - 26); ctx.stroke();
    ctx.fillStyle = gold; ctx.globalAlpha = .85;
    for (let px = 20; px <= 780; px += 22) { ctx.beginPath(); ctx.arc(px, 16, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    drawDunhuangLotus(ctx, 400, s.marginY + 96, 1.05, lapis, malachite, cinnabar, gold);
    ctx.save();
    ctx.strokeStyle = malachite; ctx.globalAlpha = .24; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(-10, archH + 40); ctx.bezierCurveTo(90, archH + 10, 60, archH + 160, 14, archH + 250); ctx.stroke();
    ctx.strokeStyle = cinnabar; ctx.globalAlpha = .2; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(810, archH + 80); ctx.bezierCurveTo(710, archH + 120, 748, archH + 260, 796, archH + 340); ctx.stroke();
    ctx.strokeStyle = gold; ctx.globalAlpha = .34; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(790, archH + 92); ctx.bezierCurveTo(722, archH + 132, 748, archH + 250, 788, archH + 324); ctx.stroke();
    ctx.restore();
    const baseH = 92;
    ctx.save(); ctx.fillStyle = cinnabar; ctx.globalAlpha = .92; ctx.fillRect(0, height - baseH, 800, baseH);
    ctx.fillStyle = gold; ctx.globalAlpha = .88; ctx.fillRect(0, height - baseH, 800, 3); ctx.fillRect(0, height - baseH + 8, 800, 1.2);
    ctx.strokeStyle = gold; ctx.globalAlpha = .68; ctx.lineWidth = 1.4;
    for (let lx = 16; lx <= 768; lx += 36) { ctx.beginPath(); ctx.arc(lx + 18, height - baseH, 15, Math.PI, 0); ctx.stroke(); }
    if (s.showChapter) { ctx.fillStyle = '#fdf3dc'; ctx.globalAlpha = .85; ctx.font = `12px ${SHARE_FONTS.song}`; ctx.textAlign = 'left'; ctx.fillText(`莫高第 ${chapterPad} 卷`, g.x, height - 54); }
    ctx.restore();
  } else if (s.layout === 'diary') {
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .07; ctx.lineWidth = .8;
    for (let gx = 24; gx < 800; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, height); ctx.stroke(); }
    for (let gy = 24; gy < height; gy += 24) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(800, gy); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.translate(154, s.marginY + 34); ctx.rotate(-.06);
    ctx.shadowColor = 'rgba(40,30,20,.14)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .14) : '#fff6cf';
    roundShareRect(ctx, -84, -36, 168, 72, 3); ctx.shadowBlur = 0;
    ctx.fillStyle = s.accent; ctx.font = '700 32px Georgia, serif'; ctx.fillText(chapterPad, -68, -22);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .72; ctx.font = '600 11px system-ui, sans-serif'; ctx.fillText('MY DIARY', -14, -16);
    ctx.font = `12px ${SHARE_FONTS.kai}`; ctx.fillText('今日碎碎念', -14, 2); ctx.restore();
    drawWashiTape(ctx, 152, s.marginY - 4, 86, 20, .09, s.accent, .42);
    ctx.save(); ctx.translate(648, s.marginY + 42); ctx.rotate(.08);
    ctx.shadowColor = 'rgba(40,30,20,.12)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .1) : '#ffffff';
    roundShareRect(ctx, -78, -30, 156, 60, 6); ctx.shadowBlur = 0;
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .5; ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 3]); strokeRoundRect(ctx, -72, -24, 144, 48, 4); ctx.setLineDash?.([]);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .62; ctx.font = '10px system-ui, sans-serif'; ctx.fillText('MOOD & WEATHER', -58, -16);
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .9; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-40, 8, 6.5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(-40 + Math.cos(a) * 9, 8 + Math.sin(a) * 9); ctx.lineTo(-40 + Math.cos(a) * 12, 8 + Math.sin(a) * 12); ctx.stroke(); }
    ctx.fillStyle = s.accent; ctx.globalAlpha = .82; ctx.font = `13px ${SHARE_FONTS.kai}`; ctx.fillText('晴 · 好心情 ♥', -16, 1); ctx.restore();
    drawWashiTape(ctx, 700, s.marginY + 12, 62, 16, -.45, '#e89b63', .48);
    if (model.titleLines.length) {
      const hw = Math.min(g.titleWidth, (model.titleLines[0].width || 160) + 28);
      ctx.save(); ctx.translate(g.titleX - 8, g.titleY + g.titleSize * .55); ctx.rotate(-.015);
      ctx.fillStyle = s.accent; ctx.globalAlpha = .22; roundShareRect(ctx, 0, 0, hw, g.titleSize * .56, 6); ctx.restore();
    }
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .45; ctx.lineWidth = 1.8;
    ctx.beginPath(); for (let wx = 0; wx <= 96; wx += 4) { const wy = footerHeight - 96 + Math.sin(wx / 6) * 4; if (!wx) ctx.moveTo(g.x + wx, wy); else ctx.lineTo(g.x + wx, wy); } ctx.stroke(); ctx.restore();
    drawStar4(ctx, 738, top + 40, 8, s.accent, .5); drawStar4(ctx, 718, top + 66, 5, '#e89b63', .6);
    drawWashiTape(ctx, 684, footerHeight - 54, 110, 22, -.05, s.accent, .26);
  } else if (s.layout === 'starlight') {
    // 蓝梦兔影：深钴蓝→午夜黑竖向渐变 + 细亚麻画布纹理 + 顶部星尘柔光兔影 + 横向极光水波倒影
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#134294');
    grad.addColorStop(.52, '#0c2658');
    grad.addColorStop(.82, '#081226');
    grad.addColorStop(1, '#05080f');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 800, height);
    // 细腻织布横向微纹
    ctx.save(); ctx.fillStyle = '#c4e0ff'; ctx.globalAlpha = .028;
    for (let yy = 2; yy < height; yy += 4) ctx.fillRect(0, yy, 800, 1);
    ctx.restore();
    // 顶部星尘兔影
    drawStarlightBunny(ctx, 400, 198, 1.05);
    // 兔子下方横向极光水波光晕条（柔和拉丝反光）
    ctx.save();
    for (const [ry, rw, a] of [[292, 340, .24], [322, 460, .14], [362, 520, .11], [416, 480, .08], [486, 420, .06], [568, 360, .05]]) {
      const rg = ctx.createLinearGradient(400 - rw / 2, ry, 400 + rw / 2, ry);
      rg.addColorStop(0, 'rgba(130,205,255,0)');
      rg.addColorStop(.5, `rgba(155,220,255,${a})`);
      rg.addColorStop(1, 'rgba(130,205,255,0)');
      ctx.fillStyle = rg; ctx.fillRect(400 - rw / 2, ry, rw, 9);
    }
    ctx.restore();
    // 顶部与背景散落微星
    ctx.save(); ctx.fillStyle = '#d8eeff';
    for (let i = 0; i < 46; i++) {
      const sx = ((i * 197 + 43) % 740) + 30, sy = ((i * 131 + 29) % (height - 140)) + 28;
      ctx.globalAlpha = .16 + (i % 4) * .12;
      ctx.beginPath(); ctx.arc(sx, sy, i % 9 === 0 ? 1.8 : 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (s.layout === 'chiikawa') {
    // 吉伊小可爱：软萌糖果条纹顶栏 + 顶部挥手小吉伊 + 正文中段插入「小八猫 + 乌萨奇 + 讨伐棒 + 小布丁 + 草芽星星」大彩带！
    // 顶部粉黄蓝梦幻云朵色带
    ctx.save(); ctx.fillStyle = '#ffeaf0'; ctx.fillRect(0, 0, 800, s.marginY + 104);
    ctx.fillStyle = '#fff9f5';
    for (let cx = 20; cx <= 820; cx += 64) { ctx.beginPath(); ctx.arc(cx, s.marginY + 106, 36, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // 顶部左侧挥手吉伊（手持粉色讨伐棒）
    drawChiikawaBuddy(ctx, g.x + 48, s.marginY + 64, .95, 'chiikawa');
    // 右上角糖果小星星 + 嫩芽 + 篇次徽章
    ctx.save(); ctx.translate(690, s.marginY + 46); ctx.rotate(.1);
    ctx.fillStyle = '#8ec5eb'; roundShareRect(ctx, -44, -18, 88, 34, 17);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`★ NO.${chapterPad}`, 0, -6); ctx.restore();
    // 正文中段插画带（上半正文 → 中间吉伊伙伴们 + 甜点星星 → 下半正文！）
    if (interludeY !== null) {
      ctx.save();
      // 柔和鹅黄波点条带背景
      ctx.fillStyle = '#fff5da'; ctx.globalAlpha = .88;
      roundShareRect(ctx, g.x - 10, interludeY + 8, g.width + 20, 118, 22);
      ctx.strokeStyle = '#f4b2c2'; ctx.globalAlpha = .6; ctx.lineWidth = 1.6;
      if (ctx.setLineDash) ctx.setLineDash([5, 5]);
      strokeRoundRect(ctx, g.x - 4, interludeY + 14, g.width + 8, 106, 17);
      ctx.setLineDash?.([]);
      ctx.restore();
      // 中段两位小可爱：左小八猫、右乌萨奇兔兔 + 中间小布丁与嫩芽音符！
      drawChiikawaBuddy(ctx, 212, interludeY + 70, .92, 'hachiware');
      drawChiikawaBuddy(ctx, 588, interludeY + 74, .88, 'usagi');
      // 中间可爱焦糖布丁 + 嫩芽 + 音符爱心
      ctx.save(); ctx.translate(400, interludeY + 80);
      ctx.fillStyle = '#ffe599'; ctx.strokeStyle = '#4e3c36'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-24, 16); ctx.lineTo(-16, -12); ctx.lineTo(16, -12); ctx.lineTo(24, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b96d40';
      ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(16, -12); ctx.lineTo(18, -3); ctx.quadraticCurveTo(8, 3, 0, -3); ctx.quadraticCurveTo(-8, 3, -18, -3); ctx.closePath(); ctx.fill();
      // 嫩芽小草
      ctx.strokeStyle = '#73b369'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-88, 20); ctx.lineTo(-88, 2); ctx.stroke();
      ctx.fillStyle = '#8fd17f';
      ctx.beginPath(); ctx.ellipse(-95, 2, 7, 4, -.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-81, 2, 7, 4, .5, 0, Math.PI * 2); ctx.fill();
      // 可爱音符与小星星
      drawStar4(ctx, 84, -20, 8, '#f48ca4', .9);
      drawStar4(ctx, -64, -26, 6.5, '#8ec5eb', .9);
      drawStar4(ctx, 0, -34, 6, '#f6b94c', .95);
      ctx.restore();
    }
    // 底部柔和彩带波点
    ctx.save();
    for (let dx = g.x; dx <= g.x + g.width; dx += 24) {
      ctx.fillStyle = dx % 48 === 0 ? '#f4a6b8' : '#9ed0f0'; ctx.globalAlpha = .45;
      ctx.beginPath(); ctx.arc(dx, footerHeight - 66, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (s.layout === 'christmas') {
    // 圣诞童话（温柔北欧绘本风，不土气！）：顶部深松绿雪夜星灯 + 上半正文 + 中段圣诞老人/圣诞树/红鼻子麋鹿雪坡 + 下半正文
    const headerH = s.marginY + 116;
    ctx.save();
    ctx.fillStyle = '#243d37';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(800, headerH - 14);
    ctx.quadraticCurveTo(600, headerH + 14, 400, headerH - 4);
    ctx.quadraticCurveTo(200, headerH + 14, 0, headerH - 14);
    ctx.closePath(); ctx.fill();
    // 顶部暖金色圣诞串灯曲线
    ctx.strokeStyle = '#d9b566'; ctx.globalAlpha = .65; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(200, 68, 400, 28); ctx.quadraticCurveTo(600, 68, 800, 26); ctx.stroke();
    for (const [lx, ly, lc] of [[86, 42, '#f4d078'], [196, 48, '#e88b7a'], [304, 41, '#f4d078'], [496, 41, '#a9d6be'], [604, 48, '#f4d078'], [714, 42, '#e88b7a']]) {
      ctx.fillStyle = lc; ctx.globalAlpha = .95; ctx.beginPath(); ctx.arc(lx, ly, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = .22; ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.fill();
    }
    // 飘雪小圆点
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 24; i++) {
      ctx.globalAlpha = .25 + (i % 3) * .22;
      ctx.beginPath(); ctx.arc(((i * 97 + 25) % 760) + 20, ((i * 53 + 12) % (headerH - 24)) + 10, i % 4 === 0 ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 正文中段圣诞绘本插画带（圣诞老人 + 圣诞树 + 红鼻子小麋鹿！）
    if (interludeY !== null) drawChristmasScene(ctx, 400, interludeY);
    // 底部冬青红果装饰线
    shareRule(ctx, g.x, footerHeight - 68, g.width, '#3b6656', .35, 1.2);
    ctx.save(); ctx.translate(400, footerHeight - 68);
    ctx.fillStyle = '#4d7c6b';
    ctx.beginPath(); ctx.ellipse(-12, 0, 10, 4.5, -.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, 0, 10, 4.5, .25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c85245';
    ctx.beginPath(); ctx.arc(0, -2, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-4.5, 2.5, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5, 2.5, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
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
  const isStar = s.layout === 'starlight';
  const titleInk = s.layout==='cinema' ? readable(s.paper,shareCinemaColor(s)) : ['dunhuang','christmas'].includes(s.layout) ? '#f9edd3' : isStar ? '#d6e9ff' : readable(s.ink,s.paper);
  const centeredMeta = ['paper', 'dunhuang', 'starlight', 'christmas'].includes(s.layout);
  const pageLines = model.pages[page] ?? [];
  const lastBodyY = pageLines.length ? pageLines.at(-1).y + s.size * s.leading : model.top + 80;
  // 蓝梦兔影：书名落于正文下方，呼应参考书签的诗意排版
  const titleBaseY = isStar ? Math.min(height - 138, lastBodyY + 34) : g.titleY;
  for(let i=0;i<model.titleLines.length;i++){
    const line=model.titleLines[i], x=g.titleAlign==='center'?g.titleX-g.titleWidth/2:g.titleX;
    drawShareLine(ctx,line,x,titleBaseY+i*g.titleSize*1.42,{...s,lineStyle:'none',ink:titleInk},g.titleFont,g.titleSize,g.titleAlign,g.titleWidth,titleInk);
  }
  const drawSmall=(tokens,x,y,size=17,color=titleInk,width=g.width,align='left')=>{
    const lines=wrapShareTokens(ctx,tokens,width,{...s,letter:0,paragraph:0},family,size,0);
    for(let i=0;i<lines.length;i++)drawShareLine(ctx,lines[i],x,y+i*size*1.5,{...s,lineStyle:'none'},family,size,align,width,color);
  };
  const metaX = ['journal', 'archive', 'cat', 'butterfly', 'diary', 'chiikawa'].includes(s.layout) ? g.titleX : g.x;
  const metaW = ['journal', 'archive', 'cat', 'butterfly', 'diary', 'chiikawa'].includes(s.layout) ? g.titleWidth : g.width;
  const actualMetaY = isStar ? titleBaseY + model.titleLines.length * g.titleSize * 1.42 + 8 : model.metaY;
  drawSmall(model.metaTokens,metaX,actualMetaY,14,titleInk,metaW,centeredMeta?'center':'left');
  let nameX = ['archive', 'cat', 'butterfly', 'diary', 'chiikawa'].includes(s.layout) ? g.titleX : g.x;
  const actualNameY = isStar ? actualMetaY + (model.metaTokens.length ? 22 : 4) : model.nameY;
  if(model.hasAvatar && resources.avatar){ctx.save();ctx.beginPath();ctx.arc(nameX+14,actualNameY+14,14,0,Math.PI*2);ctx.clip();ctx.drawImage(resources.avatar,nameX,actualNameY,28,28);ctx.restore();nameX+=40;}
  drawSmall(model.name,nameX,actualNameY+4,16,titleInk,g.width-(nameX-g.x),centeredMeta&&!model.hasAvatar?'center':'left');
  const bodyInk = isStar ? '#f2f7ff' : readable(s.ink,s.paper);
  const bodyAlign = isStar ? 'center' : s.align;
  const bodyS = isStar ? { ...s, lineColor: '#8ecaff' } : s;
  for(const line of pageLines)drawShareLine(ctx,line,g.x,line.y,bodyS,family,s.size,bodyAlign,g.width,bodyInk);
  const useG = ['journal', 'archive', 'cat', 'butterfly', 'dunhuang', 'diary', 'starlight', 'chiikawa', 'christmas'].includes(s.layout);
  const footerOffset = s.layout==='landscape' ? 64 : s.layout==='archive' ? 52 : s.layout==='cat' ? 52 : s.layout==='dunhuang' ? 54 : s.layout==='butterfly' ? 54 : s.layout==='diary' ? 54 : isStar ? 46 : s.layout==='chiikawa' ? 48 : s.layout==='christmas' ? 48 : 45;
  const footerY=height-footerOffset-model.footerExtra;
  const footerX = useG ? g.x : s.marginX;
  const footerRight = useG ? (800-g.x-g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
  const creditColor = s.layout==='dunhuang' ? '#f7e6bf' : isStar ? '#8fb7e8' : s.accent;
  const creditAlign = ['paper','dunhuang','starlight','christmas'].includes(s.layout) ? 'center' : 'left';
  if(s.layout==='notebook'){ctx.save();ctx.translate(0,footerY);ctx.rotate(-.012);}
  drawSmall(model.credit,footerX,s.layout==='notebook'?0:footerY,13,creditColor,Math.max(120,footerWidth),creditAlign);
  if(s.layout==='notebook')ctx.restore();
  if(s.showPage && s.layout!=='archive'){
    ctx.font='13px system-ui';ctx.fillStyle=s.layout==='dunhuang'?'#f7e6bf':isStar?'#9ec4f0':bodyInk;ctx.textAlign='right';
    const pageRightX = useG ? g.x + g.width : 800 - s.marginX;
    ctx.fillText(`${page+1} / ${model.pages.length}`,pageRightX,s.layout==='notebook'?s.marginY+44:footerY);
    ctx.textAlign='left';
  }
  return {width:canvas.width,height:canvas.height};
}
