import type { World } from '@vb/sim';
import {
  ANGLE_TURN,
  FACTION_PLAYER,
  KIND_BASTION,
  KIND_BOSS,
  KIND_NPC,
  KIND_PLAYER,
  KIND_PROJECTILE,
  KIND_PRISM,
  KIND_SHARD,
  KIND_SINGULARITY,
  KIND_WEAVER,
  PLAYER_VISUAL_RADIUS,
  PLAYER_RADIUS,
  contentRegistry,
  isCriticalForm,
  isLineForm,
  sidesForHp,
} from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline, fillSegment } from './NeonStroke';
import { writeRegularPolygon } from './PolygonFactory';
import { playerColorHex } from './palette';

const TAU = Math.PI * 2;
const Q = 1024;
const PLAYER_VISUAL = PLAYER_VISUAL_RADIUS / PLAYER_RADIUS;

const DARK_R = 0.019607;
const DARK_G = 0.019607;
const DARK_B = 0.031372;

const COLORS = new Int32Array(10);
COLORS[KIND_PLAYER] = 0x00f3ff;
COLORS[KIND_SHARD] = 0xff0055;
COLORS[KIND_PRISM] = 0xb44bff;
COLORS[KIND_BASTION] = 0xff7700;
COLORS[KIND_SINGULARITY] = 0x8a2bff;
COLORS[KIND_WEAVER] = 0xff0055;
COLORS[KIND_BOSS] = 0xff7700;
COLORS[KIND_PROJECTILE] = 0xff2e6a;
COLORS[KIND_NPC] = 0xff0055;

const PARRY_COLOR = 0x00f3ff;

const WALL_NORMAL = { r: 0.35, g: 0.85, b: 0.95 };
const WALL_HOT = { r: 1.0, g: 0.28, b: 0.2 };
const WALL_CLOSING = { r: 1.0, g: 0.42, b: 0.1 };

const SHIELD_POINTS = 13;

export class EntityRenderer {
  private readonly pts = new Float64Array(16);
  private readonly wall = new Float64Array(8);
  private readonly seg = new Float64Array(4);
  private readonly ring = new Float64Array(24);
  private readonly shield = new Float64Array(SHIELD_POINTS * 2);

  constructor(private readonly proj: Projection) {}

  drawArena(glow: Batch, core: Batch, overheatTicks: number, wallInsetQ: number): void {
    const insetPx = this.proj.metersToPx(wallInsetQ / Q);

    const x0 = this.proj.ox + insetPx;
    const y0 = this.proj.oy + insetPx;
    const x1 = this.proj.ox + this.proj.arenaPxW - insetPx;
    const y1 = this.proj.oy + this.proj.arenaPxH - insetPx;

    if (x1 <= x0 || y1 <= y0) return;

    const w = this.wall;
    w[0] = x0; w[1] = y0;
    w[2] = x1; w[3] = y0;
    w[4] = x1; w[5] = y1;
    w[6] = x0; w[7] = y1;

    const hot = overheatTicks > 0;
    const closing = wallInsetQ > 0;
    const c = hot ? WALL_HOT : closing ? WALL_CLOSING : WALL_NORMAL;

    strokePolyline(glow, core, w, 4, true, {
      r: c.r, g: c.g, b: c.b,
      width: hot || closing ? 2.2 : 1.4,
      glowWidth: hot || closing ? 16 : 8,
      glowAlpha: hot || closing ? 0.75 : 0.35,
      coreAlpha: hot || closing ? 1 : 0.7,
    });
  }

  /** Цвет НПС берётся из пака контента. */
  private colorOf(kind: number, defIndex: number): number {
    if (kind === KIND_NPC) {
      const def = contentRegistry.npcAt(defIndex);
      return def === null ? COLORS[KIND_NPC] : def.color;
    }
    return COLORS[kind];
  }

