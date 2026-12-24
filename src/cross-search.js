/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { openEditorialDialog, editorialButton } from './editorial-common.js';
import { cleanSearchText } from './radar-timeline.js';
import { shelfFileId, chatLabel } from './bookshelf.js';

const CROSS_PAGE = 40, CROSS_PER_CHAT = 50, CROSS_CONTEXT = 32;
const CROSS_CACHE_CHARS = 6e6;

// 标点、空格和大小写不影响匹配；at 记录每个保留字在原文中的位置。
export function foldSearchText(text) {
  const at = [];
  let plain = '', index = 0;
  for (const char of text) {
    if (/[\p{L}\p{N}]/u.test(char)) {
      const lower = char.toLowerCase();
      for (let i = 0; i < lower.length; i++) at.push(index);
      plain += lower;
    }
    index += char.length;
  }
  return { plain, at };
}
const COMMON_SEARCH_CHARS = '的一是不了我你他她在有和就都不这中大为上个国时说也会着好要看想没很到之来去能还事如于而其所与及之者地得可年天心里后然对生多成方道无同已发当自子们我你他她它人么那这哪怎什为因所于以和其或但若并且然后现在已经正在将曾经又再只都也很最更非常较十分太挺极端非常0123456789etaoinshrdlucmfwypvbgkqjxz';
// 每个词选一个较少见的字交给酒馆初筛。即使原文在词中夹了标点或标签，这个字也必定还在。
export function parseCrossQuery(query) {
  const words = String(query ?? '').trim().split(/\s+/);
  const terms = [...new Set(words.map(word => foldSearchText(word).plain).filter(Boolean))];
  const pieces = terms.map(term => [...term].reduce((best, char) => {
    const rank = COMMON_SEARCH_CHARS.indexOf(char), bestRank = COMMON_SEARCH_CHARS.indexOf(best);
    return !best || (rank < 0 ? -1000 : rank) < (bestRank < 0 ? -1000 : bestRank) ? char : best;
  }, ''));
  return { terms, pieces, server: pieces.join(' '), length: terms.join('').length };
}
export function searchChatMessages(messages, { terms, pieces }, limit = CROSS_PER_CHAT) {
  const hits = [];
  let total = 0;
  const lead = terms.reduce((best, term) => term.length > best.length ? term : best, '');
  messages.forEach((item, id) => {
    const raw = item.mes.toLowerCase();
    // 先做最便宜的判断，绝大多数楼层到此为止。
    if (!pieces.every(piece => raw.includes(piece))) return;
    const text = cleanSearchText(item.mes), { plain, at } = foldSearchText(text);
    if (!terms.every(term => plain.includes(term))) return;
    total++;
    if (hits.length >= limit) return;
    const found = plain.indexOf(lead), start = at[found], tail = at[found + lead.length - 1];
    const end = tail + String.fromCodePoint(text.codePointAt(tail)).length, from = Math.max(0, start - CROSS_CONTEXT), to = Math.min(text.length, end + CROSS_CONTEXT);
    hits.push({ id, speaker: item.name, before: (from ? '…' : '') + text.slice(from, start), match: text.slice(start, end), after: text.slice(end, to) + (to < text.length ? '…' : '') });
  });
  return { hits, total };
}
// 首行是聊天元数据，不占楼层号。只留检索要用的字段，不保留多条回复等大块内容。
export function slimChatMessages(rows) {
  if (!Array.isArray(rows)) return [];
  const list = rows[0] && typeof rows[0].mes !== 'string' ? rows.slice(1) : rows;
  return list.map(item => ({ name: String(item?.name ?? ''), mes: typeof item?.mes === 'string' ? item.mes : '' }));
}
export function crossTargets(context) {
  const time = value => Number(value) || 0;
  return [
    // 酒馆已在角色列表里给出聊天总大小，没有聊天的角色不必询问。
    ...(context.characters ?? []).filter(item => item?.avatar && item.chat_size !== 0).map(item => ({ key: `char:${item.avatar}`, avatar: item.avatar, name: item.name || '未命名角色', at: time(item.date_last_chat) })),
    ...(context.groups ?? []).filter(item => item?.id && item.chats?.length).map(item => ({ key: `group:${item.id}`, avatar: '', groupId: item.id, name: item.name || '未命名群组', at: time(item.date_last_chat) })),
  ].sort((a, b) => b.at - a.at);
}

