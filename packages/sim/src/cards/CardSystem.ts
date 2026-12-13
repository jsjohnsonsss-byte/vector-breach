import { CARD_DEFS, CARD_MAX_LEVEL, cardStat, makeMods } from './registry';
import { contentRegistry } from '../content/ContentRegistry';
import type { World } from '../core/World';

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

/** Пересчёт модификаторов. Все числа берутся из CARD_STATS. */
export function recompute(w: World): void {
  const d = w.run;
  const lv = d.cardLevels;
  const m = makeMods(contentRegistry.overdriveMaxQ());

  const at = (id: number): number => {
    const l = lv[id - 1];
    return l > 0 ? cardStat(id, l) : 0;
  };

  const v1 = at(1);
  if (v1 > 0) {
    m.bounceDamageQ = v1;
    m.extraBounces = 1;
  }

  m.vampirismQ = at(2);
  m.ramDamageQ = at(3) * 1024;
  m.phaseShield = at(4) > 0;

  const fan = at(5);
  if (fan > 0) {
    m.parryFan = fan;
    m.parryResetPulse = true;
  }

  m.arcTargets = at(6);
  m.overloadEvery = at(7);
  m.parryRadiusBonusQ = at(8);

  const grav = at(9);
  if (grav > 0) {
    m.gravityTrail = true;
    m.gravityTicks = grav;
  }

  m.deathShards = at(10);
  m.blackHole = at(11) > 0;
  m.massDistortQ = at(12);

  const slow = at(13);
  if (slow > 0) {
    m.slowScaleQ = slow;
    m.focusTicks = 480;
  }

  const od = at(14);
  if (od > 0) {
    m.overdriveMaxQ = Math.max(m.overdriveMaxQ, od);
    m.overdriveDecayDiv = 2;
  }

  const cash = at(15);
  if (cash > 0) {
    m.cashDamage = true;
    m.cashStepQ = cash;
  }

  const rw = at(16);
  if (rw > 0) {
    m.rewind = true;
    m.rewindHp = rw;
  }

  d.mods = m;
  d.maxBounces = 3 + m.extraBounces;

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
}

export function addCard(w: World, cardIdx: number): boolean {
  const d = w.run;
  if (cardIdx < 0 || cardIdx >= CARD_DEFS.length) return false;
  if (d.cardLevels[cardIdx] >= CARD_MAX_LEVEL) return false;

  d.cardLevels[cardIdx]++;
  d.cardCount++;
  recompute(w);
  return true;
}

function isLocked(w: World, cardIdx: number): boolean {
  const d = w.run;
  if (d.cardLevels[cardIdx] >= CARD_MAX_LEVEL) return true;
  if (cardIdx === 11 && d.cardLevels[8] === 0 && d.cardLevels[10] === 0) return true;
  return false;
}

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
