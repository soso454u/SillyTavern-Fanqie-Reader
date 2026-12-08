/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, resolveColors, contrast, themeSnapshot } from '../src/config.js';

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
