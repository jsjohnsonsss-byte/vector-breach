import type { World } from '@vb/sim';
import { ANGLE_TURN } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { strokePolyline } from './NeonStroke';
import type { Projection } from './Projection';
import { getLooks } from '../meta/looks';

const Q = 1024;
const TAU = Math.PI * 2;
const CIRCLE = 24;
const POLY = 12;

const STROKE = { r: 0.55, g: 1.0, b: 1.0 };

/**
 * Визуал облика вокруг игрока: ореол, сигил и ядро читаются из looks.
 * Ничего не кэширует — смена облика в косметике видна сразу в бою.
 * Корона рисуется отдельным силуэтом с зубцами и самоцветами.
 */
export class ModAuraRenderer {
  private readonly buf = new Float64Array(CIRCLE * 2);

  constructor(private readonly proj: Projection) {}

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const looks = getLooks();
    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const r = (st.radius[p] / Q) * this.proj.scale;
    const t = world.tick / 120;

    this.aura(looks.aura, px, py, r, glow, core, pulse, t);
    this.sigil(looks.sigil, px, py, r, (st.angle[p] / ANGLE_TURN) * TAU, glow, core, pulse);
    this.core(looks.core, px, py, r, glow, core, pulse);
  }

  // — Ореол —

  private aura(
    id: string,
    cx: number,
    cy: number,
    r: number,
    glow: Batch,
    core: Batch,
    pulse: number,
    t: number,
  ): void {
    if (id === 'none') return;

    if (id === 'pulse') {
      const rr = r * (1.46 + 0.08 * Math.sin(t * 2.2));
      this.ring(glow, core, cx, cy, rr, 1.6, 0.34 + 0.24 * Math.sin(t * 2.2), 0.75);
      return;
    }

    if (id === 'ring') {
      this.ring(glow, core, cx, cy, r * 1.5, 1.2, 0.34 + 0.2 * pulse, 0.62);
      return;
    }

    if (id === 'double') {
      this.ring(glow, core, cx, cy, r * 1.42, 1.2, 0.32 + 0.18 * pulse, 0.6);
      this.ring(glow, core, cx, cy, r * 1.74, 1.0, 0.22 + 0.14 * pulse, 0.42);
      return;
    }

    if (id === 'spikes') {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + t * 0.2;
        const r0 = r * 1.28;
        const r1 = r * (i % 2 === 0 ? 1.62 : 1.44);

        const b = this.buf;
        b[0] = cx + Math.cos(a) * r0;
        b[1] = cy + Math.sin(a) * r0;
        b[2] = cx + Math.cos(a) * r1;
        b[3] = cy + Math.sin(a) * r1;

        strokePolyline(glow, core, b, 2, false, {
          ...STROKE, width: 1.4, glowWidth: 8, glowAlpha: 0.26 + 0.2 * pulse, coreAlpha: 0.6,
        });
      }
      return;
    }

    if (id === 'orbit') {
      for (let i = 0; i < 2; i++) {
        const a = t * 1.3 + i * Math.PI;
        const ox = cx + Math.cos(a) * r * 1.58;
        const oy = cy + Math.sin(a) * r * 1.58;
        const s = Math.max(2, r * 0.09);
        this.diamond(glow, core, ox, oy, s, 0.55 + 0.3 * pulse);
      }
      return;
    }

    if (id === 'helix') {
      for (let k = 0; k < 3; k++) {
        const a0 = t * 0.8 + k * (TAU / 3);
        this.arc(glow, core, cx, cy, r * 1.5, a0, a0 + Math.PI * 0.55, 1.4, 0.32 + 0.16 * pulse);
      }
      return;
    }

    if (id === 'nebula') {
      for (let k = 0; k < 3; k++) {
        const rr = r * (1.24 + 0.1 * Math.sin(t + k));
        this.ring(glow, glow, cx, cy, rr, 3.5, 0.06 + 0.04 * pulse, 0.08);
      }
      return;
    }

    if (id === 'eclipse') {
      this.ring(glow, core, cx, cy, r * 1.72, 1.8, 0.5 + 0.3 * pulse, 0.85);
      this.ring(glow, core, cx, cy, r * 1.42, 1.0, 0.16 + 0.1 * pulse, 0.32);
      return;
    }

    if (id === 'corona') {
      this.crown(glow, core, cx, cy, r, pulse);
    }
  }

  // — Сигил —

  private sigil(
    id: string,
    cx: number,
    cy: number,
    r: number,
    angle: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    if (id === 'none') return;

    const alpha = 0.34 + 0.22 * pulse;

    if (id === 'star') {
      const rr = r * 1.14;
      const b = this.buf;
      for (let d = 0; d < 2; d++) {
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + d * Math.PI + (i * TAU) / 3 + angle * 0.2;
          b[i * 2] = cx + Math.cos(a) * rr;
          b[i * 2 + 1] = cy + Math.sin(a) * rr;
        }
        strokePolyline(glow, core, b, 3, true, {
          ...STROKE, width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.62,
        });
      }
      return;
    }

    if (id === 'twin') {
      this.poly(glow, core, cx, cy, r * 1.24, 5, -Math.PI / 2 + angle * 0.2, alpha);
      return;
    }

    if (id === 'diamond') {
      this.poly(glow, core, cx, cy, r * 1.26, 4, -Math.PI / 2 + angle * 0.15, alpha);
      return;
    }

    if (id === 'cross') {
      const L = r * 1.28;
      const b = this.buf;
      b[0] = cx - L; b[1] = cy;
      b[2] = cx + L; b[3] = cy;
      strokePolyline(glow, core, b, 2, false, {
        ...STROKE, width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.6,
      });
      b[0] = cx; b[1] = cy - L;
      b[2] = cx; b[3] = cy + L;
      strokePolyline(glow, core, b, 2, false, {
        ...STROKE, width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.6,
      });
      return;
    }

    if (id === 'arcs') {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        this.arc(glow, core, cx, cy, r * 1.36, a, a + 0.6, 1.2, alpha);
      }
      return;
    }

    if (id === 'prism') {
      this.poly(glow, core, cx, cy, r * 1.3, 3, -Math.PI / 2 + angle * 0.2, alpha);
      return;
    }

    if (id === 'void') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + angle * 0.2;
        this.arc(glow, core, cx, cy, r * 1.44, a, a + 0.36, 1.2, alpha * 0.9);
      }
      return;
    }

    if (id === 'crown') {
      const rr = r * 1.16;
      this.poly(glow, core, cx, cy, rr, 6, -Math.PI / 2 + angle * 0.2, alpha);
    }
  }

  // — Ядро —

  private core(
    id: string,
    cx: number,
    cy: number,
    r: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const alpha = 0.5 + 0.3 * pulse;
    const rr = r * 0.34;

    if (id === 'dot') {
      this.ring(glow, core, cx, cy, Math.max(2, r * 0.16), 1.6, alpha * 0.7, alpha);
      return;
    }

    if (id === 'square') {
      this.poly(glow, core, cx, cy, rr * 0.92, 4, Math.PI / 4, alpha);
      return;
    }

    if (id === 'triangle') {
      this.poly(glow, core, cx, cy, rr, 3, -Math.PI / 2, alpha);
      return;
    }

    if (id === 'ring') {
      this.ring(glow, core, cx, cy, rr * 0.9, 1.4, alpha * 0.7, alpha);
      return;
    }

    if (id === 'cross') {
      const b = this.buf;
      b[0] = cx - rr; b[1] = cy;
      b[2] = cx + rr; b[3] = cy;
      strokePolyline(glow, core, b, 2, false, {
        ...STROKE, width: 1.4, glowWidth: 8, glowAlpha: alpha * 0.7, coreAlpha: alpha,
      });
      b[0] = cx; b[1] = cy - rr;
      b[2] = cx; b[3] = cy + rr;
      strokePolyline(glow, core, b, 2, false, {
        ...STROKE, width: 1.4, glowWidth: 8, glowAlpha: alpha * 0.7, coreAlpha: alpha,
      });
      return;
    }

    if (id === 'hex') {
      this.poly(glow, core, cx, cy, rr, 6, -Math.PI / 2, alpha);
    }
  }

  // — Корона —

  /** Корона: пять зубцов, лента и три самоцвета над фигурой. */
  private crown(glow: Batch, core: Batch, cx: number, cy: number, r: number, pulse: number): void {
    const w = r * 1.5;
    const h = r * 0.62;
    const x0 = cx - w / 2;
    const y0 = cy - r * 1.8;
    const b = this.buf;
    const a = 0.55 + 0.35 * pulse;

    const put = (i: number, x: number, y: number): void => {
      b[i * 2] = x;
      b[i * 2 + 1] = y;
    };

    put(0, x0, y0 + h);
    put(1, x0, y0 + h * 0.34);
    put(2, x0 + w * 0.14, y0 + h * 0.72);
    put(3, x0 + w * 0.28, y0);
    put(4, x0 + w * 0.41, y0 + h * 0.72);
    put(5, x0 + w * 0.5, y0 - h * 0.18);
    put(6, x0 + w * 0.59, y0 + h * 0.72);
    put(7, x0 + w * 0.72, y0);
    put(8, x0 + w * 0.86, y0 + h * 0.72);
    put(9, x0 + w, y0 + h * 0.34);
    put(10, x0 + w, y0 + h);

    strokePolyline(glow, core, b, 11, true, {
      ...STROKE, width: 1.6, glowWidth: 12, glowAlpha: a, coreAlpha: 0.9,
    });

    this.diamond(glow, core, x0 + w * 0.5, y0 + h * 0.9, Math.max(2, h * 0.12), a);

    for (let i = 0; i < 3; i++) {
      const gx = x0 + w * (0.28 + i * 0.22);
      const gy = y0 + h * 0.24;
      this.dot(glow, core, gx, gy, Math.max(1.6, h * 0.09), a);
    }
  }

  // — Примитивы —

  private ring(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    radius: number,
    width: number,
    glowAlpha: number,
    coreAlpha: number,
  ): void {
    const b = this.buf;
    const n = Math.min(CIRCLE, POLY * 2);

    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      b[i * 2] = cx + Math.cos(a) * radius;
      b[i * 2 + 1] = cy + Math.sin(a) * radius;
    }

    strokePolyline(glow, core, b, n, true, {
      ...STROKE, width, glowWidth: width * 5, glowAlpha, coreAlpha,
    });
  }

  private poly(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    radius: number,
    sides: number,
    rot: number,
    alpha: number,
  ): void {
    const b = this.buf;
    const n = Math.max(3, Math.min(POLY, sides));

    for (let i = 0; i < n; i++) {
      const a = rot + (i * TAU) / n;
      b[i * 2] = cx + Math.cos(a) * radius;
      b[i * 2 + 1] = cy + Math.sin(a) * radius;
    }

    strokePolyline(glow, core, b, n, true, {
      ...STROKE, width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.62,
    });
  }

  private arc(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    radius: number,
    from: number,
    to: number,
    width: number,
    alpha: number,
  ): void {
    const b = this.buf;
    const steps = 6;

    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      b[i * 2] = cx + Math.cos(a) * radius;
      b[i * 2 + 1] = cy + Math.sin(a) * radius;
    }

    strokePolyline(glow, core, b, steps + 1, false, {
      ...STROKE, width, glowWidth: width * 5, glowAlpha: alpha, coreAlpha: 0.55,
    });
  }

  private diamond(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    size: number,
    alpha: number,
  ): void {
    this.poly(glow, core, cx, cy, size, 4, 0, alpha);
  }

  private dot(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    size: number,
    alpha: number,
  ): void {
    this.ring(glow, core, cx, cy, Math.max(1.4, size), 1.2, alpha * 0.7, alpha);
  }
}
