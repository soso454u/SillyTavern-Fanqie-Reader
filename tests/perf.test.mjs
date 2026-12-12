/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { perfStart, perfEnd, perfCount, perfReport, perfReset, setPerfEnabled, perfEnabled, installPerfConsole } from '../src/perf.js';

test('性能诊断默认关闭，关闭时不计时也不留统计', () => {
  assert.equal(perfEnabled(), false);
  assert.equal(perfStart(), 0);
  perfEnd('toc.render', perfStart()); perfCount('search.index.rebuild');
  assert.deepEqual(perfReport(), []);
});

test('开启后聚合次数、平均值、P95、最大值，可清空，关闭即丢弃', () => {
  setPerfEnabled(true);
  for (let i = 1; i <= 100; i++) perfEnd('pager.layout', performance.now() - i, 3);
  perfCount('search.index.rebuild'); perfCount('search.index.rebuild');
  const rows = Object.fromEntries(perfReport().map(row => [row.name, row]));
  assert.equal(rows['pager.layout'].count, 100);
  assert.equal(rows['pager.layout'].items, 300);
  assert.ok(rows['pager.layout'].p95Ms >= 94 && rows['pager.layout'].p95Ms <= 97);
  assert.ok(rows['pager.layout'].maxMs >= 100 && rows['pager.layout'].avgMs >= 50);
  assert.equal(rows['search.index.rebuild'].count, 2);
  assert.ok(Object.keys(rows['pager.layout']).every(key => ['name', 'count', 'avgMs', 'p95Ms', 'maxMs', 'totalMs', 'perSecond', 'items'].includes(key)), '只含名称与数字');
  perfReset(); assert.deepEqual(perfReport(), []);
  perfCount('x'); setPerfEnabled(false); assert.deepEqual(perfReport(), []);
});

test('控制台入口可安装与卸载，不覆盖他人的同名对象', () => {
  const remove = installPerfConsole();
  assert.equal(globalThis.fqReaderPerf.enabled, false);
  globalThis.fqReaderPerf.enable(); assert.equal(perfEnabled(), true);
  globalThis.fqReaderPerf.disable(); assert.equal(perfEnabled(), false);
  remove(); assert.equal(globalThis.fqReaderPerf, undefined);
  const removeOld = installPerfConsole(); const removeNew = installPerfConsole();
  removeOld(); assert.ok(globalThis.fqReaderPerf, '旧实例卸载不删除新实例入口');
  removeNew(); assert.equal(globalThis.fqReaderPerf, undefined);
});
