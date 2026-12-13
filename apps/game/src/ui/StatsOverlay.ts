import type { World } from '@vb/sim';

/**
 * Счётчики забега: уничтожения, очки, парирования. Текст — только DOM,
 * чтобы не тащить в рендерер шрифтовой атлас ради трёх чисел.
 */
export class StatsOverlay {
  private readonly root: HTMLDivElement;
  private acc = 0;
  private last = '';

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed',
      'top:calc(6px + env(safe-area-inset-top))',
      'left:50%',
      'transform:translateX(-50%)',
      'padding:4px 10px',
      'border:1px solid rgba(0,243,255,0.28)',
      'border-radius:6px',
      'background:rgba(0,0,0,0.66)',
      'color:#BFEFF5',
      'font:11px/1.3 ui-monospace,monospace',
      'letter-spacing:0.06em',
      'white-space:nowrap',
      'z-index:9995',
      'pointer-events:none',
    ].join(';');

    host.appendChild(this.root);
  }

  update(world: World, dtMs: number): void {
    this.acc += dtMs;
    if (this.acc < 200) return;
    this.acc = 0;

    const d = world.run;
    const text = `УБИТО ${d.kills}  ·  СЧЁТ ${d.score}  ·  ПАРИРОВАНО ${d.parryCount}`;
    if (text === this.last) return;

    this.last = text;
    this.root.textContent = text;
  }
}
