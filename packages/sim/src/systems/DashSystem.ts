import { clamp, fromInt, mul } from '../math/Fx';
import type { World } from '../core/World';

export const MAX_CHARGES = 3;
/** 1.2 секунды восстановления заряда при 120 тиках. */
export const RECHARGE_TICKS = 144;
/** 0.6 секунды, если зарядов не осталось (защита от беспомощности). */
export const FAST_RECHARGE_TICKS = 72;

/** 3600 единиц в секунду при 120 тиках = 30 единиц за тик. */
export const DASH_SPEED_Q = fromInt(30);
export const DASH_MIN_TICKS = 6;
export const DASH_MAX_TICKS = 42;

export const DASH_MIN_DIST_Q = fromInt(150);
export const DASH_MAX_DIST_Q = fromInt(1260);
/** Оттяжка 250 единиц даёт рывок на 750 единиц. */
export const DASH_DIST_FACTOR = fromInt(3);

/** Три попадания подряд в одну стену вызывают перегрев. */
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
  const ticks = clamp(
    Math.round(dist / DASH_SPEED_Q),
    DASH_MIN_TICKS,
    DASH_MAX_TICKS,
  );

  d.dashDX = dirX;
  d.dashDY = dirY;
  d.dashTicks = ticks;
  d.dashTotalTicks = ticks;
  d.dashBounces = 0;
  d.dashCount++;
  d.aiming = false;
  d.dragActive = false;
  d.pathCount = 0;
  d.charges--;

  // Первый заряд после обнуления восстанавливается вдвое быстрее.
  d.rechargeTicks = d.charges === 0 ? FAST_RECHARGE_TICKS : RECHARGE_TICKS;

  const i = w.playerIndex;
  if (i >= 0) {
    w.store.vx[i] = 0;
    w.store.vy[i] = 0;
  }
  return true;
}

/**
 * Кулдауны зарядов и затухание метки перегрева.
 * Вызывается внутри шага физики, поэтому замедление времени корректно
 * замедляет и восстановление энергии.
 */
export function updateDash(w: World): void {
  const d = w.run;

  if (d.overheatTicks > 0) d.overheatTicks--;

  if (d.dashTicks > 0) return;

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

export function tickDash(w: World): void {
  const d = w.run;
  if (d.dashTicks <= 0) return;
  d.dashTicks--;
  if (d.dashTicks === 0) {
    d.lastDashBounces = d.dashBounces;
    d.dashBounces = 0;
    const i = w.playerIndex;
    if (i >= 0) {
      w.store.vx[i] = 0;
      w.store.vy[i] = 0;
    }
  }
}

/** Досрочное завершение рывка (перегрев стены, столкновение, отмена). */
export function endDash(w: World): void {
  const d = w.run;
  d.lastDashBounces = d.dashBounces;
  d.dashTicks = 0;
  d.dashBounces = 0;
  const i = w.playerIndex;
  if (i >= 0) {
    w.store.vx[i] = 0;
    w.store.vy[i] = 0;
  }
}
