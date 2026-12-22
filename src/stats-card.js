/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { bindReaderModal, fitReaderOverlay, dismissOverlay } from './ui.js';

let closeReadingReport = null;
export class ReadingTimeTracker {
  constructor(onTick = () => {}) {
    this.onTick = onTick;
    this.timer = 0;
    this.lastTick = 0;
    this.lastActive = 0;
    this.pending = 0;
  }
  start() {
    if (this.timer) return;
    this.lastTick = this.lastActive = Date.now();
    this.timer = window.setInterval(() => {
      const now = Date.now(), elapsed = Math.max(0, Math.min(30000, now - this.lastTick));
      if (now - this.lastActive <= 90000) this.pending += elapsed / 1000;
      this.lastTick = now;
      if (this.pending >= 15) {
        const seconds = Math.floor(this.pending / 15) * 15;
        this.pending -= seconds;
        this.onTick(seconds);
      }
    }, 15000);
  }
  markActive() { this.lastActive = Date.now(); }
  stop() {
    if (!this.timer) return;
    const now = Date.now(), elapsed = Math.max(0, Math.min(30000, now - this.lastTick));
    if (now - this.lastActive <= 90000) this.pending += elapsed / 1000;
    clearInterval(this.timer);
    this.timer = 0;
    const seconds = Math.floor(this.pending);
    this.pending -= seconds;
    if (seconds > 0) this.onTick(seconds);
  }
  dispose() { this.stop(); }
}

function cleanText(raw = "") {
  let text = String(raw ?? "");
  for (const tag of ["think", "details", "style", "script"]) {
    const open = "<" + tag, close = "</" + tag + ">";
    let start = text.toLowerCase().indexOf(open);
    while (start >= 0) {
      const endOpen = text.indexOf(">", start);
      const end = text.toLowerCase().indexOf(close, endOpen + 1);
      if (endOpen < 0) break;
      text = text.slice(0, start) + " " + (end < 0 ? "" : text.slice(end + close.length));
      start = text.toLowerCase().indexOf(open, start);
    }
  }
  let plain = "", inside = false;
  for (const char of text) {
    if (char === "<") { inside = true; continue; }
    if (char === ">") { inside = false; plain += " "; continue; }
    if (!inside) plain += char;
  }
  return plain.replaceAll("\n", " ").replaceAll("\t", " ").replaceAll("  ", " ").trim();
}

export function computeBookStats(messages = [], record = {}, annotations = []) {
  const rows = Array.isArray(messages) ? messages : [];
  const texts = rows.map(item => item && !item.is_system ? cleanText(item.mes || "") : "");
  const totalChars = texts.reduce((sum, value) => sum + value.length, 0);
  const id = Math.max(0, Math.min(texts.length - 1, Number(record?.id) || 0));
  const before = texts.slice(0, id).reduce((sum, value) => sum + value.length, 0);
  const readChars = Math.min(totalChars, before + Math.round((texts[id]?.length || 0) * Math.max(0, Math.min(1, Number(record?.ratio) || 0))));
  return {
    totalChapters: rows.filter((item, index) => item && !item.is_system && texts[index]).length,
    totalChars, readChars, progress: totalChars ? Math.round(readChars / totalChars * 100) : 0,
    readingSeconds: Math.max(0, Number(record?.readingSeconds) || 0),
    annotationCount: Array.isArray(annotations) ? annotations.length : 0,
  };
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60);
  return hours ? hours + " 小时 " + minutes + " 分钟" : minutes + " 分钟";
}

