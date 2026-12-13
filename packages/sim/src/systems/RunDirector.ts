import { fromInt } from '../math/Fx';
import {
  BOSS_SECTOR_DURATION_TICKS,
  SECTOR_DURATION_TICKS,
  SECTOR_KILL_STEP,
} from '../core/RunState';
import { FACTION_ENEMY, KIND_PROJECTILE } from '../core/EntityStore';
import { crushPlayer } from './DamageSystem';
import { rollOffers } from '../cards/CardSystem';
import type { World } from '../core/World';

export const COMPRESS_SPEED_Q = fromInt(0.3);
export const MAX_INSET_Q = fromInt(960);

export function extendSectorTimer(w: World, ticks: number): void {
  w.run.sectorTicks += ticks;
}

export function updateSectorTimer(w: World): void {
  const d = w.run;
  if (d.runOver) return;
  if (d.pendingCardPick || d.pendingTerminal) return;

  if (d.sectorCleared) {
    if (d.sectorClearTicks > 0) d.sectorClearTicks--;
    if (d.sectorClearTicks === 0) openCardPick(w);
    return;
  }

  if (d.sectorTicks > 0) d.sectorTicks--;
  if (d.sectorTicks === 0) d.compressing = true;
}

function openCardPick(w: World): void {
  const d = w.run;
  rollOffers(w);
  d.pendingCardPick = true;

  const finished = d.sectorIndex;
  d.afterPickTerminal = finished === 5 || finished === 8;
}

export function updateCompression(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver) return;

  w.wallInsetQ += COMPRESS_SPEED_Q;
  if (w.wallInsetQ > MAX_INSET_Q) w.wallInsetQ = MAX_INSET_Q;

  compressEnemies(w);
}

/**
 * Сжатие действует на всех, а не только на игрока: врагов вдавливает
 * внутрь сужающейся арены, а когда места не остаётся — уничтожает.
 * Без этого они оставались за стеной и цели недостижимы.
 */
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

    // Места для врага больше нет — стены его раздавили.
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
  if (!d.compressing || d.runOver) return;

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

/** Переход к следующему сектору. Вызывается после карты и терминала. */
export function advanceSector(w: World): void {
  const d = w.run;
  const st = w.store;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    st.kill(i);
  }

  d.sectorIndex++;
  d.sectorKills = 0;
  d.bossSpawned = false;
  d.bossRingQ = 0;
  d.gravTicks = 0;
  d.freezeTicks = 0;

  const bossSector = d.sectorIndex % 5 === 0;
  d.sectorTargetKills = bossSector ? 1 : d.sectorTargetKills + SECTOR_KILL_STEP;
  d.sectorTicks = bossSector ? BOSS_SECTOR_DURATION_TICKS : SECTOR_DURATION_TICKS;

  d.sectorCleared = false;
  d.sectorClearTicks = 0;
  d.compressing = false;
  d.waveIndex = 0;
  d.spawnCooldownTicks = 60;

  w.wallInsetQ = 0;

  if (d.mods.blackHole) {
    const rng = w.rng[6];
    d.holeTicks = d.sectorTicks;
    d.holeX = rng.rangeQ(fromInt(240), w.arenaW - fromInt(240));
    d.holeY = rng.rangeQ(fromInt(340), w.arenaH - fromInt(340));
  }
}
