/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// 极简 IndexedDB 模拟：异步请求、事务 oncomplete、版本升级、连接关闭与 versionchange。
function fakeIndexedDB() {
  const server = { version: 0, stores: new Map(), opens: 0, connections: new Set(), failNextOpen: false };
  const invalid = () => Object.assign(new Error('连接已关闭'), { name: 'InvalidStateError' });
  class Request { constructor() { this.result = undefined; this.error = null; this.onsuccess = null; this.onerror = null; } }
  class Store {
    constructor(tx, name) { this.tx = tx; this.def = server.stores.get(name); }
    queue(run) { const request = new Request(); this.tx.ops.push(() => { request.result = run(); request.onsuccess?.(); }); this.tx.schedule(); return request; }
    keyOf(value, key) { return this.def.keyPath ? value[this.def.keyPath] : key; }
    get(key) { return this.queue(() => structuredClone(this.def.data.get(key))); }
    getAll() { return this.queue(() => [...this.def.data.values()].map(value => structuredClone(value))); }
    put(value, key) { return this.queue(() => { const k = this.keyOf(value, key); this.tx.writes.push(() => this.def.data.set(k, structuredClone(value))); return k; }); }
    add(value, key) { return this.queue(() => { const k = this.keyOf(value, key); if (this.def.data.has(k)) throw new Error('ConstraintError'); this.tx.writes.push(() => this.def.data.set(k, structuredClone(value))); return k; }); }
    delete(key) { return this.queue(() => { this.tx.writes.push(() => this.def.data.delete(key)); }); }
    openCursor() { return this.queue(() => null); }
  }
  class Transaction {
    constructor(db, names) { this.db = db; this.names = new Set([].concat(names)); this.ops = []; this.writes = []; this.scheduled = false; this.aborted = false; db.pending++; }
    objectStore(name) { if (!this.names.has(name) && !this.upgrade) throw new Error('NotFoundError'); return new Store(this, name); }
    schedule() {
      if (this.scheduled) return; this.scheduled = true;
      setTimeout(() => {
        while (this.ops.length && !this.aborted) this.ops.shift()();
        this.db.pending--;
        if (this.aborted) { this.onabort?.(); return; }
        for (const write of this.writes) write();
        this.oncomplete?.();
        if (!this.db.pending && this.db.closePending) this.db.closed = true;
      }, 0);
    }
    abort() { this.aborted = true; }
  }
  class Database {
    constructor() { this.closed = false; this.closePending = false; this.pending = 0; this.onversionchange = null; this.onclose = null; this.objectStoreNames = { contains: name => server.stores.has(name) }; server.connections.add(this); }
    transaction(names) { if (this.closed || this.closePending) throw invalid(); const tx = new Transaction(this, names); tx.schedule(); return tx; }
    createObjectStore(name, options = {}) { server.stores.set(name, { keyPath: options.keyPath, data: new Map() }); return new Store(this.upgradeTx, name); }
    close() { this.closePending = true; server.connections.delete(this); if (!this.pending) this.closed = true; }
  }
  const indexedDB = {
    open(name, version) {
      server.opens++;
      const request = new Request();
      setTimeout(() => {
        if (server.failNextOpen) { server.failNextOpen = false; request.error = new Error('打开被拒绝'); request.onerror?.(); return; }
        const db = new Database();
        request.result = db;
        if (server.version < version) {
          const tx = new Transaction(db, []); tx.upgrade = true; db.upgradeTx = tx; request.transaction = tx;
          server.version = version; request.onupgradeneeded?.();
          tx.oncomplete = () => request.onsuccess?.(); tx.schedule();
        } else request.onsuccess?.();
      }, 0);
      return request;
    },
  };
  return { server, indexedDB };
}

const { server, indexedDB } = fakeIndexedDB();
globalThis.indexedDB = indexedDB;
const { imageStore, fontStore, chatDataStore, closeAssetDatabase } = await import('../src/assets.js');
const blob = size => ({ size });
const live = () => [...server.connections].filter(db => !db.closed && !db.closePending).length;

