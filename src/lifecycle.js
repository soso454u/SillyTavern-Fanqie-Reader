import { Reader } from './app.js';
import { KEY, normalize } from './config.js';
import { element } from './ui.js';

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
    if (document.getElementById('fq-extension-switch')) throw new Error('仍有旧版番茄阅读实例，请先停用旧副本或刷新一次。');
    let reader;
    const checkbox = element('input', { type: 'checkbox', 'aria-label': '启用番茄阅读' });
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
          try { await reader.enable(); }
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
    const manager = element('div', { id: 'fq-extension-switch', class: 'inline-drawer' }, [
      element('label', { class: 'checkbox_label' }, [checkbox, document.createTextNode('番茄阅读 · 启用外观与阅读')]),
      element('small', { text: '入口位于顶栏 Aa。旧版自定义 CSS 请先备份并移除，以便总开关完整恢复原生显示。' }),
    ]);
    current = { reader, manager, controller };
    settings.append(manager);
    checkbox.addEventListener('change', () => host.setEnabled(checkbox.checked).catch(report), { signal: controller.signal });
    try {
      if (reader.state.enabled) await reader.enable();
    } catch (error) {
      if (token === epoch) { reader.disable(); controller.abort(); manager.remove(); current = null; }
      throw error;
    }
  }
  function onActivate() {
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
    if (!instance) return;
    instance.controller.abort();
    try { instance.reader.disable(); } finally { instance.manager.remove(); }
  }
  async function onUpdate() {
    // 仅迁移配置。激活由 activate hook 单独处理，避免重复创建 UI。
    const core = await loadCore(); const getContext = await getHost(core); const context = getContext();
    if (context.extensionSettings?.[KEY]) {
      context.extensionSettings[KEY] = normalize(context.extensionSettings[KEY]);
      context.saveSettingsDebounced();
    }
  }
  return { onActivate, onHotUnload, onUpdate, onDisable: onHotUnload };
}
function report(error) { console.error('[番茄阅读]', error); globalThis.toastr?.error(error.message, '番茄阅读'); }
const lifecycle = createLifecycle();
export const onActivate = lifecycle.onActivate;
export const onUpdate = lifecycle.onUpdate;
export const onDisable = lifecycle.onDisable;
export const onHotUnload = lifecycle.onHotUnload;
// 兼容只加载 manifest.js 的旧宿主；官方 hook 或更新器再次调用时是幂等操作。
if (!globalThis.__FQ_READER_TEST__) onActivate().catch(report);
