/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const SELENE_THEME = 'Selene「书籍阅读」';
const registrationKey = 'fanqie_reader_selene_theme';
const pendingSlot = Symbol.for('fanqie-reader:selene-theme-import');

// 借用原生主题导入流程注册，保留当前主题选择和用户自定义 CSS。
// 配套样式由扩展加载；主题库版本不再内嵌第二份全局 CSS。
export async function registerSeleneTheme(context, signal) {
  if (context.extensionSettings[registrationKey] || signal.aborted) return;
  if (globalThis[pendingSlot]) return globalThis[pendingSlot];
  const themes = document.getElementById('themes');
  const input = document.getElementById('ui_preset_import_file');
  if (!themes || !input || !globalThis.jQuery || !context.powerUserSettings) return;
  const exists = () => [...themes.options].some(option => option.value === SELENE_THEME);
  const mark = () => { context.extensionSettings[registrationKey] = true; context.saveSettingsDebounced(); };
  if (exists()) { mark(); return; }
  if (input.files?.length) return;
  const response = await fetch(new URL('themes/Selene-reader.json?v=__FQ_BUILD_VERSION__', import.meta.url), { signal });
  if (!response.ok) throw new Error('内置 Selene 主题加载失败，可稍后重新启用重试。');
  const theme = await response.json();
  if (signal.aborted) return;
  theme.custom_css = '';
  const selected = themes.value, previous = context.powerUserSettings.theme;
  const transfer = new DataTransfer();
  transfer.items.add(new File([JSON.stringify(theme)], 'Selene-reader.json', { type: 'application/json' }));
  input.files = transfer.files;
  const job = new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer); observer.disconnect();
      // 原生导入只登记主题，不强行切换正在使用的主题或 CSS。
      if (context.powerUserSettings.theme === SELENE_THEME) context.powerUserSettings.theme = previous;
      if (themes.value === SELENE_THEME) themes.value = selected;
      context.saveSettingsDebounced();
      if (error) reject(error); else { mark(); resolve(); }
    };
    const observer = new MutationObserver(() => { if (exists()) finish(); });
    const timer = setTimeout(() => finish(new Error('Selene 主题尚未导入成功；阅读样式已加载，可重新启用后重试。')), 12000);
    observer.observe(themes, { childList: true });
    globalThis.jQuery(input).trigger('change');
  });
  globalThis[pendingSlot] = job;
  try { await job; } finally { if (globalThis[pendingSlot] === job) delete globalThis[pendingSlot]; }
}
