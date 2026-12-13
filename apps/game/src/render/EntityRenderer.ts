import type { EntityStore } from '@vb/sim';
import {
  ANGLE_TURN,
  KIND_BASTION,
  KIND_BOSS,
  KIND_PLAYER,
  KIND_PROJECTILE,
  KIND_PRISM,
  KIND_SHARD,
  KIND_SINGULARITY,
  KIND_WEAVER,
} from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { strokePolyline } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';

const TAU = Math.PI * 2;
const Q = 1024;
const DARK_R = 0.019607;
const DARK_G = 0.019607;
const DARK_B = 0.031372;

/** Палитра Главы 1: игрок — циан, угрозы — маджента и оранжевый. */
const COLORS = new Int32Array(9);
COLORS[KIND_PLAYER] = 0x00f3ff;
COLORS[KIND_SHARD] = 0xff0055;
COLORS[KIND_PRISM] = 0xb44bff;
COLORS[KIND_BASTION] = 0xff7700;
COLORS[KIND_SINGULARITY] = 0x8a2bff;
COLORS[KIND_WEAVER] = 0xff0055;
COLORS[KIND_BOSS] = 0xff7700;
COLORS[KIND_PROJECTILE] = 0xff2e6a;

/**
 * Рисует сущности из симуляции. Координаты приходят в Q10-виртуальных
 * единицах и проецируются на экран без потери детерминизма: визуал
 * использует float, симуляция — только целые.
 */
export class EntityRenderer {
  private readonly pts = new Float64Array(16);
  private readonly wall = new Float64Array(8);

  private scale = 1;
  private ox = 0;
  private oy = 0;
  private arenaPxW = 0;
  private arenaPxH = 0;

  project(cssW: number, cssH: number, arenaW: number, arenaH: number): void {
    const aw = arenaW / Q;
    const ah = arenaH / Q;
    this.scale = Math.min(cssW / aw, cssH / ah);
    this.arenaPxW = aw * this.scale;
    this.arenaPxH = ah * this.scale;
    this.ox = (cssW - this.arenaPxW) * 0.5;
    this.oy = (cssH - this.arenaPxH) * 0.5;
  }

  drawArena(glow: Batch, core: Batch): void {
    const x0 = this.ox;
    const y0 = this.oy;
    const x1 = this.ox + this.arenaPxW;
    const y1 = this.oy + this.arenaPxH;

    const w = this.wall;
    w[0] = x0; w[1] = y0;
    w[2] = x1; w[3] = y0;
    w[4] = x1; w[5] = y1;
    w[6] = x0; w[7] = y1;

    strokePolyline(glow, core, w, 4, true, {
      r: 0.35,
      g: 0.85,
      b: 0.95,
      width: 1.4,
      glowWidth: 8,
      glowAlpha: 0.35,
      coreAlpha: 0.7,
    });
  }

  draw(store: EntityStore, fill: Batch, glow: Batch, core: Batch, pulse: number): void {
    const n = store.capacity;

    for (let i = 0; i < n; i++) {
      if (store.alive[i] === 0) continue;

      const sides = store.sides[i];
      if (sides < 3 || sides > 8) continue;

      const px = this.ox + (store.x[i] / Q) * this.scale;
      const py = this.oy + (store.y[i] / Q) * this.scale;
      const pr = (store.radius[i] / Q) * this.scale;
      const rot = (store.angle[i] / ANGLE_TURN) * TAU;

      writeRegularPolygon(this.pts, px, py, pr, sides, rot);

      // Непрозрачная чёрная заливка внутри контура — объекты не сливаются.
      fill.addConvexFan(px, py, this.pts, sides, DARK_R, DARK_G, DARK_B, 1);

      const c = COLORS[store.kind[i]];
      const r = ((c >> 16) & 255) / 255;
      const g = ((c >> 8) & 255) / 255;
      const b = (c & 255) / 255;

      strokePolyline(glow, core, this.pts, sides, true, {
        r,
        g,
        b,
        width: Math.max(1.2, pr * 0.075),
        glowWidth: Math.max(6, pr * 0.4),
        glowAlpha: 0.35 + 0.55 * pulse,
        coreAlpha: 0.92,
      });
    }
  }
}
