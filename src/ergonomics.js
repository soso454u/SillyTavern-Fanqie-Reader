/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export function resolveTapZone(clientX, clientY, rect, mode = "edge") {
  if (!rect || rect.width <= 0 || rect.height <= 0 || mode === "swipe-only") return "none";
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  if (x < 0 || x > 1 || y < 0 || y > 1) return "none";
  if (mode === "edge") {
    const zone = Math.min(0.08, 28 / rect.width);
    return x < zone ? "prev" : x > 1 - zone ? "next" : "none";
  }
  if (mode === "onehand-right") {
    if (x >= 0.32 && x <= 0.68 && y >= 0.32 && y <= 0.62) return "menu";
    return x < 0.22 || (y < 0.22 && x > 0.72) ? "prev" : "next";
  }
  if (mode === "onehand-left") {
    if (x >= 0.32 && x <= 0.68 && y >= 0.32 && y <= 0.62) return "menu";
    return x > 0.78 || (y < 0.22 && x < 0.28) ? "prev" : "next";
  }
  return "none";
}

export function extractCleanSelectionText(selection = window.getSelection?.()) {
  if (!selection || !selection.rangeCount || selection.isCollapsed) return "";
  const wrapper = document.createElement("div");
  for (let i = 0; i < selection.rangeCount; i++) wrapper.append(selection.getRangeAt(i).cloneContents());
  wrapper.querySelectorAll("think,details,style,script,.mes_reasoning,.reasoning_content,.fq-status-bar,[data-fq-ignore-copy='1']").forEach(node => node.remove());
  return String(wrapper.innerText || wrapper.textContent || "").split(String.fromCharCode(13)).join("").trim();
}

export async function copyCleanSelection(selection = window.getSelection?.(), onToast = () => {}) {
  const text = extractCleanSelectionText(selection);
  if (!text) { onToast("没有可复制的正文内容"); return false; }
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
    else {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
      document.body.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (!ok) throw new Error("copy failed");
    }
    onToast("已复制纯文本（" + text.length + " 字）");
    return true;
  } catch {
    onToast("复制失败，请检查剪贴板权限");
    return false;
  }
}

export function installDesktopShortcuts(reader = {}, signal = undefined) {
  const editable = target => target instanceof HTMLElement && (target.matches("input,textarea,select,[contenteditable='true']") || Boolean(target.closest("[contenteditable='true']")));
  const handler = event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || editable(event.target)) return;
    if (typeof reader.isActive === "function" && !reader.isActive()) return;
    let action = "";
    if (event.code === "ArrowLeft" || event.code === "PageUp") action = "prevPage";
    else if (event.code === "ArrowRight" || event.code === "PageDown") action = "nextPage";
    else if (event.code === "KeyT") action = "toggleToc";
    else if (event.code === "KeyS") action = "openShare";
    if (!action) return;
    event.preventDefault();
    reader[action]?.();
  };
  window.addEventListener("keydown", handler, signal ? { signal } : undefined);
  return () => window.removeEventListener("keydown", handler);
}
