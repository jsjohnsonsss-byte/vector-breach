/**
 * Здоровье персонажа отображается количеством граней многоугольника:
 * 5 — пятиугольник (база), 4 — квадрат, 3 — треугольник.
 * 2 — прямая линия, 1 — критический крест с аварийным кольцом.
 * Больше 6 — шестиугольник плюс внешние дуги брони (подключается в S9).
 */

export const HP_SIDES_MAX = 6;

export function sidesForHp(hp: number): number {
  if (hp >= HP_SIDES_MAX) return HP_SIDES_MAX;
  if (hp <= 3) return 3;
  return hp;
}

export function isLineForm(hp: number): boolean {
  return hp === 2;
}

export function isCriticalForm(hp: number): boolean {
  return hp <= 1;
}
