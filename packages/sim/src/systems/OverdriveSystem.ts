import { fromInt } from '../math/Fx';
import type { World } from '../core/World';

export const OVERDRIVE_MIN_Q = 1024;
export const OVERDRIVE_KILL_Q = fromInt(0.2);
export const OVERDRIVE_RICOCHET_Q = fromInt(0.5);
export const OVERDRIVE_PARRY_Q = fromInt(1.0);
export const OVERDRIVE_IDLE_TICKS = 420;
export const OVERDRIVE_DECAY_Q = 8;
export const OVERDRIVE_CASH_THRESHOLD_Q = 4096;

/** Потолок берётся из модификаторов: базовый из баланса, карта поднимает. */
export function bumpOverdrive(w: World, amountQ: number): void {
  const d = w.run;
  const cap = d.mods.overdriveMaxQ > 0 ? d.mods.overdriveMaxQ : 8192;
  const next = d.overdriveQ + amountQ;

  d.overdriveQ = next > cap ? cap : next;
  d.overdriveIdleTicks = OVERDRIVE_IDLE_TICKS;
  if (d.overdriveQ > d.bestOverdriveQ) d.bestOverdriveQ = d.overdriveQ;
}

export function decayOverdrive(w: World): void {
  const d = w.run;
  if (d.overdriveQ <= OVERDRIVE_MIN_Q) {
    if (d.overdriveQ < OVERDRIVE_MIN_Q) d.overdriveQ = OVERDRIVE_MIN_Q;
    return;
  }
  if (d.overdriveIdleTicks > 0) {
    d.overdriveIdleTicks--;
    return;
  }

  const step = OVERDRIVE_DECAY_Q / Math.max(1, d.mods.overdriveDecayDiv);
  d.overdriveQ -= Math.round(step);
  if (d.overdriveQ < OVERDRIVE_MIN_Q) d.overdriveQ = OVERDRIVE_MIN_Q;
}

export function halveOverdrive(w: World): void {
  const d = w.run;
  const half = Math.floor(d.overdriveQ / 2);
  d.overdriveQ = half < OVERDRIVE_MIN_Q ? OVERDRIVE_MIN_Q : half;
}

export function cashMultiplierQ(w: World): number {
  return w.run.overdriveQ >= OVERDRIVE_CASH_THRESHOLD_Q ? 2048 : 1024;
}
