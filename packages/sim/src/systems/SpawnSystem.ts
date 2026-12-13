import { fromInt } from '../math/Fx';
import {
  FACTION_ENEMY,
  KIND_BASTION,
  KIND_BOSS,
  KIND_NPC,
  KIND_PRISM,
  KIND_SHARD,
  KIND_SINGULARITY,
  KIND_WEAVER,
} from '../core/EntityStore';
import type { World } from '../core/World';
import { PRISM_SHOT_INTERVAL_TICKS } from '../ai/archetypes/Prism';
import { contentRegistry } from '../content/ContentRegistry';
import type { EnemyStats } from '../content/ContentTypes';
import { MODE_HORDE, MODE_PUZZLE } from '../modes/ModeTypes';

const MIN_DIST_FROM_PLAYER_Q = fromInt(300);
const WALL_MARGIN_Q = fromInt(70);
export const RESPAWN_TICKS = 90;
export const COMPRESS_RESPAWN_TICKS = 40;
export const HORDE_RESPAWN_TICKS = 45;

/** Шанс появления блочного НПС вместо классического врага. */
const NPC_CHANCE = 36;
/** С какого сектора появляются НПС. */
const NPC_MIN_SECTOR = 2;

const point = new Float64Array(2);
const npcPool: EnemyStats[] = [];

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

function scaledHp(w: World, def: EnemyStats): number {
  return fromInt(Math.max(1, Math.round((def.hp * w.diffHpQ) / 1024)));
}

function spawnFromPack(w: World, def: EnemyStats): number {
  const st = w.store;
  pickSpawnPoint(w, point);

  const idx = st.spawn(
    def.kind,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(def.radius),
    scaledHp(w, def),
    -1,
    def.cash,
  );
  if (idx < 0) return -1;

  st.sides[idx] = def.sides;
  st.spin[idx] = def.spin;
  return idx;
}

/** Спавн блочного НПС: defIndex связывает его с описанием в реестре. */
export function spawnNpc(w: World, def: EnemyStats): number {
  const st = w.store;

  const defIndex = contentRegistry.npcIndexOf(def);
  if (defIndex < 0) return -1;

  pickSpawnPoint(w, point);

  const idx = st.spawn(
    KIND_NPC,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(def.radius),
    scaledHp(w, def),
    defIndex,
    def.cash,
  );
  if (idx < 0) return -1;

  st.sides[idx] = def.sides;
  st.spin[idx] = def.spin;
  st.blockIdx[idx] = 0;
  st.blockTimer[idx] = 0;
  return idx;
}

/** Выбор случайного НПС, подходящего по сектору. */
function pickNpc(w: World): EnemyStats | null {
  npcPool.length = 0;

  for (const def of contentRegistry.npcList()) {
    if (def.minSector > w.run.sectorIndex) continue;
    npcPool.push(def);
  }

  if (npcPool.length === 0) return null;

  const rng = w.rng[4];
  return npcPool[rng.nextInt(npcPool.length)];
}

function defOrNull(kind: number): EnemyStats | null {
  const e = contentRegistry.enemy(kind);
  if (e === null || !e.enabled) return null;
  return e;
}

export function spawnShard(w: World): number {
  const def = defOrNull(KIND_SHARD);
  return def === null ? -1 : spawnFromPack(w, def);
}

export function spawnPrism(w: World): number {
  const def = defOrNull(KIND_PRISM);
  if (def === null) return -1;

  const idx = spawnFromPack(w, def);
  if (idx < 0) return -1;

  w.store.aiState[idx] = 0;
  w.store.aiTimer[idx] = PRISM_SHOT_INTERVAL_TICKS;
  return idx;
}

export function spawnBastion(w: World): number {
  const def = defOrNull(KIND_BASTION);
  return def === null ? -1 : spawnFromPack(w, def);
}

export function spawnSingularity(w: World): number {
  const def = defOrNull(KIND_SINGULARITY);
  return def === null ? -1 : spawnFromPack(w, def);
}

export function spawnWeaverPair(w: World): void {
  const def = defOrNull(KIND_WEAVER);
  if (def === null) return;

  const st = w.store;
  pickSpawnPoint(w, point);

  for (let role = 0; role < 2; role++) {
    const idx = st.spawn(
      def.kind,
      FACTION_ENEMY,
      point[0],
      point[1],
      fromInt(def.radius),
      scaledHp(w, def),
      -1,
      def.cash,
    );
    if (idx < 0) return;

    st.sides[idx] = def.sides;
    st.spin[idx] = def.spin;
    st.aiState[idx] = role;
  }
}

export function spawnBossGuard(w: World): number {
  const def = defOrNull(KIND_BOSS);
  if (def === null) return -1;

  const st = w.store;
  const idx = st.spawn(
    def.kind,
    FACTION_ENEMY,
    w.arenaW >> 1,
    Math.floor(w.arenaH * 0.28),
    fromInt(def.radius),
    scaledHp(w, def),
    -1,
    def.cash,
  );
  if (idx < 0) return -1;

  st.sides[idx] = def.sides;
  st.spin[idx] = def.spin;
  st.aiTimer[idx] = 180;
  return idx;
}

function pickKind(w: World): number {
  const d = w.run;

  for (const def of contentRegistry.specials()) {
    if (d.sectorIndex < def.minSector) continue;
    if (d.waveIndex % def.every === 0) return def.kind;
  }

  const fb = contentRegistry.fallback();
  return fb === null ? KIND_SHARD : fb.kind;
}

const SPAWNERS: Record<number, (w: World) => void> = {
  [KIND_SHARD]: (w) => void spawnShard(w),
  [KIND_PRISM]: (w) => void spawnPrism(w),
  [KIND_BASTION]: (w) => void spawnBastion(w),
  [KIND_SINGULARITY]: (w) => void spawnSingularity(w),
  [KIND_WEAVER]: (w) => spawnWeaverPair(w),
};

export function updateSpawns(w: World): void {
  const st = w.store;
  const d = w.run;

  if (d.sectorCleared || d.runOver || d.victory) return;
  if (d.mode === MODE_PUZZLE) return;

  const bossSector = d.mode === MODE_HORDE ? false : d.sectorIndex % 5 === 0;

  if (bossSector) {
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

  const cap = d.mode === MODE_HORDE ? 3 : 1;
  if (enemies >= cap) return;

  if (d.spawnCooldownTicks > 0) {
    d.spawnCooldownTicks--;
    return;
  }

  d.waveIndex++;

  // Сначала пробуем блочного НПС, затем классический архетип.
  let spawned = false;
  if (d.sectorIndex >= NPC_MIN_SECTOR && w.rng[4].nextInt(100) < NPC_CHANCE) {
    const npc = pickNpc(w);
    if (npc !== null && spawnNpc(w, npc) >= 0) spawned = true;
  }

  if (!spawned) {
    const kind = pickKind(w);
    const spawner = SPAWNERS[kind];
    if (spawner !== undefined) spawner(w);
    else spawnShard(w);
  }

  if (d.mode === MODE_HORDE) d.spawnCooldownTicks = HORDE_RESPAWN_TICKS;
  else d.spawnCooldownTicks = d.compressing ? COMPRESS_RESPAWN_TICKS : RESPAWN_TICKS;
}
