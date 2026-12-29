/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { addNotebookEntry, updateNotebookEntry, removeNotebookEntry, restoreNotebookEntry, exportNotebookData } from '../src/notebook.js';
import { resolveExcerptBook } from '../src/daily-excerpt.js';
import { locateSpeechSelection } from '../src/listen.js';
import { detectAutoChapterTitle } from '../src/radar-timeline.js';
import { applyRulesToPlainText, filterMessagesByScope, collectBookChapters } from '../src/ebook.js';
import { extractRatioAnchorSentences } from '../src/recap-card.js';
import { upsertShelfBook, setShelfBookMeta, shelfBookHeading, listShelfBooks, READER_TOP_SHORTCUTS } from '../src/bookshelf.js';

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key),
    clear: () => data.clear(),
  };
}

test('手账本支持修改批注、原位撤销恢复与跨角色/群聊原文定位', () => {
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    const a = addNotebookEntry({ bookKey: 'char:alice.png:chat-1', bookTitle: 'Alice', character: 'Alice', mesId: 3, text: '第一条名场面', note: '旧批注' });
    const b = addNotebookEntry({ bookKey: 'group:g1:gchat-1', bookTitle: '群聊', character: '群聊', mesId: 5, text: '第二条名场面' });
    assert.equal(exportNotebookData().length, 2);

    const updated = updateNotebookEntry(a.id, { note: '新批注' });
    assert.equal(updated.note, '新批注');

    removeNotebookEntry(a.id);
    assert.deepEqual(exportNotebookData().map(e => e.id), [b.id]);

    restoreNotebookEntry(updated, 1);
    assert.deepEqual(exportNotebookData().map(e => e.id), [b.id, a.id]);
    assert.equal(exportNotebookData()[1].note, '新批注');

    const resolvedChar = resolveExcerptBook('char:alice.png:chat-1', {
      characters: [{ avatar: 'alice.png', name: '爱丽丝' }],
      groups: [],
    });
    assert.equal(resolvedChar.book.chatFile, 'chat-1');
    assert.equal(resolvedChar.name, '爱丽丝');

    const resolvedGroup = resolveExcerptBook('group:g1:gchat-1', {
      characters: [],
      groups: [{ id: 'g1', name: '夜行团' }],
    });
    assert.equal(resolvedGroup.book.groupId, 'g1');
    assert.equal(resolvedGroup.name, '夜行团');

    const deletedChar = resolveExcerptBook('char:gone.png:chat-2', { characters: [], groups: [] });
    assert.equal(deletedChar.book, null);
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('听书划词定位优先匹配文本节点，重建后按摘录文本回退', () => {
  const n1 = { id: 'n1' }, n2 = { id: 'n2' };
  const blocks = [
    { text: '第一段雨声很轻。', nodes: [[n1, 0]] },
    { text: '他转身说：“等一下。”', nodes: [[n2, 0]] },
  ];
  assert.deepEqual(locateSpeechSelection(blocks, { range: { startContainer: n2, startOffset: 4 }, quote: '“等一下。”' }), { index: 1, offset: 4 });
  assert.deepEqual(locateSpeechSelection(blocks, { range: { startContainer: {}, startOffset: 0 }, quote: '等一下' }), { index: 1, offset: 6 });
  assert.deepEqual(locateSpeechSelection(blocks, { quote: '不存在的句子' }), { index: 0, offset: 0 });
});

test('自动章节标题识别兼容 Markdown/HTML/中文章回，不误判普通正文', () => {
  assert.equal(detectAutoChapterTitle('# 第三章 雨夜归人\n正文开始。'), '第三章 雨夜归人');
  assert.equal(detectAutoChapterTitle('<think>思考</think><h2>第十二幕：烬火</h2><p>正文</p>'), '第十二幕：烬火');
  assert.equal(detectAutoChapterTitle('【序章 · 启程】\n风起了。'), '序章 · 启程');
  assert.equal(detectAutoChapterTitle('番外2 夏日祭\n灯火通明。'), '番外2 夏日祭');
  assert.equal(detectAutoChapterTitle('模拟正文'), '');
  assert.equal(detectAutoChapterTitle('第一章我没看懂，但还是继续往后翻。'), '');
  assert.equal(detectAutoChapterTitle('“今晚月色真好。”她轻声说。'), '');
});

test('电子书导出支持范围/分卷筛选、仅导角色正文、长词优先替换与自动章名去重', () => {
  assert.equal(applyRulesToPlainText('阿沉哥哥叫阿沉', [
    { find: '阿沉', replace: '沉沉' },
    { find: '阿沉哥哥', replace: '哥哥' },
  ]), '哥哥叫沉沉');

  const messages = [
    { name: '旁白', is_user: false, mes: '# 第一章 初遇\n\n阿沉走进雨夜。' },
    { name: '我', is_user: true, mes: '【行动】推开门。' },
    { name: '阿沉', is_user: false, mes: '# 第二章 重逢\n\n又见阿沉哥哥。' },
  ];
  const titles = { '0': { tag: '第一卷' }, '2': { tag: '第二卷' } };
  assert.deepEqual(filterMessagesByScope(messages, { rangeMode: 'range', startChapter: 2, endChapter: 3 }).map(x => x.index), [1, 2]);
  assert.deepEqual(filterMessagesByScope(messages, { rangeMode: 'volume', volumeTag: '第二卷', titles }).map(x => x.index), [2]);

  const chapters = collectBookChapters(messages, {
    rangeMode: 'all',
    excludeUser: true,
    useCustomTitles: true,
    titles,
    replacementRules: [{ find: '阿沉', replace: '沉沉' }, { find: '阿沉哥哥', replace: '哥哥' }],
  });
  assert.equal(chapters.length, 2);
  assert.equal(chapters[0].heading, '[第一卷] 第一章 初遇');
  // 自动识别的首行章题不会在正文首段重复出现。
  assert.deepEqual(chapters[0].paragraphs, ['沉沉走进雨夜。']);
  assert.equal(chapters[1].heading, '[第二卷] 第二章 重逢');
  assert.deepEqual(chapters[1].paragraphs, ['又见哥哥。']);
});

test('前情定位按比例提取当前章停留处上下文', () => {
  const longText = '第一句是开场的雨。第二句是灯影微晃。第三句是他停下脚步回头望来。第四句是她轻轻攥紧衣角。第五句是结尾的晚钟。';
  const start = extractRatioAnchorSentences(longText, 0);
  const mid = extractRatioAnchorSentences(longText, 0.55);
  assert.ok(start.includes('第一句'));
  assert.ok(mid.includes('第三句'));
});

test('书架支持自定义书名/分支备注且保留在进度同步后，阅读器顶栏快捷项完整', () => {
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    const key = 'char:a.png:2026-12-01@12h00m';
    upsertShelfBook({ bookKey: key, title: 'Alice · 2026', characterName: 'Alice', avatar: 'a.png', chatFile: '2026-12-01@12h00m' }, true, true);
    setShelfBookMeta(key, { customTitle: '冬夜主线', note: 'HE 完结线' });
    // 模拟阅读进度同步未传入 customTitle / note，不得覆盖已有备注。
    upsertShelfBook({ bookKey: key, title: 'Alice · 2026', currentId: 10, totalChapters: 20 }, false, true);
    const saved = listShelfBooks().find(b => b.bookKey === key);
    assert.equal(saved.customTitle, '冬夜主线');
    assert.equal(saved.note, 'HE 完结线');
    assert.equal(shelfBookHeading(saved, saved, true), '冬夜主线');

    const keys = new Set(READER_TOP_SHORTCUTS.map(item => item.key));
    assert.equal(keys.size, READER_TOP_SHORTCUTS.length);
    for (const needed of ['reader:directory', 'reader:night', 'reader:listen', 'reader:notebook', 'reader:share', 'reader:recap']) {
      assert.ok(keys.has(needed), `缺少快捷项 ${needed}`);
    }
  } finally {
    globalThis.localStorage = prevStorage;
  }
});

test('从未入架的分支首次置顶，更新进度后仍保留置顶', () => {
  const prev = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  try {
    const book = { bookKey: 'group:1:branch', title: '分支' };
    upsertShelfBook({ ...book, pinned: true }, true, false);
    upsertShelfBook({ ...book, currentId: 3 });
    assert.equal(listShelfBooks()[0].pinned, true);
  } finally { globalThis.localStorage = prev; }
});

test('电子书去掉单换行和 HTML 章题，保留正文、应用词典并尊重手动标题', () => {
  const messages = [{ mes: '# 雨夜\n雨中。' }, { mes: '<h2>晚风</h2><p>风起。</p>' }];
  const result = collectBookChapters(messages, { replacementRules: [{ find: '雨', replace: '雪' }] });
  assert.equal(result[0].heading, '雪夜');
  assert.deepEqual(result[0].paragraphs, ['雪中。']);
  assert.equal(result[1].heading, '晚风');
  assert.deepEqual(result[1].paragraphs, ['风起。']);
  assert.equal(collectBookChapters(messages, { titles: { 0: { title: '自定章名' } } })[0].heading, '自定章名');
});
