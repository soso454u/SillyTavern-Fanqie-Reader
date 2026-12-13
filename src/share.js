/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { readable, contrast } from './config.js';
import { SHARE_LAYOUTS, SHARE_LAYOUT_ALIASES, SHARE_IMAGE_DECORATIONS } from './share-settings.js';
import { renderCinemaStrip } from './cinema-strip.js';
import { SHARE_STATIONERY_ART } from './share-stationery.js';
import { privateTokens, privateHeader, privacyFindings } from './share-privacy.js';

export const SHARE_FONTS = { song: '"Noto Serif CJK SC", "Songti SC", SimSun, serif', hei: '"Heiti SC", "Microsoft YaHei", sans-serif', kai: '"Kaiti SC", KaiTi, STKaiti, serif', system: 'system-ui, sans-serif' };
export const SHARE_STYLES = SHARE_LAYOUTS;
const closingPunctuation = /^[，。！？；：、）》」』】〕〗〉”’…—～·,.!?;:%)\]]$/;
const openingPunctuation = /^[（《「『【〔〖〈“‘(\[]$/;
const shareWidth = 800;
const MAX_CANVAS_SIDE = 14400;
const MAX_CANVAS_PIXELS = 15_360_000;
export function safeShareScale(height, requested = 1) {
  const h = Math.max(1, Number(height) || 1);
  return Math.max(.5, Math.min(requested, Math.floor(Math.min(MAX_CANVAS_SIDE / Math.max(800, h), Math.sqrt(MAX_CANVAS_PIXELS / (800 * h))) * 100) / 100));
}
const desiredHeightFor = ratio => ratio === 'landscape' ? 533 : ratio === 'square' ? 800 : ratio === 'pages' ? 1280 : ratio === 'poster' ? Math.round(800 * 16 / 9) : ratio === 'tall' ? 1760 : 1067;
const resolveLayout = layout => Object.hasOwn(SHARE_LAYOUT_ALIASES, layout) ? SHARE_LAYOUT_ALIASES[layout] : SHARE_LAYOUTS[layout] ? layout : 'paper';
const artLayouts = new Set(['forestquote', 'inkletter', 'bookspread']);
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
const chapterInOrnament = layout => ['dialogue', 'vogue', 'kinfolk', 'brutalist', 'broadsheet', 'filmstrip', 'lookbook', 'editorial', 'director', 'bauhaus', 'moonlit', 'polaroid', 'cinnabar', 'ticket', 'auroraglass', 'botanical', 'journal', 'archive', 'cat', 'butterfly', 'diary', 'starlight', 'chiikawa', 'christmas', 'berlin'].includes(layout);
const midInterludeHeight = layout => layout === 'chiikawa' ? 164 : layout === 'christmas' ? 186 : 0;
const slotPhoto = (resources, s, slot, fallback = null) => {
  const key = slot === 2 ? s.photo2 : s.photo1;
  if (key === 'none') return null;
  if (key && key !== 'auto') return resources[slot === 2 ? 'photo2' : 'photo1'] ?? fallback;
  return resources[slot === 2 ? 'photo2' : 'photo1'] ?? (slot === 1 ? resources.background : null) ?? fallback;
};
const slotFilterCss = (mode, fallback = 'none') => mode === 'original' ? 'none'
  : mode === 'bw' ? 'grayscale(1) contrast(1.12) brightness(1.04)'
  : mode === 'warm' ? 'sepia(.22) saturate(1.16) contrast(1.04)'
  : mode === 'cool' ? 'saturate(.8) contrast(1.05) brightness(1.03)'
  : fallback;

export function shareGeometry(s) {
  const layout = resolveLayout(s.layout);
  const x = s.marginX, width = shareWidth - x * 2;
  const ex = Math.max(336, Math.min(372, 272 + x)), ew = shareWidth - ex - Math.max(44, Math.round(x * .72));
  const dx = Math.max(196, Math.min(248, x + 132)), dw = shareWidth - dx - Math.max(52, Math.round(x * .85));
  const bhx = Math.max(114, x + 44), mx = Math.max(118, x + 48);
  const px = Math.max(88, x + 20), cx = Math.max(96, x + 26), tx = Math.max(102, x + 32), ax = Math.max(96, x + 26), bx = Math.max(102, x + 32);
  const catX = Math.max(68, x + 16), catW = shareWidth - catX * 2;
  const bfX = Math.max(72, x + 18), bfW = shareWidth - bfX * 2;
  const vgX = Math.max(66, x + 12), vgW = shareWidth - vgX * 2;
  const kfX = Math.max(78, x + 20), kfW = shareWidth - kfX * 2;
  const brX = Math.max(62, x + 12), brW = shareWidth - brX * 2;
  const bsX = Math.max(66, x + 14), bsW = shareWidth - bsX * 2;
  const fsX = Math.max(66, x + 14), fsW = shareWidth - fsX * 2;
  const lbX = Math.max(66, x + 14), lbW = shareWidth - lbX * 2;
  const variants = {
    vogue: { x: vgX, width: vgW, titleX: vgX, titleWidth: vgW - 12, titleY: s.ratio === 'landscape' ? Math.max(206, s.marginY + 158) : Math.max(338, s.marginY + 282), titleSize: s.ratio === 'landscape' ? 28 : 36, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: s.ratio === 'landscape' ? 30 : 44, footer: 102 },
    kinfolk: { x: kfX, width: kfW, titleX: 400, titleWidth: kfW - 36, titleY: s.ratio === 'landscape' ? Math.max(196, s.marginY + 148) : Math.max(296, s.marginY + 240), titleSize: s.ratio === 'landscape' ? 27 : 33, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: s.ratio === 'landscape' ? 30 : 44, footer: 98 },
    brutalist: { x: brX, width: brW, titleX: brX, titleWidth: brW - 16, titleY: s.ratio === 'landscape' ? Math.max(176, s.marginY + 128) : Math.max(232, s.marginY + 180), titleSize: s.ratio === 'landscape' ? 28 : 35, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: s.ratio === 'landscape' ? 28 : 38, footer: 94 },
    broadsheet: { x: bsX, width: bsW, titleX: 400, titleWidth: bsW - 44, titleY: Math.max(114, s.marginY + 66), titleSize: s.ratio === 'landscape' ? 28 : 35, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 40, footer: 96 },
    filmstrip: { x: fsX, width: fsW, titleX: fsX, titleWidth: fsW - 12, titleY: s.ratio === 'landscape' ? Math.max(174, s.marginY + 126) : Math.max(236, s.marginY + 188), titleSize: s.ratio === 'landscape' ? 28 : 34, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: s.ratio === 'landscape' ? 26 : 38, footer: 94 },
    lookbook: { x: lbX, width: lbW, titleX: lbX, titleWidth: lbW - 12, titleY: s.ratio === 'landscape' ? Math.max(186, s.marginY + 140) : Math.max(304, s.marginY + 252), titleSize: s.ratio === 'landscape' ? 27 : 34, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: s.ratio === 'landscape' ? 26 : 40, footer: 96 },
    editorial: { x: ex, width: ew, titleX: ex, titleWidth: ew - 14, titleY: Math.max(46, s.marginY - 4), titleSize: s.ratio === 'landscape' ? 32 : 38, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: s.ratio === 'landscape' ? 46 : 70, footer: 84 },
    director: { x: dx, width: dw, titleX: dx, titleWidth: dw, titleY: 0, titleSize: 20, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 28, footer: s.ratio === 'landscape' ? 184 : s.ratio === 'square' ? 248 : 300 },
    bauhaus: { x: bhx, width: shareWidth - bhx * 2, titleX: bhx, titleWidth: shareWidth - bhx * 2 - 48, titleY: s.ratio === 'landscape' ? Math.max(146, s.marginY + 98) : Math.max(194, s.marginY + 138), titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 42, footer: 108 },
    moonlit: { x: mx, width: shareWidth - mx * 2, titleX: 400, titleWidth: shareWidth - mx * 2 - 24, titleY: s.ratio === 'landscape' ? Math.max(140, s.marginY + 94) : Math.max(176, s.marginY + 118), titleSize: 33, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 44, footer: 112 },
    polaroid: { x: px, width: shareWidth - px * 2, titleX: px, titleWidth: shareWidth - px * 2, titleY: Math.max(304, s.marginY + 242), titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 40, footer: 108 },
    cinnabar: { x: cx, width: shareWidth - cx * 2, titleX: 400, titleWidth: shareWidth - cx * 2 - 36, titleY: Math.max(106, s.marginY + 44), titleSize: 36, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 50, footer: 112 },
    ticket: { x: tx, width: shareWidth - tx * 2, titleX: 400, titleWidth: shareWidth - tx * 2 - 24, titleY: Math.max(114, s.marginY + 52), titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 50, footer: 136 },
    auroraglass: { x: ax, width: shareWidth - ax * 2, titleX: ax, titleWidth: shareWidth - ax * 2 - 116, titleY: Math.max(100, s.marginY + 40), titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 46, footer: 100 },
    botanical: { x: bx, width: shareWidth - bx * 2, titleX: 400, titleWidth: shareWidth - bx * 2 - 52, titleY: Math.max(122, s.marginY + 60), titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 48, footer: 108 },
    paper: { x, width, titleX: 400, titleWidth: width, titleY: s.marginY + 40, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 54, footer: 80 },
    journal: { x: x + 140, width: width - 140, titleX: x + 140, titleWidth: width - 140, titleY: s.marginY + 39, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 70, footer: 84 },
    cinema: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 118, titleSize: 38, titleAlign: 'left', titleFont: SHARE_FONTS.system, gap: 66, footer: 88 },
    landscape: { x: x + 24, width: width - 48, titleX: x + 24, titleWidth: width - 48, titleY: s.marginY + 44, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 60, footer: 102 },
    notebook: { x: x + 18, width: width - 36, titleX: x + 18, titleWidth: width - 36, titleY: s.marginY + 36, titleSize: 33, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 50, footer: 90 },
    archive: { x: Math.max(138, x + 68), width: shareWidth - Math.max(138, x + 68) - Math.max(44, x - 20), titleX: Math.max(138, x + 68), titleWidth: shareWidth - Math.max(138, x + 68) - Math.max(44, x - 20) - 120, titleY: s.marginY + 86, titleSize: 36, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 48, footer: 86 },
    cat: { x: catX, width: catW, titleX: catX, titleWidth: catW - (s.ratio === 'landscape' ? 136 : 162), titleY: Math.max(92, s.marginY + 56), titleSize: 31, titleAlign: 'left', titleFont: SHARE_FONTS.song, gap: 42, footer: 100 },
    butterfly: { x: bfX, width: bfW, titleX: 400, titleWidth: bfW - 32, titleY: s.ratio === 'landscape' ? 182 : 254, titleSize: 32, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 42, footer: 102 },
    berlin: { x: x + 10, width: width - 20, titleX: x + 10, titleWidth: width - 190, titleY: s.marginY + 40, titleSize: 54, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 48, footer: 256 },
    diary: { x: x + 14, width: width - 28, titleX: x + 14, titleWidth: width - 28, titleY: s.marginY + 114, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 46, footer: 98 },
    starlight: { x: x + 16, width: width - 32, titleX: 400, titleWidth: width - 48, titleY: s.marginY + 40, titleSize: 24, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 44, footer: 162 },
    chiikawa: { x: x + 16, width: width - 32, titleX: x + 136, titleWidth: width - 250, titleY: s.marginY + 52, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 58, footer: 164 },
    christmas: { x: x + 16, width: width - 32, titleX: 400, titleWidth: width - 64, titleY: s.marginY + 44, titleSize: 34, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 64, footer: 88 },
    dialogue: { x: Math.max(66, x + 8), width: shareWidth - Math.max(66, x + 8) * 2, titleX: 400, titleWidth: shareWidth - Math.max(66, x + 8) * 2 - 24, titleY: Math.max(82, s.marginY + 34), titleSize: 30, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 40, footer: 96 },
  };
  // 独立渲染器不需要通用几何配置；电影字幕条等通用分页模型回退到纸张基线。
  return variants[layout] ?? variants.paper;
}
export function wrapShareTokens(ctx, tokens, width, s, family, size = s.size, indent = s.indent) {
  ctx.font = `${size}px ${family}`;
  const effectiveIndent = s.align === 'center' ? 0 : indent;
  const lines = []; let row = [], used = effectiveIndent * size, first = true;
  // 本次换行使用同一字号和字体，重复字符只测一次。
  const widths = new Map();
  const widthOf = token => {
    if (token.mask) return size * s.maskWidth;
    if (!widths.has(token.value)) widths.set(token.value, Math.max(0, ctx.measureText(token.value).width + (s.letter || 0)));
    return widths.get(token.value);
  };
  const flush = (paragraph = false) => {
    const trimmed = row.length ? Math.max(0, used - (row.at(-1).mask ? 0 : (s.letter || 0))) : used;
    lines.push({ tokens: row, width: trimmed, indent: first ? effectiveIndent * size : 0, paragraph, advance: size * s.leading + (paragraph ? size * s.paragraph : 0) });
    row = []; used = 0; first = false;
  };
  const overhangLimit = width + size * .48;
  const isWordChar = ch => /^[A-Za-z0-9]$/.test(ch);
  for (const token of tokens) {
    if (token.value === '\r') continue;
    if (token.value === '\n') {
      if (row.length || !lines.length) flush(true);
      else if (lines.at(-1).paragraph) lines.at(-1).advance += size * s.paragraph * .15;
      first = true; used = effectiveIndent * size; continue;
    }
    const item = { ...token, width: widthOf(token) };
    const isClose = !item.mask && closingPunctuation.test(item.value);
    if (row.length && used + item.width > width && (!isClose || used + item.width > overhangLimit)) {
      const carry = [];
      if (isClose) {
        while (row.length > 1 && !row.at(-1).mask && closingPunctuation.test(row.at(-1).value)) {
          const t = row.pop(); used -= t.width; carry.unshift(t);
        }
        if (row.length > 1) {
          const prev = row.pop(); used -= prev.width; carry.unshift(prev);
        }
      } else if (!item.mask && isWordChar(item.value) && row.length > 1 && !row.at(-1).mask && isWordChar(row.at(-1).value)) {
        let wordStart = row.length, wordW = 0;
        while (wordStart > 0 && !row[wordStart - 1].mask && isWordChar(row[wordStart - 1].value) && (row.length - wordStart) < 12) {
          wordStart--; wordW += row[wordStart].width;
        }
        if (wordStart > 0 && wordW + item.width < width * .42) {
          const moved = row.splice(wordStart);
          for (const t of moved) used -= t.width;
          carry.unshift(...moved);
        }
      }
      while (row.length > 1 && !row.at(-1).mask && openingPunctuation.test(row.at(-1).value)) {
        const t = row.pop(); used -= t.width; carry.unshift(t);
      }
      flush();
      for (const t of carry) { row.push(t); used += t.width; }
    }
    row.push(item); used += item.width;
  }
  if (row.length || !lines.length || tokens.at(-1)?.value === '\n') flush();
  return lines;
}
export function prepareShare(ctx, rawSettings, content, people, family) {
  const isCompact = rawSettings.ratio === 'compact';
  const s = {
    ...rawSettings,
    layout: resolveLayout(rawSettings.layout),
    ...(isCompact ? {
      size: Math.max(19, Math.round(rawSettings.size * .8)),
      leading: Math.max(1.52, +(rawSettings.leading * .88).toFixed(2)),
      paragraph: Math.max(.3, +(rawSettings.paragraph * .65).toFixed(2)),
      marginX: Math.max(42, Math.round(rawSettings.marginX * .74)),
      marginY: Math.max(28, Math.round(rawSettings.marginY * .72)),
    } : {}),
  };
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
  const commentText = [s.comment?.trim(), s.includeParaComments ? String(content.paragraphComments || '').slice(0, 400) : ''].filter(Boolean).join('\n\n');
  const commentTokens = commentText ? privateTokens(commentText, metaPeople, true) : [];
  if (Object.hasOwn(stationeryGeometry, s.layout)) {
    return prepareStationeryShare(ctx, s, content, people, family, { body, title, name, credit, commentTokens, metaPeople });
  }
  if (artLayouts.has(s.layout)) return prepareArtShare(ctx, s, content, people, family, { body, title, name, credit, commentTokens, metaPeople });
  const titleLetter = ['vogue', 'kinfolk', 'broadsheet', 'filmstrip', 'lookbook', 'cinnabar', 'ticket', 'butterfly', 'starlight', 'moonlit'].includes(s.layout) ? 2 : 1;
  const titleLines = title.length ? wrapShareTokens(ctx, title, g.titleWidth, { ...s, leading: 1.42, letter: titleLetter, paragraph: 0, align: g.titleAlign }, g.titleFont, g.titleSize, 0) : [];
  const metadata = [s.showChapter && !chapterInOrnament(s.layout) ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : '', s.moodTag?.trim() || ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  // 瑞士画报在标题下方绘制空心 ISSUE 副标，需为其让出高度，避免与小签、角色名重叠。
  const hollowReserve = s.layout === 'editorial' ? (s.ratio === 'landscape' ? 28 : 34) : 0;
  const metaY = (titleLines.length ? g.titleY + titleLines.length * g.titleSize * 1.42 + 12 : g.titleY) + hollowReserve;
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaW = ['vogue', 'brutalist', 'filmstrip', 'lookbook', 'editorial', 'director', 'bauhaus', 'polaroid', 'auroraglass', 'journal', 'archive', 'cat', 'diary', 'chiikawa'].includes(s.layout) ? g.titleWidth : g.width;
  const metaLines = metaTokens.length ? wrapShareTokens(ctx,metaTokens,metaW,{...s,letter:0,paragraph:0,align:'left'},family,14,0) : [];
  const nameY = metaY + metaLines.length * 21 + (metaLines.length ? 6 : 0);
  const nameLines = name.length ? wrapShareTokens(ctx,name,g.width-(hasAvatar?40:0),{...s,letter:0,paragraph:0,align:'left'},family,16,0) : [];
  const headerEnd = nameY + Math.max(nameLines.length*24,hasAvatar?32:0) + (name.length||hasAvatar?10:0);
  const minTop = s.layout === 'vogue' ? (s.ratio === 'landscape' ? Math.max(222, s.marginY + 174) : Math.max(354, s.marginY + 298))
    : s.layout === 'kinfolk' ? (s.ratio === 'landscape' ? Math.max(212, s.marginY + 164) : Math.max(312, s.marginY + 256))
    : s.layout === 'brutalist' ? (s.ratio === 'landscape' ? Math.max(194, s.marginY + 146) : Math.max(250, s.marginY + 196))
    : s.layout === 'broadsheet' ? Math.max(128, s.marginY + 80)
    : s.layout === 'filmstrip' ? (s.ratio === 'landscape' ? Math.max(194, s.marginY + 148) : Math.max(254, s.marginY + 206))
    : s.layout === 'lookbook' ? (s.ratio === 'landscape' ? Math.max(204, s.marginY + 158) : Math.max(320, s.marginY + 268))
    : s.layout === 'editorial' ? (s.ratio === 'landscape' ? Math.max(162, s.marginY + 102) : Math.max(204, s.marginY + 144))
    : s.layout === 'director' ? s.marginY + 26
    : s.layout === 'bauhaus' ? (s.ratio === 'landscape' ? Math.max(160, s.marginY + 112) : Math.max(206, s.marginY + 148))
    : s.layout === 'moonlit' ? (s.ratio === 'landscape' ? Math.max(152, s.marginY + 104) : Math.max(186, s.marginY + 128))
    : s.layout === 'polaroid' ? Math.max(316, s.marginY + 252)
    : s.layout === 'cinnabar' ? Math.max(116, s.marginY + 52)
    : s.layout === 'ticket' ? Math.max(124, s.marginY + 60)
    : s.layout === 'auroraglass' ? Math.max(110, s.marginY + 48)
    : s.layout === 'botanical' ? Math.max(130, s.marginY + 66)
    : s.layout === 'cat' ? (s.ratio === 'landscape' ? Math.max(178, s.marginY + 124) : Math.max(216, s.marginY + 160))
    : s.layout === 'butterfly' ? (s.ratio === 'landscape' ? 202 : 274)
    : s.layout === 'cinema' ? s.marginY + 304
    : s.layout === 'starlight' ? 388
    : s.layout === 'christmas' ? s.marginY + 132
    : s.layout === 'berlin' ? s.marginY + 48 : 0;
  const top = ['starlight', 'berlin', 'director'].includes(s.layout) ? minTop : Math.max(headerEnd + g.gap, minTop);
  const bodyIndent = ['starlight', 'berlin', 'director'].includes(s.layout) ? 0 : s.indent;
  const bodySize = s.size;
  const bodyLead = s.leading;
  const bodyFamily = s.layout === 'berlin' ? SHARE_FONTS.kai : s.layout === 'director' && s.font === 'song' ? SHARE_FONTS.hei : family;
  const lines = wrapShareTokens(ctx, body, g.width, { ...s, size: bodySize, leading: bodyLead }, bodyFamily, bodySize, bodyIndent);
  const interludeH = midInterludeHeight(s.layout);
  const isLong = s.ratio === 'long', isVariable = isLong || isCompact;
  const scale = isCompact ? 1 : (s.quality >= 1.5 ? 2 : 1);
  const safeHeight = isCompact ? MAX_CANVAS_SIDE : Math.floor(Math.min(MAX_CANVAS_SIDE / scale, MAX_CANVAS_PIXELS / (800 * scale * scale)));
  const commentSize = Math.max(15, Math.round(bodySize * .72));
  const commentW = Math.max(140, g.width - 28);
  const commentLines = commentTokens.length ? wrapShareTokens(ctx, commentTokens, commentW, { ...s, letter: .2, leading: 1.52, paragraph: 0, align: 'left' }, family, commentSize, 0) : [];
  const commentReserve = commentLines.length ? commentLines.length * commentSize * 1.52 + 38 : 0;
  const total = lines.reduce((n, line) => n + line.advance, 0) + interludeH + commentReserve;
  const desired = desiredHeightFor(s.ratio);
  const useG = ['dialogue', 'vogue', 'kinfolk', 'brutalist', 'broadsheet', 'filmstrip', 'lookbook', 'editorial', 'bauhaus', 'moonlit', 'polaroid', 'cinnabar', 'ticket', 'auroraglass', 'botanical', 'journal', 'archive', 'cat', 'butterfly', 'diary', 'starlight', 'chiikawa', 'christmas', 'berlin'].includes(s.layout);
  const footerX = s.layout === 'director' ? 56 : useG ? g.x : s.marginX;
  const footerRight = useG ? (800 - g.x - g.width) : s.marginX;
  const footerWidth = s.layout === 'director' ? Math.max(120, g.x - 72) : 800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
  const creditLines=credit.length?wrapShareTokens(ctx,credit,Math.max(120,footerWidth),{...s,letter:0,paragraph:0,align:'left'},family,13,0).length:0;
  const footerExtra=Math.max(0,creditLines-1)*19.5;
  // 底部装饰（火漆、朱印、播放条）需要的留白；正文与批注不进入该区域。
  const decorSet = new Set(String(s.decorations || '').split(',').map(value => value.trim()));
  const decorReserve = Math.max(decorSet.has('waxseal') || decorSet.has('cinnabarseal') ? 156 : 0, decorSet.has('musicbar') ? 108 : 0);
  const footerSpace = Math.max(g.footer + s.marginY / 2, decorReserve) + footerExtra;
  const needed = Math.max(650, Math.ceil(top + total + footerSpace));
  const overflow = isVariable && needed > safeHeight;
  const height = isVariable ? Math.min(needed, safeHeight) : desired;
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
  // 批注块尽量紧跟末页正文；仅当末页剩余高度不足时自动转入独立尾页，避免重叠或报错。
  if (commentLines.length) {
    const lastPg = pages.at(-1);
    const usedBottom = lastPg?.length ? (lastPg.at(-1).y - top + bodySize * bodyLead) : 0;
    if (lastPg?.length && usedBottom + commentReserve > pageCap) pages.push([]);
  }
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
  return { s, g, pages, interludeYs, height, top, family, titleLines, metaTokens, metaY, name, nameY, credit, commentLines, commentSize, speaker, hasAvatar, content, overflow, footerExtra, findings: privacyFindings([body, title, name, metaTokens, credit, commentTokens], people) };
}

const stationeryGeometry = {
  clipping: { x: 120, top: 560, footer: 124, creditY: 46, outer: '#b89e78', columns: 2 },
  airmail: { x: 120, top: 310, footer: 148, creditY: 100, outer: '#e4ded2', creditRight: 245 },
  vinyl: { x: 70, top: 570, footer: 164, creditY: 48, outer: '#121010' },
  vertical: { x: 90, top: 120, footer: 136, creditY: 40, outer: '#f2ead8' },
  calendar: { x: 140, top: 578, footer: 164, creditY: 95, outer: '#d9d1c2' },
  sticky: { x: 194, right: 174, top: 372, footer: 244, creditY: 52, outer: '#b48656', creditInk: '#fff1d4' },
  radio: { x: 72, top: 466, footer: 124, creditY: 56, outer: '#18244a' },
  library: { x: 155, top: 556, footer: 234, creditY: 48, outer: '#3d5045', creditInk: '#372b19' },
  typewriter: { x: 128, top: 268, footer: 250, creditY: 88, outer: '#241f1c' },
  starchart: { x: 132, top: 262, footer: 196, creditY: 96, outer: '#060a18', creditInk: '#cbb27e' },
};
const verticalPunctuation = {
  '，': '︐', '。': '︒', '、': '︑', '：': '︓', '；': '︔', '！': '︕', '？': '︖',
  '“': '﹁', '”': '﹂', '‘': '﹃', '’': '﹄', '「': '﹁', '」': '﹂', '『': '﹃', '』': '﹄',
  '（': '︵', '）': '︶', '《': '︽', '》': '︾', '—': '︱', '…': '︙',
};

function stationeryColumns(tokens, rows, indent) {
  const columns = [];
  let column = [], paragraphStart = true;
  for (const token of tokens) {
    if (token.value === '\r') continue;
    if (token.value === '\n') {
      if (column.length) columns.push(column);
      column = [];
      paragraphStart = true;
      continue;
    }
    if (paragraphStart) {
      column = Array.from({ length: Math.round(indent) }, () => ({ value: '　' }));
      paragraphStart = false;
    }
    column.push(token);
    if (column.length >= rows) {
      columns.push(column);
      column = [];
    }
  }
  if (column.length) columns.push(column);
  return columns;
}

function prepareStationeryShare(ctx, s, content, people, family, tokens) {
  const { body, title, name, credit, commentTokens, metaPeople } = tokens;
  const design = stationeryGeometry[s.layout];
  const marginAdjustment = Math.max(-18, Math.min(32, (s.marginX - 66) / 2));
  const x = design.x + (s.layout === 'vertical' ? marginAdjustment : Math.max(0, marginAdjustment));
  const right = (design.right ?? design.x) + (x - design.x);
  const width = shareWidth - x - right;
  const top = design.top + Math.max(0, s.marginY - 50);
  const footer = design.footer + Math.max(0, (s.marginY - 50) / 2);
  const vertical = s.layout === 'vertical';
  const twoColumns = design.columns === 2;
  const columnWidth = Math.max(42, s.size * 1.75);
  const bodyWidth = twoColumns ? (width - 26) / 2 : width;
  const rowHeight = Math.max(s.size + 8, s.size * s.leading);
  const commentSize = Math.max(15, Math.round(s.size * .68));
  const bodyRows = vertical ? [] : wrapShareTokens(ctx, body, bodyWidth, s, family);
  const commentWidth = vertical ? bodyWidth - columnWidth / 2 : bodyWidth;
  const commentRows = commentTokens.length ? wrapShareTokens(ctx, commentTokens, commentWidth,
    { ...s, align: 'left', leading: 1.52, paragraph: 0, letter: 0 }, family, commentSize, 0) : [];
  const metadata = [s.showChapter ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : '', s.moodTag?.trim()].filter(Boolean).join(' · ');
  const meta = privateTokens(metadata, metaPeople, true);
  const info = meta.length && name.length ? [...meta, ...privateTokens(' · ', [], false), ...name] : [...meta, ...name];
  const isVariable = ['long', 'compact'].includes(s.ratio);
  const minHeight = Math.max(top + footer + rowHeight * 3, vertical ? 780 : 0);
  const quality = s.quality;
  const safeHeight = Math.floor(Math.min(MAX_CANVAS_SIDE / quality, MAX_CANVAS_PIXELS / (shareWidth * quality ** 2)));
  const count = body.filter(t => !/^[\r\n]$/.test(t.value)).length;
  const columnCount = Math.max(1, Math.floor(width / columnWidth) - 2);
  const bodyHeight = vertical
    ? Math.max(14, Math.ceil(count / columnCount)) * rowHeight
    : Math.ceil(bodyRows.reduce((sum, line) => sum + line.advance, 0) / (design.columns || 1));
  const commentHeight = commentRows.reduce((sum, line) => sum + line.advance, 0);
  const needed = Math.ceil(Math.max(minHeight, top + bodyHeight + footer + commentHeight));
  const height = isVariable ? Math.min(needed, safeHeight) : desiredHeightFor(s.ratio);
  // 短画幅将整张卡片等比缩放，保留拍立得、唱片和日历比例。
  const designScale = Math.min(1, height / minHeight);
  const designHeight = height / designScale;
  const capacity = designHeight - top - footer;
  const rows = Math.max(3, Math.floor((capacity + .01) / rowHeight));
  const pages = [];
  if (vertical) {
    const columns = stationeryColumns(body, rows, s.indent);
    for (let i = 0; i < columns.length; i += columnCount) pages.push({ columns: columns.slice(i, i + columnCount) });
  }
  const units = [
    ...bodyRows.map(line => ({ line, size: s.size, comment: false })),
    ...commentRows.map(line => ({ line, size: commentSize, comment: true })),
  ];
  let entries = [], column = 0, y = 0;
  for (const item of units) {
    if (y && y + item.size + 8 > capacity + .1) {
      if (!twoColumns || column === 1) {
        pages.push({ entries });
        entries = [];
        column = 0;
      } else column = 1;
      y = 0;
    }
    entries.push({ ...item, y: top + y, column });
    y += item.line.advance;
  }
  if (entries.length || !pages.length) pages.push({ entries });
  if (twoColumns && entries.length > 1) {
    // 尾页的两栏按正文高度均分，短摘录也保留剪报的双栏结构。
    const half = entries.reduce((total, item) => total + item.line.advance, 0) / 2;
    let rightColumn = false, used = 0;
    entries.forEach((item, i) => {
      if (!rightColumn && i > 0 && (used + item.line.advance / 2 > half || i === entries.length - 1)) {
        rightColumn = true;
        used = 0;
      }
      item.column = rightColumn ? 1 : 0;
      item.y = top + used;
      used += item.line.advance;
    });
  }
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  return {
    s, content, family, design, designScale, designHeight, height, top, width, bodyWidth, rows, rowHeight,
    columnWidth, pages, hasAvatar, labels: { title, name, meta, info, credit },
    g: { x, width }, overflow: isVariable && needed > safeHeight,
    findings: privacyFindings([body, title, name, meta, credit, commentTokens], people),
  };
}

function renderStationeryShare(canvas, model, page, resources, scale) {
  const { s, height, design, designHeight, designScale, g, bodyWidth, family, rowHeight, columnWidth } = model;
  canvas.width = Math.round(shareWidth * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.textBaseline = 'top';
  ctx.fillStyle = design.outer;
  ctx.fillRect(0, 0, shareWidth, height);
  const current = model.pages[page] ?? { entries: [] };
  const ink = readable(s.ink, s.paper);
  const accent = readable(s.accent, s.paper);
  const labels = { ...model.labels, track: current.entries?.find(item => !item.comment)?.line.tokens ?? [] };
  const drawLabel = (key, x, y, size, color, width, align = 'left') => {
    if (!labels[key].length) return;
    const style = { ...s, letter: 0, lineStyle: 'none' };
    const [line] = wrapShareTokens(ctx, labels[key], width, style, family, size, 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y - 3, width + 1, size + 8); ctx.clip();
    drawShareLine(ctx, line, x, y, style, family, size, align, width, color);
    ctx.restore();
  };

  ctx.save();
  ctx.translate(shareWidth * (1 - designScale) / 2, 0);
  ctx.scale(designScale, designScale);
  const headings = [];
  const photo = ['clipping', 'airmail', 'vinyl', 'sticky'].includes(s.layout) ? slotPhoto(resources, s, 1, resources.art) : null;
  SHARE_STATIONERY_ART[s.layout](ctx, {
    ...model, height: designHeight, x: g.x, size: s.size, ink, paper: s.paper, accent: s.accent,
    filter: value => slotFilterCss(s.photo1Filter, value),
    label: (...args) => headings.push([ctx.getTransform(), args]),
  }, photo);
  if (resources.background && resources.background !== photo) {
    ctx.save();
    ctx.globalAlpha = s.bgOpacity * (1 - s.fade);
    ctx.filter = `blur(${s.blur}px)`;
    sharePhoto(ctx, resources.background, 0, 0, shareWidth, designHeight, s.fit, s.posX, s.posY);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = s.overlay; ctx.globalAlpha = s.overlayOpacity * s.bgOpacity;
    ctx.fillRect(0, 0, shareWidth, designHeight);
    ctx.restore();
  }
  drawPaperTexture(ctx, s, designHeight, current.entries?.map(entry => ({ ...entry.line, y: entry.y })));
  ctx.restore();

  drawUserStickers(ctx, s, height, page, model.pages.length, resources.userStickers, 'under');
  ctx.save();
  ctx.translate(shareWidth * (1 - designScale) / 2, 0);
  ctx.scale(designScale, designScale);
  for (const [transform, args] of headings) {
    ctx.save(); ctx.setTransform(transform); drawLabel(...args); ctx.restore();
  }
  if (s.layout === 'vertical') {
    const drawColumn = (tokens, x, y, size, advance, style) => {
      ctx.font = `${size}px ${family}`;
      tokens.forEach((token, i) => {
        const value = verticalPunctuation[token.value] ?? token.value;
        const tokenWidth = token.mask ? Math.min(size + 14, columnWidth - 6) : ctx.measureText(value).width;
        drawShareLine(ctx, { tokens: [{ ...token, value, width: tokenWidth }], width: tokenWidth },
          x - tokenWidth / 2, y + i * advance, style, family, size, 'center', tokenWidth, ink);
      });
    };
    const right = shareWidth - g.x;
    const titleSize = Math.max(22, s.size);
    drawColumn(labels.title.slice(0, model.rows), right - columnWidth / 2, model.top, titleSize, rowHeight, { ...s, lineStyle: 'none' });
    current.columns?.forEach((column, i) => {
      drawColumn(column, right - columnWidth * (i + 1.5), model.top, s.size, rowHeight, s);
    });
    drawLabel('info', g.x + 42, model.top - 62, 14, ink, g.width - 100);
  }
  for (const { line, y, column, size, comment } of current.entries ?? []) {
    const firstX = s.layout === 'vertical' ? g.x + columnWidth / 2 : g.x;
    const width = s.layout === 'vertical' ? bodyWidth - columnWidth / 2 : bodyWidth;
    const x = firstX + (column ? bodyWidth + 26 : 0);
    drawShareLine(ctx, line, x, y, s, family, size, comment ? 'left' : s.align, width, comment ? accent : ink);
  }
  if (model.hasAvatar && resources.avatar) {
    const x = s.layout === 'airmail' ? 340 : 708;
    ctx.save(); ctx.beginPath(); ctx.arc(x + 14, 27, 14, 0, 2 * Math.PI);
    ctx.clip(); ctx.drawImage(resources.avatar, x, 13, 28, 28); ctx.restore();
  }
  const creditX = s.layout === 'sticky' ? 48 : g.x;
  const creditWidth = (design.creditRight ?? g.width) - (s.showPage ? 64 : 0);
  const creditY = designHeight - design.creditY;
  const creditInk = design.creditInk ?? ink;
  drawLabel('credit', creditX, creditY, 13, creditInk, creditWidth);
  if (s.showPage) {
    ctx.font = '13px system-ui'; ctx.fillStyle = creditInk; ctx.textAlign = 'right';
    ctx.fillText(`${page + 1} / ${model.pages.length}`, creditX + creditWidth + 64, creditY);
    ctx.textAlign = 'left';
  }
  drawCardFrameOverlay(ctx, s, designHeight);
  drawShareDecorations(ctx, { ...model, height: designHeight, renderPage: page }, resources.decorationImages);
  ctx.restore();
  drawUserStickers(ctx, s, height, page, model.pages.length, resources.userStickers, 'over');
  return { width: canvas.width, height: canvas.height };
}

// 艺术书签单独计算文字区；缩略图、预览与 PNG 使用同一模型。
function prepareArtShare(ctx, s, content, people, family, tokens) {
  const { body, title, name, credit, commentTokens = [], metaPeople } = tokens;
  const oil = s.layout === 'forestquote', manuscript = s.layout === 'inkletter';
  const inset = Math.max(46, Math.min(104, s.marginX * .72));
  const x = oil ? inset : manuscript ? 104 + (s.marginX - 70) * .45 : 430 + (s.marginX - 70) * .28;
  const width = oil || manuscript ? 800 - x * 2 : 764 - x;
  const bodySize = oil ? Math.min(44, s.size + 8) : s.size;
  const bodyFamily = s.font === 'song' && manuscript ? SHARE_FONTS.hei : family;
  const titleSize = oil ? 24 : manuscript ? 54 : 34;
  const titleFamily = manuscript ? SHARE_FONTS.kai : oil ? SHARE_FONTS.song : SHARE_FONTS.hei;
  const titleLines = title.length ? wrapShareTokens(ctx, title, width, { ...s, letter: oil ? 2 : 1, leading: 1.24, paragraph: 0, align: oil || manuscript ? 'center' : 'left' }, titleFamily, titleSize, 0) : [];
  const metadata = [s.showChapter && s.layout !== 'bookspread' ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : '', s.moodTag?.trim() || ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  const small = (values, size, w = width) => values.length ? wrapShareTokens(ctx, values, w, { ...s, letter: 0, leading: 1.5, paragraph: 0, align: 'left' }, family, size, 0) : [];
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaLines = small(metaTokens, 12), nameLines = small(name, 15, width - (hasAvatar ? 38 : 0)), creditLines = small(credit, 11, width - (s.showPage ? 65 : 0));
  const commentSize = Math.max(15, Math.round(bodySize * .68));
  const commentLines = commentTokens.length ? wrapShareTokens(ctx, commentTokens, Math.max(140, width - 24), { ...s, letter: .2, leading: 1.5, paragraph: 0, align: 'left' }, family, commentSize, 0) : [];
  const commentReserve = commentLines.length ? commentLines.length * commentSize * 1.5 + 34 : 0;
  const titleH = titleLines.length * titleSize * 1.24;
  const metaH = metaLines.length * 18;
  const nameH = Math.max(nameLines.length * 22.5, hasAvatar ? 28 : 0);
  const creditH = Math.max(creditLines.length * 16.5, s.showPage ? 16.5 : 0);
  const headerH = titleH + metaH + nameH;
  const titleY = s.marginY + (manuscript ? 22 : 18);
  const top = oil ? s.marginY + 34 : titleY + headerH + (manuscript ? 42 : 44);
  const footerSpace = oil ? headerH + creditH + 98 : creditH + (manuscript ? 94 : 64);
  const lines = wrapShareTokens(ctx, body, width, { ...s, size: bodySize }, bodyFamily, bodySize, 0);
  const total = lines.reduce((n, line) => n + line.advance, 0) + commentReserve;
  const isLong = s.ratio === 'long', isCompact = s.ratio === 'compact', isVariable = isLong || isCompact;
  const scale = isCompact ? 1 : (s.quality >= 1.5 ? 2 : 1);
  const safeHeight = isCompact ? MAX_CANVAS_SIDE : Math.floor(Math.min(MAX_CANVAS_SIDE / scale, MAX_CANVAS_PIXELS / (800 * scale * scale)));
  const desired = desiredHeightFor(s.ratio);
  const needed = Math.max(manuscript ? 860 : 650, Math.ceil(top + total + footerSpace));
  const height = isVariable ? Math.min(needed, safeHeight) : desired;
  const capacity = height - top - footerSpace;
  if (capacity < bodySize * s.leading) throw new Error('标题或页边距占用过多，请缩短标题、减小留白或选择较长画幅。');
  const pages = []; let page = [], used = 0;
  for (const line of lines) {
    if (page.length && used + bodySize * s.leading > capacity) { pages.push(page); page = []; used = 0; }
    page.push({ ...line, y: top + used }); used += line.advance;
  }
  if (page.length) pages.push(page);
  if (commentLines.length) {
    const lastPg = pages.at(-1);
    const usedBottom = lastPg?.length ? (lastPg.at(-1).y - top + bodySize * s.leading) : 0;
    if (lastPg?.length && usedBottom + commentReserve > capacity) pages.push([]);
  }
  // 森间油画在可用区域内垂直居中，落款始终独占底部空间。
  if (oil) for (const pg of pages) {
    const blockH = pg.length ? pg.at(-1).y - top + bodySize * s.leading : 0;
    const shift = Math.max(0, (capacity - blockH) / 2);
    for (const line of pg) line.y += shift;
  }
  return { s, g: { x, width, titleSize, titleFont: titleFamily }, height, top, family, bodyFamily, bodySize,
    titleY, titleH, headerH, footerSpace, creditH, titleLines, metaLines, nameLines, creditLines, commentLines, commentSize, hasAvatar,
    pages, content, overflow: isVariable && needed > safeHeight,
    findings: privacyFindings([body, title, name, metaTokens, credit, commentTokens], people) };
}

function renderArtShare(canvas, model, page, resources, scale) {
  const { s, g, height, bodyFamily, bodySize } = model;
  if (800 * height * scale * scale > MAX_CANVAS_PIXELS + 800 || height * scale > MAX_CANVAS_SIDE + 1) throw new Error('图片超过设备安全尺寸，请使用分页图。');
  canvas.width = Math.round(800 * scale); canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.textBaseline = 'top';
  const oil = s.layout === 'forestquote', manuscript = s.layout === 'inkletter';
  const ink = oil ? '#fffdf5' : readable(s.ink, s.paper);
  const lines = model.pages[page] || [];
  const text = (rows, x, y, size, font, align = 'left', width = g.width, color = ink, leading = 1.5) => {
    for (let i = 0; i < rows.length; i++) drawShareLine(ctx, rows[i], x, y + i * size * leading, { ...s, letter: 0, lineStyle: 'none' }, font, size, align, width, color);
  };
  const photo = (img, x, y, w, h, filterCss = 'none') => {
    if (!img) return;
    const custom = img === resources.background;
    ctx.save();
    ctx.filter = `${filterCss !== 'none' ? filterCss : ''} ${custom ? `blur(${s.blur}px)` : ''}`.trim() || 'none';
    if (custom) ctx.globalAlpha = s.bgOpacity * (1 - s.fade);
    sharePhoto(ctx, img, x, y, w, h, custom ? s.fit : 'cover', s.posX, s.posY); ctx.restore();
    if (custom) { ctx.save(); ctx.fillStyle = s.overlay; ctx.globalAlpha = s.overlayOpacity; ctx.fillRect(x, y, w, h); ctx.restore(); }
  };
  const grain = (x, y, w, h, color, alpha) => {
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
    for (let yy = y; yy < y + h; yy += 4) for (let xx = x + (yy * 7 % 11); xx < x + w; xx += 13) ctx.fillRect(xx, yy, .8, .8);
    ctx.restore();
  };
  const titleY = oil ? height - model.footerSpace + 30 : model.titleY;
  if (oil) {
    ctx.fillStyle = '#1e2416'; ctx.fillRect(0, 0, 800, height);
    photo(resources.art, 0, 0, 800, height);
    if (resources.background) drawShareBackground(ctx, { ...s, paper: '#1e2416' }, height, resources.background);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(10,14,7,.18)'); shade.addColorStop(.5, 'rgba(10,14,7,.28)'); shade.addColorStop(1, 'rgba(8,11,5,.68)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 800, height);
    const vig = ctx.createRadialGradient(400, height * .44, 180, 400, height * .44, Math.max(520, height * .7));
    vig.addColorStop(0, 'rgba(220,185,115,.08)'); vig.addColorStop(1, 'rgba(6,9,4,.46)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, 800, height);
    grain(0, 0, 800, height, '#e3d8aa', .048);
    ctx.save(); ctx.fillStyle = '#d9bc82'; ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.arc(400, titleY - 16, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#faf5ea'; ctx.globalAlpha = .52; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(400, titleY - 16, 9, 0, Math.PI * 2); ctx.stroke();
    shareRule(ctx, 346, titleY - 16, 38, '#d9bc82', .38, .9);
    shareRule(ctx, 416, titleY - 16, 38, '#d9bc82', .38, .9);
    ctx.restore();
  } else if (manuscript) {
    ctx.fillStyle = '#141413'; ctx.fillRect(0, 0, 800, height);
    ctx.fillStyle = s.paper; ctx.fillRect(30, 22, 740, height - 44);
    const paper = resources.background || resources.art;
    if (paper) { ctx.save(); ctx.globalAlpha = resources.background ? 1 : .88; photo(paper, 30, 22, 740, height - 44); ctx.restore(); }
    grain(30, 22, 740, height - 44, ink, .04);
    ctx.save(); ctx.strokeStyle = s.accent || ink; ctx.lineCap = 'round';
    if (model.titleLines.length) {
      ctx.globalAlpha = .65; ctx.lineWidth = 1.6;
      const underY = model.titleY + model.titleH + 2;
      ctx.beginPath(); ctx.moveTo(230, underY); ctx.quadraticCurveTo(400, underY - 4, 570, underY + 1); ctx.stroke();
    }
    // 手写页边批注严格落在左右留白与页脚，绝不划穿正文字符。
    if (lines[0]) {
      const y0 = lines[0].y + 4, yEnd = lines[Math.min(2, lines.length - 1)].y + bodySize;
      ctx.globalAlpha = .52; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(g.x - 16, y0); ctx.quadraticCurveTo(g.x - 24, (y0 + yEnd) / 2, g.x - 16, yEnd); ctx.stroke();
    }
    if (lines[1]) {
      const y = lines[1].y + bodySize * .48;
      ctx.globalAlpha = .72; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(g.x - 52, y); ctx.lineTo(g.x - 22, y); ctx.moveTo(g.x - 30, y - 4.5); ctx.lineTo(g.x - 21, y); ctx.lineTo(g.x - 30, y + 4.5); ctx.stroke();
    }
    if (lines[3]) shareRule(ctx, g.x, lines[3].y + bodySize + 6, Math.min(210, lines[3].width), s.accent || ink, .38, 1.2);
    ctx.globalAlpha = .78; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(46, height - 46); ctx.quadraticCurveTo(168, height - 50, 286, height - 53); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(148, height - 28); ctx.lineTo(170, height - 88); ctx.lineTo(164, height - 30); ctx.stroke();
    ctx.restore();
  } else {
    ctx.fillStyle = '#121211'; ctx.fillRect(0, 0, 800, height);
    photo(slotPhoto(resources, s, 1, resources.art), 24, 24, 376, height - 48, slotFilterCss(s.photo1Filter, 'grayscale(1) contrast(1.06)'));
    const leftShade = ctx.createLinearGradient(24, height - 260, 24, height - 24);
    leftShade.addColorStop(0, 'rgba(0,0,0,0)'); leftShade.addColorStop(1, 'rgba(8,8,8,.62)');
    ctx.fillStyle = leftShade; ctx.fillRect(24, 24, 376, height - 48);
    ctx.fillStyle = s.paper; ctx.fillRect(400, 24, 376, height - 48);
    ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = .12; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(400, 24); ctx.lineTo(400, height - 24); ctx.stroke(); ctx.restore();
    grain(400, 24, 376, height - 48, ink, .055);
    if (s.showChapter) {
      ctx.save(); ctx.font = '800 64px Georgia, serif'; ctx.fillStyle = '#f5f2e9'; ctx.globalAlpha = .9;
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 10;
      ctx.fillText(String(model.content.chapter).padStart(2, '0'), 46, 44); ctx.restore();
    }
    if (model.titleLines.length) {
      ctx.save(); ctx.translate(48, height - 156);
      const leftTitle = wrapShareTokens(ctx, model.titleLines.flatMap(l => l.tokens), 316, { ...s, letter: 1, leading: 1.25, paragraph: 0 }, SHARE_FONTS.song, 34, 0);
      text(leftTitle.slice(0, 2), 0, 0, 34, SHARE_FONTS.song, 'left', 316, '#f4f1e6', 1.25);
      shareRule(ctx, 0, -14, 48, '#f4f1e6', .65, 1.4);
      ctx.restore();
    }
    shareRule(ctx, g.x, model.top - 20, g.width, ink, .24, 1);
    shareRule(ctx, g.x, height - model.creditH - 48, g.width, ink, .2, .9);
  }
  const align = oil || manuscript ? 'center' : 'left';
  drawUserStickers(ctx, s, height, page, model.pages.length, resources.userStickers, 'under');
  text(model.titleLines, g.x, titleY, g.titleSize, g.titleFont, align, g.width, oil ? '#faf5ea' : ink, 1.24);
  let metaY = titleY + model.titleH + 6;
  text(model.metaLines, g.x, metaY, 12, model.family, align, g.width, oil ? '#d6ccb4' : ink); metaY += model.metaLines.length * 18;
  let nameX = g.x;
  if (model.hasAvatar && resources.avatar) {
    ctx.save(); ctx.beginPath(); ctx.arc(nameX + 14, metaY + 14, 14, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(resources.avatar, nameX, metaY, 28, 28); ctx.restore(); nameX += 38;
  }
  text(model.nameLines, nameX, metaY, 15, model.family, model.hasAvatar ? 'left' : align, g.width - (nameX - g.x), oil ? '#e8dfc9' : ink);
  if (oil) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.68)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2; }
  for (const line of lines) drawShareLine(ctx, line, g.x, line.y, oil ? { ...s, lineColor: '#d9bc82' } : s, bodyFamily, bodySize, oil ? 'center' : s.align, g.width, ink);
  if (oil) ctx.restore();
  if (page === model.pages.length - 1 && model.commentLines?.length) {
    const cy = lines.length ? lines.at(-1).y + bodySize * s.leading + 14 : model.top + 8;
    drawCommentBlock(ctx, model.commentLines, g.x, cy, g.width, model.commentSize, model.family, oil ? '#fffdf5' : ink, oil ? '#d9bc82' : (s.accent || ink), oil ? '#1e2416' : s.paper, s);
  }
  const footerY = height - model.creditH - (manuscript ? 62 : 34);
  text(model.creditLines, g.x, footerY, 11, model.family, manuscript ? 'right' : oil ? 'center' : 'left', g.width - (s.showPage ? 65 : 0), oil ? '#cfc4a8' : ink);
  if (s.showPage) {
    ctx.font = '11px system-ui'; ctx.fillStyle = oil ? '#cfc4a8' : ink; ctx.textAlign = 'right';
    ctx.fillText(`${page + 1} / ${model.pages.length}`, g.x + g.width, footerY); ctx.textAlign = 'left';
  }
  drawShareDecorations(ctx, { ...model, renderPage: page }, resources.decorationImages);
  drawUserStickers(ctx, s, height, page, model.pages.length, resources.userStickers, 'over');
  return { width: canvas.width, height: canvas.height };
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
function drawRibbonBow(ctx, cx, cy, scale, color, alpha = .8) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
  ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(dir * 6, -9, dir * 18, -8, dir * 16, 0);
    ctx.bezierCurveTo(dir * 16, 7, dir * 6, 5, 0, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 1, 1);
    ctx.quadraticCurveTo(dir * 7, 7, dir * 11, 13); ctx.stroke();
  }
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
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
function drawStickerFit(ctx, img, cx, cy, maxW, maxH, angle = 0) {
  if (!img) return;
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.min(maxW / iw, maxH / ih);
  const w = iw * scale, h = ih * scale;
  ctx.save(); ctx.translate(cx, cy); if (angle) ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function drawNordicPineBranch(ctx, cx, cy, dir, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(dir, 1);
  ctx.strokeStyle = color; ctx.globalAlpha = .58; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(42, -10, 84, -2); ctx.stroke();
  for (let i = 1; i <= 7; i++) {
    const px = i * 11, py = -Math.sin(i / 7 * Math.PI) * 6;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 9, py - 11); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 8, py + 10); ctx.stroke();
  }
  ctx.fillStyle = '#c95043'; ctx.globalAlpha = .85;
  ctx.beginPath(); ctx.arc(28, -4, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(54, -5, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function buildTicketPath(ctx, x, y, w, h, r, stubY, sr) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
  ctx.arc(x + w, y, r, Math.PI, Math.PI * .5, true);
  if (stubY > y + r + sr && stubY < y + h - r - sr) {
    ctx.lineTo(x + w, stubY - sr);
    ctx.arc(x + w, stubY, sr, -Math.PI * .5, Math.PI * .5, true);
  }
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w, y + h, r, -Math.PI * .5, Math.PI, true);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x, y + h, r, 0, -Math.PI * .5, true);
  if (stubY > y + r + sr && stubY < y + h - r - sr) {
    ctx.lineTo(x, stubY + sr);
    ctx.arc(x, stubY, sr, Math.PI * .5, -Math.PI * .5, true);
  }
  ctx.lineTo(x, y + r);
  ctx.arc(x, y, r, Math.PI * .5, 0, true);
  ctx.closePath();
}
function drawBotanicalSprig(ctx, cx, cy, scale, angle, color, inkColor, flip = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale * flip, scale);
  ctx.strokeStyle = inkColor; ctx.lineCap = 'round';
  ctx.globalAlpha = .46; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, 62); ctx.bezierCurveTo(-6, 26, 8, -16, 22, -56); ctx.stroke();
  const leaves = [
    [-4, 42, -26, 28, -22, 10, .24], [2, 34, 24, 24, 26, 6, .2],
    [2, 14, -24, 0, -18, -18, .26], [8, 4, 28, -6, 28, -24, .22],
    [12, -16, -14, -30, -8, -46, .24], [16, -24, 32, -34, 30, -50, .2],
    [22, -56, 16, -74, 28, -80, .26],
  ];
  for (const [sx, sy, cpx, cpy, ex, ey, a] of leaves) {
    ctx.save();
    ctx.fillStyle = color; ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cpx, cpy, ex, ey); ctx.quadraticCurveTo(sx + (ex - sx) * .55, sy + (ey - sy) * .72, sx, sy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = color; ctx.globalAlpha = .55; ctx.lineWidth = 1; ctx.stroke();
    ctx.globalAlpha = .34; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo((sx + ex) / 2, (sy + ey) / 2); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = mixHex(color, '#c89e5c', .55); ctx.globalAlpha = .65;
  for (const [bx, by] of [[-12, 22], [18, -10], [8, -40]]) { ctx.beginPath(); ctx.arc(bx, by, 2.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function drawCinnabarSeal(ctx, x, y, size, color) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = color; ctx.globalAlpha = .88;
  roundShareRect(ctx, 0, 0, size, size, 3);
  ctx.strokeStyle = '#fff9ee'; ctx.globalAlpha = .85; ctx.lineWidth = 1.4;
  strokeRoundRect(ctx, 3.5, 3.5, size - 7, size - 7, 1.5);
  // 石刻自然残边缺口
  ctx.fillStyle = '#f5eedc'; ctx.globalAlpha = .55;
  for (const [nx, ny, nw, nh] of [[0, 11, 2.5, 3], [size - 2.5, 24, 2.5, 3.5], [14, 0, 3.5, 2], [26, size - 2, 3, 2]]) ctx.fillRect(nx, ny, nw, nh);
  ctx.fillStyle = '#fff9ee'; ctx.globalAlpha = .95; ctx.font = `600 ${Math.round(size * .36)}px ${SHARE_FONTS.kai}`; ctx.textAlign = 'center';
  ctx.fillText('藏书', size / 2, 6); ctx.fillText('拾遗', size / 2, size * .48 + 3);
  ctx.restore();
}
function shareOrnaments(ctx, model, resources) {
  const { s, g, height, top } = model;
  const footerHeight=height-model.footerExtra;
  const chapterPad = String(model.content.chapter).padStart(2, '0');
  const pageIdx = (model.renderPage ?? 0) + 1;
  const interludeY = model.interludeYs?.[model.renderPage ?? 0] ?? null;
  ctx.save();
  if (s.layout === 'dialogue') {
    const bg = s.paper || '#faf8f2';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    const hy = Math.max(26, s.marginY - 14);
    ctx.fillStyle = accent; ctx.globalAlpha = .82; ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(s.showChapter ? `SCREENPLAY  //  SCENE ${chapterPad}` : 'SCREENPLAY  //  DIALOGUE', g.x, hy);
    ctx.textAlign = 'right'; ctx.fillStyle = ink; ctx.globalAlpha = .56;
    ctx.fillText(`FOLIO ${String(pageIdx).padStart(2, '0')} / ${String(model.pages.length).padStart(2, '0')}`, g.x + g.width, hy);
    ctx.textAlign = 'left';
    shareRule(ctx, g.x, hy + 18, g.width, ink, .72, 1.8);
    shareRule(ctx, g.x, hy + 22, g.width, accent, .45, .8);
    shareRule(ctx, g.x, top - 18, g.width, ink, .18, 1);
    ctx.strokeStyle = accent; ctx.globalAlpha = .24; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(g.x - 16, top); ctx.lineTo(g.x - 16, footerHeight - 78); ctx.stroke();
    shareRule(ctx, g.x, footerHeight - 72, g.width, ink, .25, 1);
    ctx.fillStyle = accent; ctx.globalAlpha = .58; ctx.font = '600 9.5px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('CUT TO  ·  END OF SCENE', g.x + g.width, footerHeight - 88);
    ctx.textAlign = 'left';
  } else if (s.layout === 'vogue') {
    // 时尚画刊：高反差衬线刊头 + 精裁静物摄影画窗 + 右侧竖排图注 + 刊期条码
    const bg = s.paper || '#f9f6f0';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    ctx.fillStyle = ink; ctx.globalAlpha = .016;
    for (let yy = 8; yy < height; yy += 9) for (let xx = 8 + (yy * 5 % 19); xx < 800; xx += 29) ctx.fillRect(xx, yy, 1, 1);
    ctx.globalAlpha = 1;
    const isLand = s.ratio === 'landscape';
    const topY = Math.max(22, s.marginY - 16);
    ctx.save();
    ctx.fillStyle = ink; ctx.globalAlpha = .68; ctx.font = `600 9.5px ${SHARE_FONTS.hei}`;
    ctx.fillText('SEASONAL  ISSUE   ·   LITERARY  SUPPLEMENT', g.x, topY);
    ctx.textAlign = 'right';
    ctx.fillText(s.showChapter ? `VOL. XXIV  ·  N° ${chapterPad}` : 'VOL. XXIV  ·  EDITION', g.x + g.width, topY);
    ctx.textAlign = 'left';
    const mastY = topY + 14;
    ctx.fillStyle = ink; ctx.globalAlpha = .94;
    ctx.font = `700 ${isLand ? 30 : 40}px Georgia, "Times New Roman", serif`;
    ctx.fillText('F O L I O', g.x, mastY);
    ctx.fillStyle = accent; ctx.globalAlpha = .78; ctx.font = 'italic 12px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText('Collection Privée', g.x + g.width, mastY + (isLand ? 12 : 18));
    ctx.textAlign = 'left';
    const lineY = mastY + (isLand ? 36 : 46);
    shareRule(ctx, g.x, lineY, g.width, ink, .78, 1.5);
    shareRule(ctx, g.x, lineY + 4, g.width, ink, .24, .75);
    // 精裁静物摄影画窗
    const fy = lineY + 12, fw = g.width - 26, fh = isLand ? 84 : 182;
    const img = slotPhoto(resources, s, 1, resources.art || resources.scene);
    ctx.fillStyle = mixHex(bg, ink, .08); ctx.fillRect(g.x, fy, fw, fh);
    if (img) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, img, g.x, fy, fw, fh, 'cover', s.posX, s.posY);
      ctx.restore();
    } else {
      const vg = ctx.createLinearGradient(g.x, fy, g.x + fw, fy + fh);
      vg.addColorStop(0, mixHex(bg, accent, .18)); vg.addColorStop(1, mixHex(bg, ink, .24));
      ctx.fillStyle = vg; ctx.fillRect(g.x, fy, fw, fh);
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .16; ctx.lineWidth = 1; ctx.strokeRect(g.x, fy, fw, fh);
    // 左下角杂志折页角标
    ctx.globalAlpha = .92; ctx.fillStyle = bg; ctx.fillRect(g.x + 12, fy + fh - 30, 126, 20);
    ctx.fillStyle = accent; ctx.globalAlpha = .9; ctx.font = 'italic 10px Georgia, serif';
    ctx.fillText(s.showChapter ? `Feature  ·  Ch.${chapterPad}` : 'Feature  ·  Story', g.x + 20, fy + fh - 25);
    // 右侧 90° 竖排图注
    ctx.save();
    ctx.translate(g.x + g.width - 6, fy + 4); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = ink; ctx.globalAlpha = .52; ctx.font = '600 8.5px system-ui, sans-serif';
    ctx.fillText(isLand ? 'EDITORIAL  STILL' : 'PHOTOGRAPH  ·  EDITORIAL  ARCHIVE', 0, 0);
    ctx.restore();
    ctx.restore();
    shareRule(ctx, g.x, top - 18, 44, accent, .72, 2);
    shareRule(ctx, g.x, footerHeight - 76, g.width, ink, .32, 1);
    // 右下杂志条码微标
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .42;
    const bars = [2, 1, 2, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2];
    let bx0 = g.x + g.width - 54;
    for (let i = 0; i < bars.length; i++) {
      if (i % 2 === 0) ctx.fillRect(bx0, footerHeight - 100, bars[i] * 1.4, 14);
      bx0 += bars[i] * 1.6 + 1;
    }
    ctx.restore();
  } else if (s.layout === 'kinfolk') {
    // 慢生活志：静奢画廊大留白 + 居中微字距眉标 + 非对称静物图框与斜体编号图注
    const bg = s.paper || '#f6f3ec';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    const isLand = s.ratio === 'landscape';
    ctx.fillStyle = ink; ctx.globalAlpha = .016;
    for (let yy = 8; yy < height; yy += 9) for (let xx = 8 + (yy * 7 % 23); xx < 800; xx += 29) ctx.fillRect(xx, yy, .9, .9);
    ctx.globalAlpha = 1;
    const topY = Math.max(24, s.marginY - 12);
    ctx.save();
    ctx.fillStyle = accent; ctx.globalAlpha = .78; ctx.font = '600 9.5px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('E S S A Y   &   S T I L L   L I F E', 400, topY);
    ctx.textAlign = 'left';
    shareRule(ctx, 372, topY + 18, 56, accent, .38, .9);
    const fy = topY + 30;
    const fw = isLand ? 196 : Math.round(g.width * .42), fh = isLand ? 104 : 158;
    const img = slotPhoto(resources, s, 1, resources.art || resources.scene);
    ctx.fillStyle = mixHex(bg, accent, .1); ctx.fillRect(g.x, fy, fw, fh);
    if (img) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, img, g.x, fy, fw, fh, 'cover', s.posX, s.posY);
      ctx.restore();
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .1; ctx.lineWidth = 1; ctx.strokeRect(g.x, fy, fw, fh);
    // 右侧画廊留白区铅线与图注
    const cx = g.x + fw + 26, cw = g.x + g.width - cx;
    if (cw > 110) {
      shareRule(ctx, cx, fy + 16, Math.min(84, cw), accent, .35, .8);
      ctx.fillStyle = ink; ctx.globalAlpha = .74; ctx.font = 'italic 12px Georgia, serif';
      ctx.fillText(s.showChapter ? `Fig. ${chapterPad} — Quiet Hours` : 'Fig. 01 — Quiet Hours', cx, fy + 32);
      ctx.globalAlpha = .48; ctx.font = '10.5px Georgia, serif';
      ctx.fillText('Notes on Paper & Light', cx, fy + 52);
      ctx.globalAlpha = .56; ctx.font = `500 9.5px ${SHARE_FONTS.hei}`;
      ctx.fillText(isLand ? 'ISSUE  STILL' : 'THE  SLOW  ISSUE', cx, fy + fh - 16);
    }
    ctx.restore();
    shareRule(ctx, 290, top - 20, 220, accent, .26, .9);
    shareRule(ctx, 280, footerHeight - 76, 240, accent, .26, .9);
  } else if (s.layout === 'brutalist') {
    // 先锋特集：东京 POPEYE / 瑞士网格 1px 线框表头 + 裁切十字线 + 黑白建筑影框
    const bg = s.paper || '#f2f1ec';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    const isLand = s.ratio === 'landscape';
    ctx.save();
    // 四角印刷裁切标记
    ctx.strokeStyle = ink; ctx.globalAlpha = .28; ctx.lineWidth = 1;
    for (const [mx, my] of [[24, 24], [776, 24], [24, height - 24], [776, height - 24]]) {
      ctx.beginPath(); ctx.moveTo(mx - 8, my); ctx.lineTo(mx + 8, my); ctx.moveTo(mx, my - 8); ctx.lineTo(mx, my + 8); ctx.stroke();
    }
    const bx = g.x, by = Math.max(22, s.marginY - 12), bw = g.width, bh = isLand ? 104 : 148;
    const c1 = Math.round(bw * .39), c2 = Math.round(bw * .25), c3 = bw - c1 - c2;
    ctx.globalAlpha = .82; ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath();
    ctx.moveTo(bx + c1, by); ctx.lineTo(bx + c1, by + bh);
    ctx.moveTo(bx + c1 + c2, by); ctx.lineTo(bx + c1 + c2, by + bh);
    ctx.stroke();
    // 第一格：高饱和胶囊签 + 粗黑 ISSUE 编号
    ctx.fillStyle = accent; ctx.globalAlpha = .92; roundShareRect(ctx, bx + 12, by + 12, 74, 20, 10);
    ctx.fillStyle = readable('#ffffff', accent); ctx.font = '700 9.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('FEATURE', bx + 49, by + 17); ctx.textAlign = 'left';
    ctx.fillStyle = ink; ctx.globalAlpha = .9; ctx.font = `800 ${isLand ? 20 : 24}px ${SHARE_FONTS.hei}`;
    ctx.fillText(s.showChapter ? `ISSUE // ${chapterPad}` : 'ISSUE // 01', bx + 12, by + (isLand ? 44 : 52));
    ctx.globalAlpha = .58; ctx.font = '600 9px system-ui, sans-serif';
    ctx.fillText('PRINTED  MATTER  ·  TOKYO  EDITION', bx + 12, by + bh - 20);
    // 第二格：网格规格索引
    ctx.fillStyle = ink; ctx.globalAlpha = .72; ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.fillText('ARCHIVE', bx + c1 + 12, by + 14);
    ctx.globalAlpha = .55; ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(`FOLIO ${String(pageIdx).padStart(2, '0')}/${String(model.pages.length).padStart(2, '0')}`, bx + c1 + 12, by + 34);
    if (!isLand) ctx.fillText('MONO / GRID', bx + c1 + 12, by + 54);
    ctx.fillText('EXCERPT  NOTE', bx + c1 + 12, by + bh - 20);
    // 第三格：黑白建筑光影图
    const img = slotPhoto(resources, s, 1, resources.art || resources.scene);
    const px = bx + c1 + c2 + 1, py = by + 1, pw = c3 - 2, ph = bh - 2;
    ctx.fillStyle = mixHex(bg, ink, .12); ctx.fillRect(px, py, pw, ph);
    if (img) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'grayscale(1) contrast(1.12) brightness(1.04)');
      sharePhoto(ctx, img, px, py, pw, ph, 'cover', s.posX, s.posY);
      ctx.restore();
    }
    ctx.fillStyle = ink; ctx.globalAlpha = .86; ctx.fillRect(px + pw - 34, py + ph - 20, 34, 20);
    ctx.fillStyle = bg; ctx.globalAlpha = .95; ctx.font = '700 9px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`0${Math.min(9, pageIdx)}`, px + pw - 17, py + ph - 14); ctx.textAlign = 'left';
    ctx.restore();
    shareRule(ctx, g.x, top - 16, g.width, ink, .72, 1.4);
    shareRule(ctx, g.x, footerHeight - 70, g.width, ink, .75, 1.2);
  } else if (s.layout === 'broadsheet') {
    // 文艺副刊：经典报刊双线报头与报耳框 + 分栏细竖线 + 古典菱星分隔
    const bg = s.paper || '#f3ede0';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    ctx.save();
    ctx.fillStyle = ink; ctx.globalAlpha = .022;
    for (let yy = 5; yy < height; yy += 4) for (let xx = 5 + (yy * 3 % 17); xx < 800; xx += 19) ctx.fillRect(xx, yy, .8, .8);
    const hy = Math.max(20, s.marginY - 18);
    // 左右小报耳
    ctx.strokeStyle = ink; ctx.globalAlpha = .42; ctx.lineWidth = .9;
    ctx.strokeRect(g.x, hy, 88, 28); ctx.strokeRect(g.x + g.width - 98, hy, 98, 28);
    ctx.fillStyle = ink; ctx.globalAlpha = .78; ctx.font = '700 9.5px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `NO. ${chapterPad}` : 'EDITION', g.x + 44, hy + 9);
    ctx.fillText('SUPPLEMENT', g.x + g.width - 49, hy + 9);
    // 中央报头名
    ctx.fillStyle = ink; ctx.globalAlpha = .92; ctx.font = '700 20px Georgia, "Times New Roman", serif';
    ctx.fillText('THE LITERARY GAZETTE', 400, hy + 3);
    ctx.textAlign = 'left';
    shareRule(ctx, g.x, hy + 36, g.width, ink, .82, 2.2);
    shareRule(ctx, g.x, hy + 40, g.width, ink, .48, .8);
    ctx.fillStyle = accent; ctx.globalAlpha = .82; ctx.font = '600 9.5px Georgia, serif';
    ctx.fillText('FEUILLETON  ·  ART & LETTERS', g.x, hy + 46);
    ctx.textAlign = 'right';
    ctx.fillText(`PAGE ${String(pageIdx).padStart(2, '0')} OF ${String(model.pages.length).padStart(2, '0')}`, g.x + g.width, hy + 46);
    ctx.textAlign = 'left';
    shareRule(ctx, g.x, hy + 62, g.width, ink, .28, .8);
    // 标题下方报刊菱星横线与正文左分栏竖线
    const ruleY = top - 20;
    shareRule(ctx, 260, ruleY, 122, ink, .32, .9);
    shareRule(ctx, 418, ruleY, 122, ink, .32, .9);
    ctx.fillStyle = accent; ctx.globalAlpha = .82; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('§', 400, ruleY - 7); ctx.textAlign = 'left';
    ctx.strokeStyle = ink; ctx.globalAlpha = .12; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(g.x - 16, top); ctx.lineTo(g.x - 16, footerHeight - 76); ctx.stroke();
    ctx.restore();
    shareRule(ctx, g.x, footerHeight - 72, g.width, ink, .72, 1.8);
    shareRule(ctx, g.x, footerHeight - 68, g.width, ink, .35, .8);
  } else if (s.layout === 'filmstrip') {
    // 双格胶片：暗房 35mm 齿孔胶片条并列双画窗（支持主/副两张独立配图）
    const bg = s.paper || '#f7f4ec';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    const isLand = s.ratio === 'landscape';
    const sx = 54, sw = 692, sy = Math.max(20, s.marginY - 14), sh = isLand ? 110 : 162;
    ctx.save();
    ctx.shadowColor = 'rgba(20,18,14,.14)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#191a1b'; roundShareRect(ctx, sx, sy, sw, sh, 4);
    ctx.restore();
    ctx.save();
    // 胶片上下齿孔
    ctx.fillStyle = bg; ctx.globalAlpha = .88;
    for (let hx = sx + 14; hx < sx + sw - 16; hx += 24) {
      roundShareRect(ctx, hx, sy + 5, 11, 7, 1.5);
      roundShareRect(ctx, hx, sy + sh - 12, 11, 7, 1.5);
    }
    const gapW = 14, innerY = sy + 18, innerH = sh - 36, halfW = (sw - 32 - gapW) / 2;
    const p1 = slotPhoto(resources, s, 1, resources.scene || resources.art);
    const p2 = slotPhoto(resources, s, 2, resources.art || resources.scene);
    for (const [idx, fx, photo, filterCss, label] of [
      [1, sx + 16, p1, slotFilterCss(s.photo1Filter, 'none'), `${chapterPad}A`],
      [2, sx + 16 + halfW + gapW, p2, slotFilterCss(s.photo2Filter, 'none'), `${chapterPad}B`],
    ]) {
      ctx.fillStyle = idx === 1 ? '#293236' : '#262728';
      ctx.fillRect(fx, innerY, halfW, innerH);
      if (photo) {
        ctx.save(); ctx.filter = filterCss;
        sharePhoto(ctx, photo, fx, innerY, halfW, innerH, 'cover', s.posX, s.posY);
        ctx.restore();
      }
      ctx.fillStyle = '#f2dfc2'; ctx.globalAlpha = .78; ctx.font = '600 8.5px system-ui, sans-serif';
      ctx.fillText(`PORTRA 400  ·  ${label}`, fx + 8, sy + sh - 22);
    }
    ctx.restore();
    shareRule(ctx, g.x, top - 16, 48, accent, .55, 1.8);
    shareRule(ctx, g.x, footerHeight - 72, g.width, ink, .24, 1);
    ctx.save(); ctx.fillStyle = accent; ctx.globalAlpha = .68; ctx.font = '500 9.5px system-ui, sans-serif';
    ctx.fillText(s.showChapter ? `DUO  STILL   ·   SCENE  ${chapterPad}A / ${chapterPad}B` : 'DUO  35MM  STILL', g.x, footerHeight - 88);
    ctx.restore();
  } else if (s.layout === 'lookbook') {
    // 双图画册：高定杂志错落双图拼贴（左上主画幅 + 右下压叠白边副画框）
    const bg = s.paper || '#f8f6f1';
    const ink = readable(s.ink, bg);
    const accent = readable(s.accent, bg);
    const isLand = s.ratio === 'landscape';
    const fy = Math.max(22, s.marginY - 12);
    const fw1 = isLand ? 248 : 326, fh1 = isLand ? 122 : 216;
    const p1 = slotPhoto(resources, s, 1, resources.scene || resources.art);
    const p2 = slotPhoto(resources, s, 2, resources.art || resources.scene);
    ctx.save();
    ctx.fillStyle = mixHex(bg, ink, .08); ctx.fillRect(g.x, fy, fw1, fh1);
    if (p1) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, p1, g.x, fy, fw1, fh1, 'cover', s.posX, s.posY);
      ctx.restore();
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .12; ctx.lineWidth = 1; ctx.strokeRect(g.x, fy, fw1, fh1);
    // 右上刊头信息区
    const rx = g.x + fw1 + 24, rw = g.x + g.width - rx;
    if (rw > 90) {
      ctx.fillStyle = accent; ctx.globalAlpha = .82; ctx.font = '600 9.5px system-ui, sans-serif';
      ctx.fillText(s.showChapter ? `LOOKBOOK  ·  VOL.${chapterPad}` : 'LOOKBOOK  ·  EDITION', rx, fy + 4);
      ctx.fillStyle = ink; ctx.globalAlpha = .62; ctx.font = 'italic 11.5px Georgia, serif';
      ctx.fillText('Editorial Diptych', rx, fy + 22);
      shareRule(ctx, rx, fy + 40, Math.min(72, rw), accent, .36, .9);
    }
    // 右下压叠白边微倾副画框
    const fw2 = isLand ? 180 : 234, fh2 = isLand ? 92 : 138;
    const fx2 = g.x + g.width - fw2, fy2 = fy + fh1 - fh2 + (isLand ? 10 : 20);
    ctx.save();
    ctx.translate(fx2 + fw2 / 2, fy2 + fh2 / 2); ctx.rotate(.022);
    ctx.shadowColor = 'rgba(20,18,16,.16)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fffef9'; roundShareRect(ctx, -fw2 / 2 - 6, -fh2 / 2 - 6, fw2 + 12, fh2 + 12, 3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = mixHex(bg, ink, .12); ctx.fillRect(-fw2 / 2, -fh2 / 2, fw2, fh2);
    if (p2) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo2Filter, 'none');
      sharePhoto(ctx, p2, -fw2 / 2, -fh2 / 2, fw2, fh2, 'cover', 54, 48);
      ctx.restore();
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .14; ctx.lineWidth = .8; ctx.strokeRect(-fw2 / 2, -fh2 / 2, fw2, fh2);
    ctx.restore();
    ctx.restore();
    shareRule(ctx, g.x, top - 16, 48, accent, .55, 1.5);
    shareRule(ctx, g.x, footerHeight - 72, g.width, ink, .22, 1);
  } else if (s.layout === 'editorial') {
    // 瑞士画报：冷灰白画廊纸 + 左栏高反差黑白摄影与 (01)-(04) INSIGHTS 索引 + 右栏大标题与空心描边副标
    const bg = s.paper || '#eff0ef';
    const ink = readable(s.ink, bg);
    const dark = isDarkSurface(bg);
    const frameSoft = mixHex(bg, ink, .08);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 800, height);
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .018;
    for (let yy = 8; yy < height; yy += 9) for (let xx = 8 + (yy * 5 % 19); xx < 800; xx += 27) ctx.fillRect(xx, yy, 1, 1);
    ctx.restore();
    const lx = 52, lw = Math.max(200, g.x - lx - 34);
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .68; ctx.font = `600 10px ${SHARE_FONTS.hei}`;
    ctx.fillText('←  ARCHIVE', lx, 34); ctx.restore();
    // 左侧黑白画报影像框
    const py = s.ratio === 'landscape' ? 76 : 112;
    const ph = Math.min(286, Math.max(150, Math.round(height * .26)));
    ctx.fillStyle = frameSoft; ctx.fillRect(lx, py, lw, ph);
    const edPhoto = slotPhoto(resources, s, 1, resources.art || resources.scene);
    if (edPhoto) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'grayscale(1) contrast(1.16) brightness(1.02)');
      sharePhoto(ctx, edPhoto, lx, py, lw, ph, 'cover', s.posX, s.posY);
      ctx.restore();
    } else {
      const eg = ctx.createLinearGradient(lx, py, lx, py + ph);
      eg.addColorStop(0, '#dadbd8'); eg.addColorStop(.55, '#9ea09d'); eg.addColorStop(1, '#343634');
      ctx.fillStyle = eg; ctx.fillRect(lx, py, lw, ph);
      ctx.fillStyle = '#1d1e1d'; ctx.globalAlpha = .82;
      ctx.beginPath(); ctx.arc(lx + lw * .5, py + ph * .42, Math.min(lw, ph) * .17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(lx + lw * .5, py + ph * .95, lw * .32, ph * .34, 0, Math.PI, 0); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = .16; ctx.lineWidth = 1; ctx.strokeRect(lx, py, lw, ph); ctx.restore();
    // 左侧底部 (01)-(04) INSIGHTS 索引表
    const iy = py + ph + (s.ratio === 'landscape' ? 18 : 30);
    if (iy + 92 < height - 48) {
      ctx.save();
      ctx.fillStyle = ink; ctx.globalAlpha = .88; ctx.font = `700 11px ${SHARE_FONTS.hei}`;
      ctx.fillText('INSIGHTS', lx + 34, iy);
      const rows = [
        ['(01)', `CHAPTER  ${chapterPad}`],
        ['(02)', 'A DEMAND FOR AUTHENTICITY'],
        ['(03)', 'FRAGMENTS IN PAPERLIGHT'],
        ['(04)', 'THE FUTURE OF READING NOTES'],
      ];
      ctx.font = `500 9.5px ${SHARE_FONTS.hei}`;
      rows.forEach(([num, label], idx) => {
        const ry = iy + 24 + idx * 20;
        ctx.globalAlpha = idx === 0 ? .88 : .66;
        ctx.fillText(num, lx, ry);
        ctx.fillText(label, lx + 34, ry);
        if (idx === 0) shareRule(ctx, lx + 34, ry + 13, Math.min(96, lw - 38), ink, .42, .8);
      });
      ctx.restore();
    }
    // 右侧标题左悬挂大引号 + 行末斜杠 + 空心描边副标
    if (model.titleLines.length) {
      ctx.save();
      const firstLine = model.titleLines[0];
      const firstChar = firstLine?.tokens?.[0]?.value || '';
      if (!/^[“‘「『《]/.test(firstChar)) {
        ctx.fillStyle = ink; ctx.globalAlpha = .86;
        ctx.font = `700 ${g.titleSize + 10}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = 'right';
        ctx.fillText('“', g.titleX - 10, g.titleY - 4);
        ctx.textAlign = 'left';
      }
      if (firstLine && firstLine.width + 26 < g.titleWidth) {
        ctx.fillStyle = ink; ctx.globalAlpha = .45; ctx.font = `300 ${g.titleSize}px ${SHARE_FONTS.hei}`;
        ctx.fillText('/', g.titleX + firstLine.width + 10, g.titleY);
      }
      ctx.restore();
    }
    const subY = model.titleLines.length ? g.titleY + model.titleLines.length * g.titleSize * 1.42 + 6 : g.titleY;
    const hollowLabel = s.showChapter ? `ISSUE  NO.${chapterPad}` : 'SPRING  EDITION';
    ctx.save();
    ctx.font = `700 ${s.ratio === 'landscape' ? 20 : 25}px ${SHARE_FONTS.hei}`;
    ctx.strokeStyle = dark ? mixHex(ink, '#ffffff', .15) : ink;
    ctx.globalAlpha = .58; ctx.lineWidth = 1.05;
    if (ctx.strokeText) ctx.strokeText(hollowLabel, g.titleX, subY);
    else { ctx.fillStyle = ink; ctx.globalAlpha = .34; ctx.fillText(hollowLabel, g.titleX, subY); }
    ctx.restore();
    const ruleY = top - 28;
    shareRule(ctx, g.x, ruleY, g.width, ink, .48, 1);
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .62; ctx.font = `600 10px ${SHARE_FONTS.hei}`;
    ctx.fillText(s.showChapter ? `LITERATURE  (${chapterPad}.${String(pageIdx).padStart(2, '0')})` : 'LITERATURE  ARCHIVE', g.x, ruleY + 9);
    ctx.restore();
    shareRule(ctx, g.x, footerHeight - 62, g.width, ink, .18, .9);
  } else if (s.layout === 'director') {
    // 银幕金句：暖米白电影海报 + 粗黑绯红点睛叠排金句 + 底部非对称彩照与黑白监视器双画框
    const bg = s.paper || '#faf7ef';
    const ink = readable(s.ink, bg);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 800, height);
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .016;
    for (let yy = 6; yy < height; yy += 8) for (let xx = 6 + (yy * 7 % 21); xx < 800; xx += 29) ctx.fillRect(xx, yy, 1, 1);
    ctx.restore();
    const photoTop = s.ratio === 'landscape' ? height - 144 : s.ratio === 'square' ? height - 204 : height - 248;
    const photoH = Math.max(92, Math.min(204, height - photoTop - 32));
    const wideX = g.x, wideW = Math.max(250, Math.round(g.width * .68));
    const smallX = wideX + wideW + 22, smallW = Math.max(104, 800 - smallX - 40);
    const smallH = Math.round(photoH * .6);
    const mainPhoto = slotPhoto(resources, s, 1, resources.scene || resources.art);
    const detailPhoto = slotPhoto(resources, s, 2, resources.art || resources.scene);
    // 左宽彩照画框
    ctx.save();
    ctx.fillStyle = mixHex(bg, '#2b363a', .18);
    ctx.fillRect(wideX, photoTop, wideW, photoH);
    if (mainPhoto) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, mainPhoto, wideX, photoTop, wideW, photoH, 'cover', s.posX, s.posY);
      ctx.restore();
    } else {
      const sea = ctx.createLinearGradient(wideX, photoTop, wideX, photoTop + photoH);
      sea.addColorStop(0, '#c8d6d8'); sea.addColorStop(.52, '#5c8496'); sea.addColorStop(1, '#2d3f4a');
      ctx.fillStyle = sea; ctx.fillRect(wideX, photoTop, wideW, photoH);
      shareMountains(ctx, photoTop + photoH * .64, '#1a272f');
    }
    ctx.strokeStyle = ink; ctx.globalAlpha = .12; ctx.lineWidth = 1; ctx.strokeRect(wideX, photoTop, wideW, photoH);
    ctx.restore();
    // 右侧黑白监视器小画框
    if (smallW >= 80) {
      ctx.save();
      ctx.fillStyle = '#252625'; ctx.fillRect(smallX, photoTop, smallW, smallH);
      if (detailPhoto) {
        ctx.filter = slotFilterCss(s.photo2Filter, 'grayscale(1) contrast(1.12) brightness(1.06)');
        sharePhoto(ctx, detailPhoto, smallX, photoTop, smallW, smallH, 'cover', 54, 48);
        ctx.filter = 'none';
      } else {
        const dg = ctx.createLinearGradient(smallX, photoTop, smallX + smallW, photoTop + smallH);
        dg.addColorStop(0, '#6a6d6c'); dg.addColorStop(1, '#1d1e1d');
        ctx.fillStyle = dg; ctx.fillRect(smallX, photoTop, smallW, smallH);
      }
      ctx.strokeStyle = ink; ctx.globalAlpha = .16; ctx.lineWidth = 1; ctx.strokeRect(smallX, photoTop, smallW, smallH);
      ctx.restore();
    }
    ctx.save(); ctx.fillStyle = readable(s.accent, bg); ctx.globalAlpha = .72; ctx.font = `700 9.5px ${SHARE_FONTS.hei}`;
    ctx.fillText(s.showChapter ? `SCENE  ${chapterPad}  ·  STILL` : 'DIRECTOR  CUT', 56, photoTop);
    ctx.restore();
  } else if (s.layout === 'bauhaus') {
    // 艺术馆签：暖石美术馆桌垫 + 顶部扁孔丝带穿孔实体书签 + 包豪斯拱门几何头标
    const dark = isDarkSurface(s.paper);
    const desk = dark ? '#141413' : '#e4dfd2';
    ctx.fillStyle = desk; ctx.fillRect(0, 0, 800, height);
    const bx = 76, by = 30, bw = 648, bh = height - 60;
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.44)' : 'rgba(28,25,18,.15)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; roundShareRect(ctx, bx, by, bw, bh, 18);
    ctx.restore();
    ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 18); else ctx.rect(bx, by, bw, bh); ctx.clip();
    if (resources.background) drawShareBackground(ctx, s, height, resources.background);
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .14; ctx.lineWidth = 1;
    strokeRoundRect(ctx, bx + 14, by + 14, bw - 28, bh - 28, 12);
    // 顶部包豪斯丝带扁孔穿带
    const hy = by + 28;
    ctx.fillStyle = desk; ctx.globalAlpha = 1; roundShareRect(ctx, 374, hy - 6, 52, 12, 6);
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .28; ctx.lineWidth = 1.2; strokeRoundRect(ctx, 374, hy - 6, 52, 12, 6);
    ctx.fillStyle = '#264e86'; ctx.globalAlpha = .88; roundShareRect(ctx, 384, -4, 32, hy + 4, 4);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .72; roundShareRect(ctx, 395, -4, 10, hy + 4, 2);
    // 几何展签头标
    const gy = s.ratio === 'landscape' ? by + 54 : by + 66;
    const gw = s.ratio === 'landscape' ? 30 : 38;
    ctx.globalAlpha = .9; ctx.fillStyle = s.accent;
    ctx.beginPath(); ctx.arc(g.x + gw * .5, gy + gw * .5, gw * .48, Math.PI, 0); ctx.lineTo(g.x + gw, gy + gw); ctx.lineTo(g.x, gy + gw); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#264e86'; ctx.beginPath(); ctx.arc(g.x + gw * 1.48, gy + gw * .5, gw * .42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dfa338'; roundShareRect(ctx, g.x + gw * 2.08, gy + gw * .16, gw * .76, gw * .7, 2);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .78; ctx.font = `700 10.5px ${SHARE_FONTS.hei}`; ctx.textAlign = 'right';
    ctx.fillText(s.showChapter ? `EXHIBITION  ·  N° ${chapterPad}` : 'MUSEUM  EDITION  ·  FOLIO', bx + bw - 38, gy + gw * .32);
    ctx.textAlign = 'left';
    ctx.restore();
    shareRule(ctx, g.x, top - 22, g.width, s.ink, .24, 1);
    shareRule(ctx, g.x, footerHeight - 76, g.width, s.ink, .22, 1);
    // 右下三原色包豪斯微缩印记
    ctx.save();
    ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(800 - g.x - 42, footerHeight - 92, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#264e86'; ctx.fillRect(800 - g.x - 28, footerHeight - 98, 12, 12);
    ctx.fillStyle = '#dfa338'; ctx.beginPath(); ctx.moveTo(800 - g.x - 8, footerHeight - 86); ctx.lineTo(800 - g.x - 2, footerHeight - 98); ctx.lineTo(800 - g.x + 4, footerHeight - 86); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (s.layout === 'moonlit') {
    // 月影诗签：素绢衬底 + 花口切角靛青描金实体书签 + 顶部鎏金流苏结与柔光满月流云
    const dark = isDarkSurface(s.paper);
    const mat = dark ? '#e2dbcd' : '#1b202b';
    ctx.fillStyle = mat; ctx.fillRect(0, 0, 800, height);
    const bx = 78, by = 32, bw = 644, bh = height - 64, notch = 24;
    const moonCardPath = (inset = 0) => {
      const x0 = bx + inset, y0 = by + inset, w0 = bw - inset * 2, h0 = bh - inset * 2, r0 = Math.max(8, notch - inset * .4);
      ctx.beginPath();
      ctx.moveTo(x0 + r0, y0); ctx.lineTo(x0 + w0 - r0, y0);
      ctx.arc(x0 + w0, y0, r0, Math.PI, Math.PI * .5, true);
      ctx.lineTo(x0 + w0, y0 + h0 - r0);
      ctx.arc(x0 + w0, y0 + h0, r0, -Math.PI * .5, Math.PI, true);
      ctx.lineTo(x0 + r0, y0 + h0);
      ctx.arc(x0, y0 + h0, r0, 0, -Math.PI * .5, true);
      ctx.lineTo(x0, y0 + r0);
      ctx.arc(x0, y0, r0, Math.PI * .5, 0, true);
      ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = 'rgba(8,10,18,.32)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; moonCardPath(0); ctx.fill();
    ctx.restore();
    ctx.save(); moonCardPath(0); ctx.clip();
    if (resources.background) drawShareBackground(ctx, s, height, resources.background);
    const gold = s.accent || '#d8ba7e';
    const nightGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    nightGrad.addColorStop(0, 'rgba(216,186,126,.09)');
    nightGrad.addColorStop(.36, 'rgba(0,0,0,0)');
    nightGrad.addColorStop(1, 'rgba(4,6,12,.32)');
    ctx.fillStyle = nightGrad; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = gold; ctx.globalAlpha = .58; ctx.lineWidth = 1.2; moonCardPath(14); ctx.stroke();
    ctx.globalAlpha = .26; ctx.lineWidth = .75; moonCardPath(21); ctx.stroke();
    // 顶部满月光晕与流云
    const moonY = s.ratio === 'landscape' ? by + 76 : by + 92;
    const halo = ctx.createRadialGradient(400, moonY, 8, 400, moonY, 96);
    halo.addColorStop(0, 'rgba(246,225,176,.36)'); halo.addColorStop(.55, 'rgba(216,186,126,.12)'); halo.addColorStop(1, 'rgba(216,186,126,0)');
    ctx.fillStyle = halo; ctx.globalAlpha = 1; ctx.fillRect(280, moonY - 96, 240, 192);
    ctx.fillStyle = '#f8ecd0'; ctx.globalAlpha = .92;
    ctx.beginPath(); ctx.arc(400, moonY, s.ratio === 'landscape' ? 21 : 25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gold; ctx.globalAlpha = .42; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(270, moonY + 12); ctx.quadraticCurveTo(338, moonY - 4, 412, moonY + 10); ctx.quadraticCurveTo(476, moonY + 20, 534, moonY + 6); ctx.stroke();
    drawStar4(ctx, 326, moonY - 14, 5.5, '#f8ecd0', .75);
    drawStar4(ctx, 476, moonY - 10, 4.5, '#f8ecd0', .7);
    ctx.restore();
    // 顶部鎏金穿孔与丝绦绳结
    const hx = 400, hy = by + 26;
    ctx.save();
    ctx.fillStyle = mat; ctx.beginPath(); ctx.arc(hx, hy, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(hx, hy, 9.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = gold; ctx.lineCap = 'round'; ctx.lineWidth = 3.2; ctx.globalAlpha = .86;
    ctx.beginPath(); ctx.moveTo(hx - 2, hy - 8); ctx.bezierCurveTo(hx - 10, 26, hx + 8, 12, hx + 2, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 2, hy - 8); ctx.bezierCurveTo(hx + 12, 24, hx + 26, 12, hx + 34, -6); ctx.stroke();
    ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(hx, hy - 14, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    shareRule(ctx, g.x + 56, top - 22, g.width - 112, gold, .36, .9);
    drawStar4(ctx, 400, top - 22, 5.5, gold, .82);
    shareRule(ctx, g.x, footerHeight - 82, g.width, gold, .3, .9);
    ctx.save(); ctx.fillStyle = gold; ctx.globalAlpha = .72; ctx.font = `500 10px ${SHARE_FONTS.kai}`; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `月 影 诗 签  ·  第 ${chapterPad} 章` : '月 影 诗 签  ·  夜 读 拾 遗', 400, footerHeight - 99);
    ctx.textAlign = 'left'; ctx.restore();
  } else if (s.layout === 'polaroid') {
    // 胶片画报：暗房相纸卡座 + 宽白边拍立得相框 + 顶部 35mm 柔光银盐剧照窗 + 电影时间码底栏
    const dark = isDarkSurface(s.paper);
    ctx.fillStyle = dark ? mixHex(s.paper, '#080909', .42) : mixHex(s.paper, '#bfb5a4', .26);
    ctx.fillRect(0, 0, 800, height);
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.46)' : 'rgba(28,22,16,.15)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; roundShareRect(ctx, 40, 28, 720, height - 56, 5);
    ctx.restore();
    // 拍立得纸面微颗粒
    ctx.save(); ctx.fillStyle = s.ink; ctx.globalAlpha = .022;
    for (let yy = 34; yy < height - 34; yy += 9) for (let xx = 46 + (yy * 5 % 23); xx < 754; xx += 29) ctx.fillRect(xx, yy, .9, .9);
    ctx.restore();
    // 顶部 35mm 胶片画窗
    const fx = 68, fy = 56, fw = 664, fh = 220;
    ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(fx, fy, fw, fh, 3); else ctx.rect(fx, fy, fw, fh); ctx.clip();
    const filmBase = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
    filmBase.addColorStop(0, '#2a3638'); filmBase.addColorStop(.52, '#3d4c49'); filmBase.addColorStop(1, '#1c2324');
    ctx.fillStyle = filmBase; ctx.fillRect(fx, fy, fw, fh);
    const filmPhoto = slotPhoto(resources, s, 1, resources.scene);
    if (filmPhoto) {
      ctx.save(); ctx.globalAlpha = .92; ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, filmPhoto, fx, fy, fw, fh, s.photo1 === 'auto' && resources.background ? s.fit : 'cover', s.posX, s.photo1 === 'auto' && resources.background ? s.posY : 68);
      ctx.restore();
    } else shareMountains(ctx, fy + 132, '#e8dfd0');
    // 电影感暖琥珀漏光 + 暗角罩染
    const leak = ctx.createRadialGradient(fx + fw - 56, fy + 24, 10, fx + fw - 56, fy + 24, 290);
    leak.addColorStop(0, 'rgba(244,182,118,.34)'); leak.addColorStop(.55, 'rgba(218,132,86,.12)'); leak.addColorStop(1, 'rgba(20,24,24,0)');
    ctx.fillStyle = leak; ctx.fillRect(fx, fy, fw, fh);
    const filmShade = ctx.createLinearGradient(fx, fy, fx, fy + fh);
    filmShade.addColorStop(0, 'rgba(12,16,17,.26)'); filmShade.addColorStop(.6, 'rgba(12,16,17,.08)'); filmShade.addColorStop(1, 'rgba(12,16,17,.48)');
    ctx.fillStyle = filmShade; ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = '#f5ebd6'; ctx.globalAlpha = .05;
    for (let yy = fy + 2; yy < fy + fh; yy += 4) for (let xx = fx + (yy * 7 % 13); xx < fx + fw; xx += 15) ctx.fillRect(xx, yy, 1, 1);
    ctx.globalAlpha = .82; ctx.fillStyle = '#f2dfc0'; ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText('PORTRA 400  ·  35MM', fx + 16, fy + 14);
    if (s.showChapter) { ctx.textAlign = 'right'; ctx.fillText(`FRAME  ${chapterPad}A`, fx + fw - 16, fy + 14); ctx.textAlign = 'left'; }
    ctx.fillStyle = 'rgba(255,250,240,.72)'; ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('▪  CINEMA STILL', fx + 16, fy + fh - 22);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .14; ctx.lineWidth = 1; strokeRoundRect(ctx, fx, fy, fw, fh, 3); ctx.restore();
    shareRule(ctx, g.x, footerHeight - 76, g.width, s.accent, .28, 1);
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .68; ctx.font = '500 10px system-ui, sans-serif';
    ctx.fillText(s.showChapter ? `00:${chapterPad}:24  ·  f/1.8  ·  ISO 400` : '00:01:24  ·  f/1.8  ·  ISO 400', g.x, footerHeight - 94);
    ctx.restore();
  } else if (s.layout === 'cinnabar') {
    // 宣纸朱砂：帘纹宣纸 + 宋刻外粗内细双栏乌丝朱格 + 鱼尾版心眉标 + 疏影寒梅与手刻藏书印
    if (!resources.background && resources.scene) {
      ctx.save(); ctx.globalAlpha = .16; sharePhoto(ctx, resources.scene, 0, 0, 800, height, 'cover', 50, 50); ctx.restore();
    }
    // 宣纸横帘纹
    ctx.save(); ctx.fillStyle = s.ink; ctx.globalAlpha = .02;
    for (let yy = 6; yy < height; yy += 5) ctx.fillRect(0, yy, 800, 1);
    ctx.restore();
    const bx = 46, by = 38, bw = 708, bh = height - 76;
    // 极淡竖向乌丝界栏背景底纹
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .055; ctx.lineWidth = .8;
    for (let col = 1; col < 8; col++) {
      const lx = bx + 8 + (bw - 16) * (col / 8);
      ctx.beginPath(); ctx.moveTo(lx, by + 44); ctx.lineTo(lx, by + bh - 44); ctx.stroke();
    }
    // 宋刻外粗内细双栏边框与四角回折纹
    ctx.globalAlpha = .82; ctx.lineWidth = 2.4; ctx.strokeRect(bx, by, bw, bh);
    ctx.globalAlpha = .46; ctx.lineWidth = .9; ctx.strokeRect(bx + 7, by + 7, bw - 14, bh - 14);
    ctx.globalAlpha = .68; ctx.lineWidth = 1.2;
    for (const [cx0, cy0, dx, dy] of [[bx + 7, by + 7, 1, 1], [bx + bw - 7, by + 7, -1, 1], [bx + 7, by + bh - 7, 1, -1], [bx + bw - 7, by + bh - 7, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx0 + dx * 14, cy0); ctx.lineTo(cx0 + dx * 14, cy0 + dy * 14); ctx.lineTo(cx0, cy0 + dy * 14); ctx.stroke();
    }
    // 顶部正中朱砂鱼尾版心
    ctx.fillStyle = s.paper; ctx.globalAlpha = 1; ctx.fillRect(306, by + 3, 188, 34);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .86;
    ctx.beginPath(); ctx.moveTo(318, by + 13); ctx.lineTo(334, by + 13); ctx.lineTo(328, by + 20); ctx.lineTo(334, by + 27); ctx.lineTo(318, by + 27); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(482, by + 13); ctx.lineTo(466, by + 13); ctx.lineTo(472, by + 20); ctx.lineTo(466, by + 27); ctx.lineTo(482, by + 27); ctx.closePath(); ctx.fill();
    ctx.font = `600 13px ${SHARE_FONTS.kai}`; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `卷  ·  第 ${chapterPad} 章` : '东方诗笺  ·  藏书录', 400, by + 12);
    ctx.textAlign = 'left';
    // 标题下方朱砂菱花细线
    const ruleY = top - 24;
    shareRule(ctx, 276, ruleY, 108, s.accent, .36, .9);
    shareRule(ctx, 416, ruleY, 108, s.accent, .36, .9);
    ctx.globalAlpha = .72;
    ctx.beginPath(); ctx.moveTo(400, ruleY - 5); ctx.lineTo(406, ruleY); ctx.lineTo(400, ruleY + 5); ctx.lineTo(394, ruleY); ctx.closePath(); ctx.stroke();
    // 左下疏影暗梅枝与右下朱文藏书印
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .16; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx + 8, footerHeight - 48); ctx.bezierCurveTo(bx + 48, footerHeight - 78, bx + 78, footerHeight - 108, bx + 112, footerHeight - 126); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + 56, footerHeight - 82); ctx.quadraticCurveTo(bx + 76, footerHeight - 72, bx + 98, footerHeight - 78); ctx.stroke();
    ctx.fillStyle = s.accent; ctx.globalAlpha = .42;
    for (const [mx, my, mr] of [[bx + 84, footerHeight - 104, 4.2], [bx + 112, footerHeight - 126, 3.6], [bx + 98, footerHeight - 78, 3.2]]) {
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; ctx.beginPath(); ctx.arc(mx + Math.cos(a) * mr, my + Math.sin(a) * mr, mr * .62, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
    drawCinnabarSeal(ctx, 800 - g.x - 42, footerHeight - 128, 40, s.accent);
    shareRule(ctx, g.x, footerHeight - 78, g.width, s.accent, .38, 1);
  } else if (s.layout === 'ticket') {
    // 黑金票根：亚麻衬底 + 异形四角圆孔裁切票身 + 鎏金双线几何角花 + 虚线撕票副券与条码
    const dark = isDarkSurface(s.paper);
    const matColor = dark ? '#dfd8ca' : '#24211e';
    ctx.fillStyle = matColor; ctx.fillRect(0, 0, 800, height);
    const tx = 50, ty = 32, tw = 700, th = height - 64, stubY = footerHeight - 106;
    ctx.save();
    ctx.shadowColor = 'rgba(10,9,8,.28)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; buildTicketPath(ctx, tx, ty, tw, th, 22, stubY, 14); ctx.fill();
    ctx.restore();
    ctx.save();
    buildTicketPath(ctx, tx, ty, tw, th, 22, stubY, 14); ctx.clip();
    if (resources.background) drawShareBackground(ctx, s, height, resources.background);
    // 丝绒微光渐变与细颗粒
    const sheen = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
    sheen.addColorStop(0, 'rgba(255,245,220,.05)'); sheen.addColorStop(.5, 'rgba(0,0,0,0)'); sheen.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = sheen; ctx.fillRect(tx, ty, tw, th);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .035;
    for (let yy = ty + 4; yy < ty + th; yy += 6) for (let xx = tx + (yy * 11 % 19); xx < tx + tw; xx += 23) ctx.fillRect(xx, yy, .9, .9);
    // 内层鎏金双线框与 Art Deco 几何角饰
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .72; ctx.lineWidth = 1.4;
    strokeRoundRect(ctx, tx + 22, ty + 20, tw - 44, stubY - ty - 34, 6);
    ctx.globalAlpha = .32; ctx.lineWidth = .8;
    strokeRoundRect(ctx, tx + 27, ty + 25, tw - 54, stubY - ty - 44, 4);
    // 顶部剧场场次铭牌
    ctx.globalAlpha = .88; ctx.fillStyle = s.accent; ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `ADMIT  ONE   ·   SCENE  ${chapterPad}   ·   COLLECTOR'S  EDITION` : `ADMIT  ONE   ·   PREMIERE   ·   COLLECTOR'S  EDITION`, 400, ty + 40);
    ctx.textAlign = 'left';
    shareRule(ctx, g.x + 36, top - 24, g.width - 72, s.accent, .36, .9);
    drawStar4(ctx, 400, top - 24, 6.5, s.accent, .85);
    // 撕票冲孔虚线
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .52; ctx.lineWidth = 1.3;
    if (ctx.setLineDash) ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.moveTo(tx + 22, stubY); ctx.lineTo(tx + tw - 22, stubY); ctx.stroke();
    ctx.setLineDash?.([]);
    // 副券票号与烫金微缩条形码
    ctx.globalAlpha = .76; ctx.fillStyle = s.accent; ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(`NO. 00${chapterPad}  ·  ARCHIVAL  TICKET  STUB`, g.x, stubY + 18);
    const bars = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2];
    let bx0 = g.x + g.width - 76;
    ctx.globalAlpha = .58;
    for (let i = 0; i < bars.length; i++) {
      if (i % 2 === 0) ctx.fillRect(bx0, stubY + 14, bars[i] * 1.4, 18);
      bx0 += bars[i] * 1.6 + 1.2;
    }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .45; ctx.lineWidth = 1;
    buildTicketPath(ctx, tx, ty, tw, th, 22, stubY, 14); ctx.stroke(); ctx.restore();
  } else if (s.layout === 'auroraglass') {
    // 暮色流光：多层弥散极光流光色晕 + 浮空高光磨砂玻璃信笺 + 现代胶囊标
    const dark = isDarkSurface(s.paper);
    const baseA = s.accent;
    const orb1 = mixHex(baseA, dark ? '#3a2d6b' : '#f4b8c4', .52);
    const orb2 = mixHex(baseA, dark ? '#1a4f63' : '#b7d4ec', .62);
    const orb3 = mixHex(baseA, dark ? '#59334d' : '#f7d9b6', .58);
    ctx.fillStyle = dark ? mixHex(s.paper, '#0d1020', .45) : mixHex(s.paper, '#efe8f2', .38);
    ctx.fillRect(0, 0, 800, height);
    if (resources.background) {
      ctx.save(); ctx.globalAlpha = .42; ctx.filter = 'blur(12px)';
      sharePhoto(ctx, resources.background, 0, 0, 800, height, 'cover', s.posX, s.posY); ctx.restore();
    }
    for (const [ox, oy, or, oc, oa] of [
      [130, 110, 440, orb1, dark ? .45 : .62],
      [680, 180, 420, orb2, dark ? .42 : .58],
      [200, height * .62, 460, orb3, dark ? .38 : .52],
      [660, height - 120, 430, orb1, dark ? .44 : .56],
      [420, height * .38, 360, baseA, dark ? .24 : .22],
    ]) {
      ctx.save(); ctx.globalAlpha = oa;
      const rg = ctx.createRadialGradient(ox, oy, 16, ox, oy, or);
      rg.addColorStop(0, oc); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, 0, 800, height); ctx.restore();
    }
    // 磨砂玻璃主卡片
    const gx = 50, gy = 38, gw = 700, gh = height - 76;
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.38)' : 'rgba(48,36,72,.10)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 10;
    ctx.fillStyle = dark ? 'rgba(20, 23, 34, 0.76)' : 'rgba(255, 253, 251, 0.78)';
    roundShareRect(ctx, gx, gy, gw, gh, 24);
    ctx.restore();
    // 玻璃斜向柔光与高光描边
    ctx.save();
    const glassSheen = ctx.createLinearGradient(gx, gy, gx + gw * .7, gy + gh);
    glassSheen.addColorStop(0, dark ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.52)');
    glassSheen.addColorStop(.45, 'rgba(255,255,255,0)');
    glassSheen.addColorStop(1, dark ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.24)');
    ctx.fillStyle = glassSheen; roundShareRect(ctx, gx, gy, gw, gh, 24);
    ctx.strokeStyle = dark ? 'rgba(255,255,255,.20)' : 'rgba(255,255,255,.88)'; ctx.lineWidth = 1.5;
    strokeRoundRect(ctx, gx, gy, gw, gh, 24);
    // 左上柔光大引号与右上磨砂章节胶囊
    ctx.fillStyle = s.accent; ctx.globalAlpha = .14; ctx.font = '700 66px Georgia, serif';
    ctx.fillText('“', g.x - 10, gy + 10);
    if (s.showChapter) {
      ctx.globalAlpha = .14; roundShareRect(ctx, gx + gw - 122, gy + 34, 82, 26, 13);
      ctx.globalAlpha = .85; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`CH · ${chapterPad}`, gx + gw - 81, gy + 41); ctx.textAlign = 'left';
    }
    ctx.restore();
    shareRule(ctx, g.x, top - 20, 56, s.accent, .52, 2);
    shareRule(ctx, g.x, footerHeight - 72, g.width, s.accent, .22, 1);
  } else if (s.layout === 'botanical') {
    // 植物标本：亚麻桌垫 + 切角实体书签卡 + 黄铜鸡眼穿孔与丝带流苏 + 压花尤加利枝叶
    const dark = isDarkSurface(s.paper);
    const desk = dark ? '#121713' : '#e1ded2';
    ctx.fillStyle = desk; ctx.fillRect(0, 0, 800, height);
    const bx = 58, by = 52, bw = 684, bh = height - 86, cham = 46;
    const cardPath = (inset = 0) => {
      const x0 = bx + inset, y0 = by + inset, w0 = bw - inset * 2, h0 = bh - inset * 2, c0 = Math.max(12, cham - inset * .6);
      ctx.beginPath();
      ctx.moveTo(x0 + c0, y0); ctx.lineTo(x0 + w0 - c0, y0); ctx.lineTo(x0 + w0, y0 + c0);
      ctx.lineTo(x0 + w0, y0 + h0 - 10); ctx.quadraticCurveTo(x0 + w0, y0 + h0, x0 + w0 - 10, y0 + h0);
      ctx.lineTo(x0 + 10, y0 + h0); ctx.quadraticCurveTo(x0, y0 + h0, x0, y0 + h0 - 10);
      ctx.lineTo(x0, y0 + c0); ctx.closePath();
    };
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.42)' : 'rgba(34,38,30,.14)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 7;
    ctx.fillStyle = s.paper; cardPath(0); ctx.fill();
    ctx.restore();
    ctx.save(); cardPath(0); ctx.clip();
    if (resources.background) drawShareBackground(ctx, s, height, resources.background);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .024;
    for (let yy = by + 8; yy < by + bh; yy += 10) for (let xx = bx + (yy * 9 % 27); xx < bx + bw; xx += 31) ctx.fillRect(xx, yy, 1, 1);
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .34; ctx.lineWidth = 1; cardPath(18); ctx.stroke();
    drawBotanicalSprig(ctx, bx + bw - 68, by + 116, 1.02, -.28, s.accent, s.ink, 1);
    drawBotanicalSprig(ctx, bx + 68, footerHeight - 118, .92, .26, s.accent, s.ink, -1);
    ctx.restore();
    // 顶部黄铜穿孔鸡眼与垂逸丝带
    const hx = 400, hy = by + 32;
    ctx.save();
    ctx.fillStyle = desk; ctx.beginPath(); ctx.arc(hx, hy, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b89b67'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(hx, hy, 11.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = s.accent; ctx.lineCap = 'round';
    ctx.globalAlpha = .86; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(hx - 2, hy - 7); ctx.bezierCurveTo(hx - 14, 34, hx + 18, 16, hx + 8, -6); ctx.stroke();
    ctx.globalAlpha = .62; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(hx + 3, hy - 7); ctx.bezierCurveTo(hx + 22, 38, hx + 46, 18, hx + 58, -6); ctx.stroke();
    ctx.restore();
    shareRule(ctx, g.x + 48, top - 22, g.width - 96, s.accent, .32, 1);
    shareRule(ctx, g.x, footerHeight - 82, g.width, s.accent, .3, 1);
    ctx.save(); ctx.fillStyle = s.accent; ctx.globalAlpha = .68; ctx.font = '500 10px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `BOTANICAL  SPECIMEN   ·   NO.${chapterPad}` : 'BOTANICAL  EXCERPT   ·   PRESSING', 400, footerHeight - 98);
    ctx.textAlign = 'left'; ctx.restore();
  } else if (s.layout === 'paper') {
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
    const cinPhoto = slotPhoto(resources, s, 1, resources.scene);
    if(cinPhoto) {
      ctx.save();ctx.globalAlpha=.86;ctx.filter=slotFilterCss(s.photo1Filter,'none');sharePhoto(ctx,cinPhoto,0,0,800,band,'cover',s.posX,s.photo1==='auto'&&resources.background?s.posY:82);ctx.filter='none';ctx.fillStyle=shareCinemaColor(s);ctx.globalAlpha=.65;ctx.fillRect(0,0,800,band);ctx.restore();
    }
    ctx.save();ctx.globalAlpha=.18;ctx.fillStyle=s.paper;ctx.fillRect(s.marginX,s.marginY,36,2);ctx.restore();
    shareRule(ctx,g.x,footerHeight-74,64,s.accent,.6);
  } else if (s.layout === 'landscape') {
    const lndPhoto = slotPhoto(resources, s, 1, resources.scene);
    if(lndPhoto){
      const sceneY=Math.max(model.top+100,height-365);ctx.save();ctx.globalAlpha=.28;ctx.filter=slotFilterCss(s.photo1Filter,'none');sharePhoto(ctx,lndPhoto,0,sceneY,800,height-sceneY,'cover',50,90);ctx.restore();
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
    ctx.fillStyle = s.accent; ctx.globalAlpha = .85; ctx.fillRect(spineW, 0, 3, height);
    ctx.globalAlpha = 1;
    for (const hy of [140, Math.round(height / 2), height - 140]) {
      ctx.fillStyle = s.paper; ctx.beginPath(); ctx.arc(spineW / 2, hy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.accent; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(spineW / 2, hy, 10, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save(); ctx.translate(spineW / 2 - 7, 220); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = spineInk; ctx.globalAlpha = .8; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(s.showChapter ? `EX LIBRIS  //  BOOKMARK  NO.${chapterPad}` : 'EX LIBRIS  //  LITERARY  COLLECTION', 0, 0); ctx.restore();
    ctx.save(); ctx.fillStyle = spineInk; ctx.globalAlpha = .62;
    const bars = [2, 1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 3, 1, 2];
    let by = height - 96;
    for (let i = 0; i < bars.length; i++) { if (i % 2 === 0) ctx.fillRect(24, by, 46, bars[i] * 2); by += bars[i] * 2.2; }
    ctx.restore();
    const rx = g.x, rw = g.width, ry = s.marginY - 12;
    ctx.save();
    ctx.fillStyle = s.ink; ctx.globalAlpha = .9; ctx.fillRect(rx, ry, 118, 26);
    ctx.fillStyle = s.paper; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText(s.showChapter ? `EX LIBRIS · ${chapterPad}` : 'EX LIBRIS', rx + 11, ry + 6);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .62; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`FOLIO ${String(pageIdx).padStart(2, '0')} / ${String(model.pages.length).padStart(2, '0')}   ·   READING ARCHIVE`, rx + 132, ry + 7);
    ctx.restore();
    shareRule(ctx, rx, ry + 34, rw, s.ink, .82, 2); shareRule(ctx, rx, ry + 39, rw, s.ink, .25, .8);
    ctx.save(); ctx.translate(706, s.marginY + 96); ctx.rotate(-.2);
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .62; ctx.lineWidth = 2; strokeRoundRect(ctx, -54, -22, 108, 44, 4);
    ctx.lineWidth = .9; strokeRoundRect(ctx, -48, -16, 96, 32, 2);
    ctx.fillStyle = s.accent; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('COLLECTION', 0, -9); ctx.font = '10px system-ui, sans-serif'; ctx.fillText(`NO. 00${chapterPad}`, 0, 6);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .24; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rx - 14, top - 16); ctx.lineTo(rx - 14, footerHeight - 72); ctx.stroke(); ctx.restore();
    shareRule(ctx, rx, top - 20, rw, s.ink, .2, 1); shareRule(ctx, rx, footerHeight - 70, rw, s.ink, .65, 1.8);
  } else if (s.layout === 'cat') {
    // 软萌小猫：燕麦奶手帐衬底 + 奶油棉纸圆角明信片 + 左上蝴蝶结眉标 + 右上迷你拍立得猫猫插画贴片
    const dark = isDarkSurface(s.paper);
    const desk = dark ? '#1b1716' : '#efe8df';
    ctx.fillStyle = desk; ctx.fillRect(0, 0, 800, height);
    const cx = 44, cy = 28, cw = 712, ch = height - 56;
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.42)' : 'rgba(61,48,42,.10)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; roundShareRect(ctx, cx, cy, cw, ch, 18);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, 18); else ctx.rect(cx, cy, cw, ch); ctx.clip();
    if (resources.background) drawShareBackground(ctx, s, height, resources.background);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .018;
    for (let yy = cy + 8; yy < cy + ch; yy += 9) for (let xx = cx + (yy * 7 % 23); xx < cx + cw; xx += 29) ctx.fillRect(xx, yy, .9, .9);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .24; ctx.lineWidth = 1;
    strokeRoundRect(ctx, cx + 12, cy + 12, cw - 24, ch - 24, 12);
    // 左上 coquette 细线蝴蝶结与时尚胶囊眉标
    const badgeY = Math.max(58, s.marginY + 24);
    drawRibbonBow(ctx, g.x + 12, badgeY + 7, .82, s.accent, .84);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .86; ctx.font = `600 10px ${SHARE_FONTS.hei}`;
    ctx.fillText(s.showChapter ? `PETIT  CHAT   ·   CH.${chapterPad}` : 'PETIT  CHAT   ·   NOTEBOOK', g.x + 32, badgeY + 2);
    // 右上微倾迷你拍立得猫猫相纸卡 + 肉桂粉和纸胶带
    const pw = s.ratio === 'landscape' ? 112 : 134, ph = s.ratio === 'landscape' ? 124 : 150;
    const px = cx + cw - 12 - pw / 2 - 14, py = cy + 20 + ph / 2;
    ctx.save();
    ctx.translate(px, py); ctx.rotate(.042);
    ctx.shadowColor = dark ? 'rgba(0,0,0,.38)' : 'rgba(61,48,42,.15)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
    ctx.globalAlpha = 1; ctx.fillStyle = dark ? mixHex(s.paper, '#ffffff', .12) : '#fffdf9';
    roundShareRect(ctx, -pw / 2, -ph / 2, pw, ph, 5);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .1; ctx.lineWidth = .8;
    strokeRoundRect(ctx, -pw / 2, -ph / 2, pw, ph, 5);
    const ix = -pw / 2 + 8, iy = -ph / 2 + 8, iw = pw - 16, ih = pw - 16;
    ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(ix, iy, iw, ih, 3); else ctx.rect(ix, iy, iw, ih); ctx.clip();
    const kittenImg = slotPhoto(resources, s, 1, resources.art);
    if (kittenImg) {
      ctx.save(); ctx.globalAlpha = 1; ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, kittenImg, ix, iy, iw, ih, 'cover', 54, 42);
      ctx.restore();
    } else {
      const kg = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
      kg.addColorStop(0, '#faefe6'); kg.addColorStop(1, '#f2d9dc');
      ctx.fillStyle = kg; ctx.fillRect(ix, iy, iw, ih);
    }
    ctx.restore();
    ctx.fillStyle = s.accent; ctx.globalAlpha = .72; ctx.font = 'italic 9px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('sweet archive  ♥', 0, iy + ih + 5);
    ctx.textAlign = 'left';
    drawWashiTape(ctx, 0, -ph / 2 - 1, 46, 13, -.12, s.accent, .42);
    ctx.restore();
    ctx.restore();
    shareRule(ctx, g.x, top - 22, 52, s.accent, .55, 1.8);
    drawStar4(ctx, g.x + 62, top - 22, 4.2, s.accent, .62);
    shareRule(ctx, g.x, footerHeight - 80, g.width, s.accent, .22, 1);
    drawRibbonBow(ctx, 400, footerHeight - 80, .52, s.accent, .52);
  } else if (s.layout === 'butterfly') {
    // 蝶栖书页：雾紫珍珠衬底 + 挺括艺术书页卡 + 顶部清冷晨光透光蝶影画窗 + 居中对称诗集排版
    const dark = isDarkSurface(s.paper);
    const desk = dark ? '#16141e' : '#e9e6f2';
    ctx.fillStyle = desk; ctx.fillRect(0, 0, 800, height);
    const bx = 44, by = 28, bw = 712, bh = height - 56;
    ctx.save();
    ctx.shadowColor = dark ? 'rgba(0,0,0,.44)' : 'rgba(43,37,54,.12)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = s.paper; roundShareRect(ctx, bx, by, bw, bh, 6);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 6); else ctx.rect(bx, by, bw, bh); ctx.clip();
    if (resources.background) drawShareBackground(ctx, s, height, resources.background);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .018;
    for (let yy = by + 8; yy < by + bh; yy += 9) for (let xx = bx + (yy * 5 % 21); xx < bx + bw; xx += 29) ctx.fillRect(xx, yy, .9, .9);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .24; ctx.lineWidth = 1;
    strokeRoundRect(ctx, bx + 12, by + 12, bw - 24, bh - 24, 3);
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .1; ctx.lineWidth = .75;
    strokeRoundRect(ctx, bx + 17, by + 17, bw - 34, bh - 34, 2);
    // 顶部清冷书页静物画窗
    const fx = 76, fy = 56, fw = 648, fh = s.ratio === 'landscape' ? 98 : 162;
    ctx.save();
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(fx, fy, fw, fh, 3); else ctx.rect(fx, fy, fw, fh); ctx.clip();
    const stillImg = slotPhoto(resources, s, 1, resources.art);
    if (stillImg) {
      ctx.save(); ctx.globalAlpha = 1; ctx.filter = slotFilterCss(s.photo1Filter, 'none');
      sharePhoto(ctx, stillImg, fx, fy, fw, fh, 'cover', 54, 48);
      ctx.restore();
    } else {
      const bgGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
      bgGrad.addColorStop(0, '#ebe7f2'); bgGrad.addColorStop(1, '#d6cfe4');
      ctx.fillStyle = bgGrad; ctx.fillRect(fx, fy, fw, fh);
    }
    const mist = ctx.createLinearGradient(fx, fy, fx, fy + fh);
    mist.addColorStop(0, 'rgba(255,255,255,.04)');
    mist.addColorStop(.7, 'rgba(248,247,251,0)');
    mist.addColorStop(1, dark ? 'rgba(22,20,30,.28)' : 'rgba(248,247,251,.36)');
    ctx.fillStyle = mist; ctx.fillRect(fx, fy, fw, fh);
    ctx.restore();
    ctx.strokeStyle = s.ink; ctx.globalAlpha = .12; ctx.lineWidth = 1;
    strokeRoundRect(ctx, fx, fy, fw, fh, 3);
    // 画窗下方清冷大写眉标
    ctx.fillStyle = s.accent; ctx.globalAlpha = .78; ctx.font = `600 9.5px ${SHARE_FONTS.hei}`; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `P A P I L L O N   ·   C H A P T E R  ${chapterPad}` : 'P A P I L L O N   ·   P O E T R Y  F O L I O', 400, fy + fh + 11);
    ctx.textAlign = 'left';
    ctx.restore();
    // 标题与正文间极细银紫双线与菱形微标
    const ruleY = top - 22;
    shareRule(ctx, 252, ruleY, 130, s.accent, .32, .9);
    shareRule(ctx, 418, ruleY, 130, s.accent, .32, .9);
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .68; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(400, ruleY - 4.5); ctx.lineTo(404.5, ruleY); ctx.lineTo(400, ruleY + 4.5); ctx.lineTo(395.5, ruleY); ctx.closePath(); ctx.stroke();
    ctx.restore();
    shareRule(ctx, g.x, footerHeight - 80, g.width, s.accent, .22, 1);
  } else if (s.layout === 'berlin') {
    // 柏林红笺：压纹色卡 + 右下黑白胶片实景小相框 + 左下叠排书名
    const cardBg = s.paper || '#be110b';
    const ink = cardBg.toLowerCase() === '#be110b' ? '#100c0c' : readable(s.ink, cardBg);
    ctx.fillStyle = cardBg; ctx.fillRect(0, 0, 800, height);
    ctx.save(); ctx.fillStyle = '#000000'; ctx.globalAlpha = .04;
    for (let yy = 0; yy < height; yy += 3) ctx.fillRect(0, yy, 800, 1);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .022;
    for (let yy = 1; yy < height; yy += 6) ctx.fillRect(0, yy, 800, 1);
    const px = 800 - g.x - 134, py = height - 304, pw = 134, ph = 162;
    ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
    ctx.globalAlpha = .96; ctx.fillStyle = '#ede8e1'; roundShareRect(ctx, px, py, pw, ph, 2);
    ctx.shadowBlur = 0;
    const stampImg = slotPhoto(resources, s, 1, resources.art || resources.scene);
    if (stampImg) {
      ctx.save(); ctx.filter = slotFilterCss(s.photo1Filter, 'grayscale(1) contrast(1.16)');
      sharePhoto(ctx, stampImg, px + 6, py + 6, pw - 12, ph - 26, 'cover', 50, 50);
      ctx.restore();
    } else {
      const pg = ctx.createLinearGradient(px + 6, py + 6, px + 6, py + ph - 26);
      pg.addColorStop(0, '#5a5654'); pg.addColorStop(.6, '#2f2b2a'); pg.addColorStop(1, '#171414');
      ctx.fillStyle = pg; ctx.fillRect(px + 6, py + 6, pw - 12, ph - 26);
      ctx.fillStyle = '#e5ded8'; ctx.globalAlpha = .24;
      ctx.beginPath(); ctx.arc(px + pw / 2, py + 66, 32, Math.PI, 0); ctx.lineTo(px + pw / 2 + 32, py + ph - 26); ctx.lineTo(px + pw / 2 - 32, py + ph - 26); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#241f1e'; ctx.globalAlpha = .82; ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(s.showChapter ? `N° ${chapterPad}` : 'BERLIN', px + pw / 2, py + ph - 16);
    ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.globalAlpha = .88;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('L E T T E R   F R O M', g.x, height - 222);
    ctx.font = '11px system-ui, sans-serif'; ctx.globalAlpha = .72;
    ctx.fillText('↗  COLLECTED STORIES', g.x, footerHeight - 72);
    ctx.restore();
  } else if (s.layout === 'diary') {
    ctx.save(); ctx.strokeStyle = s.ink; ctx.globalAlpha = .06; ctx.lineWidth = .8;
    for (let gx = 24; gx < 800; gx += 24) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, height); ctx.stroke(); }
    for (let gy = 24; gy < height; gy += 24) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(800, gy); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.translate(154, s.marginY + 34); ctx.rotate(-.05);
    ctx.shadowColor = 'rgba(40,30,20,.12)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
    ctx.fillStyle = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .14) : '#fff8dc';
    roundShareRect(ctx, -84, -34, 168, 68, 4); ctx.shadowBlur = 0;
    ctx.fillStyle = s.accent; ctx.font = '700 30px Georgia, serif'; ctx.fillText(s.showChapter ? chapterPad : '✦', -68, -20);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .72; ctx.font = '600 10px system-ui, sans-serif'; ctx.fillText('CHAPTER NOTE', -16, -15);
    ctx.font = `12px ${SHARE_FONTS.kai}`; ctx.fillText('书页拾光录', -16, 3); ctx.restore();
    drawWashiTape(ctx, 152, s.marginY - 2, 84, 18, .08, s.accent, .4);
    ctx.save(); ctx.translate(648, s.marginY + 40); ctx.rotate(.06);
    ctx.shadowColor = 'rgba(40,30,20,.10)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = isDarkSurface(s.paper) ? mixHex(s.paper, '#ffffff', .1) : '#ffffff';
    roundShareRect(ctx, -78, -28, 156, 56, 6); ctx.shadowBlur = 0;
    ctx.strokeStyle = s.accent; ctx.globalAlpha = .46; ctx.lineWidth = 1.1;
    if (ctx.setLineDash) ctx.setLineDash([4, 3]); strokeRoundRect(ctx, -72, -22, 144, 44, 4); ctx.setLineDash?.([]);
    ctx.fillStyle = s.ink; ctx.globalAlpha = .58; ctx.font = '9.5px system-ui, sans-serif'; ctx.fillText('MOMENTS & WORDS', -58, -14);
    drawStar4(ctx, -44, 8, 6.5, s.accent, .82);
    ctx.fillStyle = s.accent; ctx.globalAlpha = .84; ctx.font = `12.5px ${SHARE_FONTS.kai}`; ctx.fillText('岁月留笺 · 摘记', -26, 1); ctx.restore();
    drawWashiTape(ctx, 700, s.marginY + 12, 60, 15, -.42, '#e89b63', .44);
    if (model.titleLines.length) {
      const hw = Math.min(g.titleWidth, (model.titleLines[0].width || 160) + 28);
      ctx.save(); ctx.translate(g.titleX - 8, g.titleY + g.titleSize * .55); ctx.rotate(-.015);
      ctx.fillStyle = s.accent; ctx.globalAlpha = .2; roundShareRect(ctx, 0, 0, hw, g.titleSize * .56, 6); ctx.restore();
    }
    ctx.save(); ctx.strokeStyle = s.accent; ctx.globalAlpha = .42; ctx.lineWidth = 1.6;
    ctx.beginPath(); for (let wx = 0; wx <= 96; wx += 4) { const wy = footerHeight - 96 + Math.sin(wx / 6) * 3.5; if (!wx) ctx.moveTo(g.x + wx, wy); else ctx.lineTo(g.x + wx, wy); } ctx.stroke(); ctx.restore();
    drawStar4(ctx, 738, top + 40, 7.5, s.accent, .48); drawStar4(ctx, 718, top + 66, 4.8, '#e89b63', .56);
    drawWashiTape(ctx, 684, footerHeight - 54, 108, 20, -.05, s.accent, .24);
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
    // 吉伊小可爱：真实原画透明贴纸（顶部捧咖啡乌萨奇 + 丘比特乌萨奇 + 中段三小只蹦跳 + 底部三小只趴趴）
    const st = resources.stickers || {};
    ctx.save(); ctx.fillStyle = '#ffeaf1'; ctx.fillRect(0, 0, 800, s.marginY + 114);
    ctx.fillStyle = s.paper;
    for (let cx = 20; cx <= 820; cx += 64) { ctx.beginPath(); ctx.arc(cx, s.marginY + 116, 36, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // 顶部左侧：冬日毛线帽咖啡乌萨奇；顶部右侧：丘比特小天使乌萨奇
    drawStickerFit(ctx, st.top, g.x + 56, s.marginY + 62, 120, 124, -.04);
    drawStickerFit(ctx, st.cupid, 800 - g.x - 42, s.marginY + 62, 110, 114, .08);
    // 正文中段插画带：三小只蹦跳原画贴纸！
    if (interludeY !== null) {
      ctx.save();
      ctx.fillStyle = '#fff5da'; ctx.globalAlpha = .86;
      roundShareRect(ctx, g.x - 8, interludeY + 8, g.width + 16, 136, 24);
      ctx.strokeStyle = '#f4b0c2'; ctx.globalAlpha = .62; ctx.lineWidth = 1.6;
      if (ctx.setLineDash) ctx.setLineDash([5, 5]);
      strokeRoundRect(ctx, g.x - 2, interludeY + 14, g.width + 4, 124, 18);
      ctx.setLineDash?.([]);
      ctx.restore();
      drawStickerFit(ctx, st.mid, 400, interludeY + 76, 320, 120, 0);
      drawStar4(ctx, g.x + 36, interludeY + 40, 8, '#f48ca4', .85);
      drawStar4(ctx, g.x + g.width - 36, interludeY + 42, 7.5, '#8ec5eb', .88);
      drawStar4(ctx, g.x + 54, interludeY + 112, 5.5, '#f6b94c', .88);
      drawStar4(ctx, g.x + g.width - 52, interludeY + 110, 6, '#f48ca4', .8);
    }
    // 底部右下角：三小只软乎乎趴趴贴纸！
    drawStickerFit(ctx, st.bottom, 616, footerHeight - 102, 224, 128, 0);
    ctx.save();
    for (let dx = g.x; dx <= 470; dx += 22) {
      ctx.fillStyle = dx % 44 === 0 ? '#f4a6b8' : '#9ed0f0'; ctx.globalAlpha = .5;
      ctx.beginPath(); ctx.arc(dx, footerHeight - 66, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (s.layout === 'christmas') {
    // 圣诞童话：北欧松绿星灯雪夜顶栏 + 中段圣诞吉伊雪球徽章与松枝红果 + 冬青底饰
    const st = resources.stickers || {};
    const headerH = s.marginY + 116;
    ctx.save();
    ctx.fillStyle = '#243d37';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(800, headerH - 14);
    ctx.quadraticCurveTo(600, headerH + 14, 400, headerH - 4);
    ctx.quadraticCurveTo(200, headerH + 14, 0, headerH - 14);
    ctx.closePath(); ctx.fill();
    // 暖金圣诞串灯
    ctx.strokeStyle = '#d9b566'; ctx.globalAlpha = .68; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(200, 66, 400, 28); ctx.quadraticCurveTo(600, 66, 800, 26); ctx.stroke();
    for (const [lx, ly, lc] of [[86, 42, '#f4d078'], [196, 48, '#e88b7a'], [304, 41, '#f4d078'], [496, 41, '#a9d6be'], [604, 48, '#f4d078'], [714, 42, '#e88b7a']]) {
      ctx.fillStyle = lc; ctx.globalAlpha = .95; ctx.beginPath(); ctx.arc(lx, ly, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = .22; ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = .25 + (i % 3) * .22;
      ctx.beginPath(); ctx.arc(((i * 97 + 25) % 760) + 20, ((i * 53 + 12) % (headerH - 24)) + 10, i % 4 === 0 ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 正文中段：精致圆形雪球圣诞挂件（内嵌圣诞帽吉伊与雪球小熊原画！）+ 两侧北欧松枝红果与金星
    if (interludeY !== null) {
      const cy = interludeY + 86, r = 68;
      drawNordicPineBranch(ctx, 400 - r - 10, cy + 4, -1, '#3b6656');
      drawNordicPineBranch(ctx, 400 + r + 10, cy + 4, 1, '#3b6656');
      drawStar4(ctx, 400 - r - 64, cy - 30, 6.5, '#d9b566', .88);
      drawStar4(ctx, 400 + r + 64, cy - 28, 6.5, '#d9b566', .88);
      // 挂件顶部金色吊环
      ctx.save(); ctx.strokeStyle = '#d9b566'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(400, cy - r - 7, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#c85245'; roundShareRect(ctx, 391, cy - r - 4, 18, 9, 3);
      // 圆形雪球相框投影与裁切绘原画
      ctx.shadowColor = 'rgba(36,61,55,.16)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(400, cy, r + 5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      if (st.hero) {
        ctx.save(); ctx.beginPath(); ctx.arc(400, cy, r, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(st.hero, 400 - r, cy - r, r * 2, r * 2);
        ctx.restore();
      }
      ctx.strokeStyle = '#d9b566'; ctx.globalAlpha = .85; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(400, cy, r + 1, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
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
  const rawGap=Math.max(0,remaining)/Math.max(1,line.tokens.length-1);
  const justify=align==='justify' && !line.paragraph && line.tokens.length>1 && rawGap<=size*.42 ? rawGap : 0;
  let xx=x+(line.indent||0)+(align==='center'?Math.max(0,remaining)/2:align==='right'?Math.max(0,remaining):0);
  ctx.font=`${size}px ${family}`;ctx.textBaseline='top';ctx.textAlign='left';ctx.fillStyle=ink;
  for(const token of line.tokens){
    const mark=s.lineStyle==='none'?null:s.lineStyle==='original'?token.mark:token.mark?s.lineStyle:null;
    if(mark==='highlight')shareUnderline(ctx,xx,y+size+5,token.width+justify,mark,s.lineColor,size);
    if(token.mask)drawShareMask(ctx,token,xx,y,size,s);else ctx.fillText(token.value,xx,y);
    if(mark&&mark!=='highlight')shareUnderline(ctx,xx,y+size+6,token.width+justify,mark,s.lineColor,size);
    xx+=token.width+justify;
  }
}
function drawCommentBlock(ctx, lines, x, y, width, size, family, ink, accent, paper, settings) {
  if (!lines?.length) return;
  const h = lines.length * size * 1.52 + 16;
  ctx.save();
  ctx.fillStyle = mixHex(paper, accent, .07);
  roundShareRect(ctx, x, y, width, h, 6);
  ctx.fillStyle = accent; ctx.globalAlpha = .72;
  ctx.fillRect(x, y + 6, 3, Math.max(10, h - 12));
  ctx.restore();
  for (let i = 0; i < lines.length; i++) {
    drawShareLine(ctx, lines[i], x + 14, y + 8 + i * size * 1.52, { ...settings, letter: .2, lineStyle: 'none' }, family, size, 'left', width - 24, mixHex(ink, paper, .15));
  }
}
function drawPaperTexture(ctx, s, height, lines = []) {
  const tex = s.paperTexture || 'auto';
  if (tex === 'auto') return;
  const ink = readable(s.ink, s.paper);
  const accent = readable(s.accent, s.paper);
  ctx.save();
  if (tex === 'cotton') {
    ctx.fillStyle = ink; ctx.globalAlpha = .028;
    for (let yy = 6; yy < height; yy += 6) for (let xx = 6 + (yy * 7 % 17); xx < 800; xx += 19) ctx.fillRect(xx, yy, 1, 1);
  } else if (tex === 'linen') {
    ctx.strokeStyle = ink; ctx.globalAlpha = .035; ctx.lineWidth = .75;
    for (let x = 8; x < 800; x += 12) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 8; y < height; y += 12) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(800, y); ctx.stroke(); }
  } else if (tex === 'grid') {
    ctx.strokeStyle = accent; ctx.globalAlpha = .07; ctx.lineWidth = .8;
    for (let x = 24; x < 800; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 24; y < height; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(800, y); ctx.stroke(); }
  } else if (tex === 'ruled') {
    ctx.strokeStyle = accent; ctx.globalAlpha = .14; ctx.lineWidth = .9;
    for (const line of lines) {
      const ly = line.y + s.size + 8;
      ctx.beginPath(); ctx.moveTo(56, ly); ctx.lineTo(744, ly); ctx.stroke();
    }
  } else if (tex === 'vintage') {
    const g = ctx.createRadialGradient(400, height * .48, 160, 400, height * .5, Math.max(520, height * .72));
    g.addColorStop(0, 'rgba(255,244,220,.04)');
    g.addColorStop(1, 'rgba(92,62,32,.14)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 800, height);
  }
  ctx.restore();
}
function drawCardFrameOverlay(ctx, s, height) {
  const frame = s.cardFrame || 'none';
  if (frame === 'none') return;
  const ink = readable(s.ink, s.paper);
  const accent = readable(s.accent, s.paper);
  ctx.save();
  if (frame === 'doubleline') {
    ctx.strokeStyle = accent; ctx.globalAlpha = .58; ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 764, height - 36);
    ctx.globalAlpha = .32; ctx.lineWidth = .85;
    ctx.strokeRect(25, 25, 750, height - 50);
  } else if (frame === 'mat') {
    ctx.strokeStyle = ink; ctx.globalAlpha = .16; ctx.lineWidth = 1;
    ctx.strokeRect(28, 28, 744, height - 56);
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = .25;
    ctx.strokeRect(29, 29, 742, height - 58);
  } else if (frame === 'shadow') {
    const shade = ctx.createLinearGradient(0, 0, 26, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.09)'); shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 26, height);
    const shadeR = ctx.createLinearGradient(774, 0, 800, 0);
    shadeR.addColorStop(0, 'rgba(0,0,0,0)'); shadeR.addColorStop(1, 'rgba(0,0,0,.09)');
    ctx.fillStyle = shadeR; ctx.fillRect(774, 0, 26, height);
    ctx.strokeStyle = ink; ctx.globalAlpha = .12; ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, 780, height - 20);
  }
  ctx.restore();
}
export function shareDecorationAnchor(key, model) {
  const { s, g, height } = model;
  const footerLift = Number(model.footerExtra) || 0;
  if (SHARE_IMAGE_DECORATIONS[key]) {
    const [side, y] = SHARE_IMAGE_DECORATIONS[key];
    const left = side === 'left';
    const margin = Math.min(s.marginX, left ? g.x : shareWidth - g.x - g.width);
    return { x: left ? margin / 2 : shareWidth - margin / 2, y: height * y };
  }
  const postmarkX = Math.min(718, Math.max(648, shareWidth - g.x - 16));
  const musicWidth = Math.min(260, g.width * .56);
  const anchors = {
    dappledlight: [400, 80], filmleak: [740, 60], coffeering: [718, height - 102],
    cropmarks: [20, 20], viewfinder: [40, 38], tape: [56, 42], paperclip: [716, 36],
    bookmarkhole: [400, 24], foldedcorner: [779, height - 21], ribbon: [730, 56], giantquote: [48, 48],
    postmark: [postmarkX, Math.max(96, model.top - 58)], exlibris: [680, Math.max(82, s.marginY + 34)],
    approved: [Math.max(108, g.x + 54), height - 118],
    cinnabarseal: [shareWidth - Math.max(76, g.x) - (String(s.decorations || '').split(',').includes('waxseal') ? 96 : 36), height - footerLift - 122],
    waxseal: [shareWidth - Math.max(76, g.x) - 18, height - footerLift - 116],
    musicbar: [g.x + musicWidth * .38, height - footerLift - 98], barcode: [Math.max(46, g.x) + 35, height - 82],
    sparkles: [38, 92], golddust: [67, 71],
  };
  const [x, y] = anchors[key] || [shareWidth / 2, height / 2];
  return { x, y };
}
function saveShareDecoration(ctx, key, model) {
  ctx.save();
  const point = model.s.decorPositions?.[key];
  if (!point) return;
  const anchor = shareDecorationAnchor(key, model);
  ctx.translate((point.x / 100) * shareWidth - anchor.x, (point.y / 100) * model.height - anchor.y);
}
function drawShareDecorations(ctx, model, images) {
  const { s, g, height } = model;
  const list = String(s.decorations || '').split(',').map(v => v.trim()).filter(Boolean);
  if (!list.length) return;
  const alpha = s.decorOpacity ?? .85;
  const dark = isDarkSurface(s.paper);
  const ink = readable(s.ink, s.paper);
  const accent = readable(s.accent, s.paper);
  const chapterPad = String(model.content.chapter).padStart(2, '0');
  const footerLift = Number(model.footerExtra) || 0;
  const set = new Set(list);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const key of list) {
    const image = images?.get(key);
    if (!image) continue;
    const [side, y] = SHARE_IMAGE_DECORATIONS[key];
    const left = side === 'left';
    const margin = Math.min(s.marginX, left ? g.x : shareWidth - g.x - g.width);
    const size = Math.max(0, Math.min(100, margin - 10));
    saveShareDecoration(ctx, key, model);
    if (size > 0) drawStickerFit(ctx, image, left ? margin / 2 : shareWidth - margin / 2, height * y, size, 108);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (set.has('dappledlight')) {
    saveShareDecoration(ctx, 'dappledlight', model);
    ctx.translate(400, 0); ctx.rotate(-.32);
    for (let i = -3; i <= 4; i++) {
      const grad = ctx.createLinearGradient(i * 115, 0, i * 115 + 56, 0);
      grad.addColorStop(0, 'rgba(255,248,225,0)');
      grad.addColorStop(.5, `rgba(255,248,225,${(dark ? .08 : .18) * alpha})`);
      grad.addColorStop(1, 'rgba(255,248,225,0)');
      ctx.fillStyle = grad; ctx.fillRect(i * 115, -200, 56, height + 400);
    }
    ctx.restore();
  }
  if (set.has('filmleak')) {
    saveShareDecoration(ctx, 'filmleak', model);
    const rg = ctx.createRadialGradient(780, 40, 12, 780, 40, 320);
    rg.addColorStop(0, `rgba(245,148,72,${.28 * alpha})`);
    rg.addColorStop(.55, `rgba(224,96,68,${.11 * alpha})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 800, height);
    ctx.restore();
  }
  if (set.has('coffeering')) {
    saveShareDecoration(ctx, 'coffeering', model);
    ctx.translate(718, height - 102);
    ctx.strokeStyle = mixHex(accent, '#6e472b', .55);
    ctx.globalAlpha = .16 * alpha; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = .1 * alpha; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(4, 2, 41, .3, Math.PI * 1.7); ctx.stroke();
    ctx.restore();
  }
  if (set.has('cropmarks')) {
    saveShareDecoration(ctx, 'cropmarks', model);
    ctx.strokeStyle = ink; ctx.globalAlpha = .34 * alpha; ctx.lineWidth = 1;
    for (const [mx, my] of [[20, 20], [780, 20], [20, height - 20], [780, height - 20]]) {
      ctx.beginPath(); ctx.moveTo(mx - 8, my); ctx.lineTo(mx + 8, my); ctx.moveTo(mx, my - 8); ctx.lineTo(mx, my + 8); ctx.stroke();
    }
    ctx.restore();
  }
  if (set.has('viewfinder')) {
    saveShareDecoration(ctx, 'viewfinder', model);
    ctx.strokeStyle = ink; ctx.globalAlpha = .42 * alpha; ctx.lineWidth = 1.6;
    const inset = 24, len = 18;
    for (const [cx, cy, dx, dy] of [[inset, inset, 1, 1], [800 - inset, inset, -1, 1], [inset, height - inset, 1, -1], [800 - inset, height - inset, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * len, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * len); ctx.stroke();
    }
    ctx.globalAlpha = .82 * alpha; ctx.fillStyle = '#d14338';
    ctx.beginPath(); ctx.arc(40, 38, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink; ctx.globalAlpha = .58 * alpha; ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillText(`REC  ·  CH.${chapterPad}  ·  ISO 400`, 50, 33);
    ctx.restore();
  }
  if (set.has('tape')) {
    saveShareDecoration(ctx, 'tape', model);
    drawWashiTape(ctx, 56, 42, 92, 20, -.46, accent, .36 * alpha);
    drawWashiTape(ctx, 742, height - 44, 88, 19, -.42, accent, .34 * alpha);
    ctx.restore();
  }
  if (set.has('paperclip')) {
    saveShareDecoration(ctx, 'paperclip', model);
    ctx.translate(716, 14); ctx.rotate(.08);
    ctx.strokeStyle = dark ? '#d4d8dd' : '#585c62';
    ctx.globalAlpha = .78 * alpha; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -4); ctx.lineTo(-10, 44); ctx.arc(0, 44, 10, Math.PI, 0, true);
    ctx.lineTo(10, 6); ctx.arc(2, 6, 8, 0, Math.PI, true);
    ctx.lineTo(-6, 36); ctx.arc(0, 36, 6, Math.PI, 0, true);
    ctx.lineTo(6, 12);
    ctx.stroke();
    ctx.restore();
  }
  if (set.has('bookmarkhole')) {
    saveShareDecoration(ctx, 'bookmarkhole', model);
    const hx = 400, hy = 24;
    ctx.fillStyle = dark ? '#2d2b28' : '#e8e2d4';
    ctx.beginPath(); ctx.arc(hx, hy, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b99c68'; ctx.globalAlpha = .9 * alpha; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(hx, hy, 8.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineCap = 'round';
    ctx.globalAlpha = .82 * alpha; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx - 1.5, hy - 5); ctx.bezierCurveTo(hx - 12, 18, hx + 14, 10, hx + 6, -4); ctx.stroke();
    ctx.globalAlpha = .62 * alpha; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx + 2, hy - 5); ctx.bezierCurveTo(hx + 16, 20, hx + 34, 10, hx + 44, -4); ctx.stroke();
    ctx.restore();
  }
  if (set.has('foldedcorner')) {
    saveShareDecoration(ctx, 'foldedcorner', model);
    const s0 = 42, rx = 800, ry = height;
    ctx.fillStyle = mixHex(s.paper, ink, dark ? .18 : .1); ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.moveTo(rx - s0, ry); ctx.lineTo(rx, ry - s0); ctx.lineTo(rx, ry); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mixHex(s.paper, '#ffffff', dark ? .12 : .55); ctx.globalAlpha = .88 * alpha;
    ctx.beginPath(); ctx.moveTo(rx - s0, ry); ctx.lineTo(rx - s0, ry - s0); ctx.lineTo(rx, ry - s0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ink; ctx.globalAlpha = .16 * alpha; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rx - s0, ry); ctx.lineTo(rx - s0, ry - s0); ctx.lineTo(rx, ry - s0); ctx.closePath(); ctx.stroke();
    ctx.restore();
  }
  if (set.has('ribbon')) {
    saveShareDecoration(ctx, 'ribbon', model);
    drawRibbonBow(ctx, 730, 56, 1.15, accent, .86 * alpha);
    drawStar4(ctx, 704, 48, 4.2, accent, .65 * alpha);
    ctx.restore();
  }
  if (set.has('giantquote')) {
    saveShareDecoration(ctx, 'giantquote', model);
    ctx.fillStyle = accent; ctx.globalAlpha = .14 * alpha;
    ctx.font = '700 88px Georgia, "Times New Roman", serif';
    ctx.fillText('“', 36, 36);
    ctx.textAlign = 'right';
    ctx.fillText('”', 764, height - 124);
    ctx.restore();
  }
  if (set.has('postmark')) {
    saveShareDecoration(ctx, 'postmark', model);
    const px = Math.min(718, Math.max(648, 800 - g.x - 16)), py = Math.max(96, model.top - 58);
    ctx.translate(px, py); ctx.rotate(-.22);
    ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.globalAlpha = .55 * alpha; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = .8; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '700 8px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('ARCHIVE · MAIL', 0, -14);
    ctx.font = '700 10px Georgia, serif'; ctx.fillText(`CH.${chapterPad}`, 0, -2);
    ctx.font = '700 7.5px system-ui, sans-serif'; ctx.fillText('EDITION', 0, 13);
    ctx.lineWidth = 1;
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      for (let xx = 28; xx <= 72; xx += 4) {
        const yy = -12 + row * 8 + Math.sin(xx / 4.5) * 2.2;
        if (xx === 28) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (set.has('exlibris')) {
    saveShareDecoration(ctx, 'exlibris', model);
    ctx.translate(680, Math.max(82, s.marginY + 34)); ctx.rotate(.08);
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.globalAlpha = .42 * alpha; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 24, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = .7;
    ctx.beginPath(); ctx.ellipse(0, 0, 39, 19, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '700 8.5px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('EX LIBRIS', 0, -6);
    ctx.font = '600 7px system-ui, sans-serif';
    ctx.fillText('PRIVATE ARCHIVE', 0, 4);
    ctx.restore();
  }
  if (set.has('approved')) {
    saveShareDecoration(ctx, 'approved', model);
    ctx.translate(Math.max(108, g.x + 54), height - 118); ctx.rotate(-.16);
    ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.globalAlpha = .58 * alpha;
    ctx.lineWidth = 2; strokeRoundRect(ctx, -46, -18, 92, 36, 4);
    ctx.lineWidth = .8; strokeRoundRect(ctx, -41, -13, 82, 26, 2);
    ctx.font = '700 9.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('COLLECTED', 0, -8);
    ctx.font = '600 8px system-ui, sans-serif';
    ctx.fillText(`CH · ${chapterPad}`, 0, 4);
    ctx.restore();
  }
  if (set.has('cinnabarseal')) {
    saveShareDecoration(ctx, 'cinnabarseal', model);
    ctx.globalAlpha = alpha;
    drawCinnabarSeal(ctx, 800 - Math.max(76, g.x) - (set.has('waxseal') ? 96 : 36), height - footerLift - 122, 36, mixHex(accent, '#b03a2e', .5));
    ctx.restore();
  }
  if (set.has('waxseal')) {
    saveShareDecoration(ctx, 'waxseal', model);
    const sx = 800 - Math.max(76, g.x) - 18, sy = height - footerLift - 116;
    ctx.translate(sx, sy);
    ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.fillStyle = mixHex(accent, '#7a201c', .35); ctx.globalAlpha = .92 * alpha;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 27 + Math.sin(i * 3.1) * 2.4 + Math.cos(i * 5) * 1.4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,245,232,.48)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,245,232,.86)'; ctx.font = 'italic 700 18px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('S', 0, -10);
    ctx.restore();
  }
  if (set.has('musicbar')) {
    saveShareDecoration(ctx, 'musicbar', model);
    // 放在页脚分割线上方的预留区，不压页脚横线。
    const my = height - footerLift - 98, mx0 = g.x, mw = Math.min(260, g.width * .56);
    ctx.strokeStyle = ink; ctx.fillStyle = accent; ctx.globalAlpha = .25 * alpha; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(mx0, my); ctx.lineTo(mx0 + mw, my); ctx.stroke();
    ctx.strokeStyle = accent; ctx.globalAlpha = .72 * alpha;
    ctx.beginPath(); ctx.moveTo(mx0, my); ctx.lineTo(mx0 + mw * .38, my); ctx.stroke();
    ctx.beginPath(); ctx.arc(mx0 + mw * .38, my, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink; ctx.globalAlpha = .52 * alpha; ctx.font = '500 8.5px system-ui, sans-serif';
    ctx.fillText('01:24   ◀   ❚❚   ▶   03:48', mx0, my + 6);
    ctx.restore();
  }
  if (set.has('barcode')) {
    saveShareDecoration(ctx, 'barcode', model);
    const bx = Math.max(46, g.x), by = height - 92;
    ctx.fillStyle = ink; ctx.globalAlpha = .58 * alpha;
    const widths = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1];
    let cx = bx;
    for (let i = 0; i < widths.length; i++) {
      if (i % 2 === 0) ctx.fillRect(cx, by, widths[i] * 1.4, 20);
      cx += widths[i] * 1.5 + 1.2;
    }
    ctx.font = '600 8.5px system-ui, sans-serif'; ctx.fillText(`ISSN 2049-${chapterPad}08`, bx, by + 23);
    ctx.restore();
  }
  if (set.has('sparkles')) {
    saveShareDecoration(ctx, 'sparkles', model);
    for (const [sx, sy, sr] of [[38, 92, 6.5], [762, 128, 7.5], [44, height - 134, 5.5], [754, height - 148, 6]]) {
      drawStar4(ctx, sx, sy, sr, accent, .68 * alpha);
    }
    ctx.restore();
  }
  if (set.has('golddust')) {
    saveShareDecoration(ctx, 'golddust', model);
    ctx.fillStyle = '#d9b566';
    for (let i = 0; i < 24; i++) {
      const gx = (i * 193 + 37) % 740 + 30, gy = (i * 251 + 41) % (height - 60) + 30;
      ctx.globalAlpha = (.25 + (i % 4) * .14) * alpha;
      ctx.beginPath(); ctx.arc(gx, gy, i % 3 === 0 ? 2 : 1.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
function drawUserStickers(ctx, s, height, page, totalPages, userStickers, targetLayer) {
  if (!userStickers?.size || !Array.isArray(s.stickerLayers) || !s.stickerLayers.length) return;
  for (const item of s.stickerLayers) {
    if (item.layer !== targetLayer) continue;
    if (item.scope === 'first' && page !== 0) continue;
    if (item.scope === 'last' && page !== totalPages - 1) continue;
    const img = userStickers.get(item.asset);
    if (!img) continue;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) continue;
    const maxSide = (item.size / 100) * shareWidth;
    const ratio = Math.min(maxSide / iw, maxSide / ih);
    const w = iw * ratio, h = ih * ratio;
    const cx = (item.x / 100) * shareWidth, cy = (item.y / 100) * height;
    ctx.save();
    ctx.globalAlpha = item.opacity;
    ctx.translate(cx, cy);
    if (item.rotate) ctx.rotate(item.rotate * Math.PI / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}
export function renderShareImage(canvas, model, page = 0, resources = {}, scale = 1) {
  if (model.s.layout === 'cinema-strip') {
    const pageLines = model.pages[page] ?? [];
    const text = pageLines.map(line => (line.tokens ?? []).map(token => token.value ?? '').join('')).join('\n');
    const title = (model.titleLines ?? []).map(line => (line.tokens ?? []).map(token => token.value ?? '').join('')).join(' ');
    const subtitle = (model.name ?? []).map(token => token.value ?? '').join('');
    const rendered = renderCinemaStrip({ text, title, subtitle, bgImage: resources.background, scale, subtitleColor: model.s.accent || '#f5d97e' });
    const factor = rendered.width / 900;
    const extra = model.commentLines?.length ? Math.ceil(model.commentLines.length * model.commentSize * 1.52 + 40) : 0;
    canvas.width = rendered.width; canvas.height = rendered.height + Math.round(extra * factor);
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(rendered, 0, 0);
      if (extra) {
        context.save(); context.scale(factor, factor); context.textBaseline = 'top';
        const top = rendered.height / factor;
        context.fillStyle = '#0e0f12'; context.fillRect(0, top, 900, extra);
        drawCommentBlock(context, model.commentLines, 32, top + 12, 836, model.commentSize, model.family, '#f5f0e8', '#f5d97e', '#0e0f12', model.s);
        context.restore();
      }
    }
    return;
  }
  if (artLayouts.has(model.s.layout)) return renderArtShare(canvas, model, page, resources, scale);
  const {s,g,height,family}=model;
  if(800*height*scale*scale>MAX_CANVAS_PIXELS+800 || height*scale>MAX_CANVAS_SIDE+1)throw new Error('图片超过设备安全尺寸，请使用分页图。');
  if (model.design) return renderStationeryShare(canvas, model, page, resources, scale);
  canvas.width=Math.round(800*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.textBaseline='top';
  drawShareBackground(ctx,s,height,resources.background);shareOrnaments(ctx,{...model,renderPage:page},resources);
  const pageLines = model.pages[page] ?? [];
  drawPaperTexture(ctx, s, height, pageLines);
  drawUserStickers(ctx, s, height, page, model.pages.length, resources.userStickers, 'under');
  const isStar = s.layout === 'starlight';
  const isBerlin = s.layout === 'berlin';
  const isEditorial = s.layout === 'editorial';
  const isDirector = s.layout === 'director';
  const isBauhaus = s.layout === 'bauhaus';
  const isMoonlit = s.layout === 'moonlit';
  const isCrimsonBerlin = isBerlin && (s.paper || '').toLowerCase() === '#be110b';
  const isBottomTitle = isStar || isBerlin || isDirector;
  const titleInk = s.layout==='cinema' ? readable(s.paper,shareCinemaColor(s)) : s.layout==='christmas' ? '#f9edd3' : isStar ? '#d6e9ff' : isMoonlit ? '#f5ebd6' : isCrimsonBerlin ? '#100c0c' : s.layout==='ticket' ? s.accent : readable(s.ink,s.paper);
  const centeredMeta = ['dialogue', 'kinfolk', 'broadsheet', 'moonlit', 'cinnabar', 'ticket', 'botanical', 'butterfly', 'paper', 'starlight', 'christmas', 'berlin'].includes(s.layout);
  const bodySize = s.size;
  const bodyLead = s.leading;
  const bodyFamily = isBerlin ? SHARE_FONTS.kai : isDirector && s.font === 'song' ? SHARE_FONTS.hei : family;
  const lastBodyY = pageLines.length ? pageLines.at(-1).y + bodySize * bodyLead : model.top + 80;
  const commentExtraH = page === model.pages.length - 1 && model.commentLines?.length ? model.commentLines.length * model.commentSize * 1.52 + 30 : 0;
  const titleBaseY = isBerlin ? height - 196 : isDirector ? Math.min(height - g.footer + 4, lastBodyY + commentExtraH + 14) : isBottomTitle ? Math.min(height - 134, lastBodyY + commentExtraH + 34) : g.titleY;
  if (isDirector && model.titleLines.length) {
    ctx.save();
    ctx.font = `700 ${g.titleSize}px ${g.titleFont}`;
    ctx.fillStyle = titleInk;
    ctx.textAlign = 'right';
    ctx.fillText('—', g.titleX - 10, titleBaseY);
    ctx.restore();
  }
  for(let i=0;i<model.titleLines.length;i++){
    const line=model.titleLines[i], x=g.titleAlign==='center'?g.titleX-g.titleWidth/2:g.titleX;
    drawShareLine(ctx,line,x,titleBaseY+i*g.titleSize*1.42,{...s,lineStyle:'none',ink:titleInk},g.titleFont,g.titleSize,g.titleAlign,g.titleWidth,titleInk);
  }
  const drawSmall=(tokens,x,y,size=17,color=titleInk,width=g.width,align='left')=>{
    const lines=wrapShareTokens(ctx,tokens,width,{...s,letter:0,paragraph:0,align},family,size,0);
    for(let i=0;i<lines.length;i++)drawShareLine(ctx,lines[i],x,y+i*size*1.5,{...s,lineStyle:'none'},family,size,align,width,color);
  };
  const metaX = ['vogue', 'brutalist', 'filmstrip', 'lookbook', 'editorial', 'director', 'bauhaus', 'polaroid', 'auroraglass', 'journal', 'archive', 'cat', 'diary', 'chiikawa'].includes(s.layout) ? g.titleX : g.x;
  const metaW = ['vogue', 'brutalist', 'filmstrip', 'lookbook', 'editorial', 'director', 'bauhaus', 'polaroid', 'auroraglass', 'journal', 'archive', 'cat', 'diary', 'chiikawa'].includes(s.layout) ? g.titleWidth : g.width;
  const actualMetaY = isBottomTitle ? titleBaseY + model.titleLines.length * g.titleSize * 1.42 + 6 : model.metaY;
  drawSmall(model.metaTokens,metaX,actualMetaY,14,titleInk,metaW,centeredMeta?'center':'left');
  let nameX = ['vogue', 'brutalist', 'filmstrip', 'lookbook', 'editorial', 'director', 'bauhaus', 'polaroid', 'auroraglass', 'archive', 'cat', 'diary', 'chiikawa'].includes(s.layout) ? g.titleX : g.x;
  const actualNameY = isBottomTitle ? actualMetaY + (model.metaTokens.length ? 22 : 4) : model.nameY;
  if(model.hasAvatar && resources.avatar){ctx.save();ctx.beginPath();ctx.arc(nameX+14,actualNameY+14,14,0,Math.PI*2);ctx.clip();ctx.drawImage(resources.avatar,nameX,actualNameY,28,28);ctx.restore();nameX+=40;}
  drawSmall(model.name,nameX,actualNameY+4,16,titleInk,g.width-(nameX-g.x),centeredMeta&&!model.hasAvatar?'center':'left');
  const bodyInk = isStar ? '#f2f7ff' : isMoonlit ? '#f4efe3' : isCrimsonBerlin ? '#100c0c' : readable(s.ink,s.paper);
  const bodyAlign = isStar ? 'center' : s.align;
  const punchInk = isDirector ? readable(s.accent, s.paper) : bodyInk;
  const bodyS = isStar ? { ...s, lineColor: '#8ecaff' } : isCrimsonBerlin ? { ...s, lineColor: '#100c0c' } : s;
  const firstBodyChar = pageLines[0]?.tokens?.[0]?.value || '';
  if (isDirector && pageLines.length && !/^[“‘「『《]/.test(firstBodyChar)) {
    ctx.save();
    ctx.font = `700 ${Math.round(bodySize * 1.24)}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = bodyInk;
    ctx.globalAlpha = .72;
    ctx.textAlign = 'right';
    ctx.fillText('“', g.x - 10, pageLines[0].y - 2);
    ctx.restore();
  }
  for (let i = 0; i < pageLines.length; i++) {
    const line = pageLines[i];
    const lineText = line.tokens?.map(t => t.value).join('') ?? '';
    const isSpeakerTag = s.layout === 'dialogue' && /^〔.+〕$/.test(lineText.trim());
    if (isSpeakerTag) {
      ctx.save();
      ctx.fillStyle = mixHex(s.paper, s.accent, .14);
      roundShareRect(ctx, g.x - 6, line.y - 3, Math.min(g.width, line.width + 20), bodySize + 8, 6);
      ctx.restore();
    }
    const lineColor = isSpeakerTag ? readable(s.accent, s.paper) : (isDirector && pageLines.length > 1 && i === pageLines.length - 1 ? punchInk : bodyInk);
    drawShareLine(ctx, line, isSpeakerTag ? g.x + 4 : g.x, line.y, bodyS, isSpeakerTag ? SHARE_FONTS.hei : bodyFamily, bodySize, bodyAlign, g.width, lineColor);
    const lastChar = line.tokens?.at(-1)?.value || '';
    if (isDirector && i === pageLines.length - 1 && bodyAlign === 'left' && !/[”’」』》]$/.test(lastChar) && line.width + bodySize * .75 < g.width) {
      ctx.save();
      ctx.font = `700 ${Math.round(bodySize * 1.1)}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = lineColor;
      ctx.globalAlpha = .78;
      ctx.fillText('”', g.x + (line.indent || 0) + line.width + 6, line.y - 2);
      ctx.restore();
    }
  }
  if (page === model.pages.length - 1 && model.commentLines?.length) {
    const cy = pageLines.length ? pageLines.at(-1).y + bodySize * bodyLead + 14 : model.top + 8;
    drawCommentBlock(ctx, model.commentLines, g.x, cy, g.width, model.commentSize, family, bodyInk, readable(s.accent, s.paper), s.paper, s);
  }
  const useG = ['dialogue', 'vogue', 'kinfolk', 'brutalist', 'broadsheet', 'filmstrip', 'lookbook', 'editorial', 'bauhaus', 'moonlit', 'polaroid', 'cinnabar', 'ticket', 'auroraglass', 'botanical', 'journal', 'archive', 'cat', 'butterfly', 'diary', 'starlight', 'chiikawa', 'christmas', 'berlin'].includes(s.layout);
  const footerOffset = isMoonlit ? 60 : isBauhaus ? 58 : isEditorial ? 46 : isDirector ? (s.ratio === 'landscape' ? 32 : 42) : ['vogue','kinfolk','broadsheet'].includes(s.layout) ? 58 : ['brutalist','filmstrip','lookbook'].includes(s.layout) ? 54 : s.layout==='botanical' ? 66 : ['cat','butterfly'].includes(s.layout) ? 64 : ['landscape','cinnabar'].includes(s.layout) ? 64 : ['polaroid','ticket','auroraglass','archive','diary'].includes(s.layout) ? 54 : isStar ? 46 : ['chiikawa','christmas'].includes(s.layout) ? 48 : isBerlin ? 50 : 45;
  const footerY=height-footerOffset-model.footerExtra;
  const footerX = isDirector ? 56 : useG ? g.x : s.marginX;
  const footerRight = useG ? (800-g.x-g.width) : s.marginX;
  const footerWidth = isDirector ? Math.max(120, g.x - 72) : 800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0)-(s.layout==='vogue'?64:0);
  const creditColor = isStar ? '#8fb7e8' : isMoonlit ? '#d8ba7e' : isBerlin ? bodyInk : isDirector ? mixHex(bodyInk, s.paper, .22) : s.accent;
  const creditAlign = ['kinfolk','broadsheet','botanical','paper','starlight','christmas','moonlit'].includes(s.layout) ? 'center' : 'left';
  if(s.layout==='notebook'){ctx.save();ctx.translate(0,footerY);ctx.rotate(-.012);}
  drawSmall(model.credit,footerX,s.layout==='notebook'?0:footerY,13,creditColor,Math.max(120,footerWidth),creditAlign);
  if(s.layout==='notebook')ctx.restore();
  if(s.showPage && s.layout!=='archive'){
    ctx.font='13px system-ui';ctx.fillStyle=isStar?'#9ec4f0':isMoonlit?'#d8ba7e':s.layout==='ticket'?s.accent:bodyInk;ctx.textAlign='right';
    const pageRightX = isDirector ? 800 - 44 : useG ? g.x + g.width : 800 - s.marginX;
    const pageY = isDirector ? 32 : s.layout==='notebook' ? s.marginY+44 : footerY;
    ctx.fillText(`${page+1} / ${model.pages.length}`,pageRightX,pageY);
    ctx.textAlign='left';
  }
  drawCardFrameOverlay(ctx, s, height);
  drawShareDecorations(ctx, { ...model, renderPage: page }, resources.decorationImages);
  drawUserStickers(ctx, s, height, page, model.pages.length, resources.userStickers, 'over');
  return {width:canvas.width,height:canvas.height};
}
