import type { World } from '@vb/sim';
import type { FixedClock } from '../game/FixedClock';
import type { DeterminismReport } from './DeterminismCheck';

/** Живая телеметрия симуляции в правом верхнем углу. */
export class WorldPanel {
  private readonly pre: HTMLPreElement;
  private readonly detLine: string;
  private acc = 0;

  constructor(host: HTMLElement, det: DeterminismReport) {
    const box = document.createElement('div');
    box.style.cssText = [
      'position:fixed',
      'top:calc(6px + env(safe-area-inset-top))',
      'right:calc(6px + env(safe-area-inset-right))',
      'padding:6px 8px',
      'background:rgba(0,0,0,0.78)',
      'border:1px solid rgba(0,243,255,0.35)',
      'border-radius:6px',
      'color:#00F3FF',
      'font:11px/1.4 ui-monospace,monospace',
      'white-space:pre',
      'z-index:9996',
      'pointer-events:none',
    ].join(';');

    this.detLine = `DET ${det.ok ? 'OK' : 'FAIL'} ${det.ticks}t ${det.ms.toFixed(0)}ms
detHash ${det.hashA}`;

    this.pre = document.createElement('pre');
    this.pre.style.cssText = 'margin:0;font:inherit;color:inherit';
    this.pre.textContent = this.detLine;

    box.appendChild(this.pre);
    host.appendChild(box);
  }

  update(world: World, clock: FixedClock, dtMs: number): void {
    this.acc += dtMs;
    if (this.acc < 250) return;
    this.acc = 0;

    this.pre.textContent =
      `tick ${world.tick}  tps ${clock.measuredTps.toFixed(0)}
ent ${world.store.aliveCount}  drop ${clock.dropped}
hash ${world.hashHex()}
${this.detLine}`;
  }
}
