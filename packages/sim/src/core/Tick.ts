import type { World } from './World';
import { wrapAngle } from './EntityStore';

export const TICKS_PER_SECOND = 120;

const PRIME = 0x01000193;

function mix32(h: number, v: number): number {
  return Math.imul(h ^ v, PRIME) >>> 0;
}

/**
 * Один тик симуляции. Порядок систем фиксирован и никогда не меняется —
 * иначе разъедется детерминизм и реплеи перестанут воспроизводиться.
 *
 * 1. Аварийные таймеры жизни (объект обязан вернуться в пул).
 * 2. Интеграция позиции.
 * 3. Столкновение со стенами арены + вращение.
 * 4. Хеш состояния.
 * 5. Инкремент тика.
 */
export function stepWorld(w: World): void {
  const st = w.store;

  // 1. Таймеры жизни: страховка от утечки объектов из пула.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    const life = st.lifeTicks[i];
    if (life > 0) {
      const next = life - 1;
      st.lifeTicks[i] = next;
      if (next === 0) st.kill(i);
    }
  }

  // 2. Интеграция.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    st.x[i] += st.vx[i];
    st.y[i] += st.vy[i];
  }

  // 3. Стены арены: отражение по нормали и жёсткий кламп внутрь.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;

    const r = st.radius[i];
    const minX = r;
    const maxX = w.arenaW - r;
    const minY = r;
    const maxY = w.arenaH - r;

    if (st.x[i] < minX) {
      st.x[i] = minX + (minX - st.x[i]);
      st.vx[i] = -st.vx[i];
    } else if (st.x[i] > maxX) {
      st.x[i] = maxX - (st.x[i] - maxX);
      st.vx[i] = -st.vx[i];
    }
    if (st.y[i] < minY) {
      st.y[i] = minY + (minY - st.y[i]);
      st.vy[i] = -st.vy[i];
    } else if (st.y[i] > maxY) {
      st.y[i] = maxY - (st.y[i] - maxY);
      st.vy[i] = -st.vy[i];
    }

    if (st.x[i] < minX) st.x[i] = minX;
    else if (st.x[i] > maxX) st.x[i] = maxX;
    if (st.y[i] < minY) st.y[i] = minY;
    else if (st.y[i] > maxY) st.y[i] = maxY;

    st.angle[i] = wrapAngle(st.angle[i] + st.spin[i]);
  }

  // 4. Хеш состояния — только целочисленные операции.
  let h = w.hash;
  h = mix32(h, st.aliveCount);
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    h = mix32(h, st.x[i]);
    h = mix32(h, st.y[i]);
    h = mix32(h, st.angle[i]);
  }
  w.hash = h;

  // 5. Время вперёд.
  w.tick++;
}
