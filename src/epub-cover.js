/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export async function generateEpubCoverBytes({ title = "未命名故事", author = "", colors = {} } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const paper = colors.paper || "#f3ead9";
  const ink = colors.ink || "#2f2b24";
  const accent = colors.accent || "#a4432e";
  const muted = colors.muted || "#6f6659";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 900, 1350);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.14;
  ctx.fillRect(0, 0, 42, 1350);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 72, 756, 1206);
  ctx.strokeRect(86, 86, 728, 1178);
  ctx.textAlign = "center";
  ctx.fillStyle = muted;
  ctx.font = "500 22px sans-serif";
  ctx.fillText("SELENE · EDITION", 450, 168);
  ctx.beginPath();
  ctx.moveTo(408, 212);
  ctx.lineTo(492, 212);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.font = "600 66px serif";
  const lines = [];
  let current = "";
  for (const char of String(title || "未命名故事")) {
    if (ctx.measureText(current + char).width > 660 && current) {
      lines.push(current);
      current = char;
      if (lines.length >= 3) break;
    } else current += char;
  }
  if (current && lines.length < 3) lines.push(current);
  let y = 470 - (lines.length - 1) * 42;
  for (const line of lines) { ctx.fillText(line, 450, y); y += 96; }
  ctx.fillStyle = accent;
  ctx.font = "400 26px serif";
  ctx.fillText("书籍模式精排典藏版", 450, y + 36);
  if (author) {
    ctx.fillStyle = muted;
    ctx.font = "400 28px sans-serif";
    ctx.fillText(String(author).slice(0, 40) + " · 著", 450, 1140);
  }
  ctx.fillStyle = muted;
  ctx.font = "400 20px sans-serif";
  ctx.fillText(new Date().toISOString().slice(0, 10), 450, 1210);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

export function injectEpubCover({ files, manifest, spine, coverBytes, title = "封面" }) {
  if (!coverBytes?.length) return "";
  files.push({ name: "OEBPS/cover.jpg", data: coverBytes });
  const safeTitle = String(title).split("<").join("").split(">").join("").split("&").join("");
  const nl = String.fromCharCode(10);
  files.push({
    name: "OEBPS/cover.xhtml",
    data: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" + nl +
      "<!DOCTYPE html>" + nl +
      "<html xmlns=\"http://www.w3.org/1999/xhtml\" xml:lang=\"zh-CN\"><head><meta charset=\"utf-8\"/><title>" +
      safeTitle + "</title><style>html,body{margin:0;padding:0;height:100%;background:#000}img{display:block;width:100%;height:100%;object-fit:contain}</style></head><body><img src=\"cover.jpg\" alt=\"cover\"/></body></html>",
  });
  manifest.unshift(
    "<item id=\"cover-image\" href=\"cover.jpg\" media-type=\"image/jpeg\" properties=\"cover-image\"/>",
    "<item id=\"cover-page\" href=\"cover.xhtml\" media-type=\"application/xhtml+xml\"/>"
  );
  spine.unshift("<itemref idref=\"cover-page\" linear=\"yes\"/>");
  return "<meta name=\"cover\" content=\"cover-image\"/>";
}
