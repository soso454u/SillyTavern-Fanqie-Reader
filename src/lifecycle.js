/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { Reader } from './app.js';
import { syncSeleneTheme, importLatestSeleneTheme } from './theme.js';
import { KEY } from './config.js';
import { element } from './ui.js';
import { BUILD_VERSION, RELEASE_VERSION, MANAGER_STYLES } from './styles.js';

const lifecycleSlot = Symbol.for(`fanqie-reader:${new URL('.', import.meta.url).href}`);
// 依赖入口只用于同一生命周期的宿主接入；发布文件会合并为单个 ES Module。
export function createLifecycle({ loadCore = () => import('/script.js'), contextProvider } = {}) {
  let current = null;
  let activation = null;
  let epoch = 0;
  let pendingReady = null;

  function cancelReady() {
    if (!pendingReady) return;
    const { source, type, handler, resolve } = pendingReady;
    pendingReady = null;
    source.removeListener(type, handler);
    resolve();
  }
  async function getHost(core) {
    const provider = contextProvider ?? globalThis.SillyTavern?.getContext ?? (await import('/scripts/st-context.js')).getContext;
    return provider;
  }
  async function activateNow(token) {
    const core = await loadCore();
    if (token !== epoch) return;
    const getContext = await getHost(core);
    if (token !== epoch) return;
    let context = getContext();
    const readyType = (context.eventTypes ?? context.event_types)?.APP_READY;
    if (core.settingsReady === false && context.eventSource && readyType) {
      await new Promise(resolve => {
        const handler = () => cancelReady();
        pendingReady = { source: context.eventSource, type: readyType, handler, resolve };
        context.eventSource.on(readyType, handler);
      });
    }
    if (token !== epoch) return;
    context = getContext();
    if (typeof core.doNavbarIconClick !== 'function') throw new Error('当前酒馆缺少原生抽屉接口 doNavbarIconClick。');
    if (!context.extensionSettings || typeof context.saveSettingsDebounced !== 'function') throw new Error('当前酒馆缺少扩展配置接口。');
    const settings = document.getElementById('extensions_settings2') ?? document.getElementById('extensions_settings');
    if (!settings) throw new Error('找不到原生扩展设置区域。');
    if (document.querySelector('#fq-extension-switch, #fq-reader-drawer, #fq-reading-controls')) throw new Error('仍有旧版阅读扩展实例，请先停用旧副本或刷新一次。');
    let reader;
    const checkbox = element('input', { type: 'checkbox', 'aria-label': '启用书籍模式' });
    const controller = new AbortController();
    const host = {
      context: getContext,
      load: () => getContext().extensionSettings[KEY],
      save: value => { getContext().extensionSettings[KEY] = structuredClone(value); getContext().saveSettingsDebounced(); },
      toggleDrawer: toggle => core.doNavbarIconClick.call(globalThis.jQuery ? globalThis.jQuery(toggle) : toggle),
      loadMore: typeof core.showMoreMessages === 'function' ? count => core.showMoreMessages(count) : null,
      async setEnabled(value) {
        if (token !== epoch) return;
        reader.state.enabled = value;
        if (value) {
          try {
            await reader.enable();
          }
          catch (error) {
            if (token !== epoch) return;
            reader.disable(); reader.state.enabled = false; report(error);
          }
        } else reader.disable();
        if (token !== epoch) return;
        host.save(reader.state); checkbox.checked = reader.state.enabled;
      },
    };
    reader = new Reader(host); checkbox.checked = reader.state.enabled;
    const chevron = element('div', { class: 'fa-solid fa-circle-chevron-down inline-drawer-icon down', 'aria-hidden': 'true' });
    const disclosure = element('div', { class: 'inline-drawer-toggle inline-drawer-header', role: 'button', tabindex: '0', 'aria-expanded': 'false', 'aria-controls': 'fq-manager-details' }, [
      element('div', { class: 'fq-manager-title' }, [
        element('b', { text: '书籍模式' }),
      ]), chevron,
    ]);
    const importButton = element('button', { type: 'button', class: 'menu_button', text: '一键导入最新美化' });
    const importStatus = element('p', { class: 'fq-manager-note', hidden: '', role: 'status', 'aria-live': 'polite' });
    const managerDetails = element('div', { id: 'fq-manager-details', class: 'inline-drawer-content' }, [
      element('label', { class: 'checkbox_label fq-manager-toggle' }, [checkbox, element('span', { text: '启用书籍模式' })]),
      element('p', { class: 'fq-manager-note', text: '通过顶栏书本图标调整外观与阅读。' }),
      element('div', { class: 'fq-manager-import' }, [importButton]), importStatus,
      element('div', { class: 'fq-manager-footer', style: 'text-align: right' }, [element('small', { class: 'fq-manager-version', text: `v${RELEASE_VERSION}`, title: `构建 ${BUILD_VERSION}` })]),
    ]);
    const manager = element('div', { id: 'fq-extension-switch', class: 'inline-drawer' }, [
      element('style', { text: MANAGER_STYLES }), disclosure, managerDetails,
    ]);
    const syncTheme = async () => {
      importButton.disabled = true;
      try {
        const result = await syncSeleneTheme(getContext(), controller.signal);
        if (!controller.signal.aborted && result) {
          importStatus.hidden = false; importStatus.textContent = `已自动同步并应用 ${result.name}。`;
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          importStatus.hidden = false; importStatus.textContent = `美化自动同步失败：${error.message} 可点击按钮重试。`;
        }
      } finally { if (!controller.signal.aborted) importButton.disabled = false; }
    };
    current = { reader, manager, controller, syncTheme };
    settings.append(manager);
    // 点击折叠完全交给酒馆的原生事件委托，不叠加第二套点击切换。
    disclosure.addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault(); disclosure.click();
    }, { signal: controller.signal });
    const managerObserver = new MutationObserver(() => disclosure.setAttribute('aria-expanded', String(chevron.classList.contains('up'))));
    managerObserver.observe(chevron, { attributes: true, attributeFilter: ['class'] });
    controller.signal.addEventListener('abort', () => managerObserver.disconnect(), { once: true });
    importButton.addEventListener('click', async () => {
      importButton.disabled = true; importStatus.hidden = false; importStatus.textContent = '正在获取最新美化…';
      try {
        const result = await importLatestSeleneTheme(getContext(), controller.signal);
        if (controller.signal.aborted || !result) return;
        importStatus.textContent = result.source === 'online' ? `已导入并应用 ${result.name}。` : `已应用本机 v${result.version} 美化；在线版本暂不可用。`;
      } catch (error) { if (!controller.signal.aborted) importStatus.textContent = error.message; }
      finally { if (!controller.signal.aborted) importButton.disabled = false; }
    }, { signal: controller.signal });
    checkbox.addEventListener('change', () => host.setEnabled(checkbox.checked).catch(report), { signal: controller.signal });
    // 先应用完整主题，再启用阅读 UI，使原生颜色联动以最新美化为基线。
    await syncTheme();
    if (token !== epoch) return;
    try {
      if (reader.state.enabled) await reader.enable();
    } catch (error) {
      if (token === epoch) { reader.disable(); controller.abort(); manager.remove(); current = null; }
      throw error;
    }
  }
  function onActivate() {
    // 缓存版本不同的入口仍共享同目录槽位，先同步卸载旧实例再接管。
    const previous = globalThis[lifecycleSlot];
    if (previous && previous !== api) previous.onHotUnload();
    globalThis[lifecycleSlot] = api;
    if (activation) return activation;
    if (current) return Promise.resolve();
    const token = ++epoch;
    const job = activateNow(token).finally(() => { if (activation === job) activation = null; });
    activation = job;
    return job;
  }
  function onHotUnload() {
    epoch++;
    cancelReady();
    const instance = current;
    current = null; activation = null;
    if (globalThis[lifecycleSlot] === api) delete globalThis[lifecycleSlot];
    if (!instance) return;
    instance.controller.abort();
    try { instance.reader.disable(); } finally { instance.manager.remove(); }
  }
  async function onUpdate() {
    if (activation) await activation;
    if (current) await current.syncTheme();
    else await onActivate();
  }
  const api = { onActivate, onHotUnload, onUpdate, onDisable: onHotUnload };
  return api;
}
function report(error) { console.error('[书籍模式]', error); globalThis.toastr?.error(error.message, '书籍模式'); }
const lifecycle = createLifecycle();
export const onActivate = lifecycle.onActivate;
export const onUpdate = lifecycle.onUpdate;
export const onDisable = lifecycle.onDisable;
export const onHotUnload = lifecycle.onHotUnload;
// 兼容只加载 manifest 的 js 入口的宿主；hook 或更新器再次调用时是幂等操作。
if (!globalThis.__FQ_READER_TEST__) onActivate().catch(report);
