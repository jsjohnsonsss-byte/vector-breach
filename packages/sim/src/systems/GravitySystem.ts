import { ONE, div, fromInt, mul } from '../math/Fx';
import { length, normInto } from '../math/VecFx';
import { KIND_SINGULARITY } from '../core/EntityStore';
import type { World } from '../core/World';

/** Радиус искривления прицеливания: 280 единиц (Глава 4.2). */
export const BEND_RADIUS_Q = fromInt(280);
/** Максимальный «доворот» прицела к центру воронки. */
const MAX_BLEND_Q = fromInt(0.55);

const toSing = new Float64Array(2);
const blended = new Float64Array(2);

/**
 * Искривление направления прицеливания вблизи Сингулярности.
 * Применяется к одному и тому же вектору до расчёта предпросмотра и до
 * старта рывка, поэтому линия траектории точно совпадает с полётом.
 */
export function bendAimInto(
  w: World,
  dxQ: number,
  dyQ: number,
  out: Float64Array,
): void {
  out[0] = dxQ;
  out[1] = dyQ;

  const st = w.store;
  const p = w.playerIndex;
  if (p < 0 || !st.isAlive(p)) return;

  const px = st.x[p];
  const py = st.y[p];

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_SINGULARITY) continue;

    const ddx = st.x[i] - px;
    const ddy = st.y[i] - py;
    const dist = length(ddx, ddy);
    if (dist >= BEND_RADIUS_Q || dist === 0) continue;

    normInto(toSing, 0, ddx, ddy);
    if (toSing[0] === 0 && toSing[1] === 0) continue;

    const fall = ONE - div(dist, BEND_RADIUS_Q);
    const k = mul(MAX_BLEND_Q, fall);

    blended[0] = dxQ - mul(dxQ, k) + mul(toSing[0], k);
    blended[1] = dyQ - mul(dyQ, k) + mul(toSing[1], k);

    if (normInto(out, 0, blended[0], blended[1])) return;
    out[0] = dxQ;
    out[1] = dyQ;
    return;
  }
}
