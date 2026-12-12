/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 开发诊断：默认关闭。关闭时 perfStart 只做一次布尔判断并返回 0，不计时、不输出日志、不碰 DOM。
// 只记录操作名称、次数与耗时，不记录聊天正文、角色信息或任何密钥。
const PERF_FLAG = 'fq-reader-perf';
const PERF_SAMPLES = 256;
const perfStats = new Map();
let perfOn = false;
try { perfOn = globalThis.localStorage?.getItem(PERF_FLAG) === '1'; } catch {}

export function perfEnabled() { return perfOn; }
export function perfStart() { return perfOn ? performance.now() || Number.MIN_VALUE : 0; }
function perfRecord(name, duration, size) {
  let item = perfStats.get(name);
  const now = performance.now();
  if (!item) perfStats.set(name, item = { count: 0, timed: 0, total: 0, max: 0, size: 0, samples: new Float64Array(PERF_SAMPLES), filled: 0, cursor: 0, firstAt: now, lastAt: now });
  item.count++; item.lastAt = now;
  if (Number.isFinite(size)) item.size += size;
  if (!Number.isFinite(duration)) return;
  item.timed++; item.total += duration;
  if (duration > item.max) item.max = duration;
  item.samples[item.cursor] = duration;
  item.cursor = (item.cursor + 1) % PERF_SAMPLES;
  if (item.filled < PERF_SAMPLES) item.filled++;
}
export function perfEnd(name, start, size) { if (start && perfOn) perfRecord(name, performance.now() - start, size); }
export function perfCount(name, size) { if (perfOn) perfRecord(name, NaN, size); }
export function perfReport() {
  const round = value => Math.round(value * 100) / 100;
  return [...perfStats].map(([name, item]) => {
    const sorted = Array.from(item.samples.subarray(0, item.filled)).sort((a, b) => a - b);
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * .95) - 1)] : 0;
    const seconds = (item.lastAt - item.firstAt) / 1000;
    return {
      name, count: item.count,
      avgMs: item.timed ? round(item.total / item.timed) : 0, p95Ms: round(p95), maxMs: round(item.max), totalMs: round(item.total),
      perSecond: seconds > 0 ? round(item.count / seconds) : item.count,
      ...(item.size ? { items: item.size } : {}),
    };
  }).sort((a, b) => b.totalMs - a.totalMs || b.count - a.count);
}
export function perfReset() { perfStats.clear(); }
export function setPerfEnabled(value, remember = false) {
  perfOn = Boolean(value);
  if (!perfOn) perfStats.clear();
  try {
    if (remember && perfOn) globalThis.localStorage?.setItem(PERF_FLAG, '1');
    else if (!perfOn) globalThis.localStorage?.removeItem(PERF_FLAG);
  } catch {}
  return perfOn;
}
// 控制台入口：fqReaderPerf.enable() / .report() / .reset() / .disable()。
export function installPerfConsole() {
  const api = Object.freeze({
    enable: (remember = false) => setPerfEnabled(true, remember),
    disable: () => setPerfEnabled(false),
    reset: () => { perfReset(); return true; },
    report: () => { const rows = perfReport(); if (rows.length) console.table(rows); else console.info('[书籍模式] 暂无性能统计；先调用 fqReaderPerf.enable() 再操作阅读器。'); return rows; },
    get enabled() { return perfOn; },
  });
  globalThis.fqReaderPerf = api;
  return () => { if (globalThis.fqReaderPerf === api) delete globalThis.fqReaderPerf; };
}
