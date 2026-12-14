import type { World } from '@vb/sim';
import { CARD_DEFS } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline, fillSegment } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';
import { getLooks, hueToRgb } from '../meta/looks';

const Q = 1024;

const CLASS_RGB: Array<[number, number, number]> = [
  [0.0, 0.95, 1.0],
  [1.0, 0.0, 0.33],
  [0.71, 0.29, 1.0],
  [1.0, 0.47, 0.0],
];

/**
 * Аура прокачки и сигил внешнего вида:
 *  • орбитальные узлы по числу карт, цвет — класс карты;
 *  • внешнее кольцо при активной синергии;
 *  • сигил героя из настроек внешнего вида.
 */
export class ModAuraRenderer {
  private readonly ring = new Float64Array(48);
  private readonly node = new Float64Array(8);
  private readonly sigil = new Float64Array(24);
  private readonly spoke = new Float64Array(4);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    const d = world.run;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const baseR = (st.radius[p] / Q) * this.proj.scale * 1.25;

    this.drawSigil(px, py, baseR, glow, core, pulse);
    this.drawCardNodes(world, px, py, baseR, glow, pulse);
    this.drawSynergyRing(world, px, py, baseR, glow, core, pulse);

    void d;
  }

  /** Сигил героя: вращающийся контур вокруг фигуры. */
  private drawSigil(
    px: number,
    py: number,
    baseR: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const looks = getLooks();
    if (looks.sigil === 0) return;

    const [r, g, b] = hueToRgb(looks.hue);
    const alpha = (looks.alpha / 100) * (0.45 + 0.35 * pulse);
    const rr = baseR * 1.75;
    const spin = performance.now() * 0.0006;

    if (looks.sigil === 3) {
      // Звезда: два наложенных треугольника со сдвигом.
      const SIDES = 3;

      for (let layer = 0; layer < 2; layer++) {
        const rot = spin + layer * Math.PI;
        for (let i = 0; i < SIDES; i++) {
          const a = rot + (Math.PI * 2 * i) / SIDES - Math.PI / 2;
          this.sigil[i * 2] = px + Math.cos(a) * rr;
          this.sigil[i * 2 + 1] = py + Math.sin(a) * rr;
        }
        strokePolyline(glow, core, this.sigil, SIDES, true, {
          r, g, b,
          width: 1.1,
          glowWidth: 12,
          glowAlpha: alpha * 0.8,
          coreAlpha: Math.min(1, alpha + 0.25),
        });
      }
      return;
    }

    const sides = looks.sigil === 1 ? 3 : 6;
    writeRegularPolygon(this.sigil, px, py, rr, sides, spin);
    strokePolyline(glow, core, this.sigil, sides, true, {
      r, g, b,
      width: 1.2,
      glowWidth: 12,
      glowAlpha: alpha,
      coreAlpha: Math.min(1, alpha + 0.3),
    });

    if (looks.sigil === 2) {
      // Шесть коротких лучей наружу — «ядро».
      for (let i = 0; i < sides; i++) {
        const a = spin + (Math.PI * 2 * i) / sides;
        const x0 = px + Math.cos(a) * (rr + 3);
        const y0 = py + Math.sin(a) * (rr + 3);
        const x1 = px + Math.cos(a) * (rr + 9);
        const y1 = py + Math.sin(a) * (rr + 9);
        this.spoke[0] = x0; this.spoke[1] = y0;
        this.spoke[2] = x1; this.spoke[3] = y1;
        strokePolyline(glow, glow, this.spoke, 2, false, {
          r, g, b,
          width: 1,
          glowWidth: 6,
          glowAlpha: alpha * 0.6,
          coreAlpha: alpha * 0.5,
        });
      }
    }
  }

  private drawCardNodes(
    world: World,
    px: number,
    py: number,
    baseR: number,
    glow: Batch,
    pulse: number,
  ): void {
    const d = world.run;
    if (d.cardCount <= 0) return;

    const total = Math.min(8, d.cardCount);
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

      fillSegment(glow, nx - s, ny, nx + s, ny, 1.2, cr, cg, cb, 0.32);
      strokePolyline(glow, glow, n, 4, true, {
        r: lvl >= 3 ? 1 : cr,
        g: lvl >= 3 ? 0.85 : cg,
        b: lvl >= 3 ? 0.35 : cb,
        width: 1.3,
        glowWidth: 8,
        glowAlpha: 0.32 + 0.24 * pulse,
        coreAlpha: 0.9,
      });
    }
  }

  private drawSynergyRing(
    world: World,
    px: number,
    py: number,
    baseR: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const d = world.run;
    if (d.synergyMask === 0) return;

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
      glowAlpha: 0.2 + 0.16 * pulse,
      coreAlpha: 0.48,
    });
  }
}
