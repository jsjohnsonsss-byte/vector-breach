import type { World } from '@vb/sim';
import { PULSE_COOLDOWN_TICKS, PULSE_RADIUS_Q, PULSE_TICKS } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline } from './NeonStroke';

const Q = 1024;
const RING_SIDES = 24;
const DASH_COUNT = 12;

/**
 * Кольцо импульса: расширяющийся циан при тапе; после — тусклое серое
 * пунктирное кольцо оставшейся перезарядки (Глава 2.5).
 */
export class PulseRenderer {
  private readonly ring = new Float64Array(RING_SIDES * 2);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch): void {
    const st = world.store;
    const d = world.run;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);

    if (d.pulseTicks > 0) {
      const t = 1 - d.pulseTicks / PULSE_TICKS;
      const r =
        this.proj.metersToPx(PULSE_RADIUS_Q / Q) * (0.55 + 0.45 * t);
      this.circle(px, py, r);
      const a = 0.85 * (1 - t);
      strokePolyline(glow, core, this.ring, RING_SIDES, true, {
        r: 0.0,
        g: 1.0,
        b: 1.0,
        width: 2.6,
        glowWidth: 16,
        glowAlpha: a * 0.8,
        coreAlpha: Math.min(1, a + 0.25),
      });
      return;
    }

    if (d.pulseCooldown > 0) {
      const frac = d.pulseCooldown / PULSE_COOLDOWN_TICKS;
      const r = Math.max(12, this.proj.metersToPx(st.radius[p] / Q) + 12);
      const span = (Math.PI * 2) / DASH_COUNT;
      const len = span * 0.45 * frac + 0.05;

      for (let k = 0; k < DASH_COUNT; k++) {
        const a0 = k * span + (1 - frac) * span;
        this.arc(px, py, r, a0, a0 + len);
        strokePolyline(glow, glow, this.ring, 2, false, {
          r: 0.55,
          g: 0.55,
          b: 0.6,
          width: 1.4,
          glowWidth: 4,
          glowAlpha: 0.16,
          coreAlpha: 0.3,
        });
      }
    }
  }

  private circle(cx: number, cy: number, r: number): void {
    for (let k = 0; k < RING_SIDES; k++) {
      const a = (k / RING_SIDES) * Math.PI * 2;
      this.ring[k * 2] = cx + Math.cos(a) * r;
      this.ring[k * 2 + 1] = cy + Math.sin(a) * r;
    }
  }

  private arc(cx: number, cy: number, r: number, a0: number, a1: number): void {
    this.ring[0] = cx + Math.cos(a0) * r;
    this.ring[1] = cy + Math.sin(a0) * r;
    this.ring[2] = cx + Math.cos(a1) * r;
    this.ring[3] = cy + Math.sin(a1) * r;
  }
}
