import { fromInt } from '../math/Fx';
import { FACTION_ENEMY, KIND_PROJECTILE } from '../core/EntityStore';
import { crushPlayer } from './DamageSystem';
import { rollOffers } from '../cards/CardSystem';
import { contentRegistry } from '../content/ContentRegistry';
import {
  modeById,
  MODE_BOSS_RUSH,
  MODE_HORDE,
  MODE_PUZZLE,
  MODE_SANDBOX,
  MODE_SPRINT,
} from '../modes/ModeTypes';
import { updateMode } from '../modes/ModeDirector';
import { generateObstacles } from '../levels/LevelGen';
import type { World } from '../core/World';

export const COMPRESS_SPEED_Q = fromInt(0.3);
export const MAX_INSET_Q = fromInt(960);

export function extendSectorTimer(w: World, ticks: number): void {
  w.run.sectorTicks += ticks;
}

export function updateSectorTimer(w: World): void {
  const d = w.run;
  if (d.runOver || d.victory) return;
  if (d.pendingCardPick || d.pendingTerminal) return;

  updateMode(w);
  if (d.runOver || d.victory) return;

  // Песочница, Орда и Лабиринт не имеют таймера сжатия.
  if (d.mode === MODE_HORDE || d.mode === MODE_PUZZLE || d.mode === MODE_SANDBOX) return;

  if (d.sectorCleared) {
    if (d.sectorClearTicks > 0) d.sectorClearTicks--;
    if (d.sectorClearTicks === 0) openCardPick(w);
    return;
  }

  if (d.sectorTicks > 0) d.sectorTicks--;
  if (d.sectorTicks === 0) {
    if (d.mode === MODE_SPRINT) {
      d.victory = true;
      d.runOver = true;
      return;
    }
    d.compressing = true;
  }
}

function openCardPick(w: World): void {
  const d = w.run;
  const def = modeById(d.mode);

  if (def.id === MODE_SPRINT || def.id === MODE_PUZZLE) {
    d.victory = true;
    d.runOver = true;
    return;
  }

  rollOffers(w);
  d.pendingCardPick = true;

  const finished = d.sectorIndex;
  d.afterPickTerminal = d.mode === 0 && (finished === 5 || finished === 8);
}

export function updateCompression(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver || d.sandbox) return;

  w.wallInsetQ += COMPRESS_SPEED_Q;
  if (w.wallInsetQ > MAX_INSET_Q) w.wallInsetQ = MAX_INSET_Q;

  compressEnemies(w);
}

function compressEnemies(w: World): void {
  const st = w.store;
  const inset = w.wallInsetQ;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (i === w.playerIndex) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;

    const r = st.radius[i];
    const minX = inset + r;
    const maxX = w.arenaW - inset - r;
    const minY = inset + r;
    const maxY = w.arenaH - inset - r;

    if (maxX <= minX || maxY <= minY) {
      st.kill(i);
      continue;
    }

    if (st.x[i] < minX) st.x[i] = minX;
    else if (st.x[i] > maxX) st.x[i] = maxX;
    if (st.y[i] < minY) st.y[i] = minY;
    else if (st.y[i] > maxY) st.y[i] = maxY;
  }
}

export function checkCrush(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver || d.sandbox) return;

  const st = w.store;
  const p = w.playerIndex;
  if (p < 0 || !st.isAlive(p)) return;

  const r = st.radius[p];
  if (
    w.arenaW - 2 * w.wallInsetQ <= 2 * r ||
    w.arenaH - 2 * w.wallInsetQ <= 2 * r
  ) {
    crushPlayer(w);
  }
}

export function advanceSector(w: World): void {
  const d = w.run;
  const st = w.store;
  const def = modeById(d.mode);

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    st.kill(i);
  }

  if (d.mode === MODE_BOSS_RUSH) {
    if (d.sectorIndex < 10) {
      d.sectorIndex = 10;
    } else {
      d.victory = true;
      d.runOver = true;
      d.score += 1000;
      return;
    }
  } else {
    const next = d.sectorIndex + 1;
    if (def.sectorCap > 0 && next > def.sectorCap) {
      d.victory = true;
      d.runOver = true;
      d.score += 500;
      return;
    }
    d.sectorIndex = next;
  }

  if (d.sectorIndex > d.endlessDepth) d.endlessDepth = d.sectorIndex;

  d.sectorKills = 0;
  d.bossSpawned = false;
  d.bossRingQ = 0;
  d.gravTicks = 0;
  d.freezeTicks = 0;

  d.holeTicks = 0;
  d.holeRadiusQ = 0;
  d.holeCooldown = 90;

  const bossSector = d.sectorIndex % 5 === 0;
  const step = contentRegistry.targetStepFor(d.mode);
  d.sectorTargetKills = bossSector ? 1 : d.sectorTargetKills + step;

  if (def.sectorSeconds > 0) d.sectorTicks = def.sectorSeconds * 120;
  else if (bossSector) d.sectorTicks = contentRegistry.bossSectorTicks();
  else d.sectorTicks = contentRegistry.sectorTicksFor(d.mode);

  d.sectorCleared = false;
  d.sectorClearTicks = 0;
  d.compressing = false;
  d.waveIndex = 0;
  d.spawnCooldownTicks = 60;

  w.wallInsetQ = 0;

  generateObstacles(w);
}
