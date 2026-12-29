/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { bindReaderModal, fitReaderOverlay, dismissOverlay } from './ui.js';
import { sharePeople, privateTokens } from './share-privacy.js';
import { generateEpubCoverBytes, injectEpubCover } from './epub-cover.js';
import { getReplacementRules, compileReplacementMatcher } from './text-replacer.js';
import { detectAutoChapterTitle } from './radar-timeline.js';

let closeEbookDialog = null;
const encoder = new TextEncoder();
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeExcludeTags(value) {
  return [...new Set(String(value ?? '')
    .split(/[,\s，、;；]+/)
    .map(tag => tag.trim().replace(/^<\/?/, '').replace(/\/?>$/, '').toLowerCase())
    .filter(tag => /^[\p{L}][\p{L}\p{N}:_-]*$/u.test(tag)))];
}

function stripCustomExcludedTags(text, tags = []) {
  for (const rawTag of tags) {
    const tag = String(rawTag ?? '').trim();
    if (!/^[\p{L}][\p{L}\p{N}:_-]*$/u.test(tag)) continue;
    const matcher = new RegExp('<\\/?' + tag + '(?=[\\s/>])[^>]*>', 'gi');
    const ranges = [];
    let depth = 0;
    let start = -1;
    let match;
    while ((match = matcher.exec(text))) {
      const token = match[0];
      if (/^<\//.test(token)) {
        if (depth > 0) {
          depth--;
          if (depth === 0) ranges.push([start, matcher.lastIndex]);
        }
      } else if (/\/\s*>$/.test(token)) {
        if (depth === 0) ranges.push([match.index, matcher.lastIndex]);
      } else {
        if (depth === 0) start = match.index;
        depth++;
      }
    }
    for (let i = ranges.length - 1; i >= 0; i--) {
      const [from, to] = ranges[i];
      text = text.slice(0, from) + text.slice(to);
    }
    text = text.replace(new RegExp('<\\/?' + tag + '(?=[\\s/>])[^>]*>', 'gi'), '');
  }
  return text;
}

