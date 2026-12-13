import type { World } from '@vb/sim';
import { CARD_DEFS } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline, fillSegment } from './NeonStroke';

const Q = 1024;

const CLASS_RGB: Array<[number, number, number]> = [
  [0.0, 0.95, 1.0],
  [1.0, 0.0, 0.33],
  [0.71, 0.29, 1.0],
  [1.0, 0.47, 0.0],
];

/**
 * Визуальный отклик прокачки: чем больше карт, тем больше орбитальных
 * узлов вокруг героя; синергия добавляет вращающееся внешнее кольцо;
 * карты третьего уровня дают золотое ядро.
 */
export class ModAuraRenderer {
  private readonly ring = new Float64Array(48);
  private readonly node = new Float64Array(8);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    const d = world.run;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const baseR = (st.radius[p] / Q) * this.proj.scale * 1.25;

    // Орбитальные узлы по числу карт.
    const cards = d.cardCount;
    if (cards > 0) {
      const total = Math.min(8, cards);
      const spin = world.tick * 0.045;

      for (let i = 0; i < total; i++) {
        const a = spin + (i / total) * Math.PI * 2;
        const nx = px + Math.cos(a) * baseR * 1.55;
        const ny = py + Math.sin(a) * baseR * 1.55;

        let cls = 0;
        let lvl = 1;
        let found = 0;

        for (let c = 0; c < CARD_DEFS.length; c++) {
          if (d.cardLevels[c] <= 0) continue;
          if (found === i) {
            cls = CARD_DEFS[c].cls;
            lvl = d.cardLevels[c];
            break;
          }
          found++;
        }

        const [cr, cg, cb] = CLASS_RGB[cls] ?? CLASS_RGB[0];
        const s = lvl >= 3 ? 4.2 : lvl === 2 ? 3.4 : 2.8;

        const n = this.node;
        n[0] = nx; n[1] = ny - s;
        n[2] = nx + s; n[3] = ny;
        n[4] = nx; n[5] = ny + s;
        n[6] = nx - s; n[7] = ny;

        fillSegment(glow, nx - s, ny, nx + s, ny, 1.2, cr, cg, cb, 0.35);
        strokePolyline(glow, glow, n, 4, true, {
          r: lvl >= 3 ? 1 : cr,
          g: lvl >= 3 ? 0.85 : cg,
          b: lvl >= 3 ? 0.35 : cb,
          width: 1.3,
          glowWidth: 8,
          glowAlpha: 0.35 + 0.25 * pulse,
          coreAlpha: 0.9,
        });
      }
    }

    // Синергия: вращающееся внешнее кольцо из пунктира.
    if (d.synergyMask !== 0) {
      const SIDES = 24;
      const rr = baseR * 2.1;
      const spin = -world.tick * 0.02;

      for (let i = 0; i < SIDES; i++) {
        const a = spin + (i / SIDES) * Math.PI * 2;
        this.ring[i * 2] = px + Math.cos(a) * rr;
        this.ring[i * 2 + 1] = py + Math.sin(a) * rr;
      }

      strokePolyline(glow, core, this.ring, SIDES, true, {
        r: 1.0,
        g: 0.8,
        b: 0.3,
        width: 1.2,
        glowWidth: 14,
        glowAlpha: 0.22 + 0.18 * pulse,
        coreAlpha: 0.5,
      });
    }
  }
}
