/**
 * Детерминированная арифметика с фиксированной запятой Q10 (1.0 = 1024).
 * Представление: обычные JS-числа-целые. Точность гарантирована, пока
 * произведение операндов не выходит за 2^53 — рабочий предел |a|,|b| ≤ 2^24.
 */

export const SHIFT = 10;
export const ONE = 1 << SHIFT;
export const HALF = ONE >> 1;
export const FX_LIMIT = 1 << 24;
export const INT_MAX = 2147483647;
export const INT_MIN = -2147483648;

export function fromInt(v: number): number {
  return v * ONE;
}

export function fromFloat(v: number): number {
  return Math.round(v * ONE);
}

export function toFloat(v: number): number {
  return v / ONE;
}

export function toInt(v: number): number {
  return Math.trunc(v / ONE);
}

export function toIntRound(v: number): number {
  return Math.trunc((v + (v >= 0 ? HALF : -HALF)) / ONE);
}

export function abs(v: number): number {
  return v < 0 ? -v : v;
}

export function sign(v: number): number {
  return v > 0 ? 1 : v < 0 ? -1 : 0;
}

export function min(a: number, b: number): number {
  return a < b ? a : b;
}

export function max(a: number, b: number): number {
  return a > b ? a : b;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mul(a: number, b: number): number {
  const neg = a < 0 !== b < 0;
  const p = Math.floor((abs(a) * abs(b)) / ONE);
  return neg ? -p : p;
}

export function div(a: number, b: number): number {
  if (b === 0) return a >= 0 ? INT_MAX : INT_MIN;
  const neg = a < 0 !== b < 0;
  const q = Math.floor((abs(a) * ONE) / abs(b));
  return neg ? -q : q;
}

export function mulDiv(a: number, b: number, c: number): number {
  if (c === 0) return 0;
  const neg = (a < 0 !== b < 0) !== c < 0;
  const q = Math.floor((abs(a) * abs(b)) / abs(c));
  return neg ? -q : q;
}

export function sqrt(v: number): number {
  if (v <= 0) return 0;
  const x = v * ONE;
  let r = Math.floor(Math.sqrt(x));
  while (r > 0 && r * r > x) r--;
  while ((r + 1) * (r + 1) <= x) r++;
  return r;
}

export function lerp(a: number, b: number, t: number): number {
  return a + mul(b - a, t);
}

export function roundHalf(v: number): number {
  return Math.floor((v + HALF) / ONE) * ONE;
}
