/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 构建时写入同一个内容版本；源码调试沿用 reader.css。
export const BUILD_VERSION = '__FQ_BUILD_VERSION__';
export const RELEASE_VERSION = '__FQ_RELEASE_VERSION__';
const stylesheetURL = new URL('reader.css', import.meta.url);
const styleOwner = new URL('.', import.meta.url).href;

export const MANAGER_STYLES = `
/* 管理入口独立于阅读开关，随管理节点一起挂载和移除。 */
#fq-extension-switch { margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; }
#fq-extension-switch .fq-manager-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 8px; min-width: 0; }
#fq-extension-switch .fq-manager-version { color: var(--fq-muted, var(--SmartThemeEmColor, inherit)); font: 11px/1.4 system-ui; white-space: nowrap; }
#fq-extension-switch > .inline-drawer-content { padding: 10px 5px 5px; }
#fq-extension-switch .fq-manager-import { display: flex; flex-flow: row wrap; align-items: center; min-width: 0; margin-top: 10px; }
#fq-extension-switch .fq-manager-import button { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; box-sizing: border-box; width: max-content !important; min-width: max-content; max-width: 100%; height: auto !important; min-height: 32px; aspect-ratio: auto !important; margin: 0; padding: 7px 12px; font-size: 12px; line-height: 1.5; white-space: nowrap !important; word-break: keep-all; writing-mode: horizontal-tb !important; }
#fq-extension-switch .fq-manager-policy { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 10px 0 0; font-size: 12px; }
#fq-extension-switch .fq-manager-policy select { flex: 1 1 180px; min-width: 0; max-width: 100%; margin: 0; }
#fq-extension-switch .fq-manager-note:empty { display: none; }
#fq-extension-switch .fq-manager-toggle { display: flex; align-items: center; gap: 8px; margin: 0; font-weight: 400; }
#fq-extension-switch .fq-manager-note { margin: 6px 0 0; color: var(--fq-muted, var(--SmartThemeEmColor, inherit)); font-size: 12px; line-height: 1.6; }
#fq-extension-switch .fq-manager-footer { display: flex; justify-content: flex-end; margin-top: 8px; }
`;

export function loadReaderStyles(signal) {
  // 只接管同目录、本扩展明确标识的链接；不扫描或修改用户 CSS 内容。
  const legacyURLs = ['style.css', 'reader.css'].map(name => new URL(name, stylesheetURL).href);
  const previous = [...document.querySelectorAll('link[rel="stylesheet"]')].filter(link => {
    const url = new URL(link.href); url.search = ''; url.hash = '';
    return legacyURLs.includes(url.href) && (link.id === 'fq-reader-styles' || link.dataset.fqStyleOwner === styleOwner);
  });
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet'; sheet.id = 'fq-reader-styles'; sheet.href = stylesheetURL.href;
  sheet.dataset.fqStyleOwner = styleOwner; sheet.dataset.fqBuild = BUILD_VERSION;
  const loaded = new Promise((resolve, reject) => {
    const finish = error => {
      sheet.onload = sheet.onerror = null;
      signal.removeEventListener('abort', aborted);
      if (error) reject(error); else resolve();
    };
    const aborted = () => { sheet.remove(); finish(); };
    sheet.onload = () => finish();
    sheet.onerror = () => { sheet.remove(); finish(new Error('阅读样式加载失败，请检查扩展文件是否完整后重试。')); };
    signal.addEventListener('abort', aborted, { once: true });
    if (signal.aborted) { aborted(); return; }
    previous.forEach(link => link.remove());
    document.head.append(sheet);
  });
  return { sheet, loaded };
}
