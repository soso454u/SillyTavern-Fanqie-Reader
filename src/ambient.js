/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

export const AMBIENT_PRESETS = Object.freeze({
  off: "关闭", rain: "窗外细雨", fireplace: "壁炉暖声", nightwind: "深夜微风", cafe: "咖啡馆白噪音",
});

export class AmbientSoundEngine {
  constructor(onState = () => {}) {
    this.onState = onState;
    this.context = null;
    this.master = null;
    this.nodes = [];
    this.activePreset = "off";
    this.stopTimer = 0;
    this.fadeTimer = 0;
  }
  ensure() {
    if (this.context) return this.context;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error("当前浏览器不支持环境音。");
    this.context = new Audio();
    this.master = this.context.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.context.destination);
    return this.context;
  }
  clearTimer() { clearTimeout(this.stopTimer); this.stopTimer = 0; }
  setTimer(minutes) {
    this.clearTimer();
    const n = Number(minutes);
    if (Number.isFinite(n) && n > 0) this.stopTimer = window.setTimeout(() => { this.stopTimer = 0; this.stop(); }, Math.min(240, n) * 60000);
  }
  setVolume(value) {
    const n = Number(value), volume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.25;
    if (this.context && this.master) this.master.gain.setTargetAtTime(volume * 0.32, this.context.currentTime, 0.18);
  }
  clearNodes() {
    for (const node of this.nodes) {
      try { node.stop?.(); } catch {}
      try { node.disconnect?.(); } catch {}
    }
    this.nodes = [];
  }
  play(preset, volume = 0.25, minutes = 0) {
    if (!Object.hasOwn(AMBIENT_PRESETS, preset) || preset === "off") { this.stop(); return; }
    try {
      const context = this.ensure();
      if (context.state === "suspended") context.resume().catch(() => {});
      this.setTimer(minutes);
      if (this.activePreset === preset) { this.setVolume(volume); return; }
      clearTimeout(this.fadeTimer);
      this.clearNodes();
      this.activePreset = preset;
      const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const data = buffer.getChannelData(0);
      let p0 = 0, p1 = 0, p2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        p0 = 0.99765 * p0 + white * 0.099046;
        p1 = 0.963 * p1 + white * 0.296516;
        p2 = 0.57 * p2 + white * 1.05269;
        data[i] = preset === "nightwind" ? (p0 + p1 + p2 + white * 0.1848) * 0.08 : white * 0.13;
      }
      const source = context.createBufferSource(); source.buffer = buffer; source.loop = true;
      const filter = context.createBiquadFilter(); filter.type = preset === "rain" ? "bandpass" : "lowpass";
      filter.frequency.value = ({ rain: 950, fireplace: 520, nightwind: 420, cafe: 1450 })[preset] || 900;
      const gain = context.createGain(); gain.gain.value = ({ rain: 0.72, fireplace: 0.46, nightwind: 0.6, cafe: 0.35 })[preset] || 0.5;
      source.connect(filter); filter.connect(gain); gain.connect(this.master); source.start();
      this.nodes.push(source, filter, gain);
      this.setVolume(volume);
      this.onState("已开启：" + AMBIENT_PRESETS[preset]);
    } catch (error) { this.stop(); this.onState(error?.message || "环境音启动失败。"); }
  }
  stop() {
    this.clearTimer();
    if (this.activePreset === "off" && !this.nodes.length) return;
    this.activePreset = "off";
    if (this.context && this.master) this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.12);
    clearTimeout(this.fadeTimer);
    this.fadeTimer = window.setTimeout(() => { this.fadeTimer = 0; if (this.activePreset === "off") this.clearNodes(); }, 420);
    this.onState("环境音已关闭。");
  }
  destroy() {
    this.clearTimer(); clearTimeout(this.fadeTimer); this.fadeTimer = 0;
    this.clearNodes(); this.activePreset = "off";
    try { this.context?.close?.(); } catch {}
    this.context = null; this.master = null;
  }
  dispose() { this.destroy(); }
}
