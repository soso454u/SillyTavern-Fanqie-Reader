/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { Reader } from './app.js';
import { importLatestSeleneTheme } from './theme.js';
import { KEY } from './config.js';
import { element } from './ui.js';
import { BUILD_VERSION, RELEASE_VERSION, MANAGER_STYLES } from './styles.js';
import { installPerfConsole } from './perf.js';

const lifecycleSlot = Symbol.for(`fanqie-reader:${new URL('.', import.meta.url).href}`);
// 依赖入口只用于同一生命周期的宿主接入；发布文件会合并为单个 ES Module。
export function createLifecycle({ loadCore = () => import('/script.js').catch(() => ({})), contextProvider } = {}) {
  let current = null;
  let activation = null;
  let epoch = 0;
  let pendingReady = null;
  let removePerfConsole = null;

  function cancelReady() {
    if (!pendingReady) return;
    const { source, type, handler } = pendingReady;
    pendingReady = null;
    (source.removeListener ?? source.off)?.call(source, type, handler);
  }
  async function getHost(core) {
    const provider = contextProvider ?? globalThis.SillyTavern?.getContext ?? (await import('/scripts/st-context.js')).getContext;
    return provider;
  }
  function fallbackToggleDrawer(toggle) {
    const drawer = toggle?.parentElement;
    const content = drawer?.querySelector('.drawer-content');
    if (!content) throw new Error('找不到可读写的扩展抽屉内容节点。');
    const icon = toggle.querySelector('.drawer-icon');
    const opening = !content.classList.contains('openDrawer');
    const jq = globalThis.jQuery;
    if (opening) {
      for (const other of document.querySelectorAll('.openDrawer:not(.pinnedOpen)')) {
        if (other === content) continue;
        // 酒馆通过状态类重新打开面板，写入行内 display:none 会导致图标亮起但面板仍隐藏。
        other.classList.remove('openDrawer'); other.classList.add('closedDrawer');
        other.parentElement?.querySelectorAll('.openIcon:not(.drawerPinnedOpen)').forEach(node => {
          node.classList.remove('openIcon'); node.classList.add('closedIcon');
        });
      }
    }
    if (jq) {
      jq(content).stop(true, true);
      for (const prop of ['height', 'padding-top', 'padding-bottom', 'margin-top', 'margin-bottom', 'overflow']) content.style.removeProperty(prop);
    }
    if (content.id === 'fq-reader-panel') content.style.display = opening ? 'block' : 'none';
    content.classList.toggle('openDrawer', opening); content.classList.toggle('closedDrawer', !opening);
    icon?.classList.toggle('openIcon', opening); icon?.classList.toggle('closedIcon', !opening);
  }
  async function activateNow(token) {
    const core = await loadCore();
    if (token !== epoch) return;
    const getContext = await getHost(core);
    if (token !== epoch) return;
    const context = getContext();
    const readyType = context?.eventTypes?.APP_READY ?? context?.event_types?.APP_READY;
    const source = context?.eventSource;
    if ((core?.settingsReady === false || !context?.extensionSettings) && source?.on && readyType) {
      // 酒馆会先等待激活钩子返回，再发出 APP_READY。这里只登记一次，不阻塞宿主。
      const handler = () => {
        if (token !== epoch || pendingReady?.handler !== handler) return;
        cancelReady();
        trackActivation(mount(token, core, getContext)).catch(report);
      };
      pendingReady = { source, type: readyType, handler };
      source.on(readyType, handler);
      return;
    }
    return mount(token, core, getContext);
  }
  async function mount(token, core, getContext) {
    const context = getContext();
    if (!context?.extensionSettings || typeof context.saveSettingsDebounced !== 'function') throw new Error('当前酒馆缺少扩展配置接口。');
    const settings = document.getElementById('extensions_settings2') ?? document.getElementById('extensions_settings');
    if (!settings) throw new Error('找不到原生扩展设置区域。');
    if (document.querySelector('#fq-extension-switch, #fq-reader-drawer, #fq-reading-controls')) throw new Error('仍有旧版阅读扩展实例，请先停用旧副本或刷新一次。');
    let reader;
    const checkbox = element('input', { type: 'checkbox', 'aria-label': '启用书籍模式' });
    const appearanceSelect = element('select', { id: 'fq-appearance-policy', 'aria-label': '美化接管方式' }, [
      element('option', { value: 'native', text: '保留酒馆外观' }),
      element('option', { value: 'full', text: '全覆盖模式 · 独立书籍外观' }),
      element('option', { value: 'library', text: '书架模式 · 角色书架主页' }),
    ]);
    const appearanceNote = element('p', { class: 'fq-manager-note', role: 'status', 'aria-live': 'polite' });
    const controller = new AbortController();
    const showMore = core?.showMoreMessages ?? context.showMoreMessages;
    let toggleChain = Promise.resolve(), toggleSeq = 0;
    const host = {
      core,
      context: getContext,
      load: () => getContext().extensionSettings[KEY],
      save: value => { getContext().extensionSettings[KEY] = structuredClone(value); getContext().saveSettingsDebounced(); },
      toggleDrawer: toggle => toggle?.closest?.('#fq-reader-drawer')
        ? fallbackToggleDrawer(toggle)
        : typeof core?.doNavbarIconClick === 'function'
          ? core.doNavbarIconClick.call(globalThis.jQuery ? globalThis.jQuery(toggle) : toggle)
          : fallbackToggleDrawer(toggle),
      loadMore: typeof showMore === 'function'
        ? count => showMore(count)
        : document.getElementById('show_more_messages') ? () => document.getElementById('show_more_messages')?.click() : null,
      createAppearanceSelect() {
        const select = appearanceSelect.cloneNode(true);
        select.removeAttribute('id');
        select.value = appearanceSelect.value;
        select.addEventListener('change', changeAppearance);
        return select;
      },
      syncAppearance() {
        const state = reader.state;
        appearanceSelect.disabled = !state.enabled;
        appearanceSelect.value = state.mode === 'native' || state.appearancePolicy === 'fusion' ? 'native' : state.appearancePolicy;
        appearanceNote.textContent = {
          native: '保留酒馆主题，默认使用原生布局和背景。可在「阅读」中切换布局、更换书页或全局背景。',
          full: '书籍配色与布局独立于酒馆主题，切换酒馆美化仍保持书籍外观；切回保留酒馆外观或关闭时恢复当前酒馆主题。',
          library: '像阅读 App 一样使用：底部切换书架、阅读与我的，聊天固定沉浸阅读；酒馆顶栏工具收在「我的」。切回其它方式时恢复原阅读模式。',
        }[appearanceSelect.value];
      },
      setEnabled(value) {
        const seq = ++toggleSeq;
        const next = Boolean(value);
        checkbox.checked = next;
        appearanceSelect.disabled = true;
        toggleChain = toggleChain.catch(() => {}).then(async () => {
          if (token !== epoch || seq !== toggleSeq || controller.signal.aborted) return;
          reader.state.enabled = next;
          if (next) {
            try {
              await reader.enable();
            } catch (error) {
              if (token !== epoch || seq !== toggleSeq) return;
              reader.disable(); reader.state.enabled = false; report(error);
            }
          } else {
            reader.disable();
          }
          if (token !== epoch || seq !== toggleSeq || controller.signal.aborted) return;
          host.save(reader.savedState()); checkbox.checked = reader.state.enabled; host.syncAppearance();
        });
        return toggleChain;
      },
    };
    reader = new Reader(host); checkbox.checked = reader.state.enabled; host.syncAppearance();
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
      element('label', { class: 'fq-manager-policy' }, [element('span', { text: '美化接管方式' }), appearanceSelect]),
      appearanceNote,
      element('p', { class: 'fq-manager-note', text: '通过顶栏书本图标调整阅读模式、字体与分享，无需导入美化。下方导入仅供需要独立酒馆主题的用户。' }),
      element('div', { class: 'fq-manager-import' }, [importButton]), importStatus,
      element('div', { class: 'fq-manager-footer', style: 'text-align: right' }, [element('small', { class: 'fq-manager-version', text: `v${RELEASE_VERSION}`, title: `构建 ${BUILD_VERSION}` })]),
    ]);
    const manager = element('div', { id: 'fq-extension-switch', class: 'inline-drawer' }, [
      element('style', { text: MANAGER_STYLES }), disclosure, managerDetails,
    ]);
    // 评估 ST 1.19.0+ MessageFormatter：该接口作用于 DOMPurify 前的 HTML 字符串，与纯 CSS 排版及渲染后文本划线偏移语义不一致，且关闭插件会残留标签；故不注入重复转换，仅在 CSS/交互层兼容第三方格式化节点。
    // 启动时不自动覆盖酒馆全局自定义 CSS 主题，避免关闭 Reader 后残留无作用域样式或影响其他插件；仍保留下方手动导入按钮。
    current = { reader, manager, controller };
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
    function changeAppearance(event) {
      const value = event.currentTarget.value;
      if (value === 'native') reader.setting('mode', 'native');
      else {
        reader.setting('appearancePolicy', value);
        if (reader.state.mode === 'native') reader.setting('mode', 'standard');
      }
    }
    appearanceSelect.addEventListener('change', changeAppearance, { signal: controller.signal });
    checkbox.addEventListener('change', () => host.setEnabled(checkbox.checked).catch(report), { signal: controller.signal });
    if (token !== epoch) return;
    try {
      if (reader.state.enabled) await reader.enable();
    } catch (error) {
      if (token === epoch) { reader.disable(); controller.abort(); manager.remove(); current = null; }
      throw error;
    }
  }
  function trackActivation(task) {
    const job = task.finally(() => { if (activation === job) activation = null; });
    activation = job;
    return job;
  }
  function onActivate() {
    // 缓存版本不同的入口仍共享同目录槽位，先同步卸载旧实例再接管。
    const previous = globalThis[lifecycleSlot];
    if (previous && previous !== api) previous.onHotUnload();
    globalThis[lifecycleSlot] = api;
    removePerfConsole ??= installPerfConsole();
    if (activation) return activation;
    if (current || pendingReady) return Promise.resolve();
    return trackActivation(activateNow(++epoch));
  }
  function onHotUnload() {
    epoch++;
    cancelReady();
    const instance = current;
    current = null; activation = null;
    if (globalThis[lifecycleSlot] === api) delete globalThis[lifecycleSlot];
    removePerfConsole?.(); removePerfConsole = null;
    if (!instance) return;
    instance.controller.abort();
    try { instance.reader.disable(); } finally { instance.manager.remove(); }
  }
  const api = { onActivate, onHotUnload, onUpdate: onActivate, onDisable: onHotUnload };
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
