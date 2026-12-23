/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { mergeRecords } from './config.js';
import { chatDataStore } from './assets.js';
import { element } from './ui.js';
import { openEditorialDialog, editorialButton } from './editorial-common.js';
import { shelfFileId } from './bookshelf.js';

const YEAR_SCAN_KEY = 'fq_year_scan_v1';
const YEAR_SCAN_MAX_AGE = 6 * 3600 * 1000;
const READ_CJK_PER_MINUTE = 420, READ_WORDS_PER_MINUTE = 230;
// 累计时长自这一天的 v2.1.0 起记录，没有日期的部分不可能更早。
const UNDATED_FROM = '2026-12-10', UNDATED_YEAR = UNDATED_FROM.slice(0, 4);
const MIN_DAY_SECONDS = 60;

export function parseSendDate(value) {
  if (typeof value === 'number' || /^\d+$/.test(value ?? '')) return Number(value);
  const text = String(value ?? '').trim();
  if (/^\d{4}-\d\d-\d\dT/.test(text)) return Date.parse(text);
  const meridiem = text.match(/^(\w+)\s+(\d{1,2}),\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (meridiem) return Date.parse(`${meridiem[1]} ${meridiem[2]}, ${meridiem[3]} ${meridiem[4]}:${meridiem[5]} ${meridiem[6]}`);
  // 酒馆把这种「2024-7-12@01h31m37s」写法按 UTC 解析，这里保持一致。
  const humanized = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s*@(\d{1,2})h\s*(\d{1,2})m\s*(\d{1,2})s/);
  if (humanized) { const [, y, mo, d, h, mi, s] = humanized.map(Number); return Date.UTC(y, mo - 1, d, h, mi, s); }
  return NaN;
}
export function readingDayKey(time = Date.now()) {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
// 只数会被读到的正文：思维链、折叠面板、代码与标签不算。
export function readableLength(raw) {
  const text = String(raw ?? '')
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/<(think|thinking|details|style|script)\b[\s\S]*?(?:<\/\1>|$)/gi, ' ')
    .replace(/<[^<>]*>/g, ' ');
  const cjk = text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length ?? 0;
  const words = text.replace(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g, ' ').match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return { cjk, words };
}
function readingHash(text) {
  let hash = 5381;
  for (let index = 0; index < text.length; index++) hash = (hash * 33 ^ text.charCodeAt(index)) >>> 0;
  return hash.toString(36);
}
// 推算规则：按正文字数估算，但不超过这条消息到下一条消息之间的实际间隔。
// seen 在同一本书的多个聊天之间共用，分支与检查点复制出来的旧消息只算一次。
export function estimateChatReading(messages, seen = new Set(), days = {}, now = Date.now()) {
  const rows = Array.isArray(messages) ? messages.filter(item => typeof item?.mes === 'string' && !item.is_system) : [];
  // 没有回复过的聊天多半只是点开看了一眼，不当作阅读。
  if (!rows.some(item => item.is_user)) return days;
  const times = rows.map(item => parseSendDate(item.send_date));
  rows.forEach((item, index) => {
    const time = times[index];
    if (item.is_user || !(time > Date.UTC(2020, 0)) || time > now) return;
    const id = `${time}|${item.mes.length}|${readingHash(item.mes)}`;
    if (seen.has(id)) return;
    seen.add(id);
    const { cjk, words } = readableLength(item.mes);
    const gap = index + 1 < rows.length ? (times[index + 1] - time) / 1000 : Infinity;
    const seconds = Math.min((cjk / READ_CJK_PER_MINUTE + words / READ_WORDS_PER_MINUTE) * 60, Number.isNaN(gap) ? Infinity : Math.max(0, gap));
    const day = days[readingDayKey(time)] ??= [0, 0];
    day[0] += seconds; day[1] += cjk + words;
  });
  return days;
}
export function recordBookKey(key) {
  return key.match(/^(char:.+?\.(?:png|jpe?g|webp|gif|avif)):/i)?.[1] ?? key.match(/^((?:char|group):[^:]+):/)?.[1] ?? key;
}