export function openReadingReportDialog({ bookTitle, messages, record, annotations, colors = {}, onToast = () => {}, signal }) {
  closeReadingReport?.();
  document.getElementById("fq-report-dialog")?.remove();
  const stats = computeBookStats(messages, record, annotations);
  const canvas = document.createElement("canvas");
  canvas.width = 900; canvas.height = 1120;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法生成阅读纪念卡。");
  const paper = colors.paper || "#f6f0e3", ink = colors.ink || "#39372f";
  const muted = colors.muted || "#70695e", accent = colors.accent || "#af452f", line = colors.line || "#d8d0c0";
  ctx.fillStyle = paper; ctx.fillRect(0, 0, 900, 1120);
  ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.strokeRect(36, 36, 828, 1048);
  ctx.textAlign = "center"; ctx.fillStyle = muted; ctx.font = "500 22px sans-serif";
  ctx.fillText("SELENE · READING JOURNAL", 450, 110);
  ctx.fillStyle = accent; ctx.fillRect(390, 145, 120, 3);
  ctx.fillStyle = ink; ctx.font = "600 42px serif"; ctx.fillText(String(bookTitle || "未命名故事").slice(0, 24), 450, 250, 720);
  ctx.fillStyle = muted; ctx.font = "22px sans-serif"; ctx.fillText("本书阅读纪念卡", 450, 300);
  const rows = [
    ["阅读进度", stats.progress + "%"], ["累计阅读", formatDuration(stats.readingSeconds)],
    ["已读字数", stats.readChars.toLocaleString("zh-CN")], ["正文总字数", stats.totalChars.toLocaleString("zh-CN")],
    ["章节数量", stats.totalChapters + " 章"], ["划线与批注", stats.annotationCount + " 条"],
  ];
  rows.forEach((row, index) => {
    const y = 400 + index * 100;
    ctx.fillStyle = line; ctx.fillRect(120, y + 24, 660, 1);
    ctx.textAlign = "left"; ctx.fillStyle = muted; ctx.font = "22px sans-serif"; ctx.fillText(row[0], 140, y);
    ctx.textAlign = "right"; ctx.fillStyle = ink; ctx.font = "600 30px sans-serif"; ctx.fillText(row[1], 760, y);
  });
  ctx.textAlign = "center"; ctx.fillStyle = accent; ctx.font = "24px serif";
  ctx.fillText("每一次翻页，都是与故事相遇。", 450, 1030);
  const overlay = document.createElement("div"); overlay.id = "fq-report-dialog"; overlay.className = "fq-ebook-overlay";
  overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-label", "本书阅读纪念卡");
  const card = document.createElement("div"); card.className = "fq-ebook-card fq-report-card";
  const head = document.createElement("div"); head.className = "fq-ebook-head";
  const heading = document.createElement("strong"); heading.textContent = "本书阅读纪念卡"; head.append(heading);
  const preview = document.createElement("div"); preview.className = "fq-report-preview";
  canvas.style.width = "100%"; canvas.style.height = "auto"; preview.append(canvas);
  const foot = document.createElement("div"); foot.className = "fq-ebook-foot";
  const close = document.createElement("button"); close.type = "button"; close.className = "fq-button"; close.textContent = "关闭";
  const save = document.createElement("button"); save.type = "button"; save.className = "fq-button fq-primary"; save.textContent = "保存纪念卡 PNG";
  let restoreViewport = () => {}, releaseModal = () => {};
  const dismiss = () => { restoreViewport(); releaseModal(); signal?.removeEventListener('abort', dismiss); dismissOverlay(overlay, signal); if (closeReadingReport === dismiss) closeReadingReport = null; };
  closeReadingReport = dismiss;
  close.addEventListener("click", dismiss);
  overlay.addEventListener("click", event => { if (event.target === overlay) dismiss(); });
  save.addEventListener("click", () => canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = String(bookTitle || "阅读纪念卡").replaceAll("/", "_").replaceAll(":", "_") + "-阅读纪念卡.png";
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1500); onToast("已保存阅读纪念卡。");
  }, "image/png"));
  foot.append(close, save); card.append(head, preview, foot); overlay.append(card);
  releaseModal = bindReaderModal(overlay, dismiss, signal);
  document.body.append(overlay); restoreViewport = fitReaderOverlay(overlay, signal);
  signal?.addEventListener('abort', dismiss, { once: true });
  close.focus({ preventScroll: true });
  return stats;
}
