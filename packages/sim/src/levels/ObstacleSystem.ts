import { damagePlayer } from '../systems/DamageSystem';
import { OBSTACLE_FLASH_TICKS } from './ObstacleSystemConst';
import type { World } from '../core/World';

export const HIT_X = 1;
export const HIT_Y = 2;

/**
 * Выталкивание из плит. Вспышку и точку удара фиксируем только для
 * игрока: иначе от касаний врагов начинается световая чехарда.
 */
export function resolveObstacles(w: World, i: number, canFlash: boolean): number {
  const st = w.store;
  const f = w.obstacles;
  if (f.rectCount === 0) return 0;

  let mask = 0;
  const r = st.radius[i];

  for (let k = 0; k < f.rectCount; k++) {
    const o = k * 4;
    const ox = f.rects[o];
    const oy = f.rects[o + 1];
    const hw = f.rects[o + 2] >> 1;
    const hh = f.rects[o + 3] >> 1;

    const dx = st.x[i] - ox;
    const dy = st.y[i] - oy;

    const px = hw + r - Math.abs(dx);
    const py = hh + r - Math.abs(dy);
    if (px <= 0 || py <= 0) continue;

    if (px < py) {
      st.x[i] += dx >= 0 ? px : -px;
      st.vx[i] = dx >= 0 ? Math.abs(st.vx[i]) : -Math.abs(st.vx[i]);
      mask |= HIT_X;
    } else {
      st.y[i] += dy >= 0 ? py : -py;
      st.vy[i] = dy >= 0 ? Math.abs(st.vy[i]) : -Math.abs(st.vy[i]);
      mask |= HIT_Y;
    }

    if (canFlash) {
      f.rectFlash[k] = OBSTACLE_FLASH_TICKS;
      f.rectHitX[k] = st.x[i];
      f.rectHitY[k] = st.y[i];
    }
  }

  return mask;
}

export function applyHazards(w: World): void {
  const d = w.run;
  const st = w.store;
  const p = w.playerIndex;

  if (p < 0 || !st.isAlive(p)) return;
  if (d.dead || d.victory || d.invulnTicks > 0) return;
  if (w.obstacles.hazardCount === 0) return;

  const f = w.obstacles;
  const pr = st.radius[p];

  for (let k = 0; k < f.hazardCount; k++) {
    const o = k * 3;
    const dx = st.x[p] - f.hazards[o];
    const dy = st.y[p] - f.hazards[o + 1];
    const rr = f.hazards[o + 2] + pr;
    if (dx * dx + dy * dy <= rr * rr) {
      damagePlayer(w);
      return;
    }
  }
}
