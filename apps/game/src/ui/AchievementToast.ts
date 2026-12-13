import type { UnlockedInfo } from '../meta/ProgressEngine';

/** Всплывающее уведомление о разблокированном достижении. */
export class AchievementToast {
  private readonly el: HTMLDivElement;
  private readonly queue: UnlockedInfo[] = [];
  private timer = 0;

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.style.cssText = [
      'position:fixed', 'left:12px', 'right:12px',
      'top:calc(12px + env(safe-area-inset-top))',
      'padding:11px 14px', 'border-radius:9px',
      'background:rgba(0,26,34,0.95)', 'border:1px solid rgba(0,243,255,0.6)',
      'color:#00F3FF', 'font:700 11px/1.35 ui-monospace,monospace',
      'letter-spacing:0.08em', 'text-align:center',
      'box-shadow:0 0 20px rgba(0,243,255,0.2)',
      'opacity:0', 'transition:opacity 200ms linear',
      'pointer-events:none', 'z-index:9996',
    ].join(';');
    host.appendChild(this.el);
  }

  push(list: UnlockedInfo[]): void {
    for (const item of list) this.queue.push(item);
  }

  tick(dtMs: number): void {
    if (this.timer > 0) {
      this.timer -= dtMs;
      if (this.timer <= 0) this.el.style.opacity = '0';
      return;
    }

    if (this.queue.length === 0) return;

    const next = this.queue.shift();
    if (next === undefined) return;

    const reward = next.rewardBits > 0 ? `   +${next.rewardBits} БИТ` : '';
    this.el.textContent = `ДОСТИЖЕНИЕ · ${next.title}${reward}`;
    this.el.style.opacity = '1';
    this.timer = 2600;
  }
}
