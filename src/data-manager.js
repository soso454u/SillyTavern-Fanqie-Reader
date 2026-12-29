/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';
import { openEditorialDialog, editorialButton } from './editorial-common.js';
import { readBackupState, backupAgeText, storagePersistence, requestStoragePersistence } from './backup-reminder.js';

// 备份分三类；完整备份仍是同一 fanqie-reader-backup v2 格式，缺少的分类在恢复时跳过。
export const BACKUP_PARTS = Object.freeze([
  ['settings', '外观设置、主题库、阅读方案、分享模板与听书偏好'],
  ['chats', '阅读进度、收藏、章节名与摘录批注'],
  ['extras', '段评、手账本、书架、词条与替换词典'],
]);
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
export async function readBackupFile(file) {
  if (!file) throw new Error('没有选择文件。');
  if (file.size > 10 * 1024 * 1024) throw new Error('备份文件不能超过 10 MB。');
  let data;
  try { data = JSON.parse(await file.text()); } catch { throw new Error('备份文件不是有效的 JSON。'); }
  if (!isObject(data) || data.format !== 'fanqie-reader-backup' || !(isObject(data.settings) || isObject(data.chats) || isObject(data.readerExtras))) throw new Error('不是支持的书籍模式完整备份文件。');
  return data;
}
export function summarizeBackup(data) {
  const parts = {};
  if (isObject(data.settings)) {
    const shareCount = Array.isArray(data.shareLibrary?.templates) ? data.shareLibrary.templates.length : 0;
    parts.settings = `主题 ${Array.isArray(data.themes) ? data.themes.length : 0} 个 · 阅读方案 ${Array.isArray(data.presets) ? data.presets.length : 0} 个${shareCount ? ` · 分享模板 ${shareCount} 个` : ''}${isObject(data.listenPrefs) ? ' · 听书偏好' : ''}`;
  }
  if (isObject(data.chats)) {
    const rows = Object.values(data.chats).filter(isObject);
    const bookmarks = rows.reduce((sum, row) => sum + (Array.isArray(row.record?.bookmarks) ? row.record.bookmarks.length : 0), 0);
    const marks = rows.reduce((sum, row) => sum + (Array.isArray(row.annotations) ? row.annotations.length : 0), 0);
    parts.chats = `${rows.length} 个聊天 · 收藏 ${bookmarks} 处 · 摘录 ${marks} 条`;
  }
  if (isObject(data.readerExtras)) {
    const extras = data.readerExtras;
    const shelf = Array.isArray(extras.editorial?.shelf) ? extras.editorial.shelf.length : 0;
    parts.extras = `段评 ${isObject(extras.comments) ? Object.keys(extras.comments).length : 0} 章 · 手账 ${Array.isArray(extras.notebook) ? extras.notebook.length : 0} 条 · 书架 ${shelf} 本`;
  }
  const time = Date.parse(data.exportedAt);
  return { parts, exportedAt: Number.isFinite(time) ? new Date(time).toLocaleString() : '未知时间' };
}
export function openDataManager({ signal, loadUsage, onExport, onImport, onGotoImages, onToast, pending }) {
  const dialog = openEditorialDialog({ id: 'fq-data-manager', title: '数据管理', signal, onToast });
  const status = element('p', { class: 'fq-note fq-data-status', role: 'status', 'aria-live': 'polite' });
  const toast = text => { status.textContent = text; };
  const section = (title, children) => element('section', { class: 'fq-data-section' }, [element('h4', { text: title }), ...children]);
  const usage = element('div', { class: 'fq-data-usage' }, [element('p', { class: 'fq-note', text: '正在统计本机占用…' })]);
  const check = (name, label, checked = true) => element('label', { class: 'fq-ebook-check fq-data-check' }, [element('input', { type: 'checkbox', name, ...(checked ? { checked: '' } : {}) }), element('span', { text: label })]);
  const exportChecks = element('div', { class: 'fq-data-checks' }, BACKUP_PARTS.map(([id, label]) => check(id, label)));
  const busy = async (button, task) => {
    if (button.disabled) return;
    button.disabled = true; button.setAttribute('aria-busy', 'true');
    try { await task(); } catch (error) { if (!dialog.signal.aborted) toast(error.message || '操作失败'); }
    finally { button.disabled = false; button.removeAttribute('aria-busy'); }
  };
  const exportButton = editorialButton('下载所选备份', () => busy(exportButton, async () => {
    const parts = BACKUP_PARTS.map(([id]) => id).filter(id => exportChecks.querySelector(`[name="${id}"]`).checked);
    if (!parts.length) { toast('至少选择一类数据。'); return; }
    toast(await onExport(parts));
    renderSafety();
  }));
  exportButton.classList.add('fq-primary');
  const file = element('input', { type: 'file', accept: '.json,application/json', hidden: '' });
  const restore = element('div', { class: 'fq-data-restore' });
  const chooseButton = editorialButton('选择备份文件…', () => file.click());
  const showPreview = (data, name) => {
    const summary = summarizeBackup(data);
    const available = BACKUP_PARTS.filter(([id]) => summary.parts[id]);
    const checks = element('div', { class: 'fq-data-checks' }, available.map(([id, label]) => {
      const row = check(id, label); row.append(element('small', { text: summary.parts[id] })); return row;
    }));
    const backupFirst = check('backup-first', '恢复前先下载一份当前完整备份');
    const confirm = editorialButton('确认恢复', () => busy(confirm, async () => {
      const parts = available.map(([id]) => id).filter(id => checks.querySelector(`[name="${id}"]`).checked);
      if (!parts.length) { toast('至少选择一类要恢复的数据。'); return; }
      const message = await onImport(data, parts, backupFirst.querySelector('input').checked);
      restore.replaceChildren(chooseButton); toast(message); onToast(message);
      renderUsage(); renderSafety();
    }));
    confirm.classList.add('fq-primary');
    restore.replaceChildren(
      element('p', { class: 'fq-data-file', text: `${name || '备份文件'} · 导出于 ${summary.exportedAt}` }),
      checks, backupFirst,
      element('p', { class: 'fq-note', text: '外观和所选聊天的进度、摘录以备份为准。分享模板保留本机同名项，最多 50 个。段评、手账与书架合并，段评超过 120 章时优先清理未点赞的纯 AI 章节。' }),
      element('div', { class: 'fq-data-actions' }, [editorialButton('取消', () => { restore.replaceChildren(chooseButton); toast('已取消恢复。'); }), confirm]),
    );
  };
  file.addEventListener('change', () => {
    const picked = file.files?.[0]; file.value = '';
    if (!picked) return;
    readBackupFile(picked).then(data => { if (!dialog.signal.aborted) { showPreview(data, picked.name); toast('请确认要恢复的内容。'); } }, error => toast(error.message));
  }, { signal: dialog.signal });
  restore.append(chooseButton);
  const renderUsage = () => loadUsage().then(rows => {
    if (dialog.signal.aborted) return;
    usage.replaceChildren(...rows.map(row => element('div', { class: 'fq-data-row' }, [
      element('span', { class: 'fq-data-label', text: row.label }),
      element('span', { class: 'fq-data-value', text: row.value }),
      ...(Number.isFinite(row.ratio) ? [element('progress', { max: '100', value: String(Math.round(Math.min(1, row.ratio) * 100)), 'aria-label': `${row.label}占用 ${Math.round(Math.min(1, row.ratio) * 100)}%` })] : []),
    ])));
  }, error => { if (!dialog.signal.aborted) usage.replaceChildren(element('p', { class: 'fq-note', text: `统计失败：${error.message}` })); });
  const persistText = { granted: '已开启', prompt: '未开启', unsupported: '当前浏览器或访问地址不支持' };
  const safety = element('div', { class: 'fq-data-usage' });
  const persistButton = editorialButton('申请长期保存', () => busy(persistButton, async () => {
    const state = await requestStoragePersistence(true);
    toast(state === 'granted' ? '已开启长期保存，空间不足时浏览器不会自动清理。' : '浏览器没有批准。把酒馆添加到主屏幕或收藏后可再试，平时请定期备份。');
    renderSafety();
  }));
  const safetyRow = (label, value) => element('div', { class: 'fq-data-row' }, [element('span', { class: 'fq-data-label', text: label }), element('span', { class: 'fq-data-value', text: value })]);
  const renderSafety = () => storagePersistence().then(state => {
    if (dialog.signal.aborted) return;
    safety.replaceChildren(safetyRow('上次备份摘录与手账', backupAgeText(readBackupState())), safetyRow('浏览器长期保存', persistText[state]));
    persistButton.parentElement.hidden = state !== 'prompt';
  });
  dialog.card.classList.add('fq-data-card');
  dialog.body.append(
    section('数据安全', [safety, element('div', { class: 'fq-data-actions', hidden: '' }, [persistButton]), element('p', { class: 'fq-note', text: '摘录、手账、段评和图库只存在这个浏览器里，清理网站数据会一并删除。备份不含背景图库和字体文件。' })]),
    section('本机占用', [usage, element('div', { class: 'fq-data-actions' }, [editorialButton('管理背景图库', () => { dialog.close(); onGotoImages(); })])]),
    section('分类备份', [exportChecks, element('div', { class: 'fq-data-actions' }, [exportButton])]),
    section('恢复备份', [restore, file]),
    status,
  );
  renderUsage(); renderSafety();
  if (pending?.data) { showPreview(pending.data, pending.name); toast('请确认要恢复的内容。'); }
  return dialog;
}
