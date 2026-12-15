import { ONE, div, fromFloat, fromInt, mul } from '../math/Fx';
import { normInto } from '../math/VecFx';
import { FACTION_ENEMY, wrapAngle } from '../core/EntityStore';
import { SYN_WORMHOLE, hasSynergy } from '../cards/CardSystem';
import { resolveObstacles, HIT_X, HIT_Y } from '../levels/ObstacleSystem';
import { WALL_FLASH_TICKS } from '../core/World';
import type { World } from '../core/World';
import { DASH_SPEED_Q, OVERHEAT_STREAK, endDash } from './DashSystem';

const FRICTION_Q = fromFloat(0.88);
const OVERHEAT_PUSH_Q = fromInt(16);
const scratch = new Float64Array(2);

export function freeStep(w: World, i: number): void {
  const st = w.store;

  st.vx[i] = mul(st.vx[i], FRICTION_Q);
  st.vy[i] = mul(st.vy[i], FRICTION_Q);
  if (st.vx[i] > -2 && st.vx[i] < 2) st.vx[i] = 0;
  if (st.vy[i] > -2 && st.vy[i] < 2) st.vy[i] = 0;

  moveEntity(w, i);
}

export function moveEntity(w: World, i: number): void {
  const st = w.store;
  const isPlayer = i === w.playerIndex;

  if (st.faction[i] === FACTION_ENEMY) {
    st.x[i] += Math.floor((st.vx[i] * w.diffSpeedQ) / 1024);
    st.y[i] += Math.floor((st.vy[i] * w.diffSpeedQ) / 1024);
  } else {
    st.x[i] += st.vx[i];
    st.y[i] += st.vy[i];
  }

  bounceWalls(w, i);
  resolveObstacles(w, i, isPlayer);
  st.angle[i] = wrapAngle(st.angle[i] + st.spin[i]);
}

/** Отметка удара о ребро: возраст и точка касания. */
export function markWallHit(w: World, side: number, x: number, y: number): void {
  w.wallFlash[side] = WALL_FLASH_TICKS;
  w.wallHitX[side] = x;
  w.wallHitY[side] = y;
}

function bounceWalls(w: World, i: number): void {
  const st = w.store;
  const r = st.radius[i];
  const inset = w.wallInsetQ;

  let minX = inset + r;
  let maxX = w.arenaW - inset - r;
  let minY = inset + r;
  let maxY = w.arenaH - inset - r;

  if (maxX < minX) {
    const c = w.arenaW >> 1;
    st.x[i] = c;
    st.vx[i] = 0;
    minX = c;
    maxX = c;
  }
  if (maxY < minY) {
    const c = w.arenaH >> 1;
    st.y[i] = c;
    st.vy[i] = 0;
    minY = c;
    maxY = c;
  }

  const isPlayer = i === w.playerIndex;

  if (st.x[i] < minX) {
    st.x[i] = minX + (minX - st.x[i]);
    st.vx[i] = -st.vx[i];
    if (isPlayer) markWallHit(w, 0, minX, st.y[i]);
  } else if (st.x[i] > maxX) {
    st.x[i] = maxX - (st.x[i] - maxX);
    st.vx[i] = -st.vx[i];
    if (isPlayer) markWallHit(w, 2, maxX, st.y[i]);
  }
  if (st.y[i] < minY) {
    st.y[i] = minY + (minY - st.y[i]);
    st.vy[i] = -st.vy[i];
    if (isPlayer) markWallHit(w, 1, st.x[i], minY);
  } else if (st.y[i] > maxY) {
    st.y[i] = maxY - (st.y[i] - maxY);
    st.vy[i] = -st.vy[i];
    if (isPlayer) markWallHit(w, 3, st.x[i], maxY);
  }

  if (st.x[i] < minX) st.x[i] = minX;
  else if (st.x[i] > maxX) st.x[i] = maxX;
  if (st.y[i] < minY) st.y[i] = minY;
  else if (st.y[i] > maxY) st.y[i] = maxY;
}

