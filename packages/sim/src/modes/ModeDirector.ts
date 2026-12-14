import { fromInt } from '../math/Fx';
import { contentRegistry } from '../content/ContentRegistry';
import { generateObstacles } from '../levels/LevelGen';
import {
  modeById,
  MODE_BOSS_RUSH,
  MODE_ENDLESS,
  MODE_HORDE,
  MODE_PUZZLE,
  MODE_SPRINT,
} from './ModeTypes';
import { FACTION_ENEMY, KIND_PROJECTILE, KIND_SHARD } from '../core/EntityStore';
import type { World } from '../core/World';

export const PUZZLE_DASHES = 6;
export const PUZZLE_ENEMIES = 5;
export const CHECKPOINT_STEP = 10;

/** Подготовка режима: уровень старта, цели, препятствия. */
export function applyModeStart(w: World): void {
  const d = w.run;
  const def = modeById(d.mode);

  d.sectorIndex = def.bossRush ? 5 : 1;

  if (d.mode === MODE_ENDLESS && d.startLevel > 1) d.sectorIndex = d.startLevel;

  d.endlessDepth = d.sectorIndex;
  d.deathless = true;
  d.victory = false;
  d.checkpointSector = 0;
  d.puzzleDashes = def.id === MODE_PUZZLE ? PUZZLE_DASHES : 0;

  if (d.sectorIndex > 1) {
    d.sectorTargetKills =
      contentRegistry.baseKills() + (d.sectorIndex - 1) * contentRegistry.killStep();
  }

  // «Орда» не имеет цели по сектору: иначе сработает зачистка и поток встанет.
  if (d.mode === MODE_HORDE) d.sectorTargetKills = 1000000;

  if (def.sectorSeconds > 0) d.sectorTicks = def.sectorSeconds * 120;

  if (def.id === MODE_PUZZLE) {
    d.sectorTargetKills = PUZZLE_ENEMIES;
    d.maxCharges = PUZZLE_DASHES;
    d.charges = PUZZLE_DASHES;
    d.rechargeTicks = 0;
    spawnPuzzleEnemies(w);
  }

  generateObstacles(w);
}

function spawnPuzzleEnemies(w: World): void {
  const st = w.store;
  const ax = Math.floor(w.arenaW * 0.22);
  const bx = Math.floor(w.arenaW * 0.78);
  const ay = Math.floor(w.arenaH * 0.24);
  const by = Math.floor(w.arenaH * 0.76);
  const cx = w.arenaW >> 1;
  const cy = w.arenaH >> 1;

  const points: Array<[number, number]> = [
    [ax, ay],
    [bx, ay],
    [ax, by],
    [bx, by],
    [cx, cy],
  ];

  for (const p of points) {
    const idx = st.spawn(KIND_SHARD, FACTION_ENEMY, p[0], p[1], fromInt(18), fromInt(100));
    if (idx < 0) continue;
    st.sides[idx] = 3;
    st.spin[idx] = 420;
  }
}

function countEnemies(w: World): number {
  const st = w.store;
  let n = 0;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;
    n++;
  }
  return n;
}

/** Покадровая логика режима. */
export function updateMode(w: World): void {
  const d = w.run;
  if (d.runOver || d.victory) return;

  if (d.mode === MODE_PUZZLE) {
    if (d.dead) return;
    if (countEnemies(w) === 0 && d.kills > 0) {
      d.victory = true;
      d.runOver = true;
      d.score += 500;
    }
    return;
  }

  if (d.mode === MODE_SPRINT) {
    if (d.sectorTicks <= 0 && !d.dead) {
      d.victory = true;
      d.runOver = true;
      d.sectorTicks = 0;
    }
    return;
  }

  if (d.mode === MODE_HORDE) {
    d.sectorTicks = 120;
    return;
  }

  if (d.sectorIndex > d.endlessDepth) d.endlessDepth = d.sectorIndex;

  if (
    d.endlessDepth >= CHECKPOINT_STEP &&
    d.endlessDepth % CHECKPOINT_STEP === 0 &&
    d.deathless &&
    d.checkpointSector < d.endlessDepth
  ) {
    d.checkpointSector = d.endlessDepth;
  }

  void MODE_BOSS_RUSH;
}