export function summarizeYear({ records = {}, scan = {}, year }) {
  const books = new Map(), years = new Set();
  const book = key => { if (!books.has(key)) books.set(key, { key, tracked: {}, undated: 0, undatedYear: '' }); return books.get(key); };
  for (const [key, record] of Object.entries(records)) {
    const days = Object.entries(record?.readingDays ?? {}), row = book(recordBookKey(key));
    let dated = 0;
    for (const [day, seconds] of days) { row.tracked[day] = (row.tracked[day] ?? 0) + seconds; dated += seconds; }
    const rest = Math.max(0, (record?.readingSeconds ?? 0) - dated);
    if (!rest) continue;
    row.undated += rest;
    const until = days.map(([day]) => day).sort()[0]?.slice(0, 4) ?? (record.updatedAt ? readingDayKey(record.updatedAt).slice(0, 4) : '');
    if (until > row.undatedYear) row.undatedYear = until;
  }
  for (const key of Object.keys(scan)) book(key);
  const totals = {}, months = Array(12).fill(0), ranking = [];
  let seconds = 0, tracked = 0, chars = 0, unplaced = 0;
  for (const row of books.values()) {
    const estimated = scan[row.key]?.days ?? {};
    let own = 0, surplus = 0;
    for (const day of new Set([...Object.keys(row.tracked), ...Object.keys(estimated)])) {
      years.add(day.slice(0, 4));
      // 同一天既有计时又有推算时取较长的一个，不相加。
      const timed = row.tracked[day] ?? 0, value = Math.max(timed, estimated[day]?.[0] ?? 0);
      if (day >= UNDATED_FROM) surplus += value - timed;
      if (!day.startsWith(`${year}-`)) continue;
      own += value; tracked += timed; chars += estimated[day]?.[1] ?? 0;
      totals[day] = (totals[day] ?? 0) + value; months[Number(day.slice(5, 7)) - 1] += value;
    }
    const extra = Math.max(0, row.undated - surplus);
    if (extra) {
      if (row.undatedYear > UNDATED_YEAR) unplaced += extra;
      else { years.add(UNDATED_YEAR); if (String(year) === UNDATED_YEAR) { own += extra; tracked += extra; } }
    }
    if (own >= MIN_DAY_SECONDS) ranking.push({ key: row.key, seconds: own });
    seconds += own;
  }
  const readDays = Object.keys(totals).filter(day => totals[day] >= MIN_DAY_SECONDS).sort();
  let streak = 0, run = 0, previous = 0;
  for (const day of readDays) {
    const at = Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5);
    run = at === previous + 1 ? run + 1 : 1; previous = at; streak = Math.max(streak, run);
  }
  const best = readDays.reduce((top, day) => !top || totals[day] > totals[top] ? day : top, '');
  return {
    year: String(year), years: [...years].sort(), seconds, tracked, chars, unplaced, months, streak, days: readDays.length,
    best: best ? { day: best, seconds: totals[best] } : null, books: ranking.sort((a, b) => b.seconds - a.seconds),
  };
}

function readYearScan() {
  try { const saved = JSON.parse(localStorage.getItem(YEAR_SCAN_KEY)); if (saved?.books && typeof saved.books === 'object') return saved; } catch { /* 坏缓存重新统计即可。 */ }
  return { at: 0, books: {} };
}
function saveYearScan(scan) { try { localStorage.setItem(YEAR_SCAN_KEY, JSON.stringify(scan)); } catch { /* 存不下时下次重新统计。 */ } }
function scanSignature(rows) {
  return `${rows.length}-${readingHash(rows.map(row => `${row.file_name}|${row.file_size}|${row.chat_items}|${row.last_mes}`).sort().join('\n'))}`;
}
async function scanYearChats(context, headers, scan, signal, onProgress) {
  const request = async (url, body) => {
    const response = await fetch(url, { method: 'POST', headers: headers(), signal, cache: 'no-cache', body: JSON.stringify(body) });
    if (!response.ok) throw new Error('读取酒馆聊天失败，请稍后重试。');
    return response.json();
  };
  const listed = await request('/api/chats/recent', { max: 1e6, pinned: [] });
  if (!Array.isArray(listed)) throw new Error('酒馆返回的聊天列表格式无效。');
  const groups = new Map();
  for (const row of listed) {
    const key = row?.group ? `group:${row.group}` : row?.avatar ? `char:${row.avatar}` : '';
    if (key && row.file_name) groups.set(key, [...groups.get(key) ?? [], row]);
  }
  for (const key of Object.keys(scan.books)) if (!groups.has(key)) delete scan.books[key];
  // 聊天没有变化的书沿用上次结果，只重读变过的。
  const queue = [...groups].map(([key, rows]) => ({ key, rows, signature: scanSignature(rows) })).filter(item => scan.books[item.key]?.signature !== item.signature);
  const total = queue.reduce((sum, item) => sum + item.rows.length, 0);
  let done = 0, failed = 0, pausedAt = performance.now();
  onProgress(0, total);
  const worker = async () => {
    for (let item; (item = queue.shift());) {
      const seen = new Set(), days = {};
      let complete = true;
      for (const row of item.rows) {
        signal.throwIfAborted();
        try {
          const file = shelfFileId(row);
          const messages = row.group ? await request('/api/chats/group/get', { id: file })
            : await request('/api/chats/get', { ch_name: context.characters?.find(c => c?.avatar === row.avatar)?.name ?? '', file_name: file, avatar_url: row.avatar });
          estimateChatReading(messages, seen, days);
        } catch (error) {
          if (signal.aborted) throw error;
          complete = false; failed++;
        }
        onProgress(++done, total);
        if (performance.now() - pausedAt > 40) { await new Promise(resolve => setTimeout(resolve)); pausedAt = performance.now(); }
      }
      for (const day of Object.values(days)) { day[0] = Math.round(day[0]); day[1] = Math.round(day[1]); }
      scan.books[item.key] = { signature: complete ? item.signature : '', days };
    }
  };
  try {
    await Promise.all([worker(), worker()]);
    scan.at = Date.now(); scan.chats = listed.length; scan.failed = failed;
  } finally { saveYearScan(scan); }
}

