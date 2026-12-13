import { fromInt } from '../math/Fx';
import type { World } from '../core/World';

/** Нижняя граница множителя: x1.0. */
export const OVERDRIVE_MIN_Q = 1024;
/** Верхняя граница: x8.0 (повышается модулем «Форсаж ядра»). */
export const OVERDRIVE_MAX_Q = 8192;
/** Убийство: +0.2. */
export const OVERDRIVE_KILL_Q = fromInt(0.2);
/** Убийство рикошетом: +0.5. */
export const OVERDRIVE_RICOCHET_Q = fromInt(0.5);
/** Успешное парирование: +1.0. */
export const OVERDRIVE_PARRY_Q = fromInt(1.0);
/** Множитель не растёт 3.5 секунды — начинает падать. */
export const OVERDRIVE_IDLE_TICKS = 420;
/** Скорость падения: 1.0 множителя примерно за секунду. */
export const OVERDRIVE_DECAY_Q = 8;
/** С этой отметки (x4.0) Кэш удваивается. */
export const OVERDRIVE_CASH_THRESHOLD_Q = 4096;

export function bumpOverdrive(w: World, amountQ: number): void {
  const d = w.run;
  const next = d.overdriveQ + amountQ;
  d.overdriveQ = next > d.overdriveMaxQ ? d.overdriveMaxQ : next;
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
  d.overdriveQ -= OVERDRIVE_DECAY_Q;
  if (d.overdriveQ < OVERDRIVE_MIN_Q) d.overdriveQ = OVERDRIVE_MIN_Q;
}

/** Получение урона сокращает текущий множитель вдвое. */
export function halveOverdrive(w: World): void {
  const d = w.run;
  const half = Math.floor(d.overdriveQ / 2);
  d.overdriveQ = half < OVERDRIVE_MIN_Q ? OVERDRIVE_MIN_Q : half;
}

/** Множитель выпадения Кэша: 1.0 или 2.0 (в Q10). */
export function cashMultiplierQ(w: World): number {
  return w.run.overdriveQ >= OVERDRIVE_CASH_THRESHOLD_Q ? 2048 : 1024;
}
