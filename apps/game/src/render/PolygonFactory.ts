export function writeRegularPolygon(
  out: Float64Array,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotation: number,
): void {
  const step = (Math.PI * 2) / sides;
  for (let i = 0; i < sides; i++) {
    const a = rotation + step * i;
    out[i * 2] = cx + Math.cos(a) * radius;
    out[i * 2 + 1] = cy + Math.sin(a) * radius;
  }
}

export function polygonCapacity(sides: number): Float64Array {
  return new Float64Array(sides * 2);
}
