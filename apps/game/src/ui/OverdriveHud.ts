import type { World } from '@vb/sim';

/**
 * Множитель Перегрева. Вне боя скрывается — при входе в хаб его
 * убирает HubScreen по атрибуту data-hud.
 */
export class OverdriveHud {
  private readonly root: HTMLDivElement;
  private readonly value: HTMLDivElement;
  private acc = 0;
  private lastQ = -1;

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.dataset.hud = 'run';
    this.root.style.cssText = [
      'position:fixed', 'right:calc(10px + env(safe-area-inset-right))',
      'bottom:22%', 'padding:5px 9px',
      'border:1px solid rgba(0,243,255,0.34)', 'border-radius:7px',
      'background:rgba(0,0,0,0.62)', 'text-align:right',
      'z-index:9995', 'pointer-events:none', 'display:none',
    ].join(';');

    const caption = document.createElement('div');
    caption.textContent = 'ПЕРЕГРЕВ';
    caption.style.cssText = [
      'font:8px/1 ui-monospace,monospace', 'letter-spacing:0.16em',
      'color:rgba(191,239,245,0.6)',
    ].join(';');

    this.value = document.createElement('div');
    this.value.textContent = 'x1.0';
    this.value.style.cssText = [
      'margin-top:3px', 'font:700 17px/1 ui-monospace,monospace',
      'letter-spacing:0.02em',
    ].join(';');

    this.root.appendChild(caption);
    this.root.appendChild(this.value);
    host.appendChild(this.root);
  }

  update(world: World, dtMs: number): void {
    this.root.style.display = 'block';

    this.acc += dtMs;
    if (this.acc < 100) return;
    this.acc = 0;

    const q = world.run.overdriveQ;
    if (q === this.lastQ) return;
    this.lastQ = q;

    const mult = q / 1024;
    this.value.textContent = `x${mult.toFixed(1)}`;

    const t = Math.min(1, Math.max(0, (mult - 1) / 7));
    const r = Math.round(255 * t * t);
    const g = Math.round(200 + 55 * t);
    const b = Math.round(220 + 35 * t);

    this.value.style.color = `rgb(${r},${g},${b})`;
    this.value.style.textShadow = `0 0 ${6 + 16 * t}px rgba(255,0,120,${0.25 + 0.5 * t})`;
  }
}