  draw(world: World, fill: Batch, glow: Batch, core: Batch, pulse: number): void {
    const st = world.store;
    const d = world.run;
    const n = st.capacity;

    const blink = d.invulnTicks > 0 && (world.tick >> 3) % 2 === 0;

    for (let i = 0; i < n; i++) {
      if (st.alive[i] === 0) continue;

      const kind = st.kind[i];
      const hp = st.hp[i] >> 10;

      if (kind === KIND_PLAYER) {
        if (blink) continue;
        if (isCriticalForm(hp)) {
          this.drawCritical(st.x[i], st.y[i], fill, glow, core, pulse);
          continue;
        }
        if (isLineForm(hp)) {
          this.drawLineForm(i, st, fill, glow, core, pulse);
          continue;
        }
      }

      const sides = kind === KIND_PLAYER ? sidesForHp(hp) : st.sides[i];
      if (sides < 3 || sides > 8) continue;

      let c: number;
      if (kind === KIND_PROJECTILE && st.faction[i] === FACTION_PLAYER) c = PARRY_COLOR;
      else if (kind === KIND_PLAYER) c = playerColorHex();
      else c = this.colorOf(kind, st.defIndex[i]);

      const r = ((c >> 16) & 255) / 255;
      const g = ((c >> 8) & 255) / 255;
      const b = (c & 255) / 255;

      const px = this.proj.toScreenX(st.x[i]);
      const py = this.proj.toScreenY(st.y[i]);
      const basePr = (st.radius[i] / Q) * this.proj.scale;
      const pr = kind === KIND_PLAYER ? basePr * PLAYER_VISUAL : basePr;
      const rot = (st.angle[i] / ANGLE_TURN) * TAU;

      writeRegularPolygon(this.pts, px, py, pr, sides, rot);
      fill.addConvexFan(px, py, this.pts, sides, DARK_R, DARK_G, DARK_B, 1);

      const hit = st.flash[i] > 0;
      strokePolyline(glow, core, this.pts, sides, true, {
        r: hit ? 1 : r,
        g: hit ? 1 : g,
        b: hit ? 1 : b,
        width: Math.max(1.2, pr * 0.075),
        glowWidth: Math.max(6, pr * 0.4),
        glowAlpha: hit ? 0.95 : 0.35 + 0.55 * pulse,
        coreAlpha: 0.92,
      });

      if (kind === KIND_BASTION && st.aiTimer[i] <= 0) {
        this.drawShield(px, py, pr, Math.atan2(st.aimDY[i], st.aimDX[i]), glow, core, pulse);
      }
    }
  }

  private drawShield(
    px: number,
    py: number,
    pr: number,
    angle: number,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const dist = pr * 1.22;
    const half = (70 * Math.PI) / 180;

    for (let k = 0; k < SHIELD_POINTS; k++) {
      const a = angle - half + (half * 2 * k) / (SHIELD_POINTS - 1);
      this.shield[k * 2] = px + Math.cos(a) * dist;
      this.shield[k * 2 + 1] = py + Math.sin(a) * dist;
    }

    strokePolyline(glow, core, this.shield, SHIELD_POINTS, false, {
      r: 1, g: 1, b: 1,
      width: 3, glowWidth: 14,
      glowAlpha: 0.35 + 0.35 * pulse,
      coreAlpha: 0.9,
    });
  }

  private drawLineForm(
    i: number,
    st: World['store'],
    fill: Batch,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const px = this.proj.toScreenX(st.x[i]);
    const py = this.proj.toScreenY(st.y[i]);
    const len = (st.radius[i] / Q) * this.proj.scale * PLAYER_VISUAL;
    const rot = (st.angle[i] / ANGLE_TURN) * TAU + Math.PI / 2;
    const dx = Math.cos(rot) * len;
    const dy = Math.sin(rot) * len;

    const l = this.seg;
    l[0] = px - dx;
    l[1] = py - dy;
    l[2] = px + dx;
    l[3] = py + dy;

    fillSegment(fill, l[0], l[1], l[2], l[3], 10, DARK_R, DARK_G, DARK_B, 1);
    strokePolyline(glow, core, l, 2, false, {
      r: 0.0, g: 0.953, b: 1.0,
      width: 3, glowWidth: 14,
      glowAlpha: 0.45 + 0.4 * pulse,
      coreAlpha: 0.95,
    });
  }

  private drawCritical(
    xQ: number,
    yQ: number,
    fill: Batch,
    glow: Batch,
    core: Batch,
    pulse: number,
  ): void {
    const px = this.proj.toScreenX(xQ);
    const py = this.proj.toScreenY(yQ);
    const ringR = Math.max(10, this.proj.metersToPx(34));
    const SIDES = 12;

    const ring = this.ring;
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * TAU;
      ring[k * 2] = px + Math.cos(a) * ringR;
      ring[k * 2 + 1] = py + Math.sin(a) * ringR;
    }
    fill.addConvexFan(px, py, ring, SIDES, DARK_R, DARK_G, DARK_B, 1);

    strokePolyline(glow, core, ring, SIDES, true, {
      r: 1, g: 1, b: 1,
      width: 1.6, glowWidth: 10,
      glowAlpha: 0.4 + 0.45 * pulse,
      coreAlpha: 0.95,
    });

    const s = ringR * 0.42;
    const l = this.seg;

    l[0] = px - s; l[1] = py;
    l[2] = px + s; l[3] = py;
    fillSegment(fill, px - s, py, px + s, py, 6, DARK_R, DARK_G, DARK_B, 1);
    strokePolyline(glow, core, l, 2, false, {
      r: 1, g: 0.1, b: 0.3,
      width: 2.6, glowWidth: 12,
      glowAlpha: 0.5 + 0.4 * pulse, coreAlpha: 1,
    });

    l[0] = px; l[1] = py - s;
    l[2] = px; l[3] = py + s;
    fillSegment(fill, px, py - s, px, py + s, 6, DARK_R, DARK_G, DARK_B, 1);
    strokePolyline(glow, core, l, 2, false, {
      r: 1, g: 0.1, b: 0.3,
      width: 2.6, glowWidth: 12,
      glowAlpha: 0.5 + 0.4 * pulse, coreAlpha: 1,
    });
  }
}
