import type { World } from '@vb/sim';
import {
  KIND_SHARD,
  SHARD_STATE_AIM,
  SHARD_STOP_DIST_Q,
  PATH_CAP,
  tracePath,
} from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { fillSegment, strokePolyline } from './NeonStroke';
import type { Projection } from './Projection';

const BEAM_LEN_Q = SHARD_STOP_DIST_Q * 5;

/**
 * Слой угроз: вражеские лазерные прицелы и маркеры опасности.
 * По правилу Главы 1 этот слой рисуется поверх всех эффектов,
 * ядро линий — кристально белое, ореол — красный.
 */
export class ThreatLayer {
  private readonly px = new Float64Array(PATH_CAP);
  private readonly py = new Float64Array(PATH_CAP);
  private readonly ring = new Float64Array(32);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (st.kind[i] !== KIND_SHARD) continue;
      if (st.aiState[i] !== SHARD_STATE_AIM) continue;

      this.drawBeam(world, i, glow, core, pulse);
      this.drawMarker(st.x[i], st.y[i], glow, core, pulse);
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

      // Ореол прицела.
      fillSegment(glow, x0, y0, x1, y1, 5.0, 1.0, 0.1, 0.25, a * 0.55);
      // Ярко-белое ядро — слой угроз читается поверх любого эффекта.
      fillSegment(core, x0, y0, x1, y1, 1.4, 1.0, 0.55, 0.62, a);
    }
  }

  private drawMarker(
    xQ: number,
    yQ: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const px = this.proj.toScreenX(xQ);
    const py = this.proj.toScreenY(yQ);
    const r = 14 + 6 * pulse;
    const SIDES = 16;

    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      this.ring[k * 2] = px + Math.cos(a) * r;
      this.ring[k * 2 + 1] = py + Math.sin(a) * r;
    }

    strokePolyline(glow, core, this.ring, SIDES, true, {
      r: 1.0,
      g: 0.15,
      b: 0.3,
      width: 1.6,
      glowWidth: 10,
      glowAlpha: 0.5 + 0.4 * pulse,
      coreAlpha: 0.9,
    });
  }
}
