import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';

const TAU = Math.PI * 2;
const SIDES = 5;

/** Призрак соперника: полупрозрачный пунктирный пятиугольник. */
export class GhostRenderer {
  private readonly pts = new Float64Array(SIDES * 2);

  constructor(private readonly proj: Projection) {}

  draw(xQ: number, yQ: number, angleQ: number, glow: Batch, core: Batch, pulse: number): void {
    const px = this.proj.toScreenX(xQ);
    const py = this.proj.toScreenY(yQ);
    const rot = (angleQ / 368640) * TAU;
    const r = this.proj.metersToPx(24);

    writeRegularPolygon(this.pts, px, py, r, SIDES, rot);

    strokePolyline(glow, core, this.pts, SIDES, true, {
      r: 1.0,
      g: 0.72,
      b: 0.2,
      width: 1.4,
      glowWidth: 10,
      glowAlpha: 0.18 + 0.12 * pulse,
      coreAlpha: 0.4,
    });
  }
}
