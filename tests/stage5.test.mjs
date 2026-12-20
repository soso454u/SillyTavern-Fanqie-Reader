/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, DEFAULT_TOOLBAR, PRESET_KEYS, normalize, presetSnapshot, mergePreset } from '../src/config.js';
import { readBackupFile, summarizeBackup, formatBytes } from '../src/data-manager.js';
import { readingProgressInfo, readShelfRecent } from '../src/bookshelf.js';

test('沉浸工具栏只保留已知项目并去重，顺序即显示顺序', () => {
  assert.deepEqual(normalize({ toolbar: ['share', 'bad', 'settings', 'share', 'palette'] }).toolbar, ['share', 'settings', 'palette']);
  assert.deepEqual(normalize({ toolbar: 'share' }).toolbar, DEFAULT_TOOLBAR);
  assert.deepEqual(normalize({ toolbar: [] }).toolbar, []);
});

test('阅读方案仅保存外观键，过滤无效名称并限制数量', () => {
  const state = normalize({ presets: [
    { id: 'mine', name: '  我的方案  ', settings: { size: 21, theme: 'night', toolbar: ['share'], records: { bad: 1 }, enabled: false } },
    { id: 'mine', name: '重复', settings: {} },
    { id: 'bad id', name: '无效', settings: {} },
    ...Array.from({ length: 14 }, (_, i) => ({ id: `p${i}`, name: `方案${i}`, settings: {} })),
  ] });
  assert.equal(state.presets.length, 12);
  assert.equal(state.presets[0].name, '我的方案');
  assert.equal(state.presets[0].settings.size, 21);
  assert.equal(state.presets[0].settings.theme, 'night');
  for (const preset of state.presets) assert.deepEqual(Object.keys(preset.settings).sort(), [...PRESET_KEYS].sort());
  assert.equal(Object.hasOwn(state.presets[0].settings, 'toolbar'), false);
});

test('原生布局与旧融合模式共用背景，方案重新加载保留图片且不覆盖全覆盖背景', () => {
  const state = normalize({ mode: 'native', appearancePolicy: 'full', background: 'paper', fusionBackground: 'custom', fusionCustomImage: 'img-b' });
  const saved = presetSnapshot(state);
  assert.equal(saved.background, 'custom');
  const [preset] = normalize({ presets: [{ id: 'native', name: '原生', settings: saved }] }).presets;
  assert.equal(preset.settings.customImage, 'img-b');
  const next = mergePreset({ ...state, mode: 'standard', fusionBackground: 'native' }, preset.settings);
  assert.equal(next.fusionBackground, 'custom');
  assert.equal(next.background, 'paper');
});

test('方案快照取当前背景策略，应用方案写回对应字段且不修改原状态', () => {
  const state = normalize({ appearancePolicy: 'fusion', mode: 'immersive', fusionBackground: 'paper', fusionCustomImage: 'img-b', background: 'none', customImage: 'img-a', size: 18 });
  const snapshot = presetSnapshot(state);
  assert.equal(snapshot.background, 'paper');
  assert.equal(snapshot.customImage, 'img-b');
  const next = mergePreset(state, { background: 'none', customImage: 'img-c', size: 22 });
  assert.equal(next.fusionBackground, 'none');
  assert.equal(next.fusionCustomImage, 'img-c');
  assert.equal(next.background, 'none');
  assert.equal(next.customImage, 'img-a');
  assert.equal(next.size, 22);
  assert.equal(state.size, 18);
  assert.deepEqual(next.toolbar, state.toolbar);
  assert.deepEqual(DEFAULTS.presets, []);
});

