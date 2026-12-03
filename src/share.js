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
const artLayouts = new Set(['forestquote', 'inkletter', 'redposter', 'bookspread']);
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
const chapterInOrnament = layout => ['journal', 'archive', 'cat', 'diary', 'starlight', 'chiikawa', 'christmas', 'manuscript', 'berlin', 'avant', 'oilquote'].includes(layout);
const midInterludeHeight = layout => layout === 'chiikawa' ? 164 : layout === 'christmas' ? 186 : 0;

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
    // 笔迹手稿（agosto 复刻）：微皱白纸 + 紧致黑体正文 + 随性黑笔圈画、箭头、涂黑与左下交叉墨迹
    manuscript: { x: x + 36, width: width - 72, titleX: 400, titleWidth: width - 80, titleY: s.marginY + 16, titleSize: 62, titleAlign: 'center', titleFont: SHARE_FONTS.kai, gap: 46, footer: 108 },
    // 柏林红笺（LETTER FROM Berlin 复刻）：满版纹理正红 + 顶部犀利黑字 + 左下巨型叠排黑体书名 + ↗ 底注
    berlin: { x: x + 10, width: width - 20, titleX: x + 10, titleWidth: width - 190, titleY: s.marginY + 40, titleSize: 56, titleAlign: 'left', titleFont: SHARE_FONTS.hei, gap: 48, footer: 256 },
    // 杂志跨页（Money is Like Oxygen 复刻）：新闻纸底 + 顶部巨型粗黑标题碰撞空心描边大字 + 紧致正文
    avant: { x: x + 10, width: width - 20, titleX: 400, titleWidth: width - 20, titleY: s.marginY + 6, titleSize: 74, titleAlign: 'center', titleFont: SHARE_FONTS.hei, gap: 186, footer: 84 },
    // 油画金句（Macbeth 复刻）：古典暗调油画质感 + 居中超大纯白衬线正文 + 底部紧致居中书名
    oilquote: { x: x + 4, width: width - 8, titleX: 400, titleWidth: width - 40, titleY: s.marginY + 40, titleSize: 24, titleAlign: 'center', titleFont: SHARE_FONTS.hei, gap: 44, footer: 168 },
    diary: { x: x + 14, width: width - 28, titleX: x + 14, titleWidth: width - 28, titleY: s.marginY + 114, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 46, footer: 98 },
    // 蓝梦兔影：顶部星尘兔影视觉区 + 中部居中白字正文 + 底部书名落款（参考梦幻深蓝书签）
    starlight: { x: x + 16, width: width - 32, titleX: 400, titleWidth: width - 48, titleY: s.marginY + 40, titleSize: 24, titleAlign: 'center', titleFont: SHARE_FONTS.song, gap: 44, footer: 162 },
    // 吉伊小可爱：顶部小可爱挥手 + 上半正文 + 中段吉伊伙伴插画带 + 下半正文
    chiikawa: { x: x + 16, width: width - 32, titleX: x + 136, titleWidth: width - 250, titleY: s.marginY + 52, titleSize: 34, titleAlign: 'left', titleFont: SHARE_FONTS.kai, gap: 58, footer: 164 },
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
  if (artLayouts.has(s.layout)) return prepareArtShare(ctx, s, content, people, family, { body, title, name, credit, metaPeople });
  const titleLetter = s.layout === 'avant' ? 4 : s.layout === 'butterfly' ? 2 : s.layout === 'starlight' ? 2 : 1;
  const titleLines = title.length ? wrapShareTokens(ctx, title, g.titleWidth, { ...s, leading: 1.42, letter: titleLetter, paragraph: 0 }, g.titleFont, g.titleSize, 0) : [];
  const metadata = [s.showChapter && !chapterInOrnament(s.layout) ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  const metaY = titleLines.length ? g.titleY + titleLines.length * g.titleSize * 1.42 + 12 : g.titleY;
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaLines = metaTokens.length ? wrapShareTokens(ctx,metaTokens,g.width,{...s,letter:0,paragraph:0},family,16,0) : [];
  const nameY = metaY + metaLines.length * 24 + (metaLines.length ? 8 : 0);
  const nameLines = name.length ? wrapShareTokens(ctx,name,g.width-(hasAvatar?40:0),{...s,letter:0,paragraph:0},family,18,0) : [];
  const headerEnd = nameY + Math.max(nameLines.length*27,hasAvatar?32:0) + (name.length||hasAvatar?12:0);
  const minTop = s.layout === 'cinema' ? s.marginY + 304 : s.layout === 'starlight' ? 388 : s.layout === 'christmas' ? s.marginY + 132 : s.layout === 'avant' ? s.marginY + 344 : s.layout === 'oilquote' ? 170 : s.layout === 'berlin' ? s.marginY + 48 : 0;
  const top = ['starlight', 'oilquote', 'berlin'].includes(s.layout) ? minTop : Math.max(headerEnd + g.gap, minTop);
  const bodyIndent = ['starlight', 'oilquote', 'manuscript', 'berlin', 'avant'].includes(s.layout) ? 0 : s.indent;
  const bodySize = s.layout === 'oilquote' ? Math.min(46, s.size + 10) : s.layout === 'manuscript' ? Math.max(22, s.size - 2) : s.size;
  const bodyLead = s.layout === 'manuscript' ? 1.48 : s.layout === 'avant' ? 1.56 : s.layout === 'oilquote' ? 1.52 : s.leading;
  const bodyFamily = s.layout === 'manuscript' ? SHARE_FONTS.hei : s.layout === 'berlin' ? SHARE_FONTS.kai : family;
  const lines = wrapShareTokens(ctx, body, g.width, { ...s, size: bodySize, leading: bodyLead }, bodyFamily, bodySize, bodyIndent);
  const interludeH = midInterludeHeight(s.layout);
  const scale = s.quality >= 1.5 ? 2 : 1;
  const safeHeight = Math.floor(Math.min(4096 / scale, 8_000_000 / (800 * scale * scale)));
  const total = lines.reduce((n, line) => n + line.advance, 0) + interludeH;
  const desired = s.ratio === 'landscape' ? 533 : s.ratio === 'square' ? 800 : s.ratio === 'poster' ? Math.round(800 * 16 / 9) : 1067;
  const useG = ['journal', 'archive', 'cat', 'butterfly', 'diary', 'starlight', 'chiikawa', 'christmas', 'manuscript', 'berlin', 'avant', 'oilquote'].includes(s.layout);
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

// 四款艺术书签单独计算文字区；缩略图、预览与 PNG 使用同一模型。
function prepareArtShare(ctx, s, content, people, family, tokens) {
  const { body, title, name, credit, metaPeople } = tokens;
  const oil = s.layout === 'forestquote', manuscript = s.layout === 'inkletter', berlin = s.layout === 'redposter';
  const inset = Math.max(38, Math.min(100, s.marginX * .65));
  const x = oil ? inset : manuscript ? 102 + (s.marginX - 70) * .5 : berlin ? 370 + (s.marginX - 70) * .35 : 434 + (s.marginX - 70) * .3;
  const width = oil ? 800 - x * 2 : manuscript ? 800 - x * 2 : 772 - x;
  const bodySize = oil ? s.size + 16 : s.size;
  const bodyFamily = s.font === 'song' && !oil ? SHARE_FONTS.hei : family;
  const titleSize = oil ? 22 : manuscript ? 66 : berlin ? 42 : 36;
  const titleFamily = manuscript ? `"Snell Roundhand", "Baskerville", ${SHARE_FONTS.kai}` : berlin || oil ? SHARE_FONTS.song : `Impact, "Arial Narrow", ${SHARE_FONTS.hei}`;
  const titleLines = title.length ? wrapShareTokens(ctx, title, width, { ...s, letter: 0, leading: 1.18, paragraph: 0 }, titleFamily, titleSize, 0) : [];
  const metadata = [s.showChapter ? `第 ${content.chapter} 章` : '', s.showTime ? content.time : ''].filter(Boolean).join(' · ');
  const metaTokens = privateTokens(metadata, metaPeople, true);
  const small = (values, size, w = width) => values.length ? wrapShareTokens(ctx, values, w, { ...s, letter: 0, leading: 1.5, paragraph: 0 }, family, size, 0) : [];
  const hasAvatar = Boolean(content.avatar && (content.role === 'user' ? s.showUserAvatar : s.showCharAvatar));
  const metaLines = small(metaTokens, 12), nameLines = small(name, 15, width - (hasAvatar ? 38 : 0)), creditLines = small(credit, 11, width - (s.showPage ? 65 : 0));
  const titleH = titleLines.length * titleSize * 1.18;
  const metaH = metaLines.length * 18;
  const nameH = Math.max(nameLines.length * 22.5, hasAvatar ? 28 : 0);
  const creditH = Math.max(creditLines.length * 16.5, s.showPage ? 16.5 : 0);
  const headerH = titleH + metaH + nameH;
  const titleY = s.marginY + (manuscript ? 26 : 0);
  const top = oil || berlin ? s.marginY + 16 : titleY + headerH + (manuscript ? 44 : 100);
  const footerSpace = oil ? headerH + creditH + 84 : berlin ? headerH + creditH + 178 : creditH + (manuscript ? 100 : 62);
  const lines = wrapShareTokens(ctx, body, width, { ...s, size: bodySize }, bodyFamily, bodySize, 0);
  const total = lines.reduce((n, line) => n + line.advance, 0);
  const scale = s.quality >= 1.5 ? 2 : 1;
  const safeHeight = Math.floor(Math.min(4096 / scale, 8_000_000 / (800 * scale * scale)));
  const desired = s.ratio === 'landscape' ? 533 : s.ratio === 'square' ? 800 : s.ratio === 'poster' ? 1422 : 1067;
  const needed = Math.max(manuscript ? 900 : 650, Math.ceil(top + total + footerSpace));
  const height = s.ratio === 'long' ? Math.min(needed, safeHeight) : desired;
  const capacity = height - top - footerSpace;
  if (capacity < bodySize * s.leading) throw new Error('标题或页边距占用过多，请缩短标题、减小留白或选择较长画幅。');
  const pages = []; let page = [], used = 0;
  for (const line of lines) {
    if (page.length && used + bodySize * s.leading > capacity) { pages.push(page); page = []; used = 0; }
    page.push({ ...line, y: top + used }); used += line.advance;
  }
  if (page.length) pages.push(page);
  // 油画金句在可用区域内垂直居中，落款始终独占底部空间。
  if (oil) for (const pg of pages) {
    const blockH = pg.length ? pg.at(-1).y - top + bodySize * s.leading : 0;
    const shift = Math.max(0, (capacity - blockH) / 2);
    for (const line of pg) line.y += shift;
  }
  return { s, g: { x, width, titleSize, titleFont: titleFamily }, height, top, family, bodyFamily, bodySize,
    titleY, titleH, headerH, footerSpace, creditH, titleLines, metaLines, nameLines, creditLines, hasAvatar,
    pages, content, overflow: s.ratio === 'long' && needed > safeHeight,
    findings: privacyFindings([body, title, name, metaTokens, credit], people) };
}

function renderArtShare(canvas, model, page, resources, scale) {
  const { s, g, height, bodyFamily, bodySize } = model;
  if (800 * height * scale * scale > 8_000_000 || height * scale > 4096) throw new Error('图片超过设备安全尺寸，请使用分页图。');
  canvas.width = Math.round(800 * scale); canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.textBaseline = 'top';
  const oil = s.layout === 'forestquote', manuscript = s.layout === 'inkletter', berlin = s.layout === 'redposter';
  const ink = oil ? '#fffdf5' : readable(s.ink, s.paper);
  const lines = model.pages[page] || [];
  const text = (rows, x, y, size, font, align = 'left', width = g.width, color = ink, leading = 1.5) => {
    for (let i = 0; i < rows.length; i++) drawShareLine(ctx, rows[i], x, y + i * size * leading, { ...s, letter: 0, lineStyle: 'none' }, font, size, align, width, color);
  };
  const photo = (img, x, y, w, h, monochrome = false) => {
    if (!img) return;
    const custom = img === resources.background;
    ctx.save();
    ctx.filter = `${monochrome ? 'grayscale(1)' : ''} ${custom ? `blur(${s.blur}px)` : ''}`.trim() || 'none';
    if (custom) ctx.globalAlpha = s.bgOpacity * (1 - s.fade);
    sharePhoto(ctx, img, x, y, w, h, custom ? s.fit : 'cover', s.posX, s.posY); ctx.restore();
    if (custom) { ctx.save(); ctx.fillStyle = s.overlay; ctx.globalAlpha = s.overlayOpacity; ctx.fillRect(x, y, w, h); ctx.restore(); }
  };
  const grain = (x, y, w, h, color, alpha) => {
    ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha;
    for (let yy = y; yy < y + h; yy += 4) for (let xx = x + (yy * 7 % 11); xx < x + w; xx += 13) ctx.fillRect(xx, yy, .8, .8);
    ctx.restore();
  };
  const titleY = oil || berlin ? height - model.footerSpace + (berlin ? 126 : 22) : model.titleY;
  if (oil) {
    ctx.fillStyle = '#25291a'; ctx.fillRect(0, 0, 800, height);
    photo(resources.art, 0, 0, 800, height);
    if (resources.background) drawShareBackground(ctx, { ...s, paper: '#25291a' }, height, resources.background);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(8,12,5,.12)'); shade.addColorStop(.5, 'rgba(8,12,5,.24)'); shade.addColorStop(1, 'rgba(8,12,5,.6)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, 800, height);
    grain(0, 0, 800, height, '#e3d8aa', .055);
  } else if (manuscript) {
    ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, 800, height);
    ctx.fillStyle = s.paper; ctx.fillRect(34, 24, 732, height - 48);
    const paper = resources.background || resources.art;
    if (paper) { ctx.save(); ctx.globalAlpha = resources.background ? 1 : .85; photo(paper, 34, 24, 732, height - 48); ctx.restore(); }
    grain(34, 24, 732, height - 48, ink, .05);
    ctx.save(); ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineWidth = 1.4;
    if (model.titleLines.length) {
      ctx.beginPath(); ctx.moveTo(330, model.titleY + 22); ctx.quadraticCurveTo(480, model.titleY + 11, 660, model.titleY + 15); ctx.stroke();
    }
    ctx.globalAlpha = .6; ctx.beginPath(); ctx.moveTo(g.x + 20, model.top - 12); ctx.lineTo(640, height - 128); ctx.stroke();
    ctx.globalAlpha = .85;
    // 批注落在行边或行间，粗墨笔只画在页脚，不遮住摘录。
    if (lines[1]) {
      const y = lines[1].y + bodySize / 2;
      ctx.beginPath(); ctx.moveTo(g.x - 50, y); ctx.lineTo(g.x - 10, y); ctx.lineTo(g.x - 20, y - 5); ctx.moveTo(g.x - 10, y); ctx.lineTo(g.x - 20, y + 5); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(g.x + Math.min(180, lines[1].width / 2), y, Math.min(88, lines[1].width / 2 + 7), bodySize * .65, -.035, 0, Math.PI * 2); ctx.stroke();
    }
    if (lines[3]) shareRule(ctx, g.x + 20, lines[3].y + bodySize + 5, Math.min(250, lines[3].width), ink, .8, 1.2);
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(34, height - 42); ctx.lineTo(330, height - 51); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(155, height - 24); ctx.lineTo(180, height - 105); ctx.lineTo(173, height - 26); ctx.stroke();
    ctx.restore();
  } else if (berlin) {
    ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, 800, height);
    const rx = 38, rw = 198, rh = Math.min(286, height * .46), ry = height - rh - 46;
    ctx.fillStyle = '#7e0807'; ctx.fillRect(rx + 14, ry - 10, rw, rh);
    ctx.fillStyle = '#c5120d'; ctx.fillRect(rx, ry, rw, rh);
    grain(rx, ry, rw, rh, '#100505', .24);
    shareRule(ctx, rx + 14, ry + 30, rw - 28, '#170606', .65);
    if (s.showCredit) { ctx.fillStyle = '#160706'; ctx.font = '9px system-ui'; ctx.fillText('L E T T E R   F R O M', rx + 15, ry + 48); }
    // 小红笺只复用已脱敏的标题；正文完整排在右侧白色海报。
    const miniSize = 21;
    const miniTitle = wrapShareTokens(ctx, model.titleLines.flatMap(l => l.tokens), rw - 28, { ...s, letter: 0, leading: 1.2, paragraph: 0 }, SHARE_FONTS.song, miniSize, 0).slice(0, 4);
    text(miniTitle, rx + 14, ry + rh - Math.max(50, miniTitle.length * miniSize * 1.2) - 15, miniSize, SHARE_FONTS.song, 'left', rw - 28, '#120706', 1.2);
    ctx.fillStyle = s.paper; ctx.fillRect(324, 24, 452, height - 48);
    grain(324, 24, 452, height - 48, ink, .065);
    photo(resources.background || resources.art, g.x + g.width / 2 - 42, titleY - 110, 84, 96, true);
    ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = .38; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.ellipse(550, titleY + 22, 202, 69, -.16, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  } else {
    ctx.fillStyle = '#080808'; ctx.fillRect(0, 0, 800, height);
    photo(resources.background || resources.art, 24, 24, 376, height - 48, true);
    ctx.fillStyle = s.paper; ctx.fillRect(400, 24, 376, height - 48);
    grain(400, 24, 376, height - 48, ink, .1);
    if (s.showChapter) {
      ctx.font = '900 78px Impact, "Arial Narrow", sans-serif'; ctx.fillStyle = '#0b0b0b';
      ctx.fillText(String(model.content.chapter).padStart(2, '0'), 40, 34);
    }
    // 左页书名采用书法式斜排，右页标题下重复空心字，保持双页构图。
    if (model.titleLines.length) {
      ctx.save(); ctx.translate(55, height - 190); ctx.rotate(-.2);
      const leftTitle = wrapShareTokens(ctx, model.titleLines.flatMap(l => l.tokens), 300, { ...s, letter: 0, leading: 1.2, paragraph: 0 }, SHARE_FONTS.kai, 48, 0);
      text(leftTitle.slice(0, 2), 0, 0, 48, SHARE_FONTS.kai, 'left', 300, '#e9e7d9', 1.2); ctx.restore();
      const outlineY = model.top - 86;
      ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = .5; ctx.lineWidth = .65;
      const row = model.titleLines[0]; let xx = g.x;
      ctx.font = `${g.titleSize}px ${g.titleFont}`;
      for (const token of row.tokens) {
        if (token.mask) drawShareMask(ctx, token, xx, outlineY, g.titleSize, s);
        else ctx.strokeText(token.value, xx, outlineY);
        xx += token.width;
      }
      ctx.beginPath(); ctx.moveTo(g.x, outlineY + 65); ctx.bezierCurveTo(g.x + 50, outlineY + 6, 650, outlineY + 95, 759, outlineY + 36); ctx.stroke(); ctx.restore();
    }
  }
  const align = oil || berlin || manuscript ? 'center' : 'left';
  text(model.titleLines, g.x, titleY, g.titleSize, g.titleFont, align, g.width, ink, 1.18);
  let metaY = titleY + model.titleH + 5;
  text(model.metaLines, g.x, metaY, 12, model.family, align); metaY += model.metaLines.length * 18;
  let nameX = g.x;
  if (model.hasAvatar && resources.avatar) {
    ctx.save(); ctx.beginPath(); ctx.arc(nameX + 14, metaY + 14, 14, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(resources.avatar, nameX, metaY, 28, 28); ctx.restore(); nameX += 38;
  }
  text(model.nameLines, nameX, metaY, 15, model.family, model.hasAvatar ? 'left' : align, g.width - (nameX - g.x));
  if (oil) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1; }
  for (const line of lines) drawShareLine(ctx, line, g.x, line.y, s, bodyFamily, bodySize, oil || berlin ? 'center' : s.align, g.width, ink);
  if (oil) ctx.restore();
  const footerY = height - model.creditH - (manuscript ? 70 : 34);
  text(model.creditLines, g.x, footerY, 11, model.family, manuscript ? 'right' : oil ? 'center' : 'left', g.width - (s.showPage ? 65 : 0), oil ? '#e1d9c2' : ink);
  if (s.showPage) {
    ctx.font = '11px system-ui'; ctx.fillStyle = ink; ctx.textAlign = 'right';
    ctx.fillText(`${page + 1} / ${model.pages.length}`, g.x + g.width, footerY); ctx.textAlign = 'left';
  }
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
  } else if (s.layout === 'manuscript') {
    // 笔迹手稿（agosto 忠实复刻）：微皱冷白纸 + 标题贯穿黑笔划痕 + 真实贴合正文的圆圈、箭头、方框与粗墨涂黑块
    const paperTint = isDarkSurface(s.paper) ? s.paper : '#ecebe8';
    const ink = isDarkSurface(s.paper) ? s.ink : '#111111';
    ctx.fillStyle = paperTint; ctx.fillRect(0, 0, 800, height);
    // 真实纸张揉皱折痕明暗
    ctx.save();
    for (const [x0, y0, x1, y1, a] of [[0, 0, 800, 380, .055], [800, 120, 60, height, .05], [0, height - 340, 800, height - 120, .05], [220, 0, 520, height, .03]]) {
      const cg = ctx.createLinearGradient(x0, y0, x1, y1);
      cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(.48, `rgba(0,0,0,${a})`); cg.addColorStop(.52, 'rgba(255,255,255,.04)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg; ctx.fillRect(0, 0, 800, height);
    }
    ctx.strokeStyle = ink; ctx.lineCap = 'round';
    // 标题贯穿长横笔锋与底线
    ctx.globalAlpha = .9; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(230, g.titleY + 24); ctx.quadraticCurveTo(440, g.titleY + 17, 650, g.titleY + 12); ctx.stroke();
    ctx.globalAlpha = .72; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(196, g.titleY + g.titleSize + 14); ctx.quadraticCurveTo(400, g.titleY + g.titleSize + 10, 588, g.titleY + g.titleSize + 7); ctx.stroke();
    // 贯穿全页的细钢笔斜线
    ctx.globalAlpha = .35; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(310, top - 14); ctx.lineTo(626, height - 96); ctx.stroke();
    // 贴合实际正文行的手绘批注（箭头、圆圈、粗黑涂抹条、方框）
    const pgLines = model.pages[model.renderPage ?? 0] ?? [];
    if (pgLines[0]) {
      const y0 = pgLines[0].y + Math.max(22, s.size - 2) + 4;
      ctx.globalAlpha = .82; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(g.x + 110, y0); ctx.lineTo(g.x + 250, y0 - 1); ctx.stroke();
    }
    if (pgLines[1]) {
      const ay = pgLines[1].y + 14;
      ctx.globalAlpha = .88; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(g.x - 46, ay); ctx.lineTo(g.x - 10, ay); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g.x - 19, ay - 6); ctx.lineTo(g.x - 9, ay); ctx.lineTo(g.x - 19, ay + 6); ctx.stroke();
      // 粗手绘椭圆圈住词组
      ctx.globalAlpha = .78; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.ellipse(g.x + 168, ay, 66, 19, -.04, 0, Math.PI * 2); ctx.stroke();
    }
    if (pgLines[2]) {
      // 粗黑记号笔反复涂抹横杠
      const sy = pgLines[2].y + Math.max(22, s.size - 2) + 10;
      ctx.globalAlpha = .92; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(g.x - 10, sy); ctx.quadraticCurveTo(g.x + 110, sy + 2, g.x + 230, sy - 4); ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(g.x + 20, sy + 4); ctx.lineTo(g.x + 195, sy - 1); ctx.stroke();
    }
    // 段落间手绘长底括号（复刻 agosto 原图）
    if (pgLines.length >= 4) {
      const by = pgLines[3].y + Math.max(22, s.size - 2) + 18;
      ctx.globalAlpha = .68; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(g.x - 14, by - 12); ctx.lineTo(g.x - 14, by); ctx.quadraticCurveTo(400, by + 6, g.x + g.width + 12, by - 4); ctx.lineTo(g.x + g.width + 12, by - 16); ctx.stroke();
    }
    if (pgLines[pgLines.length - 1]) {
      const ly = pgLines[pgLines.length - 1].y;
      ctx.globalAlpha = .72; ctx.lineWidth = 1.4;
      ctx.strokeRect(g.x + 76, ly - 2, 92, Math.max(22, s.size - 2) + 8);
    }
    // 左下角标志性粗墨交叉划痕
    ctx.globalAlpha = .94; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, footerHeight - 28); ctx.quadraticCurveTo(180, footerHeight - 31, 340, footerHeight - 35); ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(138, footerHeight - 6); ctx.lineTo(174, footerHeight - 82); ctx.lineTo(162, footerHeight - 4); ctx.stroke();
    ctx.restore();
  } else if (s.layout === 'berlin') {
    // 柏林红笺（LETTER FROM Berlin 忠实复刻）：高饱和正红纹理卡 + 极简黑字 + 右中黑白照片小画框 + 左下巨型叠排黑体书名
    const red = '#be110b', ink = '#100c0c';
    ctx.fillStyle = red; ctx.fillRect(0, 0, 800, height);
    // 细腻横向压纹卡纸纹理
    ctx.save(); ctx.fillStyle = '#000000'; ctx.globalAlpha = .045;
    for (let yy = 0; yy < height; yy += 3) ctx.fillRect(0, yy, 800, 1);
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .024;
    for (let yy = 1; yy < height; yy += 6) ctx.fillRect(0, yy, 800, 1);
    // 右侧标志性复古极简黑白小画框（带微缩胶片人像/拱门构图，呼应 Berlin 红卡右侧贴图）
    const px = 800 - g.x - 132, py = height - 304, pw = 132, ph = 160;
    ctx.globalAlpha = .96; ctx.fillStyle = '#d8d2cc'; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = '#252120'; ctx.fillRect(px + 6, py + 6, pw - 12, ph - 12);
    // 微缩胶片风景与拱门光影
    const pg = ctx.createLinearGradient(px + 6, py + 6, px + 6, py + ph - 6);
    pg.addColorStop(0, '#5a5654'); pg.addColorStop(.55, '#302c2b'); pg.addColorStop(1, '#181515');
    ctx.fillStyle = pg; ctx.fillRect(px + 6, py + 6, pw - 12, ph - 12);
    ctx.fillStyle = '#e5ded8'; ctx.globalAlpha = .22;
    ctx.beginPath(); ctx.arc(px + pw / 2, py + 64, 34, Math.PI, 0); ctx.lineTo(px + pw / 2 + 34, py + ph - 6); ctx.lineTo(px + pw / 2 - 34, py + ph - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141111'; ctx.globalAlpha = .72;
    ctx.beginPath(); ctx.arc(px + pw / 2, py + 82, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px + pw / 2, py + 122, 22, 28, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f2eae4'; ctx.globalAlpha = .9; ctx.font = '700 18px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(`N°${chapterPad}`, px + pw / 2, py + 20);
    // 左下巨型书名上方极细英文眉标
    ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.globalAlpha = .9;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('LETTER FROM', g.x, height - 224);
    ctx.font = '11px system-ui, sans-serif'; ctx.globalAlpha = .74;
    ctx.fillText('↗  COLLECTED STORIES', g.x, footerHeight - 72);
    ctx.restore();
  } else if (s.layout === 'avant') {
    // 杂志跨页（Money is Like Oxygen 忠实复刻）：粗颗粒旧新闻纸 + 顶部有机墨线 + 满幅巨型实心粗黑大字 + 零遮挡高耸空心描边大字 + 极简粗黑期号
    const bg = isDarkSurface(s.paper) ? s.paper : '#eae6dc';
    const ink = isDarkSurface(s.paper) ? s.ink : '#111111';
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 800, height);
    // 明显的新闻纸复古颗粒感
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .04;
    for (let yy = 4; yy < height; yy += 6) for (let xx = (yy * 7 % 19) + 4; xx < 800; xx += 19) ctx.fillRect(xx, yy, 1.1, 1.1);
    // 顶部边缘杂志有机手绘装饰线（呼应 Oxygen 顶部手绘线条）
    ctx.strokeStyle = ink; ctx.globalAlpha = .52; ctx.lineWidth = 1.2;
    for (const [ox, oy, rx, ry, rot] of [[190, 12, 16, 32, .25], [248, 8, 12, 26, -.2], [560, 10, 14, 28, .18], [678, 14, 15, 30, -.22], [732, 8, 11, 24, .12]]) {
      ctx.beginPath(); ctx.ellipse(ox, oy, rx, ry, rot, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    // 左上角超粗杂志大期号
    ctx.save(); ctx.fillStyle = ink; ctx.globalAlpha = .95;
    ctx.font = '900 66px system-ui, sans-serif';
    ctx.fillText(chapterPad, g.x - 6, s.marginY - 8);
    ctx.restore();
    // 顶部碰撞叠压的巨型高耸空心描边字（严格收在正文 minTop 之上，绝不遮挡正文！）
    ctx.save();
    ctx.translate(400, s.marginY + 86); ctx.scale(.86, 1.32);
    ctx.strokeStyle = ink; ctx.globalAlpha = .62; ctx.lineWidth = 1.35;
    ctx.font = `700 78px ${SHARE_FONTS.hei}`; ctx.textAlign = 'center';
    if (ctx.strokeText) {
      ctx.strokeText('LITERARY', 0, 0);
      ctx.strokeText('FRAGMENT', 0, 68);
    }
    ctx.restore();
    // 穿过空心大字的手绘流体丝带细线
    ctx.save(); ctx.strokeStyle = ink; ctx.globalAlpha = .55; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(g.x + 20, s.marginY + 236);
    ctx.bezierCurveTo(220, s.marginY + 196, 360, s.marginY + 264, 530, s.marginY + 220);
    ctx.bezierCurveTo(640, s.marginY + 194, 710, s.marginY + 246, 800 - g.x - 16, s.marginY + 226);
    ctx.stroke();
    ctx.globalAlpha = .34; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(g.x + 48, s.marginY + 250);
    ctx.bezierCurveTo(250, s.marginY + 216, 400, s.marginY + 276, 560, s.marginY + 232);
    ctx.bezierCurveTo(650, s.marginY + 208, 700, s.marginY + 252, 800 - g.x - 28, s.marginY + 238);
    ctx.stroke(); ctx.restore();
    shareRule(ctx, g.x, footerHeight - 66, g.width, ink, .48, 1.2);
  } else if (s.layout === 'oilquote') {
    // 油画金句（Macbeth 忠实复刻）：高饱和巴洛克暗金苔绿油画明暗质感 + 植物花叶笔触层次 + 居中大号纯白衬线正文
    ctx.fillStyle = '#14190e'; ctx.fillRect(0, 0, 800, height);
    const artImg = resources.background || resources.scene;
    if (artImg) {
      ctx.save(); ctx.globalAlpha = .92;
      sharePhoto(ctx, artImg, 0, 0, 800, height, 'cover', s.posX, s.posY);
      ctx.restore();
    }
    // 巴洛克伦勃朗暖金/橄榄绿/焦赭色油画罩染（保留清晰明暗与暖色层次，不再压死成纯黑）
    ctx.save();
    ctx.fillStyle = '#1b1d10'; ctx.globalAlpha = artImg ? .32 : .2;
    ctx.fillRect(0, 0, 800, height);
    for (const [gx, gy, gr, c0, c1] of [
      [160, 140, 420, 'rgba(186,134,58,.42)', 'rgba(20,24,14,0)'],
      [640, 260, 380, 'rgba(132,144,68,.36)', 'rgba(20,24,14,0)'],
      [400, height * .56, 360, 'rgba(176,138,76,.26)', 'rgba(20,24,14,0)'],
      [140, height - 150, 340, 'rgba(92,108,48,.36)', 'rgba(20,24,14,0)'],
      [660, height - 130, 360, 'rgba(184,96,42,.38)', 'rgba(20,24,14,0)'],
    ]) {
      const rg = ctx.createRadialGradient(gx, gy, 12, gx, gy, gr);
      rg.addColorStop(0, c0); rg.addColorStop(1, c1);
      ctx.fillStyle = rg; ctx.fillRect(0, 0, 800, height);
    }
    // 四角与底部柔和油画光影笔触晕染（用柔边径向罩染替代生硬几何椭圆，自然融入实景油画底图）
    for (const [gx, gy, gr, c0] of [
      [84, 96, 175, 'rgba(96,112,52,.28)'], [150, 62, 165, 'rgba(156,104,48,.24)'],
      [712, 108, 185, 'rgba(108,124,58,.28)'], [96, height - 110, 195, 'rgba(84,102,44,.32)'],
      [690, height - 104, 210, 'rgba(164,96,46,.32)'], [520, height - 72, 160, 'rgba(138,112,52,.24)'],
    ]) {
      const bg = ctx.createRadialGradient(gx, gy, 8, gx, gy, gr);
      bg.addColorStop(0, c0); bg.addColorStop(1, 'rgba(20,24,14,0)');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 800, height);
    }
    // 前景微亮金黄/暖白小花星点（Macbeth 底部油画草丛微光）
    for (const [fx, fy, fr, fc] of [[112, height - 88, 2.8, '#e8d08e'], [148, height - 64, 2.2, '#d4864a'], [226, height - 56, 2.4, '#e2cc8a'], [582, height - 72, 2.8, '#d98c4a'], [664, height - 86, 3.0, '#ead496'], [708, height - 114, 2.4, '#c8723e'], [742, height - 68, 2.6, '#e5cf8e']]) {
      ctx.fillStyle = fc; ctx.globalAlpha = .58;
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
    }
    // 细腻油画布织纹 + 柔润暗角
    ctx.fillStyle = '#f6ecd4'; ctx.globalAlpha = .03;
    for (let yy = 0; yy < height; yy += 4) ctx.fillRect(0, yy, 800, 1);
    for (let xx = 0; xx < 800; xx += 6) ctx.fillRect(xx, 0, 1, height);
    const vig = ctx.createRadialGradient(400, height * .45, 190, 400, height * .45, Math.max(540, height * .72));
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(6,8,4,.62)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, 800, height);
    ctx.restore();
    // 底部书名上方古典小徽章
    const pgLines = model.pages[model.renderPage ?? 0] ?? [];
    const bSize = Math.min(46, s.size + 10);
    const endY = pgLines.length ? pgLines.at(-1).y + bSize * 1.52 : model.top + 80;
    const badgeY = Math.min(height - 156, endY + 24);
    ctx.save(); ctx.fillStyle = '#d9bc82'; ctx.globalAlpha = .92;
    ctx.beginPath(); ctx.arc(400, badgeY, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#faf5ea'; ctx.globalAlpha = .58; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(400, badgeY, 10.5, 0, Math.PI * 2); ctx.stroke();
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
  if (artLayouts.has(model.s.layout)) return renderArtShare(canvas, model, page, resources, scale);
  const {s,g,height,family}=model;
  if(800*height*scale*scale>8_000_000 || height*scale>4096)throw new Error('图片超过设备安全尺寸，请使用分页图。');
  canvas.width=Math.round(800*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.textBaseline='top';
  drawShareBackground(ctx,s,height,resources.background);shareOrnaments(ctx,{...model,renderPage:page},resources);
  const isStar = s.layout === 'starlight';
  const isOil = s.layout === 'oilquote';
  const isBerlin = s.layout === 'berlin';
  const isBottomTitle = isStar || isOil || isBerlin;
  const titleInk = s.layout==='cinema' ? readable(s.paper,shareCinemaColor(s)) : s.layout==='christmas' ? '#f9edd3' : isStar ? '#d6e9ff' : isOil ? '#faf6ee' : isBerlin ? '#100c0c' : ['manuscript','avant'].includes(s.layout) ? (isDarkSurface(s.paper)?s.ink:'#111111') : readable(s.ink,s.paper);
  const centeredMeta = ['paper', 'starlight', 'christmas', 'manuscript', 'berlin', 'avant', 'oilquote'].includes(s.layout);
  const pageLines = model.pages[page] ?? [];
  const bodySize = isOil ? Math.min(46, s.size + 10) : s.layout === 'manuscript' ? Math.max(22, s.size - 2) : s.size;
  const bodyLead = s.layout === 'manuscript' ? 1.48 : s.layout === 'avant' ? 1.56 : isOil ? 1.52 : s.leading;
  const bodyFamily = s.layout === 'manuscript' ? SHARE_FONTS.hei : isBerlin ? SHARE_FONTS.kai : family;
  const lastBodyY = pageLines.length ? pageLines.at(-1).y + bodySize * bodyLead : model.top + 80;
  const titleBaseY = isBerlin ? height - 196 : isBottomTitle ? Math.min(height - 134, lastBodyY + (isOil ? 44 : 34)) : g.titleY;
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
  const actualMetaY = isBottomTitle ? titleBaseY + model.titleLines.length * g.titleSize * 1.42 + 6 : model.metaY;
  drawSmall(model.metaTokens,metaX,actualMetaY,14,titleInk,metaW,centeredMeta?'center':'left');
  let nameX = ['archive', 'cat', 'butterfly', 'diary', 'chiikawa'].includes(s.layout) ? g.titleX : g.x;
  const actualNameY = isBottomTitle ? actualMetaY + (model.metaTokens.length ? 22 : 4) : model.nameY;
  if(model.hasAvatar && resources.avatar){ctx.save();ctx.beginPath();ctx.arc(nameX+14,actualNameY+14,14,0,Math.PI*2);ctx.clip();ctx.drawImage(resources.avatar,nameX,actualNameY,28,28);ctx.restore();nameX+=40;}
  drawSmall(model.name,nameX,actualNameY+4,16,titleInk,g.width-(nameX-g.x),centeredMeta&&!model.hasAvatar?'center':'left');
  const bodyInk = isStar ? '#f2f7ff' : isOil ? '#faf6ee' : isBerlin ? '#100c0c' : ['manuscript','avant'].includes(s.layout) ? (isDarkSurface(s.paper)?s.ink:'#121212') : readable(s.ink,s.paper);
  const bodyAlign = (isStar || isOil) ? 'center' : s.layout === 'avant' ? 'justify' : s.align;
  const bodyS = isStar ? { ...s, lineColor: '#8ecaff' } : isOil ? { ...s, lineColor: '#d4b47c' } : isBerlin ? { ...s, lineColor: '#100c0c' } : s;
  if (isOil) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 3; }
  for(const line of pageLines)drawShareLine(ctx,line,g.x,line.y,bodyS,bodyFamily,bodySize,bodyAlign,g.width,bodyInk);
  if (isOil) ctx.restore();
  const useG = ['journal', 'archive', 'cat', 'butterfly', 'diary', 'starlight', 'chiikawa', 'christmas', 'manuscript', 'berlin', 'avant', 'oilquote'].includes(s.layout);
  const footerOffset = s.layout==='landscape' ? 64 : ['archive','cat','butterfly','diary'].includes(s.layout) ? 54 : ['starlight','oilquote'].includes(s.layout) ? 46 : ['chiikawa','christmas'].includes(s.layout) ? 48 : ['manuscript','avant','berlin'].includes(s.layout) ? 50 : 45;
  const footerY=height-footerOffset-model.footerExtra;
  const footerX = useG ? g.x : s.marginX;
  const footerRight = useG ? (800-g.x-g.width) : s.marginX;
  const footerWidth=800-footerX-footerRight-(s.showPage&&s.layout!=='archive'?82:0)-(s.layout==='landscape'?65:0);
  const creditColor = isStar ? '#8fb7e8' : isOil ? '#c9b48a' : ['manuscript','berlin','avant'].includes(s.layout) ? bodyInk : s.accent;
  const creditAlign = ['paper','starlight','christmas','oilquote'].includes(s.layout) ? 'center' : s.layout==='manuscript' ? 'right' : 'left';
  if(s.layout==='notebook'){ctx.save();ctx.translate(0,footerY);ctx.rotate(-.012);}
  drawSmall(model.credit,footerX,s.layout==='notebook'?0:footerY,13,creditColor,Math.max(120,footerWidth),creditAlign);
  if(s.layout==='notebook')ctx.restore();
  if(s.showPage && s.layout!=='archive'){
    ctx.font='13px system-ui';ctx.fillStyle=isStar?'#9ec4f0':isOil?'#c9b48a':bodyInk;ctx.textAlign='right';
    const pageRightX = useG ? g.x + g.width : 800 - s.marginX;
    ctx.fillText(`${page+1} / ${model.pages.length}`,pageRightX,s.layout==='notebook'?s.marginY+44:footerY);
    ctx.textAlign='left';
  }
  return {width:canvas.width,height:canvas.height};
}
