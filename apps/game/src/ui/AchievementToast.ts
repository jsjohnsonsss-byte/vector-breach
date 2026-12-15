import type { AchNotice } from '../meta/ProgressEngine';

const SHOW_MS = 3600;
const MAX_QUEUE = 6;

/**
 * Очередь всплывашек о достижениях: показывает по одной, не перекрывая
 * друг друга. Новые записи сверх лимита теряются — приоритет у первых.
 */
export class AchievementToast {
  private readonly root: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly reward: HTMLDivElement;
  private queue: AchNotice[] = [];
  private timer = 0;

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'left:50%', 'transform:translateX(-50%)',
      'top:calc(10px + env(safe-area-inset-top))',
      'display:none', 'flex-direction:column', 'align-items:center',
      'gap:2px', 'padding:9px 16px', 'border-radius:10px',
      'border:1px solid rgba(255,179,0,0.7)',
      'background:rgba(20,12,0,0.92)',
      'box-shadow:0 0 26px rgba(255,179,0,0.18)',
      'pointer-events:none', 'z-index:9997',
      'font-family:ui-monospace,monospace', 'text-align:center',
    ].join(';');

    const caption = document.createElement('div');
    caption.textContent = 'ДОСТИЖЕНИЕ';
    caption.style.cssText = [
      'color:rgba(255,179,0,0.6)',
      'font:700 7px/1 ui-monospace,monospace', 'letter-spacing:0.26em',
    ].join(';');

    this.title = document.createElement('div');
    this.title.style.cssText = [
      'color:#FFB300', 'font:700 11px/1.3 ui-monospace,monospace',
      'letter-spacing:0.08em',
    ].join(';');

    this.reward = document.createElement('div');
    this.reward.style.cssText = [
      'color:rgba(0,255,156,0.8)',
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.08em',
    ].join(';');

    this.root.appendChild(caption);
    this.root.appendChild(this.title);
    this.root.appendChild(this.reward);
    host.appendChild(this.root);
  }

  push(notices: AchNotice[]): void {
    for (const n of notices) {
      if (this.queue.length >= MAX_QUEUE) break;
      this.queue.push(n);
    }

    if (this.timer <= 0) this.next();
  }

  private next(): void {
    const n = this.queue.shift();

    if (n === undefined) {
      this.timer = 0;
      this.root.style.display = 'none';
      return;
    }

    this.title.textContent = n.title;
    this.reward.textContent = `+${n.reward} БИТ`;
    this.root.style.display = 'flex';
    this.timer = SHOW_MS;
  }

  tick(dtMs: number): void {
    if (this.timer <= 0) return;

    this.timer -= dtMs;
    if (this.timer > 0) return;

    this.next();
  }
}
