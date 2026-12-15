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
import { npcWorksOn, workplaceOf } from '../content/NpcRoster';
import { modeOverride } from '../modes/ModeAdmin';
import { allowSpawn, isBossSector, spawnProfile, type SpawnProfile } from '../modes/ModeDirector';

const MIN_DIST_FROM_PLAYER_Q = fromInt(300);
const WALL_MARGIN_Q = fromInt(70);
const NPC_CHANCE = 24;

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

function scaledHp(w: World, def: EnemyStats, hpMulQ: number): number {
  const base = (def.hp * w.diffHpQ) / 1024;
  return fromInt(Math.max(1, Math.round((base * hpMulQ) / 1024)));
}

function spawnFromPack(w: World, def: EnemyStats, hpMulQ: number): number {
  const st = w.store;
  pickSpawnPoint(w, point);

  const idx = st.spawn(
    def.kind,
    FACTION_ENEMY,
    point[0],
    point[1],
    fromInt(def.radius),
    scaledHp(w, def, hpMulQ),
    -1,
    def.cash,
  );
  if (idx < 0) return -1;

  st.sides[idx] = def.sides;
  st.spin[idx] = def.spin;
  return idx;
}

export function spawnNpc(w: World, def: EnemyStats, hpMulQ = 1024): number {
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
    scaledHp(w, def, hpMulQ),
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

/**
 * Выбор НПС. Список разрешённых приходит из админки: если он задан
 * (даже пустой) — берём только из него; иначе все, подходящие по сектору.
 */
function pickNpc(w: World): EnemyStats | null {
  npcPool.length = 0;

  const sector = w.run.sectorIndex;
  const ov = modeOverride(w.run.mode);
  const allow = ov.npcAllowed;
  let total = 0;

  for (const def of contentRegistry.npcList()) {
    if (allow !== undefined && allow.indexOf(def.id) < 0) continue;
    if (!npcWorksOn(def, sector)) continue;

    npcPool.push(def);
    total += workplaceOf(def).weight;
  }

  if (npcPool.length === 0) return null;

  let roll = w.rng[4].nextInt(Math.max(1, total));

  for (const def of npcPool) {
    roll -= workplaceOf(def).weight;
    if (roll < 0) return def;
  }

  return npcPool[w.rng[4].nextInt(npcPool.length)];
}

function defOrNull(kind: number): EnemyStats | null {
  const e = contentRegistry.enemy(kind);
  if (e === null || !e.enabled) return null;
  return e;
}

export function spawnShard(w: World, hpMulQ = 1024): number {
  const def = defOrNull(KIND_SHARD);
  return def === null ? -1 : spawnFromPack(w, def, hpMulQ);
}

export function spawnPrism(w: World, hpMulQ = 1024): number {
  const def = defOrNull(KIND_PRISM);
  if (def === null) return -1;

  const idx = spawnFromPack(w, def, hpMulQ);
  if (idx < 0) return -1;

  w.store.aiState[idx] = 0;
  w.store.aiTimer[idx] = PRISM_SHOT_INTERVAL_TICKS;
  return idx;
}

export function spawnBastion(w: World, hpMulQ = 1024): number {
  const def = defOrNull(KIND_BASTION);
  return def === null ? -1 : spawnFromPack(w, def, hpMulQ);
}

export function spawnSingularity(w: World, hpMulQ = 1024): number {
  const def = defOrNull(KIND_SINGULARITY);
  return def === null ? -1 : spawnFromPack(w, def, hpMulQ);
}

export function spawnWeaverPair(w: World, hpMulQ = 1024): void {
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
      scaledHp(w, def, hpMulQ),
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
    scaledHp(w, def, 1024),
    -1,
    def.cash,
  );
  if (idx < 0) return -1;

  st.sides[idx] = def.sides;
  st.spin[idx] = def.spin;
  st.aiTimer[idx] = 180;
  return idx;
}

function pickKind(w: World, forced: number): number {
  if (forced >= 0) return forced;

  const d = w.run;

  for (const def of contentRegistry.specials()) {
    if (d.sectorIndex < def.minSector) continue;
    if (d.waveIndex % def.every === 0) return def.kind;
  }

  const fb = contentRegistry.fallback();
  return fb === null ? KIND_SHARD : fb.kind;
}

function spawnOne(w: World, prof: SpawnProfile): void {
  const d = w.run;
  const ov = modeOverride(d.mode);
  const chance = ov.npcChance !== undefined ? ov.npcChance : NPC_CHANCE;

  if (w.rng[4].nextInt(100) < chance) {
    const npc = pickNpc(w);
    if (npc !== null && spawnNpc(w, npc, prof.hpMulQ) >= 0) return;
  }

  const kind = pickKind(w, prof.forcedKind);

  switch (kind) {
    case KIND_PRISM:
      spawnPrism(w, prof.hpMulQ);
      break;
    case KIND_BASTION:
      spawnBastion(w, prof.hpMulQ);
      break;
    case KIND_SINGULARITY:
      spawnSingularity(w, prof.hpMulQ);
      break;
    case KIND_WEAVER:
      spawnWeaverPair(w, prof.hpMulQ);
      break;
    default:
      spawnShard(w, prof.hpMulQ);
      break;
  }
}

/**
 * Босс спавнится до проверки allowSpawn: босс-раш отключает волны,
 * но не боссов.
 */
export function updateSpawns(w: World): void {
  const st = w.store;
  const d = w.run;

  if (d.sectorCleared || d.runOver || d.victory) return;

  if (isBossSector(w)) {
    if (!d.bossSpawned) {
      spawnBossGuard(w);
      d.bossSpawned = true;
    }
    return;
  }

  if (!allowSpawn(w)) return;

  const prof = spawnProfile(w);

  let enemies = 0;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.faction[i] === FACTION_ENEMY) enemies++;
  }

  if (enemies >= prof.maxAlive) return;

  if (d.spawnCooldownTicks > 0) {
    d.spawnCooldownTicks--;
    return;
  }

  d.waveIndex++;

  const wave = Math.max(1, prof.waveSize);
  for (let k = 0; k < wave && enemies + k < prof.maxAlive; k++) spawnOne(w, prof);

  d.spawnCooldownTicks = d.compressing
    ? Math.max(18, Math.round(prof.intervalTicks / 2))
    : prof.intervalTicks;
}
