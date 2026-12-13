import { ONE, mul, div, sqrt } from './Fx';

export function lengthSq(dx: number, dy: number): number {
  return mul(dx, dx) + mul(dy, dy);
}

export function length(dx: number, dy: number): number {
  return sqrt(lengthSq(dx, dy));
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return length(bx - ax, by - ay);
}

export function dot(ax: number, ay: number, bx: number, by: number): number {
  return mul(ax, bx) + mul(ay, by);
}

export function cross(ax: number, ay: number, bx: number, by: number): number {
  return mul(ax, by) - mul(ay, bx);
}

export function normInto(
  out: Float64Array,
  offset: number,
  dx: number,
  dy: number,
): boolean {
  const len = length(dx, dy);
  if (len === 0) {
    out[offset] = 0;
    out[offset + 1] = 0;
    return false;
  }
  out[offset] = div(dx, len);
  out[offset + 1] = div(dy, len);
  return true;
}

export function reflectInto(
  out: Float64Array,
  offset: number,
  dx: number,
  dy: number,
  nx: number,
  ny: number,
): void {
  const d = dot(dx, dy, nx, ny);
  const k = mul(d, 2 * ONE);
  out[offset] = dx - mul(k, nx);
  out[offset + 1] = dy - mul(k, ny);
}

export function rotateInto(
  out: Float64Array,
  offset: number,
  x: number,
  y: number,
  cosQ: number,
  sinQ: number,
): void {
  out[offset] = mul(x, cosQ) - mul(y, sinQ);
  out[offset + 1] = mul(x, sinQ) + mul(y, cosQ);
}
