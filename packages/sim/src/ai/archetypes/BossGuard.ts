import { fromFloat, fromInt, mul } from '../../math/Fx';
import { length, normInto } from '../../math/VecFx';
import { FACTION_ENEMY } from '../../core/EntityStore';
import type { World } from '../../core/World';
import {
  PROJ_ENEMY_DAMAGE_Q,
  PROJ_LIFE_TICKS,
  PROJ_SPEED_ENEMY_Q,
  spawnProjectile,
} from '../../systems/ProjectileSystem';
import { spawnShard } from '../../systems/SpawnSystem';

/** Босс 5-го сектора «Сервер-Страж». */
export const BOSS5_RADIUS = 60;
export const BOSS5_HP = 2500;
export const BOSS5_SPEED_Q = fromFloat(120 / 120);

/** Интервалы атак (тики). */
export const BOSS5_SHOOT_TICKS = 300;
export const BOSS5_RING_TICKS = 480;
export const BOSS5_SUMMON_TICKS = 900;

/** Кольцевой лазер: скорость расширения и предел радиуса. */
export const BOSS5_RING_SPEED_Q = fromFloat(6);
export const BOSS5_RING_MAX_Q = fromInt(900);
export const BOSS5_RING_HALF_WIDTH_Q = fromInt(16);

const dir = new Float64Array(2);
const spread = new Float64Array(2);

export function updateBossGuard(w: World, i: number, player: number): void {
  const st = w.store;
  const d = w.run;

  if (st.aiTimer[i] > 0) st.aiTimer[i]--;
  else st.aiTimer[i] = BOSS5_SHOOT_TICKS;

  // Медленно тянется к игроку.
  if (player >= 0 && st.isAlive(player)) {
    normInto(dir, 0, st.x[player] - st.x[i], st.y[player] - st.y[i]);
    const dist = length(st.x[player] - st.x[i], st.y[player] - st.y[i]);
    if (dist > fromInt(320)) {
      st.vx[i] = mul(dir[0], BOSS5_SPEED_Q);
      st.vy[i] = mul(dir[1], BOSS5_SPEED_Q);
    } else {
      st.vx[i] = 0;
      st.vy[i] = 0;
    }
  }

  // Залп парируемых сгустков.
  if (st.aiTimer[i] === 0 && player >= 0 && st.isAlive(player)) {
    st.aiTimer[i] = BOSS5_SHOOT_TICKS;
    normInto(dir, 0, st.x[player] - st.x[i], st.y[player] - st.y[i]);

    for (let k = -1; k <= 1; k++) {
      spread[0] = dir[0] - mul(dir[1], k * 220);
      spread[1] = dir[1] + mul(dir[0], k * 220);
      normInto(spread, 0, spread[0], spread[1]);
      spawnProjectile(
        w,
        st.x[i] + mul(spread[0], st.radius[i]),
        st.y[i] + mul(spread[1], st.radius[i]),
        spread[0],
        spread[1],
        PROJ_SPEED_ENEMY_Q,
        PROJ_ENEMY_DAMAGE_Q,
        FACTION_ENEMY,
        PROJ_LIFE_TICKS,
      );
    }
  }

  // Расширяющееся кольцо — от него уходят рывком.
  if (w.tick % BOSS5_RING_TICKS === 0 && d.bossRingQ === 0) {
    d.bossRingQ = fromInt(40);
  }

  // Подкрепление: осколки без дропа валюты.
  if (w.tick % BOSS5_SUMMON_TICKS === 0) {
    const idx = spawnShard(w);
    if (idx >= 0) st.dmg[idx] = 1; // маркер «без Кэша»
  }
}
