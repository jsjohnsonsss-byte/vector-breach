import { fromFloat, fromInt, mul } from '../../math/Fx';
import { cosQ, sinQ, wrapTurn } from '../../math/TrigTable';
import { FACTION_ENEMY, KIND_WEAVER } from '../../core/EntityStore';
import type { World } from '../../core/World';

/** Ткач: два узла, связанных смертельным лучом. */
export const WEAVER_RADIUS = 20;
export const WEAVER_HP = 120;
export const WEAVER_SPEED_Q = fromFloat(300 / 120);
/** Жёсткая дистанция между узлами — 260 единиц (радиус орбиты 130). */
export const WEAVER_ORBIT_Q = fromInt(130);

const target = new Float64Array(2);

/**
 * Оба узла вращаются вокруг общего центра арены в противофазе, поэтому
 * дистанция между ними всегда равна 260 единицам, а луч проходит через
 * центр. Узел 0 — фаза 0, узел 1 — фаза половины оборота.
 */
export function updateWeaver(w: World, i: number): void {
  const st = w.store;

  const cx = w.arenaW >> 1;
  const cy = w.arenaH >> 1;

  const half = st.aiState[i] === 1 ? 2048 : 0;
  const turn = wrapTurn(128 + (w.tick >> 2) + half);

  target[0] = cx + mul(cosQ(turn), WEAVER_ORBIT_Q);
  target[1] = cy + mul(sinQ(turn), WEAVER_ORBIT_Q);

  const dx = target[0] - st.x[i];
  const dy = target[1] - st.y[i];
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist > 4) {
    const inv = 1 / dist;
    const speed = (WEAVER_SPEED_Q / 1024) * 1024;
    st.vx[i] = Math.round(dx * inv * speed);
    st.vy[i] = Math.round(dy * inv * speed);
  } else {
    st.vx[i] = 0;
    st.vy[i] = 0;
  }
}

/** Уничтожение одного узла мгновенно уничтожает второй. */
export function killWeaverPair(w: World, i: number): void {
  const st = w.store;
  const x = st.x[i];
  const y = st.y[i];

  for (let j = 0; j < st.capacity; j++) {
    if (j === i) continue;
    if (st.alive[j] === 0) continue;
    if (st.kind[j] !== KIND_WEAVER) continue;

    const dx = st.x[j] - x;
    const dy = st.y[j] - y;
    if (dx * dx + dy * dy > 0) {
      st.kill(j);
    }
  }
  void FACTION_ENEMY;
}
