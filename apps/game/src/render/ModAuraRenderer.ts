import type { World } from '@vb/sim';
import { ANGLE_TURN } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { strokePolyline } from './NeonStroke';
import type { Projection } from './Projection';
import { getLooks, hueToRgb } from '../meta/looks';

const Q = 1024;
const TAU = Math.PI * 2;
const CIRCLE = 24;
const POLY = 12;

interface Tone {
  r: number;
  g: number;
  b: number;
}

/**
 * Визуал облика вокруг игрока. Теперь учитывает яркость и оттенок:
 * множитель k = alpha / 100, поэтому по умолчанию (15%) свечение
 * почти не перекрывает контур, и форма читается. hue == 0 — циан.
 */
export class ModAuraRenderer {
  private readonly buf = new Float64Array(CIRCLE * 2);

  constructor(private readonly proj: Projection) {}

  private tone(): Tone {
    const looks = getLooks();
    const rgb = looks.hue === 0 ? 0x00f3ff : hueToRgb(looks.hue);

    return {
      r: ((rgb >> 16) & 255) / 255,
      g: ((rgb >> 8) & 255) / 255,
      b: (rgb & 255) / 255,
    };
  }

  private brightness(): number {
    const looks = getLooks();
    const a = Number.isFinite(looks.alpha) ? looks.alpha : 15;
    return Math.max(0.15, Math.min(1, a / 100));
  }

