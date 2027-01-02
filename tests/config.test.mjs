/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { NativeThemeIsolation, NativeUIColorBridge } from '../src/native-ui.js';
import { resolveTapZone } from '../src/ergonomics.js';
import { computeBookStats } from '../src/stats-card.js';
import { normalize, normalizeRecord, mergeRecords, mergeMarks, resolveColors, contrast, themeSnapshot, effectiveBackground, effectiveImage } from '../src/config.js';
import { normalizeShare, shareSnapshot, SHARE_LAYOUTS, SHARE_LAYOUT_GROUPS } from '../src/share-settings.js';

test('分享版式分类完整且互不重复', () => {
  const categorized = SHARE_LAYOUT_GROUPS.filter(([id]) => !['recent', 'all'].includes(id)).flatMap(([, , keys]) => keys);
  assert.equal(new Set(categorized).size, categorized.length);
  assert.deepEqual([...categorized].sort(), Object.keys(SHARE_LAYOUTS).sort());
});

test('装饰位置按白名单保存并限制在画布百分比范围内', () => {
  const state = normalizeShare({
    decorations: 'waxseal,paperclip,unknown',
    decorPositions: {
      waxseal: { x: 120, y: -5 },
      paperclip: { x: 25.5, y: 75.25 },
      postmark: { x: '30', y: 40 },
      unknown: { x: 10, y: 10 },
    },
  });
  assert.equal(state.decorations, 'waxseal,paperclip');
  assert.deepEqual(state.decorPositions, { waxseal: { x: 100, y: 0 }, paperclip: { x: 25.5, y: 75.25 } });
  assert.deepEqual(shareSnapshot(state).decorPositions, state.decorPositions);
});

test('导入配置只接受已知字段、有效颜色及有限范围，拒绝原型污染', () => {
  const state = normalize(JSON.parse('{"size":900,"leading":0,"theme":"bad","method":"pages","enabled":"false","colors":{"ink":"url(x)"},"records":{"__proto__":{"id":2,"ratio":999,"bookmarks":[2,2,-1,"3"]}}}'));
  assert.equal(state.size, 30); assert.equal(state.leading, 1.3); assert.equal(state.theme, 'auto');
  assert.equal(state.enabled, true); assert.equal(state.method, 'pages');
  assert.equal(state.colors.ink, '#39372f'); assert.deepEqual(state.records.__proto__.bookmarks, [2]);
  assert.equal({}.id, undefined);
});
test('手动主题不受系统明暗覆盖，各个面板分别校验对比度', () => {
  const state = normalize({ theme: 'pink', customColors: true, unified: false, colors: { paper: '#ffffff', ink: '#fefefe', panel: '#000000', quote: '#ffffff', accent: '#000000' } });
  const light = resolveColors(state, false), dark = resolveColors(state, true);
  assert.deepEqual(light, dark);
  assert.ok(contrast(light.ink, light.paper) >= 4.5);
  assert.ok(contrast(light.uiInk, light.panel) >= 4.5);
  assert.ok(contrast(light.quote, light.paper) >= 4.5);
  assert.ok(contrast(light.uiAccent, light.panel) >= 4.5);
});
test('主题导出不包含聊天位置、收藏、主题库或启停状态', () => {
  const state = normalize({ records: { test: { id: 12, bookmarks: [4] } }, theme: 'night', method: 'pages' });
  const snapshot = themeSnapshot(state);
  assert.equal(snapshot.records, undefined); assert.equal(snapshot.themes, undefined); assert.equal(snapshot.enabled, undefined);
  assert.equal(snapshot.theme, 'night'); assert.equal(snapshot.method, 'pages');
});
test('自定义彩色对比度修正保留原色相主通道而不退化为纯黑', () => {
  const rgb = hex => hex.match(/[\da-f]{2}/gi).map(x => parseInt(x, 16));
  const light = resolveColors(normalize({ theme: 'apricot', customColors: true, colors: { paper: '#f6f0e3', ink: '#4c7c48', accent: '#d96b86', quote: '#4e89b8' } }), false);
  const [gr, gg, gb] = rgb(light.ink), [qr, qg, qb] = rgb(light.quote), [ar, ag, ab] = rgb(light.accent);
  assert.ok(contrast(light.ink, light.paper) >= 4.5 && gg > gr && gg > gb);
  assert.ok(contrast(light.quote, light.paper) >= 4.5 && qb > qr && qb >= qg);
  assert.ok(contrast(light.uiAccent, light.panel) >= 4.5 && ar > ag);
});

