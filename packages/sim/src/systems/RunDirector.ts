import { fromInt } from '../math/Fx';
import {
  SECTOR_KILL_STEP,
  SECTOR_DURATION_TICKS,
} from '../core/RunState';
import { FACTION_ENEMY } from '../core/EntityStore';
import { crushPlayer } from './DamageSystem';
import type { World } from '../core/World';

/** Скорость сжатия стен: 0.3 единицы за подшаг физики (≈15 с до коллапса). */
export const COMPRESS_SPEED_Q = fromInt(0.3);
/** Технический потолок отступа стен. */
export const MAX_INSET_Q = fromInt(960);

/**
 * Таймер сектора считается по реальным тикам (120/с), а не по подшагам:
 * замедление времени не должно продлевать сектор.
 */
export function updateSectorTimer(w: World): void {
  const d = w.run;
  if (d.runOver) return;

  if (d.sectorCleared) {
    if (d.sectorClearTicks > 0) d.sectorClearTicks--;
    if (d.sectorClearTicks === 0) advanceSector(w);
    return;
  }

  if (d.sectorTicks > 0) d.sectorTicks--;
  if (d.sectorTicks === 0) d.compressing = true;
}

/**
 * Сжатие стен идёт внутри подшагов физики: во время прицеливания оно
 * замедляется вместе с миром, как и требует Глава 2.2.
 */
export function updateCompression(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver) return;

  w.wallInsetQ += COMPRESS_SPEED_Q;
  if (w.wallInsetQ > MAX_INSET_Q) w.wallInsetQ = MAX_INSET_Q;
}

/** Стены сошлись настолько, что игроку негде стоять — он раздавлен. */
export function checkCrush(w: World): void {
  const d = w.run;
  if (!d.compressing || d.runOver) return;

  const st = w.store;
  const p = w.playerIndex;
  if (p < 0 || !st.isAlive(p)) return;

  const r = st.radius[p];
  const safeW = w.arenaW - 2 * w.wallInsetQ;
  const safeH = w.arenaH - 2 * w.wallInsetQ;

  if (safeW <= 2 * r || safeH <= 2 * r) crushPlayer(w);
}

function advanceSector(w: World): void {
  const d = w.run;
  const st = w.store;

  // Автоматический сбор: остатки врагов уничтожаются, арена чистая.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    st.kill(i);
  }

  d.sectorIndex++;
  d.sectorKills = 0;
  d.sectorTargetKills += SECTOR_KILL_STEP;
  d.sectorTicks = SECTOR_DURATION_TICKS;
  d.sectorCleared = false;
  d.sectorClearTicks = 0;
  d.compressing = false;
  d.waveIndex = 0;
  d.spawnCooldownTicks = 60;

  w.wallInsetQ = 0;
}
