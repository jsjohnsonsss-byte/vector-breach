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
  PLAYER_VISUAL_RADIUS,
  PLAYER_RADIUS,
} from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';

const TAU = Math.PI * 2;
const Q = 1024;
const PLAYER_VISUAL = PLAYER_VISUAL_RADIUS / PLAYER_RADIUS;

const DARK_R = 0.019607;
const DARK_G = 0.019607;
const DARK_B = 0.031372;

const COLORS = new Int32Array(9);
COLORS[KIND_PLAYER] = 0x00f3ff;
COLORS[KIND_SHARD] = 0xff0055;
COLORS[KIND_PRISM] = 0xb44bff;
COLORS[KIND_BASTION] = 0xff7700;
COLORS[KIND_SINGULARITY] = 0x8a2bff;
COLORS[KIND_WEAVER] = 0xff0055;
COLORS[KIND_BOSS] = 0xff7700;
COLORS[KIND_PROJECTILE] = 0xff2e6a;

const WALL_NORMAL = { r: 0.35, g: 0.85, b: 0.95 };
const WALL_HOT = { r: 1.0, g: 0.28, b: 0.2 };

export class EntityRenderer {
  private readonly pts = new Float64Array(16);
  private readonly wall = new Float64Array(8);

  constructor(private readonly proj: Projection) {}

  drawArena(glow: Batch, core: Batch, overheatTicks: number): void {
    const x0 = this.proj.ox;
    const y0 = this.proj.oy;
    const x1 = this.proj.ox + this.proj.arenaPxW;
    const y1 = this.proj.oy + this.proj.arenaPxH;

    const w = this.wall;
    w[0] = x0; w[1] = y0;
    w[2] = x1; w[3] = y0;
    w[4] = x1; w[5] = y1;
    w[6] = x0; w[7] = y1;

    const hot = overheatTicks > 0;
    const c = hot ? WALL_HOT : WALL_NORMAL;

    strokePolyline(glow, core, w, 4, true, {
      r: c.r,
      g: c.g,
      b: c.b,
      width: hot ? 2.2 : 1.4,
      glowWidth: hot ? 16 : 8,
      glowAlpha: hot ? 0.75 : 0.35,
      coreAlpha: hot ? 1 : 0.7,
    });
  }

  draw(store: EntityStore, fill: Batch, glow: Batch, core: Batch, pulse: number): void {
    const n = store.capacity;

    for (let i = 0; i < n; i++) {
      if (store.alive[i] === 0) continue;

      const sides = store.sides[i];
      if (sides < 3 || sides > 8) continue;

      const kind = store.kind[i];
      const px = this.proj.toScreenX(store.x[i]);
      const py = this.proj.toScreenY(store.y[i]);
      const basePr = (store.radius[i] / Q) * this.proj.scale;
      const pr = kind === KIND_PLAYER ? basePr * PLAYER_VISUAL : basePr;
      const rot = (store.angle[i] / ANGLE_TURN) * TAU;

      writeRegularPolygon(this.pts, px, py, pr, sides, rot);

      // Непрозрачная чёрная заливка внутри контура (Глава 1, слой 3).
      fill.addConvexFan(px, py, this.pts, sides, DARK_R, DARK_G, DARK_B, 1);

      const c = COLORS[kind];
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