test('备份读取检查格式、JSON 和大小，预览按类别汇总', async () => {
  const backup = {
    format: 'fanqie-reader-backup', exportedAt: '2026-01-02T03:04:05.000Z',
    settings: { size: 18 }, themes: [{ name: '甲' }], presets: [{ id: 'u1', name: '乙' }],
    chats: { a: { record: { bookmarks: [1, 2] }, annotations: [{ id: 1 }] }, b: { record: {}, annotations: [] } },
    readerExtras: { comments: { a: [] }, notebook: [{}], editorial: { shelf: [{}, {}] } },
  };
  const file = data => ({ size: 100, text: async () => typeof data === 'string' ? data : JSON.stringify(data) });
  assert.deepEqual(await readBackupFile(file(backup)), backup);
  const summary = summarizeBackup(backup);
  assert.match(summary.parts.settings, /主题 1 个 · 阅读方案 1 个/);
  assert.match(summary.parts.chats, /2 个聊天 · 收藏 2 处 · 摘录 1 条/);
  assert.match(summary.parts.extras, /段评 1 章 · 手账 1 条 · 书架 2 本/);
  await assert.rejects(readBackupFile(file('{')), /有效的 JSON/);
  await assert.rejects(readBackupFile(file({ format: 'other' })), /不支持|不是支持/);
  await assert.rejects(readBackupFile({ size: 10 * 1024 * 1024 + 1, text: async () => '{}' }), /10 MB/);
  assert.equal(formatBytes(2048), '2 KB');
});

test('桌面快捷键默认关闭，启用后可保存', () => {
  assert.equal(normalize().desktopShortcuts, false);
  assert.equal(normalize({ desktopShortcuts: true }).desktopShortcuts, true);
});

test('跨模式预览和还原不改变两套背景及预览期间的阅读记录', async () => {
  const { Reader } = await import('../src/app.js');
  const reader = new Reader({ load: () => ({ appearancePolicy: 'fusion', mode: 'native', background: 'paper', fusionBackground: 'native' }), context: () => ({}) });
  Object.assign(reader, { panel: {}, apply() {}, anchor: () => null, pager: { reset() {} }, notice() {} });
  reader.previewPreset(reader.findPreset('focus'));
  assert.equal(reader.state.fusionBackground, 'none');
  reader.state.records.a = { id: 9 };
  assert.equal(reader.savedState().fusionBackground, 'native');
  reader.endPresetPreview(false);
  assert.equal(reader.state.background, 'paper');
  assert.equal(reader.state.fusionBackground, 'native');
  assert.equal(reader.state.records.a.id, 9);
});

test('本书方案修改不污染全局，可恢复跟随并保留独立配置', async () => {
  const { Reader } = await import('../src/app.js');
  const reader = new Reader({ load: () => ({ size: 18, theme: 'apricot' }), context: () => ({}) });
  Object.assign(reader, {
    chatKey: 'book-a', panel: { querySelector: () => null }, apply() {}, notice() {}, persistChatData() {},
    persist() { this.syncBookPreset(); },
  });
  assert.equal(reader.bookGlobalSettings, null);
  reader.toggleBookPreset();
  assert.ok(reader.bookGlobalSettings);
  reader.state.size = 24; reader.syncBookPreset();
  assert.equal(reader.record().bookPreset.settings.size, 24);
  assert.equal(reader.savedState().size, 18);
  reader.toggleBookPreset();
  assert.equal(reader.state.size, 18);
  assert.equal(reader.record().bookPreset.active, false);
  reader.toggleBookPreset();
  assert.equal(reader.state.size, 24);
  reader.chatKey = 'book-b'; reader.activateBookPreset(false);
  assert.equal(reader.state.size, 18);
  assert.equal(reader.bookGlobalSettings, null);
});

test('新增阅读界面开关默认关闭', () => {
  assert.equal(normalize().immersiveAutoHide, false);
  assert.equal(normalize().readingProgress, false);
  for (const key of ['progressChapter', 'progressFloor', 'progressPercent', 'progressRemaining']) {
    assert.equal(normalize()[key], false);
    assert.equal(normalize({ [key]: true })[key], true);
  }
  assert.equal(normalize({ immersiveAutoHide: true, readingProgress: true }).immersiveAutoHide, true);
  assert.equal(normalize({ immersiveAutoHide: true, readingProgress: true }).readingProgress, true);
});

