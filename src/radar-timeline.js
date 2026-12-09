/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

function cleanSearchText(raw = "") {
  let text = String(raw ?? "");
  for (const tag of ["think", "details", "style", "script"]) {
    const open = "<" + tag, close = "</" + tag + ">";
    let start = text.toLowerCase().indexOf(open);
    while (start >= 0) {
      const endOpen = text.indexOf(">", start);
      const end = text.toLowerCase().indexOf(close, endOpen + 1);
      if (endOpen < 0) break;
      text = text.slice(0, start) + " " + (end < 0 ? "" : text.slice(end + close.length));
      start = text.toLowerCase().indexOf(open, start);
    }
  }
  let plain = "", inside = false;
  for (const char of text) {
    if (char === "<") { inside = true; continue; }
    if (char === ">") { inside = false; plain += " "; continue; }
    if (!inside) plain += char;
  }
  return plain.replaceAll("\n", " ").replaceAll("\t", " ").replaceAll("  ", " ").trim();
}

export function searchKeywordRadar(chat = [], query = "", maxHits = 80, contextChars = 34) {
  const needle = String(query || "").trim().toLowerCase();
  if (!needle || !Array.isArray(chat)) return [];
  const hits = [];
  for (let id = 0; id < chat.length; id++) {
    const item = chat[id];
    if (!item || item.is_system) continue;
    const text = cleanSearchText(item.mes || ""), lower = text.toLowerCase();
    let from = 0, count = 0;
    while (from < lower.length) {
      const at = lower.indexOf(needle, from);
      if (at < 0) break;
      const start = Math.max(0, at - contextChars), end = Math.min(text.length, at + needle.length + contextChars);
      hits.push({
        id,
        speaker: String(item.name || ""),
        before: (start ? "…" : "") + text.slice(start, at),
        match: text.slice(at, at + needle.length),
        after: text.slice(at + needle.length, end) + (end < text.length ? "…" : ""),
      });
      if (hits.length >= maxHits) return hits;
      from = at + Math.max(1, needle.length);
      if (++count >= 3) break;
    }
  }
  return hits;
}

export function buildVolumeGroups(chat = [], titles = {}, options = {}) {
  const groups = new Map(), currentId = Number(options.currentId ?? -1);
  for (let id = 0; id < chat.length; id++) {
    const item = chat[id];
    if (!item || item.is_system) continue;
    const meta = titles[String(id)] || titles[id] || {};
    const volume = String(meta.tag || "未分卷").trim() || "未分卷";
    if (!groups.has(volume)) groups.set(volume, []);
    groups.get(volume).push({
      id,
      title: String(meta.title || cleanSearchText(item.mes || "").slice(0, 32) || ("第 " + (id + 1) + " 章")),
      current: id === currentId,
    });
  }
  const fragment = document.createDocumentFragment();
  for (const [volume, chapters] of groups) {
    const details = document.createElement("details");
    details.className = "fq-volume-group";
    details.open = chapters.some(chapter => chapter.current);
    const summary = document.createElement("summary");
    summary.className = "fq-volume-summary";
    const name = document.createElement("span");
    name.className = "fq-volume-name";
    name.textContent = volume;
    const count = document.createElement("span");
    count.className = "fq-volume-count";
    count.textContent = chapters.length + " 章";
    summary.append(name, count);
    details.append(summary);
    const list = document.createElement("ul");
    list.className = "fq-volume-list";
    for (const chapter of chapters) {
      const item = document.createElement("li");
      item.className = "fq-volume-item" + (chapter.current ? " is-current" : "");
      const index = document.createElement("span");
      index.className = "fq-volume-idx";
      index.textContent = "#" + (chapter.id + 1);
      const title = document.createElement("span");
      title.className = "fq-volume-title";
      title.textContent = chapter.title;
      item.append(index, title);
      if (typeof options.onJump === "function") item.addEventListener("click", () => options.onJump(chapter.id));
      list.append(item);
    }
    details.append(list);
    fragment.append(details);
  }
  return fragment;
}

