import type { World } from '@vb/sim';
import { CARD_DEFS } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline, fillSegment } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';
import { AURAS, CORES, SIGILS, getLooks, hueToRgb } from '../meta/looks';
import { getClanFx } from '../meta/clanFx';

const Q = 1024;
const MAX_PTS = 32;

const CLASS_RGB: Array<[number, number, number]> = [
  [0.0, 0.95, 1.0],
  [1.0, 0.0, 0.33],
  [0.71, 0.29, 1.0],
  [1.0, 0.47, 0.0],
];

/**
 * Шлейф рывка, ореол, сигил, ядро героя, орбитальные узлы карт и кольцо
 * синергии. Шлейф и ореол перекрашиваются надетым оформлением клана.
 */
export class ModAuraRenderer {
  private readonly ring = new Float64Array(MAX_PTS * 2);
  private readonly node = new Float64Array(8);
  private readonly poly = new Float64Array(24);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const baseR = (st.radius[p] / Q) * this.proj.scale;

    const looks = getLooks();
    const fx = getClanFx();
    const [lr, lg, lb] = hueToRgb(looks.hue);
    const alpha = (looks.alpha / 100) * (0.45 + 0.35 * pulse);
    const spin = performance.now() * 0.00055;

    this.drawTrail(world, px, py, baseR, fx.trailHue, pulse, glow, core);

    const auraHue = fx.auraHue >= 0 ? fx.auraHue : looks.hue;
    const [ar, ag, ab] = hueToRgb(auraHue);

