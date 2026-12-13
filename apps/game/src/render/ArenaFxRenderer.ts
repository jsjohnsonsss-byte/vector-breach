import type { World } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { fillSegment, strokePolyline } from './NeonStroke';

const Q = 1024;
const CORNER = 8;

/**
 * Живая арена: энергия бежит по рамке, по углам — узлы, барьеры
 * дышат и сканируются, ловушки пульсируют с вращением.
 */
export class ArenaFxRenderer {
  private readonly seg = new Float64Array(4);
  private readonly diamond = new Float64Array(8);
  private readonly ring = new Float64Array(40);

  constructor(private readonly proj: Projection) {}

  drawBorder(world: World, glow: Batch, core: Batch, t: number, pulse: number): void {
    const d = world.run;
    const x0 = this.proj.ox + this.proj.metersToPx(world.wallInsetQ / Q);
    const y0 = this.proj.oy + this.proj.metersToPx(world.wallInsetQ / Q);
    const x1 = this.proj.ox + this.proj.arenaPxW - this.proj.metersToPx(world.wallInsetQ / Q);
    const y1 = this.proj.oy + this.proj.arenaPxH - this.proj.metersToPx(world.wallInsetQ / Q);
    if (x1 <= x0 || y1 <= y0) return;

    const closing = world.wallInsetQ > 0;
    const hot = d.overheatTicks > 0;
    const r = hot ? 1.0 : closing ? 1.0 : 0.35;
    const g = hot ? 0.28 : closing ? 0.42 : 0.85;
    const b = hot ? 0.2 : closing ? 0.1 : 0.95;

    const s = this.seg;
    const edges: Array<[number, number, number, number, number]> = [
      [x0, y0, x1, y0, 0],
      [x1, y0, x1, y1, 1],
      [x1, y1, x0, y1, 2],
      [x0, y1, x0, y0, 3],
    ];

    const PER_EDGE = 5;

    for (const [ax, ay, bx, by, side] of edges) {
      s[0] = ax; s[1] = ay; s[2] = bx; s[3] = by;
      strokePolyline(glow, core, s, 2, false, {
        r, g, b,
        width: hot || closing ? 2.4 : 1.4,
        glowWidth: hot || closing ? 18 : 10,
        glowAlpha: 0.4 + 0.35 * pulse,
        coreAlpha: 0.8,
      });

      // Бегущие импульсы по ребру.
      for (let k = 0; k < PER_EDGE; k++) {
        const phase = (t * 0.42 + k / PER_EDGE + side * 0.13) % 1;
        const len = 0.06;
        const a0 = phase;
        const a1 = Math.min(1, phase + len);
        const p0x = ax + (bx - ax) * a0;
        const p0y = ay + (by - ay) * a0;
        const p1x = ax + (bx - ax) * a1;
        const p1y = ay + (by - ay) * a1;

        fillSegment(glow, p0x, p0y, p1x, p1y, 5, r, g, b, 0.35);
        fillSegment(core, p0x, p0y, p1x, p1y, 1.6, 1, 1, 1, 0.7);
      }
    }

    // Узлы в углах.
    const corners: Array<[number, number]> = [
      [x0, y0], [x1, y0], [x1, y1], [x0, y1],
    ];

    for (const [cx, cy] of corners) {
      const sz = CORNER * (0.8 + 0.3 * pulse);
      const dm = this.diamond;
      dm[0] = cx; dm[1] = cy - sz;
      dm[2] = cx + sz; dm[3] = cy;
      dm[4] = cx; dm[5] = cy + sz;
      dm[6] = cx - sz; dm[7] = cy;
      strokePolyline(glow, core, dm, 4, true, {
        r: 1, g: 1, b: 1,
        width: 1.4, glowWidth: 12,
        glowAlpha: 0.35 + 0.3 * pulse,
        coreAlpha: 0.85,
      });
    }
  }

