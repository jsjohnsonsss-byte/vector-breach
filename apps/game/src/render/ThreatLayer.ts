import type { World } from '@vb/sim';
import {
  BOSS5_RING_HALF_WIDTH_Q,
  KIND_PRISM,
  KIND_SHARD,
  KIND_WEAVER,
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
const Q = 1024;

/**
 * Слой угроз: прицелы, телеграфы, лазер Ткача и кольцо босса.
 * Рисуется поверх всех эффектов, ядро линий — ярко-белое.
 */
export class ThreatLayer {
  private readonly px = new Float64Array(PATH_CAP);
  private readonly py = new Float64Array(PATH_CAP);
  private readonly ring = new Float64Array(RING_SIDES * 2);
  private readonly bigRing = new Float64Array(48);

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

    this.drawWeaverLaser(world, glow, core, pulse);
    this.drawBossRing(world, glow, core, pulse);
  }

  /** Луч между двумя узлами Ткача. */
  private drawWeaverLaser(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    let a = -1;
    let b = -1;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (st.kind[i] !== KIND_WEAVER) continue;
      if (a < 0) a = i;
      else if (b < 0) {
        b = i;
        break;
      }
    }

    if (a < 0 || b < 0) return;

    const x0 = this.proj.toScreenX(st.x[a]);
    const y0 = this.proj.toScreenY(st.y[a]);
    const x1 = this.proj.toScreenX(st.x[b]);
    const y1 = this.proj.toScreenY(st.y[b]);

    const a2 = 0.45 + 0.4 * pulse;
    fillSegment(glow, x0, y0, x1, y1, 7, 1.0, 0.1, 0.3, a2 * 0.5);
    fillSegment(core, x0, y0, x1, y1, 1.8, 1.0, 0.45, 0.6, a2);
  }

  /** Расширяющееся кольцо босса. */
  private drawBossRing(world: World, glow: Batch, core: Batch, pulse: number): void {
    const q = world.run.bossRingQ;
    if (q <= 0) return;

    const cx = this.proj.toScreenX(world.arenaW >> 1);
    const cy = this.proj.toScreenY(world.arenaH >> 1);
    const r = this.proj.metersToPx(q / Q);
    const halfPx = Math.max(2, this.proj.metersToPx(BOSS5_RING_HALF_WIDTH_Q / Q));
    const SIDES = 40;

    for (let k = 0; k < SIDES; k++) {
      const ang = (k / SIDES) * Math.PI * 2;
      this.bigRing[k * 2] = cx + Math.cos(ang) * r;
      this.bigRing[k * 2 + 1] = cy + Math.sin(ang) * r;
    }

    const a = 0.5 + 0.35 * pulse;
    strokePolyline(glow, core, this.bigRing, SIDES, true, {
      r: 1.0,
      g: 0.18,
      b: 0.3,
      width: halfPx * 0.5,
      glowWidth: halfPx * 3,
      glowAlpha: a,
      coreAlpha: Math.min(1, a + 0.35),
    });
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
    const r = this.proj.metersToPx(st.radius[i] / Q) * (2.6 - 1.4 * charge);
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
