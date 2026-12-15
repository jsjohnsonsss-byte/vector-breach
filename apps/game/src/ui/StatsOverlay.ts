import type { World } from '@vb/sim';

/** Счётчики забега. Скрываются вне боя через data-hud. */
export class StatsOverlay {
  private readonly root: HTMLDivElement;
  private acc = 0;
  private last = '';

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.dataset.hud = 'run';
    this.root.style.cssText = [
      'position:fixed', 'top:calc(6px + env(safe-area-inset-top))',
      'left:50%', 'transform:translateX(-50%)',
      'padding:4px 10px', 'border:1px solid rgba(0,243,255,0.28)',
      'border-radius:6px', 'background:rgba(0,0,0,0.66)',
      'color:#BFEFF5', 'font:11px/1.35 ui-monospace,monospace',
      'letter-spacing:0.06em', 'white-space:pre-line',
      'text-align:center', 'z-index:9995', 'pointer-events:none',
      'display:none',
    ].join(';');

    host.appendChild(this.root);
  }

  update(world: World, dtMs: number): void {
    this.root.style.display = 'block';

    this.acc += dtMs;
    if (this.acc < 200) return;
    this.acc = 0;

    const d = world.run;

    let timer: string;
    if (d.sectorCleared) timer = 'ЗАЧИЩЕН';
    else if (d.compressing) timer = 'СЖАТИЕ';
    else {
      const total = Math.ceil(d.sectorTicks / 120);
      const m = Math.floor(total / 60);
      const s = total % 60;
      timer = `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    const boss = d.sectorIndex % 5 === 0 ? '  ·  БОСС' : '';
    const text =
      `СЕКТОР ${d.sectorIndex}${boss}  ·  ${timer}\n` +
      `ЦЕЛЬ ${d.sectorKills}/${d.sectorTargetKills}  ·  СЧЁТ ${d.score}  ·  ПАРИЙ ${d.parryCount}`;

    if (text === this.last) return;
    this.last = text;
    this.root.textContent = text;
  }
}
