import { mul } from '../math/Fx';

/** Длина шага трассировки предпросмотра: 12 виртуальных единиц. */
const STEP_Q = 12 * 1024;

/**
 * Трассирует путь рывка с отражениями от прямоугольной арены.
 *
 * Возвращает упакованное число: старшие биты — количество точек,
 * младшие 8 бит — число отскоков. Так предпросмотр не выделяет память
 * и не создаёт объекты на каждый кадр.
 *
 * То же правило отражения использует и физика рывка, поэтому линия
 * предпросмотра совпадает с фактическим полётом.
 */
export function tracePath(
  outX: Float64Array,
  outY: Float64Array,
  cap: number,
  x0Q: number,
  y0Q: number,
  dirXQ: number,
  dirYQ: number,
  distQ: number,
  arenaW: number,
  arenaH: number,
  radiusQ: number,
  maxBounces: number,
): number {
  const minX = radiusQ;
  const maxX = arenaW - radiusQ;
  const minY = radiusQ;
  const maxY = arenaH - radiusQ;

  let x = x0Q;
  let y = y0Q;
  let dx = dirXQ;
  let dy = dirYQ;
  let remaining = distQ;
  let bounces = 0;
  let count = 0;

  if (cap < 2) return 0;
  outX[0] = x;
  outY[0] = y;
  count = 1;

  while (remaining > 0 && count < cap) {
    const step = remaining < STEP_Q ? remaining : STEP_Q;
    x += mul(dx, step);
    y += mul(dy, step);
    remaining -= step;

    if (x < minX) {
      x = minX + (minX - x);
      dx = -dx;
      bounces++;
    } else if (x > maxX) {
      x = maxX - (x - maxX);
      dx = -dx;
      bounces++;
    }
    if (y < minY) {
      y = minY + (minY - y);
      dy = -dy;
      bounces++;
    } else if (y > maxY) {
      y = maxY - (y - maxY);
      dy = -dy;
      bounces++;
    }

    if (x < minX) x = minX;
    else if (x > maxX) x = maxX;
    if (y < minY) y = minY;
    else if (y > maxY) y = maxY;

    outX[count] = x;
    outY[count] = y;
    count++;

    if (bounces > maxBounces) break;
  }

  return (count << 8) | (bounces & 0xff);
}
