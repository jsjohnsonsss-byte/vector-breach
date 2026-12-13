import type { World } from '@vb/sim';
import {
  KIND_PRISM,
  KIND_SHARD,
  PRISM_AIM_TICKS,
  PRISM_STATE_AIM,
  SHARD_STATE_AIM,
  SHARD_STOP_DIST_Q,
  PATH_CAP,
  tracePath,
} from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { fillSegment, strokePolyline } from './NeonStroke';
import type { Projection } from './Projection';

const BEAM_LEN_Q = SHARD_STOP_DIST_Q * 5;
const RING_SIDES = 16;

/**
 * Слой угроз: вражеские лазерные прицелы, телеграфы атак и маркеры
 * опасности. По правилу Главы 1 рисуется поверх всех эффектов,
 * ядро линий — ярко-белое, ореол — красный.
 */
export class ThreatLayer {
  private readonly px = new Float64Array(PATH_CAP);
  private readonly py = new Float64Array(PATH_CAP);
  private readonly ring = new Float64Array(RING_SIDES * 2);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;

      if (st.kind[i] === KIND_SHARD && st.aiState[i] === SHARD_STATE_AIM) {
        this.drawBeam(world, i, glow, core, pulse);
        this.drawMarker(st.x[i], st.y[i], glow, core, pulse, 1.0, 0.15, 0.3);
        continue;
      }

      if (st.kind[i] === KIND_PRISM && st.aiState[i] === PRISM_STATE_AIM) {
        this.drawChargeRing(st, i, glow, core, pulse);
        this.drawMarker(st.x[i], st.y[i], glow, core, pulse, 0.75, 0.25, 1.0);
      }
    }
  }

  private drawBeam(
    world: World,
    i: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const st = world.store;

    const packed = tracePath(
      this.px,
      this.py,
      PATH_CAP,
      st.x[i],
      st.y[i],
      st.aimDX[i],
      st.aimDY[i],
      BEAM_LEN_Q,
      world.arenaW,
      world.arenaH,
      st.radius[i],
      0,
    );

    const count = packed >> 8;
    if (count < 2) return;

    const total = SHARD_STOP_DIST_Q;

    for (let k = 0; k < count - 1; k++) {
      const x0 = this.proj.toScreenX(this.px[k]);
      const y0 = this.proj.toScreenY(this.py[k]);
      const x1 = this.proj.toScreenX(this.px[k + 1]);
      const y1 = this.proj.toScreenY(this.py[k + 1]);

      const travelled = (k + 1) * 12 * 1024;
      const fade = travelled > total ? 0.12 : 0.9;
      const a = fade * (0.45 + 0.35 * pulse);

      fillSegment(glow, x0, y0, x1, y1, 5.0, 1.0, 0.1, 0.25, a * 0.55);
      fillSegment(core, x0, y0, x1, y1, 1.4, 1.0, 0.55, 0.62, a);
    }
  }

  /** Телеграф Призмы: сжимающееся кольцо перед выстрелом (1.0 с). */
  private drawChargeRing(
    st: World['store'],
    i: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const px = this.proj.toScreenX(st.x[i]);
    const py = this.proj.toScreenY(st.y[i]);

    const charge = 1 - st.aiTimer[i] / PRISM_AIM_TICKS;
    const r = this.proj.metersToPx(st.radius[i] / 1024) * (2.6 - 1.4 * charge);
    const a = (0.35 + 0.5 * charge) * (0.6 + 0.4 * pulse);

    for (let k = 0; k < RING_SIDES; k++) {
      const ang = (k / RING_SIDES) * Math.PI * 2;
      this.ring[k * 2] = px + Math.cos(ang) * r;
      this.ring[k * 2 + 1] = py + Math.sin(ang) * r;
    }

    strokePolyline(glow, core, this.ring, RING_SIDES, true, {
      r: 0.75,
      g: 0.25,
      b: 1.0,
      width: 1.8,
      glowWidth: 12,
      glowAlpha: a,
      coreAlpha: Math.min(1, a + 0.3),
    });
  }

  private drawMarker(
    xQ: number,
    yQ: number,
    glow: Batch,
    core: Batch,
    pulse: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const px = this.proj.toScreenX(xQ);
    const py = this.proj.toScreenY(yQ);
    const rad = 14 + 6 * pulse;

    for (let k = 0; k < RING_SIDES; k++) {
      const a = (k / RING_SIDES) * Math.PI * 2;
      this.ring[k * 2] = px + Math.cos(a) * rad;
      this.ring[k * 2 + 1] = py + Math.sin(a) * rad;
    }

    strokePolyline(glow, core, this.ring, RING_SIDES, true, {
      r,
      g,
      b,
      width: 1.6,
      glowWidth: 10,
      glowAlpha: 0.5 + 0.4 * pulse,
      coreAlpha: 0.9,
    });
  }
}