// 初筛和读取正文共用限流窗口。一次只请求一本，分页等待和停止后都没有预取任务。
async function fetchCrossRows(url, body, headers, signal) {
  const controller = new AbortController();
  let timer, cancel;
  // 超时覆盖响应体读取；即使手机浏览器未及时中止网络，也不再等待或使用迟到的结果。
  const interrupted = new Promise((_, reject) => {
    cancel = () => { reject(signal.reason ?? new Error('请求超时')); controller.abort(); };
    signal.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(cancel, url === '/api/chats/search' ? 12000 : 30000);
  });
  try {
    const response = await Promise.race([fetch(url, {
      method: 'POST', headers: headers(), signal: controller.signal, cache: 'no-cache', body: JSON.stringify(body),
    }), interrupted]);
    if (!response.ok) {
      controller.abort();
      return { status: response.status, retryAfter: response.headers?.get?.('Retry-After') };
    }
    const rows = await Promise.race([response.json(), interrupted]);
    return { rows };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}
function crossDelay(ms, signal) {
  return new Promise((resolve, reject) => {
    const cancel = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(); }, ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

export async function* crossSearchBooks({ context, headers, query, signal, cache, onProgress = () => {}, onWait = () => {}, throttle = {} }) {
  const targets = crossTargets(context);
  let failed = 0, consecutive = 0;
  const request = async (url, body) => {
    // 仅对短暂故障重试原请求一次。切换关键词或重新打开搜索也遵守服务器的等待时间。
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      const delay = (throttle.until || 0) - Date.now();
      if (delay > 0) {
        if (delay > 8000) throw new Error(`请求受限，请 ${Math.ceil(delay / 1000)} 秒后再搜索。`);
        onWait(`请求受限，${Math.ceil(delay / 1000)} 秒后重试`);
        signal.throwIfAborted();
        await crossDelay(delay, signal);
        signal.throwIfAborted();
      }
      let result;
      try { result = await fetchCrossRows(url, body, headers, signal); }
      catch {
        signal.throwIfAborted();
        result = { status: 0 };
      }
      signal.throwIfAborted();
      const { rows, status, retryAfter } = result;
      if (Array.isArray(rows)) { consecutive = 0; return rows; }
      if (status === 404 && url === '/api/chats/search') throw new Error('当前酒馆版本没有聊天搜索接口，请先更新酒馆。');
      if (status === 401 || status === 403) throw new Error('酒馆拒绝了搜索请求，请检查登录状态。');
      if (status === 429 || (status === 503 && retryAfter)) {
        const wait = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now();
        const ms = Math.max(attempt ? 4000 : 1000, Number.isFinite(wait) ? wait : 0);
        throttle.until = Date.now() + ms;
        if (attempt) throw new Error(`请求受限，请 ${Math.ceil(ms / 1000)} 秒后再搜索。`);
        continue;
      }
      const transient = status === 0 || status === 408 || status >= 500;
      if (transient && !attempt) {
        onWait('连接不稳定，正在重试');
        signal.throwIfAborted();
        await crossDelay(500, signal);
        continue;
      }
      failed++;
      consecutive = transient ? consecutive + 1 : 0;
      if (consecutive >= 2) throw new Error('连续读取失败，请检查网络后重试。');
      return null;
    }
  };
  for (let index = 0; index < targets.length; index++) {
    signal.throwIfAborted();
    onProgress(index, targets.length, failed);
    const target = targets[index], seen = new Set();
    const files = await request('/api/chats/search', target.groupId ? { query: query.server, group_id: target.groupId } : { query: query.server, avatar_url: target.avatar });
    if (!files) continue;
    const order = file => Number(file.last_mes) || Date.parse(file.last_mes) || 0;
    for (const file of files.sort((a, b) => order(b) - order(a))) {
      signal.throwIfAborted();
      const name = shelfFileId(file), cacheKey = [target.key, name, file.file_size, file.last_mes].join('\u0001');
      let messages = cache.get(cacheKey);
      if (!messages) {
        const rows = target.groupId ? await request('/api/chats/group/get', { id: name })
          : await request('/api/chats/get', { ch_name: target.name, file_name: name, avatar_url: target.avatar });
        signal.throwIfAborted();
        if (!rows) continue;
        messages = slimChatMessages(rows);
        cache.set(cacheKey, messages);
      }
      const { hits, total } = searchChatMessages(messages, query);
      // 分支和检查点会复制旧楼层，同一角色里相同的内容只列一次。
      const fresh = hits.filter(hit => { const id = `${hit.id}\u0001${hit.before}${hit.match}${hit.after}`; if (seen.has(id)) return false; seen.add(id); return true; });
      if (fresh.length) yield { book: { bookKey: `${target.key}:${name}`, avatar: target.avatar, groupId: target.groupId ?? null, characterName: target.name, chatFile: name, title: name }, hits: fresh, total: total - hits.length + fresh.length };
    }
  }
  signal.throwIfAborted();
  onProgress(targets.length, targets.length, failed);
}
// 按正文字数限量，先淘汰最久没用的聊天。
export function createCrossCache(limit = CROSS_CACHE_CHARS) {
  const map = new Map();
  let size = 0;
  const weigh = messages => messages.reduce((sum, item) => sum + item.mes.length, 0);
  return {
    get(key) { const entry = map.get(key); if (entry) { map.delete(key); map.set(key, entry); } return entry?.messages; },
    set(key, messages) {
      const weight = weigh(messages);
      if (weight > limit / 2) return;
      map.set(key, { messages, weight }); size += weight;
      for (const [old, entry] of map) { if (size <= limit) break; map.delete(old); size -= entry.weight; }
    },
    get size() { return size; },
  };
}

// saved 保留上次的词和结果，跳去看原文后回来不必重搜。
export function openCrossSearch({ context, headers, signal, saved, query = '', onOpen, onToast }) {
  const dialog = openEditorialDialog({ id: 'fq-cross-search', title: '跨书搜索', signal, onToast });
  dialog.card.classList.add('fq-cross-card');
  const input = element('input', { type: 'search', placeholder: '记得的一句话或几个词', 'aria-label': '搜索所有聊天的正文', enterkeyhint: 'search', autocomplete: 'off' });
  const go = element('button', { type: 'submit', class: 'fq-button fq-primary', text: '搜索' });
  const form = element('form', { class: 'fq-cross-form' }, [input, go]);
  const status = element('p', { class: 'fq-cross-status', role: 'status' });
  const list = element('div', { class: 'fq-cross-list' });
  const more = editorialButton('继续往下找', () => resume?.()); more.classList.add('fq-cross-more'); more.hidden = true;
  dialog.body.append(form, status, list, more);
  const cache = createCrossCache();
  const throttle = saved.throttle ??= {};
  let search = null, resume = null, shown = 0;
  const say = text => { status.textContent = text; };
  dialog.report = say;
  const open = (book, hit, row) => dialog.run(async () => {
    row.disabled = true; row.setAttribute('aria-busy', 'true');
    saved.scroll = dialog.body.scrollTop;
    try { await onOpen({ book, bookKey: book.bookKey, mesId: hit.id, text: hit.match }, dialog); }
    finally { row.disabled = false; row.removeAttribute('aria-busy'); }
  });
  const hitRow = (book, hit) => {
    const row = element('button', { type: 'button', class: 'fq-radar-result' }, [
      element('span', { class: 'fq-radar-heading', text: `第 ${hit.id} 章${hit.speaker ? ` · ${hit.speaker}` : ''}` }),
      element('span', { class: 'fq-radar-excerpt' }, [document.createTextNode(hit.before), element('mark', { text: hit.match }), document.createTextNode(hit.after)]),
    ]);
    row.addEventListener('click', () => open(book, hit, row));
    return row;
  };
  const append = ({ book, hits, total }) => {
    const { when } = chatLabel(book.chatFile), rows = hits.slice(0, 3).map(hit => hitRow(book, hit));
    const card = element('section', { class: 'fq-cross-book' }, [
      element('h4', {}, [element('strong', { text: book.characterName }), element('small', { text: `${when} · ${total} 章` })]), ...rows,
    ]);
    if (hits.length > 3) {
      const rest = editorialButton(`展开其余 ${hits.length - 3} 章`, () => {
        const nodes = hits.slice(3).map(hit => hitRow(book, hit));
        rest.replaceWith(...nodes, ...(total > hits.length ? [element('small', { class: 'fq-cross-note', text: `本聊天共 ${total} 章命中，这里列出前 ${hits.length} 章。` })] : []));
        nodes[0].focus({ preventScroll: true });
      });
      rest.classList.add('fq-cross-more'); card.append(rest);
    }
    list.append(card); shown += hits.length;
  };
  const run = async () => {
    search?.abort();
    search = resume = null; more.hidden = true; go.textContent = '搜索';
    const parsed = parseCrossQuery(input.value);
    if (parsed.length < 2) { say('至少输入两个字。'); return; }
    const mine = search = new AbortController();
    const stop = () => mine.abort(); dialog.signal.addEventListener('abort', stop, { once: true });
    Object.assign(saved, { query: input.value.trim(), results: [], status: '', scroll: 0, complete: false });
    list.replaceChildren(); shown = 0;
    go.textContent = '停止';
    let done = 0, count = 0, missed = 0, target = CROSS_PAGE;
    const summary = tail => `${shown ? `找到 ${shown} 章，来自 ${saved.results.length} 个聊天` : '还没找到'}${tail}`;
    const failed = () => missed ? `（${missed} 处读取失败）` : '';
    try {
      const results = crossSearchBooks({
        context, headers, query: parsed, signal: mine.signal, cache, throttle,
        onWait: text => say(summary(` · ${text}`)),
        onProgress: (at, total, lost) => {
          done = at; count = total; missed = lost;
          say(summary(` · 正在找第 ${Math.min(at + 1, total)} / ${total} 本`));
        },
      });
      for await (const result of results) {
        mine.signal.throwIfAborted();
        append(result); saved.results.push(result);
        if (shown < target) continue;
        // 结果够看了就停下，不替用户把剩下的聊天全部下载。
        target = shown + CROSS_PAGE;
        say(summary(` · 已找 ${done + 1} / ${count} 本${failed()}`)); go.textContent = '搜索'; more.hidden = false;
        await new Promise(resolve => {
          resume = () => { mine.signal.removeEventListener('abort', resume); resolve(); };
          mine.signal.addEventListener('abort', resume, { once: true });
        });
        mine.signal.throwIfAborted();
        resume = null; more.hidden = true; go.textContent = '停止';
      }
      mine.signal.throwIfAborted();
      saved.complete = !missed;
      if (missed) say(summary(`，部分聊天未能检索${failed()}`));
      else say(shown ? summary('，已全部找完') : '所有聊天里都没有找到。换个更短的词试试。');
    } catch (error) {
      if (search !== mine || dialog.signal.aborted) return;
      say(mine.signal.aborted ? summary('，已停止') : summary(`，搜索未完成。${error.message}`));
    } finally {
      dialog.signal.removeEventListener('abort', stop);
      if (search === mine && !dialog.signal.aborted) { search = null; resume = null; more.hidden = true; go.textContent = '搜索'; saved.status = status.textContent; }
    }
  };
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (search && !resume && input.value.trim() === saved.query) { search.abort(); return; }
    input.blur(); run();
  });
  if (query && query !== saved.query) { input.value = query; run(); }
  else if (saved.query) {
    input.value = saved.query; for (const result of saved.results) append(result);
    say(saved.results.length ? `上次的搜索结果${saved.complete ? '' : '（没有找完，点「搜索」重新找）'}` : saved.status || '');
    dialog.body.scrollTop = saved.scroll || 0;
  } else { say('会搜索所有角色和群聊的正文，标点和空格不影响结果。多个词用空格隔开。'); input.focus({ preventScroll: true }); }
  return dialog;
}
