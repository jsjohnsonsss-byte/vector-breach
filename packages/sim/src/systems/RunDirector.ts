import { fromInt } from '../math/Fx';
import { FACTION_ENEMY, KIND_PROJECTILE } from '../core/EntityStore';
import { crushPlayer } from './DamageSystem';
import { rollOffers } from '../cards/CardSystem';
import {
  allowCardPick,
  allowCompression,
  retargetSector,
  ruleFor,
  sectorCleared,
  sectorTimeout,
  updateMode,
} from '../modes/ModeDirector';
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

  if (!allowCompression(w)) return;

  if (d.sectorCleared) {
    if (d.sectorClearTicks > 0) d.sectorClearTicks--;
    if (d.sectorClearTicks === 0) finishSector(w);
    return;
  }

  if (d.sectorTicks > 0) d.sectorTicks--;
  if (d.sectorTicks === 0) {
    const out = sectorTimeout(w);
    if (out === 'victory') {
      d.victory = true;
      d.runOver = true;
      return;
    }
    if (out === 'advance') {
      finishSector(w);
      return;
    }
    d.compressing = true;
  }
}

/** Зачистка сектора: спрашиваем правило, что делать дальше. */
export function finishSector(w: World): void {
  const d = w.run;
  const out = sectorCleared(w);

  if (out === 'victory') {
    d.victory = true;
    d.runOver = true;
    return;
  }

  if (out !== 'advance') {
    d.sectorClearTicks = 0;
    return;
  }

  if (!allowCardPick(w)) {
    // Карты не предлагаются, но терминал может быть положен.
    const finished = d.sectorIndex;
    if (ruleFor(d.mode).terminalAfter(finished)) {
      d.pendingTerminal = true;
      return;
    }
    advanceSector(w);
    return;
  }

  rollOffers(w);
  d.pendingCardPick = true;

  const finished = d.sectorIndex;
  d.afterPickTerminal = ruleFor(d.mode).terminalAfter(finished);
}

export function updateCompression(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver || d.sandbox) return;
  if (!allowCompression(w)) return;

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

/** Переход к следующему сектору. Все решения — за правилом режима. */
export function advanceSector(w: World): void {
  const d = w.run;
  const st = w.store;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    st.kill(i);
  }

  d.sectorIndex++;
  if (d.sectorIndex > d.endlessDepth) d.endlessDepth = d.sectorIndex;

  d.sectorKills = 0;
  d.bossSpawned = false;
  d.bossRingQ = 0;
  d.gravTicks = 0;
  d.freezeTicks = 0;
  d.holeTicks = 0;
  d.holeRadiusQ = 0;
  d.holeCooldown = 90;
  d.sectorCleared = false;
  d.sectorClearTicks = 0;
  d.compressing = false;
  d.waveIndex = 0;
  d.spawnCooldownTicks = 60;

  w.wallInsetQ = 0;

  retargetSector(w);
  generateObstacles(w);
}

export function modeRuleId(w: World): number {
  return ruleFor(w.run.mode).id;
}
