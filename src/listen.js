/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';

const LISTEN_STORE = 'fq_listen_v1';
const LISTEN_RATES = [0.6, 0.8, 0.9, 1, 1.1, 1.2, 1.35, 1.5, 1.75, 2];
const LISTEN_TIMERS = [['0', '不定时'], ['15', '15 分钟'], ['30', '30 分钟'], ['60', '60 分钟'], ['chapter', '读完本章']];
const LISTEN_BLOCKS = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,td,th,dt,dd,figcaption,div,section,article';
const LISTEN_SKIP = 'script,style,pre,details,button,select,textarea,svg,math,rt,rp,[hidden],[aria-hidden="true"]';
const LISTEN_CHUNK = 100;

export const canListen = () => typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function';

// 等长替换不念的符号，朗读进度才能对应回原文位置。
export function speakableText(text) {
  return String(text ?? '').replace(/https?:\/\/\S+|[*_~`#|<>\\]+|\p{Extended_Pictographic}/gu, part => ' '.repeat(part.length));
}
// 按句合并成不超过 max 的片段，返回 [起, 止] 位置；没有可念文字的片段不返回。
export function splitSpeech(text, max = LISTEN_CHUNK) {
  const cuts = [];
  for (const [, , end] of [...text.matchAll(/[^。！？!?…\n;；]*(?:[。！？!?…\n;；]+[”’"'」』）)]*|$)/g)].map(m => [m, m.index, m.index + m[0].length])) {
    if (end > (cuts.at(-1) ?? 0)) cuts.push(end);
  }
  const parts = [];
  let start = 0, last = 0;
  const push = end => {
    if (/[\p{L}\p{N}]/u.test(speakableText(text.slice(start, end)))) parts.push([start, end]);
    start = end;
  };
  for (const end of cuts) {
    if (end - start > max && last > start) push(last);
    // 单句过长时在逗号或空格处断开，实在没有再按长度切。
    while (end - start > max) {
      const slice = text.slice(start, start + max), at = Math.max(slice.lastIndexOf('，'), slice.lastIndexOf('、'), slice.lastIndexOf(','), slice.lastIndexOf('：'), slice.lastIndexOf(' '));
      push(start + (at > max / 3 ? at + 1 : max));
    }
    last = end;
  }
  if (last > start) push(last);
  return parts;
}
export function speechLanguage(text) {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  if (/[\uac00-\ud7af]/.test(text)) return 'ko';
  if (/[\u3400-\u9fff]/.test(text)) return 'zh';
  return /[a-z]/i.test(text) ? 'en' : 'zh';
}
// 用户选过的声音优先；否则按文字语种挑，本机声音优先于联网声音，普通话优先于方言。
export function pickSpeechVoice(voices, language, preferred = '') {
  const chosen = preferred && voices.find(voice => voice.voiceURI === preferred);
  if (chosen) return chosen;
  const tag = voice => String(voice.lang ?? '').toLowerCase().replaceAll('_', '-');
  const score = voice => (language === 'zh' && /^(zh-cn|cmn|zh-hans)/.test(tag(voice)) ? 4 : 0) + (voice.localService ? 2 : 0) + (voice.default ? 1 : 0);
  return voices.filter(voice => tag(voice).startsWith(language) || (language === 'zh' && tag(voice).startsWith('cmn')))
    .reduce((best, voice) => !best || score(voice) > score(best) ? voice : best, null);
}
function readListenPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(LISTEN_STORE)) ?? {};
    return { rate: LISTEN_RATES.includes(saved.rate) ? saved.rate : 1, voice: typeof saved.voice === 'string' ? saved.voice : '' };
  } catch { return { rate: 1, voice: '' }; }
}

// 把楼层正文按最近的块级元素分段，代码、折叠面板、按钮不念。
export function speechBlocks(message) {
  const root = message?.querySelector(':scope .mes_text');
  if (!root) return [];
  const blocks = new Map(), walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    const parent = node.parentElement;
    if (!node.nodeValue || parent.closest(LISTEN_SKIP)) continue;
    const owner = parent.closest(LISTEN_BLOCKS), host = owner && root.contains(owner) ? owner : root;
    let block = blocks.get(host);
    if (!block) blocks.set(host, block = { host, nodes: [], text: '' });
    block.nodes.push([node, block.text.length]);
    block.text += node.nodeValue;
  }
  return [...blocks.values()].filter(block => /[\p{L}\p{N}]/u.test(speakableText(block.text)) && block.host.getClientRects().length);
}
function speechRange(block, start, end) {
  const locate = at => {
    let found = block.nodes[0];
    for (const entry of block.nodes) { if (entry[1] > at) break; found = entry; }
    return [found[0], Math.min(at - found[1], found[0].nodeValue.length)];
  };
  const range = document.createRange();
  range.setStart(...locate(start)); range.setEnd(...locate(Math.max(start, end - 1)));
  return range;
}

export class BookListener {
  constructor(reader, signal) {
    this.reader = reader; this.chat = reader.chat; this.signal = signal;
    this.status = 'off'; this.prefs = readListenPrefs();
    this.token = 0; this.timer = '0'; this.deadline = 0; this.failures = 0; this.touched = this.detached = false;
    const button = (action, text, label) => element('button', { type: 'button', 'data-listen': action, text, 'aria-label': label, title: label });
    const select = (key, label, options) => element('label', {}, [element('span', { text: label }), element('select', { 'data-listen-setting': key }, options.map(([value, text]) => element('option', { value: String(value), text })))]);
    this.label = element('span', { class: 'fq-listen-label', role: 'status' });
    this.follow = button('follow', '回到朗读', '回到正在朗读的位置'); this.follow.hidden = true;
    this.toggle = button('toggle', '暂停', '暂停朗读');
    this.more = button('more', '1×', '语速、定时和声音'); this.more.setAttribute('aria-expanded', 'false');
    this.options = element('div', { class: 'fq-listen-options', hidden: '' }, [
      select('rate', '语速', LISTEN_RATES.map(rate => [rate, `${rate} 倍`])), select('timer', '定时', LISTEN_TIMERS), select('voice', '声音', [['', '自动选择']]),
    ]);
    this.bar = element('section', { id: 'fq-listen-bar', hidden: '', 'aria-label': '听书' }, [
      this.options,
      element('div', { class: 'fq-listen-row' }, [this.label, this.follow, button('prev', '上段', '上一段'), this.toggle, button('next', '下段', '下一段'), this.more, button('stop', '×', '结束听书')]),
    ]);
    this.chat.after(this.bar);
    this.bar.addEventListener('click', event => this.command(event.target.closest('[data-listen]')?.dataset.listen), { signal });
    this.bar.addEventListener('change', event => this.configure(event.target.dataset.listenSetting, event.target.value), { signal });
    const touched = () => { if (this.status === 'playing') this.touched = true; };
    this.chat.addEventListener('wheel', touched, { signal, passive: true });
    this.chat.addEventListener('touchmove', touched, { signal, passive: true });
    this.chat.addEventListener('fq-page-turn', () => { if (!this.turning) touched(); }, { signal });
    document.addEventListener('visibilitychange', () => {
      // iOS 切到后台或锁屏会掐断语音且不通知，回来后从断开处继续。
      if (document.visibilityState !== 'visible' || this.status !== 'playing') return;
      if (!speechSynthesis.speaking) this.speak(); else this.reveal();
    }, { signal });
    if (canListen()) speechSynthesis.addEventListener?.('voiceschanged', () => { if (!this.options.hidden) this.fillVoices(); }, { signal });
    signal.addEventListener('abort', () => { this.stop(); this.bar.remove(); }, { once: true });
  }
  get active() { return this.status !== 'off'; }
  command(action) {
    if (action === 'toggle') { if (this.status === 'playing') this.pause(); else this.resume(); }
    else if (action === 'stop') this.stop();
    else if (action === 'next') this.skip(1);
    else if (action === 'prev') this.skip(-1);
    else if (action === 'follow') { this.touched = this.detached = false; this.reveal(true); this.sync(); }
    else if (action === 'more') {
      this.options.hidden = !this.options.hidden;
      this.more.setAttribute('aria-expanded', String(!this.options.hidden));
      if (!this.options.hidden) this.fillVoices();
    }
  }
  configure(key, value) {
    if (key === 'timer') {
      this.timer = value; this.deadline = Number(value) > 0 ? Date.now() + Number(value) * 60000 : 0;
      this.sync(); return;
    }
    if (key === 'rate') this.prefs.rate = Number(value); else if (key === 'voice') this.prefs.voice = value; else return;
    try { localStorage.setItem(LISTEN_STORE, JSON.stringify(this.prefs)); } catch { /* 存不下时只在本次生效。 */ }
    this.sync();
    if (this.status === 'playing') this.speak();
  }
  fillVoices() {
    const select = this.options.querySelector('[data-listen-setting="voice"]'), voices = speechSynthesis.getVoices();
    const options = list => list.map(voice => element('option', { value: voice.voiceURI, text: voice.localService ? voice.name : `${voice.name}（联网）` }));
    const match = pattern => voices.filter(voice => pattern.test(voice.lang));
    const group = (label, list) => list.length ? [element('optgroup', { label }, options(list))] : [];
    select.replaceChildren(element('option', { value: '', text: '自动选择' }), ...group('中文', match(/^(zh|cmn|yue)/i)), ...group('其他语言', match(/^(en|ja|ko)/i)));
    select.value = voices.some(voice => voice.voiceURI === this.prefs.voice) ? this.prefs.voice : '';
  }
  // 必须在点击事件内同步调用，手机浏览器才允许发声。
  start() {
    if (!canListen()) { this.reader.notice('当前浏览器不支持语音朗读。'); return false; }
    const place = this.firstVisible();
    if (!place) { this.reader.notice('这里没有可以朗读的正文。'); return false; }
    this.timer = '0'; this.deadline = 0; this.failures = 0; this.touched = this.detached = false; this.warned = false;
    this.status = 'playing';
    this.options.hidden = true; this.more.setAttribute('aria-expanded', 'false');
    this.enter(place.message, place.blocks, place.index, place.offset);
    this.sync(); this.speak(); this.watch();
    return true;
  }
  firstVisible() {
    const view = this.chat.getBoundingClientRect(), top = view.top + this.chat.clientTop;
    const id = this.reader.anchor()?.id;
    for (let message = this.messageNode(id); message; message = this.siblingMessage(message, 1)) {
      const blocks = speechBlocks(message);
      const index = blocks.findIndex(block => block.host.getBoundingClientRect().bottom > top + 12);
      if (index < 0) continue;
      const block = blocks[index];
      const part = splitSpeech(block.text).find(([start, end]) => speechRange(block, start, end).getBoundingClientRect().bottom > top + 12);
      return { message, blocks, index, offset: part?.[0] ?? 0 };
    }
    return null;
  }
  messageNode(id) { return Number.isSafeInteger(id) ? this.chat.querySelector(`:scope > .mes[mesid="${id}"]`) : null; }
  siblingMessage(message, direction) {
    const key = direction > 0 ? 'nextElementSibling' : 'previousElementSibling';
    let node = message[key];
    while (node && !node.matches('.mes[mesid]:not([mesid=""])')) node = node[key];
    return node;
  }
  enter(message, blocks, index, offset = 0) {
    this.mesId = Number(message.getAttribute('mesid')); this.blocks = blocks; this.index = index; this.offset = offset; this.parts = null;
    this.mark(blocks[index].host);
  }
  mark(host) {
    if (this.marked === host) return;
    this.marked?.removeAttribute('data-fq-listening');
    this.marked = host;
    host?.setAttribute('data-fq-listening', '');
  }
  // 替换词典、编辑或换一条回复会重建正文节点，按楼层和段落序号重新找回。
  currentBlock() {
    const block = this.blocks?.[this.index];
    if (block?.nodes.every(([node]) => node.isConnected)) return block;
    const message = this.messageNode(this.mesId), blocks = speechBlocks(message);
    if (!blocks.length) return null;
    const index = Math.min(this.index, blocks.length - 1);
    const same = index === this.index && blocks[index].text === block?.text;
    this.enter(message, blocks, index, same ? this.offset : 0);
    return blocks[index];
  }
  speak() {
    const synth = speechSynthesis, token = ++this.token;
    if (synth.speaking || synth.pending) synth.cancel();
    if (this.status !== 'playing') return;
    const block = this.currentBlock();
    if (!block) { this.advance(); return; }
    const language = speechLanguage(block.text), voices = synth.getVoices(), voice = pickSpeechVoice(voices, language, this.prefs.voice);
    if (!this.parts) {
      // 桌面 Chrome 的联网声音单次超过约 15 秒会无声中断，切短一些避开。
      this.parts = splitSpeech(block.text, voice && !voice.localService ? Math.round(50 * Math.min(1, this.prefs.rate)) : LISTEN_CHUNK);
    }
    const part = this.parts.find(([, end]) => end > this.offset);
    if (!part) { this.advance(); return; }
    const from = Math.max(part[0], this.offset);
    this.offset = from; this.range = [from, part[1]];
    if (voices.length && !voice && !this.warned) {
      this.warned = true;
      this.reader.offerAction('这台设备没有对应语言的朗读声音，可在系统设置中下载');
    }
    const speech = this.speech = new SpeechSynthesisUtterance(speakableText(block.text.slice(from, part[1])));
    speech.rate = this.prefs.rate; speech.lang = voice?.lang ?? ({ zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', en: 'en-US' })[language];
    if (voice) speech.voice = voice;
    speech.onboundary = event => { if (token === this.token && event.charIndex > 0) this.offset = from + event.charIndex; };
    speech.onstart = () => { if (token === this.token) this.failures = 0; };
    speech.onend = () => {
      if (token !== this.token) return;
      this.offset = part[1];
      if (this.timeUp()) return;
      if (this.parts.at(-1)[1] > part[1]) this.speak(); else this.advance();
    };
    speech.onerror = event => {
      if (token !== this.token) return;
      if (event.error === 'not-allowed') { this.fail('浏览器拦截了朗读，请再点一次继续'); return; }
      this.retry();
    };
    this.reveal();
    this.reader.readingTracker?.markActive();
    synth.speak(speech);
  }
  retry() {
    if (++this.failures >= 3) this.fail('朗读没有响应，请检查系统语音设置后点继续');
    else this.speak();
  }
  fail(text) { this.failures = 0; this.pause(); this.reader.offerAction(text); }
  timeUp() {
    if (!this.deadline || Date.now() < this.deadline) return false;
    this.finishTimer('定时已到，已暂停朗读'); return true;
  }
  finishTimer(text) {
    this.timer = '0'; this.deadline = 0;
    this.pause(); this.reader.offerAction(text);
  }
  advance() {
    const moved = this.step(1);
    if (moved === 'chapter' && this.timer === 'chapter') { this.finishTimer('本章已读完，已暂停朗读'); return; }
    if (moved) { this.sync(); this.speak(); return; }
    this.stop(); this.reader.offerAction('已经读到最新内容');
  }
  step(direction) {
    if (!this.blocks) return '';
    const block = this.currentBlock(), index = this.index + direction;
    if (block && this.blocks[index]) { this.enter(this.messageNode(this.mesId), this.blocks, index); return 'block'; }
    let message = this.messageNode(this.mesId);
    while (message && (message = this.siblingMessage(message, direction))) {
      // 正在生成的楼层文字还在变，读到这里为止。
      if (direction > 0 && this.reader.isGenerating && !this.siblingMessage(message, 1)) return '';
      const blocks = speechBlocks(message);
      if (blocks.length) { this.enter(message, blocks, direction > 0 ? 0 : blocks.length - 1); return 'chapter'; }
    }
    return '';
  }
  skip(direction) {
    if (!this.active) return;
    const moved = this.step(direction);
    if (!moved && direction < 0) { this.offset = 0; } else if (!moved) return;
    this.touched = this.detached = false; this.sync();
    if (this.status === 'playing') this.speak();
    else { this.range = [0, 1]; this.reveal(true); }
  }
  pause() {
    if (this.status !== 'playing') return;
    // 安卓的原生暂停不可靠，统一停掉并记住读到的字，继续时从那里接着念。
    this.status = 'paused'; this.speak(); this.watch(); this.sync();
  }
  resume() {
    if (this.status !== 'paused') return;
    this.status = 'playing'; this.failures = 0; this.reader.stopAutoScroll();
    this.touched = this.detached = false; this.sync(); this.speak(); this.watch();
  }
  stop() {
    if (!this.active) return;
    this.status = 'off'; this.token++;
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    cancelAnimationFrame(this.frame); this.watch(); this.mark(null);
    this.blocks = this.parts = this.speech = null; this.deadline = 0;
    this.sync();
  }
  // 有的系统会悄悄停掉语音而不触发任何事件，低频检查一次并续上。
  watch() {
    clearInterval(this.watchdog); this.watchdog = 0;
    if (this.status !== 'playing') return;
    let idle = 0;
    this.watchdog = setInterval(() => {
      if (document.visibilityState !== 'visible' || speechSynthesis.speaking || speechSynthesis.pending) { idle = 0; return; }
      if (++idle >= 2) { idle = 0; this.retry(); }
    }, 1500);
  }
  sync() {
    const { status } = this;
    this.bar.hidden = status === 'off';
    this.reader.syncListening?.();
    if (status === 'off') return;
    const minutes = this.deadline ? Math.max(1, Math.ceil((this.deadline - Date.now()) / 60000)) : 0;
    const timer = minutes ? ` · 剩 ${minutes} 分钟` : this.timer === 'chapter' ? ' · 读完本章停' : '';
    const text = status === 'paused' ? `已暂停 · 第 ${this.mesId} 章` : `第 ${this.mesId} 章${timer}`;
    if (this.label.textContent !== text) this.label.textContent = text;
    this.toggle.textContent = status === 'playing' ? '暂停' : '继续';
    this.toggle.setAttribute('aria-label', status === 'playing' ? '暂停朗读' : '继续朗读');
    this.more.textContent = `${this.prefs.rate}×`;
    this.follow.hidden = !this.detached;
    for (const [key, value] of [['rate', this.prefs.rate], ['timer', this.timer]]) this.options.querySelector(`[data-listen-setting="${key}"]`).value = String(value);
  }
  // 每念一句只读一次位置；用户自己翻走后不再拉回，直到朗读处重新可见或点「回到朗读」。
  reveal(force = false) {
    const block = this.blocks?.[this.index];
    if (!block || !this.range || document.visibilityState !== 'visible') return;
    const { chat, reader } = this, pager = reader.pager, paged = pager.active();
    const view = chat.getBoundingClientRect(), top = view.top + chat.clientTop, height = chat.clientHeight;
    const place = () => speechRange(block, ...this.range).getBoundingClientRect();
    const limit = () => paged && pager.end > chat.scrollTop ? top + Math.min(height, pager.end - chat.scrollTop) : top + height;
    let rect = place();
    const visible = () => rect.bottom > top + 4 && rect.top < limit() - 4;
    if (!force && (this.touched || this.detached)) {
      const away = !visible();
      this.touched = false;
      if (away !== this.detached) { this.detached = away; this.sync(); }
      if (away) return;
    }
    if (paged) {
      if (rect.top >= top - 4 && rect.top < limit() - 4) return;
      this.turning = true;
      try {
        for (let turns = 0; turns < 2 && rect.top >= limit() - 4 && rect.top < limit() + height; turns++) { pager.turn(1); rect = place(); }
      } finally { this.turning = false; }
      if (rect.top >= top - 4 && rect.top < limit() - 4) return;
      reader.beginScrollNavigation();
      reader.setChatScrollTop(chat.scrollTop + rect.top - top - 8);
      pager.reset(); reader.queueLayout(true);
      return;
    }
    if (!force && rect.top >= top + 16 && rect.bottom <= top + height - 16) return;
    this.glide(chat.scrollTop + rect.top - top - height * .2);
  }
  glide(target) {
    const { chat, reader } = this, from = chat.scrollTop, to = Math.max(0, Math.min(target, chat.scrollHeight - chat.clientHeight));
    cancelAnimationFrame(this.frame);
    if (Math.abs(to - from) < 2) return;
    reader.beginScrollNavigation();
    if (Math.abs(to - from) > chat.clientHeight * 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) { reader.setChatScrollTop(to); return; }
    const token = reader.scrollGeneration, began = performance.now();
    const move = now => {
      // 动画途中用户开始滑动，立即让出。
      if (!this.active || !reader.canRestoreScroll(token)) return;
      const t = Math.min(1, Math.max(0, now - began) / 260);
      reader.setChatScrollTop(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) this.frame = requestAnimationFrame(move);
    };
    this.frame = requestAnimationFrame(move);
  }
}
