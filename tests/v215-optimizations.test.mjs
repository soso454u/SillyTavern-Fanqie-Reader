/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { exportShareLibrary, importShareLibrary, readShareLibrary, shareStorageKey } from '../src/share-settings.js';
import { exportListenPrefs, importListenPrefs } from '../src/listen.js';
import { summarizeBackup } from '../src/data-manager.js';
import { pruneCommentChapters, setChapterComments, exportCommentData } from '../src/para-comments.js';
import { prepareDialogueSpeakers, detectParagraphSpeaker } from '../src/dialogue-tint.js';
import { buildSearchSegments, searchChatMessages, parseCrossQuery } from '../src/cross-search.js';
import { restoreReplacedText, applyTextReplacements } from '../src/text-replacer.js';
import { annotateLoreTerms, clearLoreAnnotations } from '../src/lore-popover.js';
import { FocusSpotlightController } from '../src/reading-modes.js';

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
    clear: () => data.clear(),
  };
}

function createFakeDom() {
  class FakeNode {
    constructor(nodeType, text = '') {
      this.nodeType = nodeType;
      this.nodeValue = text;
      this.parentNode = null;
      this.childNodes = [];
    }
    get isConnected() {
      let cur = this;
      while (cur.parentNode) cur = cur.parentNode;
      return cur.nodeType === 9;
    }
    get parentElement() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; }
    get textContent() {
      if (this.nodeType === 3) return this.nodeValue;
      return this.childNodes.map(c => c.textContent).join('');
    }
    set textContent(v) {
      if (this.nodeType === 3) { this.nodeValue = String(v); return; }
      this.childNodes = v ? [new FakeText(String(v))] : [];
      if (this.childNodes[0]) this.childNodes[0].parentNode = this;
    }
    append(...nodes) {
      for (const n of nodes) {
        if (n.nodeType === 11) {
          this.append(...n.childNodes.slice());
          n.childNodes = [];
        } else {
          if (n.parentNode) {
            const idx = n.parentNode.childNodes.indexOf(n);
            if (idx >= 0) n.parentNode.childNodes.splice(idx, 1);
          }
          n.parentNode = this;
          this.childNodes.push(n);
        }
      }
    }
    replaceWith(...nodes) {
      const parent = this.parentNode;
      if (!parent) return;
      const idx = parent.childNodes.indexOf(this);
      if (idx < 0) return;
      const expanded = [];
      for (const n of nodes) {
        if (n.nodeType === 11) expanded.push(...n.childNodes.slice());
        else expanded.push(n);
      }
      for (const n of expanded) n.parentNode = parent;
      parent.childNodes.splice(idx, 1, ...expanded);
      this.parentNode = null;
    }
    normalize() {
      let i = 0;
      while (i < this.childNodes.length) {
        const cur = this.childNodes[i];
        if (cur.nodeType === 3) {
          if (!cur.nodeValue) { cur.parentNode = null; this.childNodes.splice(i, 1); continue; }
          while (i + 1 < this.childNodes.length && this.childNodes[i + 1].nodeType === 3) {
            cur.nodeValue += this.childNodes[i + 1].nodeValue;
            this.childNodes[i + 1].parentNode = null;
            this.childNodes.splice(i + 1, 1);
          }
        } else if (cur.childNodes?.length) {
          cur.normalize();
        }
        i++;
      }
    }
    contains(other) {
      for (let cur = other; cur; cur = cur.parentNode) if (cur === this) return true;
      return false;
    }
  }
  class FakeText extends FakeNode {
    constructor(text) { super(3, text); }
  }
  class FakeFragment extends FakeNode {
    constructor() { super(11); }
  }
  class FakeElement extends FakeNode {
    constructor(tagName) {
      super(1);
      this.tagName = tagName.toUpperCase();
      this.attributes = new Map();
      this.dataset = {};
      this.listeners = new Map();
      this.classList = {
        _set: new Set(),
        add: (...names) => names.forEach(n => this.classList._set.add(n)),
        remove: (...names) => names.forEach(n => this.classList._set.delete(n)),
        contains: n => this.classList._set.has(n),
      };
    }
    get parentElement() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; }
    setAttribute(name, value) {
      this.attributes.set(name, String(value));
      if (name === 'class') this.classList._set = new Set(String(value).split(/\s+/).filter(Boolean));
      if (name.startsWith('data-')) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(value);
      }
    }
    getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
    hasAttribute(name) { return this.attributes.has(name); }
    removeAttribute(name) {
      this.attributes.delete(name);
      if (name.startsWith('data-')) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        delete this.dataset[camel];
      }
    }
    addEventListener(type, fn, opts = {}) {
      if (opts.signal?.aborted) return;
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      const set = this.listeners.get(type);
      set.add(fn);
      opts.signal?.addEventListener('abort', () => set.delete(fn), { once: true });
    }
    removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
    dispatch(type, event = {}) {
      const ev = { target: this, defaultPrevented: false, stopPropagation() {}, preventDefault() { this.defaultPrevented = true; }, ...event };
      for (const fn of [...(this.listeners.get(type) ?? [])]) fn(ev);
      return ev;
    }
    matches(selector) {
      return selector.split(',').some(raw => {
        const s = raw.trim();
        if (!s) return false;
        if (s.startsWith(':not(') && s.endsWith(')')) return !this.matches(s.slice(5, -1));
        if (s === '#chat') return this.getAttribute('id') === 'chat';
        if (s.startsWith('.')) return this.classList.contains(s.slice(1));
        if (s === 'span.fq-lore-term[data-fq-lore-key]') return this.tagName === 'SPAN' && this.classList.contains('fq-lore-term') && this.hasAttribute('data-fq-lore-key');
        if (s === 'span[data-fq-replaced]') return this.tagName === 'SPAN' && this.hasAttribute('data-fq-replaced');
        if (s === 'span[data-fq-lore-key]') return this.tagName === 'SPAN' && this.hasAttribute('data-fq-lore-key');
        if (s === 'p[data-fq-spotlight-item]') return this.tagName === 'P' && this.hasAttribute('data-fq-spotlight-item');
        if (s.includes('[class]') && s.includes('[id]')) return this.hasAttribute('class') || this.hasAttribute('id') || this.hasAttribute('style') || this.hasAttribute('role') || this.hasAttribute('onclick');
        if (/^\[([a-z0-9-]+)\]$/.test(s)) return this.hasAttribute(s.slice(1, -1));
        if (s.includes('button:not(.fq-para-bubble)')) return this.tagName === 'BUTTON' && !this.classList.contains('fq-para-bubble');
        return this.tagName === s.toUpperCase();
      });
    }
    closest(selector) {
      for (let cur = this; cur; cur = cur.parentElement) if (cur.matches(selector)) return cur;
      return null;
    }
    getBoundingClientRect() { return this._rect ?? { top: 0, bottom: 40, left: 0, right: 300, width: 300, height: 40 }; }
    querySelectorAll(selector) {
      const out = [];
      const walk = (node, directOnly = false) => {
        for (const c of node.childNodes) {
          if (c.nodeType !== 1) continue;
          if (selector === ':scope > .mes_block > .mes_text > p:not([class],[id],[style],[role],[onclick])') {
            if (node.tagName === 'DIV' && node.classList.contains('mes_text') && c.tagName === 'P' && !c.hasAttribute('class') && !c.hasAttribute('id') && !c.hasAttribute('style') && !c.hasAttribute('role') && !c.hasAttribute('onclick')) out.push(c);
            else walk(c);
            continue;
          }
          if (selector === ':scope > .mes > .mes_block > .mes_text > p[data-fq-spotlight-item]' || selector === ':scope > .mes_block > .mes_text > p[data-fq-spotlight-item]') {
            if (c.matches('p[data-fq-spotlight-item]')) out.push(c);
            else walk(c);
            continue;
          }
          if (selector === ':scope > .mes' || selector === ':scope > .mes[mesid]') {
            if (c.classList.contains('mes') && (selector === ':scope > .mes' || c.hasAttribute('mesid'))) out.push(c);
            continue;
          }
          if (selector === ':scope > .mes_block > .mes_text > p') {
            if (c.tagName === 'P' && c.parentElement?.classList.contains('mes_text')) out.push(c);
            else walk(c);
            continue;
          }
          if (c.matches(selector)) out.push(c);
          if (!directOnly) walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }
  }
  const fakeDoc = {
    nodeType: 9,
    createElement: tag => new FakeElement(tag),
    createTextNode: text => new FakeText(text),
    createDocumentFragment: () => new FakeFragment(),
    createTreeWalker(root, _what, filter) {
      const texts = [];
      const collect = node => {
        for (const c of node.childNodes) {
          if (c.nodeType === 3) {
            if (!filter || filter.acceptNode(c) === 1) texts.push(c);
          } else if (c.nodeType === 1) {
            collect(c);
          }
        }
      };
      collect(root);
      let idx = 0;
      return { nextNode: () => (idx < texts.length ? texts[idx++] : null) };
    },
  };
  return { FakeElement, FakeText, fakeDoc };
}

