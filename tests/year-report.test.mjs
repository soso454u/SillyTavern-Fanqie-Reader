/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSendDate, readableLength, estimateChatReading, summarizeYear, recordBookKey } from '../src/year-report.js';

const at = (day, hour, minute = 0, second = 0) => new Date(2026, 2, day, hour, minute, second).toISOString();
const user = send_date => ({ is_user: true, mes: '好', send_date });

test('识别酒馆历代的消息时间写法', () => {
  assert.equal(parseSendDate(1700000000000), 1700000000000);
  assert.equal(parseSendDate('1700000000000'), 1700000000000);
  assert.equal(parseSendDate('2024-07-12T01:31:37.123Z'), Date.UTC(2024, 6, 12, 1, 31, 37, 123));
  assert.equal(parseSendDate('2024-7-12@01h31m37s123ms'), Date.UTC(2024, 6, 12, 1, 31, 37));
  assert.equal(parseSendDate('2024-6-5 @14h 56m 50s 682ms'), Date.UTC(2024, 5, 5, 14, 56, 50));
  assert.equal(parseSendDate('June 19, 2023 2:20pm'), new Date(2023, 5, 19, 14, 20).getTime());
  assert.ok(Number.isNaN(parseSendDate('')) && Number.isNaN(parseSendDate(undefined)));
});

test('字数只算会读到的正文', () => {
  assert.deepEqual(readableLength('<think>内心戏</think><p>你好 world</p>```html\n<b>卡片</b>```<details>状态栏</details>'), { cjk: 2, words: 1 });
});

test('推算时长不超过真实间隔，分支重复内容只算一次', () => {
  const long = '字'.repeat(840);
  const chat = [{ chat_metadata: {} }, { mes: long, send_date: at(1, 20) }, user(at(1, 20, 0, 30)), { mes: long, send_date: at(1, 20, 1) }];
  const seen = new Set(), days = estimateChatReading(chat, seen);
  assert.deepEqual(days, { '2026-03-01': [30 + 120, 1680] });
  estimateChatReading([...chat, user(at(2, 9)), { mes: long, send_date: at(2, 9, 1) }], seen, days);
  assert.deepEqual(Object.keys(days), ['2026-03-01', '2026-03-02']);
  assert.equal(days['2026-03-01'][0], 150);
  assert.deepEqual(estimateChatReading([{ mes: long, send_date: at(1, 20) }]), {});
  assert.deepEqual(estimateChatReading([{ mes: long }, user(at(1, 20))]), {});
  const distinct = estimateChatReading([{ mes: '甲', send_date: at(3, 8) }, { mes: '乙', send_date: at(3, 8) }, user(at(3, 8, 1))]);
  assert.equal(distinct['2026-03-03'][1], 2);
});

test('年度汇总：同日取较长值，旧累计归入 2026，不重复相加', () => {
  assert.equal(recordBookKey('char:林听雨.v2.png:聊天 - 2026'), 'char:林听雨.v2.png');
  assert.equal(recordBookKey('group:17000:abc'), 'group:17000');
  const records = {
    'char:a.png:c1': { readingSeconds: 1000, readingDays: { '2026-12-23': 400 } },
    'char:a.png:c2': { readingSeconds: 100, readingDays: { '2026-12-23': 100 } },
    'char:b.png:c1': { readingSeconds: 300, updatedAt: new Date(2026, 11, 20).getTime() },
    'char:c.png:c1': { readingSeconds: 700, updatedAt: new Date(2027, 1, 1).getTime() },
  };
  const scan = { 'char:a.png': { days: { '2026-12-21': [200, 1400], '2026-12-22': [120, 800], '2026-12-23': [90, 600], '2025-05-01': [600, 4200] } } };
  const report = summarizeYear({ records, scan, year: '2026' });
  // a：23 日计时 500；21、22 日推算 320；无日期的 600 减去同期推算 320，剩 280；2025 年的推算不参与抵扣。
  assert.equal(report.seconds, 500 + 320 + 280 + 300);
  assert.equal(report.tracked, 1080);
  assert.equal(report.unplaced, 700);
  assert.equal(report.streak, 3);
  assert.deepEqual(report.best, { day: '2026-12-23', seconds: 500 });
  assert.deepEqual(report.books.map(x => x.key), ['char:a.png', 'char:b.png']);
  assert.deepEqual(report.years, ['2025', '2026']);
  assert.equal(summarizeYear({ records, scan, year: '2025' }).seconds, 600);
});
