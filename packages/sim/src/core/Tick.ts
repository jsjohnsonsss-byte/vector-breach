import { ONE } from '../math/Fx';
import { updateDash, tickDash } from '../systems/DashSystem';
import { dashStep, freeStep } from '../systems/CollisionSystem';
import { updateInput } from '../systems/InputSystem';
import type { World } from './World';

export const TICKS_PER_SECOND = 120;

const PRIME = 0x01000193;

function mix32(h: number, v: number): number {
  return Math.imul(h ^ v, PRIME) >>> 0;
}

/**
 * Один тик. Порядок неизменен:
 *   1. аварийные таймеры жизни;
 *   2. разбор команд ввода и расчёт замедления;
 *   3. физика с учётом масштаба времени (замедление действует только здесь);
 *   4. хеш состояния;
 *   5. tick++.
 */
export function stepWorld(w: World): void {
  const st = w.store;
  const d = w.run;

  // 1. TTL: объект обязан вернуться в пул.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    const life = st.lifeTicks[i];
    if (life > 0) {
      const next = life - 1;
      st.lifeTicks[i] = next;
      if (next === 0) st.kill(i);
    }
  }

  // 2. Ввод (обрабатывает только команды с наступившим тиком).
  updateInput(w);

  // 3. Физика. При замедлении шаг выполняется реже, но остаётся целым.
  w.accQ += w.timeScaleQ;
  let steps = 0;
  while (w.accQ >= ONE && steps < 4) {
    w.accQ -= ONE;
    steps++;

    updateDash(w);

    if (d.dashTicks > 0) {
      dashStep(w);
      tickDash(w);
    } else {
      for (let i = 0; i < st.capacity; i++) {
        if (st.alive[i] === 0) continue;
        freeStep(w, i);
      }
    }
  }

  // 4. Хеш состояния: только целочисленные операции.
  let h = w.hash;
  h = mix32(h, w.tick);
  h = mix32(h, st.aliveCount);
  h = mix32(h, d.charges);
  h = mix32(h, d.dashTicks);
  h = mix32(h, d.aiming ? 1 : 0);
  h = mix32(h, d.pointerX);
  h = mix32(h, d.pointerY);
  h = mix32(h, w.accQ);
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
