/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';

const attrs = new Map();
const root = { scrollTop: 0, scrollLeft: 0, scrollTo(left, top) { this.scrollLeft = left; this.scrollTop = top; } };
const body = { focus() { document.activeElement = body; } };
globalThis.document = {
  body, scrollingElement: root, activeElement: body,
  documentElement: { setAttribute: (k, v) => attrs.set(k, v), removeAttribute: k => attrs.delete(k), hasAttribute: k => attrs.has(k) },
};
const focusable = (connected = true) => { const el = { isConnected: connected, focused: 0, focus() { this.focused++; document.activeElement = this; } }; return el; };
const overlay = () => {
  const listeners = new Map(), children = new Set();
  return {
    children, contains: el => children.has(el),
    addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
    key(key) { const ev = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } }; listeners.get('keydown')?.(ev); return ev; },
    has: type => listeners.has(type),
  };
};
const { bindReaderModal } = await import('../src/ui.js');

test('Esc 关闭弹窗且阻止冒泡，释放后恢复焦点与滚动并移除监听', () => {
  const trigger = focusable(); document.activeElement = trigger;
  const node = overlay(); let closed = 0;
  const release = bindReaderModal(node, () => { closed++; release(); }, null);
  assert.equal(attrs.has('data-fq-modal-open'), true);
  const input = focusable(); node.children.add(input); input.focus();
  root.scrollTop = 120;
  const ev = node.key('Escape');
  assert.equal(closed, 1); assert.equal(ev.prevented, true); assert.equal(ev.stopped, true);
  assert.equal(attrs.has('data-fq-modal-open'), false);
  assert.equal(document.activeElement, trigger); assert.equal(root.scrollTop, 0);
  assert.equal(node.has('keydown'), false);
  release();
  assert.equal(trigger.focused, 1);
});

test('嵌套弹窗按计数解锁，其他按键不关闭，焦点已移到外部时不抢焦点', () => {
  const a = overlay(), b = overlay();
  const ra = bindReaderModal(a, () => {}, null), rb = bindReaderModal(b, () => {}, null);
  assert.equal(b.key('Enter').prevented, false);
  rb(); assert.equal(attrs.has('data-fq-modal-open'), true);
  const trigger = focusable(); document.activeElement = trigger;
  const outside = focusable(); outside.focus();
  ra(); assert.equal(attrs.has('data-fq-modal-open'), false);
  assert.equal(document.activeElement, outside);
});

test('signal 中止时自动释放，断开的原焦点不会被聚焦', () => {
  const gone = focusable(false); document.activeElement = gone;
  const controller = new AbortController(), node = overlay();
  bindReaderModal(node, () => {}, controller.signal);
  controller.abort();
  assert.equal(attrs.has('data-fq-modal-open'), false);
  assert.equal(gone.focused, 0);
  assert.equal(node.has('keydown'), false);
});
