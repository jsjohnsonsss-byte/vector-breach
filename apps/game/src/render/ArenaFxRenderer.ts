import type { World } from '@vb/sim';
import { WALL_FLASH_TICKS } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { fillSegment, strokePolyline } from './NeonStroke';

const Q = 1024;
const CORNER = 9;
const WAVE_SEGMENTS = 18;

interface Palette {
  r: number;
  g: number;
  b: number;
  hazardR: number;
  hazardG: number;
  hazardB: number;
  flow: number;
}

function paletteFor(diff: number): Palette {
  if (diff <= 0) return { r: 0.25, g: 0.8, b: 0.9, hazardR: 1.0, hazardG: 0.55, hazardB: 0.35, flow: 0.28 };
  if (diff === 1) return { r: 0.35, g: 0.85, b: 0.95, hazardR: 1.0, hazardG: 0.25, hazardB: 0.35, flow: 0.38 };
  if (diff === 2) return { r: 1.0, g: 0.72, b: 0.2, hazardR: 1.0, hazardG: 0.35, hazardB: 0.2, flow: 0.46 };
  if (diff === 3) return { r: 0.72, g: 0.38, b: 1.0, hazardR: 1.0, hazardG: 0.2, hazardB: 0.5, flow: 0.55 };
  return { r: 1.0, g: 0.2, b: 0.28, hazardR: 1.0, hazardG: 0.1, hazardB: 0.2, flow: 0.66 };
}

/**
 * Арена: локальные волны от точки удара, дышащие плиты, вращающиеся
 * ловушки. Удар подсвечивает не всё ребро, а участок вокруг касания.
 */
export class ArenaFxRenderer {
  private readonly seg = new Float64Array(4);
  private readonly diamond = new Float64Array(8);
  private readonly ring = new Float64Array(48);
  private readonly wave = new Float64Array(WAVE_SEGMENTS * 2);

  constructor(private readonly proj: Projection) {}

  drawBorder(world: World, glow: Batch, core: Batch, t: number, pulse: number): void {
    const d = world.run;
    const pal = paletteFor(d.difficulty);

    const insetPx = this.proj.metersToPx(world.wallInsetQ / Q);
    const x0 = this.proj.ox + insetPx;
    const y0 = this.proj.oy + insetPx;
    const x1 = this.proj.ox + this.proj.arenaPxW - insetPx;
    const y1 = this.proj.oy + this.proj.arenaPxH - insetPx;
    if (x1 <= x0 || y1 <= y0) return;

    const closing = world.wallInsetQ > 0;
    const hot = d.overheatTicks > 0;

    const baseR = hot ? 1.0 : closing ? 1.0 : pal.r;
    const baseG = hot ? 0.28 : closing ? 0.42 : pal.g;
    const baseB = hot ? 0.2 : closing ? 0.1 : pal.b;

    const edges: Array<[number, number, number, number, number]> = [
      [x0, y0, x1, y0, 1],
      [x1, y0, x1, y1, 2],
      [x1, y1, x0, y1, 3],
      [x0, y1, x0, y0, 0],
    ];

    const s = this.seg;

    for (const [ax, ay, bx, by, side] of edges) {
      s[0] = ax; s[1] = ay; s[2] = bx; s[3] = by;

      strokePolyline(glow, core, s, 2, false, {
        r: baseR, g: baseG, b: baseB,
        width: 1.8,
        glowWidth: 22,
        glowAlpha: 0.22 + 0.24 * pulse,
        coreAlpha: 0.55,
      });

      for (let k = 0; k < 4; k++) {
        const phase = (t * pal.flow + k / 4 + side * 0.11) % 1;
        const len = 0.055 + 0.02 * Math.sin(t * 2 + k);
        const a0 = phase;
        const a1 = Math.min(1, phase + len);
        const p0x = ax + (bx - ax) * a0;
        const p0y = ay + (by - ay) * a0;
        const p1x = ax + (bx - ax) * a1;
        const p1y = ay + (by - ay) * a1;

        fillSegment(glow, p0x, p0y, p1x, p1y, 6, baseR, baseG, baseB, 0.26);
        fillSegment(core, p0x, p0y, p1x, p1y, 1.6, 1, 1, 1, 0.6);
      }

      this.drawHitWave(world, side, glow, core, pal, pulse);
    }

    const corners: Array<[number, number]> = [
      [x0, y0], [x1, y0], [x1, y1], [x0, y1],
    ];

    for (const [cx, cy] of corners) {
      const sz = CORNER * (0.85 + 0.25 * pulse);
      const dm = this.diamond;
      dm[0] = cx; dm[1] = cy - sz;
      dm[2] = cx + sz; dm[3] = cy;
      dm[4] = cx; dm[5] = cy + sz;
      dm[6] = cx - sz; dm[7] = cy;
      strokePolyline(glow, core, dm, 4, true, {
        r: baseR, g: baseG, b: baseB,
        width: 1.4, glowWidth: 16,
        glowAlpha: 0.36 + 0.28 * pulse,
        coreAlpha: 0.9,
      });
    }
  }