test('图片、字体、聊天数据读写复用同一连接，事务完成后才返回结果', async () => {
  const id = await imageStore('put', { blob: blob(10), thumb: blob(2), name: '背景', width: 1, height: 1 });
  assert.equal((await imageStore('list')).length, 1);
  assert.equal((await imageStore('get', null, id)).name, '背景');
  await fontStore('put', { id: 'f1', name: '字体', blob: blob(3) });
  assert.deepEqual((await fontStore('list')).map(row => row.id), ['f1']);
  await chatDataStore('put', 'chat:a', { record: { id: 3 }, annotations: [{ id: 1 }] });
  assert.equal((await chatDataStore('get', 'chat:a')).record.id, 3);
  await chatDataStore('bulkPut', null, [{ key: 'chat:b', record: { id: 1 } }, { key: '', record: {} }]);
  assert.deepEqual((await chatDataStore('getMany', ['chat:a', 'chat:b', 'missing'])).map(row => row.key).sort(), ['chat:a', 'chat:b']);
  const results = await Promise.all([chatDataStore('get', 'chat:a'), chatDataStore('get', 'chat:b'), imageStore('list'), fontStore('get', null, 'f1')]);
  assert.equal(results[0].key, 'chat:a');
  assert.equal(server.opens, 1, '多次读写只打开一次数据库');
  await imageStore('delete', null, id);
  assert.equal((await imageStore('list')).length, 0);
  await chatDataStore('delete', 'chat:b');
  assert.equal(await chatDataStore('get', 'chat:b'), null);
});

test('图库超额时中止事务且不覆盖旧数据', async () => {
  await assert.rejects(imageStore('put', { blob: blob(60 * 1024 * 1024) }), /50 MB/);
  assert.equal((await imageStore('list')).length, 0);
});

test('versionchange 与连接意外失效后自动重新连接，原有数据保留', async () => {
  const opens = server.opens;
  for (const db of server.connections) db.onversionchange?.();
  assert.equal((await chatDataStore('get', 'chat:a')).record.id, 3);
  assert.equal(server.opens, opens + 1, 'versionchange 后重新打开');
  for (const db of server.connections) db.closed = true; // 浏览器回收连接但未发出 close 事件
  assert.equal((await chatDataStore('get', 'chat:a')).record.id, 3);
  assert.equal(server.opens, opens + 2, 'InvalidStateError 后重试一次');
  for (const db of [...server.connections]) { db.closed = true; db.onclose?.(); }
  assert.equal((await chatDataStore('get', 'chat:a')).record.id, 3);
  assert.equal(server.opens, opens + 3);
});

test('打开失败不缓存失败结果，下次操作重新尝试', async () => {
  closeAssetDatabase();
  const opens = server.opens;
  server.failNextOpen = true;
  await assert.rejects(chatDataStore('get', 'chat:a'), /打开被拒绝/);
  assert.equal((await chatDataStore('get', 'chat:a')).record.id, 3);
  assert.equal(server.opens, opens + 2);
});

test('停用时等待进行中的写入完成再关闭，之后的读写重新连接', async () => {
  const writing = chatDataStore('put', 'chat:c', { record: { id: 9 } });
  closeAssetDatabase();
  await writing;
  assert.equal(live(), 0, '空闲后关闭连接');
  const opens = server.opens;
  assert.equal((await chatDataStore('get', 'chat:c')).record.id, 9);
  assert.equal(server.opens, opens + 1);
  closeAssetDatabase();
  await Promise.resolve();
  assert.equal(live(), 0);
});

test('预备份读取失败时中止恢复，跳过预备份时旧写入不会覆盖恢复结果', async () => {
  const { Reader } = await import('../src/app.js');
  const reader = new Reader({ load: () => ({ records: { a: { id: 3 }, b: { id: 8 } } }), context: () => ({}) });
  Object.assign(reader, { active: true, apply() {}, anchor: () => null, pager: { reset() {} }, annotations: { render() {} }, persist() {}, queueToc() {}, notice() {} });
  const backup = { chats: { a: { record: { id: 1 } }, b: { record: { id: 2 } } } };
  const parts = new Set(['chats']);
  closeAssetDatabase(); server.failNextOpen = true;
  await assert.rejects(reader.applyBackup(backup, parts, true), /无法完整备份/);
  assert.equal(reader.state.records.a.id, 3);
  reader.chatKey = 'a'; reader.persistChatData();
  await reader.applyBackup(backup, parts);
  assert.equal(reader.chatDataTimers.size, 0);
  assert.equal((await chatDataStore('get', 'a')).record.id, 1);
  assert.equal(reader.state.records.b.id, 2);
  closeAssetDatabase();
});