test('分享模板与听书偏好支持脱敏导出、合并恢复与备份摘要', () => {
  const prevStorage = globalThis.localStorage;
  const mem = createMemoryStorage();
  globalThis.localStorage = mem;
  try {
    assert.equal(exportShareLibrary(), null);
    assert.equal(exportListenPrefs(), null);
    mem.setItem(shareStorageKey, JSON.stringify({
      last: { layout: 'editorial', title: '应被脱敏的标题', signature: '隐私署名' },
      templates: [{ name: '复古信笺', settings: { layout: 'editorial', title: '秘密' }, policies: [] }],
      recentLayouts: ['editorial'],
    }));
    const exportedShare = exportShareLibrary();
    assert.equal(exportedShare.last.title, '');
    assert.equal(exportedShare.last.signature, '');
    assert.equal(exportedShare.templates[0].name, '复古信笺');
    assert.equal(exportedShare.templates[0].settings.title, '');

    mem.clear();
    importShareLibrary({
      last: { layout: 'editorial' },
      templates: [{ name: '新模板', settings: { layout: 'editorial', font: 'kai' } }, { name: '   ', settings: {} }],
      recentLayouts: ['editorial', 'invalid-layout'],
    });
    const lib = readShareLibrary();
    assert.deepEqual(lib.templates.map(t => t.name), ['新模板']);
    assert.deepEqual(lib.recentLayouts, ['editorial']);

    importShareLibrary({
      templates: [{ name: '新模板', settings: { font: 'hei' } }, { name: '补充模板', settings: { layout: 'editorial' } }],
    });
    const mergedLib = readShareLibrary();
    assert.deepEqual(mergedLib.templates.map(t => t.name), ['新模板', '补充模板']);
    assert.equal(mergedLib.templates[0].settings.font, 'kai');

    const prefs = importListenPrefs({ rate: 1.05, localOnly: true, voice: 'v-zh', dialogue: 'v-d', user: 123 });
    assert.deepEqual(prefs, { rate: 1.05, localOnly: true, voice: 'v-zh', dialogue: 'v-d', user: '' });
    assert.deepEqual(exportListenPrefs(), prefs);

    importListenPrefs({ localOnly: false, rate: 1 });
    assert.deepEqual(exportListenPrefs(), { ...prefs, rate: 1 });
    assert.equal(importListenPrefs(null), null);
    assert.equal(exportListenPrefs().localOnly, true);

    const summary = summarizeBackup({
      settings: { size: 18 },
      themes: [{ name: '默认' }],
      presets: [],
      shareLibrary: { templates: [{ name: 'A' }, { name: 'B' }] },
    });
    assert.match(summary.parts.settings, /主题 1 个 · 阅读方案 0 个 · 分享模板 2 个/);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('段评达到上限时优先淘汰最早纯 AI 章，并保护手写章与当前章', () => {
  const chapters = {};
  for (let i = 0; i < 120; i++) {
    chapters[`book::${i}`] = {
      updatedAt: 1000 + i,
      chapterReviews: [{ id: `ai_${i}`, text: 'AI 评论', isUser: false, liked: i === 0 }],
      paragraphs: {},
    };
  }
  chapters['book::5'].chapterReviews.push({ id: 'u_5', text: '手写评论', isUser: true });
  chapters['book::120'] = { updatedAt: 5000, chapterReviews: [{ id: 'ai_120', text: '新增章', isUser: false }], paragraphs: {} };
  const removed = pruneCommentChapters(chapters, 120, 'book::120');
  assert.equal(removed, 1);
  assert.equal(Object.keys(chapters).length, 120);
  // book::0 点过赞，优先淘汰未点赞的 book::1。
  assert.ok(chapters['book::0']);
  assert.equal(chapters['book::1'], undefined);
  assert.ok(chapters['book::5']);
  assert.ok(chapters['book::120']);
});

test('替换词典长词优先、单趟生效，还原后合并文本节点不留碎片', () => {
  const prevDoc = globalThis.document;
  const prevFilter = globalThis.NodeFilter;
  const { FakeElement, FakeText, fakeDoc } = createFakeDom();
  globalThis.document = fakeDoc;
  globalThis.NodeFilter = { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
  try {
    const mes = new FakeElement('div'); mes.classList.add('mes');
    const block = new FakeElement('div'); block.classList.add('mes_block');
    const text = new FakeElement('div'); text.classList.add('mes_text');
    const p = new FakeElement('p');
    p.append(new FakeText('阿沉哥哥看着阿沉说：你好。'));
    text.append(p); block.append(text); mes.append(block);

    applyTextReplacements(mes, [
      { find: '阿沉', replace: '沉沉' },
      { find: '阿沉哥哥', replace: '哥哥' },
    ]);
    assert.equal(p.textContent, '哥哥看着沉沉说：你好。');
    assert.equal(p.querySelectorAll('span[data-fq-replaced]').length, 2);

    restoreReplacedText(text);
    assert.equal(p.textContent, '阿沉哥哥看着阿沉说：你好。');
    assert.equal(p.childNodes.length, 1);
    assert.equal(p.childNodes[0].nodeType, 3);
  } finally {
    globalThis.document = prevDoc;
    globalThis.NodeFilter = prevFilter;
  }
});

test('人物词条预编译单趟匹配且通过宿主事件委托清理监听', () => {
  const prevDoc = globalThis.document;
  const prevFilter = globalThis.NodeFilter;
  const { FakeElement, FakeText, fakeDoc } = createFakeDom();
  globalThis.document = fakeDoc;
  globalThis.NodeFilter = { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
  try {
    const chat = new FakeElement('div'); chat.setAttribute('id', 'chat');
    const mes = new FakeElement('div'); mes.classList.add('mes');
    const block = new FakeElement('div'); block.classList.add('mes_block');
    const text = new FakeElement('div'); text.classList.add('mes_text');
    const p = new FakeElement('p');
    p.append(new FakeText('陆沉渊走进来，陆沉渊又停下，林晚星笑了。'));
    text.append(p); block.append(text); mes.append(block); chat.append(mes);

    const controller = new AbortController();
    annotateLoreTerms(mes, {
      entries: [
        { key: '陆沉渊', category: '角色', summary: '男主' },
        { key: '陆沉', category: '简称', summary: '简称' },
        { key: '林晚星', category: '角色', summary: '女主' },
      ],
      signal: controller.signal,
      onToast() {},
    });
    const terms = p.querySelectorAll('span[data-fq-lore-key]');
    assert.deepEqual(terms.map(t => t.dataset.fqLoreKey), ['陆沉渊', '林晚星']);
    // 委托在 #chat 上，不在词条节点本身挂载监听器。
    assert.equal(terms[0].listeners.size, 0);
    assert.equal(chat.listeners.get('click')?.size, 1);
    assert.equal(chat.listeners.get('keydown')?.size, 1);

    controller.abort();
    assert.equal(chat.listeners.get('click')?.size, 0);
    assert.equal(chat.listeners.get('keydown')?.size, 0);
    clearLoreAnnotations(chat);
    assert.equal(p.childNodes.length, 1);
  } finally {
    globalThis.document = prevDoc;
    globalThis.NodeFilter = prevFilter;
  }
});

test('台词微高亮支持预排序说话人列表并保持长名优先', () => {
  const sorted = prepareDialogueSpeakers(['陆沉', '', '陆沉哥哥', '陆沉']);
  assert.deepEqual(sorted, ['陆沉哥哥', '陆沉']);
  assert.equal(detectParagraphSpeaker('陆沉哥哥低声道：“别走。”', sorted, true), '陆沉哥哥');
  assert.equal(detectParagraphSpeaker('“晚安。”', sorted, true), '对话');
});

test('聚光灯控制器为含段评气泡的普通段落打标，销毁时彻底还原', () => {
  const prevWin = globalThis.window;
  const { FakeElement, FakeText } = createFakeDom();
  const win = { innerHeight: 800, addEventListener() {}, removeEventListener() {} };
  globalThis.window = win;
  try {
    const chat = new FakeElement('div'); chat.setAttribute('id', 'chat');
    chat._rect = { top: 0, bottom: 800, height: 800 };
    const mes = new FakeElement('div'); mes.classList.add('mes'); mes.setAttribute('mesid', '0');
    mes._rect = { top: 0, bottom: 400, height: 400 };
    const block = new FakeElement('div'); block.classList.add('mes_block');
    const text = new FakeElement('div'); text.classList.add('mes_text');
    const p1 = new FakeElement('p'); p1._rect = { top: 100, bottom: 160, height: 60 };
    const bubble = new FakeElement('button'); bubble.classList.add('fq-para-bubble');
    p1.append(new FakeText('带段评气泡的普通正文'), bubble);
    const p2 = new FakeElement('p'); p2._rect = { top: 220, bottom: 300, height: 80 };
    p2.append(new FakeText('第二段正文'));
    text.append(p1, p2); block.append(text); mes.append(block); chat.append(mes);

    const spotlight = new FocusSpotlightController(() => chat);
    spotlight.setEnabled(true);
    assert.equal(chat.classList.contains('fq-spotlight-active'), true);
    assert.equal(p1.hasAttribute('data-fq-spotlight-item'), true);
    assert.equal(p2.hasAttribute('data-fq-spotlight-item'), true);
    // 阅读线 0.32 * 800 = 256，应优先聚焦第二段。
    assert.equal(p2.hasAttribute('data-fq-spotlight-focus'), true);

    spotlight.dispose();
    assert.equal(chat.classList.contains('fq-spotlight-active'), false);
    assert.equal(p1.hasAttribute('data-fq-spotlight-item'), false);
    assert.equal(p2.hasAttribute('data-fq-spotlight-focus'), false);
  } finally {
    globalThis.window = prevWin;
  }
});

test('跨书搜索多词检索返回全词高亮 segments 且兼容旧 hit.match 字段', () => {
  const query = parseCrossQuery('灯影 river');
  const near = searchChatMessages([{ name: '甲', mes: '她说灯影落在 river 上。' }], query);
  assert.equal(near.hits[0].match, 'river');
  assert.deepEqual(near.hits[0].segments.filter(s => s.mark).map(s => s.text), ['灯影', 'river']);

  const farText = '灯影在开头。' + '风吹过树梢，'.repeat(20) + '结尾出现 river。';
  const segs = buildSearchSegments(farText, farText.indexOf('river') - 10, farText.length, ['灯影', 'river']);
  assert.deepEqual(segs.filter(s => s.mark).map(s => s.text), ['river', '灯影']);
});

test('恢复时优先保留本机全部模板，重复导入不挤掉已有模板，写入失败可见', () => {
  const prev = globalThis.localStorage;
  const mem = createMemoryStorage();
  globalThis.localStorage = mem;
  try {
    const templates = Array.from({ length: 49 }, (_, i) => ({ name: '本机' + Math.floor(i / 2) }));
    mem.setItem(shareStorageKey, JSON.stringify({ templates }));
    const incoming = { templates: [{ name: '本机1' }, { name: '新增' }, { name: '超额' }] };
    importShareLibrary(incoming);
    importShareLibrary(incoming);
    assert.deepEqual(readShareLibrary().templates.map(t => t.name), [...templates.map(t => t.name), '新增']);
    mem.setItem = () => { throw new Error('存储空间不足'); };
    assert.throws(() => importShareLibrary(incoming), /存储空间不足/);
    assert.throws(() => importListenPrefs({ rate: 1 }), /存储空间不足/);
  } finally { globalThis.localStorage = prev; }
});

test('120 章均有手写段评时，新增超限不改动旧数据', () => {
  const prev = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    const data = { paragraphs: { 0: [{ id: 'mine', isUser: true, text: '保留' }] }, chapterReviews: [] };
    for (let i = 0; i < 120; i++) setChapterComments('book', i, data);
    const before = exportCommentData();
    assert.throws(() => setChapterComments('book', 120, data), /120 章/);
    assert.deepEqual(exportCommentData(), before);
  } finally { globalThis.localStorage = prev; }
});

test('跨书搜索补全超过三个远距离词和摘要边缘的完整命中', () => {
  const terms = ['光', '雨夜', '江南', '山林', '纸灯笼', '归途'];
  const text = terms.join('。'.repeat(80));
  const segs = buildSearchSegments(text, 0, text.indexOf('雨夜') + 1, terms);
  assert.deepEqual(segs.filter(x => x.mark).map(x => x.text), terms);
});