test('轻量进度条复用滚动位置并可完全关闭', async () => {
  const { Reader } = await import('../src/app.js');
  const reader = new Reader({ load: () => ({}), context: () => ({}) });
  Object.assign(reader, {
    chat: { scrollHeight: 1200, clientHeight: 200, scrollTop: 500 },
    readingProgress: { hidden: true, toggleAttribute() {}, getAttribute() {}, setAttribute() {} },
    readingProgressBar: { style: { transform: '' } }, progressChapter: {}, progressMeta: {},
  });
  reader.state.readingProgress = true; reader.updateReadingProgress();
  assert.equal(reader.readingProgress.hidden, false);
  assert.equal(reader.readingProgressBar.style.transform, 'scaleX(0.5000)');
  assert.equal(reader.progressMeta.textContent, '');
  const chat = Array.from({ length: 372 }, () => ({ mes: '模拟正文' }));
  reader.host.context = () => ({ chat });
  Object.assign(reader.state, { progressChapter: true, progressFloor: true, progressPercent: true, progressRemaining: true });
  reader.updateReadingProgress({ anchor: { id: 365, ratio: .5 } });
  assert.equal(reader.progressChapter.textContent, '模拟正文');
  assert.equal(reader.progressMeta.textContent, '第 366 / 372 层 · 98% · 余 6 章');
  assert.equal(reader.chat.scrollTop, 500);
  reader.chat.scrollTop = 1000;
  reader.updateReadingProgress({ anchor: { id: 369, ratio: .5 } }, true);
  assert.equal(reader.progressMeta.textContent, '第 372 / 372 层 · 100% · 余 0 章');
  assert.equal(reader.progressId, 371);
  reader.state.readingProgress = false; reader.updateReadingProgress();
  assert.equal(reader.readingProgress.hidden, true);
  assert.equal(reader.progressChat, null);
  assert.equal(reader.progressMeta.textContent, '');
});

test('书架进度保留末屏定位，新增聊天楼层后不再显示已读完', async () => {
  const { Reader } = await import('../src/app.js');
  const context = { chatId: 'file', characterId: 1, chat: Array(372) };
  const reader = new Reader({ load: () => ({}), context: () => context });
  reader.active = true;
  reader.persistChatData = () => {};
  reader.chat = { scrollHeight: 1200, clientHeight: 200, scrollTop: 1000 };
  reader.capturePosition({ id: 369, ratio: .5 });
  const { id, ratio, endAt } = reader.record();
  assert.deepEqual([id, ratio, endAt], [369, .5, 372]);
  assert.equal(readingProgressInfo(id, ratio, 372, endAt).floor, 372);
  assert.equal(readingProgressInfo(id, ratio, 373, endAt).floor, 370);
  assert.equal(readingProgressInfo(0, 0, 372).floor, 1);
  reader.chat.scrollTop = 300;
  reader.capturePosition({ id, ratio });
  assert.equal(reader.record().endAt, undefined);
  context.chatId = 'other-file';
  reader.capturePosition({ id: 0, ratio: 0 });
  assert.equal(reader.record().id, id);
});

test('书架最近读取酒馆原生最近聊天接口', async () => {
  const originalFetch = globalThis.fetch, calls = [];
  const rows = [{ file_name: '角色 - 2026-12-13@14h42m54s.jsonl', avatar: '角色.png', chat_items: 117 }];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => rows };
  };
  try {
    const signal = new AbortController().signal;
    const host = { context: () => ({ getRequestHeaders: () => ({ 'Content-Type': 'application/json' }) }) };
    assert.deepEqual(await readShelfRecent(host, signal), rows);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/chats/recent');
    assert.equal(calls[0].options.method, 'POST');
    assert.equal(calls[0].options.cache, 'no-cache');
    assert.equal(calls[0].options.signal, signal);
    assert.deepEqual(JSON.parse(calls[0].options.body), { max: 15, pinned: [] });
  } finally { globalThis.fetch = originalFetch; }
});

test('生成自动跟随默认开启且可独立关闭', () => {
  assert.equal(normalize().generationFollow, true);
  assert.equal(normalize({ generationFollow: false }).generationFollow, false);
  assert.equal(normalize({ generationFollow: 'false' }).generationFollow, true);
});