test('默认原生外观并保留既有阅读模式和字体配置', () => {
  assert.equal(normalize().mode, 'native');
  for (const mode of ['native', 'standard', 'illustrated', 'light', 'immersive']) {
    const state = normalize({ mode, font: 'custom', customFont: 'Test Font', globalFont: true });
    assert.equal(state.mode, mode);
    assert.equal(state.customFont, 'Test Font');
    assert.equal(state.globalFont, true);
    assert.equal(themeSnapshot(state).mode, mode);
  }
});

test('两种接管方式分别记忆背景和图片，升级保留旧配置', () => {
  const old = normalize({ mode: 'standard', background: 'custom', customImage: 'old' });
  assert.equal(old.appearancePolicy, 'full');
  assert.equal(effectiveBackground(old), 'custom');
  assert.equal(effectiveImage(old), 'old');
  const fusion = normalize({ ...old, appearancePolicy: 'fusion' });
  assert.equal(effectiveBackground(fusion), 'native');
  const configured = normalize({ ...fusion, fusionBackground: 'custom', fusionCustomImage: 'new' });
  assert.equal(effectiveImage(configured), 'new');
  assert.equal(effectiveImage({ ...configured, appearancePolicy: 'full' }), 'old');
  assert.equal(normalize({ appearancePolicy: 'invalid' }).appearancePolicy, 'full');
});


function mockElement(attributes = {}) {
  const attrs = new Map(Object.entries(attributes));
  return {
    getAttribute: name => attrs.get(name) ?? null,
    setAttribute: (name, value) => attrs.set(name, value),
    removeAttribute: name => attrs.delete(name),
  };
}
test('全覆盖在反复切换主题、重建样式及修改 media 后持续隔离，退出恢复最新原生状态', () => {
  const previousDoc = globalThis.document, previousObserver = globalThis.MutationObserver;
  const first = mockElement(), second = mockElement({ media: 'screen' });
  first.textContent = 'theme A'; first.sheet = { disabled: false };
  second.textContent = 'theme D'; second.sheet = { disabled: true };
  let node = first;
  globalThis.document = { head: {}, querySelector: selector => {
    assert.equal(selector, 'style#custom-style'); return node;
  } };
  let callback;
  globalThis.MutationObserver = class { constructor(fn) { callback = fn; } observe() {} disconnect() {} };
  try {
    const controller = new AbortController(), isolation = new NativeThemeIsolation(controller.signal);
    isolation.sync(true); assert.equal(first.getAttribute('media'), 'not all');
    // 切换主题直接重写 CSS、CSSOM 重建，不需要等待观察器即保持禁用。
    first.textContent = 'theme B'; first.sheet = { disabled: false };
    assert.equal(first.getAttribute('media'), 'not all');
    first.textContent = 'theme C'; callback();
    assert.equal(first.getAttribute('media'), 'not all');
    node = second; callback();
    assert.equal(first.getAttribute('media'), null);
    assert.equal(first.textContent, 'theme C');
    assert.equal(second.getAttribute('media'), 'not all');
    // 原生后来修改 media 时，隔离结束应保留新值；从不改原生 sheet.disabled。
    second.setAttribute('media', 'print'); callback();
    assert.equal(second.getAttribute('media'), 'not all');
    isolation.sync(false);
    assert.equal(second.getAttribute('media'), 'print');
    assert.equal(second.sheet.disabled, true);
    isolation.sync(true); controller.abort();
    assert.equal(second.getAttribute('media'), 'print');
    assert.equal(second.textContent, 'theme D');
  } finally {
    globalThis.document = previousDoc; globalThis.MutationObserver = previousObserver;
  }
});

