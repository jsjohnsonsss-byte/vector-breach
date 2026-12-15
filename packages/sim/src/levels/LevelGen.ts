import { MODE_PUZZLE, MODE_SPRINT } from '../modes/ModeTypes';
import { modeOverride } from '../modes/ModeAdmin';
import type { World } from '../core/World';

export const MAX_RECTS = 6;
export const MAX_HAZARDS = 5;

const Q = 1024;

export class ObstacleField {
  rectCount = 0;
  readonly rects = new Float64Array(MAX_RECTS * 4);
  readonly rectFlash = new Int32Array(MAX_RECTS);
  readonly rectHitX = new Int32Array(MAX_RECTS);
  readonly rectHitY = new Int32Array(MAX_RECTS);
  hazardCount = 0;
  readonly hazards = new Float64Array(MAX_HAZARDS * 3);

  clear(): void {
    this.rectCount = 0;
    this.hazardCount = 0;
    this.rectFlash.fill(0);
  }

  decay(): void {
    for (let i = 0; i < MAX_RECTS; i++) {
      if (this.rectFlash[i] > 0) this.rectFlash[i]--;
    }
  }
}

function overlaps(
  ax: number, ay: number, aw: number, ah: number,
  bx: number, by: number, bw: number, bh: number,
  margin: number,
): boolean {
  return (
    Math.abs(ax - bx) * 2 < aw + bw + margin &&
    Math.abs(ay - by) * 2 < ah + bh + margin
  );
}

/**
 * Генерация препятствий. Сложность меняет карту, а админские флаги
 * plates/hazards могут полностью отключить барьеры или ловушки.
 */
export function generateObstacles(w: World): void {
  const f = w.obstacles;
  f.clear();

  const d = w.run;
  if (d.mode === MODE_PUZZLE || d.mode === MODE_SPRINT) return;

  const ov = modeOverride(d.mode);
  const wantPlates = ov.plates !== false;
  const wantHazards = ov.hazards !== false;

  const level = d.sectorIndex;
  const diff = Math.max(0, Math.min(4, d.difficulty));

  const rectFrom = Math.max(1, 4 - diff);
  const hazardFrom = Math.max(1, rectFrom + 2 - Math.floor(diff / 2));

  const rng = w.rng[7];
  const aw = w.arenaW;
  const ah = w.arenaH;
  const cx = aw >> 1;
  const cy = ah >> 1;

  const extra = Math.floor((level - rectFrom) / 2) + 1 + diff;
  const wantRects = wantPlates && level >= rectFrom ? Math.min(MAX_RECTS, extra) : 0;

  const hazardsWanted =
    wantHazards && level >= hazardFrom
      ? Math.min(MAX_HAZARDS, 1 + Math.floor(diff / 2) + Math.floor((level - hazardFrom) / 2))
      : 0;

  const marginQ = 60 * Q;
  const keepoutQ = 300 * Q;

  for (let i = 0; i < wantRects; i++) {
    for (let attempt = 0; attempt < 28; attempt++) {
      const ang = rng.nextFloat01() * Math.PI * 2;
      const dist = 380 * Q + rng.nextFloat01() * 300 * Q;
      const px = cx + Math.round(Math.cos(ang) * dist);
      const py = cy + Math.round(Math.sin(ang) * dist * 1.35);

      const rw = (90 + Math.floor(rng.nextFloat01() * 120)) * Q;
      const rh = (90 + Math.floor(rng.nextFloat01() * 120)) * Q;
      const halfW = rw >> 1;
      const halfH = rh >> 1;

      if (px - halfW < marginQ || py - halfH < marginQ) continue;
      if (px + halfW > aw - marginQ || py + halfH > ah - marginQ) continue;
      if (Math.abs(px - cx) < keepoutQ && Math.abs(py - cy) < keepoutQ) continue;

      let bad = false;
      for (let k = 0; k < f.rectCount; k++) {
        const o = k * 4;
        if (overlaps(px, py, rw, rh, f.rects[o], f.rects[o + 1], f.rects[o + 2], f.rects[o + 3], 260 * Q)) {
          bad = true;
          break;
        }
      }
      if (bad) continue;

      const o = f.rectCount * 4;
      f.rects[o] = px;
      f.rects[o + 1] = py;
      f.rects[o + 2] = rw;
      f.rects[o + 3] = rh;
      f.rectHitX[f.rectCount] = px;
      f.rectHitY[f.rectCount] = py;
      f.rectCount++;
      break;
    }
  }

  for (let i = 0; i < hazardsWanted; i++) {
    for (let attempt = 0; attempt < 28; attempt++) {
      const px = marginQ + rng.rangeQ(0, aw - marginQ * 2);
      const py = marginQ + rng.rangeQ(0, ah - marginQ * 2);
      const hr = (34 + Math.floor(rng.nextFloat01() * 28)) * Q;

      if (Math.abs(px - cx) < 260 * Q && Math.abs(py - cy) < 260 * Q) continue;

      let bad = false;
      for (let k = 0; k < f.hazardCount; k++) {
        const o = k * 3;
        const dx = px - f.hazards[o];
        const dy = py - f.hazards[o + 1];
        const minD = hr + f.hazards[o + 2] + 200 * Q;
        if (dx * dx + dy * dy < minD * minD) {
          bad = true;
          break;
        }
      }
      if (bad) continue;

      const o = f.hazardCount * 3;
      f.hazards[o] = px;
      f.hazards[o + 1] = py;
      f.hazards[o + 2] = hr;
      f.hazardCount++;
      break;
    }
  }
}