export function dashStep(w: World): void {
  const st = w.store;
  const i = w.playerIndex;
  const d = w.run;
  if (i < 0) return;

  let speedQ = DASH_SPEED_Q;
  if (hasSynergy(w, SYN_WORMHOLE) && d.wormholes > 3) {
    const over = d.wormholes - 3;
    const k = Math.max(0, 1024 - over * 205);
    speedQ = mul(DASH_SPEED_Q, k);
  }

  const r = st.radius[i];
  const inset = w.wallInsetQ;
  const minX = inset + r;
  const maxX = w.arenaW - inset - r;
  const minY = inset + r;
  const maxY = w.arenaH - inset - r;

  if (maxX <= minX || maxY <= minY) {
    st.x[i] = w.arenaW >> 1;
    st.y[i] = w.arenaH >> 1;
    endDash(w);
    return;
  }

  let vx = mul(d.dashDX, speedQ);
  let vy = mul(d.dashDY, speedQ);

  let remQ = ONE;
  let bounces = 0;

  for (let iter = 0; iter < 5; iter++) {
    let tHit = -1;
    let side = 0;

    if (vx > 0) {
      const t = div(maxX - st.x[i], vx);
      if (t >= 0) {
        tHit = t;
        side = 2;
      }
    } else if (vx < 0) {
      const t = div(st.x[i] - minX, -vx);
      if (t >= 0) {
        tHit = t;
        side = 4;
      }
    }

    if (vy > 0) {
      const t = div(maxY - st.y[i], vy);
      if (t >= 0 && (tHit < 0 || t < tHit)) {
        tHit = t;
        side = 3;
      }
    } else if (vy < 0) {
      const t = div(st.y[i] - minY, -vy);
      if (t >= 0 && (tHit < 0 || t < tHit)) {
        tHit = t;
        side = 1;
      }
    }

    if (side === 0 || tHit < 0 || tHit > remQ) {
      st.x[i] += mul(vx, remQ);
      st.y[i] += mul(vy, remQ);
      clampInside(st.x, st.y, i, minX, maxX, minY, maxY);
      remQ = 0;
      break;
    }

    st.x[i] += mul(vx, tHit);
    st.y[i] += mul(vy, tHit);
    remQ -= tHit;

    const hitX = st.x[i];
    const hitY = st.y[i];

    if (side === 1) {
      st.y[i] = minY;
      d.dashDY = -d.dashDY;
      markWallHit(w, 1, hitX, minY);
    } else if (side === 2) {
      st.x[i] = maxX;
      d.dashDX = -d.dashDX;
      markWallHit(w, 2, maxX, hitY);
    } else if (side === 3) {
      st.y[i] = maxY;
      d.dashDY = -d.dashDY;
      markWallHit(w, 3, hitX, maxY);
    } else {
      st.x[i] = minX;
      d.dashDX = -d.dashDX;
      markWallHit(w, 0, minX, hitY);
    }

    vx = mul(d.dashDX, speedQ);
    vy = mul(d.dashDY, speedQ);

    bounces++;
    registerWallHit(w, side);

    if (hasSynergy(w, SYN_WORMHOLE) && d.dashTicks > 0 && d.wormholes < 6) {
      d.wormholes++;
      if (side === 1) st.y[i] = maxY;
      else if (side === 3) st.y[i] = minY;
      else if (side === 2) st.x[i] = minX;
      else st.x[i] = maxX;
      st.flash[i] = 6;
      remQ = 0;
      break;
    }

    if (d.dashTicks === 0) {
      d.lastDashBounces = bounces;
      break;
    }
    if (bounces > d.maxBounces) {
      d.lastDashBounces = bounces;
      endDash(w);
      break;
    }
    if (remQ <= 0) break;
  }

  const mask = resolveObstacles(w, i, true);
  if (mask !== 0 && d.dashTicks > 0) {
    if ((mask & HIT_X) !== 0) d.dashDX = -d.dashDX;
    if ((mask & HIT_Y) !== 0) d.dashDY = -d.dashDY;
    bounces++;
    if (bounces > d.maxBounces) {
      d.lastDashBounces = bounces;
      endDash(w);
    }
  }

  if (d.dashTicks > 0) d.dashBounces = bounces;
  st.angle[i] = wrapAngle(st.angle[i] + st.spin[i]);
}

function clampInside(
  x: Int32Array,
  y: Int32Array,
  i: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): void {
  if (x[i] < minX) x[i] = minX;
  else if (x[i] > maxX) x[i] = maxX;
  if (y[i] < minY) y[i] = minY;
  else if (y[i] > maxY) y[i] = maxY;
}

function registerWallHit(w: World, side: number): void {
  const d = w.run;
  if (d.lastSide === side) d.sideStreak++;
  else {
    d.lastSide = side;
    d.sideStreak = 1;
  }

  if (d.sideStreak < OVERHEAT_STREAK) return;

  d.sideStreak = 0;
  d.lastSide = 0;
  d.overheatTicks = 40;

  const st = w.store;
  const i = w.playerIndex;
  if (i < 0) return;

  normInto(scratch, 0, (w.arenaW >> 1) - st.x[i], (w.arenaH >> 1) - st.y[i]);
  endDash(w);
  st.vx[i] = mul(scratch[0], OVERHEAT_PUSH_Q);
  st.vy[i] = mul(scratch[1], OVERHEAT_PUSH_Q);
}
