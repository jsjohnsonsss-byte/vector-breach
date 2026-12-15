const KEY = 'vb.save.v1';
const SCHEMA = 3;
const CASH_PER_BIT = 40;

export interface RunResult {
  score: number;
  sector: number;
  kills: number;
  parries: number;
  cash: number;
}

export interface SaveFlags {
  tutorialSeen: boolean;
  prologueSeen: boolean;
  endingSeen: boolean;
}

export interface SaveMeta {
  title: string;
  palette: number;
}

export interface SaveProgress {
  level: number;
  xp: number;
}

export interface SaveAdmin {
  role: 'locked' | 'dev';
  unlockedAt: number;
}

export interface SaveData {
  schema: number;
  version: number;
  best: { score: number; sector: number; kills: number; parries: number };
  totals: { runs: number; kills: number; parries: number; deaths: number; bits: number };
  settings: Record<string, unknown>;
  flags: SaveFlags;
  meta: SaveMeta;
  progress: SaveProgress;
  admin: SaveAdmin;
}

export interface SaveReport {
  migratedFrom: number;
  migrated: boolean;
  schema: number;
}

function fresh(): SaveData {
  return {
    schema: SCHEMA,
    version: 1,
    best: { score: 0, sector: 1, kills: 0, parries: 0 },
    totals: { runs: 0, kills: 0, parries: 0, deaths: 0, bits: 0 },
    settings: {},
    flags: { tutorialSeen: false, prologueSeen: false, endingSeen: false },
    meta: { title: 'init', palette: 0 },
    progress: { level: 1, xp: 0 },
    admin: { role: 'locked', unlockedAt: 0 },
  };
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function num(v: unknown, def: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function bool(v: unknown, def: boolean): boolean {
  return typeof v === 'boolean' ? v : def;
}

function str(v: unknown, def: string): string {
  return typeof v === 'string' && v.length > 0 ? v : def;
}

/**
 * Приведение любого сохранения к текущей схеме. Каждый шаг поднимает
 * версию на единицу и заполняет только отсутствующие поля, поэтому
 * старые файлы читаются без потери прогресса.
 */
function migrate(raw: unknown): { data: SaveData; from: number } {
  const base = fresh();
  if (!isObj(raw)) return { data: base, from: 0 };

  const from = num(raw['schema'], 1);
  const src = raw;

  // v1 → v2: появились meta, progress, admin.
  if (from < 2) {
    const flags = isObj(src['flags']) ? src['flags'] : {};

    base.flags.tutorialSeen = bool(flags['tutorialSeen'], false);
    base.flags.prologueSeen = bool(flags['prologueSeen'], false);
    base.flags.endingSeen = bool(flags['endingSeen'], false);

    base.meta.title = str(src['title'], 'init');
    base.meta.palette = num(src['palette'], 0);

    base.progress.level = Math.max(1, num(src['level'], 1));
    base.progress.xp = Math.max(0, num(src['xp'], 0));

    base.admin.role = str(src['role'], 'locked') === 'dev' ? 'dev' : 'locked';
    base.admin.unlockedAt = num(src['adminUnlockedAt'], 0);
  }

  // v2 → v3: появились deaths в totals и поле version.
  if (from < 3) {
    base.version = Math.max(1, num(src['version'], 1));
  }

  const best = isObj(src['best']) ? src['best'] : {};
  base.best.score = num(best['score'], base.best.score);
  base.best.sector = Math.max(1, num(best['sector'], base.best.sector));
  base.best.kills = num(best['kills'], base.best.kills);
  base.best.parries = num(best['parries'], base.best.parries);

  const totals = isObj(src['totals']) ? src['totals'] : {};
  base.totals.runs = num(totals['runs'], base.totals.runs);
  base.totals.kills = num(totals['kills'], base.totals.kills);
  base.totals.parries = num(totals['parries'], base.totals.parries);
  base.totals.deaths = num(totals['deaths'], base.totals.deaths);
  base.totals.bits = num(totals['bits'], base.totals.bits);

  if (isObj(src['settings'])) base.settings = { ...src['settings'] };

  const flags = isObj(src['flags']) ? src['flags'] : {};
  base.flags.tutorialSeen = bool(flags['tutorialSeen'], base.flags.tutorialSeen);
  base.flags.prologueSeen = bool(flags['prologueSeen'], base.flags.prologueSeen);
  base.flags.endingSeen = bool(flags['endingSeen'], base.flags.endingSeen);

  if (isObj(src['meta'])) {
    base.meta.title = str((src['meta'] as Record<string, unknown>)['title'], base.meta.title);
    base.meta.palette = num((src['meta'] as Record<string, unknown>)['palette'], base.meta.palette);
  }

  if (isObj(src['progress'])) {
    const p = src['progress'] as Record<string, unknown>;
    base.progress.level = Math.max(1, num(p['level'], base.progress.level));
    base.progress.xp = Math.max(0, num(p['xp'], base.progress.xp));
  }

  if (isObj(src['admin'])) {
    const a = src['admin'] as Record<string, unknown>;
    base.admin.role = str(a['role'], base.admin.role) === 'dev' ? 'dev' : 'locked';
    base.admin.unlockedAt = num(a['unlockedAt'], base.admin.unlockedAt);
  }

  base.schema = SCHEMA;
  return { data: base, from };
}

/**
 * Локальное сохранение с миграциями и резервной копией. Если основной
 * ключ повреждён, читается копия, иначе создаётся чистое сохранение.
 * Первая же запись обновляет обе структуры.
 */
export class SaveStore {
  data: SaveData;
  readonly report: SaveReport;

  constructor() {
    const loaded = this.read();
    this.data = loaded.data;
    this.report = {
      migratedFrom: loaded.from,
      migrated: loaded.from !== SCHEMA,
      schema: SCHEMA,
    };

    if (this.report.migrated) this.commit();
  }

  private read(): { data: SaveData; from: number } {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return { data: fresh(), from: SCHEMA };

      const parsed = JSON.parse(raw) as unknown;
      return migrate(parsed);
    } catch {
      try {
        const backup = localStorage.getItem(`${KEY}.bak`);
        if (backup === null) return { data: fresh(), from: 0 };

        const parsed = JSON.parse(backup) as unknown;
        return migrate(parsed);
      } catch {
        return { data: fresh(), from: 0 };
      }
    }
  }

  commit(): void {
    const text = JSON.stringify(this.data);

    try {
      const prev = localStorage.getItem(KEY);
      if (prev !== null && prev !== text) localStorage.setItem(`${KEY}.bak`, prev);
      localStorage.setItem(KEY, text);
    } catch {
      // приватный режим — играем без сохранения
    }
  }

  /** Фиксация итога забега. Курс Кэш → Биты: 40 к 1. */
  recordRun(r: RunResult): void {
    const d = this.data;
    const bits = Math.floor(r.cash / CASH_PER_BIT);

    d.totals.runs++;
    d.totals.kills += r.kills;
    d.totals.parries += r.parries;
    d.totals.bits += bits;
    if (r.sector < 1) d.totals.deaths++;

    if (r.score > d.best.score) d.best.score = r.score;
    if (r.sector > d.best.sector) d.best.sector = r.sector;
    if (r.kills > d.best.kills) d.best.kills = r.kills;
    if (r.parries > d.best.parries) d.best.parries = r.parries;

    d.version++;
    this.commit();
  }

  addBits(n: number): void {
    if (!Number.isFinite(n) || n === 0) return;
    this.data.totals.bits = Math.max(0, this.data.totals.bits + Math.round(n));
    this.commit();
  }

  spendBits(n: number): boolean {
    if (!Number.isFinite(n) || n <= 0) return false;
    if (this.data.totals.bits < n) return false;

    this.data.totals.bits -= Math.round(n);
    this.commit();
    return true;
  }

  addDeaths(n: number): void {
    this.data.totals.deaths += Math.max(0, Math.round(n));
    this.commit();
  }

  /** Сброс прогресса с сохранением настроек, музыки и доступа. */
  resetProgress(): void {
    const settings = this.data.settings;
    const admin = this.data.admin;
    const meta = this.data.meta;

    this.data = fresh();
    this.data.settings = settings;
    this.data.admin = admin;
    this.data.meta = meta;
    this.commit();
  }
}
