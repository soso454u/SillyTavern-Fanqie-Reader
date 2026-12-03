/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

import { element } from './ui.js';

// 只给原生菜单补分组导航；保留原节点、顺序、显隐和原点击处理。
export function installCompactMenus(signal) {
  const installed = new Map();
  const left = document.getElementById('leftSendForm');
  function attach(host) {
    if (!host) return;
    if (installed.has(host)) { installed.get(host).refresh(true); return; }
    const content = host.id === 'options' ? host.querySelector('.options-content') : host;
    if (!content) return;
    const selector = host.id === 'options' ? '.options-content > a' : ':scope > .extension_container > div, :scope > div:not(.extension_container)';
    const pager = element('nav', { class: 'fq-menu-pager', 'data-fq-menu-footer': '', 'aria-label': '菜单分组', hidden: '' });
    const prev = element('button', { type: 'button', text: '‹', 'aria-label': '上一组菜单' });
    const label = element('span', { role: 'status', 'aria-live': 'polite' });
    const next = element('button', { type: 'button', text: '›', 'aria-label': '下一组菜单' });
    pager.append(prev, label, next); host.append(pager);
    let page = 0, items = [], pageSize = 7, pages = 1;
    const marked = new Set();
    const originalPaged = host.getAttribute('data-fq-menu-paged');
    const originalRows = [host.style.getPropertyValue('--fq-menu-rows'), host.style.getPropertyPriority('--fq-menu-rows')];
    let appliedRows = '';
    const mark = (node, hidden) => {
      if (hidden) { node.setAttribute('data-fq-menu-hidden', ''); marked.add(node); }
      else if (marked.delete(node)) node.removeAttribute('data-fq-menu-hidden');
    };
    const open = () => getComputedStyle(host).display !== 'none';
    const nativeVisible = node => {
      for (let parent = node; parent && parent !== host; parent = parent.parentElement) {
        if (parent.hidden || getComputedStyle(parent).display === 'none') return false;
      }
      return true;
    };
    function showPage() {
      const visible = new Set(items.slice(page * pageSize, (page + 1) * pageSize));
      for (const node of items) mark(node, !visible.has(node));
      const children = [...content.children];
      for (const rule of content.querySelectorAll(':scope > hr')) {
        const index = children.indexOf(rule);
        const before = [...visible].some(node => children.indexOf(node) < index);
        const after = [...visible].some(node => children.indexOf(node) > index);
        mark(rule, !(before && after));
      }
      pager.hidden = pages <= 1; prev.disabled = page === 0; next.disabled = page === pages - 1;
      label.textContent = `${page + 1} / ${pages}`;
      if (pages > 1) host.setAttribute('data-fq-menu-paged', ''); else host.removeAttribute('data-fq-menu-paged');
      appliedRows = String(pageSize); host.style.setProperty('--fq-menu-rows', appliedRows);
      content.scrollTop = 0;
    }
    function refresh(reset = false) {
      for (const node of marked) node.removeAttribute('data-fq-menu-hidden');
      marked.clear();
      if (!pager.isConnected) host.append(pager);
      items = [...host.querySelectorAll(selector)].filter(nativeVisible);
      pages = Math.max(1, Math.ceil(items.length / 7));
      // 平衡最后一组数量，避免只剩一两项却占很高的空菜单。
      pageSize = Math.max(1, Math.ceil(items.length / pages));
      page = reset ? 0 : Math.min(page, pages - 1);
      showPage();
    }
    pager.addEventListener('click', event => {
      event.preventDefault(); event.stopPropagation();
      if (event.target.closest('button') === prev && page > 0) page--;
      else if (event.target.closest('button') === next && page < pages - 1) page++;
      else return;
      showPage();
    }, { signal });
    pager.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation();
      page = Math.max(0, Math.min(pages - 1, page + (event.key === 'ArrowRight' ? 1 : -1))); showPage();
    }, { signal });
    let wasOpen = open();
    const observer = new MutationObserver(records => {
      const isOpen = open(), opened = isOpen && !wasOpen; wasOpen = isOpen;
      const changed = records.some(record => !(record.type === 'attributes' && record.target === host) && !pager.contains(record.target) && !(record.type === 'childList' && [...record.addedNodes, ...record.removedNodes].every(node => node === pager)));
      // 先于原生 Popper 的定位任务更新分组，避免显隐项变化后菜单跳位。
      if ((opened || changed) && isOpen && !signal.aborted) refresh(opened);
    });
    refresh(true);
    observer.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    installed.set(host, { refresh, cleanup() {
      observer.disconnect(); pager.remove();
      for (const node of marked) node.removeAttribute('data-fq-menu-hidden');
      if (originalPaged === null) host.removeAttribute('data-fq-menu-paged'); else host.setAttribute('data-fq-menu-paged', originalPaged);
      if (host.style.getPropertyValue('--fq-menu-rows') === appliedRows) {
        if (originalRows[0]) host.style.setProperty('--fq-menu-rows', ...originalRows); else host.style.removeProperty('--fq-menu-rows');
      }
    } });
  }
  // 在原生点击处理和 Popper 定位之前准备短菜单，避免打开后再跳位置。
  left?.addEventListener('click', event => {
    const button = event.target.closest('#options_button, #extensionsMenuButton'); if (!button) return;
    for (const [host, entry] of installed) if (!host.isConnected) { entry.cleanup(); installed.delete(host); }
    attach(document.getElementById(button.id === 'options_button' ? 'options' : 'extensionsMenu'));
  }, { signal, capture: true });
  attach(document.getElementById('options')); attach(document.getElementById('extensionsMenu'));
  signal.addEventListener('abort', () => { for (const entry of installed.values()) entry.cleanup(); installed.clear(); }, { once: true });
}
