/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { speakableText, splitSpeech, speechLanguage, pickSpeechVoice } from '../src/listen.js';
import { foldSearchText, parseCrossQuery, searchChatMessages, slimChatMessages, crossTargets, createCrossCache } from '../src/cross-search.js';
import { DEFAULT_TOOLBAR, normalize } from '../src/config.js';

test('朗读文本等长替换符号，按句切分且不丢字', () => {
  const source = '第一句。**第二句**很长，带有 https://example.com/a 链接和 😀 表情。第三句！';
  assert.equal(speakableText(source).length, source.length);
  assert.equal(speakableText(source).includes('https'), false);
  const spoken = '第一句。**第二句**很长，带有链接和 😀 表情。第三句！';
  const parts = splitSpeech(spoken, 24);
  assert.equal(parts.map(([start, end]) => spoken.slice(start, end)).join(''), spoken);
  assert.ok(parts.length > 1);
  assert.ok(parts.every(([start, end]) => end > start && end - start <= 24));
  assert.deepEqual(splitSpeech('*** 😀'), []);
  assert.deepEqual(splitSpeech(''), []);
});

test('朗读语种和声音选择优先本机普通话，也尊重用户选择', () => {
  assert.equal(speechLanguage('雨声'), 'zh');
  assert.equal(speechLanguage('rain'), 'en');
  assert.equal(speechLanguage('雨 rain'), 'zh');
  assert.equal(speechLanguage('こんにちは'), 'ja');
  const voices = [
    { voiceURI: 'network', lang: 'zh-CN', localService: false, default: true },
    { voiceURI: 'yue', lang: 'zh-HK', localService: true },
    { voiceURI: 'local', lang: 'zh_CN', localService: true },
    { voiceURI: 'en', lang: 'en-US', localService: true },
  ];
  assert.equal(pickSpeechVoice(voices, 'zh').voiceURI, 'local');
  assert.equal(pickSpeechVoice(voices, 'zh', 'yue').voiceURI, 'yue');
  assert.equal(pickSpeechVoice(voices, 'fr'), null);
});

test('跨书查询忽略标点、空格和大小写，多词须同章出现', () => {
  const query = parseCrossQuery(' 灯影， River 灯影 ');
  assert.deepEqual(query.terms, ['灯影', 'river']);
  assert.equal(query.server, query.pieces.join(' '));
  assert.ok(query.pieces.every((piece, index) => [...piece].length === 1 && query.terms[index].includes(piece)));
  assert.equal(query.length, 7);
  const folded = foldSearchText('A😀 灯，影');
  assert.equal(folded.plain, 'a灯影');
  assert.deepEqual(folded.at, [0, 4, 6]);
  const messages = [
    { name: '林听雨', mes: '她说：<b>灯影</b>落在纸页上。' },
    { name: '林听雨', mes: '灯影在河上。' },
    { name: '读者', mes: '灯影在这里，另一段是 river。' },
    { name: '读者', mes: '这里只有 river。' },
  ];
  const result = searchChatMessages(messages, query);
  assert.equal(result.total, 1);
  assert.equal(result.hits[0].id, 2);
  assert.equal(result.hits[0].match, 'river');
  const punctuation = searchChatMessages(messages, parseCrossQuery('灯影落'));
  assert.equal(punctuation.total, 1);
  assert.equal(foldSearchText(punctuation.hits[0].match).plain, '灯影落');
});

test('聊天精简保留正确楼层号，缓存按字数淘汰最久未用项', () => {
  const rows = [{ chat_metadata: {} }, { name: '甲', mes: '一', swipes: ['不保留'] }, { name: '乙', mes: '二二' }];
  const slim = slimChatMessages(rows);
  assert.deepEqual(slim, [{ name: '甲', mes: '一' }, { name: '乙', mes: '二二' }]);
  assert.equal(searchChatMessages(slim, parseCrossQuery('二二')).hits[0].id, 1);
  const cache = createCrossCache(8);
  cache.set('a', slimChatMessages([{ mes: '1234' }]));
  cache.set('b', slimChatMessages([{ mes: '1234' }]));
  assert.equal(cache.size, 8);
  cache.get('a');
  cache.set('c', slimChatMessages([{ mes: '12' }]));
  assert.equal(cache.get('a')?.[0].mes, '1234');
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.size, 6);
  cache.set('large', slimChatMessages([{ mes: '12345' }]));
  assert.equal(cache.get('large'), undefined);
});

test('跨书目标按最近聊天排序并跳过空聊天，工具栏默认包含听书', () => {
  const targets = crossTargets({ characters: [
    { name: '旧书', avatar: 'old.png', chat_size: 10, date_last_chat: 100 },
    { name: '空书', avatar: 'empty.png', chat_size: 0, date_last_chat: 500 },
    { name: '新书', avatar: 'new.png', chat_size: 20, date_last_chat: 300 },
  ], groups: [{ id: 'g1', name: '群聊', chats: ['a'], date_last_chat: 200 }, { id: 'g2', chats: [] }] });
  assert.deepEqual(targets.map(item => item.key), ['char:new.png', 'group:g1', 'char:old.png']);
  assert.ok(DEFAULT_TOOLBAR.includes('listen'));
  assert.deepEqual(normalize({ toolbar: ['share'] }).toolbar, ['share']);
});
