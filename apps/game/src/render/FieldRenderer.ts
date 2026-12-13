import type { World } from '@vb/sim';
import { FIELD_RADIUS_Q } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline } from './NeonStroke';

const Q = 1024;
const SIDES = 20;

/** Гравитационный след и чёрная дыра: размер и место дыры — из симуляции. */
export class FieldRenderer {
  private readonly ring = new Float64Array(SIDES * 2);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const d = world.run;

    if (d.gravTicks > 0) {
      const t = d.gravTicks / 240;
      this.circle(
        this.proj.toScreenX(d.gravX),
        this.proj.toScreenY(d.gravY),
        this.proj.metersToPx(FIELD_RADIUS_Q / Q),
      );
      strokePolyline(glow, core, this.ring, SIDES, true, {
        r: 0.6, g: 0.2, b: 1.0,
        width: 1.8, glowWidth: 16,
        glowAlpha: 0.35 * t, coreAlpha: 0.5 * t,
      });
    }

    if (d.holeTicks > 0 && d.holeRadiusQ > 0) {
      const hx = this.proj.toScreenX(d.holeX);
      const hy = this.proj.toScreenY(d.holeY);
      const corePx = this.proj.metersToPx(d.holeRadiusQ / Q);

      // Притяжение вдвое больше ядра.
      this.circle(hx, hy, corePx * 2);
      strokePolyline(glow, glow, this.ring, SIDES, true, {
        r: 0.45, g: 0.3, b: 1.0,
        width: 1.2, glowWidth: 8,
        glowAlpha: 0.16, coreAlpha: 0.22,
      });

      this.circle(hx, hy, corePx);
      strokePolyline(glow, core, this.ring, SIDES, true, {
        r: 0.85, g: 0.5, b: 1.0,
        width: 2.2, glowWidth: 18,
        glowAlpha: 0.4 + 0.3 * pulse, coreAlpha: 0.75,
      });
    }
  }

  private circle(cx: number, cy: number, r: number): void {
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      this.ring[k * 2] = cx + Math.cos(a) * r;
      this.ring[k * 2 + 1] = cy + Math.sin(a) * r;
    }
  }
}
