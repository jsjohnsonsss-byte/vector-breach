/**
 * Огибающие и плавные переходы. Все значения в секундах относительно
 * текущего времени AudioContext. Экспоненциальные рампы не допускают
 * нуля, поэтому минимальное значение — 0.0001.
 */
const FLOOR = 0.0001;

export function pluck(
  param: AudioParam,
  t0: number,
  peak: number,
  attack: number,
  decay: number,
): number {
  const top = Math.max(FLOOR, peak);
  param.cancelScheduledValues(t0);
  param.setValueAtTime(FLOOR, t0);
  param.exponentialRampToValueAtTime(top, t0 + attack);
  param.exponentialRampToValueAtTime(FLOOR, t0 + attack + decay);
  return t0 + attack + decay;
}

export function fade(param: AudioParam, t0: number, target: number, seconds: number): void {
  param.cancelScheduledValues(t0);
  param.setValueAtTime(param.value, t0);
  param.linearRampToValueAtTime(target, t0 + seconds);
}

export function glide(param: AudioParam, t0: number, target: number, seconds: number): void {
  param.cancelScheduledValues(t0);
  param.setTargetAtTime(target, t0, Math.max(0.005, seconds / 3));
}