export function yearDuration(seconds) {
  const minutes = Math.round(Math.max(0, seconds) / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return hours >= 100 || !rest ? `${hours} 小时` : `${hours} 小时 ${rest} 分`;
}
function yearCharsText(chars) { return chars >= 10000 ? `${(chars / 10000).toFixed(chars < 1e6 ? 1 : 0).replace(/\.0$/, '')} 万字` : `${chars.toLocaleString('zh-CN')} 字`; }
function yearDayText(day) { return `${Number(day.slice(5, 7))} 月 ${Number(day.slice(8))} 日`; }
function yearFacts(report) {
  return [
    ['阅读天数', `${report.days} 天`], ['最长连续', `${report.streak} 天`], ['读过的书', `${report.books.length} 本`],
    ['最投入的一天', report.best ? yearDuration(report.best.seconds) : '—', report.best ? yearDayText(report.best.day) : ''],
  ];
}

function drawYearReport(report, titleOf, colors = {}) {
  const canvas = document.createElement('canvas'), top = report.books.slice(0, 5), W = 1080, H = 1080 + Math.max(1, top.length) * 92;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法生成年度报告图片。');
  const paper = colors.paper || '#f6f0e3', ink = colors.ink || '#39372f', muted = colors.readingMuted || colors.muted || '#70695e', accent = colors.quote || colors.accent || '#af452f', line = colors.line || '#d8d0c0';
  const serif = '"Songti SC","Noto Serif SC","Source Han Serif SC",STSong,SimSun,serif', sans = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
  const text = (value, x, y, font, color, align = 'left', width) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(value, x, y, width); };
  const clip = (value, width) => { let short = value; while (short.length > 1 && ctx.measureText(short).width > width) short = short.slice(0, -1); return short === value ? value : `${short.slice(0, -1)}…`; };
  ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.strokeRect(40, 40, W - 80, H - 80);
  text('SELENE · READING JOURNAL', 100, 130, `500 22px ${sans}`, muted);
  text(report.year, W - 100, 136, `600 44px ${serif}`, accent, 'right');
  text('这一年，我在故事里待了', 100, 230, `30px ${serif}`, muted);
  text(yearDuration(report.seconds), 96, 340, `600 96px ${serif}`, ink, 'left', W - 200);
  if (report.chars) text(`读过约 ${yearCharsText(report.chars)}`, 100, 400, `28px ${sans}`, muted);
  const facts = yearFacts(report), column = (W - 200) / 4;
  ctx.fillStyle = line; ctx.fillRect(100, 450, W - 200, 1); ctx.fillRect(100, 590, W - 200, 1);
  facts.forEach(([label, value, hint], index) => {
    const x = 100 + index * column;
    text(value, x, 516, `600 32px ${serif}`, ink, 'left', column - 16);
    text(hint ? `${label} · ${hint}` : label, x, 556, `20px ${sans}`, muted, 'left', column - 16);
  });
  text('每月阅读', 100, 650, `600 26px ${serif}`, ink);
  const peak = Math.max(...report.months, 1), slot = (W - 200) / 12;
  report.months.forEach((value, index) => {
    const height = value ? Math.max(4, value / peak * 150) : 2, x = 100 + index * slot;
    ctx.fillStyle = value ? accent : line; ctx.globalAlpha = value ? .45 + .55 * value / peak : 1;
    ctx.fillRect(x + 8, 850 - height, slot - 16, height); ctx.globalAlpha = 1;
    text(String(index + 1), x + slot / 2, 886, `20px ${sans}`, muted, 'center');
  });
  text('看得最多的书', 100, 960, `600 26px ${serif}`, ink);
  top.forEach((item, index) => {
    const y = 1024 + index * 92, value = yearDuration(item.seconds);
    text(String(index + 1), 100, y, `600 30px ${serif}`, accent);
    ctx.font = `600 30px ${serif}`;
    text(clip(titleOf(item.key), 560), 150, y, `600 30px ${serif}`, ink);
    text(value, W - 100, y, `24px ${sans}`, muted, 'right');
    ctx.fillStyle = line; ctx.fillRect(150, y + 22, W - 250, 5);
    ctx.fillStyle = accent; ctx.fillRect(150, y + 22, (W - 250) * item.seconds / top[0].seconds, 5);
  });
  if (report.seconds > report.tracked + 60) text('含按聊天记录推算的时间', W / 2, H - 68, `20px ${sans}`, muted, 'center');
  return canvas;
}