test('全覆盖切换原生主题不读写原生颜色选择器、不改变书籍配色，手机顶部退出时恢复新主题', () => {
  const previousDoc = globalThis.document, previousObserver = globalThis.MutationObserver;
  const meta = mockElement({ content: '#ffffff' });
  meta.name = 'theme-color';
  const late = mockElement({ content: '#20352c' });
  late.name = '';
  globalThis.document = {
    head: { querySelectorAll: selector => { assert.equal(selector, 'meta'); return [late, meta]; } },
    getElementById: () => assert.fail('不应接触原生色板'),
  };
  let callback;
  globalThis.MutationObserver = class { constructor(fn) { callback = fn; } observe() {} disconnect() {} };
  try {
    const state = normalize({ mode: 'standard', theme: 'bamboo', nativeUI: true });
    const reader = { state, apply: () => assert.fail('不可反向修改书籍外观'), persist: () => assert.fail('不可自动保存原生颜色') };
    const before = structuredClone(state), controller = new AbortController();
    const bridge = new NativeUIColorBridge(reader, controller.signal);
    bridge.sync(resolveColors(state, false));
    assert.equal(meta.getAttribute('content'), '#f5f8ef');
    assert.equal(late.getAttribute('content'), '#20352c');
    late.name = 'theme-color'; callback();
    assert.equal(late.getAttribute('content'), '#f5f8ef');
    meta.setAttribute('content', '#000000'); callback();
    assert.equal(meta.getAttribute('content'), '#f5f8ef');
    assert.deepEqual(state, before);
    state.appearancePolicy = 'fusion'; bridge.sync(resolveColors(state, false));
    assert.equal(meta.getAttribute('content'), '#000000');
    assert.equal(late.getAttribute('content'), '#20352c');
    state.appearancePolicy = 'full'; bridge.sync(resolveColors(state, false));
    controller.abort(); assert.equal(meta.getAttribute('content'), '#000000');
  } finally {
    globalThis.document = previousDoc; globalThis.MutationObserver = previousObserver;
  }
});


test('书架、工具页与阅读页切换时，手机顶部跟随当前页面并在关闭时恢复', () => {
  const previousDoc = globalThis.document, previousObserver = globalThis.MutationObserver;
  const meta = mockElement({ content: '#123456' });
  meta.name = 'theme-color';
  const root = mockElement();
  root.toggleAttribute = (key, on) => on ? root.setAttribute(key, '') : root.removeAttribute(key);
  globalThis.document = { documentElement: root, body: { hasAttribute: () => true }, head: { querySelectorAll: () => [meta] } };
  globalThis.MutationObserver = class { observe() {} disconnect() {} };
  try {
    const state = normalize({ mode: 'immersive', appearancePolicy: 'library', theme: 'apricot' });
    const editorial = { home: {}, library: { expanded: false } };
    const controller = new AbortController();
    const bridge = new NativeUIColorBridge({ state, enhancements: { editorial } }, controller.signal);
    const check = (expected, panel) => {
      bridge.sync(resolveColors(state, false));
      assert.equal(meta.getAttribute('content'), expected);
      assert.equal(root.getAttribute('data-fq-panel-top'), panel ? '' : null);
    };
    check('#fbf7ef', true);
    editorial.home = null;
    check('#f6f0e3', false);
    editorial.library.expanded = true;
    state.theme = 'night';
    check('#2b2d29', true);
    editorial.library.expanded = false;
    check('#242523', false);
    state.appearancePolicy = 'full';
    check('#2b2d29', true);
    document.body.hasAttribute = () => false;
    check('#242523', false);
    state.mode = 'standard';
    check('#2b2d29', true);
    state.nativeUI = false;
    check('#123456', false);
    controller.abort();
  } finally {
    globalThis.document = previousDoc; globalThis.MutationObserver = previousObserver;
  }
});

test('晋江阅读风格可选，旧配置继续默认番茄且自动配色正确', () => {
  assert.equal(normalize().readerStyle, 'fanqie');
  assert.equal(normalize({ readerStyle: 'unknown' }).readerStyle, 'fanqie');
  const jjwxc = normalize({ readerStyle: 'jjwxc' });
  assert.equal(jjwxc.readerStyle, 'jjwxc');
  assert.equal(resolveColors(jjwxc, false).accent, '#566e5c');
  assert.equal(resolveColors(jjwxc, true).accent, '#efaa85');
  assert.equal(resolveColors(normalize(), false).accent, '#af452f');
  assert.equal(themeSnapshot(jjwxc).readerStyle, 'jjwxc');
});