function cleanMessageText(raw, { cleanOOC = true, excludeTags = [] } = {}) {
  let text = String(raw ?? '').replace(/\r\n?/g, '\n');
  if (cleanOOC) {
    text = text
      .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, '')
      .replace(/<details\b[^>]*>[\s\S]*?<\/details>/gi, '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/^\s*(?:\(?\s*OOC\s*[:：]|（\s*OOC\s*[:：]|\[OOC\b)[^\n]*$/gim, '');
    text = stripCustomExcludedTags(text, excludeTags);
  }
  return text
    .replace(/<\/h[1-3]>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
function chapterHeading(index, meta, fallbackName, useCustomTitles) {
  const custom = useCustomTitles ? meta?.[String(index)] : null;
  if (custom?.title) return custom.tag ? `[${custom.tag}] ${custom.title}` : custom.title;
  const tag = custom?.tag ? `[${custom.tag}] ` : '';
  return `${tag}第 ${index + 1} 章${fallbackName ? ` · ${fallbackName}` : ''}`;
}

function applyPrivacyText(text, people) {
  if (!text || !people?.length) return text;
  return privateTokens(String(text), people, true).map(t => t.mask ? `人物${(t.mask.index ?? 0) + 1}` : t.value).join('');
}

export function applyRulesToPlainText(text, rules = []) {
  const source = String(text ?? '');
  const matcher = compileReplacementMatcher(rules);
  if (!source || !matcher) return source;
  return source.replace(matcher.regex, match => String(matcher.map.get(match).replace ?? ''));
}

export function filterMessagesByScope(messages = [], { rangeMode = 'all', startChapter = 1, endChapter = messages.length, volumeTag = '', titles = {} } = {}) {
  const total = Array.isArray(messages) ? messages.length : 0;
  const list = [];
  if (!total) return list;
  let from = 1, to = total;
  if (rangeMode === 'range') {
    const a = Math.max(1, Math.min(total, Math.floor(Number(startChapter) || 1)));
    const b = Math.max(1, Math.min(total, Math.floor(Number(endChapter) || total)));
    from = Math.min(a, b); to = Math.max(a, b);
  }
  for (let i = 0; i < total; i++) {
    const msg = messages[i];
    if (!msg) continue;
    if (rangeMode === 'range' && (i + 1 < from || i + 1 > to)) continue;
    if (rangeMode === 'volume') {
      const tag = String(titles?.[String(i)]?.tag || '').trim() || '未分卷';
      if (tag !== volumeTag) continue;
    }
    list.push({ index: i, msg });
  }
  return list;
}

export function collectBookChapters(messages, options = {}, privacyPeople = null) {
  const chapters = [];
  const { cleanOOC = true, useCustomTitles = true, titles = {}, privacy = false, excludeTags = [], excludeUser = false, replacementRules = [] } = options;
  const scoped = filterMessagesByScope(messages, options);
  const hasRules = Array.isArray(replacementRules) && replacementRules.length > 0;
  for (const { index: i, msg } of scoped) {
    if (!msg || msg.is_system) continue;
    if (excludeUser && msg.is_user) continue;
    const rawMes = msg.mes ?? msg.text ?? '';
    let body = cleanMessageText(rawMes, { cleanOOC, excludeTags });
    if (!body) continue;
    let speaker = String(msg.name ?? (msg.is_user ? '我' : '角色'));
    const manualMeta = useCustomTitles ? titles?.[String(i)] : null;
    const autoTitle = useCustomTitles && !manualMeta?.title ? detectAutoChapterTitle(rawMes) : '';
    let heading = manualMeta?.title
      ? chapterHeading(i, titles, speaker, true)
      : autoTitle
        ? `${manualMeta?.tag ? `[${manualMeta.tag}] ` : ''}${autoTitle}`
        : chapterHeading(i, titles, speaker, useCustomTitles);
    // 在替换、匿名化前比对，单换行标题也只去掉首行，保留只有章名的短消息。
    if (autoTitle) {
      const lineEnd = body.indexOf('\n');
      if (lineEnd >= 0 && body.slice(0, lineEnd).replace(/^#{1,4}\s+/, '').trim() === autoTitle) {
        body = body.slice(lineEnd + 1).trimStart();
      }
    }
    if (hasRules) {
      body = applyRulesToPlainText(body, replacementRules);
      heading = applyRulesToPlainText(heading, replacementRules);
    }
    if (privacy && privacyPeople?.length) {
      body = applyPrivacyText(body, privacyPeople);
      speaker = applyPrivacyText(speaker, privacyPeople);
      heading = applyPrivacyText(heading, privacyPeople);
    }
    const paragraphs = body.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    chapters.push({ index: i, speaker, isUser: Boolean(msg.is_user), heading, paragraphs });
  }
  return chapters;
}

function collectBookNotes(annotations, options, privacyPeople, exportedIndices = null) {
  if (!options.includeNotes || !Array.isArray(annotations) || !annotations.length) return [];
  const hasRules = Array.isArray(options.replacementRules) && options.replacementRules.length > 0;
  return annotations.filter(mark => !exportedIndices || exportedIndices.has(mark.id)).map(mark => {
    let quote = String(mark.quote ?? '').trim();
    let note = String(mark.note ?? '').trim();
    if (hasRules) quote = applyRulesToPlainText(quote, options.replacementRules);
    if (options.privacy && privacyPeople?.length) {
      quote = applyPrivacyText(quote, privacyPeople);
      note = applyPrivacyText(note, privacyPeople);
    }
    return { id: mark.id, style: mark.style, quote, note };
  }).filter(item => item.quote);
}

function buildTxt(title, author, chapters, notes) {
  const lines = [title, author ? `作者：${author}` : '', `导出时间：${new Date().toLocaleString()}`, '', '='.repeat(36), ''];
  for (const ch of chapters) {
    lines.push(ch.heading, '-'.repeat(24), ...ch.paragraphs.flatMap(p => [p, '']), '');
  }
  if (notes.length) {
    lines.push('='.repeat(36), '附：阅读摘录与批注', '');
    for (const item of notes) {
      lines.push(`「${item.quote}」`);
      if (item.note) lines.push(`  批注：${item.note}`);
      lines.push(`  —— 第 ${item.id + 1} 层`, '');
    }
  }
  return lines.join('\n');
}

function buildHtml(title, author, chapters, notes) {
  const tocItems = chapters.map((ch, idx) => `<li><a href="#ch-${idx + 1}">${escapeHtml(ch.heading)}</a></li>`).join('');
  const noteToc = notes.length ? '<li><a href="#fq-appendix-notes">附：阅读摘录与批注</a></li>' : '';
  const bodyHtml = chapters.map((ch, idx) => `
    <article class="chapter" id="ch-${idx + 1}">
      <h2>${escapeHtml(ch.heading)}</h2>
      ${ch.paragraphs.map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('\n')}
    </article>`).join('\n');
  const notesHtml = notes.length ? `
    <section class="appendix" id="fq-appendix-notes">
      <h2>附：阅读摘录与批注</h2>
      ${notes.map(item => `
        <blockquote>
          <p>${escapeHtml(item.quote)}</p>
          ${item.note ? `<p class="note">批注：${escapeHtml(item.note)}</p>` : ''}
          <footer>第 ${item.id + 1} 层</footer>
        </blockquote>`).join('\n')}
    </section>` : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root{--paper:#f6f0e3;--ink:#39372f;--muted:#70695e;--accent:#af452f;--line:#d8d0c0}
  *{box-sizing:border-box}
  body{margin:0;background:var(--paper);color:var(--ink);font:18px/1.95 "Noto Serif SC","Songti SC",Georgia,serif;padding:40px 20px 80px}
  main{max-width:740px;margin:0 auto}
  header{text-align:center;padding:24px 0 36px;border-bottom:1px solid var(--line);margin-bottom:32px}
  h1{margin:0 0 10px;font-size:30px;letter-spacing:.04em}
  .meta{color:var(--muted);font-size:14px}
  nav.toc{padding:18px 22px;border:1px solid var(--line);border-radius:12px;margin-bottom:40px;background:rgba(255,255,255,.35)}
  nav.toc h2{margin:0 0 10px;font-size:16px;color:var(--accent)}
  nav.toc ol{margin:0;padding-left:20px;columns:2;column-gap:28px;font-size:14px;line-height:1.8}
  nav.toc a{color:var(--ink);text-decoration:none}
  nav.toc a:hover{color:var(--accent);text-decoration:underline}
  article.chapter{margin-bottom:48px;padding-bottom:32px;border-bottom:1px dashed var(--line)}
  article.chapter h2{font-size:21px;color:var(--accent);margin:0 0 18px}
  article.chapter p{margin:0 0 1em;text-indent:2em;white-space:pre-wrap}
  .appendix blockquote{margin:0 0 18px;padding:12px 16px;border-left:3px solid var(--accent);background:rgba(255,255,255,.35);border-radius:0 8px 8px 0}
  .appendix .note{color:var(--accent);font-size:15px;margin-top:8px}
  .appendix footer{font-size:12px;color:var(--muted);margin-top:6px}
  @media (max-width:640px){nav.toc ol{columns:1}body{font-size:16px;padding:24px 14px 64px}}
</style>
</head>
<body>
<main>
  <header>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">${author ? `作者：${escapeHtml(author)} · ` : ''}共 ${chapters.length} 章 · 由书籍模式导出</div>
  </header>
  <nav class="toc"><h2>目录</h2><ol>${tocItems}${noteToc}</ol></nav>
  ${bodyHtml}
  ${notesHtml}
</main>
</body>
</html>`;
}

// 纯前端无依赖 ZIP (STORE) 打包器，用于直接生成标准 EPUB 3 文件。
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = file.data instanceof Uint8Array ? file.data : encoder.encode(file.data);
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);
    offset += local.length + data.length;
  }
  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/epub+zip' });
}

async function buildEpub(title, author, chapters, notes, includeCover = true, coverColors = {}) {
  const uid = `urn:uuid:fqr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const files = [
    { name: 'mimetype', data: 'application/epub+zip' },
    {
      name: 'META-INF/container.xml',
      data: `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
    },
    {
      name: 'OEBPS/style.css',
      data: `body{font-family:serif;line-height:1.9;margin:1.2em;color:#2c2a25}h1,h2{color:#8c3a27;line-height:1.4}p{text-indent:2em;margin:0 0 .9em}blockquote{border-left:3px solid #8c3a27;padding:.4em .8em;margin:0 0 1em;background:#faf6ee}.note{color:#8c3a27;font-size:.92em}`,
    },
  ];
  const manifest = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="css" href="style.css" media-type="text/css"/>`,
  ];
  const spine = [];
  const navItems = [];
  chapters.forEach((ch, idx) => {
    const id = `ch-${String(idx + 1).padStart(4, '0')}`;
    const href = `${id}.xhtml`;
    manifest.push(`<item id="${id}" href="${href}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="${id}"/>`);
    navItems.push(`<li><a href="${href}">${escapeHtml(ch.heading)}</a></li>`);
    const body = ch.paragraphs.map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`).join('\n');
    files.push({
      name: `OEBPS/${href}`,
      data: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN"><head><meta charset="utf-8"/><title>${escapeHtml(ch.heading)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body><h2>${escapeHtml(ch.heading)}</h2>\n${body}\n</body></html>`,
    });
  });
  if (notes.length) {
    manifest.push(`<item id="notes" href="notes.xhtml" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="notes"/>`);
    navItems.push(`<li><a href="notes.xhtml">附：阅读摘录与批注</a></li>`);
    const notesBody = notes.map(item => `<blockquote><p>${escapeHtml(item.quote)}</p>${item.note ? `<p class="note">批注：${escapeHtml(item.note)}</p>` : ''}<p><small>第 ${item.id + 1} 层</small></p></blockquote>`).join('\n');
    files.push({
      name: 'OEBPS/notes.xhtml',
      data: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN"><head><meta charset="utf-8"/><title>阅读摘录与批注</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body><h2>附：阅读摘录与批注</h2>\n${notesBody}\n</body></html>`,
    });
  }
  files.push({
    name: 'OEBPS/nav.xhtml',
    data: `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN"><head><meta charset="utf-8"/><title>目录</title><link rel="stylesheet" type="text/css" href="style.css"/></head><body><nav epub:type="toc"><h1>${escapeHtml(title)}</h1><ol>${navItems.join('')}</ol></nav></body></html>`,
  });
  const coverBytes = includeCover ? await generateEpubCoverBytes({ title, author, colors: coverColors }) : null;
  const coverMeta = injectEpubCover({ files, manifest, spine, coverBytes, title });
  files.push({
    name: 'OEBPS/content.opf',
    data: `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${uid}</dc:identifier><dc:title>${escapeHtml(title)}</dc:title><dc:creator>${escapeHtml(author || '书籍模式')}</dc:creator><dc:language>zh-CN</dc:language><meta property="dcterms:modified">${modified}</meta>${coverMeta}</metadata><manifest>${manifest.join('')}</manifest><spine>${spine.join('')}</spine></package>`,
  });
  return buildZip(files);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function openEbookDialog({ context = null, bookKey = '', currentChapterId = 0, enableTextReplacer = false, messages = [], bookTitle = '未命名故事', authorName = '', record = {}, annotations = [], shareSettings = null, coverColors = {}, onToast = () => {}, signal }) {
  closeEbookDialog?.();
  document.getElementById('fq-ebook-dialog')?.remove();
  const dialog = el('div', { id: 'fq-ebook-dialog', className: 'fq-ebook-overlay', role: 'dialog', ariaModal: 'true', ariaLabel: '导出电子书' });
  const card = el('div', { className: 'fq-ebook-card' });
  let restoreViewport = () => {}, releaseModal = () => {};
  const close = () => { restoreViewport(); releaseModal(); signal?.removeEventListener('abort', close); dismissOverlay(dialog, signal); if (closeEbookDialog === close) closeEbookDialog = null; };
  closeEbookDialog = close;

  const totalChapters = Math.max(1, messages.length);
  const volumeTags = [...new Set(Object.values(record?.titles ?? {}).map(item => String(item?.tag || '').trim()).filter(Boolean))];
  const rules = bookKey ? getReplacementRules(bookKey) : [];

  const titleInput = el('input', { className: 'fq-input', type: 'text', value: String(bookTitle || '未命名故事').slice(0, 60), maxLength: 60 });
  const authorInput = el('input', { className: 'fq-input', type: 'text', value: String(authorName || '').slice(0, 40), maxLength: 40, placeholder: '可选，显示在封面/扉页' });
  const formatSelect = el('select', { className: 'fq-select' },
    el('option', { value: 'epub', textContent: 'EPUB 电子书（Kindle / Apple Books / 微信读书）' }),
    el('option', { value: 'html', textContent: '精排单页 HTML（带目录，浏览器直接阅读）' }),
    el('option', { value: 'txt', textContent: '纯文本 TXT（轻量通用）' }),
  );
  const rangeSelect = el('select', { className: 'fq-select' },
    el('option', { value: 'all', textContent: `全部章节（共 ${messages.length} 章）` }),
    el('option', { value: 'range', textContent: '指定起止章节' }),
    ...(volumeTags.length ? [el('option', { value: 'volume', textContent: '按目录分卷导出' })] : []),
  );
  const startInput = el('input', { className: 'fq-input', type: 'number', min: '1', max: String(totalChapters), value: '1', ariaLabel: '起始章节' });
  const endInput = el('input', { className: 'fq-input', type: 'number', min: '1', max: String(totalChapters), value: String(totalChapters), ariaLabel: '结束章节' });
  const locateCurrentBtn = el('button', {
    className: 'fq-button', type: 'button', textContent: '定位当前章',
    onclick: () => {
      const floor = Math.max(1, Math.min(totalChapters, (Number(currentChapterId) || 0) + 1));
      startInput.value = String(floor);
      endInput.value = String(totalChapters);
    },
  });
  const rangeRow = el('div', { className: 'fq-ebook-range', hidden: true },
    el('span', { textContent: '第' }), startInput, el('span', { textContent: '至' }), endInput, el('span', { textContent: '章' }), locateCurrentBtn,
  );
  const volumeSelect = el('select', { className: 'fq-select', ariaLabel: '选择分卷' },
    ...[...volumeTags, '未分卷'].map(tag => el('option', { value: tag, textContent: tag })),
  );
  const volumeRow = el('label', { className: 'fq-ebook-field', hidden: true }, el('span', { textContent: '分卷' }), volumeSelect);
  rangeSelect.addEventListener('change', () => {
    rangeRow.hidden = rangeSelect.value !== 'range';
    volumeRow.hidden = rangeSelect.value !== 'volume';
  });
  const cleanOOC = el('input', { type: 'checkbox', checked: true });
  const excludeUser = el('input', { type: 'checkbox', checked: false });
  const applyReplacer = el('input', { type: 'checkbox', checked: Boolean(enableTextReplacer && rules.length) });
  const excludeTagsInput = el('input', {
    className: 'fq-ebook-filter-input',
    type: 'text',
    value: '',
    placeholder: '例如：analysis, reasoning, status',
    disabled: false,
  });
  cleanOOC.addEventListener('change', () => { excludeTagsInput.disabled = !cleanOOC.checked; });
  const useCustomTitles = el('input', { type: 'checkbox', checked: true });
  const includeNotes = el('input', { type: 'checkbox', checked: annotations.length > 0 });
  const applyPrivacy = el('input', { type: 'checkbox', checked: Boolean(shareSettings?.privacy?.enabled) });
  const includeEpubCover = el('input', { type: 'checkbox', checked: true });

  const checkRow = (input, label) => el('label', { className: 'fq-ebook-check' }, input, el('span', { textContent: label }));
  const coverOption = checkRow(includeEpubCover, 'EPUB 自动生成精美封面');
  coverOption.hidden = formatSelect.value !== 'epub';
  formatSelect.addEventListener('change', () => { coverOption.hidden = formatSelect.value !== 'epub'; });
  const exportBtn = el('button', {
    className: 'fq-button fq-primary', type: 'button', textContent: '立即导出',
    onclick: async () => {
      const title = titleInput.value.trim() || '未命名故事';
      const author = authorInput.value.trim();
      const privacyPeople = applyPrivacy.checked
        ? sharePeople(context ?? { chat: messages }).map(p => ({ ...p, mode: 'hidden' }))
        : null;
      const options = {
        rangeMode: rangeSelect.value,
        startChapter: Number(startInput.value) || 1,
        endChapter: Number(endInput.value) || messages.length,
        volumeTag: volumeSelect.value,
        excludeUser: excludeUser.checked,
        replacementRules: rules.length && applyReplacer.checked ? rules : [],
        cleanOOC: cleanOOC.checked,
        excludeTags: normalizeExcludeTags(excludeTagsInput.value),
        useCustomTitles: useCustomTitles.checked,
        includeNotes: includeNotes.checked,
        privacy: applyPrivacy.checked,
        titles: record?.titles ?? {},
      };
      const chapters = collectBookChapters(messages, options, privacyPeople);
      if (!chapters.length) { onToast('当前范围内没有可导出的正文'); return; }
      const exportedIndices = rangeSelect.value === 'all' && !options.excludeUser ? null : new Set(chapters.map(ch => ch.index));
      const notes = collectBookNotes(annotations, options, privacyPeople, exportedIndices);
      const safeName = title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 50) || 'story';
      const fmt = formatSelect.value;
      if (fmt === 'txt') {
        downloadBlob(new Blob([buildTxt(title, author, chapters, notes)], { type: 'text/plain;charset=utf-8' }), `${safeName}.txt`);
      } else if (fmt === 'html') {
        downloadBlob(new Blob([buildHtml(title, author, chapters, notes)], { type: 'text/html;charset=utf-8' }), `${safeName}.html`);
      } else {
        let epubBlob;
        try { epubBlob = await buildEpub(title, author, chapters, notes, includeEpubCover.checked, coverColors); }
        catch (error) {
          if (!includeEpubCover.checked) throw error;
          onToast('封面生成失败，正在尝试无封面导出。');
          epubBlob = await buildEpub(title, author, chapters, notes, false, coverColors);
        }
        downloadBlob(epubBlob, `${safeName}.epub`);
      }
      onToast(`已导出 ${fmt.toUpperCase()}（共 ${chapters.length} 章${notes.length ? `，含 ${notes.length} 条摘录` : ''}）`);
      close();
    },
  });

  card.append(
    el('div', { className: 'fq-ebook-head' },
      el('div', { className: 'fq-sheet-title', textContent: '导出整本电子书' }),
      el('button', { className: 'fq-icon-button fq-dialog-close', type: 'button', textContent: '关闭', onclick: close }),
    ),
    el('div', { className: 'fq-ebook-body' },
      el('label', { className: 'fq-ebook-field' }, el('span', { textContent: '书名' }), titleInput),
      el('label', { className: 'fq-ebook-field' }, el('span', { textContent: '作者 / 署名' }), authorInput),
      el('label', { className: 'fq-ebook-field' }, el('span', { textContent: '导出格式' }), formatSelect),
      el('label', { className: 'fq-ebook-field' }, el('span', { textContent: '导出范围' }), rangeSelect),
      rangeRow,
      volumeRow,
      el('div', { className: 'fq-ebook-checks' },
        checkRow(excludeUser, '仅导出角色正文（跳过我的消息楼层）'),
        ...(rules.length ? [checkRow(applyReplacer, `套用阅读替换词典（${rules.length} 条有效规则）`)] : []),
        checkRow(cleanOOC, '自动过滤思考过程 / 折叠块 / 代码块 / OOC 行'),
        coverOption,
        el('label', { className: 'fq-ebook-filter-field' },
          el('span', { textContent: '自定义排除标签' }),
          excludeTagsInput,
          el('small', { textContent: '多个标签用逗号分隔；填写标签名即可，无需尖括号，标签内部内容也会一并过滤' }),
        ),
        checkRow(useCustomTitles, '使用自定义与自动识别的章节名与剧情卷标'),
        checkRow(includeNotes, `文末附带当前范围内的划线与批注（${annotations.length} 条）`),
        checkRow(applyPrivacy, '应用分享隐私替换（自动隐藏/替换角色与用户名）'),
      ),
    ),
    el('div', { className: 'fq-ebook-foot' },
      el('button', { className: 'fq-button', type: 'button', textContent: '取消', onclick: close }),
      exportBtn,
    ),
  );
  dialog.append(card);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  releaseModal = bindReaderModal(dialog, close, signal);
  document.body.append(dialog); restoreViewport = fitReaderOverlay(dialog, signal);
  signal?.addEventListener('abort', close, { once: true });
  titleInput.focus({ preventScroll: true });
}