export function openYearReport(reader) {
  const context = reader.host.context(), headers = context.getRequestHeaders ?? reader.host.core?.getRequestHeaders;
  const dialog = openEditorialDialog({ id: 'fq-year-dialog', title: '年度阅读报告', signal: reader.abort.signal, onToast: text => reader.notice(text) });
  const scan = readYearScan(), thisYear = String(new Date().getFullYear());
  let year = thisYear, records = {}, report = null, scanning = null, renderedAt = 0;
  const characters = new Map((context.characters ?? []).filter(c => c?.avatar).map(c => [`char:${c.avatar}`, c]));
  const titleOf = key => (key.startsWith('group:') ? context.groups?.find(g => `group:${g.id}` === key)?.name : characters.get(key)?.name) || key.replace(/^(char|group):/, '').replace(/\.[a-z]+$/i, '') || '未命名故事';
  const view = element('div', { class: 'fq-year-view' });
  const status = element('span', { role: 'status', 'aria-live': 'polite' });
  const bar = element('i', { hidden: '' });
  const rescan = editorialButton('重新统计', () => scanning ? scanning.abort() : runScan());
  const save = editorialButton('保存为图片', () => dialog.run(() => {
    drawYearReport(report, titleOf, reader.panel.fqResolvedColors).toBlob(blob => {
      if (!blob) { reader.notice('设备未能生成图片，请稍后重试。'); return; }
      const url = URL.createObjectURL(blob), link = element('a', { href: url, download: `${report.year}-年度阅读报告.png` });
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
      reader.notice('已保存年度阅读报告。');
    }, 'image/png');
  }));
  save.classList.add('fq-primary');
  save.disabled = true;
  dialog.body.append(view);
  dialog.card.append(element('div', { class: 'fq-year-foot' }, [element('div', { class: 'fq-year-status' }, [status, bar]), rescan, save]));

  function render() {
    renderedAt = performance.now();
    report = summarizeYear({ records, scan: scan.books, year });
    const years = [...new Set([...report.years, thisYear])].sort(), at = years.indexOf(year);
    const step = (label, text, target) => { const node = editorialButton(text, () => {
      year = target; render();
      const buttons = [...view.querySelectorAll('.fq-year-nav button')];
      (buttons.find(item => item.getAttribute('aria-label') === label && !item.disabled) ?? buttons.find(item => !item.disabled))?.focus();
    }); node.setAttribute('aria-label', label); node.disabled = !target; return node; };
    const peak = Math.max(...report.months, 1), first = report.books[0];
    save.disabled = !report.seconds;
    view.replaceChildren(
      element('div', { class: 'fq-year-nav' }, [step('上一年', '‹', years[at - 1]), element('strong', { text: year }), step('下一年', '›', years[at + 1])]),
      element('section', { class: 'fq-year-hero' }, [
        element('small', { text: year === thisYear ? '今年读了' : '这一年读了' }), element('strong', { text: yearDuration(report.seconds) }),
        element('span', { text: report.seconds ? [report.chars ? `约 ${yearCharsText(report.chars)}` : '', first ? `看得最多的是《${titleOf(first.key)}》` : ''].filter(Boolean).join(' · ') : scanning ? '正在从以前的聊天里统计…' : '这一年还没有可统计的阅读记录。' }),
      ]),
      element('div', { class: 'fq-year-facts' }, yearFacts(report).map(([label, value, hint]) => element('div', {}, [element('b', { text: value }), element('small', { text: hint ? `${label} · ${hint}` : label })]))),
      element('section', {}, [
        element('h3', { text: '每月阅读' }),
        element('div', { class: 'fq-year-months' }, report.months.map((value, index) => element('div', { title: `${index + 1} 月 · ${yearDuration(value)}`, 'aria-label': `${index + 1} 月 ${yearDuration(value)}`, role: 'img' }, [
          element('i', { style: `height:${value ? Math.max(4, value / peak * 100) : 0}%` }), element('small', { text: String(index + 1) }),
        ]))),
      ]),
      ...(first ? [element('section', {}, [
        element('h3', { text: '看得最多的书' }),
        element('ol', { class: 'fq-year-books' }, report.books.slice(0, 10).map((item, index) => {
          const avatar = item.key.startsWith('char:') && characters.get(item.key)?.avatar, cover = element('span', { class: 'fq-year-cover', text: titleOf(item.key).slice(0, 1), 'aria-hidden': 'true' });
          if (avatar) {
            const image = element('img', { src: `/thumbnail?type=avatar&file=${encodeURIComponent(avatar)}`, alt: '', loading: 'lazy', decoding: 'async' });
            image.addEventListener('error', () => image.remove(), { once: true }); cover.append(image);
          }
          return element('li', {}, [element('em', { text: String(index + 1) }), cover, element('div', {}, [
            element('span', { text: titleOf(item.key) }), element('b', { text: yearDuration(item.seconds) }),
            element('i', { style: `width:${Math.max(2, item.seconds / first.seconds * 100)}%` }),
          ])]);
        })),
      ])] : []),
      element('details', { class: 'fq-year-note' }, [
        element('summary', { text: '时间是怎么算的' }),
        element('p', { text: `插件实际计时 ${yearDuration(report.tracked)}，从聊天记录推算 ${yearDuration(report.seconds - report.tracked)}。` }),
        element('p', { text: `装插件以前没有计时，所以按聊天里每条回复的日期和字数推算：每分钟约 ${READ_CJK_PER_MINUTE} 字，并且不超过这条到下一条消息之间的真实间隔。同一天两种都有时取较长的一个，不会相加。` }),
        element('p', { text: '分支聊天里重复的内容只算一次；没有日期、已删除的聊天和从未回复过的聊天不计入。聊天内容只在本机读取，不会上传。' }),
        ...(report.unplaced ? [element('p', { text: `另有 ${yearDuration(report.unplaced)} 是升级前的累计时长，无法确定属于哪一年，没有计入。` })] : []),
      ]),
    );
  }
  function showStatus(message = '') {
    rescan.textContent = scanning ? '停止' : '重新统计'; bar.hidden = !scanning;
    status.textContent = message || (scan.at ? `已统计 ${scan.chats} 个聊天${scan.failed ? `，${scan.failed} 个读取失败` : ''}` : '以前的聊天还没有统计');
  }
  async function runScan() {
    if (!headers) { showStatus('当前酒馆缺少聊天读取接口，只显示插件计时。'); return; }
    const task = scanning = new AbortController(), stop = () => task.abort();
    dialog.signal.addEventListener('abort', stop, { once: true });
    bar.style.width = '0'; showStatus('正在查找以前的聊天…'); render();
    let message = '';
    try {
      await scanYearChats(context, headers, scan, task.signal, (done, total) => {
        bar.style.width = `${total ? done / total * 100 : 100}%`;
        if (total) status.textContent = `正在统计以前的聊天 ${done} / ${total}`;
        if (performance.now() - renderedAt > 1500 && !view.contains(document.activeElement)) render();
      });
    } catch (error) {
      if (dialog.signal.aborted) return;
      message = task.signal.aborted ? '已停止，下次会接着统计。' : error.message || '统计失败，请稍后重试。';
    } finally { dialog.signal.removeEventListener('abort', stop); if (scanning === task) scanning = null; }
    render(); showStatus(message);
  }
  dialog.run(async () => {
    try {
      await reader.flushPendingChatData();
      for (const item of await chatDataStore('list')) if (item?.key && item.record) records[item.key] = item.record;
    } catch { reader.notice('本机阅读记录读取不完整，先按已载入的部分统计。'); }
    for (const [key, record] of Object.entries(reader.state.records ?? {})) records[key] = mergeRecords(records[key], record);
    if (dialog.signal.aborted) return;
    render(); showStatus();
    if (Date.now() - scan.at > YEAR_SCAN_MAX_AGE) await runScan();
  });
}
