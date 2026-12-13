/**
 * Реакция на системные события: сворачивание приложения, смена
 * аудиоустройства, потеря фокуса. Громкость гасится за 0.1 секунды,
 * планировщик останавливается, чтобы не копить ноты в фоне.
 */
export interface LifecycleTarget {
  duck(on: boolean): void;
  suspend(): void;
  resume(): void;
}

export class AudioLifecycle {
  private attached = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly target: LifecycleTarget,
  ) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;

    document.addEventListener('visibilitychange', () => {
      this.apply(!document.hidden);
    });

    window.addEventListener('vb:lifecycle', (e) => {
      const detail = (e as CustomEvent<{ isActive?: boolean }>).detail;
      this.apply(detail?.isActive !== false);
    });

    this.ctx.addEventListener?.('statechange', () => {
      if (this.ctx.state === 'suspended') this.target.duck(true);
    });
  }

  private apply(active: boolean): void {
    if (active) {
      this.target.resume();
      this.target.duck(false);
    } else {
      this.target.duck(true);
      this.target.suspend();
    }
  }
}
