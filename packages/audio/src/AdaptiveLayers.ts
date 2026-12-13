/**
 * Плотность музыки: 0 — минимум, 4 — максимум. Растёт плавно вместе
 * с множителем Перегрева, а при просадке fps верхние уровни отсекаются,
 * чтобы не появился треск.
 */
export function intensityFor(overdriveMult: number, quality: number): number {
  let level = 0;
  if (overdriveMult >= 2) level = 1;
  if (overdriveMult >= 3.5) level = 2;
  if (overdriveMult >= 5.5) level = 3;
  if (overdriveMult >= 8) level = 4;

  if (quality < 0.45) return Math.min(level, 1);
  if (quality < 0.75) return Math.min(level, 2);
  return level;
}
