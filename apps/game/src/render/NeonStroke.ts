import type { Batch } from '../gl/Batch';

export interface StrokeStyle {
  r: number;
  g: number;
  b: number;
  width: number;
  glowWidth: number;
  glowAlpha: number;
  coreAlpha: number;
}

export function fillSegment(
  b: Batch,
  x0: number, y0: number,
  x1: number, y1: number,
  width: number,
  r: number, g: number, bl: number, a: number,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.0001) return;

  const hw = width * 0.5;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy * hw;
  const ny = ux * hw;
  const ex = ux * hw;
  const ey = uy * hw;

  b.addQuad(
    x0 - ex + nx, y0 - ey + ny,
    x0 - ex - nx, y0 - ey - ny,
    x1 + ex - nx, y1 + ey - ny,
    x1 + ex + nx, y1 + ey + ny,
    r, g, bl, a,
  );
}

export function strokePolyline(
  glow: Batch,
  core: Batch,
  pts: Float64Array,
  n: number,
  closed: boolean,
  st: StrokeStyle,
): void {
  const segs = closed ? n : n - 1;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % n;
      const x0 = pts[i * 2];
      const y0 = pts[i * 2 + 1];
      const x1 = pts[j * 2];
      const y1 = pts[j * 2 + 1];

      if (pass === 0) {
        fillSegment(glow, x0, y0, x1, y1, st.glowWidth, st.r, st.g, st.b, st.glowAlpha * 0.35);
      } else if (pass === 1) {
        fillSegment(glow, x0, y0, x1, y1, st.glowWidth * 0.55, st.r, st.g, st.b, st.glowAlpha * 0.75);
      } else {
        fillSegment(core, x0, y0, x1, y1, st.width, 1, 1, 1, st.coreAlpha);
      }
    }
  }
}
