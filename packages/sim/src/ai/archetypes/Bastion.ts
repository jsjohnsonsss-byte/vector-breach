import { fromFloat, fromInt, mul } from '../../math/Fx';
import { dot, length, normInto } from '../../math/VecFx';
import { wrapAngle } from '../../core/EntityStore';
import type { World } from '../../core/World';

/** Бастион (Глава 4.2): оранжевый квадрат с непробиваемым щитом. */
export const BASTION_RADIUS = 26;
export const BASTION_HP = 220;
export const BASTION_SPEED_Q = fromFloat(180 / 120);
/** Щит отключён импульсом: 1.0 секунда. */
export const BASTION_SHIELD_DOWN_TICKS = 120;
/** Сектор щита 140°: половина 70°, косинус ≈ 0.342 → в Q10 350. */
export const BASTION_SHIELD_COS_Q = 350;

const dir = new Float64Array(2);
const RAD_TO_Q10 = 368640 / (Math.PI * 2);

/**
 * Медленно идёт на игрока, держа щит в его сторону. Прямой удар в щит
 * отбрасывает игрока и не наносит урона; заход со спины или отключение
 * щита импульсом делают его уязвимым.
 */
export function updateBastion(w: World, i: number, player: number): void {
  const st = w.store;

  if (st.aiTimer[i] > 0) st.aiTimer[i]--;

  if (player < 0 || !st.isAlive(player)) {
    st.vx[i] = mul(st.vx[i], 900);
    st.vy[i] = mul(st.vy[i], 900);
    return;
  }

  // Щит всегда развёрнут в сторону игрока.
  normInto(dir, 0, st.x[player] - st.x[i], st.y[player] - st.y[i]);
  st.aimDX[i] = dir[0];
  st.aimDY[i] = dir[1];

  const dist = length(st.x[player] - st.x[i], st.y[player] - st.y[i]);
  if (dist > fromInt(60)) {
    st.vx[i] = mul(dir[0], BASTION_SPEED_Q);
    st.vy[i] = mul(dir[1], BASTION_SPEED_Q);
  } else {
    st.vx[i] = 0;
    st.vy[i] = 0;
  }

  st.angle[i] = wrapAngle(Math.round(Math.atan2(dir[1], dir[0]) * RAD_TO_Q10));
}

/** Проверка, прикрыт ли Bastion со стороны игрока (щит активен). */
export function isShieldFacing(w: World, i: number, px: number, py: number): boolean {
  const st = w.store;
  if (st.aiTimer[i] > 0) return false;

  normInto(dir, 0, px - st.x[i], py - st.y[i]);
  return dot(dir[0], dir[1], st.aimDX[i], st.aimDY[i]) >= BASTION_SHIELD_COS_Q;
}
