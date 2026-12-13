import { cashPerBit } from '@vb/sim';

const KEY = 'vb.save.v2';
const LEGACY_KEY = 'vb.save.v1';

export interface RunResult {
  score: number;
  sector: number;
  kills: number;
  parries: number;
  cash: number;
}

export interface SaveStats {
  maxOverdrive: number;
  bestCombo: number;
  deaths: number;
  totalCash: number;
}

export interface SaveData {
  version: number;
  best: { score: number; sector: number; kills: number; parries: number };
  totals: { runs: number; kills: number; parries: number; bits: number };
  settings: Record<string, unknown>;
  flags: { tutorialSeen: boolean };
  progress: { xp: number; level: number };
  stats: SaveStats;
  meta: { achievements: string[]; title: string; palette: string };
  chat: { lastSeenId: number };
}

function fresh(): SaveData {
  return {
    version: 2,
    best: { score: 0, sector: 1, kills: 0, parries: 0 },
    totals: { runs: 0, kills: 0, parries: 0, bits: 0 },
    settings: {},
    flags: { tutorialSeen: false },
    progress: { xp: 0, level: 1 },
    stats: { maxOverdrive: 1, bestCombo: 0, deaths: 0, totalCash: 0 },
    meta: { achievements: [], title: 'novice', palette: 'cyan' },
    chat: { lastSeenId: 0 },
  };
}

/**
 * Локальное сохранение. Читает старый ключ v1 и переносит из него
 * рекорды, настройки и флаг обучения — прогресс не теряется.
 */
export class SaveStore {
  data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    const base = fresh();

    try {
      const raw = localStorage.getItem(KEY);
      if (raw !== null) return this.merge(base, JSON.parse(raw) as Partial<SaveData>);

      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy !== null) {
        const old = JSON.parse(legacy) as Partial<SaveData>;
        const migrated = this.merge(base, old);
        this.data = migrated;
        this.commit();
        return migrated;
      }

      return base;
    } catch {
      return base;
    }
  }

  private merge(base: SaveData, parsed: Partial<SaveData>): SaveData {
    return {
      version: base.version,
      best: { ...base.best, ...(parsed.best ?? {}) },
      totals: { ...base.totals, ...(parsed.totals ?? {}) },
      settings: { ...(parsed.settings ?? {}) },
      flags: { ...base.flags, ...(parsed.flags ?? {}) },
      progress: { ...base.progress, ...(parsed.progress ?? {}) },
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      meta: {
        achievements: parsed.meta?.achievements ?? base.meta.achievements,
        title: parsed.meta?.title ?? base.meta.title,
        palette: parsed.meta?.palette ?? base.meta.palette,
      },
      chat: { ...base.chat, ...(parsed.chat ?? {}) },
    };
  }

  commit(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим или переполнение — играем без сохранения
    }
  }

  /** Итог забега. Курс Кэш → Биты берётся из баланса. */
  recordRun(r: RunResult): void {
    const d = this.data;

    d.totals.runs++;
    d.totals.kills += r.kills;
    d.totals.parries += r.parries;
    d.totals.bits += Math.floor(r.cash / cashPerBit());

    if (r.score > d.best.score) d.best.score = r.score;
    if (r.sector > d.best.sector) d.best.sector = r.sector;
    if (r.kills > d.best.kills) d.best.kills = r.kills;
    if (r.parries > d.best.parries) d.best.parries = r.parries;

    this.commit();
  }

  resetProgress(): void {
    const settings = this.data.settings;
    const flags = this.data.flags;
    this.data = fresh();
    this.data.settings = settings;
    this.data.flags = flags;
    this.commit();
  }
}