  draw(world: World, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const looks = getLooks();
    const k = this.brightness();
    const c = this.tone();

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const r = (st.radius[p] / Q) * this.proj.scale;
    const t = world.tick / 120;

    this.aura(looks.aura, px, py, r, glow, core, pulse, t, c, k);
    this.sigil(looks.sigil, px, py, r, (st.angle[p] / ANGLE_TURN) * TAU, glow, core, pulse, c, k);
    this.core(looks.core, px, py, r, glow, core, pulse, c, k);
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
    c: Tone,
    k: number,
  ): void {
    if (id === 'none') return;

    if (id === 'pulse') {
      const rr = r * (1.46 + 0.08 * Math.sin(t * 2.2));
      this.ring(glow, core, cx, cy, rr, c, 1.6, (0.34 + 0.24 * Math.sin(t * 2.2)) * k, 0.75 * k);
      return;
    }

    if (id === 'ring') {
      this.ring(glow, core, cx, cy, r * 1.5, c, 1.2, (0.34 + 0.2 * pulse) * k, 0.62 * k);
      return;
    }

    if (id === 'double') {
      this.ring(glow, core, cx, cy, r * 1.42, c, 1.2, (0.32 + 0.18 * pulse) * k, 0.6 * k);
      this.ring(glow, core, cx, cy, r * 1.74, c, 1.0, (0.22 + 0.14 * pulse) * k, 0.42 * k);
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
          r: c.r, g: c.g, b: c.b,
          width: 1.4, glowWidth: 8,
          glowAlpha: (0.26 + 0.2 * pulse) * k,
          coreAlpha: 0.6 * k,
        });
      }
      return;
    }

    if (id === 'orbit') {
      for (let i = 0; i < 2; i++) {
        const a = t * 1.3 + i * Math.PI;
        const ox = cx + Math.cos(a) * r * 1.58;
        const oy = cy + Math.sin(a) * r * 1.58;
        this.diamond(glow, core, ox, oy, Math.max(2, r * 0.09), c, (0.55 + 0.3 * pulse) * k);
      }
      return;
    }

    if (id === 'helix') {
      for (let j = 0; j < 3; j++) {
        const a0 = t * 0.8 + j * (TAU / 3);
        this.arc(glow, core, cx, cy, r * 1.5, a0, a0 + Math.PI * 0.55, c, 1.4, (0.32 + 0.16 * pulse) * k);
      }
      return;
    }

    if (id === 'nebula') {
      for (let j = 0; j < 3; j++) {
        const rr = r * (1.24 + 0.1 * Math.sin(t + j));
        this.ring(glow, glow, cx, cy, rr, c, 3.5, (0.06 + 0.04 * pulse) * k, 0.08 * k);
      }
      return;
    }

    if (id === 'eclipse') {
      this.ring(glow, core, cx, cy, r * 1.72, c, 1.8, (0.5 + 0.3 * pulse) * k, 0.85 * k);
      this.ring(glow, core, cx, cy, r * 1.42, c, 1.0, (0.16 + 0.1 * pulse) * k, 0.32 * k);
      return;
    }

    if (id === 'corona') {
      this.crown(glow, core, cx, cy, r, pulse, c, k);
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
    c: Tone,
    k: number,
  ): void {
    if (id === 'none') return;

    const alpha = (0.34 + 0.22 * pulse) * k;

    if (id === 'star') {
      const rr = r * 1.16;
      const b = this.buf;

      for (let d = 0; d < 2; d++) {
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + d * Math.PI + (i * TAU) / 3 + angle * 0.2;
          b[i * 2] = cx + Math.cos(a) * rr;
          b[i * 2 + 1] = cy + Math.sin(a) * rr;
        }

        strokePolyline(glow, core, b, 3, true, {
          r: c.r, g: c.g, b: c.b,
          width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.62 * k,
        });
      }
      return;
    }

    if (id === 'twin') {
      this.poly(glow, core, cx, cy, r * 1.26, 5, -Math.PI / 2 + angle * 0.2, c, alpha);
      return;
    }

    if (id === 'diamond') {
      this.poly(glow, core, cx, cy, r * 1.28, 4, -Math.PI / 2 + angle * 0.15, c, alpha);
      return;
    }

    if (id === 'cross') {
      const L = r * 1.28;
      const b = this.buf;

      b[0] = cx - L;
      b[1] = cy;
      b[2] = cx + L;
      b[3] = cy;
      strokePolyline(glow, core, b, 2, false, {
        r: c.r, g: c.g, b: c.b,
        width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.6 * k,
      });

      b[0] = cx;
      b[1] = cy - L;
      b[2] = cx;
      b[3] = cy + L;
      strokePolyline(glow, core, b, 2, false, {
        r: c.r, g: c.g, b: c.b,
        width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.6 * k,
      });
      return;
    }

    if (id === 'arcs') {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        this.arc(glow, core, cx, cy, r * 1.36, a, a + 0.6, c, 1.2, alpha);
      }
      return;
    }

    if (id === 'prism') {
      this.poly(glow, core, cx, cy, r * 1.3, 3, -Math.PI / 2 + angle * 0.2, c, alpha);
      return;
    }

    if (id === 'void') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + angle * 0.2;
        this.arc(glow, core, cx, cy, r * 1.44, a, a + 0.36, c, 1.2, alpha * 0.9);
      }
      return;
    }

    if (id === 'crown') {
      this.poly(glow, core, cx, cy, r * 1.18, 6, -Math.PI / 2 + angle * 0.2, c, alpha);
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
    c: Tone,
    k: number,
  ): void {
    const alpha = (0.5 + 0.3 * pulse) * k;
    const rr = r * 0.34;

    if (id === 'dot') {
      this.dot(glow, core, cx, cy, Math.max(2, r * 0.16), c, alpha);
      return;
    }

    if (id === 'square') {
      this.poly(glow, core, cx, cy, rr * 0.92, 4, Math.PI / 4, c, alpha);
      return;
    }

    if (id === 'triangle') {
      this.poly(glow, core, cx, cy, rr, 3, -Math.PI / 2, c, alpha);
      return;
    }

    if (id === 'ring') {
      this.dot(glow, core, cx, cy, rr * 0.9, c, alpha);
      return;
    }

    if (id === 'cross') {
      const b = this.buf;

      b[0] = cx - rr;
      b[1] = cy;
      b[2] = cx + rr;
      b[3] = cy;
      strokePolyline(glow, core, b, 2, false, {
        r: c.r, g: c.g, b: c.b,
        width: 1.4, glowWidth: 8, glowAlpha: alpha * 0.7, coreAlpha: alpha,
      });

      b[0] = cx;
      b[1] = cy - rr;
      b[2] = cx;
      b[3] = cy + rr;
      strokePolyline(glow, core, b, 2, false, {
        r: c.r, g: c.g, b: c.b,
        width: 1.4, glowWidth: 8, glowAlpha: alpha * 0.7, coreAlpha: alpha,
      });
      return;
    }

    if (id === 'hex') {
      this.poly(glow, core, cx, cy, rr, 6, -Math.PI / 2, c, alpha);
    }
  }

  // — Корона —

  private crown(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    r: number,
    pulse: number,
    c: Tone,
    k: number,
  ): void {
    const w = r * 1.5;
    const h = r * 0.62;
    const x0 = cx - w / 2;
    const y0 = cy - r * 1.8;
    const b = this.buf;
    const a = (0.55 + 0.35 * pulse) * k;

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
      r: c.r, g: c.g, b: c.b,
      width: 1.6, glowWidth: 12, glowAlpha: a, coreAlpha: 0.9 * k,
    });

    this.diamond(glow, core, x0 + w * 0.5, y0 + h * 0.9, Math.max(2, h * 0.12), c, a);

    for (let i = 0; i < 3; i++) {
      this.dot(glow, core, x0 + w * (0.28 + i * 0.22), y0 + h * 0.24, Math.max(1.6, h * 0.09), c, a);
    }
  }

  // — Примитивы —

  private ring(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    radius: number,
    c: Tone,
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
      r: c.r, g: c.g, b: c.b,
      width, glowWidth: width * 5, glowAlpha, coreAlpha,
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
    c: Tone,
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
      r: c.r, g: c.g, b: c.b,
      width: 1.3, glowWidth: 8, glowAlpha: alpha, coreAlpha: 0.62 * alpha * 2,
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
    c: Tone,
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
      r: c.r, g: c.g, b: c.b,
      width, glowWidth: width * 5, glowAlpha: alpha, coreAlpha: 0.55 * alpha * 2,
    });
  }

  private diamond(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    size: number,
    c: Tone,
    alpha: number,
  ): void {
    this.poly(glow, core, cx, cy, size, 4, 0, c, alpha);
  }

  private dot(
    glow: Batch,
    core: Batch,
    cx: number,
    cy: number,
    size: number,
    c: Tone,
    alpha: number,
  ): void {
    this.ring(glow, core, cx, cy, Math.max(1.4, size), c, 1.2, alpha * 0.7, alpha);
  }
}
