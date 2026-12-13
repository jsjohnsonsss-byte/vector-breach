import type { World } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { fillSegment } from './NeonStroke';

const Q = 1024;
const SEGMENTS = 6;
const MAX_SEGMENTS = 4;

/** Ломаная одной дуги: SEGMENTS+1 точка. */
const path = new Float64Array((SEGMENTS + 1) * 2);

/**
 * «Дуговой разряд»: рваная молния от игрока к поражённым врагам.
 * Симуляция записывает отрезки в буфер, рендерер только рисует —
 * поэтому попадание видно, даже если враг далеко.
 */
export class ArcRenderer {
  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch): void {
    const d = world.run;
    if (d.arcTicks <= 0 || d.arcCount <= 0) return;

    const t = Math.min(1, d.arcTicks / 26);
    const count = Math.min(d.arcCount, MAX_SEGMENTS);

    for (let s = 0; s < count; s++) {
      const o = s * 4;
      const x0 = this.proj.toScreenX(d.arcSegments[o]);
      const y0 = this.proj.toScreenY(d.arcSegments[o + 1]);
      const x1 = this.proj.toScreenX(d.arcSegments[o + 2]);
      const y1 = this.proj.toScreenY(d.arcSegments[o + 3]);

      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      for (let i = 0; i <= SEGMENTS; i++) {
        const k = i / SEGMENTS;
        const jag = i === 0 || i === SEGMENTS ? 0 : (i % 2 === 0 ? 1 : -1) * 10 * t;
        path[i * 2] = x0 + dx * k + nx * jag;
        path[i * 2 + 1] = y0 + dy * k + ny * jag;
      }

      for (let i = 0; i < SEGMENTS; i++) {
        const ax = path[i * 2];
        const ay = path[i * 2 + 1];
        const bx = path[i * 2 + 2];
        const by = path[i * 2 + 3];

        fillSegment(glow, ax, ay, bx, by, 8, 0.5, 0.85, 1.0, 0.55 * t);
        fillSegment(core, ax, ay, bx, by, 2.2, 1.0, 1.0, 1.0, 0.95 * t);
      }
    }
  }
}
