/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const CINEMA_STRIP_PRESET = Object.freeze({
  key: "cinema-strip",
  label: "电影三格字幕条",
  defaults: { ratio: "portrait", palette: "night", align: "center", size: 24, leading: 1.55 },
});

function splitCinemaLines(text) {
  const source = String(text || "").split(String.fromCharCode(10)).map(line => line.trim()).filter(Boolean);
  const sentences = source.join(" ").split(/[。！？!?]/).map(line => line.trim()).filter(Boolean);
  const parts = sentences.length >= 3 ? sentences : source;
  while (parts.length < 3) parts.push(parts[parts.length - 1] || "");
  return parts.slice(0, 3);
}

export function renderCinemaStrip({ text = "", title = "", subtitle = "", bgImage = null, scale = 2, subtitleColor = "#f5d97e" } = {}) {
  const width = 900, frameWidth = width - 64, frameHeight = Math.round(frameWidth / 2.35);
  const gap = 22, top = 56, bottom = 76, lines = splitCinemaLines(text);
  const height = top + lines.length * frameHeight + (lines.length - 1) * gap + bottom;
  const canvas = document.createElement("canvas");
  const factor = Math.max(1, Math.min(2, Number(scale) || 2));
  canvas.width = Math.round(width * factor);
  canvas.height = Math.round(height * factor);
  const ctx = canvas.getContext("2d");
  ctx.scale(factor, factor);
  ctx.fillStyle = "#0e0f12";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,.48)";
  ctx.font = "500 14px sans-serif";
  ctx.fillText(title ? "SCENE · " + title : "CINEMASCOPE · 2.35:1", 34, 34);
  ctx.textAlign = "right";
  ctx.fillText("24 FPS · REC", width - 34, 34);
  ctx.textAlign = "left";
  lines.forEach((line, index) => {
    const x = 32, y = top + index * (frameHeight + gap);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, frameWidth, frameHeight);
    ctx.clip();
    if (bgImage && bgImage.width && bgImage.height) {
      const ratio = Math.max(frameWidth / bgImage.width, frameHeight * 1.45 / bgImage.height);
      const drawWidth = bgImage.width * ratio, drawHeight = bgImage.height * ratio;
      const shift = [0.15, 0.5, 0.85][index];
      ctx.filter = "brightness(.76) contrast(1.06) saturate(.92)";
      ctx.drawImage(bgImage, x + (frameWidth - drawWidth) / 2, y - Math.max(0, drawHeight - frameHeight) * shift, drawWidth, drawHeight);
      ctx.filter = "none";
    } else {
      const palette = [["#1c2430", "#31262c"], ["#231f2a", "#352b25"], ["#182228", "#2a2420"]][index];
      const gradient = ctx.createLinearGradient(x, y, x + frameWidth, y + frameHeight);
      gradient.addColorStop(0, palette[0]);
      gradient.addColorStop(1, palette[1]);
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, frameWidth, frameHeight);
    }
    const shade = ctx.createLinearGradient(0, y + frameHeight * 0.45, 0, y + frameHeight);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,.78)");
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, frameWidth, frameHeight);
    ctx.strokeStyle = "rgba(255,255,255,.16)";
    ctx.strokeRect(x + 0.5, y + 0.5, frameWidth - 1, frameHeight - 1);
    ctx.font = "500 24px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const caption = line.length > 34 ? line.slice(0, 33) + "…" : line;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,.72)";
    ctx.strokeText(caption, x + frameWidth / 2, y + frameHeight - 22, frameWidth - 64);
    ctx.fillStyle = subtitleColor;
    ctx.fillText(caption, x + frameWidth / 2, y + frameHeight - 22, frameWidth - 64);
    ctx.restore();
  });
  ctx.fillStyle = "rgba(255,255,255,.42)";
  ctx.font = "400 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(subtitle || "SELENE · FILM SUBTITLE STRIP", width / 2, height - 28);
  return canvas;
}
