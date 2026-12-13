import { TICKS_PER_SECOND } from '@vb/sim';

/** Длительность одного тика в миллисекундах: 1000 / 120. */
export const TICK_MS = 1000 / TICKS_PER_SECOND;

/**
 * Аккумулятор фиксированного шага. Кадр может прийти раньше или позже —
 * симуляция всё равно шагает ровно 120 раз в секунду.
 * maxSteps ограничивает «догон» после лага, чтобы не уйти в спираль смерти.
 */
export class FixedClock {
  ticks = 0;
  dropped = 0;
  alpha = 0;
  stepsLastFrame = 0;
  measuredTps = 0;

  private acc = 0;
  private readonly maxSteps: number;
  private measureAcc = 0;
  private measureTicks = 0;

  constructor(maxSteps = 8) {
    this.maxSteps = maxSteps;
  }

  advance(dtMs: number): number {
    if (dtMs > 0) this.acc += dtMs;

    let steps = 0;
    while (this.acc >= TICK_MS && steps < this.maxSteps) {
      this.acc -= TICK_MS;
      steps++;
    }

    if (this.acc >= TICK_MS) {
      // Устройство не успевает: выбрасываем лишние тики, но не копим долг.
      const skip = Math.floor(this.acc / TICK_MS);
      this.acc -= skip * TICK_MS;
      this.dropped += skip;
    }

    this.stepsLastFrame = steps;
    this.ticks += steps;
    this.alpha = this.acc / TICK_MS;

    this.measureAcc += Math.max(0, dtMs);
    this.measureTicks += steps;
    if (this.measureAcc >= 500) {
      this.measuredTps = (this.measureTicks * 1000) / this.measureAcc;
      this.measureAcc = 0;
      this.measureTicks = 0;
    }

    return steps;
  }

  reset(): void {
    this.acc = 0;
    this.ticks = 0;
    this.dropped = 0;
    this.alpha = 0;
    this.stepsLastFrame = 0;
    this.measuredTps = 0;
    this.measureAcc = 0;
    this.measureTicks = 0;
  }
}
