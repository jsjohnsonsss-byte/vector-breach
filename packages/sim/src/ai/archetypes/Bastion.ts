import { fromFloat, fromInt, mul } from '../../math/Fx';
import { dot, length, normInto } from '../../math/VecFx';
import { cosQ, sinQ } from '../../math/TrigTable';
import { ANGLE_TURN, wrapAngle } from '../../core/EntityStore';
import type { World } from '../../core/World';

export const BASTION_RADIUS = 26;
export const BASTION_HP = 220;
export const BASTION_SPEED_Q = fromFloat(180 / 120);
export const BASTION_SHIELD_DOWN_TICKS = 120;
export const BASTION_SHIELD_COS_Q = 350;

/**
 * Скорость разворота щита: 90° в секунду. При 120 тиках это 0.75°
 * за тик, то есть 768 единиц Q10-градусов. Раньше щит поворачивался
 * мгновенно, и зайти со спины было невозможно.
 */
export const BASTION_TURN_Q = 768;

const dir = new Float64Array(2);
const RAD_TO_Q10 = ANGLE_TURN / (Math.PI * 2);

/** Поворот к цели не быстрее maxStep по кратчайшей дуге. */
function turnToward(cur: number, target: number, maxStep: number): number {
  let delta = target - cur;

  while (delta > ANGLE_TURN / 2) delta -= ANGLE_TURN;
  while (delta < -ANGLE_TURN / 2) delta += ANGLE_TURN;

  if (delta > maxStep) delta = maxStep;
  else if (delta < -maxStep) delta = -maxStep;

  return wrapAngle(cur + delta);
}

/** Направление щита из текущего угла: детерминированно, через таблицу. */
function aimFromAngle(angle: number, out: Float64Array): void {
  const turn = Math.round(angle / 90) & 4095;
  out[0] = cosQ(turn);
  out[1] = sinQ(turn);
}

export function updateBastion(w: World, i: number, player: number): void {
  const st = w.store;

  if (st.aiTimer[i] > 0) st.aiTimer[i]--;

  if (player < 0 || !st.isAlive(player)) {
    st.vx[i] = mul(st.vx[i], 900);
    st.vy[i] = mul(st.vy[i], 900);
    return;
  }

  const dx = st.x[player] - st.x[i];
  const dy = st.y[player] - st.y[i];

  // Щит доворачивается постепенно — со спины теперь можно попасть.
  const target = Math.round(Math.atan2(dy, dx) * RAD_TO_Q10);
  st.angle[i] = turnToward(st.angle[i], target, BASTION_TURN_Q);

  aimFromAngle(st.angle[i], dir);
  st.aimDX[i] = dir[0];
  st.aimDY[i] = dir[1];

  const dist = length(dx, dy);
  if (dist > fromInt(60)) {
    normInto(dir, 0, dx, dy);
    st.vx[i] = mul(dir[0], BASTION_SPEED_Q);
    st.vy[i] = mul(dir[1], BASTION_SPEED_Q);
  } else {
    st.vx[i] = 0;
    st.vy[i] = 0;
  }
}

/** Прикрыт ли Бастион со стороны игрока: щит активен и смотрит на него. */
export function isShieldFacing(w: World, i: number, px: number, py: number): boolean {
  const st = w.store;
  if (st.aiTimer[i] > 0) return false;

  normInto(dir, 0, px - st.x[i], py - st.y[i]);
  return dot(dir[0], dir[1], st.aimDX[i], st.aimDY[i]) >= BASTION_SHIELD_COS_Q;
}
