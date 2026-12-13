import {
  CMD_CANCEL,
  CMD_DRAG_BEGIN,
  CMD_DRAG_END,
  CMD_DRAG_MOVE,
  CMD_TAP,
} from '@vb/sim';
import type { SamplerKind } from './InputSampler';

/**
 * Тап: не дольше 220 мс и смещение меньше 35 единиц.
 * Было 140 мс по GDD, но реальные нажатия на телефоне длятся 150–300 мс,
 * из-за чего команда тапа вообще не создавалась и импульс не выпускался.
 */
const TAP_MAX_MS = 220;
const TAP_MAX_MOVE_Q = 35 * 1024;

export interface CommandSink {
  push(tick: number, kind: number, ax: number, ay: number, id: number): boolean;
}

/**
 * Привязывает каждое событие касания к конкретному тику симуляции.
 * Частота опроса сенсора (60…240 Гц) больше не влияет на детерминизм:
 * в журнал попадают только команды с номерами тиков.
 */
export class InputQuantizer {
  private tick = 0;
  private readonly arena = new Float64Array(2);
  private downMs = 0;
  private downXQ = 0;
  private downYQ = 0;
  private pendingX = 0;
  private pendingY = 0;
  private hasPending = false;

  constructor(
    private readonly sink: CommandSink,
    private readonly toArena: (sx: number, sy: number, out: Float64Array) => void,
  ) {}

  setTick(t: number): void {
    this.tick = t;
  }

  on(kind: SamplerKind, screenX: number, screenY: number): void {
    this.toArena(screenX, screenY, this.arena);
    const x = this.arena[0];
    const y = this.arena[1];

    if (kind === 'down') {
      this.downMs = performance.now();
      this.downXQ = x;
      this.downYQ = y;
      this.pendingX = x;
      this.pendingY = y;
      this.hasPending = false;
      this.sink.push(this.tick, CMD_DRAG_BEGIN, x, y, 0);
      return;
    }

    if (kind === 'move') {
      this.pendingX = x;
      this.pendingY = y;
      this.hasPending = true;
      return;
    }

    if (kind === 'up') {
      const dx = x - this.downXQ;
      const dy = y - this.downYQ;
      const quick = performance.now() - this.downMs <= TAP_MAX_MS;
      const still = dx * dx + dy * dy <= TAP_MAX_MOVE_Q * TAP_MAX_MOVE_Q;

      this.sink.push(this.tick, CMD_DRAG_END, x, y, 0);
      if (quick && still) this.sink.push(this.tick, CMD_TAP, x, y, 0);

      this.hasPending = false;
      return;
    }

    // cancel
    this.sink.push(this.tick, CMD_CANCEL, x, y, 0);
    this.hasPending = false;
  }

  /** Раз в кадр отправляет только последнюю позицию пальца. */
  flush(): void {
    if (!this.hasPending) return;
    this.hasPending = false;
    this.sink.push(this.tick, CMD_DRAG_MOVE, this.pendingX, this.pendingY, 0);
  }
}
