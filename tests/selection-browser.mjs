/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer(async (req, res) => {
  try {
    const path = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (path !== root && !path.startsWith(root + sep)) throw new Error('bad path');
    res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
    res.end(await readFile(path));
  } catch { res.statusCode = 404; res.end('not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/tests/selection-browser.html`;
const scenarios = {
  'copy-cleanup': async page => {
    await select(page); await page.locator('[data-selection-action="copy"]').tap();
    await page.waitForFunction(() => window.clipboardWrites?.includes('你好世界'));
    await page.waitForFunction(() => document.querySelector('#fq-selection-tools').hidden && window.annotations.selection === null);
  },
  'copy-clean-uses-pressed-range': async page => {
    await select(page, true); await page.locator('[data-selection-action="copy-clean"]').tap();
    await page.waitForFunction(() => window.clipboardWrites?.some(text => text.includes('你好世界') && !text.includes('不应复制')));
    await page.waitForFunction(() => document.querySelector('#fq-selection-tools').hidden && window.annotations.selection === null);
  },
  'share-cleanup': async page => {
    await page.evaluate(() => { window.annotations.openShare = (useSelection, options) => { window.sharedSelection = { useSelection, quote: options.selection?.quote }; return Promise.resolve(); }; });
    await select(page); await page.locator('[data-selection-action="share"]').tap();
    await page.waitForFunction(() => window.sharedSelection?.quote === '你好世界');
    await page.waitForFunction(() => document.querySelector('#fq-selection-tools').hidden && window.annotations.selection === null);
  },
  'touch-pointer-not-prevented': async page => {
    await select(page);
    await page.locator('[data-selection-action="copy"]').dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, button: 0, bubbles: true, cancelable: true });
    await page.waitForFunction(() => window.lastToolbarPointerPrevented === false);
  },
  'native-cancel-cleanup': async page => {
    await select(page); await page.evaluate(() => window.selectionTest.cancel());
    await page.waitForFunction(() => document.querySelector('#fq-selection-tools').hidden && window.annotations.selection === null);
  },
  'outside-button-and-native-events': async page => {
    await select(page); await page.locator('#outside').tap();
    const result = await page.evaluate(() => {
      const chat = document.querySelector('#chat');
      const context = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      const touch = new Event('touchmove', { bubbles: true, cancelable: true });
      chat.dispatchEvent(context); chat.dispatchEvent(touch);
      return { clicks: window.outsideClicks, contextAllowed: !context.defaultPrevented, touchAllowed: !touch.defaultPrevented, selectionAllowed: getComputedStyle(chat.querySelector('.mes_text')).userSelect !== 'none' };
    });
    if (result.clicks !== 1 || !result.contextAllowed || !result.touchAllowed || !result.selectionAllowed) throw new Error(JSON.stringify(result));
  },
  'note-open-close-cleanup': async page => {
    await select(page); await page.locator('[data-selection-action="note"]').tap();
    await page.waitForFunction(() => !document.querySelector('#fq-note-popover').hidden && window.annotations.activeNoteMark);
    await page.waitForFunction(() => window.lastNoteFocusOptions?.preventScroll === true);
    await page.locator('[data-note-act="close"]').tap();
    await page.waitForFunction(() => document.querySelector('#fq-note-popover').hidden && window.annotations.activeNoteMark === null && window.annotations.selection === null);
  },
  'underline-and-notebook-still-work': async page => {
    await select(page); await page.locator('[data-selection-action="underline"]').tap();
    await page.waitForFunction(() => window.annotations.marks().length === 1 && document.querySelector('#fq-selection-tools').hidden);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await select(page); await page.locator('[data-selection-action="notebook"]').tap();
    await page.waitForFunction(() => window.savedSelection?.quote === '你好世界' && document.querySelector('#fq-selection-tools').hidden);
  },
};
async function select(page, clean = false) {
  await page.evaluate(clean => { window.selectionTest.select(clean); window.annotations.readSelection(); }, clean);
  await page.waitForFunction(() => !document.querySelector('#fq-selection-tools').hidden && window.annotations.selection?.quote);
}
const requested = process.argv.slice(2);
const browserNames = requested.length ? requested : ['chromium', 'webkit'];
const results = [];
try {
  for (const name of browserNames) {
    const type = name === 'chromium' ? chromium : name === 'webkit' ? webkit : null;
    if (!type) throw new Error(`Unknown browser: ${name}`);
    const browser = await type.launch({ headless: true, ...(name === 'chromium' ? { channel: 'chrome' } : { executablePath: process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE_PATH }) });
    try {
      for (const [scenario, run] of Object.entries(scenarios)) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        const page = await context.newPage();
        page.setDefaultTimeout(3000);
        page.on('pageerror', error => console.error(`PAGEERROR ${name} ${scenario}: ${error.message}`));
        await page.addInitScript(() => {
          window.clipboardWrites = [];
          Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.clipboardWrites.push(text); } } });
          window.outsideClicks = 0;
          document.addEventListener('click', event => { if (event.target.id === 'outside') window.outsideClicks++; });
          document.addEventListener('pointerdown', event => { if (event.target.closest?.('#fq-selection-tools')) window.lastToolbarPointerPrevented = event.defaultPrevented; });
          const focus = HTMLTextAreaElement.prototype.focus;
          HTMLTextAreaElement.prototype.focus = function (options) { if (this.classList.contains('fq-note-input')) window.lastNoteFocusOptions = options; return focus.call(this, options); };
        });
        try {
          await page.goto(url); await page.evaluate(() => document.fonts.ready); await run(page);
          results.push({ browser: name, scenario, pass: true }); console.log(`PASS ${name} ${scenario}`);
        } catch (error) {
          const state = await page.evaluate(() => ({ toolbarHidden: document.querySelector('#fq-selection-tools')?.hidden, selection: window.annotations?.selection?.quote, nativeSelection: getSelection()?.toString(), clipboard: window.clipboardWrites, active: document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName })).catch(() => null);
          results.push({ browser: name, scenario, pass: false, error: error.message, state }); console.error(`FAIL ${name} ${scenario}: ${error.message.split('\n')[0]}`);
        } finally { await context.close(); }
      }
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
console.log(JSON.stringify(results, null, 2));
if (results.some(result => !result.pass)) process.exitCode = 1;
