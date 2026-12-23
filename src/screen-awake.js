/*
 * 作者：Selene海莉 | Discord: @beauty_co
 * 二改分享需注明原作者，禁止商用
 */

// 屏幕常亮只在 https 或 localhost 下可用，局域网 http 地址没有这个接口。
export const canKeepScreenAwake = () => typeof navigator.wakeLock?.request === 'function';

export class ScreenAwake {
  constructor(signal) {
    this.wanted = false; this.lock = null; this.pending = false;
    // 切到后台时浏览器会自行释放，回到前台需要重新申请。
    document.addEventListener('visibilitychange', () => this.update(), { signal });
  }
  set(wanted) {
    if (this.wanted === wanted) return;
    this.wanted = wanted;
    this.update();
  }
  async update() {
    if (!canKeepScreenAwake()) return;
    if (!this.wanted) {
      const lock = this.lock; this.lock = null;
      lock?.release().catch(() => {});
      return;
    }
    if (this.pending || (this.lock && !this.lock.released) || document.visibilityState !== 'visible') return;
    this.pending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      // 申请期间可能已经停止滚屏。
      if (this.wanted) this.lock = lock;
      else lock.release().catch(() => {});
    } catch { /* 省电模式等情况会被拒绝，不影响滚屏。 */ } finally { this.pending = false; }
  }
}
