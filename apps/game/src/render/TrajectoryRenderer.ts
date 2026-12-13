import type { World } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { fillSegment, strokePolyline } from './NeonStroke';
import type { Projection } from './Projection';

const TAU = Math.PI * 2;
const RING_SIDES = 16;
const ANCHOR_RADIUS = 25;

export class TrajectoryRenderer {
  private readonly ring = new Float64Array(RING_SIDES * 2);
  private readonly marker = new Float64Array(8);

  constructor(private readonly proj: Projection) {}

  draw(glow: Batch, core: Batch, world: World): void {
    const d = world.run;
    if (!d.dragActive) return;

    this.drawAnchor(glow, core, d.anchorX, d.anchorY, d.aiming);
    if (d.aiming && d.pathCount > 1) this.drawPath(glow, d);
  }

  private drawAnchor(
    glow: Batch,
    core: Batch,
    anchorXQ: number,
    anchorYQ: number,
    aiming: boolean,
  ): void {
    const ax = this.proj.toScreenX(anchorXQ);
    const ay = this.proj.toScreenY(anchorYQ);
    const rr = Math.max(6, this.proj.metersToPx(ANCHOR_RADIUS));

    for (let i = 0; i < RING_SIDES; i++) {
      const a = (i / RING_SIDES) * TAU;
      this.ring[i * 2] = ax + Math.cos(a) * rr;
      this.ring[i * 2 + 1] = ay + Math.sin(a) * rr;
    }

    strokePolyline(glow, core, this.ring, RING_SIDES, true, {
      r: aiming ? 0.0 : 0.55,
      g: aiming ? 0.953 : 0.6,
      b: aiming ? 1.0 : 0.65,
      width: 1.2,
      glowWidth: 6,
      glowAlpha: aiming ? 0.5 : 0.2,
      coreAlpha: aiming ? 0.8 : 0.3,
    });
  }

  private drawPath(glow: Batch, d: World['run']): void {
    const count = d.pathCount;

    for (let i = 0; i < count - 1; i++) {
      const t = i / (count - 1);
      // Затухание по мере удаления от персонажа (100% → 30% и ниже).
      const alpha = 0.7 * (1 - t) + 0.06;
      const width = 3.2 * (1 - t) + 0.8;

      fillSegment(
        glow,
        this.proj.toScreenX(d.pathX[i]),
        this.proj.toScreenY(d.pathY[i]),
        this.proj.toScreenX(d.pathX[i + 1]),
        this.proj.toScreenY(d.pathY[i + 1]),
        width,
        0.0,
        0.95,
        1.0,
        alpha,
      );
    }

    // Маркер конечной точки остановки.
    const ex = this.proj.toScreenX(d.pathX[count - 1]);
    const ey = this.proj.toScreenY(d.pathY[count - 1]);
    const s = 5;
    const m = this.marker;
    m[0] = ex; m[1] = ey - s;
    m[2] = ex + s; m[3] = ey;
    m[4] = ex; m[5] = ey + s;
    m[6] = ex - s; m[7] = ey;

    strokePolyline(glow, glow, m, 4, true, {
      r: 1.0,
      g: 1.0,
      b: 1.0,
      width: 1.6,
      glowWidth: 8,
      glowAlpha: 0.65,
      coreAlpha: 0.9,
    });
  }
}
