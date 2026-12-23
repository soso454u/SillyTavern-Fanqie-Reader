/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize } from '../src/config.js';
import { personalData, backupDue, backupNotice } from '../src/backup-reminder.js';
import { ScreenAwake } from '../src/screen-awake.js';
import { collectExcerpts, dailyExcerptOrder } from '../src/daily-excerpt.js';

const DAY = 86400000, now = 1000 * DAY;
const mark = (id, quote, extra = {}) => ({ id, start: 0, end: quote.length, quote, style: 'solid', ...extra });

test('备份提醒与今日摘录设置可保存，旧配置取默认值', () => {
  assert.equal(normalize({}).backupReminder, DEFAULTS.backupReminder);
  assert.equal(normalize({ backupReminder: 'off', dailyExcerpt: false }).backupReminder, 'off');
  assert.equal(normalize({ dailyExcerpt: false }).dailyExcerpt, false);
  assert.equal(normalize({ backupReminder: 14 }).backupReminder, '14');
});

test('到期、关闭、刚提醒过分别按预期处理', () => {
  assert.equal(backupDue({}, '14', now), true);
  assert.equal(backupDue({}, 'off', now), false);
  assert.equal(backupDue({ at: now - 13 * DAY }, '14', now), false);
  assert.equal(backupDue({ at: now - 14 * DAY }, '14', now), true);
  assert.equal(backupDue({ at: now - 40 * DAY, remindedAt: now - 2 * DAY }, '14', now), false);
  assert.equal(backupDue({ at: now - 40 * DAY, remindedAt: now - 3 * DAY }, '14', now), true);
});

test('没有个人内容或备份后没有新增时不提醒，阅读进度变化不算新增', () => {
  const book = progress => ({ a: { record: { id: progress, ratio: .5, bookmarks: [], titles: {} }, annotations: [mark(1, '灯影落在纸页上')] } });
  assert.equal(backupNotice({}, personalData({ chats: { a: { record: { id: 9, bookmarks: [], titles: {} }, annotations: [] } } }), now), '');
  const before = personalData({ chats: book(1) }), saved = { at: now - 20 * DAY, sign: before.sign };
  assert.equal(backupNotice({}, before, now), '摘录和手账还没备份过');
  assert.equal(backupNotice(saved, personalData({ chats: book(8) }), now), '');
  const chats = book(8); chats.a.annotations[0].note = '新批注';
  assert.equal(backupNotice(saved, personalData({ chats }), now), '已有 20 天没备份阅读数据');
  assert.notEqual(personalData({ chats: book(1), notebook: [{ id: 'n', text: 'x' }] }).sign, before.sign);
});

test('屏幕常亮：暂停释放，申请途中停止也会释放，回到前台重新申请', async t => {
  const listeners = [], locks = [];
  let gate = null;
  const wakeLock = { request: async () => { await gate; const lock = { released: false, release: async () => { lock.released = true; } }; locks.push(lock); return lock; } };
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { wakeLock }, configurable: true });
  globalThis.document = { visibilityState: 'visible', addEventListener: (type, fn) => listeners.push(fn) };
  t.after(() => { if (old) Object.defineProperty(globalThis, 'navigator', old); else delete globalThis.navigator; delete globalThis.document; });
  const tick = () => new Promise(resolve => setTimeout(resolve));
  const awake = new ScreenAwake();
  awake.set(true); await tick();
  assert.equal(locks.length, 1);
  locks[0].released = true; listeners[0](); await tick();
  assert.equal(locks.length, 2, '后台释放后重新申请');
  awake.set(false); await tick();
  assert.equal(locks[1].released, true);
  let open; gate = new Promise(resolve => { open = resolve; });
  awake.set(true); awake.set(false); open(); await tick();
  assert.equal(locks[2].released, true);
  assert.equal(awake.lock, null);
});

test('摘录汇总去重、过滤段评和过短文字，并从聊天键还原书籍', () => {
  const list = collectExcerpts({
    chats: {
      'char:林.png:第一卷': { annotations: [mark(3, '灯影落在纸页上', { note: '喜欢' }), mark(4, '短句')] },
      'char:已删除.png:旧档': { annotations: [mark(1, '她合上书没有说话')] },
      'group:7:夜谈': { annotations: [mark(2, '雨声忽然轻了下来')] },
    },
    notebook: [
      { bookKey: 'char:林.png:第一卷', mesId: '3', text: '灯影落在纸页上', kind: 'highlight' },
      { bookKey: 'char:林.png:第一卷', mesId: 3, text: '这句写得真好啊真好', kind: 'comment' },
      { bookKey: 'char:林.png:第一卷', mesId: -1, text: '没有楼层的旧手账', kind: 'highlight' },
    ],
    characters: [{ name: '林', avatar: '林.png' }], groups: [{ id: 7, name: '夜谈会' }],
  });
  assert.equal(list.length, 3);
  const [first, deleted, group] = list;
  assert.deepEqual([first.name, first.note, first.book.avatar, first.book.chatFile, first.mesId], ['林', '喜欢', '林.png', '第一卷', 3]);
  assert.equal(deleted.book, null, '角色已删除时不提供跳转');
  assert.deepEqual([group.name, group.book.groupId, group.book.chatFile], ['夜谈会', 7, '夜谈']);
});

test('今日摘录同一天固定，逐日轮换且能覆盖全部摘录', () => {
  const list = Array.from({ length: 12 }, (_, i) => ({ key: `book\u0001${i}\u0001摘录${i}` }));
  const day = '2026-12-23', order = dailyExcerptOrder(list, day);
  assert.deepEqual(dailyExcerptOrder([...list].reverse(), day), order);
  assert.deepEqual(dailyExcerptOrder([...list, { key: 'new' }], day).filter(item => item.key !== 'new'), order);
  const shown = new Set(Array.from({ length: 120 }, (_, i) => dailyExcerptOrder(list, `2027-1-${i}`)[0].key));
  assert.equal(shown.size, 12);
});
