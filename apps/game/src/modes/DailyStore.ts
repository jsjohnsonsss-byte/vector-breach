import { dayKey } from '@vb/sim';

const KEY = 'vb.daily.v1';

interface DailyState {
  key: string;
  played: boolean;
  best: number;
  attempts: number;
}

function fresh(key: string): DailyState {
  return { key, played: false, best: 0, attempts: 0 };
}

/**
 * Учёт суточных попыток. Одна попытка в сутки на устройство: состояние
 * сбрасывается при смене календарного ключа.
 */
export class DailyStore {
  private state: DailyState;

  constructor() {
    this.state = this.load();
  }

  private load(): DailyState {
    const today = dayKey();

    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh(today);

      const parsed = JSON.parse(raw) as Partial<DailyState>;
      if (typeof parsed.key !== 'string' || parsed.key !== today) return fresh(today);

      return {
        key: today,
        played: parsed.played === true,
        best: typeof parsed.best === 'number' ? parsed.best : 0,
        attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      };
    } catch {
      return fresh(today);
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // приватный режим
    }
  }

  /** Перечитать состояние, если сутки сменились во время сессии. */
  refresh(): void {
    this.state = this.load();
  }

  get today(): string {
    return this.state.key;
  }

  get played(): boolean {
    this.refresh();
    return this.state.played;
  }

  get best(): number {
    return this.state.best;
  }

  get attempts(): number {
    return this.state.attempts;
  }

  /** Фиксация попытки: отмечает сутки как сыгранные и обновляет рекорд. */
  record(score: number): void {
    this.refresh();
    this.state.played = true;
    this.state.attempts++;
    if (score > this.state.best) this.state.best = score;
    this.persist();
  }
}
