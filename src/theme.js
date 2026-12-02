/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { BUILD_VERSION, RELEASE_VERSION } from './styles.js';

export const SELENE_THEME = 'Selene「书籍阅读」';
const registrationKey = 'fanqie_reader_selene_theme';
const latestKey = 'fanqie_reader_latest_selene';
const pendingSlot = Symbol.for('fanqie-reader:selene-theme-import');
const localThemeURL = new URL('themes/Selene-reader.json?v=__FQ_BUILD_VERSION__', import.meta.url);
const onlineThemeURL = 'https://raw.githubusercontent.com/soso454u/SillyTavern-Fanqie-Reader/main/themes/Selene-reader.json';

async function serialImport(task) {
  const job = Promise.resolve(globalThis[pendingSlot]).catch(() => {}).then(task);
  globalThis[pendingSlot] = job;
  try { return await job; } finally { if (globalThis[pendingSlot] === job) delete globalThis[pendingSlot]; }
}
async function readTheme(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  if (!response.ok) throw new Error('美化文件暂时无法获取。');
  const theme = await response.json();
  if (!String(theme.name ?? '').startsWith('Selene') || typeof theme.custom_css !== 'string' || theme.custom_css.length > 2 * 1024 * 1024) throw new Error('不是支持的 Selene 美化文件。');
  return theme;
}
async function nativeImport(theme, context, signal, apply) {
  if (signal.aborted) return;
  const themes = document.getElementById('themes'), input = document.getElementById('ui_preset_import_file');
  if (!themes || !input || !globalThis.jQuery || !context.powerUserSettings) throw new Error('当前酒馆未提供原生主题导入入口。');
  const exists = () => [...themes.options].some(option => option.value === theme.name);
  const select = () => { themes.value = theme.name; globalThis.jQuery(themes).trigger('change'); };
  if (exists()) { if (apply) select(); return; }
  if (input.files?.length) throw new Error('有另一份主题正在导入，请稍后再试。');
  const selected = themes.value, previous = context.powerUserSettings.theme;
  const transfer = new DataTransfer();
  transfer.items.add(new File([JSON.stringify(theme)], 'Selene-reader.json', { type: 'application/json' }));
  input.files = transfer.files;
  await new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer); observer.disconnect();
      if (!apply || error) {
        if (context.powerUserSettings.theme === theme.name) context.powerUserSettings.theme = previous;
        if (themes.value === theme.name) themes.value = selected;
      } else select();
      context.saveSettingsDebounced();
      if (error) reject(error); else resolve();
    };
    const observer = new MutationObserver(() => { if (exists()) finish(); });
    const timer = setTimeout(() => finish(new Error('主题尚未导入成功，请检查连接后重试。')), 12000);
    observer.observe(themes, { childList: true });
    try { globalThis.jQuery(input).trigger('change'); } catch (error) { finish(error); }
  });
}
// 首次启用只登记主题，不切换当前主题、不修改用户自定义 CSS。
export async function registerSeleneTheme(context, signal) {
  if (context.extensionSettings[registrationKey] || signal.aborted) return;
  return serialImport(async () => {
    if (context.extensionSettings[registrationKey] || signal.aborted) return;
    if (!document.getElementById('ui_preset_import_file')) return;
    const theme = await readTheme(localThemeURL, { signal }); theme.custom_css = '';
    await nativeImport(theme, context, signal, false);
    if (!signal.aborted) { context.extensionSettings[registrationKey] = true; context.saveSettingsDebounced(); }
  });
}
// 只有明确点击“一键导入”才获取并应用完整主题；旧版主题保留。
export async function importLatestSeleneTheme(context, signal) {
  return serialImport(async () => {
    if (signal.aborted) return;
    let theme, source = 'online';
    const online = new AbortController(), abort = () => online.abort();
    const timer = setTimeout(abort, 8000); signal.addEventListener('abort', abort, { once: true });
    try { theme = await readTheme(`${onlineThemeURL}?t=${Date.now()}`, { signal: online.signal, credentials: 'omit' }); }
    catch (error) { if (signal.aborted) throw error; source = 'local'; theme = await readTheme(localThemeURL, { signal }); }
    finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
    if (signal.aborted) return;
    const version = /^\d+\.\d+\.\d+$/.test(theme.reader_version ?? '') ? theme.reader_version : source === 'local' ? RELEASE_VERSION : '最新';
    let hash = 2166136261;
    const data = JSON.stringify(theme);
    for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619) >>> 0;
    const fingerprint = hash.toString(16), previous = context.extensionSettings[latestKey];
    const names = [...(document.getElementById('themes')?.options ?? [])].map(option => option.value);
    const base = `${SELENE_THEME} v${version}`;
    theme.name = previous?.fingerprint === fingerprint && names.includes(previous.name) ? previous.name : names.includes(base) ? `${base} · ${fingerprint.slice(-4)}` : base;
    await nativeImport(theme, context, signal, true);
    context.extensionSettings[latestKey] = { name: theme.name, fingerprint, build: BUILD_VERSION };
    context.saveSettingsDebounced();
    return { name: theme.name, source, version };
  });
}
