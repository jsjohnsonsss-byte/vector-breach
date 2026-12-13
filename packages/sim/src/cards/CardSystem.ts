import {
  CARD_DEFS,
  CARD_MAX_LEVEL,
  CARDS_PER_CLASS,
  CLASS_ANOMALY,
  CLASS_KINETIC,
  CLASS_RESONANCE,
  CLASS_TACT,
  makeMods,
} from './registry';
import type { World } from '../core/World';

/** Синергии: биты маски. */
export const SYN_BALL_LIGHTNING = 1 << 0;
export const SYN_WORMHOLE = 1 << 1;
export const SYN_COLLAPSAR = 1 << 2;
export const SYN_TACHYON = 1 << 3;
export const SYN_CHRONO = 1 << 4;
export const SYN_TIME_LOOP = 1 << 5;

export const SYNERGY_NAMES = [
  'ШАРОВАЯ МОЛНИЯ',
  'ЧЕРВОТОЧИНА',
  'КОЛЛАПСАР',
  'ТАХИОННЫЙ СЛЕД',
  'ХРОНО-РЕЗОНАНС',
  'ВРЕМЕННАЯ ПЕТЛЯ',
];

const PAIR_SYNERGY: Record<string, number> = {
  '0:1': SYN_BALL_LIGHTNING,
  '0:2': SYN_WORMHOLE,
  '1:2': SYN_COLLAPSAR,
  '0:3': SYN_TACHYON,
  '1:3': SYN_CHRONO,
  '2:3': SYN_TIME_LOOP,
};

export function cardClassByIdx(idx: number): number {
  return idx >= 0 && idx < CARD_DEFS.length ? CARD_DEFS[idx].cls : -1;
}

/** Пересчёт модификаторов и активных синергий после любой смены карт. */
export function recompute(w: World): void {
  const d = w.run;
  const lv = d.cardLevels;
  const m = makeMods();

  if (lv[0] > 0) {
    m.bounceDamageQ = [0, 512, 768, 1024][lv[0]];
    m.extraBounces = 1;
  }
  if (lv[1] > 0) m.vampirismQ = [0, 256, 410, 614][lv[1]];
  if (lv[2] > 0) m.ramDamageQ = 120 * 1024;
  if (lv[3] > 0) m.phaseShield = true;

  if (lv[4] > 0) {
    m.parryFan = [0, 3, 4, 5][lv[4]];
    m.parryResetPulse = true;
  }
  if (lv[5] > 0) {
    m.arcTargets = [0, 2, 3, 4][lv[5]];
    m.arcDamageQ = 80 * 1024;
  }
  if (lv[6] > 0) m.overloadEvery = 3;
  if (lv[7] > 0) m.parryRadiusBonusQ = 358;

  if (lv[8] > 0) m.gravityTrail = true;
  if (lv[9] > 0) {
    m.deathShards = [0, 4, 6, 8][lv[9]];
    m.deathShardDamageQ = 60 * 1024;
  }
  if (lv[10] > 0) m.blackHole = true;
  if (lv[11] > 0) m.massDistortQ = [0, 358, 512, 717][lv[11]];

  if (lv[12] > 0) {
    m.slowScaleQ = 51;
    m.focusTicks = 480;
  }
  if (lv[13] > 0) {
    m.overdriveMaxQ = 12288;
    m.overdriveDecayDiv = 2;
  }
  if (lv[14] > 0) m.cashDamage = true;
  if (lv[15] > 0) m.rewind = true;

  d.mods = m;
  d.maxBounces = 3 + m.extraBounces;

  // Классы: карта любого уровня считается взятой.
  const cls = [0, 0, 0, 0];
  for (let i = 0; i < CARD_DEFS.length; i++) {
    if (lv[i] > 0) cls[CARD_DEFS[i].cls]++;
  }

  let mask = 0;
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      if (cls[a] >= 2 && cls[b] >= 2) mask |= PAIR_SYNERGY[`${a}:${b}`];
    }
  }
  d.synergyMask = mask;
  void CARDS_PER_CLASS;
  void CLASS_KINETIC;
  void CLASS_RESONANCE;
  void CLASS_ANOMALY;
  void CLASS_TACT;
}

/** Добавление уровня карты. Возвращает true, если карта была применена. */
export function addCard(w: World, cardIdx: number): boolean {
  const d = w.run;
  if (cardIdx < 0 || cardIdx >= CARD_DEFS.length) return false;
  if (d.cardLevels[cardIdx] >= CARD_MAX_LEVEL) return false;

  d.cardLevels[cardIdx]++;
  d.cardCount++;
  recompute(w);
  return true;
}

/** Причина, по которой карта не может выпасть (гейт «Искажения массы»). */
function isLocked(w: World, cardIdx: number): boolean {
  const d = w.run;
  if (d.cardLevels[cardIdx] >= CARD_MAX_LEVEL) return true;

  // «Искажение массы» не выпадает без источника гравитации.
  if (cardIdx === 11 && d.cardLevels[8] === 0 && d.cardLevels[10] === 0) return true;
  return false;
}

/**
 * Три карты на выбор. Сид берётся из потока №3 — добавление карты не
 * сдвигает случайности арены, спавна и лута.
 * До 4-го сектора предлагаются разные классы, дальше 70% шанс на
 * уже выбранный класс (Глава 6.1).
 */
export function rollOffers(w: World): void {
  const d = w.run;
  const rng = w.rng[3];
  const sector = d.sectorIndex;

  const pool: number[] = [];
  for (let i = 0; i < CARD_DEFS.length; i++) {
    if (!isLocked(w, i)) pool.push(i);
  }
  if (pool.length === 0) {
    d.offerCount = 0;
    return;
  }

  const ownedClasses: number[] = [];
  for (let c = 0; c < 4; c++) {
    let n = 0;
    for (let i = 0; i < CARD_DEFS.length; i++) {
      if (d.cardLevels[i] > 0 && CARD_DEFS[i].cls === c) n++;
    }
    if (n >= 2) ownedClasses.push(c);
  }

  let count = 0;
  for (let attempt = 0; attempt < 64 && count < 3; attempt++) {
    let idx = pool[rng.nextInt(pool.length)];

    if (sector >= 4 && ownedClasses.length > 0) {
      if (rng.nextInt(100) < 70) {
        const want = ownedClasses[rng.nextInt(ownedClasses.length)];
        for (let k = 0; k < pool.length; k++) {
          const cand = pool[(rng.nextInt(pool.length) + k) % pool.length];
          if (CARD_DEFS[cand].cls === want) {
            idx = cand;
            break;
          }
        }
      }
    }

    let dup = false;
    for (let k = 0; k < count; k++) {
      if (d.offerIds[k] === idx) dup = true;
      else if (sector < 4 && CARD_DEFS[d.offerIds[k]].cls === CARD_DEFS[idx].cls) dup = true;
    }
    if (dup) continue;

    d.offerIds[count++] = idx;
  }

  d.offerCount = count;
}

export function hasSynergy(w: World, bit: number): boolean {
  return (w.run.synergyMask & bit) !== 0;
}
