/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearchIndex, searchKeywordRadar } from '../src/radar-timeline.js';
import { createMoodCache, analyzeBookMoodRibbon, classifyChapterMood } from '../src/mood-ribbon.js';

const chat = () => [
  { name: '林晚', mes: '<p>她在<b>阴影</b>里低语，藏着一个秘密。</p><think>不应被搜索</think>' },
  { name: '系统', mes: '隐藏消息 秘密', is_system: true },
  { name: 'Alice', mes: 'Hello WORLD, hello again. hello thrice. hello four.' },
  { name: '沈默', mes: '<style>.x{color:red}</style>眼泪落下，她哭着告别，心痛不已。' },
];

test('检索索引与逐条清理的结果完全一致，并保留数量限制与上下文摘录', () => {
  const index = createSearchIndex();
  for (const query of ['秘密', 'hello', 'HELLO', '眼泪', '不应被搜索', 'color', '']) {
    assert.deepEqual(searchKeywordRadar(chat(), query, 80, 34, index), searchKeywordRadar(chat(), query, 80, 34));
  }
  assert.equal(searchKeywordRadar(chat(), 'hello', 80, 34, index).length, 3, '单条消息最多 3 处');
  assert.equal(searchKeywordRadar(chat(), 'hello', 2, 34, index).length, 2, '总数限制');
  assert.equal(searchKeywordRadar(chat(), '秘密', 80, 34, index).length, 1, '跳过 is_system');
});

test('检索索引按楼层增量更新：编辑、swipe、删除及切换聊天后不返回旧数据', () => {
  const index = createSearchIndex(), messages = chat();
  let builds = 0;
  const excerpt = id => index.derive(messages, id, 'probe', mes => { builds++; return mes.length; });
  for (let id = 0; id < messages.length; id++) excerpt(id);
  assert.equal(builds, 4);
  for (let id = 0; id < messages.length; id++) excerpt(id);
  assert.equal(builds, 4, '正文未变时复用');
  assert.equal(searchKeywordRadar(messages, '告别', 80, 34, index).length, 1);
  messages[3] = { ...messages[3], mes: '换了一个 swipe，没有那个词。' };
  assert.equal(searchKeywordRadar(messages, '告别', 80, 34, index).length, 0, '切换 swipe 后不再命中旧正文');
  excerpt(3); assert.equal(builds, 5, '只重算变化的楼层');
  messages[2].name = 'Bob';
  assert.equal(searchKeywordRadar(messages, 'hello', 80, 34, index)[0].speaker, 'Bob');
  messages.splice(0, 1);
  assert.deepEqual(searchKeywordRadar(messages, '告别', 80, 34, index), []);
  assert.equal(searchKeywordRadar(messages, '秘密', 80, 34, index).length, 0, '删除后楼层前移不串用旧索引');
  assert.ok(index.size <= messages.length);
  index.clear(); assert.equal(index.size, 0);
  assert.equal(searchKeywordRadar([{ name: '新', mes: '另一个聊天的秘密' }], '秘密', 80, 34, index)[0].speaker, '新');
});

test('情绪缓存与直接识别结果一致，仅新增或变化的楼层重新识别', () => {
  const messages = chat(), titles = { 2: { title: '重逢', tag: '' } };
  const cache = createMoodCache();
  assert.deepEqual(analyzeBookMoodRibbon(messages, titles, cache), analyzeBookMoodRibbon(messages, titles));
  assert.equal(cache.misses, 3, '系统消息不识别');
  const before = analyzeBookMoodRibbon(messages, titles, cache);
  assert.equal(cache.misses, 3, '正文未变时全部复用');
  messages[0] = { ...messages[0], mes: '温柔地拥抱，她笑了，脸红了。' };
  const after = analyzeBookMoodRibbon(messages, titles, cache);
  assert.equal(before[0].mood, 'mystery');
  assert.equal(after[0].mood, classifyChapterMood(messages[0].mes, ''));
  assert.equal(after[0].mood, 'sweet');
  assert.equal(cache.misses, 4, '只重新识别变化的一条');
  const tagged = analyzeBookMoodRibbon(messages, { ...titles, 0: { title: '', tag: '虐' } }, cache);
  assert.equal(tagged[0].mood, 'angst', '卷标变化后重新识别');
  analyzeBookMoodRibbon(messages.slice(0, 2), {}, cache);
  assert.ok(cache.size <= 2, '删除楼层后释放尾部缓存');
  cache.clear(); assert.equal(cache.size, 0);
});
