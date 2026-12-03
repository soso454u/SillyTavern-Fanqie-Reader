/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const SHARE_STYLES = {
  paper: { label: '旧日纸笺', paper: '#f7f0e0', ink: '#423b30', accent: '#a66143', kind: 'paper', font: '"Songti SC", SimSun, serif' },
  mist: { label: '晨光渐彩', paper: '#fff0e2', ink: '#37484c', accent: '#657e80', second: '#e1f1ed', kind: 'mist' },
  night: { label: '星夜书信', paper: '#19252e', ink: '#ede5d7', accent: '#d3b989', second: '#29313e', kind: 'stars', font: '"Songti SC", SimSun, serif' },
  plain: { label: '极简留白', paper: '#ffffff', ink: '#292c2b', accent: '#7a8973', kind: 'editorial', size: 29, leading: 50, pad: 72 },
  sakura: { label: '樱花来信', paper: '#fbefef', ink: '#5a4247', accent: '#b77a87', kind: 'petals', font: '"Songti SC", SimSun, serif', pad: 68 },
  bamboo: { label: '竹间小记', paper: '#edf2e7', ink: '#374637', accent: '#6d855a', kind: 'bamboo', font: '"Songti SC", SimSun, serif', pad: 72 },
  ocean: { label: '海盐手帐', paper: '#e9f1f5', ink: '#34505e', accent: '#638e9f', kind: 'grid', size: 28, leading: 49, pad: 70 },
  film: { label: '焦糖胶片', paper: '#f2e2c7', ink: '#4c3a2e', accent: '#9e6a46', kind: 'film', size: 29, pad: 82 },
  lilac: { label: '紫藤诗页', paper: '#f0eaf6', ink: '#514360', accent: '#9682b0', kind: 'poem', font: '"Songti SC", SimSun, serif', leading: 55, pad: 72 },
  sunset: { label: '落日札记', paper: '#fff1e5', ink: '#634336', accent: '#c28663', second: '#f4ddd2', kind: 'sunset', pad: 68 },
};
export function shareProfile(key) {
  const style = SHARE_STYLES[key] ?? SHARE_STYLES.paper;
  return { size: 30, leading: 52, pad: 62, top: 158, bottom: 92, ...style };
}
export function wrapShareText(ctx, text, profile, family) {
  ctx.font = `${profile.size}px ${family}`;
  const width = 800 - 2 * profile.pad, lines = [];
  let line = '', start = 0, offset = 0;
  for (const char of text) {
    if (char === '\n' || line && ctx.measureText(line + char).width > width) {
      lines.push({ text: line, start, end: offset }); line = ''; start = offset + (char === '\n' ? 1 : 0);
      if (char === '\n') { offset++; continue; }
    }
    line += char; offset += char.length;
  }
  if (line || !lines.length) lines.push({ text: line, start, end: offset });
  return lines;
}
function shareBackdrop(ctx, p, height) {
  const { paper, accent, kind } = p;
  if (p.second) { const gradient = ctx.createLinearGradient(0, 0, 650, Math.min(height, 1600)); gradient.addColorStop(0, paper); gradient.addColorStop(1, p.second); ctx.fillStyle = gradient; }
  else ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 800, height);
  const line = (x1, y1, x2, y2, alpha = .22) => { ctx.globalAlpha = alpha; ctx.strokeStyle = accent; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.globalAlpha = 1; };
  if (kind === 'paper') {
    ctx.strokeStyle = accent; ctx.globalAlpha = .22; ctx.lineWidth = 1; ctx.strokeRect(25, 25, 750, height - 50); ctx.strokeRect(32, 32, 736, height - 64); ctx.globalAlpha = 1;
    for (let y = 46; y < height - 35; y += 13) line(42 + y % 37, y, 80 + y % 37, y + .3, .045);
  } else if (kind === 'mist') {
    for (const [x, y, radius, color] of [[715, 38, 165, '#debdae'], [90, height - 100, 150, '#b9d6cf']]) { ctx.fillStyle = color; ctx.globalAlpha = .15; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1;
  } else if (kind === 'stars') {
    ctx.strokeStyle = accent; ctx.globalAlpha = .32; ctx.strokeRect(25, 25, 750, height - 50); ctx.globalAlpha = 1;
    for (let i = 0; i < 15; i++) { const x = 38 + i * 53 % 724, y = i % 2 ? height - 18 - i * 4 % 65 : 16 + i * 11 % 83; line(x - 2, y, x + 2, y, .55); line(x, y - 2, x, y + 2, .55); }
    ctx.fillStyle = accent; ctx.globalAlpha = .65; ctx.beginPath(); ctx.arc(713, 89, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = p.second; ctx.beginPath(); ctx.arc(719, 85, 12, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  } else if (kind === 'editorial') {
    ctx.fillStyle = accent; ctx.fillRect(0, 0, 15, height); ctx.fillRect(p.pad, 38, 42, 5); line(p.pad, 124, 800 - p.pad, 124);
  } else if (kind === 'petals') {
    ctx.fillStyle = '#fffdf9'; ctx.globalAlpha = .64; ctx.fillRect(26, 26, 748, height - 52); ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    for (let i = 0; i < 12; i++) { const x = i % 2 ? 748 - i * 4 : 38 + i * 3, y = i % 2 ? 44 + i * 8 : height - 36 - i * 7; ctx.save(); ctx.translate(x, y); ctx.rotate(i * .71); ctx.globalAlpha = .16; ctx.beginPath(); ctx.ellipse(0, 0, 6, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  } else if (kind === 'bamboo') {
    line(34, 44, 34, height - 42, .45); line(42, 44, 42, height - 42, .18);
    ctx.strokeStyle = accent; ctx.fillStyle = accent;
    for (let i = 0; i < 5; i++) { const y = height - 115 + i * 15; line(718, y + 18, 758, y - 5, .26); ctx.save(); ctx.translate(741, y + 2); ctx.rotate(-.6); ctx.globalAlpha = .17; ctx.beginPath(); ctx.ellipse(0, 0, 22, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  } else if (kind === 'grid') {
    for (let y = 0; y < height; y += 30) line(0, y, 800, y, .10);
    for (let x = 0; x < 800; x += 30) line(x, 0, x, height, .10);
    ctx.fillStyle = '#fcfdfc'; ctx.globalAlpha = .94; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(26, 26, 748, height - 52, 14); else ctx.rect(26, 26, 748, height - 52); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = accent; ctx.globalAlpha = .2; ctx.fillRect(300, 16, 200, 23); ctx.globalAlpha = 1;
  } else if (kind === 'film') {
    ctx.fillStyle = '#453b33'; ctx.fillRect(0, 0, 31, height); ctx.fillRect(769, 0, 31, height);
    ctx.fillStyle = '#cfb794';
    for (let y = 18; y < height; y += 54) { ctx.fillRect(10, y, 12, 23); ctx.fillRect(778, y, 12, 23); }
    line(52, 124, 748, 124, .34);
  } else if (kind === 'poem') {
    ctx.fillStyle = accent; ctx.globalAlpha = .12; ctx.font = '130px Georgia, serif'; ctx.fillText('“', 39, 46); ctx.globalAlpha = 1;
    line(32, 30, 32, height - 30, .30); line(768, 30, 768, height - 30, .30);
  } else if (kind === 'sunset') {
    ctx.fillStyle = accent; ctx.globalAlpha = .13; ctx.beginPath(); ctx.arc(738, 45, 94, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) line(625, 41 + i * 11, 775, 41 + i * 11, .19);
    line(p.pad, 128, 800 - p.pad, 128, .2);
  }
}
function drawShareUnderline(ctx, x, y, width, wave) {
  ctx.beginPath();
  if (wave) for (let at = 0; at <= width; at += 1.5) { const yy = y + Math.sin(at / 3.2) * 2.2; if (at === 0) ctx.moveTo(x, yy); else ctx.lineTo(x + at, yy); }
  else { ctx.moveTo(x, y); ctx.lineTo(x + width, y); }
  ctx.stroke();
}
export function renderShareImage(canvas, options) {
  const { profile: p, lines, text, marks, family, title, chapter, excerpt, page, count, layout, includeMarks, lineStyle } = options;
  const height = Math.max(560, p.top + Math.max(1, lines.length) * p.leading + p.bottom);
  // 控制单次画布内存；整章仍是一张图，极长内容等比例缩小，绝不截掉正文。
  const scale = Math.min(1, 15000 / height, Math.sqrt(10_000_000 / (800 * height)));
  canvas.width = Math.max(1, Math.round(800 * scale)); canvas.height = Math.max(1, Math.ceil(height * scale));
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.textBaseline = 'top';
  shareBackdrop(ctx, p, height);
  ctx.fillStyle = p.ink; ctx.font = `500 25px ${p.font ?? 'system-ui'}`; ctx.fillText(title.slice(0, 40), p.pad, 56, 800 - p.pad * 2);
  ctx.globalAlpha = .58; ctx.font = '17px system-ui'; ctx.fillText(`第 ${chapter} 章 · ${excerpt ? '文字摘录' : '故事片段'}`, p.pad, 99); ctx.globalAlpha = 1;
  ctx.font = `${p.size}px ${family}`;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index], y = p.top + index * p.leading;
    ctx.fillStyle = p.ink; ctx.fillText(line.text, p.pad, y);
    if (includeMarks) for (const mark of marks) {
      const a = Math.max(mark.start, line.start), b = Math.min(mark.end, line.end); if (b <= a) continue;
      const x = p.pad + ctx.measureText(text.slice(line.start, a)).width, width = ctx.measureText(text.slice(a, b)).width;
      ctx.strokeStyle = p.accent; ctx.lineWidth = 1.6;
      drawShareUnderline(ctx, x, y + p.size + 7, width, lineStyle === 'wavy' || lineStyle === 'original' && mark.style === 'wavy');
    }
  }
  ctx.globalAlpha = .28; ctx.strokeStyle = p.accent; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.pad, height - 67); ctx.lineTo(800 - p.pad, height - 67); ctx.stroke();
  ctx.globalAlpha = .62; ctx.fillStyle = p.ink; ctx.font = '14px system-ui'; ctx.fillText('SELENE · 故事摘记', p.pad, height - 43);
  ctx.textAlign = 'right'; ctx.fillText(layout === 'long' ? '一章一笺' : `${page + 1} / ${count}`, 800 - p.pad, height - 43); ctx.globalAlpha = 1;
  return { scale, height, width: canvas.width, outputHeight: canvas.height };
}
