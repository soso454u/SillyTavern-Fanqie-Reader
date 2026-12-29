/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';

const LISTEN_STORE = 'fq_listen_v1';
const LISTEN_RATES = [0.6, 0.8, 0.9, 0.95, 1, 1.05, 1.1, 1.2, 1.35, 1.5, 1.75, 2];
const LISTEN_ROLES = { voice: '旁白', dialogue: '角色台词', user: '我的消息' };
const LISTEN_LANGS = { zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', en: 'en-US' };
const LISTEN_TIMERS = [['0', '不定时'], ['15', '15 分钟'], ['30', '30 分钟'], ['60', '60 分钟'], ['chapter', '读完本章']];
const LISTEN_BLOCKS = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,td,th,dt,dd,figcaption,div,section,article';
const LISTEN_SKIP = 'script,style,pre,details,button,select,textarea,svg,math,rt,rp,[hidden],[aria-hidden="true"]';
const LISTEN_CHUNK = 100;

export const canListen = () => typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function';
function listenVoices(localOnly = false) {
  // 部分手机内置浏览器能播放默认语音，但不提供音色列表。
  try {
    const voices = window.speechSynthesis.getVoices?.() ?? [];
    return localOnly ? voices.filter(v => v.localService === true) : voices;
  } catch { return []; }
}

// 等长替换不念的符号，朗读进度才能对应回原文位置。
export function speakableText(text) {
  return String(text ?? '')
    .replace(/https?:\/\/[^\s，。！？；、”」』]+|[*_~`#|<>\\]+|\p{Extended_Pictographic}/gu, part => ' '.repeat(part.length))
    .replace(/…{2,}|\.{3,}|—{2,}/g, part => (part[0] === '—' ? '，' : '…').padEnd(part.length))
    .replace(/([\p{L}\p{N}])\n/gu, '$1。');
}
// 按句合并成不超过 max 的片段，返回 [起, 止] 位置；没有可念文字的片段不返回。
export function splitSpeech(text, max = LISTEN_CHUNK) {
  const parts = [];
  let start = 0, last = 0;
  const push = end => {
    if (/[\p{L}\p{N}]/u.test(speakableText(text.slice(start, end)))) parts.push([start, end]);
    start = end;
  };
  for (const cut of text.matchAll(/(?:[。！？!?…\n;；]+|\.(?!\d))[”’"'」』）)]*|$/g)) {
    const end = cut.index + cut[0].length;
    if (end - start > max && last > start) push(last);
    // 单句过长时在逗号或空格处断开，实在没有再按长度切。
    while (end - start > max) {
      const slice = text.slice(start, start + max);
      const at = slice.search(/[，、：, \t—][^，、：, \t—]*$/);
      let limit = start + (at > max / 3 ? at + 1 : max);
      if (limit > start + 1 && /[\uDC00-\uDFFF]/.test(text[limit])) limit--;
      push(limit);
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
// 只使用浏览器实际枚举的声音。相同语种优先本机，质量标签来自系统，不能据此假定所有手机都有某款声音。
function speechQuality(voice) {
  const name = `${voice.name ?? ''} ${voice.voiceURI ?? ''}`;
  if (/premium|臻选|臻選|优质|優質/i.test(name)) return 3;
  if (/natural|neural|enhanced|自然|增强|增強|神经|神經/i.test(name)) return 2;
  return /compact|简洁|精简|精簡/i.test(name) ? -1 : 0;
}
function speechScore(voice) {
  const mandarin = /^(zh[-_](cn|hans)|cmn)/i.test(voice.lang);
  return (voice.localService === true ? 32 : 0) + (mandarin ? 10 : 0) + speechQuality(voice) * 2 + (voice.default ? 1 : 0);
}
export function pickSpeechVoice(voices, language, preferred = '') {
  const chosen = preferred && voices.find(voice => voice.voiceURI === preferred);
  if (chosen) return chosen;
  return voices.filter(voice => voice.lang?.toLowerCase().startsWith(language) || (language === 'zh' && /^cmn/i.test(voice.lang)))
    .reduce((best, voice) => !best || speechScore(voice) > speechScore(best) ? voice : best, null);
}
function roleSpeechVoice(voices, language, prefs, role, value = prefs[role]) {
  if (role !== 'voice' && value) {
    const chosen = voices.find(v => v.voiceURI === value);
    if (chosen) return chosen;
  }
  return pickSpeechVoice(voices, language, role === 'voice' ? value : prefs.voice);
}
function normalizeListenPrefs(saved) {
  const prefs = { rate: LISTEN_RATES.includes(saved?.rate) ? saved.rate : 1, localOnly: saved?.localOnly === true };
  for (const key of Object.keys(LISTEN_ROLES)) prefs[key] = typeof saved?.[key] === 'string' ? saved[key].slice(0, 300) : '';
  return prefs;
}
function readListenPrefs() {
  return exportListenPrefs() ?? normalizeListenPrefs();
}
export function exportListenPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(LISTEN_STORE));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? normalizeListenPrefs(saved) : null;
  } catch { return null; }
}
export function importListenPrefs(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
  const current = readListenPrefs();
  const prefs = normalizeListenPrefs({ ...current, ...saved });
  // 备份不能替本机用户解除语音隐私限制。
  prefs.localOnly ||= current.localOnly;
  localStorage.setItem(LISTEN_STORE, JSON.stringify(prefs));
  return prefs;
}

// 未单独设台词音色时保留整句上下文，避免每遇引号就中断语调。
function speechParts(text, narrator, dialogue, rate) {
  const parts = [];
  let start = 0;
  const add = (end, voice) => {
    // 联网声音单次过长可能被浏览器截断。
    const max = voice && !voice.localService ? Math.round(50 * Math.min(1, rate)) : LISTEN_CHUNK;
    for (const [a, b] of splitSpeech(text.slice(start, end), max)) parts.push({ from: start + a, to: start + b, voice });
    start = end;
  };
  if (dialogue !== narrator) {
    for (const match of text.matchAll(/“[^”]+”|「[^」]+」|『[^』]+』|"[^"]+"/g)) {
      add(match.index, narrator);
      add(match.index + match[0].length, dialogue);
    }
  }
  add(text.length, narrator);
  return parts;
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

export function locateSpeechSelection(blocks, selected) {
  if (!Array.isArray(blocks) || !blocks.length) return { index: 0, offset: 0 };
  const startNode = selected?.range?.startContainer;
  if (startNode) {
    for (let index = 0; index < blocks.length; index++) {
      const hit = blocks[index].nodes?.find(([node]) => node === startNode);
      if (hit) {
        const offset = hit[1] + Math.max(0, Number(selected.range.startOffset) || 0);
        return { index, offset: Math.min(offset, blocks[index].text.length) };
      }
    }
  }
  const needle = String(selected?.quote ?? '').trim().slice(0, 32);
  if (needle) {
    for (let index = 0; index < blocks.length; index++) {
      const at = blocks[index].text.indexOf(needle);
      if (at >= 0) return { index, offset: at };
    }
  }
  return { index: 0, offset: 0 };
}

export class BookListener {
  constructor(reader, signal) {
    this.reader = reader; this.chat = reader.chat; this.signal = signal;
    this.status = 'off'; this.prefs = readListenPrefs();
    const localOnly = reader.panel.querySelector('#fq-listen-local-only');
    localOnly.checked = this.prefs.localOnly;
    localOnly.addEventListener('change', () => {
      if (this.previewing) this.cancelSpeech();
      this.prefs.localOnly = localOnly.checked; this.fallback = false;
      // 关闭限制时不自动把正在朗读的文字切到此前保存的联网声音。
      if (!localOnly.checked) this.pause();
      this.savePrefs();
      if (!this.options.hidden) this.fillVoices();
    }, { signal });
    this.token = 0; this.timer = '0'; this.deadline = 0; this.failures = 0; this.touched = this.detached = false;
    const button = (action, text, label) => element('button', { type: 'button', 'data-listen': action, text, 'aria-label': label, title: label });
    const select = (key, label, options) => element('label', {}, [element('span', { text: label }), element('select', { 'data-listen-setting': key }, options.map(([value, text]) => element('option', { value: String(value), text })))]);
    this.label = element('span', { class: 'fq-listen-label', role: 'status' });
    this.follow = button('follow', '回到朗读', '回到正在朗读的位置'); this.follow.hidden = true;
    this.toggle = button('toggle', '暂停', '暂停朗读');
    this.more = button('more', '音色 1×', '音色、语速和定时'); this.more.setAttribute('aria-expanded', 'false');
    this.role = 'voice';
    this.roles = element('div', { class: 'fq-listen-roles', role: 'group', 'aria-label': '选择配音对象' },
      Object.entries(LISTEN_ROLES).map(([key, label]) => button(key, label, label)));
    this.voiceSelect = element('select', { 'data-listen-setting': 'voice', 'aria-label': '朗读音色' });
    this.previewButton = button('preview', '试听', '试听固定短句');
    this.applyVoice = button('apply', '应用', '使用选中的音色');
    this.voiceHint = element('small', { class: 'fq-listen-hint', role: 'status' });
    this.options = element('div', { class: 'fq-listen-options', hidden: '' }, [
      this.roles, element('div', { class: 'fq-listen-voices' }, [this.voiceSelect, this.previewButton, this.applyVoice]),
      this.voiceHint, select('rate', '语速', LISTEN_RATES.map(rate => [rate, `${rate} 倍`])), select('timer', '定时', LISTEN_TIMERS),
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
      // 部分声音不发 boundary 事件，回到前台时不能据此判定卡死并重读。
      if (document.visibilityState !== 'visible' || this.status !== 'playing' || this.timeUp()) return;
      if (speechSynthesis.paused) { try { speechSynthesis.resume(); } catch {} }
      if (!speechSynthesis.speaking && !speechSynthesis.pending) { this.speak(); return; }
      this.lastProgressAt = performance.now();
      this.reveal();
    }, { signal });
    if (canListen()) {
      speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.parts = null;
        if (!this.options.hidden) this.fillVoices(true);
      }, { signal });
      listenVoices(); // 提前触发异步枚举，开始播放仍在点击事件内。
    }
    signal.addEventListener('abort', () => { this.stop(); this.bar.remove(); }, { once: true });
  }
  get active() { return this.status !== 'off'; }
  command(action) {
    if (action === 'toggle') { if (this.status === 'playing') this.pause(); else this.resume(); }
    else if (action === 'stop') this.stop();
    else if (action === 'next') this.skip(1);
    else if (action === 'prev') this.skip(-1);
    else if (Object.hasOwn(LISTEN_ROLES, action)) {
      if (this.previewing) this.cancelSpeech();
      this.role = action; this.fillVoices();
    }
    else if (action === 'preview') this.preview();
    else if (action === 'apply') {
      this.prefs[this.role] = this.voiceSelect.value;
      this.fallback = false;
      this.savePrefs(); this.fillVoices();
    }
    else if (action === 'follow') { this.touched = this.detached = false; this.reveal(true); this.sync(); }
    else if (action === 'more') {
      if (this.previewing) this.cancelSpeech();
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
    if (this.previewing) this.cancelSpeech();
    if (key === 'voice') this.updateVoiceHint();
    else if (key === 'rate') { this.prefs.rate = Number(value); this.savePrefs(); }
  }
  savePrefs() {
    try { localStorage.setItem(LISTEN_STORE, JSON.stringify(this.prefs)); } catch { /* 存不下时只在本次生效。 */ }
    this.parts = null; this.failures = 0;
    this.sync();
    if (this.status === 'playing') this.speak();
  }
  reloadPrefs(prefs) {
    if (this.previewing) this.cancelSpeech();
    this.pause();
    this.prefs = prefs;
    const localOnly = this.reader.panel?.querySelector?.('#fq-listen-local-only');
    if (localOnly) localOnly.checked = this.prefs.localOnly;
    this.parts = null; this.failures = 0; this.fallback = false;
    if (!this.options.hidden) this.fillVoices();
    this.sync();
  }
  fillVoices(keepDraft = false) {
    const select = this.voiceSelect, saved = this.prefs[this.role];
    const value = keepDraft && !this.applyVoice.disabled ? select.value : saved;
    const voices = listenVoices(this.prefs.localOnly).slice().sort((a, b) => speechScore(b) - speechScore(a));
    const chinese = voices.filter(v => /^(zh|cmn|yue)/i.test(v.lang));
    const group = (label, list) => list.length ? [element('optgroup', { label }, list.map(v => {
      const name = v.name.replace(/^Microsoft (.+?) Online \(Natural\) - Chinese .*/, '$1')
        .replace(/^Xiaoxiao$/, '晓晓').replace(/^Xiaoyi$/, '晓伊').replace(/^Yunxi$/, '云希').replace(/^Yunjian$/, '云健');
      return element('option', { value: v.voiceURI, text: v.localService ? name : `${name}（联网）` });
    }))] : [];
    for (const btn of this.roles.children) btn.setAttribute('aria-pressed', String(btn.dataset.listen === this.role));
    select.replaceChildren(element('option', { value: '', text: this.role === 'voice' ? '自动优选' : '跟随旁白' }),
      ...group('中文 · 自然与增强', chinese.filter(v => speechQuality(v) > 0)),
      ...group('中文', chinese.filter(v => speechQuality(v) <= 0)),
      ...group('其他语言', voices.filter(v => /^(en|ja|ko)/i.test(v.lang))));
    select.value = value;
    if (select.selectedIndex < 0) select.value = '';
    this.updateVoiceHint();
  }
  draftVoice() {
    const value = this.voiceSelect.value;
    const localOnly = this.prefs.localOnly || (this.fallback && value === this.prefs[this.role]);
    return roleSpeechVoice(listenVoices(localOnly), this.language, this.prefs, this.role, value);
  }
  updateVoiceHint() {
    const voice = this.draftVoice();
    this.previewButton.disabled = this.prefs.localOnly && voice?.localService !== true;
    this.applyVoice.disabled = this.prefs[this.role] === this.voiceSelect.value && !this.fallback;
    this.voiceHint.textContent = this.previewButton.disabled ? '仅本机已开启，未找到对应的本机声音。可手动选声或稍后重试。' :
      voice && !voice.localService ? '联网音色会将朗读文字交给语音服务商处理。' :
      voice ? `本机 · ${voice.name}` : '使用系统默认声音，音色取决于设备和浏览器。';
    if (!this.applyVoice.disabled) this.voiceHint.textContent += ' 点「应用」后生效。';
  }
  setPreviewing(active) {
    this.previewing = active;
    this.previewButton.textContent = active ? '停止' : '试听';
    this.previewButton.title = active ? '停止试听' : '试听固定短句';
    this.previewButton.setAttribute('aria-label', this.previewButton.title);
  }
  preview() {
    if (this.previewing) { this.cancelSpeech(); return; }
    if (this.status === 'playing') this.pause();
    const voice = this.draftVoice(), token = ++this.token;
    if (this.prefs.localOnly && voice?.localService !== true) { this.updateVoiceHint(); return; }
    const lang = voice?.lang ?? LISTEN_LANGS[this.language];
    const sample = /^en/i.test(lang) ? 'The rain stopped. Shall we walk home together?' :
      /^ja/i.test(lang) ? '雨がやんだね。一緒に帰ろうか。' : /^ko/i.test(lang) ? '비가 그쳤네요. 같이 돌아갈까요?' :
      this.role === 'voice' ? '雨停了，月光穿过树梢，轻轻落在她的肩上。' :
      this.role === 'dialogue' ? '等一下，你是不是……还有话想对我说？' : '嗯，我想和你一起，看明天的日出。';
    const speech = this.speech = new SpeechSynthesisUtterance(sample);
    speech.lang = lang; speech.rate = this.prefs.rate;
    if (voice) speech.voice = voice;
    const done = failed => {
      if (token !== this.token) return;
      this.cancelSpeech();
      if (failed) this.voiceHint.textContent += ' 试听失败，请换一个声音。';
      else if (this.applyVoice.disabled) this.voiceHint.textContent += ' 点「继续」接着听。';
    };
    this.setPreviewing(true);
    this.previewTimer = setTimeout(() => done(true), 15000);
    speech.onend = () => done(false);
    speech.onerror = () => done(true);
    try { speechSynthesis.speak(speech); } catch { done(true); }
  }
  // 必须在点击事件内同步调用，手机浏览器才允许发声。
  start() {
    if (!canListen()) { this.reader.notice('当前浏览器不支持语音朗读。'); return false; }
    const place = this.firstVisible();
    if (!place) { this.reader.notice('这里没有可以朗读的正文。'); return false; }
    return this.startAt(place);
  }
  startFromSelection(selected) {
    if (!canListen()) { this.reader.notice('当前浏览器不支持语音朗读。'); return false; }
    const message = this.messageNode(Number(selected?.id));
    const blocks = speechBlocks(message);
    if (!message || !blocks.length) { this.reader.notice('这里没有可以朗读的正文。'); return false; }
    const { index, offset } = locateSpeechSelection(blocks, selected);
    return this.startAt({ message, blocks, index, offset });
  }
  startAt(place) {
    this.timer = '0'; this.deadline = 0; this.failures = 0; this.touched = this.detached = false; this.warned = false;
    this.status = 'playing';
    this.fallback = false; this.role = 'voice';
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
      const part = splitSpeech(speakableText(block.text)).find(([start, end]) => speechRange(block, start, end).getBoundingClientRect().bottom > top + 12);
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
    this.isUser = message.getAttribute('is_user') === 'true';
    this.spoken = speakableText(blocks[index].text);
    const language = speechLanguage(this.spoken);
    const changed = this.language !== language;
    this.language = language;
    if (changed && !this.options.hidden) this.updateVoiceHint();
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
  cancelSpeech() {
    this.token++;
    if (this.previewing) {
      clearTimeout(this.previewTimer);
      this.setPreviewing(false);
      this.updateVoiceHint();
    }
    if (this.speech && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
    this.speech = null;
  }
  speak() {
    this.cancelSpeech();
    if (this.status !== 'playing') return;
    const block = this.currentBlock();
    if (!block) { this.advance(); return; }
    const token = this.token;
    if (!this.parts) {
      const voices = listenVoices(this.prefs.localOnly || this.fallback);
      const main = roleSpeechVoice(voices, this.language, this.prefs, this.isUser ? 'user' : 'voice');
      const other = this.isUser ? main : roleSpeechVoice(voices, this.language, this.prefs, 'dialogue');
      this.parts = speechParts(this.spoken, main, other, this.prefs.rate);
      if (voices.length && !main && !this.warned && !this.prefs.localOnly) {
        this.warned = true;
        this.reader.offerAction('这台设备没有对应语言的朗读声音，可在系统设置中下载');
      }
    }
    const part = this.parts.find(item => item.to > this.offset);
    if (!part) { this.advance(); return; }
    const { voice, to } = part, from = Math.max(part.from, this.offset);
    // 不指定 voice 会交给系统自行选择，无法保证在本机合成。
    if (this.prefs.localOnly && voice?.localService !== true) {
      this.parts = null;
      this.fail('仅本机模式下找不到可用声音，请选本机音色或等声音加载后点继续');
      return;
    }
    this.offset = from; this.range = [from, to];
    // 无句末标点的中文段落补一个收尾，长句中间的切片不补。原文和定位范围不变。
    let text = this.spoken.slice(from, to);
    if (to === this.spoken.length && /[\u3400-\u9fff]\s*$/.test(text)) text += '。';
    this.lastProgressAt = performance.now();
    this.expectedMaxMs = Math.max(18000, Math.ceil((text.length / Math.max(0.5, this.prefs.rate)) * 450) + 10000);
    const speech = this.speech = new SpeechSynthesisUtterance(text);
    speech.rate = this.prefs.rate; speech.lang = voice?.lang ?? LISTEN_LANGS[this.language];
    if (voice) speech.voice = voice;
    speech.onboundary = event => {
      if (token !== this.token) return;
      this.lastProgressAt = performance.now();
      if (event.charIndex > 0) this.offset = Math.min(to, from + event.charIndex);
    };
    speech.onend = () => {
      if (token !== this.token) return;
      this.failures = 0; this.offset = to;
      if (this.timeUp()) return;
      if (!this.parts || this.parts.at(-1).to > to) this.speak(); else this.advance();
    };
    speech.onerror = event => {
      if (token !== this.token) return;
      if (event.error === 'not-allowed') { this.fail('浏览器拦截了朗读，请再点一次继续'); return; }
      this.retry();
    };
    this.reveal();
    this.reader.readingTracker?.markActive();
    try { speechSynthesis.speak(speech); } catch { this.retry(); }
  }
  retry() {
    const voice = this.speech?.voice;
    if (voice && !voice.localService && !this.fallback) {
      if (pickSpeechVoice(listenVoices(true), this.language)) {
        this.fallback = true; this.parts = null;
        this.reader.offerAction('联网声音暂不可用，本次改用本机声音');
        if (!this.options.hidden) this.updateVoiceHint();
      }
    }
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
    if (this.previewing) this.cancelSpeech();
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
    this.status = 'off'; this.cancelSpeech();
    cancelAnimationFrame(this.frame); this.watch(); this.mark(null);
    this.blocks = this.parts = this.spoken = null; this.deadline = 0;
    this.sync();
  }
  // 有的系统会悄悄停掉或卡住语音而不触发任何事件，低频检查一次并续上。
  watch() {
    clearInterval(this.watchdog); this.watchdog = 0;
    if (this.status !== 'playing') return;
    let idle = 0, stuckPaused = 0;
    this.watchdog = setInterval(() => {
      if (document.visibilityState !== 'visible') { idle = stuckPaused = 0; return; }
      if (speechSynthesis.paused) {
        if (++stuckPaused === 1) { try { speechSynthesis.resume?.(); } catch {} return; }
        stuckPaused = 0; idle = 0; this.retry(); return;
      }
      stuckPaused = 0;
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        idle = 0;
        if (this.expectedMaxMs && this.lastProgressAt && performance.now() - this.lastProgressAt > this.expectedMaxMs) this.retry();
        return;
      }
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
    const customTitle = (this.reader.resolvedChapterTitle?.(this.mesId) || this.reader.record?.()?.titles?.[String(this.mesId)]?.title || '').trim();
    const baseChapter = `第 ${this.mesId} 章`;
    const chapter = customTitle && customTitle !== baseChapter ? `${baseChapter} · ${customTitle}` : baseChapter;
    const text = status === 'paused' ? `已暂停 · ${chapter}` : `${chapter}${timer}`;
    if (this.label.textContent !== text) { this.label.textContent = text; this.label.title = text; }
    this.toggle.textContent = status === 'playing' ? '暂停' : '继续';
    this.toggle.setAttribute('aria-label', status === 'playing' ? '暂停朗读' : '继续朗读');
    this.more.textContent = `音色 ${this.prefs.rate}×`;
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