  /** Локальная волна от точки касания ребра. */
  private drawHitWave(
    world: World,
    side: number,
    glow: Batch,
    core: Batch,
    pal: Palette,
    pulse: number,
  ): void {
    const age = world.wallFlash[side];
    if (age <= 0) return;

    const k = age / WALL_FLASH_TICKS;
    const hx = this.proj.toScreenX(world.wallHitX[side]);
    const hy = this.proj.toScreenY(world.wallHitY[side]);

    const horizontal = side === 0 || side === 2;
    const dirX = horizontal ? 0 : 1;
    const dirY = horizontal ? 1 : 0;

    const spread = 26 + (1 - k) * 130;
    const alpha = k * 0.95;

    for (let layer = 0; layer < 2; layer++) {
      const len = spread * (layer === 0 ? 1 : 1.6);
      const segs = WAVE_SEGMENTS;

      for (let i = 0; i < segs; i++) {
        const u = (i / (segs - 1)) * 2 - 1;
        const taper = 1 - Math.abs(u) * 0.85;
        const off = Math.sin(u * Math.PI * 0.5) * len;
        const bulge = Math.cos(u * Math.PI * 0.5) * (layer === 0 ? 14 : 26) * (1 - k);

        this.wave[i * 2] = hx + dirX * off + (horizontal ? 0 : bulge * 0);
        this.wave[i * 2 + 1] = hy + dirY * off + (horizontal ? (side === 1 ? -bulge : bulge) : 0);

        const a = alpha * taper * (layer === 0 ? 1 : 0.5);
        if (i > 0) {
          fillSegment(
            glow,
            this.wave[(i - 1) * 2],
            this.wave[(i - 1) * 2 + 1],
            this.wave[i * 2],
            this.wave[i * 2 + 1],
            layer === 0 ? 6 : 12,
            pal.r, pal.g, pal.b,
            a * 0.5,
          );
          fillSegment(
            core,
            this.wave[(i - 1) * 2],
            this.wave[(i - 1) * 2 + 1],
            this.wave[i * 2],
            this.wave[i * 2 + 1],
            layer === 0 ? 1.6 : 1,
            1, 1, 1,
            a,
          );
        }
      }
    }

    const r = 8 + (1 - k) * 26;
    const SIDES = 16;
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2;
      this.ring[i * 2] = hx + Math.cos(a) * r;
      this.ring[i * 2 + 1] = hy + Math.sin(a) * r;
    }

    strokePolyline(glow, core, this.ring, SIDES, true, {
      r: 1, g: 1, b: 1,
      width: 1.6,
      glowWidth: 20,
      glowAlpha: alpha * 0.6,
      coreAlpha: alpha,
    });

