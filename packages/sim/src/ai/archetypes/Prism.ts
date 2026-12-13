import { fromFloat, fromInt, mul } from '../../math/Fx';
import { normInto } from '../../math/VecFx';
import { cosQ, sinQ, wrapTurn } from '../../math/TrigTable';
import { ANGLE_TURN, FACTION_ENEMY, wrapAngle } from '../../core/EntityStore';
import type { World } from '../../core/World';
import {
  PROJ_ENEMY_DAMAGE_Q,
  PROJ_LIFE_TICKS,
  PROJ_SPEED_ENEMY_Q,
  spawnProjectile,
} from '../../systems/ProjectileSystem';

/** Снайпер-Призма (Глава 4.2): фиолетовый ромб, держится у периметра. */
export const PRISM_RADIUS = 20;
export const PRISM_HP = 150;
export const PRISM_SPEED_Q = fromFloat(250 / 120);
/** Телеграф атаки: 1.0 секунда. */
export const PRISM_AIM_TICKS = 120;
/** Полный цикл между выстрелами: 3.0 секунды. */
export const PRISM_SHOT_INTERVAL_TICKS = 360;

export const PRISM_STATE_ORBIT = 0;
export const PRISM_STATE_AIM = 1;

const dir = new Float64Array(2);
const RAD_TO_Q10 = ANGLE_TURN / (Math.PI * 2);

/**
 * Призма ходит по кольцу у периметра, раз в 3 секунды замирает,
 * секунду держит телеграф и выпускает парируемый сгусток.
 */
export function updatePrism(w: World, i: number, player: number): void {
  const st = w.store;

  if (st.aiTimer[i] > 0) st.aiTimer[i]--;

  if (st.aiState[i] === PRISM_STATE_AIM) {
    st.vx[i] = 0;
    st.vy[i] = 0;

    if (player >= 0 && st.isAlive(player)) {
      normInto(dir, 0, st.x[player] - st.x[i], st.y[player] - st.y[i]);
      st.aimDX[i] = dir[0];
      st.aimDY[i] = dir[1];
    }

    if (st.aiTimer[i] === 0) {
      spawnProjectile(
        w,
        st.x[i],
        st.y[i],
        st.aimDX[i],
        st.aimDY[i],
        PROJ_SPEED_ENEMY_Q,
        PROJ_ENEMY_DAMAGE_Q,
        FACTION_ENEMY,
        PROJ_LIFE_TICKS,
      );
      st.aiState[i] = PRISM_STATE_ORBIT;
      st.aiTimer[i] = PRISM_SHOT_INTERVAL_TICKS;
    }
  } else {
    const cx = w.arenaW >> 1;
    const cy = w.arenaH >> 1;
    const ringR = (Math.min(w.arenaW, w.arenaH) * 41) / 100;
    const turn = wrapTurn(i * 613 + (w.tick >> 3));
    const tx = cx + mul(cosQ(turn), ringR);
    const ty = cy + mul(sinQ(turn), ringR);

    normInto(dir, 0, tx - st.x[i], ty - st.y[i]);
    st.vx[i] = mul(dir[0], PRISM_SPEED_Q);
    st.vy[i] = mul(dir[1], PRISM_SPEED_Q);

    if (st.aiTimer[i] === 0) {
      st.aiState[i] = PRISM_STATE_AIM;
      st.aiTimer[i] = PRISM_AIM_TICKS;
    }
  }

  // Ромб смотрит в сторону цели.
  if (st.aimDX[i] !== 0 || st.aimDY[i] !== 0) {
    st.angle[i] = wrapAngle(Math.round(Math.atan2(st.aimDY[i], st.aimDX[i]) * RAD_TO_Q10));
  }
}
