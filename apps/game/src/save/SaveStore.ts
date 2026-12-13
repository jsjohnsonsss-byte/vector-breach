const KEY = 'vb.save.v1';

export interface RunResult {
  score: number;
  sector: number;
  kills: number;
  parries: number;
  cash: number;
}

export interface SaveData {
  version: number;
  best: { score: number; sector: number; kills: number; parries: number };
  totals: { runs: number; kills: number; parries: number; bits: number };
  settings: Record<string, unknown>;
  flags: { tutorialSeen: boolean };
}

function fresh(): SaveData {
  return {
    version: 1,
    best: { score: 0, sector: 1, kills: 0, parries: 0 },
    totals: { runs: 0, kills: 0, parries: 0, bits: 0 },
    settings: {},
    flags: { tutorialSeen: false },
  };
}

/**
 * Локальное сохранение. Пишется атомарно на уровне ключа: при битом
 * JSON возвращаемся к чистым данным, не роняя игру. Облачная синхронизация
 * появится вместе с аккаунтами.
 */
export class SaveStore {
  data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return fresh();

      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const base = fresh();

      return {
        version: base.version,
        best: { ...base.best, ...(parsed.best ?? {}) },
        totals: { ...base.totals, ...(parsed.totals ?? {}) },
        settings: { ...(parsed.settings ?? {}) },
        flags: { ...base.flags, ...(parsed.flags ?? {}) },
      };
    } catch {
      return fresh();
    }
  }

  commit(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим или переполнение — играем дальше без сохранения
    }
  }

  /** Фиксация итога забега. Курс Кэш → Биты: 40 к 1. */
  recordRun(r: RunResult): void {
    const d = this.data;

    d.totals.runs++;
    d.totals.kills += r.kills;
    d.totals.parries += r.parries;
    d.totals.bits += Math.floor(r.cash / 40);

    if (r.score > d.best.score) d.best.score = r.score;
    if (r.sector > d.best.sector) d.best.sector = r.sector;
    if (r.kills > d.best.kills) d.best.kills = r.kills;
    if (r.parries > d.best.parries) d.best.parries = r.parries;

    this.commit();
  }

  /** Сброс прогресса с сохранением настроек. */
  resetProgress(): void {
    const settings = this.data.settings;
    const flags = this.data.flags;
    this.data = fresh();
    this.data.settings = settings;
    this.data.flags = flags;
    this.commit();
  }
}
