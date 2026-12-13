import { fromInt } from '../math/Fx';
import {
  FACTION_ENEMY,
  KIND_PRISM,
  KIND_SHARD,
} from '../core/EntityStore';
import type { World } from '../core/World';
import { SHARD_HP, SHARD_RADIUS } from '../ai/archetypes/Shard';
import {
  PRISM_HP,
  PRISM_RADIUS,
  PRISM_SHOT_INTERVAL_TICKS,
} from '../ai/archetypes/Prism';

/** Не ближе 300 единиц от игрока (правило честного спавна). */
const MIN_DIST_FROM_PLAYER_Q = fromInt(300);
/** Отступ от стен для точки появления. */
const WALL_MARGIN_Q = fromInt(70);
/** Пауза между волнами, когда арена пуста. */
export const RESPAWN_TICKS = 90;
/** Каждая третья волна — со Снайпером-Призмой. */
const PRISM_EVERY = 3;

const point = new Float64Array(2);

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
    if (dx * dx + dy * dy >= MIN_DIST_FROM_PLAYER_Q * MIN_DIST_FROM_PLAYER_Q) {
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

/** Держит на арене одну волну: пусто → пауза → следующий противник. */
export function updateSpawns(w: World): void {
  const st = w.store;
  const d = w.run;

  // Пока сектор зачищен или стены сжимаются, новые враги не появляются.
  if (d.compressing || d.sectorCleared || d.runOver) return;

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
  if (d.waveIndex % PRISM_EVERY === 0) spawnPrism(w);
  else spawnShard(w);

  d.spawnCooldownTicks = RESPAWN_TICKS;
}
