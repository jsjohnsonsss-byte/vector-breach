import { clamp, fromInt, mul } from '../math/Fx';
import { applyRam } from './DamageSystem';
import { allowRecharge } from '../modes/ModeDirector';
import type { World } from '../core/World';

export const MAX_CHARGES = 3;
export const RECHARGE_TICKS = 144;
export const FAST_RECHARGE_TICKS = 72;

export const DASH_SPEED_Q = fromInt(30);
export const DASH_MIN_TICKS = 8;
export const DASH_MAX_TICKS = 56;

export const DASH_MIN_DIST_Q = fromInt(150);
export const DASH_MAX_DIST_Q = fromInt(2000);
export const DASH_DIST_FACTOR = fromInt(3);

export const DASH_GLIDE_Q = fromInt(11);

export const OVERHEAT_STREAK = 3;

export function tryDash(
  w: World,
  dirX: number,
  dirY: number,
  dragLenQ: number,
): boolean {
  const d = w.run;
  if (d.dashTicks > 0 || d.charges <= 0) return false;
  if (dirX === 0 && dirY === 0) return false;

  const dist = clamp(mul(dragLenQ, DASH_DIST_FACTOR), DASH_MIN_DIST_Q, DASH_MAX_DIST_Q);
  const ticks = clamp(Math.round(dist / DASH_SPEED_Q), DASH_MIN_TICKS, DASH_MAX_TICKS);

  d.dashDX = dirX;
  d.dashDY = dirY;
  d.dashTicks = ticks;
  d.dashTotalTicks = ticks;
  d.dashBounces = 0;
  d.wormholes = 0;
  d.dashCount++;
  d.aiming = false;
  d.dragActive = false;
  d.pathCount = 0;
  d.charges--;

  d.rechargeTicks = d.charges === 0 ? FAST_RECHARGE_TICKS : RECHARGE_TICKS;

  // В лабиринте и подобных режимах трата заряда не запускает таймер.
  if (!allowRecharge(w)) d.rechargeTicks = 0;

  return true;
}

/**
 * Кулдаун зарядов. Если правило режима запрещает восстановление,
 * таймер не идёт вообще — заряды расходуются до конца.
 */
export function updateDash(w: World): void {
  const d = w.run;

  if (d.overheatTicks > 0) d.overheatTicks--;
  if (d.dashTicks > 0) return;

  if (!allowRecharge(w)) {
    d.rechargeTicks = 0;
    return;
  }

  if (d.charges >= d.maxCharges) {
    d.rechargeTicks = 0;
    return;
  }

  if (d.rechargeTicks <= 0) {
    d.rechargeTicks = d.charges === 0 ? FAST_RECHARGE_TICKS : RECHARGE_TICKS;
  }

  d.rechargeTicks--;
  if (d.rechargeTicks <= 0) {
    d.charges++;
    d.rechargeTicks =
      d.charges >= d.maxCharges
        ? 0
        : d.charges === 0
          ? FAST_RECHARGE_TICKS
          : RECHARGE_TICKS;
  }
}

/** Конец рывка: таран, гравитационный след, скольжение. */
export function endDash(w: World): void {
  const d = w.run;
  d.lastDashBounces = d.dashBounces;

  const i = w.playerIndex;
  if (i >= 0) {
    applyRam(w);

    if (d.mods.gravityTrail) {
      d.gravTicks = 240;
      d.gravX = w.store.x[i];
      d.gravY = w.store.y[i];
    }

    w.store.vx[i] = mul(d.dashDX, DASH_GLIDE_Q);
    w.store.vy[i] = mul(d.dashDY, DASH_GLIDE_Q);
  }

  d.dashTicks = 0;
  d.dashBounces = 0;
}

export function tickDash(w: World): void {
  const d = w.run;
  if (d.dashTicks <= 0) return;
  d.dashTicks--;
  if (d.dashTicks === 0) endDash(w);
}