  drawObstacles(world: World, fill: Batch, glow: Batch, core: Batch, t: number, pulse: number): void {
    const f = world.obstacles;

    for (let k = 0; k < f.rectCount; k++) {
      const o = k * 4;
      const cx = this.proj.toScreenX(f.rects[o]);
      const cy = this.proj.toScreenY(f.rects[o + 1]);
      const wpx = this.proj.metersToPx(f.rects[o + 2] / Q);
      const hpx = this.proj.metersToPx(f.rects[o + 3] / Q);

      const left = cx - wpx / 2;
      const top = cy - hpx / 2;
      const right = cx + wpx / 2;
      const bottom = cy + hpx / 2;

      const s = this.seg;

      // Тёмная заливка плитой.
      s[0] = left; s[1] = top; s[2] = right; s[3] = top;
      fillSegment(fill, left, top, right, top, hpx, 0.03, 0.05, 0.08, 1);
      s[0] = left; s[1] = bottom; s[2] = right; s[3] = bottom;

      const breathe = 0.55 + 0.45 * pulse;

      // Рамка плиты.
      const edges: Array<[number, number, number, number]> = [
        [left, top, right, top],
        [right, top, right, bottom],
        [right, bottom, left, bottom],
        [left, bottom, left, top],
      ];

      for (const [ax, ay, bx, by] of edges) {
        s[0] = ax; s[1] = ay; s[2] = bx; s[3] = by;
        strokePolyline(glow, core, s, 2, false, {
          r: 0.45, g: 0.95, b: 1.0,
          width: 1.6, glowWidth: 14,
          glowAlpha: 0.3 * breathe, coreAlpha: 0.6,
        });
      }

      // Сканирующая полоса внутри плиты.
      const scan = (t * 0.35 + k * 0.17) % 1;
      const sy = top + hpx * scan;
      fillSegment(core, left + 2, sy, right - 2, sy, 1.4, 0.55, 1, 1, 0.5);

      // Ядро в центре: пульсирующий ромб.
      const sz = Math.min(wpx, hpx) * 0.16 * (0.85 + 0.3 * pulse);
      const dm = this.diamond;
      dm[0] = cx; dm[1] = cy - sz;
      dm[2] = cx + sz; dm[3] = cy;
      dm[4] = cx; dm[5] = cy + sz;
      dm[6] = cx - sz; dm[7] = cy;
      strokePolyline(glow, core, dm, 4, true, {
        r: 0.7, g: 1, b: 1,
        width: 1.2, glowWidth: 10,
        glowAlpha: 0.45 * breathe, coreAlpha: 0.9,
      });
    }

    for (let k = 0; k < f.hazardCount; k++) {
      const o = k * 3;
      const hx = this.proj.toScreenX(f.hazards[o]);
      const hy = this.proj.toScreenY(f.hazards[o + 1]);
      const hr = this.proj.metersToPx(f.hazards[o + 2] / Q);

      const spin = t * 1.6 + k;
      const SIDES = 16;

      for (let i = 0; i < SIDES; i++) {
        const a = spin + (i / SIDES) * Math.PI * 2;
        this.ring[i * 2] = hx + Math.cos(a) * hr;
        this.ring[i * 2 + 1] = hy + Math.sin(a) * hr;
      }

      strokePolyline(glow, core, this.ring, SIDES, true, {
        r: 1.0, g: 0.25, b: 0.35,
        width: 1.8, glowWidth: 16,
        glowAlpha: 0.3 + 0.35 * pulse,
        coreAlpha: 0.8,
      });

      for (let i = 0; i < 4; i++) {
        const a = -spin * 1.7 + (i / 4) * Math.PI * 2;
        const ix = hx + Math.cos(a) * hr * 0.45;
        const iy = hy + Math.sin(a) * hr * 0.45;
        fillSegment(core, ix, iy, ix + Math.cos(a) * 4, iy + Math.sin(a) * 4, 2, 1, 0.5, 0.55, 0.85);
      }
    }
  }
          }
