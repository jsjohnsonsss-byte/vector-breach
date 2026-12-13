import { fromInt } from '../math/Fx';
import {
  FACTION_ENEMY,
  KIND_BASTION,
  KIND_BOSS,
  KIND_PRISM,
  KIND_SHARD,
  KIND_SINGULARITY,
  KIND_WEAVER,
} from '../core/EntityStore';
import type { World } from '../core/World';
import { SHARD_HP, SHARD_RADIUS } from '../ai/archetypes/Shard';
import {
  PRISM_HP,
  PRISM_RADIUS,
  PRISM_SHOT_INTERVAL_TICKS,
} from '../ai/archetypes/Prism';
import { BASTION_HP, BASTION_RADIUS } from '../ai/archetypes/Bastion';
import { SINGULARITY_HP, SINGULARITY_RADIUS } from '../ai/archetypes/Singularity';
import { WEAVER_HP, WEAVER_RADIUS } from '../ai/archetypes/Weaver';
import { BOSS5_HP, BOSS5_RADIUS } from '../ai/archetypes/BossGuard';

const MIN_DIST_FROM_PLAYER_Q = fromInt(300);
const WALL_MARGIN_Q = fromInt(70);
export const RESPAWN_TICKS = 90;
/** Пока стены сжимаются, враги появляются быстрее — цель достижима. */
export const COMPRESS_RESPAWN_TICKS = 40;

const point = new Float64Array(2);

/**
 * Точка появления всегда внутри текущих стен: учитывается wallInsetQ.
 * Когда арена сжата, минимальная дистанция от игрока тоже уменьшается,
 * иначе отбраковка не находит места и враг появляется вплотную.
 */
function pickSpawnPoint(w: World, out: Float64Array): void {
  const st = w.store;
  const player = w.playerIndex;
  const rng = w.rng[2];

  const inset = w.wallInsetQ;
  const minX = inset + WALL_MARGIN_Q;
  const maxX = w.arenaW - inset - WALL_MARGIN_Q;
  const minY = inset + WALL_MARGIN_Q;
  const maxY = w.arenaH - inset - WALL_MARGIN_Q;

  out[0] = (minX + maxX) >> 1;
  out[1] = (minY + maxY) >> 1;

  if (maxX <= minX || maxY <= minY) return;

  const halfMin = Math.min(maxX - minX, maxY - minY) >> 1;
  const minDist = Math.min(MIN_DIST_FROM_PLAYER_Q, halfMin);

  for (let attempt = 0; attempt < 32; attempt++) {
    const cx = rng.rangeQ(minX, maxX);
    const cy = rng.rangeQ(minY, maxY);

    if (player < 0 || !st.isAlive(player)) {
      out[0] = cx;
      out[1] = cy;
      return;
    }

    const dx = cx - st.x[player];
    const dy = cy - st.y[player];
    if (dx * dx + dy * dy >= minDist * minDist) {
      out[0] = cx;
      out[1] = cy;
      return;
    }
  }
}

export function spawnShard(w: World): number {
  const st = w.store;
  pickSpawnPoint(w, point);

  const idx = st.spawn(
    KIND_SHARD,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(SHARD_RADIUS),
    fromInt(SHARD_HP),
  );
  if (idx < 0) return -1;

  st.sides[idx] = 3;
  st.spin[idx] = 420;
  return idx;
}

export function spawnPrism(w: World): number {
  const st = w.store;
  pickSpawnPoint(w, point);

  const idx = st.spawn(
    KIND_PRISM,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(PRISM_RADIUS),
    fromInt(PRISM_HP),
  );
  if (idx < 0) return -1;

  st.sides[idx] = 4;
  st.spin[idx] = 0;
  st.aiState[idx] = 0;
  st.aiTimer[idx] = PRISM_SHOT_INTERVAL_TICKS;
  return idx;
}

export function spawnBastion(w: World): number {
  const st = w.store;
  pickSpawnPoint(w, point);

  const idx = st.spawn(
    KIND_BASTION,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(BASTION_RADIUS),
    fromInt(BASTION_HP),
  );
  if (idx < 0) return -1;

  st.sides[idx] = 4;
  st.spin[idx] = 0;
  return idx;
}

export function spawnSingularity(w: World): number {
  const st = w.store;
  pickSpawnPoint(w, point);

  const idx = st.spawn(
    KIND_SINGULARITY,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(SINGULARITY_RADIUS),
    fromInt(SINGULARITY_HP),
  );
  if (idx < 0) return -1;

  st.sides[idx] = 6;
  st.spin[idx] = 90;
  return idx;
}

export function spawnWeaverPair(w: World): void {
  const st = w.store;
  pickSpawnPoint(w, point);

  for (let role = 0; role < 2; role++) {
    const idx = st.spawn(
      KIND_WEAVER,
      FACTION_ENEMY,
      point[0],
      point[1],
      fromInt(WEAVER_RADIUS),
      fromInt(WEAVER_HP),
    );
    if (idx < 0) return;

    st.sides[idx] = 3;
    st.spin[idx] = 500;
    st.aiState[idx] = role;
  }
}

export function spawnBossGuard(w: World): number {
  const st = w.store;
  const idx = st.spawn(
    KIND_BOSS,
    FACTION_ENEMY,
    w.arenaW >> 1,
    Math.floor(w.arenaH * 0.28),
    fromInt(BOSS5_RADIUS),
    fromInt(BOSS5_HP),
  );
  if (idx < 0) return -1;

  st.sides[idx] = 6;
  st.spin[idx] = 110;
  st.aiTimer[idx] = 180;
  return idx;
}

function pickKind(w: World): number {
  const d = w.run;
  const s = d.sectorIndex;
  const wv = d.waveIndex;

  if (s >= 4 && wv % 9 === 0) return KIND_SINGULARITY;
  if (s >= 4 && wv % 7 === 0) return KIND_WEAVER;
  if (s >= 3 && wv % 4 === 0) return KIND_BASTION;
  if (wv % 3 === 0) return KIND_PRISM;
  return KIND_SHARD;
}

/**
 * Волны. Спавн НЕ блокируется сжатием арены: иначе при недобитой цели
 * игрок оставался без врагов и погибал от стен. Точки появления при
 * этом всегда внутри сузившихся границ.
 */
export function updateSpawns(w: World): void {
  const st = w.store;
  const d = w.run;

  if (d.sectorCleared || d.runOver) return;

  if (d.sectorIndex % 5 === 0) {
    if (!d.bossSpawned) {
      spawnBossGuard(w);
      d.bossSpawned = true;
    }
    return;
  }

  let enemies = 0;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.faction[i] === FACTION_ENEMY) enemies++;
  }

  if (enemies > 0) return;

  if (d.spawnCooldownTicks > 0) {
    d.spawnCooldownTicks--;
    return;
  }

  d.waveIndex++;
  switch (pickKind(w)) {
    case KIND_SINGULARITY:
      spawnSingularity(w);
      break;
    case KIND_WEAVER:
      spawnWeaverPair(w);
      break;
    case KIND_BASTION:
      spawnBastion(w);
      break;
    case KIND_PRISM:
      spawnPrism(w);
      break;
    default:
      spawnShard(w);
      break;
  }

  d.spawnCooldownTicks = d.compressing ? COMPRESS_RESPAWN_TICKS : RESPAWN_TICKS;
}
