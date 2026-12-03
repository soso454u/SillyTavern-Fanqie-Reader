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
  return { ...theme, name: SELENE_THEME };
}
function themeFingerprint(theme) {
  let hash = 2166136261;
  const data = JSON.stringify(theme);
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619) >>> 0;
  return hash.toString(16);
}
async function nativeImport(theme, context, signal) {
  if (signal.aborted) return;
  const themes = document.getElementById('themes'), input = document.getElementById('ui_preset_import_file');
  if (!themes || !globalThis.jQuery || !context.powerUserSettings) throw new Error('当前酒馆未提供原生主题入口。');
  const exists = () => [...themes.options].some(option => option.value === SELENE_THEME);
  const select = () => { themes.value = SELENE_THEME; globalThis.jQuery(themes).trigger('change'); };
  if (exists()) {
    const update = document.getElementById('ui-preset-update-button');
    if (!update) throw new Error('当前酒馆未提供原生主题更新入口。');
    const { getThemeObject } = await import('/scripts/power-user.js');
    if (signal.aborted) return;
    // 原生保存按钮返回保存 Promise，并同时更新主题缓存、下拉框和服务器文件。
    // 只写入原生主题白名单，保存完成后再通过 change 应用，避免选回旧 CSS。
    const previous = { theme: context.powerUserSettings.theme };
    for (const key of Object.keys(getThemeObject(SELENE_THEME))) {
      if (key !== 'name' && Object.hasOwn(theme, key)) previous[key] = context.powerUserSettings[key];
    }
    Object.assign(context.powerUserSettings, Object.fromEntries(Object.keys(previous).filter(key => key !== 'theme').map(key => [key, theme[key]])), { theme: SELENE_THEME });
    try {
      const saved = globalThis.jQuery(update).triggerHandler('click');
      if (!saved || typeof saved.then !== 'function') throw new Error('原生主题更新入口不可用，请刷新酒馆后重试。');
      await saved;
    } catch (error) {
      Object.assign(context.powerUserSettings, previous); context.saveSettingsDebounced(); throw error;
    }
    if (!signal.aborted) select();
    return;
  }
  if (!input) throw new Error('当前酒馆未提供原生主题导入入口。');
  if (input.files?.length) throw new Error('有另一份主题正在导入，请稍后再试。');
  const transfer = new DataTransfer();
  transfer.items.add(new File([JSON.stringify(theme)], 'Selene-reader.json', { type: 'application/json' }));
  input.files = transfer.files;
  await new Promise((resolve, reject) => {
    let finished = false;
    const finish = error => {
      if (finished) return;
      finished = true; clearTimeout(timer); observer.disconnect(); signal.removeEventListener('abort', aborted);
      if (error) reject(error);
      else { if (!signal.aborted) select(); resolve(); }
    };
    const aborted = () => finish(new DOMException('主题同步已取消', 'AbortError'));
    const observer = new MutationObserver(() => { if (exists()) finish(); });
    const timer = setTimeout(() => finish(new Error('主题尚未导入成功，请检查连接后重试。')), 12000);
    observer.observe(themes, { childList: true });
    signal.addEventListener('abort', aborted, { once: true });
    try { globalThis.jQuery(input).trigger('change'); } catch (error) { finish(error); }
  });
}
async function installSeleneTheme(theme, context, signal, source, force = false) {
  if (signal.aborted) return;
  const fingerprint = themeFingerprint(theme), previous = context.extensionSettings[latestKey];
  const exists = [...(document.getElementById('themes')?.options ?? [])].some(option => option.value === SELENE_THEME);
  // 内容没有变化时不重复保存，也不在每次刷新时切走用户手动选择的其他主题。
  if (!force && exists && previous?.name === SELENE_THEME && (previous.bundledFingerprint || previous.fingerprint) === fingerprint) return;
  await nativeImport(theme, context, signal);
  if (signal.aborted) return;
  context.extensionSettings[registrationKey] = true;
  context.extensionSettings[latestKey] = {
    name: SELENE_THEME, fingerprint, build: BUILD_VERSION,
    // 手动取得更新的在线版后，不因刷新而重新覆盖为未变化的随附版。
    bundledFingerprint: source === 'local' ? fingerprint : previous?.bundledFingerprint,
  };
  context.saveSettingsDebounced();
  return { name: SELENE_THEME, source, version: theme.reader_version || RELEASE_VERSION };
}
// 安装、加载和更新时同步随附主题；内容变更才覆盖同名主题并应用完整 CSS。
export async function syncSeleneTheme(context, signal) {
  return serialImport(async () => {
    if (signal.aborted) return;
    const theme = await readTheme(localThemeURL, { signal });
    return installSeleneTheme(theme, context, signal, 'local');
  });
}
// 保留旧入口，统一走完整主题同步，不再登记空白 CSS。
export const registerSeleneTheme = syncSeleneTheme;
// 手动按钮可立即取得仓库版本；离线时使用插件随附文件，名称保持不变。
export async function importLatestSeleneTheme(context, signal) {
  return serialImport(async () => {
    if (signal.aborted) return;
    let theme, source = 'online';
    const online = new AbortController(), abort = () => online.abort();
    const timer = setTimeout(abort, 8000); signal.addEventListener('abort', abort, { once: true });
    try { theme = await readTheme(`${onlineThemeURL}?t=${Date.now()}`, { signal: online.signal, credentials: 'omit' }); }
    catch (error) { if (signal.aborted) throw error; source = 'local'; theme = await readTheme(localThemeURL, { signal }); }
    finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
    return installSeleneTheme(theme, context, signal, source, true);
  });
}
