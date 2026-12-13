import type { World } from '@vb/sim';
import { ANGLE_TURN } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline, fillSegment } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';

const Q = 1024;

/**
 * Диегетический HUD: заряды рывка — вращающиеся узлы внутри контура
 * персонажа, шкала здоровья — уже сама фигура. Никаких текстовых шкал.
 */
export class HudRenderer {
  private readonly node = new Float64Array(8);

  constructor(private readonly proj: Projection) {}

  drawCharges(world: World, glow: Batch, pulse: number): void {
    const st = world.store;
    const d = world.run;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const baseR = (st.radius[p] / Q) * this.proj.scale;
    const orbit = baseR * 0.55;

    const total = d.maxCharges;
    const spinning = (world.tick * 0.02) % (Math.PI * 2);

    for (let k = 0; k < total; k++) {
      const a = spinning + (k / total) * Math.PI * 2;
      const nx = px + Math.cos(a) * orbit;
      const ny = py + Math.sin(a) * orbit;

      const active = k < d.charges;
      const s = active ? 3.6 : 2.0;

      // Ромб-узел: четыре точки.
      const n = this.node;
      n[0] = nx; n[1] = ny - s;
      n[2] = nx + s; n[3] = ny;
      n[4] = nx; n[5] = ny + s;
      n[6] = nx - s; n[7] = ny;

      fillSegment(glow, nx - s, ny, nx + s, ny, 1.2, 0, 0.95, 1, active ? 0.5 : 0.14);
      strokePolyline(glow, glow, n, 4, true, {
        r: active ? 0.4 : 0.35,
        g: active ? 1 : 0.4,
        b: 1,
        width: active ? 1.4 : 1,
        glowWidth: active ? 8 : 4,
        glowAlpha: active ? 0.5 + 0.4 * pulse : 0.12,
        coreAlpha: active ? 0.95 : 0.25,
      });
    }
  }
}
