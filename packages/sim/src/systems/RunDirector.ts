import { fromInt } from '../math/Fx';
import { FACTION_ENEMY, KIND_PROJECTILE } from '../core/EntityStore';
import { crushPlayer } from './DamageSystem';
import { rollOffers } from '../cards/CardSystem';
import {
  allowCardPick,
  allowCompression,
  compressionSpeedQ,
  retargetSector,
  ruleFor,
  sectorCleared,
  sectorSecondsFor,
  sectorTimeout,
  terminalAfterMode,
  updateMode,
} from '../modes/ModeDirector';
import { generateObstacles } from '../levels/LevelGen';
import type { World } from '../core/World';

export const COMPRESS_SPEED_Q = fromInt(0.3);
export const MAX_INSET_Q = fromInt(960);

export function extendSectorTimer(w: World, ticks: number): void {
  w.run.sectorTicks += ticks;
}

/**
 * Таймер, зачистка и сжатие — раздельно. Раньше ранний выход по
 * «сжатие запрещено» блокировал и таймер, и обработку зачистки:
 * спринт не заканчивался, лабиринт не закрывался.
 */
export function updateSectorTimer(w: World): void {
  const d = w.run;
  if (d.runOver || d.victory) return;
  if (d.pendingCardPick || d.pendingTerminal) return;

  updateMode(w);
  if (d.runOver || d.victory) return;

  if (d.sectorCleared) {
    if (d.sectorClearTicks > 0) d.sectorClearTicks--;
    if (d.sectorClearTicks === 0) finishSector(w);
    return;
  }

  const sec = sectorSecondsFor(w);
  if (sec <= 0) return;

  if (d.sectorTicks > 0) d.sectorTicks--;
  if (d.sectorTicks > 0) return;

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

  d.compressing = allowCompression(w);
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
    const finished = d.sectorIndex;
    if (terminalAfterMode(w, finished)) {
      d.pendingTerminal = true;
      return;
    }
    advanceSector(w);
    return;
  }

  rollOffers(w);
  d.pendingCardPick = true;

  const finished = d.sectorIndex;
  d.afterPickTerminal = terminalAfterMode(w, finished);
}

export function updateCompression(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver || d.sandbox) return;
  if (!allowCompression(w)) return;

  const speed = compressionSpeedQ(w);
  if (speed <= 0) return;

  w.wallInsetQ += speed;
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

/** Переход к следующему сектору. Номер сектора задаёт правило. */
export function advanceSector(w: World): void {
  const d = w.run;
  const st = w.store;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    st.kill(i);
  }

  const rule = ruleFor(d.mode);
  d.sectorIndex = rule.nextSector(w);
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