    this.drawAura(px, py, baseR, looks.aura, ar, ag, ab, alpha, spin, glow, core);
    this.drawSigil(px, py, baseR, looks.sigil, lr, lg, lb, alpha, spin, glow, core);
    this.drawCore(px, py, baseR, looks.core, lr, lg, lb, alpha, spin, glow, core);
    this.drawCardNodes(world, px, py, baseR, glow, pulse);
    this.drawSynergyRing(world, px, py, baseR, glow, core, pulse);
  }

  /** Шлейф за рывком: три затухающих полосы в цвет оформления. */
  private drawTrail(
    world: World,
    px: number,
    py: number,
    baseR: number,
    hue: number,
    pulse: number,
    glow: Batch,
    core: Batch,
  ): void {
    const d = world.run;
    if (d.dashTicks <= 0) return;

    const total = Math.max(1, d.dashTotalTicks);
    const t = d.dashTicks / total;
    const dirX = d.dashDX / 1024;
    const dirY = d.dashDY / 1024;
    if (dirX === 0 && dirY === 0) return;

    const [r, g, b] = hue >= 0 ? hueToRgb(hue) : hueToRgb(getLooks().hue);
    const len = baseR * (2.0 + 2.8 * t);

    for (let k = 0; k < 3; k++) {
      const shrink = k * 0.22;
      const x1 = px - dirX * len * (1 - shrink);
      const y1 = py - dirY * len * (1 - shrink);
      const x0 = px - dirX * len * (0.22 + shrink);
      const y0 = py - dirY * len * (0.22 + shrink);

      const a = (0.42 - k * 0.12) * t * (0.7 + 0.3 * pulse);
      const w = baseR * (0.5 - k * 0.13);

      this.poly[0] = x0;
      this.poly[1] = y0;
      this.poly[2] = x1;
      this.poly[3] = y1;

      strokePolyline(glow, core, this.poly, 2, false, {
        r, g, b,
        width: w,
        glowWidth: w * 3.4,
        glowAlpha: a,
        coreAlpha: Math.min(1, a + 0.2),
      });
    }

    fillSegment(core, px, py, px - dirX * baseR * 0.9, py - dirY * baseR * 0.9, baseR * 0.4, r, g, b, 0.5 * t);
  }

  private drawAura(
    px: number,
    py: number,
    baseR: number,
    id: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    spin: number,
    glow: Batch,
    core: Batch,
  ): void {
    const def = AURAS[id];
    if (def === undefined || def.rings === 0) return;

    for (let k = 0; k < def.rings; k++) {
      const radius = baseR * (def.radiusMul / 100 + k * 0.12);
      const segs = def.dash > 0 ? def.dash : 20;
      const step = (Math.PI * 2) / segs;
      const phase = spin * (def.spin / 20) + k;

      if (def.dash > 0) {
        for (let i = 0; i < segs; i++) {
          const a0 = phase + i * step;
          const a1 = a0 + step * 0.55;
          this.ring[i * 2] = px + Math.cos(a0) * radius;
          this.ring[i * 2 + 1] = py + Math.sin(a0) * radius;
          this.ring[i * 2 + 2] = px + Math.cos(a1) * radius;
          this.ring[i * 2 + 3] = py + Math.sin(a1) * radius;
          const a = alpha * (1 - k * 0.15);
          strokePolyline(glow, core, this.ring, 2, false, {
            r, g, b,
            width: 1.1,
            glowWidth: 10,
            glowAlpha: a * 0.7,
            coreAlpha: Math.min(1, a + 0.2),
          });
        }
      } else {
        for (let i = 0; i < segs; i++) {
          const a = phase + (i / segs) * Math.PI * 2;
          this.ring[i * 2] = px + Math.cos(a) * radius;
          this.ring[i * 2 + 1] = py + Math.sin(a) * radius;
        }
        const a = alpha * (1 - k * 0.15);
        strokePolyline(glow, core, this.ring, segs, true, {
          r, g, b,
          width: 1.1,
          glowWidth: 11,
          glowAlpha: a * 0.65,
          coreAlpha: Math.min(1, a + 0.2),
        });
      }
    }
  }

  private drawSigil(
    px: number,
    py: number,
    baseR: number,
    id: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    spin: number,
    glow: Batch,
    core: Batch,
  ): void {
    const def = SIGILS[id];
    if (def === undefined || def.sides < 3 || def.layers === 0) return;

    const radius = baseR * (def.radiusMul / 100);

    for (let layer = 0; layer < def.layers; layer++) {
      const rot = spin + layer * (Math.PI / def.layers);
      const rr = radius * (1 - layer * 0.12);

      if (def.star) {
        const pts = def.sides;
        for (let i = 0; i < pts; i++) {
          const a = rot + (Math.PI * 2 * i) / pts - Math.PI / 2;
          this.poly[i * 2] = px + Math.cos(a) * rr;
          this.poly[i * 2 + 1] = py + Math.sin(a) * rr;
        }
        strokePolyline(glow, core, this.poly, pts, true, {
          r, g, b,
          width: 1.1,
          glowWidth: 12,
          glowAlpha: alpha * 0.75,
          coreAlpha: Math.min(1, alpha + 0.2),
        });
      } else {
        writeRegularPolygon(this.poly, px, py, rr, def.sides, rot);
        strokePolyline(glow, core, this.poly, def.sides, true, {
          r, g, b,
          width: 1.2,
          glowWidth: 12,
          glowAlpha: alpha * 0.8,
          coreAlpha: Math.min(1, alpha + 0.25),
        });
      }
    }
  }

  private drawCore(
    px: number,
    py: number,
    baseR: number,
    id: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    spin: number,
    glow: Batch,
    core: Batch,
  ): void {
    const def = CORES[id];
    if (def === undefined || def.shape === 0) return;

    const sz = Math.max(2, baseR * (def.sizeMul / 100));

    if (def.shape === 1) {
      fillSegment(core, px - sz, py, px + sz, py, 2.2, r, g, b, Math.min(1, alpha + 0.35));
      return;
    }

    if (def.shape === 2) {
      fillSegment(core, px - sz, py, px + sz, py, 1.8, r, g, b, Math.min(1, alpha + 0.3));
      fillSegment(core, px, py - sz, px, py + sz, 1.8, r, g, b, Math.min(1, alpha + 0.3));
      return;
    }

    if (def.shape === 3) {
      this.poly[0] = px; this.poly[1] = py - sz;
      this.poly[2] = px + sz; this.poly[3] = py;
      this.poly[4] = px; this.poly[5] = py + sz;
      this.poly[6] = px - sz; this.poly[7] = py;
      strokePolyline(glow, core, this.poly, 4, true, {
        r, g, b, width: 1.3, glowWidth: 10,
        glowAlpha: alpha * 0.7, coreAlpha: Math.min(1, alpha + 0.3),
      });
      return;
    }

    if (def.shape === 4) {
      for (let i = 0; i < 3; i++) {
        const a = spin + (Math.PI * 2 * i) / 3;
        const dx = px + Math.cos(a) * sz * 0.5;
        const dy = py + Math.sin(a) * sz * 0.5;
        fillSegment(core, dx - 1.6, dy, dx + 1.6, dy, 1.6, r, g, b, Math.min(1, alpha + 0.3));
      }
      return;
    }

    if (def.shape === 6 || def.shape === 7) {
      const sides = def.shape === 6 ? 6 : 8;
      for (let i = 0; i < sides; i++) {
        const a = spin + (Math.PI * 2 * i) / sides;
        const x1 = px + Math.cos(a) * sz * 0.45;
        const y1 = py + Math.sin(a) * sz * 0.45;
        const x0 = px + Math.cos(a) * sz;
        const y0 = py + Math.sin(a) * sz;
        fillSegment(core, x0, y0, x1, y1, 1.4, r, g, b, Math.min(1, alpha + 0.25));
      }
      return;
    }

    if (def.shape === 8) {
      for (let i = 0; i < 8; i++) {
        const a = spin + i * 0.5;
        const rr = sz * (0.2 + i * 0.1);
        const x = px + Math.cos(a) * rr;
        const y = py + Math.sin(a) * rr;
        fillSegment(core, x - 1.4, y, x + 1.4, y, 1.4, r, g, b, Math.min(1, alpha + 0.2));
      }
      return;
    }

    writeRegularPolygon(this.poly, px, py, sz, 5, spin);
    strokePolyline(glow, core, this.poly, 5, true, {
      r, g, b, width: 1.1, glowWidth: 9,
      glowAlpha: alpha * 0.6, coreAlpha: Math.min(1, alpha + 0.25),
    });
    const gsz = sz * 0.5;
    writeRegularPolygon(this.poly, px, py, gsz, 3, -spin);
    strokePolyline(glow, glow, this.poly, 3, true, {
      r, g, b, width: 0.9, glowWidth: 7,
      glowAlpha: alpha * 0.4, coreAlpha: alpha * 0.5,
    });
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
    const rr = baseR * 2.25;
    const spin = -world.tick * 0.02;

    for (let i = 0; i < SIDES; i++) {
      const a = spin + (i / SIDES) * Math.PI * 2;
      this.ring[i * 2] = px + Math.cos(a) * rr;
      this.ring[i * 2 + 1] = py + Math.sin(a) * rr;
    }

    strokePolyline(glow, core, this.ring, SIDES, true, {
      r: 1.0, g: 0.8, b: 0.3,
      width: 1.2, glowWidth: 14,
      glowAlpha: 0.2 + 0.16 * pulse,
      coreAlpha: 0.48,
    });
  }
}
