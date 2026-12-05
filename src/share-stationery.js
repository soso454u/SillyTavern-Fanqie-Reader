/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const SHARE_STATIONERY_ART = (() => {
  const W = 800;
  const FONTS = {
    song: '"Songti SC", "Noto Serif CJK SC", "STSong", serif',
    kai: '"Kaiti SC", "STKaiti", "KaiTi", serif',
    hei: '"PingFang SC", "Heiti SC", "Microsoft YaHei", sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: '"Courier New", Menlo, monospace',
  };
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function noise(ctx, w, h, color, alpha, step = 3, seed = 7) {
    const r = rng(seed); ctx.save(); ctx.fillStyle = color;
    step = Math.max(step, Math.ceil(Math.sqrt(w * h / 180000)));
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { if (r() < .35) { ctx.globalAlpha = alpha * r(); ctx.fillRect(x + r() * step, y + r() * step, 1, 1); } }
    ctx.restore();
  }
  function fibers(ctx, w, h, color, alpha, count, seed = 3) {
    const r = rng(seed); ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = .6;
    for (let i = 0; i < count; i++) {
      const x = r() * w, y = r() * h, l = 6 + r() * 18, a = r() * Math.PI;
      ctx.globalAlpha = alpha * (.4 + r() * .6); ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * l * .5 + 3, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    ctx.restore();
  }
  function cover(ctx, img, x, y, w, h, filter = 'none', px = .5, py = .5) {
    if (!img) { ctx.fillStyle = '#9a958c'; ctx.fillRect(x, y, w, h); return; }
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sc = Math.max(w / iw, h / ih), sw = w / sc, sh = h / sc;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.filter = filter;
    ctx.drawImage(img, (iw - sw) * px, (ih - sh) * py, sw, sh, x, y, w, h); ctx.restore();
  }
  function halftone(ctx, img, x, y, w, h, ink, paper, filter, cell = 3.5) {
    ctx.save(); ctx.fillStyle = paper; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.globalAlpha = .36; cover(ctx, img, x, y, w, h, filter); ctx.restore();
    if (!img) { ctx.restore(); return; }
    try {
      const cw = Math.ceil(w / cell), ch = Math.ceil(h / cell), off = document.createElement('canvas');
      off.width = cw; off.height = ch; const o = off.getContext('2d'); cover(o, img, 0, 0, cw, ch, 'grayscale(1) contrast(1.22)');
      const px = o.getImageData(0, 0, cw, ch).data; ctx.fillStyle = ink; ctx.globalAlpha = .78;
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const v = px[(j * cw + i) * 4] / 255, r = (1 - v) * cell * .52;
        if (r > .25) { ctx.beginPath(); ctx.arc(x + i * cell + cell / 2, y + j * cell + cell / 2, r, 0, Math.PI * 2); ctx.fill(); }
      }
    } catch { /* fallback already drawn */ }
    ctx.restore();
  }
  function shadow(ctx, blur, oy, a = .25) { ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = oy; }
  function noShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
  function tape(ctx, cx, cy, w, h, angle, color = 'rgba(236,224,190,.78)') {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
    for (let i = 0; i <= 6; i++) ctx.lineTo(-w / 2 + (i % 2 ? 2 : 0), -h / 2 + h * i / 6);
    ctx.lineTo(w / 2, h / 2); for (let i = 6; i >= 0; i--) ctx.lineTo(w / 2 - (i % 2 ? 2 : 0), -h / 2 + h * i / 6);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function seal(ctx, cx, cy, size, chars, color = '#b8322a') {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.04); ctx.fillStyle = color; ctx.globalAlpha = .9;
    rr(ctx, -size / 2, -size / 2, size, size, 4); ctx.fill();
    ctx.fillStyle = '#fbf3e6'; ctx.font = `700 ${size * .36}px ${FONTS.kai}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const [a, b, c, d] = chars; ctx.fillText(a, size * .2, -size * .2); ctx.fillText(b, size * .2, size * .2); ctx.fillText(c, -size * .2, -size * .2); ctx.fillText(d, -size * .2, size * .2);
    ctx.fillStyle = color; const r = rng(11);
    for (let i = 0; i < 70; i++) { ctx.globalAlpha = r() * .5; ctx.beginPath(); ctx.arc((r() - .5) * size, (r() - .5) * size, r() * 1.8, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function waxSeal(ctx, cx, cy, r, color = '#8e2a24', letter = 'S') {
    ctx.save(); ctx.translate(cx, cy); shadow(ctx, 10, 4, .3); ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, rr2 = r + Math.sin(i * 3.1) * r * .09 + Math.cos(i * 5) * r * .05; i ? ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2) : ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fill(); noShadow(ctx);
    const g = ctx.createRadialGradient(-r * .3, -r * .3, 2, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * .98, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,225,.45)'; ctx.lineWidth = r * .06; ctx.beginPath(); ctx.arc(0, 0, r * .68, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,225,.85)'; ctx.font = `italic 700 ${r * .8}px ${FONTS.serif}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, 0, r * .04);
    ctx.restore();
  }
  function pin(ctx, x, y, color = '#c2413a') {
    ctx.save(); shadow(ctx, 5, 3, .35); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); noShadow(ctx);
    const g = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 11); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(.4, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); ctx.restore();
  }
  function vlines(ctx, from, to, color, alpha) { ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...from); ctx.lineTo(...to); ctx.stroke(); ctx.restore(); }
  function dateParts(d = new Date()) {
    const m = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    const wk = ['日', '一', '二', '三', '四', '五', '六'], we = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    return { y: d.getFullYear(), month: m[d.getMonth()], day: String(d.getDate()).padStart(2, '0'), wk: `星期${wk[d.getDay()]}`, we: we[d.getDay()], dot: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}` };
  }

  function renderClipping(ctx, d, photo) {
    const px = 92, pw = W - px * 2;
    const photoH = 230, top = 70, H = d.height;
    ctx.fillStyle = '#b89e78'; ctx.fillRect(0, 0, W, H); noise(ctx, W, H, '#3a2a18', .35, 3, 5); fibers(ctx, W, H, '#f3e2c0', .25, 260);
    // 撕边报纸
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-.012); ctx.translate(-W / 2, -H / 2);
    const r = rng(9); ctx.beginPath(); ctx.moveTo(px, top);
    for (let x = px; x <= px + pw; x += 8) ctx.lineTo(x, top + r() * 7);
    ctx.lineTo(px + pw, H - 60); for (let x = px + pw; x >= px; x -= 8) ctx.lineTo(x, H - 60 - r() * 7); ctx.closePath();
    shadow(ctx, 18, 8, .28); ctx.fillStyle = d.paper; ctx.fill(); noShadow(ctx);
    ctx.save(); ctx.clip(); noise(ctx, W, H, '#5a4a30', .25, 2, 13); ctx.restore();
    const ink = d.ink, ix = px + 28, iw = pw - 56;
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = `700 34px ${FONTS.serif}`; ctx.fillText('THE READING DAILY', W / 2, top + 30);
    ctx.font = `500 12px ${FONTS.hei}`; ctx.globalAlpha = .75; ctx.fillText(`夜 读 版  ·  ${dateParts().dot}`, W / 2, top + 78); ctx.globalAlpha = 1; ctx.textAlign = 'left';
    ctx.fillRect(ix, top + 72, iw, 2); ctx.fillRect(ix, top + 98, iw, 1); ctx.fillRect(ix, top + 101, iw, 2.5);
    d.label('title', ix, top + 122, 37, ink, iw);
    d.label('info', ix, top + 177, 15, ink, iw);
    halftone(ctx, photo, ix, top + 210, iw, photoH, '#26221c', d.paper, d.filter('grayscale(1) sepia(.2) contrast(1.08) brightness(1.06)'));
    vlines(ctx, [400, d.top], [400, H - 118], ink, .35);
    // 红笔圈注
    ctx.save(); ctx.strokeStyle = '#c0392b'; ctx.globalAlpha = .75; ctx.lineWidth = 2.2; ctx.beginPath();
    ctx.ellipse(ix + 102, top + 144, 112, 25, -.03, .2, Math.PI * 2.05); ctx.stroke(); ctx.restore();
    ctx.font = `700 13px ${FONTS.kai}`; ctx.fillStyle = '#c0392b'; ctx.fillText('↙ 这句好甜', ix + 230, top + 116);
    ctx.restore();
    tape(ctx, px + 30, top + 6, 120, 30, -.5); tape(ctx, px + pw - 30, H - 64, 120, 30, -.45);

  }

  function renderAirmail(ctx, d, photo) {
    const x0 = 50, cw = W - 100, tx = x0 + 70, tw = cw - 140, H = d.height;
    ctx.fillStyle = '#e4ded2'; ctx.fillRect(0, 0, W, H); noise(ctx, W, H, '#5b5040', .25, 3, 2);
    shadow(ctx, 22, 10, .22); ctx.fillStyle = d.paper; ctx.fillRect(x0, 40, cw, H - 80); noShadow(ctx);
    // 航空斜纹边
    ctx.save(); ctx.beginPath(); ctx.rect(x0, 40, cw, H - 80); ctx.rect(x0 + 16, 56, cw - 32, H - 112); ctx.clip('evenodd');
    for (let i = -Math.ceil(H / 52) * 52; i < W + H; i += 52) { ctx.fillStyle = (i / 52) % 2 ? '#2f5a9b' : '#c8423a'; ctx.beginPath(); ctx.moveTo(i, 40); ctx.lineTo(i + 26, 40); ctx.lineTo(i + 26 - H, H); ctx.lineTo(i - H, H); ctx.fill(); }
    ctx.restore(); noise(ctx, W, H, '#ffffff', .15, 4, 8);
    ctx.strokeStyle = '#2f5a9b'; ctx.lineWidth = 1.4; ctx.strokeRect(tx, 96, 168, 38);
    ctx.fillStyle = '#2f5a9b'; ctx.font = `700 15px ${FONTS.serif}`; ctx.fillText('PAR AVION', tx + 12, 103); ctx.font = `700 13px ${FONTS.hei}`; ctx.fillText('航 空', tx + 112, 105);
    // 邮票
    const sx = x0 + cw - 210, sy = 86, sw = 124, sh = 150;
    ctx.save(); shadow(ctx, 6, 2, .2); ctx.fillStyle = '#fffdf7'; ctx.fillRect(sx, sy, sw, sh); noShadow(ctx);
    ctx.fillStyle = d.paper;
    for (let x = sx; x <= sx + sw; x += 10) {
      ctx.beginPath(); ctx.arc(x, sy, 4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x, sy + sh, 4, 0, 7); ctx.fill();
    }
    for (let y = sy; y <= sy + sh; y += 10) {
      ctx.beginPath(); ctx.arc(sx, y, 4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + sw, y, 4, 0, 7); ctx.fill();
    }
    ctx.restore(); ctx.fillStyle = '#fbf8f0';
    cover(ctx, photo, sx + 10, sy + 10, sw - 20, sh - 44, d.filter('saturate(.9)'));
    ctx.fillStyle = '#7a3b2e'; ctx.font = `700 12px ${FONTS.serif}`; ctx.fillText('AIR MAIL', sx + 12, sy + sh - 28); ctx.font = `700 15px ${FONTS.serif}`; ctx.textAlign = 'right'; ctx.fillText('80', sx + sw - 12, sy + sh - 30); ctx.textAlign = 'left';
    // 邮戳（波浪销票线向左延伸，不压红蓝斜纹边）
    ctx.save(); ctx.translate(sx - 10, sy + 104); ctx.rotate(-.18); ctx.strokeStyle = 'rgba(40,40,52,.62)'; ctx.fillStyle = 'rgba(40,40,52,.62)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.stroke(); ctx.lineWidth = .9; ctx.beginPath(); ctx.arc(0, 0, 37, 0, 7); ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = `700 10px ${FONTS.hei}`; ctx.fillText('夜 读 邮 局', 0, -24); ctx.font = `700 11px ${FONTS.serif}`; ctx.fillText(dateParts().dot, 0, -6);
    ctx.lineWidth = 1.5; for (let k = 0; k < 4; k++) { ctx.beginPath(); for (let x = -136; x <= -48; x += 4) { const y = -16 + k * 11 + Math.sin(x / 7) * 3; x === -136 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore();
    d.label('title', tx, 166, 30, d.ink, 290);
    d.label('info', tx, 234, 16, d.ink, tw - 150);
    vlines(ctx, [tx, 268], [tx + tw, 268], '#2f5a9b', .5);
    for (let y = d.top + d.size + 10; y < H - 146; y += d.rowHeight) {
      vlines(ctx, [tx, y], [tx + tw, y], '#6f8fc0', .28);
    }
    waxSeal(ctx, x0 + cw - 100, H - 108, 30, d.accent);
  }

  function renderVinyl(ctx, d, photo) {
    const x = 70, w = W - 140, H = d.height;
    const bg = ctx.createRadialGradient(560, 120, 40, 400, 300, 900); bg.addColorStop(0, '#3a2c22'); bg.addColorStop(1, d.paper);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); noise(ctx, W, H, '#ffffff', .08, 3, 4);
    // 黑胶
    const cx = 470, cy = 230, R = 170;
    ctx.save(); shadow(ctx, 30, 12, .55); ctx.fillStyle = '#0b0b0c'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); noShadow(ctx);
    for (let rr2 = R - 6; rr2 > 58; rr2 -= 3) { ctx.strokeStyle = `rgba(255,255,255,${rr2 % 9 === 0 ? .07 : .03})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, 7); ctx.stroke(); }
    if (ctx.createConicGradient) { const cg = ctx.createConicGradient(.6, cx, cy); cg.addColorStop(0, 'rgba(255,255,255,0)'); cg.addColorStop(.08, 'rgba(255,255,255,.12)'); cg.addColorStop(.16, 'rgba(255,255,255,0)'); cg.addColorStop(.5, 'rgba(255,255,255,0)'); cg.addColorStop(.58, 'rgba(255,255,255,.1)'); cg.addColorStop(.66, 'rgba(255,255,255,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#b5543c'; ctx.beginPath(); ctx.arc(cx, cy, 56, 0, 7); ctx.fill();
    ctx.fillStyle = '#f3e6d4'; ctx.textAlign = 'center'; ctx.font = `700 11px ${FONTS.serif}`; ctx.fillText('SIDE A', cx, cy - 32); ctx.font = `600 9px ${FONTS.hei}`; ctx.fillText('33⅓ RPM', cx, cy + 22);
    ctx.fillStyle = '#121010'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill(); ctx.textAlign = 'left'; ctx.restore();
    // 封套
    ctx.save(); shadow(ctx, 26, 12, .5); ctx.fillStyle = '#ddd'; ctx.fillRect(x, 60, 340, 340); noShadow(ctx);
    cover(ctx, photo, x, 60, 340, 340, d.filter('saturate(.85) contrast(1.05)'));
    const sg = ctx.createLinearGradient(x, 60, x + 340, 400); sg.addColorStop(0, 'rgba(255,255,255,.14)'); sg.addColorStop(.5, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,.18)'); ctx.fillStyle = sg; ctx.fillRect(x, 60, 340, 340);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `700 12px ${FONTS.serif}`; ctx.fillText('READING RECORDS', x + 18, 78); ctx.restore();
    d.label('title', x, 422, 40, d.ink, w);
    d.label('info', x, 477, 15, '#c9a77c', w);
    vlines(ctx, [x, 522], [x + w, 522], '#ffffff', .2);
    ctx.fillStyle = '#c9a77c'; ctx.fillRect(x, 521, w * .36, 2);
    ctx.beginPath(); ctx.arc(x + w * .36, 522, 5, 0, 7); ctx.fill();
    ctx.font = `500 11px ${FONTS.hei}`; ctx.fillText('01:24', x, 532);
    ctx.textAlign = 'right'; ctx.fillText('03:48', x + w, 532); ctx.textAlign = 'left';
    ctx.fillStyle = '#c9a77c';
    const trackY = H - 128;
    vlines(ctx, [x, trackY - 12], [x + w, trackY - 12], '#ffffff', .15);
    ctx.fillText('SIDE A  /  摘录曲目', x, trackY);
    d.label('track', x, trackY + 22, 16, '#c9a77c', w);
  }

  function renderVertical(ctx, d) {
    const colW = d.columnWidth, rowH = d.rowHeight, rows = d.rows;
    const top = d.top, right = W - d.x, left = d.x, H = d.height;
    ctx.fillStyle = d.paper; ctx.fillRect(0, 0, W, H); noise(ctx, W, H, '#7a6440', .22, 3, 21); fibers(ctx, W, H, '#b8a27a', .22, 380, 4);
    const vg = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, H * .8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(110,80,40,.16)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // 朱丝栏
    ctx.strokeStyle = d.accent; ctx.globalAlpha = .55; ctx.lineWidth = 2; ctx.strokeRect(left - 18, top - 34, right - left + 36, rows * rowH + 64);
    ctx.globalAlpha = .3; ctx.lineWidth = 1; for (let x = right; x >= left; x -= colW) { ctx.beginPath(); ctx.moveTo(x, top - 30); ctx.lineTo(x, top + rows * rowH + 26); ctx.stroke(); } ctx.globalAlpha = 1;
    seal(ctx, left + 4, top + rows * rowH - 36, 48, ['拾', '光', '夜', '读']);
    // 竖长圆角朱文引首章：藏 / 书
    ctx.save(); ctx.translate(right - 18, top - 76); ctx.fillStyle = '#a8352c'; ctx.globalAlpha = .9;
    rr(ctx, 0, 0, 24, 44, 6); ctx.fill();
    ctx.fillStyle = '#fbf3e6'; ctx.font = `700 13px ${FONTS.kai}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('藏', 12, 14); ctx.fillText('书', 12, 31);
    ctx.fillStyle = '#a8352c'; const sr2 = rng(19);
    for (let i = 0; i < 28; i++) { ctx.globalAlpha = sr2() * .45; ctx.beginPath(); ctx.arc(sr2() * 24, sr2() * 44, sr2() * 1.4, 0, 7); ctx.fill(); }
    ctx.restore();

  }

  function renderCalendar(ctx, d) {
    const x0 = 90, cw = W - 180, tx = x0 + 50, tw = cw - 100, H = d.height;
    const dp = dateParts();
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#ece6da'); bg.addColorStop(1, '#d9d1c2'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 撕页层叠
    for (let k = 3; k >= 1; k--) { ctx.fillStyle = k % 2 ? '#f1ece2' : '#e9e3d6'; shadow(ctx, 8, 3, .12); ctx.fillRect(x0 + k * 4, 90 + k * 6, cw - k * 8, H - 150); }
    noShadow(ctx); shadow(ctx, 18, 8, .2); ctx.fillStyle = d.paper; ctx.fillRect(x0, 90, cw, H - 150); noShadow(ctx);
    // 线圈
    ctx.fillStyle = '#2f2d2a'; ctx.fillRect(x0, 70, cw, 40);
    for (let x = x0 + 34; x < x0 + cw - 20; x += 36) { ctx.fillStyle = '#ece6da'; ctx.beginPath(); ctx.arc(x, 112, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#a7a39b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, 92, 5, 18, 0, 0, 7); ctx.stroke(); }
    ctx.setLineDash([3, 5]); vlines(ctx, [x0 + 10, 134], [x0 + cw - 10, 134], '#7a746a', .5); ctx.setLineDash([]);
    ctx.fillStyle = '#5c574f'; ctx.font = `600 15px ${FONTS.serif}`; ctx.fillText(`${dp.y}  ·  ${dp.month}`, tx, 158); ctx.textAlign = 'right'; ctx.fillText('每日一签', tx + tw, 158); ctx.textAlign = 'center';
    ctx.fillStyle = d.accent; ctx.font = `700 200px ${FONTS.serif}`; ctx.fillText(dp.day, W / 2, 182);
    ctx.fillStyle = '#3a352e'; ctx.font = `600 20px ${FONTS.song}`; ctx.fillText(`${dp.wk}  ·  ${dp.we}`, W / 2, 400);
    // 宜忌
    const box = (label, txt, x, col) => { ctx.fillStyle = col; rr(ctx, x, 446, 34, 34, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `700 18px ${FONTS.song}`; ctx.fillText(label, x + 17, 452); ctx.fillStyle = '#3a352e'; ctx.textAlign = 'left'; ctx.font = `17px ${FONTS.song}`; ctx.fillText(txt, x + 46, 453); ctx.textAlign = 'center'; };
    box('宜', '读书 · 摘抄 · 想念', tx + 10, '#b8402f'); box('忌', '熬夜 · 剧透', tx + tw / 2 + 30, '#5c574f'); ctx.textAlign = 'left';
    vlines(ctx, [tx, 516], [tx + tw, 516], '#3a352e', .18);
    d.label('title', tx, 531, 22, d.ink, tw);
    d.label('info', tx, H - 132, 15, d.ink, tw);
  }

  function renderSticky(ctx, d, photo) {
    const nx = 150, nw = 520, ny = 300, H = d.height, nh = H - ny - 190;
    ctx.fillStyle = '#b48656'; ctx.fillRect(0, 0, W, H);
    const r = rng(31); for (let i = 0; i < 9000; i++) { ctx.fillStyle = r() < .5 ? 'rgba(80,48,20,.35)' : 'rgba(240,205,150,.3)'; ctx.fillRect(r() * W, r() * H, 1 + r() * 2.2, 1 + r() * 2.2); }
    ctx.strokeStyle = '#6d4a2a'; ctx.lineWidth = 18; ctx.strokeRect(9, 9, W - 18, H - 18);
    // 拍立得
    ctx.save(); ctx.translate(80, 56); ctx.rotate(-.07); shadow(ctx, 14, 6, .35); ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, 250, 270); noShadow(ctx);
    cover(ctx, photo, 14, 14, 222, 200, d.filter('saturate(.9)')); ctx.fillStyle = '#3b3424'; ctx.font = `20px ${FONTS.kai}`; ctx.fillText('那天的光', 20, 228); ctx.restore(); pin(ctx, 205, 62, '#2f6d9e');
    // 小纸条
    ctx.save(); ctx.translate(470, 80); ctx.rotate(.05); shadow(ctx, 10, 5, .3); ctx.fillStyle = '#f7f3ea'; ctx.fillRect(0, 0, 230, 120); noShadow(ctx);
    for (let y = 36; y < 120; y += 24) vlines(ctx, [10, y], [220, y], '#8fb0d6', .5);
    d.label('title', 16, 8, 22, '#a72d23', 198);
    d.label('info', 16, 43, 16, d.ink, 198);
    ctx.fillText(dateParts().dot, 16, 70); ctx.restore();
    tape(ctx, 585, 78, 90, 24, .08, 'rgba(160,200,190,.7)');
    // 主便签
    ctx.save(); ctx.translate(nx + nw / 2, ny + nh / 2); ctx.rotate(.018); ctx.translate(-nw / 2, -nh / 2);
    shadow(ctx, 18, 10, .32); ctx.fillStyle = d.paper; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(nw, 0); ctx.lineTo(nw, nh - 30); ctx.quadraticCurveTo(nw - 6, nh - 4, nw - 40, nh); ctx.lineTo(0, nh); ctx.closePath(); ctx.fill(); noShadow(ctx);
    const ng = ctx.createLinearGradient(0, 0, 0, nh); ng.addColorStop(0, 'rgba(255,255,255,.18)'); ng.addColorStop(1, 'rgba(160,120,0,.12)'); ctx.fillStyle = ng; ctx.fill();
    ctx.fillStyle = 'rgba(200,170,40,.5)'; ctx.fillRect(0, 0, nw, 26);
    ctx.strokeStyle = '#d0453a'; ctx.globalAlpha = .7; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(44, 51); ctx.quadraticCurveTo(125, 59, 216, 49); ctx.stroke();
    ctx.restore(); pin(ctx, nx + nw / 2, ny + 14);
    // 粉色小签
    ctx.save(); ctx.translate(560, ny + nh + 40); ctx.rotate(-.06); shadow(ctx, 10, 5, .3); ctx.fillStyle = '#f4b8c4'; ctx.fillRect(0, 0, 170, 96); noShadow(ctx);
    ctx.fillStyle = '#5a2e38'; ctx.font = `700 22px ${FONTS.kai}`; ctx.fillText('✦ 心动摘录', 16, 18); ctx.font = `15px ${FONTS.kai}`; ctx.fillText('reread ×3', 16, 56); ctx.restore(); pin(ctx, 640, ny + nh + 44, '#e0a63a');

  }

  function renderRadio(ctx, d) {
    const x = 72, w = W - 144, H = d.height;
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, d.paper); bg.addColorStop(.6, '#18244a'); bg.addColorStop(1, '#2a2350'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const r = rng(77); for (let i = 0; i < 120; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * .5})`; ctx.beginPath(); ctx.arc(r() * W, r() * H * .5, r() * 1.3, 0, 7); ctx.fill(); }
    const moon = ctx.createRadialGradient(650, 110, 4, 650, 110, 180); moon.addColorStop(0, 'rgba(255,230,180,.28)'); moon.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = moon; ctx.fillRect(0, 0, W, 400);
    ctx.fillStyle = '#f4e3c0'; ctx.beginPath(); ctx.arc(650, 110, 34, 0, 7); ctx.fill(); ctx.fillStyle = '#121b3a'; ctx.beginPath(); ctx.arc(664, 100, 30, 0, 7); ctx.fill();
    // ON AIR
    ctx.fillStyle = 'rgba(232,72,72,.16)'; rr(ctx, x, 70, 112, 32, 16); ctx.fill(); ctx.strokeStyle = '#e84848'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.arc(x + 20, 86, 5, 0, 7); ctx.fill(); ctx.font = `700 13px ${FONTS.hei}`; ctx.fillText('ON AIR', x + 34, 78);
    ctx.fillStyle = '#9fb4e8'; ctx.font = `600 14px ${FONTS.hei}`; ctx.fillText('FM  ·  深夜读书频道', x + 130, 79);
    d.label('title', x, 150, 42, d.ink, w);
    d.label('info', x, 214, 16, '#bbc9ee', w);
    // 声波
    const wy = 330, n = 64, bw = w / n;
    for (let i = 0; i < n; i++) {
      const h = 10 + Math.abs(Math.sin(i * .37) * Math.cos(i * .13) + Math.sin(i * 1.7) * .3) * 70 * (1 - Math.abs(i - n / 2) / n);
      const g = ctx.createLinearGradient(0, wy - h, 0, wy + h); g.addColorStop(0, '#7fd3ff'); g.addColorStop(1, '#b28cff');
      ctx.fillStyle = g; ctx.globalAlpha = i < n * .42 ? .95 : .35; rr(ctx, x + i * bw + 1.5, wy - h / 2, bw - 3, h, 2); ctx.fill();
    }
    ctx.globalAlpha = 1; vlines(ctx, [x, 400], [x + w, 400], '#ffffff', .18); ctx.fillStyle = '#7fd3ff'; ctx.fillRect(x, 399, w * .42, 2);
    ctx.font = `500 12px ${FONTS.hei}`; ctx.fillStyle = 'rgba(200,212,245,.55)'; ctx.fillText('00:42:10', x, 412); ctx.textAlign = 'right'; ctx.fillText('01:30:00', x + w, 412); ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb4e8';
    ctx.textAlign = 'right'; ctx.fillText('◀◀   ❚❚   ▶▶', x + w, H - 60); ctx.textAlign = 'left';
  }

  function renderLibrary(ctx, d) {
    const cx0 = 100, cw = W - 200, tx = cx0 + 40, tw = cw - 80;
    const H = d.height, cardH = H - 220;
    ctx.fillStyle = '#3d5045'; ctx.fillRect(0, 0, W, H); noise(ctx, W, H, '#0e1a14', .45, 3, 17); fibers(ctx, W, H, '#8fa898', .1, 200, 6);
    // 卡片
    ctx.save(); ctx.translate(W / 2, 60 + cardH / 2); ctx.rotate(-.01); ctx.translate(-W / 2, -(60 + cardH / 2));
    shadow(ctx, 22, 10, .4); ctx.fillStyle = d.paper; rr(ctx, cx0, 60, cw, cardH, 8); ctx.fill(); noShadow(ctx);
    ctx.save(); rr(ctx, cx0, 60, cw, cardH, 8); ctx.clip(); noise(ctx, W, H, '#6b5226', .3, 2, 23); ctx.restore();
    ctx.fillStyle = '#3d5045'; ctx.beginPath(); ctx.arc(W / 2, 84, 9, 0, 7); ctx.fill();
    const ink = '#2f2a22'; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = `700 22px ${FONTS.song}`; ctx.fillText('图 书 借 阅 卡', W / 2, 112);
    ctx.font = `700 12px ${FONTS.mono}`; ctx.fillText('LIBRARY  CARD  ·  READING  ROOM', W / 2, 146); ctx.textAlign = 'left';
    ctx.fillRect(tx, 172, tw, 2);
    const field = (label, key, y) => {
      ctx.font = `600 15px ${FONTS.song}`; ctx.fillStyle = ink; ctx.fillText(label, tx, y);
      d.label(key, tx + 90, y - 1, 17, d.ink, tw - 90);
      vlines(ctx, [tx + 84, y + 22], [tx + tw, y + 22], ink, .4);
    };
    field('书 名', 'title', 190);
    field('摘 记', 'meta', 228);
    field('借阅人', 'name', 266);
    // 日期表格
    const gy = 316, rowH = 36, colX = [tx, tx + tw * .36, tx + tw * .72, tx + tw];
    ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.globalAlpha = .55; ctx.strokeRect(tx, gy, tw, rowH * 5);
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(tx, gy + rowH * i); ctx.lineTo(tx + tw, gy + rowH * i); ctx.stroke(); }
    for (const xx of colX.slice(1, 3)) { ctx.beginPath(); ctx.moveTo(xx, gy); ctx.lineTo(xx, gy + rowH * 5); ctx.stroke(); } ctx.globalAlpha = 1;
    ctx.font = `600 13px ${FONTS.song}`; ctx.fillStyle = ink; ['借出日期', '借阅人', '归还日期'].forEach((t, i) => ctx.fillText(t, colX[i] + 12, gy + 11));
    const stamps = [['2024.03.12', '夜读者', '2024.03.26'], ['2025.01.08', '某位读者', '2025.01.22'], ['', '', ''], [dateParts().dot, '你', '']];
    const sr = rng(5); stamps.forEach((row, i) => row.forEach((t, j) => {
      ctx.save(); ctx.translate(colX[j] + 14, gy + rowH * (i + 1) + 9); ctx.rotate((sr() - .5) * .08);
      ctx.fillStyle = j === 1 ? '#2a2a2a' : (i % 2 ? 'rgba(88,48,140,.78)' : 'rgba(30,60,140,.78)'); ctx.font = j === 1 ? `16px ${FONTS.kai}` : `700 15px ${FONTS.mono}`; ctx.fillText(t, 0, 0); ctx.restore();
    }));
    // 摘录
    ctx.font = `600 14px ${FONTS.song}`; ctx.fillStyle = ink; ctx.fillText('摘 录 / NOTES', tx, d.top - 36);
    ctx.strokeStyle = 'rgba(47,42,34,.35)'; ctx.setLineDash([4, 4]);
    ctx.strokeRect(tx, d.top - 14, tw, H - d.top - 202);
    ctx.setLineDash([]);
    // 过期章
    ctx.save(); ctx.translate(tx + tw - 90, gy + rowH * 4.4); ctx.rotate(-.22); ctx.strokeStyle = 'rgba(190,48,40,.75)'; ctx.fillStyle = 'rgba(190,48,40,.75)'; ctx.lineWidth = 2.5;
    rr(ctx, -70, -24, 140, 48, 6); ctx.stroke(); ctx.font = `800 20px ${FONTS.hei}`; ctx.textAlign = 'center'; ctx.fillText('舍不得还', 0, -12); ctx.restore();
    ctx.restore();
    // 卡袋
    const py = H - 200; ctx.save(); shadow(ctx, 16, -4, .25); ctx.fillStyle = '#d2b98a'; ctx.beginPath(); ctx.moveTo(cx0 - 30, py); ctx.lineTo(cx0 + cw + 30, py); ctx.lineTo(cx0 + cw + 30, H); ctx.lineTo(cx0 - 30, H); ctx.closePath(); ctx.fill(); noShadow(ctx);
    noise(ctx, W, H, '#5a4420', .1, 3, 41);
    ctx.fillStyle = 'rgba(60,40,15,.7)'; ctx.textAlign = 'center'; ctx.font = `700 26px ${FONTS.serif}`; ctx.fillText('DATE  DUE', W / 2, py + 40); ctx.font = `500 13px ${FONTS.hei}`; ctx.fillText('请于到期日前归还 · 或者，就留在心里吧', W / 2, py + 84);
    ctx.restore();
  }

  // 打字机密函：连打复写纸、打字机色带压痕与红色机密章
  function renderTypewriter(ctx, d) {
    const H = d.height, x0 = 52, y0 = 44, sheetW = W - x0 * 2, sheetH = H - y0 * 2;
    const textX = d.x, textW = d.width, ink = d.ink, accent = d.accent;
    const r = rng(1984);
    // 桌面
    const desk = ctx.createLinearGradient(0, 0, W * .5, H);
    desk.addColorStop(0, '#302822'); desk.addColorStop(.5, '#241d18'); desk.addColorStop(1, '#14100d');
    ctx.fillStyle = desk; ctx.fillRect(0, 0, W, H);
    noise(ctx, W, H, '#0a0806', .32, 3, 5);
    fibers(ctx, W, H, '#7b6650', .1, 220, 9);
    ctx.save(); ctx.globalAlpha = .05; ctx.strokeStyle = '#d2bda0'; ctx.lineWidth = 1;
    for (let y = 30; y < H; y += 82) { ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(W * .28, y - 9, W * .66, y + 10, W, y - 3); ctx.stroke(); }
    ctx.restore();
    // 下层复写副本
    shadow(ctx, 26, 14, .42); ctx.fillStyle = '#c6bfad'; rr(ctx, x0 + 8, y0 + 10, sheetW - 14, sheetH - 12, 2); ctx.fill(); noShadow(ctx);
    // 主纸
    shadow(ctx, 32, 17, .5); ctx.fillStyle = d.paper; rr(ctx, x0, y0, sheetW, sheetH, 2); ctx.fill(); noShadow(ctx);
    ctx.save(); rr(ctx, x0, y0, sheetW, sheetH, 2); ctx.clip();
    noise(ctx, W, H, '#6b5836', .1, 2, 17);
    fibers(ctx, W, H, '#b7a684', .16, 260, 4);
    ctx.fillStyle = '#1b1714';
    for (let x = x0 + 24; x <= x0 + sheetW - 24; x += 26) {
      ctx.beginPath(); ctx.arc(x, y0 + 9, 4.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y0 + sheetH - 9, 4.2, 0, 7); ctx.fill();
    }
    ctx.restore();
    // 页眉
    const hy = y0 + 42, dp = dateParts();
    ctx.save();
    ctx.fillStyle = accent; ctx.globalAlpha = .93; rr(ctx, x0 + 38, hy - 22, 106, 34, 3); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#f7f2e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 17px ${FONTS.song}`; ctx.fillText('机 密', x0 + 91, hy - 4);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = accent; ctx.globalAlpha = .78; ctx.font = `700 10px ${FONTS.mono}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
    ctx.fillText('CONFIDENTIAL', x0 + 38, hy + 26);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
    // 档案号
    const fileNo = 'SR-' + dp.dot.replace(/\./g, '') + '-' + String(Math.floor(r() * 900) + 100);
    ctx.textAlign = 'right'; ctx.fillStyle = ink; ctx.globalAlpha = .58; ctx.font = `12px ${FONTS.mono}`;
    ctx.fillText('FILE No. ' + fileNo, x0 + sheetW - 38, hy - 6);
    ctx.fillText(dp.dot + '  ·  夜读档案', x0 + sheetW - 38, hy + 13);
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
    // 页眉双线
    ctx.fillStyle = ink; ctx.globalAlpha = .8; ctx.fillRect(x0 + 38, hy + 40, sheetW - 76, 1.3);
    ctx.globalAlpha = .45; ctx.fillRect(x0 + 38, hy + 45, sheetW - 76, 3.2);
    ctx.globalAlpha = 1;
    // 标题与信息
    d.label('title', textX, hy + 64, 26, ink, textW);
    d.label('info', textX, hy + 112, 14, ink, textW);
    // 打字机色带压痕
    const bandY = d.top - 10, bandH = d.size * 1.86;
    ctx.save();
    const band = ctx.createLinearGradient(0, bandY, 0, bandY + bandH);
    band.addColorStop(0, 'rgba(58,66,92,0)'); band.addColorStop(.22, 'rgba(58,66,92,.075)');
    band.addColorStop(.82, 'rgba(58,66,92,.075)'); band.addColorStop(1, 'rgba(58,66,92,0)');
    ctx.fillStyle = band; ctx.fillRect(textX - 8, bandY, textW + 16, bandH);
    ctx.restore();
    // 红笔校改：下划线与插入符
    ctx.save();
    ctx.strokeStyle = accent; ctx.globalAlpha = .72; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(textX + 2, d.top + d.size * 1.16);
    ctx.bezierCurveTo(textX + 30, d.top + d.size * 1.23, textX + 62, d.top + d.size * 1.09, textX + 98, d.top + d.size * 1.18);
    ctx.stroke();
    ctx.globalAlpha = .6; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(textX + 40, d.top + d.size * 1.5); ctx.lineTo(textX + 46, d.top + d.size * 1.38); ctx.lineTo(textX + 52, d.top + d.size * 1.5); ctx.stroke();
    ctx.restore();
    // 撕线与存档信息
    const cutY = H - 208;
    ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = ink; ctx.globalAlpha = .3; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0 + 38, cutY); ctx.lineTo(x0 + sheetW - 38, cutY); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = .45; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = `11px ${FONTS.hei}`;
    ctx.fillText('沿此线撕下 · 复写副本', W / 2, cutY + 22);
    ctx.textAlign = 'left'; ctx.globalAlpha = .42; ctx.font = `11px ${FONTS.mono}`;
    ctx.fillText('复写副本 · ' + fileNo, x0 + 38, H - 118);
    ctx.restore();
    // 机密章
    ctx.save();
    ctx.translate(x0 + sheetW - 84, H - 150); ctx.rotate(-.22);
    ctx.globalAlpha = .82; ctx.strokeStyle = accent; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 47, 0, 7); ctx.stroke();
    ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke();
    ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 21px ${FONTS.song}`; ctx.fillText('绝 密', 0, 2);
    ctx.globalAlpha = .78; ctx.font = `600 9px ${FONTS.hei}`;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate((i - 1.5) * .44);
      ctx.textAlign = 'center'; ctx.fillText('夜读档案', 0, -33);
      ctx.restore();
    }
    ctx.restore();
  }

  // 星象航海图：夜航海图、罗盘与星座连线
  function renderStarchart(ctx, d) {
    const H = d.height, x0 = 38, y0 = 38, cw = W - x0 * 2;
    const textX = d.x, textW = d.width, ink = d.ink, accent = d.accent;
    const headW = Math.max(240, textW - 172);
    const r = rng(20251205);
    // 夜空
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1430'); sky.addColorStop(.55, '#070c1c'); sky.addColorStop(1, '#04060f');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const neb = ctx.createRadialGradient(W * .78, H * .2, 20, W * .78, H * .2, 340);
    neb.addColorStop(0, 'rgba(88,76,152,.22)'); neb.addColorStop(1, 'rgba(88,76,152,0)');
    ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
    const neb2 = ctx.createRadialGradient(W * .16, H * .8, 20, W * .16, H * .8, 300);
    neb2.addColorStop(0, 'rgba(38,98,122,.18)'); neb2.addColorStop(1, 'rgba(38,98,122,0)');
    ctx.fillStyle = neb2; ctx.fillRect(0, 0, W, H);
    // 星点
    for (let i = 0; i < 520; i++) {
      const x = r() * W, y = r() * H, big = r() > .93, rad = big ? 1.2 + r() * .9 : .35 + r() * .6;
      ctx.globalAlpha = big ? .55 + r() * .45 : .16 + r() * .5;
      ctx.fillStyle = big ? '#fff8e4' : '#dfe7ff';
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 边框与角饰
    ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = .5; ctx.lineWidth = 1.4;
    ctx.strokeRect(x0, y0, cw, H - y0 * 2);
    ctx.globalAlpha = .24; ctx.lineWidth = .8; ctx.strokeRect(x0 + 7, y0 + 7, cw - 14, H - y0 * 2 - 14);
    ctx.globalAlpha = .55; ctx.lineWidth = 1.2;
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x0 + cw, y0, -1, 1], [x0, H - y0, 1, -1], [x0 + cw, H - y0, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + sx * 4, cy + sy * 26); ctx.lineTo(cx + sx * 4, cy + sy * 4); ctx.lineTo(cx + sx * 26, cy + sy * 4); ctx.stroke();
    }
    ctx.restore();
    // 天球经纬网
    const gx = W - 158, gy = 228, gr = Math.min(196, Math.max(118, H * .23));
    ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = .16; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.stroke();
    ctx.globalAlpha = .11; ctx.beginPath(); ctx.arc(gx, gy, gr * .68, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(gx, gy, gr * .36, 0, 7); ctx.stroke();
    ctx.globalAlpha = .07;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(gx - Math.cos(a) * gr, gy - Math.sin(a) * gr); ctx.lineTo(gx + Math.cos(a) * gr, gy + Math.sin(a) * gr); ctx.stroke();
    }
    ctx.restore();
    // 罗盘
    ctx.save(); ctx.translate(gx, gy);
    ctx.strokeStyle = accent; ctx.globalAlpha = .78; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 56, 0, 7); ctx.stroke();
    ctx.globalAlpha = .42; ctx.lineWidth = .8; ctx.beginPath(); ctx.arc(0, 0, 48, 0, 7); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 - Math.PI / 2, len = i % 2 ? 28 : 44, wide = i % 2 ? 6 : 9;
      ctx.globalAlpha = i % 2 ? .45 : .88; ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + Math.PI / 2) * wide, Math.sin(a + Math.PI / 2) * wide);
      ctx.lineTo(Math.cos(a + Math.PI) * 7, Math.sin(a + Math.PI) * 7);
      ctx.lineTo(Math.cos(a - Math.PI / 2) * wide, Math.sin(a - Math.PI / 2) * wide);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#f5ecd8'; ctx.globalAlpha = .95; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
    ctx.fillStyle = accent; ctx.globalAlpha = .85; ctx.font = `700 11px ${FONTS.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('N', 0, -62); ctx.fillText('S', 0, 70); ctx.fillText('E', 66, 4); ctx.fillText('W', -66, 4);
    ctx.restore();
    // 角落星座
    ctx.save();
    const cluster = [[72, 78], [104, 62], [118, 100], [88, 118], [62, 104]];
    ctx.strokeStyle = accent; ctx.globalAlpha = .34; ctx.lineWidth = .9;
    ctx.beginPath(); cluster.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.globalAlpha = .75; ctx.fillStyle = '#fff6e0';
    cluster.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 2, 0, 7); ctx.fill(); });
    ctx.restore();
    // 坐标注记
    ctx.save(); ctx.globalAlpha = .62; ctx.fillStyle = accent; ctx.textAlign = 'right'; ctx.font = `11px ${FONTS.mono}`;
    ctx.fillText('N 31°14′  E 121°28′', x0 + cw - 26, y0 + 40);
    ctx.textAlign = 'left'; ctx.globalAlpha = .5;
    ctx.fillText('CELESTIAL CHART · 夜航', x0 + 26, H - y0 - 22);
    ctx.restore();
    // 正文区压暗，保证文字可读
    const midY = d.top + Math.max(120, (H - 196 - d.top) / 2);
    const shade = ctx.createRadialGradient(textX + textW * .5, midY, 30, textX + textW * .5, midY, Math.max(textW * .92, 320));
    shade.addColorStop(0, 'rgba(3,6,16,.62)'); shade.addColorStop(.55, 'rgba(3,6,16,.48)'); shade.addColorStop(1, 'rgba(3,6,16,0)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
    // 页眉
    ctx.save(); ctx.globalAlpha = .72; ctx.fillStyle = accent; ctx.font = `700 11px ${FONTS.mono}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('CELESTIAL  CHART', textX, 96);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.restore();
    d.label('title', textX, 118, 32, accent, headW);
    d.label('info', textX, 178, 14, ink, headW);
    // 刻度尺
    ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = .34; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(textX, 222); ctx.lineTo(textX + headW, 222); ctx.stroke();
    ctx.globalAlpha = .26;
    for (let i = 0; i <= 24; i++) {
      const x = textX + headW / 24 * i, long = i % 6 === 0;
      ctx.beginPath(); ctx.moveTo(x, 222); ctx.lineTo(x, long ? 232 : 227); ctx.stroke();
    }
    ctx.restore();
    // 页脚
    ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = .3; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(textX, H - 118); ctx.lineTo(x0 + cw - 38, H - 118); ctx.stroke(); ctx.restore();
  }

  return { clipping: renderClipping, airmail: renderAirmail, vinyl: renderVinyl, vertical: renderVertical, calendar: renderCalendar, sticky: renderSticky, radio: renderRadio, library: renderLibrary, typewriter: renderTypewriter, starchart: renderStarchart };
})();