    void pulse;
  }

  drawObstacles(world: World, fill: Batch, glow: Batch, core: Batch, t: number, pulse: number): void {
    const f = world.obstacles;
    const pal = paletteFor(world.run.difficulty);
    const s = this.seg;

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

      const flash = f.rectFlash[k] / 16;
      const breathe = 0.55 + 0.45 * pulse;

      fillSegment(fill, left, top, right, top, hpx, 0.045, 0.06, 0.10, 1);
      fillSegment(fill, left, bottom, right, bottom, hpx, 0.045, 0.06, 0.10, 1);

      const edges: Array<[number, number, number, number]> = [
        [left, top, right, top],
        [right, top, right, bottom],
        [right, bottom, left, bottom],
        [left, bottom, left, top],
      ];

      for (const [ax, ay, bx, by] of edges) {
        s[0] = ax; s[1] = ay; s[2] = bx; s[3] = by;
        strokePolyline(glow, core, s, 2, false, {
          r: 0.45 + flash * 0.55, g: 0.95, b: 1.0,
          width: 1.4 + flash * 2.2,
          glowWidth: 12 + flash * 24,
          glowAlpha: (0.24 + flash * 0.5) * breathe,
          coreAlpha: 0.55 + flash * 0.35,
        });
      }

      for (let g = 1; g < 3; g++) {
        const gy = top + (hpx * g) / 3;
        fillSegment(glow, left + 3, gy, right - 3, gy, 1, 0.3, 0.7, 0.8, 0.1 + flash * 0.2);
      }

      const scan = (t * 0.32 + k * 0.19) % 1;
      const sy = top + hpx * scan;
      fillSegment(core, left + 2, sy, right - 2, sy, 1.2, 0.6, 1, 1, 0.34 + flash * 0.4);

      const sz = Math.min(wpx, hpx) * 0.15 * (0.85 + 0.3 * pulse);
      const dm = this.diamond;
      dm[0] = cx; dm[1] = cy - sz;
      dm[2] = cx + sz; dm[3] = cy;
      dm[4] = cx; dm[5] = cy + sz;
      dm[6] = cx - sz; dm[7] = cy;
      strokePolyline(glow, core, dm, 4, true, {
        r: 0.7, g: 1, b: 1,
        width: 1.1, glowWidth: 12,
        glowAlpha: 0.34 * breathe + flash * 0.4,
        coreAlpha: 0.82,
      });

      if (flash > 0) {
        const wx = this.proj.toScreenX(f.rectHitX[k]);
        const wy = this.proj.toScreenY(f.rectHitY[k]);
        const rr = 6 + (1 - flash) * 30;
        const SIDES = 14;

        for (let i = 0; i < SIDES; i++) {
          const a = (i / SIDES) * Math.PI * 2;
          this.ring[i * 2] = wx + Math.cos(a) * rr;
          this.ring[i * 2 + 1] = wy + Math.sin(a) * rr;
        }

        strokePolyline(glow, core, this.ring, SIDES, true, {
          r: 1, g: 1, b: 1,
          width: 1.4,
          glowWidth: 18,
          glowAlpha: flash * 0.55,
          coreAlpha: flash,
        });
      }
    }

    for (let k = 0; k < f.hazardCount; k++) {
      const o = k * 3;
      const hx = this.proj.toScreenX(f.hazards[o]);
      const hy = this.proj.toScreenY(f.hazards[o + 1]);
      const hr = this.proj.metersToPx(f.hazards[o + 2] / Q);

      const spin = t * (1.2 + world.run.difficulty * 0.2) + k;
      const SIDES = 16;

      for (let i = 0; i < SIDES; i++) {
        const a = spin + (i / SIDES) * Math.PI * 2;
        this.ring[i * 2] = hx + Math.cos(a) * hr;
        this.ring[i * 2 + 1] = hy + Math.sin(a) * hr;
      }

      strokePolyline(glow, core, this.ring, SIDES, true, {
        r: pal.hazardR, g: pal.hazardG, b: pal.hazardB,
        width: 1.7, glowWidth: 20,
        glowAlpha: 0.24 + 0.3 * pulse,
        coreAlpha: 0.78,
      });

      for (let i = 0; i < SIDES; i++) {
        const a = -spin * 1.4 + (i / SIDES) * Math.PI * 2;
        this.ring[i * 2] = hx + Math.cos(a) * hr * 0.6;
        this.ring[i * 2 + 1] = hy + Math.sin(a) * hr * 0.6;
      }
      strokePolyline(glow, glow, this.ring, SIDES, true, {
        r: pal.hazardR, g: pal.hazardG + 0.15, b: pal.hazardB + 0.1,
        width: 1.0, glowWidth: 10,
        glowAlpha: 0.16, coreAlpha: 0.28,
      });
    }
  }
}
