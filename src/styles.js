/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 构建时写入同一个内容版本；源码调试沿用 reader.css。
export const BUILD_VERSION = '__FQ_BUILD_VERSION__';
export const RELEASE_VERSION = '__FQ_RELEASE_VERSION__';
const stylesheetURL = new URL('reader.css', import.meta.url);
const styleOwner = new URL('.', import.meta.url).href;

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