export function buildTimelineNodes(chat = [], record = {}, options = {}) {
  const titles = record?.titles || {};
  const bookmarks = Array.isArray(record?.bookmarks) ? record.bookmarks : [];
  const bookmarkMap = new Map();
  for (const item of bookmarks) {
    const id = Number(typeof item === "number" ? item : item?.mesId ?? item?.id);
    if (Number.isSafeInteger(id) && id >= 0) bookmarkMap.set(id, typeof item === "object" ? item : {});
  }
  const container = document.createElement("div");
  container.className = "fq-timeline";
  let count = 0;
  for (let id = 0; id < chat.length; id++) {
    const message = chat[id];
    if (!message || message.is_system) continue;
    const meta = titles[String(id)] || titles[id] || null;
    const bookmark = bookmarkMap.get(id) || null;
    if (!meta && !bookmark) continue;
    count++;
    const row = document.createElement("button");
    row.type = "button";
    row.className = "fq-timeline-node" + (bookmark ? " is-bookmark" : "");
    const dot = document.createElement("span");
    dot.className = "fq-timeline-dot";
    const body = document.createElement("span");
    body.className = "fq-timeline-body";
    const head = document.createElement("span");
    head.className = "fq-timeline-head";
    const title = document.createElement("span");
    title.className = "fq-timeline-title";
    title.textContent = String(meta?.title || bookmark?.label || ("第 " + (id + 1) + " 章"));
    head.append(title);
    if (meta?.tag) {
      const tag = document.createElement("span");
      tag.className = "fq-timeline-tag";
      tag.textContent = String(meta.tag);
      head.append(tag);
    }
    const detail = document.createElement("span");
    detail.className = "fq-timeline-meta";
    detail.textContent = "#" + (id + 1) + (message.send_date ? " · " + message.send_date : "");
    const excerpt = document.createElement("span");
    excerpt.className = "fq-timeline-excerpt";
    excerpt.textContent = String(bookmark?.note || cleanSearchText(message.mes || "").slice(0, 56));
    body.append(head, detail, excerpt);
    row.append(dot, body);
    if (typeof options.onJump === "function") row.addEventListener("click", () => options.onJump(id));
    container.append(row);
  }
  if (!count) {
    const empty = document.createElement("p");
    empty.className = "fq-timeline-empty";
    empty.textContent = "给章节添加卷标、标题或收藏后，这里会自动形成剧情时间线。";
    container.append(empty);
  }
  return container;
}

export function highlightTempKeyword(chatEl, mesId, keyword, durationMs = 4200) {
  const needle = String(keyword || "").trim().toLowerCase();
  if (!chatEl || !needle) return () => {};
  chatEl.querySelectorAll("mark[data-fq-search-hit='1']").forEach(mark => {
    mark.replaceWith(document.createTextNode(mark.textContent || ""));
    mark.parentNode?.normalize();
  });
  const message = chatEl.querySelector(".mes[mesid='" + String(Number(mesId)) + "']");
  const root = message?.querySelector(".mes_text");
  if (!root) return () => {};
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue?.toLowerCase().includes(needle) && !node.parentElement?.closest("script,style,think,details,textarea,code,pre")) nodes.push(node);
  }
  let first = null;
  for (const textNode of nodes) {
    const value = textNode.nodeValue || "", lower = value.toLowerCase();
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    while (cursor < value.length) {
      const at = lower.indexOf(needle, cursor);
      if (at < 0) { fragment.append(document.createTextNode(value.slice(cursor))); break; }
      if (at > cursor) fragment.append(document.createTextNode(value.slice(cursor, at)));
      const mark = document.createElement("mark");
      mark.dataset.fqSearchHit = "1";
      mark.textContent = value.slice(at, at + needle.length);
      fragment.append(mark);
      if (!first) first = mark;
      cursor = at + needle.length;
    }
    textNode.parentNode?.replaceChild(fragment, textNode);
  }
  first?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  let fadeTimer = 0, timer = 0, done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    clearTimeout(fadeTimer);
    root.querySelectorAll("mark[data-fq-search-hit='1']").forEach(mark => {
      mark.replaceWith(document.createTextNode(mark.textContent || ""));
      mark.parentNode?.normalize();
    });
  };
  timer = window.setTimeout(() => {
    root.querySelectorAll("mark[data-fq-search-hit='1']").forEach(mark => mark.classList.add("is-fading"));
    fadeTimer = window.setTimeout(cleanup, 360);
  }, Math.max(800, durationMs));
  return cleanup;
}
