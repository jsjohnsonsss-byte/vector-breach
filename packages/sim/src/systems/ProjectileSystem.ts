import { fromFloat, fromInt, mul } from '../math/Fx';
import { KIND_PROJECTILE } from '../core/EntityStore';
import type { World } from '../core/World';

export const PROJ_RADIUS = 10;
/** Снаряд живёт 2.5 секунды, потом принудительно возвращается в пул. */
export const PROJ_LIFE_TICKS = 300;
/** 650 единиц в секунду при 120 тиках. */
export const PROJ_SPEED_ENEMY_Q = fromFloat(650 / 120);
/** Отражённый снаряд летит быстрее исходного. */
export const PROJ_SPEED_RETURN_Q = fromFloat((650 * 1.35) / 120);
/** Урон отражённого снаряда: 300 единиц (тройной). */
export const PROJ_PARRY_DAMAGE_Q = fromInt(300);
/** Урон вражеского сгустка по игроку: одна грань. */
export const PROJ_ENEMY_DAMAGE_Q = fromInt(1);

export function spawnProjectile(
  w: World,
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  speedQ: number,
  damageQ: number,
  faction: number,
  lifeTicks: number,
): number {
  const st = w.store;
  const idx = st.spawn(KIND_PROJECTILE, faction, x, y, fromInt(PROJ_RADIUS), fromInt(1));
  if (idx < 0) return -1;

  st.sides[idx] = 3;
  st.spin[idx] = 900;
  st.vx[idx] = mul(dirX, speedQ);
  st.vy[idx] = mul(dirY, speedQ);
  st.dmg[idx] = damageQ;
  st.lifeTicks[idx] = lifeTicks;
  st.angle[idx] = st.sides[idx] * 0;

  w.run.trail.reset(idx);
  return idx;
}
