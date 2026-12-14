import type { World } from '@vb/sim';
import { MODE_DEFS, contentRegistry, modeById } from '@vb/sim';

/**
 * Верхняя строка боя: сектор, таймер, цель и — главное для проверки
 * правок — название режима с его параметрами из реестра.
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
      'border:1px solid rgba(0,243,255,0.26)',
      'border-radius:6px',
      'background:rgba(0,0,0,0.66)',
      'color:#BFEFF5',
      'font:10px/1.4 ui-monospace,monospace',
      'letter-spacing:0.05em',
      'white-space:pre-line',
      'text-align:center',
      'z-index:9995',
      'pointer-events:none',
      'max-width:86vw',
    ].join(';');

    host.appendChild(this.root);
    void MODE_DEFS;
  }

  update(world: World, dtMs: number): void {
    this.acc += dtMs;
    if (this.acc < 200) return;
    this.acc = 0;

    const d = world.run;
    const def = modeById(d.mode);
    const p = contentRegistry.modeParams(d.mode);

    let timer: string;
    if (d.sectorCleared) timer = 'ЗАЧИЩЕН';
    else if (d.compressing) timer = 'СЖАТИЕ';
    else if (d.mode === 3) timer = 'ПОТОК';
    else {
      const total = Math.ceil(d.sectorTicks / 120);
      const m = Math.floor(total / 60);
      const s = total % 60;
      timer = `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    const boss = d.sectorIndex % 5 === 0 ? ' · БОСС' : '';
    const target = d.mode === 3 ? '—' : `${d.sectorKills}/${d.sectorTargetKills}`;

    const text =
      `${def.name}${boss}   ·   СЕКТОР ${d.sectorIndex}   ·   ${timer}\n` +
      `ЦЕЛЬ ${target}   ·   СЧЁТ ${d.score}   ·   ПАРИЙ ${d.parryCount}\n` +
      `ВОЛНА ${p.waveSize}/${p.maxAlive}   ·   ИНТ ${Math.round(p.spawnIntervalTicks / 12) / 10}с   ·   АГР ${Math.round((p.aggressionQ / 1024) * 100)}%`;

    if (text === this.last) return;
    this.last = text;
    this.root.textContent = text;
  }
}