test('旧聊天记录迁移合并时保留收藏、章节名与较新的阅读位置', () => {
  const legacy = normalizeRecord({ id: 12, ratio: .4, bookmarks: [2, 4], titles: { 2: { title: '旧标题' } } });
  const indexed = normalizeRecord({ id: 18, ratio: .7, updatedAt: 200, bookmarks: [4, 6], titles: { 6: { title: '新标题' } } });
  const merged = mergeRecords(indexed, legacy);
  assert.equal(merged.id, 18);
  assert.equal(merged.ratio, .7);
  assert.deepEqual(merged.bookmarks, [2, 4, 6]);
  assert.deepEqual(Object.keys(merged.titles).sort(), ['2', '6']);
  assert.equal(merged.updatedAt, 200);
  const olderV2 = mergeRecords({ id: 8, ratio: .8 }, { id: 12, ratio: .1 });
  assert.equal(olderV2.id, 12);
});

test('本书独立方案随阅读记录规范化与合并，默认跟随全局', () => {
  assert.equal(normalizeRecord({}).bookPreset, undefined);
  const record = normalizeRecord({ id: 3, bookPreset: { active: true, settings: { size: 23, mode: 'immersive', background: 'night', records: { bad: 1 } } } });
  assert.equal(record.bookPreset.active, true);
  assert.equal(record.bookPreset.settings.size, 23);
  assert.equal(record.bookPreset.settings.mode, 'immersive');
  assert.equal(record.bookPreset.settings.background, 'night');
  assert.equal(record.bookPreset.settings.records, undefined);
  const disabled = normalizeRecord({ ...record, updatedAt: 200, bookPreset: { ...record.bookPreset, active: false } });
  const merged = mergeRecords(record, disabled);
  assert.equal(merged.bookPreset.active, false);
  assert.equal(merged.bookPreset.settings.size, 23);
});

test('旧划线与 IndexedDB 划线合并，重复项以较新批注为准', () => {
  const old = [{ id: 1, start: 2, end: 4, quote: '旧', style: 'solid' }, { id: 1, start: 8, end: 10, quote: '留存', style: 'wavy' }];
  const saved = [{ id: 1, start: 2, end: 4, quote: '旧', style: 'hl-sage', updatedAt: 300 }];
  const merged = mergeMarks(saved, old);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(x => x.start === 2).style, 'hl-sage');
  assert.equal(merged.find(x => x.start === 8).quote, '留存');
});


test('阅读时长记录兼容旧数据，并在聊天记录合并时保留较大累计值', () => {
  const old = normalizeRecord({ id: 2, bookmarks: [1] });
  const current = normalizeRecord({ id: 3, readingSeconds: 3661 });
  assert.equal(old.readingSeconds, 0);
  assert.equal(current.readingSeconds, 3661);
  assert.equal(normalizeRecord({ readingSeconds: -12 }).readingSeconds, 0);
  assert.equal(mergeRecords(current, { id: 1, readingSeconds: 7200 }).readingSeconds, 7200);
  const stats = computeBookStats([{ mes: '第一章正文' }, { mes: '第二章正文' }], { id: 0, ratio: 0.5, readingSeconds: 3661 }, []);
  assert.equal(stats.readingSeconds, 3661);
  assert.equal(stats.totalChapters, 2);
  assert.ok(stats.readChars > 0 && stats.readChars < stats.totalChars);
});

test('按日阅读时长随记录保存，合并时同一天取较大值', () => {
  const a = normalizeRecord({ readingSeconds: 90, readingDays: { '2026-12-22': 30, '2026-12-23': 60, bad: 5, '2026-12-24': -1 } });
  assert.deepEqual(a.readingDays, { '2026-12-22': 30, '2026-12-23': 60 });
  assert.equal('readingDays' in normalizeRecord({ readingSeconds: 90 }), false);
  assert.deepEqual(mergeRecords(a, { readingDays: { '2026-12-21': 15, '2026-12-23': 45 } }).readingDays, { '2026-12-21': 15, '2026-12-22': 30, '2026-12-23': 60 });
  assert.deepEqual(mergeRecords({ id: 1 }, a).readingDays, a.readingDays);
});

test('单手翻页热区区分左右翻页、中间菜单与纯滑动模式', () => {
  const rect = { left: 0, top: 0, width: 1000, height: 800 };
  assert.equal(resolveTapZone(8, 400, rect, 'edge'), 'prev');
  assert.equal(resolveTapZone(992, 400, rect, 'edge'), 'next');
  assert.equal(resolveTapZone(500, 400, rect, 'onehand-right'), 'menu');
  assert.equal(resolveTapZone(500, 400, rect, 'onehand-left'), 'menu');
  assert.equal(resolveTapZone(500, 400, rect, 'swipe-only'), 'none');
});
