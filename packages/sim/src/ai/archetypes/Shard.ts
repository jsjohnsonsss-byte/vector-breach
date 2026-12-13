import { mul } from '../../math/Fx';
import { length, normInto } from '../../math/VecFx';
import { wrapAngle } from '../../core/EntityStore';
import type { World } from '../../core/World';

/** Архетип «Осколок» (Глава 4.2): красный острый треугольник. */
export const SHARD_RADIUS = 18;
export const SHARD_HP = 100;
/** 420 единиц в секунду при 120 тиках = 3.5 единицы за тик. */
export const SHARD_CHASE_SPEED_Q = 3584;
/** 1100 единиц в секунду при 120 тиках. */
export const SHARD_CHARGE_SPEED_Q = 9387;
/** Порог остановки для прицеливания: 300 единиц. */
export const SHARD_STOP_DIST_Q = 307200;
/** Телеграф атаки: 0.6 секунды. */
export const SHARD_AIM_TICKS = 72;
/** Длительность броска: ~0.55 секунды. */
export const SHARD_CHARGE_TICKS = 66;
/** Пауза после броска. */
export const SHARD_RECOVER_TICKS = 72;

export const SHARD_STATE_CHASE = 0;
export const SHARD_STATE_AIM = 1;
export const SHARD_STATE_CHARGE = 2;
export const SHARD_STATE_RECOVER = 3;

const scratch = new Float64Array(2);

/**
 * Поведение Осколка. Вызывается каждый шаг физики, поэтому замедление
 * времени автоматически замедляет и его — без отдельной логики.
 */
export function updateShard(w: World, i: number, player: number): void {
  const st = w.store;
  if (!st.isAlive(player)) {
    st.vx[i] = 0;
    st.vy[i] = 0;
    return;
  }

  const dx = st.x[player] - st.x[i];
  const dy = st.y[player] - st.y[i];
  const dist = length(dx, dy);

  switch (st.aiState[i]) {
    case SHARD_STATE_CHASE: {
      normInto(scratch, 0, dx, dy);
      st.vx[i] = mul(scratch[0], SHARD_CHASE_SPEED_Q);
      st.vy[i] = mul(scratch[1], SHARD_CHASE_SPEED_Q);

      if (dist <= SHARD_STOP_DIST_Q && dist > 0) {
        // Фиксируем направление: игрок увидит лазер и успеет уйти.
        st.aimDX[i] = scratch[0];
        st.aimDY[i] = scratch[1];
        st.vx[i] = 0;
        st.vy[i] = 0;
        st.aiState[i] = SHARD_STATE_AIM;
        st.aiTimer[i] = SHARD_AIM_TICKS;
      }
      break;
    }

    case SHARD_STATE_AIM: {
      st.vx[i] = 0;
      st.vy[i] = 0;
      st.aiTimer[i]--;
      if (st.aiTimer[i] <= 0) {
        st.aiState[i] = SHARD_STATE_CHARGE;
        st.aiTimer[i] = SHARD_CHARGE_TICKS;
      }
      break;
    }

    case SHARD_STATE_CHARGE: {
      st.vx[i] = mul(st.aimDX[i], SHARD_CHARGE_SPEED_Q);
      st.vy[i] = mul(st.aimDY[i], SHARD_CHARGE_SPEED_Q);
      st.aiTimer[i]--;
      if (st.aiTimer[i] <= 0) {
        st.aiState[i] = SHARD_STATE_RECOVER;
        st.aiTimer[i] = SHARD_RECOVER_TICKS;
        st.vx[i] = 0;
        st.vy[i] = 0;
      }
      break;
    }

    case SHARD_STATE_RECOVER: {
      st.vx[i] = mul(st.vx[i], 820);
      st.vy[i] = mul(st.vy[i], 820);
      st.aiTimer[i]--;
      if (st.aiTimer[i] <= 0) {
        st.aiState[i] = SHARD_STATE_CHASE;
        st.aiTimer[i] = 0;
      }
      break;
    }

    default: {
      st.aiState[i] = SHARD_STATE_CHASE;
      break;
    }
  }

  // Треугольник всегда «смотрит» в сторону движения или цели.
  const look = st.aiState[i] === SHARD_STATE_CHARGE ? st.aimDX[i] : scratch[0];
  const lookY = st.aiState[i] === SHARD_STATE_CHARGE ? st.aimDY[i] : scratch[1];
  if (look !== 0 || lookY !== 0) {
    const target = Math.round(
      (Math.atan2(lookY, look) / (Math.PI * 2)) * 368640,
    );
    st.angle[i] = wrapAngle(target);
  }
}
