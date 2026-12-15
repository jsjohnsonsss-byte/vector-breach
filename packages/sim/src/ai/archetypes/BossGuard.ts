import { fromFloat, fromInt, mul } from '../../math/Fx';
import { length, normInto } from '../../math/VecFx';
import { FACTION_ENEMY, KIND_SHARD } from '../../core/EntityStore';
import type { World } from '../../core/World';
import { spawnProjectile } from '../../systems/ProjectileSystem';
import { spawnShard } from '../../systems/SpawnSystem';

export const BOSS5_RADIUS = 60;
export const BOSS5_HP = 2500;
export const BOSS5_SPEED_Q = fromFloat(120 / 120);
export const BOSS5_SHOOT_TICKS = 260;
export const BOSS5_RING_TICKS = 480;
export const BOSS5_SUMMON_TICKS = 900;
export const BOSS5_RING_SPEED_Q = fromFloat(6);
export const BOSS5_RING_MAX_Q = fromInt(900);
export const BOSS5_RING_HALF_WIDTH_Q = fromInt(16);

const dir = new Float64Array(2);
const spread = new Float64Array(2);
const RADIAL = 8;
const MAX_SHARDS = 4;

function countShards(w: World): number {
  const st = w.store;
  let n = 0;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.kind[i] === KIND_SHARD) n++;
  }

  return n;
}

/**
 * Босс 5-го сектора. Все атаки выходят из центра самого босса:
 * веер сгустков, кольцевой залп и призыв осколков вокруг него.
 */
export function updateBossGuard(w: World, i: number, player: number): void {
  const st = w.store;

  if (st.aiTimer[i] > 0) st.aiTimer[i]--;
  else st.aiTimer[i] = BOSS5_SHOOT_TICKS;

  const bx = st.x[i];
  const by = st.y[i];
  const br = st.radius[i];

  if (player >= 0 && st.isAlive(player)) {
    const dx = st.x[player] - bx;
    const dy = st.y[player] - by;
    normInto(dir, 0, dx, dy);

    const dist = length(dx, dy);
    if (dist > fromInt(320)) {
      st.vx[i] = mul(dir[0], BOSS5_SPEED_Q);
      st.vy[i] = mul(dir[1], BOSS5_SPEED_Q);
    } else {
      st.vx[i] = 0;
      st.vy[i] = 0;
    }
  }

  // Веер из трёх парируемых сгустков — строго из центра босса.
  if (st.aiTimer[i] === 0 && player >= 0 && st.isAlive(player)) {
    st.aiTimer[i] = BOSS5_SHOOT_TICKS;
    normInto(dir, 0, st.x[player] - bx, st.y[player] - by);

    for (let k = -1; k <= 1; k++) {
      spread[0] = dir[0] - mul(dir[1], k * 220);
      spread[1] = dir[1] + mul(dir[0], k * 220);
      normInto(spread, 0, spread[0], spread[1]);

      spawnProjectile(
        w,
        bx + mul(spread[0], br),
        by + mul(spread[1], br),
        spread[0],
        spread[1],
        fromFloat(650 / 120),
        fromInt(1),
        FACTION_ENEMY,
        320,
      );
    }
  }

  // Круговой залп — тоже от босса, а не от центра арены.
  if (w.tick % BOSS5_RING_TICKS === 0) {
    for (let k = 0; k < RADIAL; k++) {
      const a = (k / RADIAL) * Math.PI * 2;
      const ax = Math.round(Math.cos(a) * 1024);
      const ay = Math.round(Math.sin(a) * 1024);

      spawnProjectile(
        w,
        bx,
        by,
        ax,
        ay,
        fromFloat(520 / 120),
        fromInt(1),
        FACTION_ENEMY,
        320,
      );
    }
  }

  // Подкрепление: осколки вокруг босса, без Кэша.
  if (w.tick % BOSS5_SUMMON_TICKS === 0 && countShards(w) < MAX_SHARDS) {
    for (let k = 0; k < 3; k++) {
      if (countShards(w) >= MAX_SHARDS) break;

      const a = (k / 3) * Math.PI * 2 + w.tick * 0.01;
      const sx = bx + Math.round(Math.cos(a) * fromInt(90));
      const sy = by + Math.round(Math.sin(a) * fromInt(90));

      const idx = spawnShard(w);
      if (idx < 0) continue;

      st.x[idx] = sx;
      st.y[idx] = sy;
      st.dmg[idx] = 1;
    }
  }
}
