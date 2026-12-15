const KEY = 'vb.save.v1';
const BAK = 'vb.save.v1.bak';
const SCHEMA = 4;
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
  palette: string;
  /** Забранные достижения: id вида «family_tier». */
  achievements: string[];
  /** Уже показанные уведомления, чтобы не дублировать тосты. */
  notified: string[];
}

export interface SaveProgress {
  level: number;
  xp: number;
}

export interface SaveAdmin {
  role: 'locked' | 'dev';
  unlockedAt: number;
  /** JSON правок админки: контент, баланс, карты, режимы, музыка. */
  overrides: string;
}

/** Числовые метрики для достижений и профиля. */
export interface SaveStats {
  runs: number;
  kills: number;
  parries: number;
  deaths: number;
  bestSector: number;
  bestScore: number;
  peakOverdrive: number;
  codexFound: number;
  clanLevel: number;
  treeLevels: number;
  bitsEarned: number;
}

export interface SaveData {
  schema: number;
  version: number;
  best: { score: number; sector: number; kills: number; parries: number };
  totals: { runs: number; kills: number; parries: number; deaths: number; bits: number };
  stats: SaveStats;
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

function freshStats(): SaveStats {
  return {
    runs: 0, kills: 0, parries: 0, deaths: 0,
    bestSector: 1, bestScore: 0, peakOverdrive: 1,
    codexFound: 0, clanLevel: 0, treeLevels: 0, bitsEarned: 0,
  };
}

function fresh(): SaveData {
  return {
    schema: SCHEMA,
    version: 1,
    best: { score: 0, sector: 1, kills: 0, parries: 0 },
    totals: { runs: 0, kills: 0, parries: 0, deaths: 0, bits: 0 },
    stats: freshStats(),
    settings: {},
    flags: { tutorialSeen: false, prologueSeen: false, endingSeen: false },
    meta: { title: 'init', palette: 'cyan', achievements: [], notified: [] },
    progress: { level: 1, xp: 0 },
    admin: { role: 'locked', unlockedAt: 0, overrides: '' },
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

function strList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const item of v) if (typeof item === 'string') out.push(item);
  return out;
}

/**
 * Миграция любого сохранения к текущей схеме. Каждый блок поднимает
 * версию и заполняет только отсутствующие поля — данные не теряются.
 */
function migrate(raw: unknown): { data: SaveData; from: number } {
  const base = fresh();
  if (!isObj(raw)) return { data: base, from: 0 };

  const from = Math.max(1, num(raw['schema'], 1));

  // v1 → v2: появились meta, progress, admin.
  if (from < 2) {
    base.meta.title = str(raw['title'], 'init');
    base.meta.palette = str(raw['palette'], 'cyan');
    base.progress.level = Math.max(1, num(raw['level'], 1));
    base.progress.xp = Math.max(0, num(raw['xp'], 0));
    base.admin.role = str(raw['role'], 'locked') === 'dev' ? 'dev' : 'locked';
    base.admin.unlockedAt = num(raw['adminUnlockedAt'], 0);
  }

  // v2 → v3: появились deaths и version.
  if (from < 3) base.version = Math.max(1, num(raw['version'], 1));

  // v3 → v4: появились stats, meta.achievements, admin.overrides.
  if (from < 4) {
    base.meta.achievements = strList(raw['achievements']);
    base.admin.overrides = str(raw['overrides'], '');
  }

  // Поля, общие для всех версий.
  if (isObj(raw['best'])) {
    const b = raw['best'];
    base.best.score = num(b['score'], 0);
    base.best.sector = Math.max(1, num(b['sector'], 1));
    base.best.kills = num(b['kills'], 0);
    base.best.parries = num(b['parries'], 0);
  }

  if (isObj(raw['totals'])) {
    const t = raw['totals'];
    base.totals.runs = num(t['runs'], 0);
    base.totals.kills = num(t['kills'], 0);
    base.totals.parries = num(t['parries'], 0);
    base.totals.deaths = num(t['deaths'], 0);
    base.totals.bits = num(t['bits'], 0);
  }

  if (isObj(raw['settings'])) base.settings = { ...raw['settings'] };

  if (isObj(raw['flags'])) {
    const f = raw['flags'];
    base.flags.tutorialSeen = bool(f['tutorialSeen'], false);
    base.flags.prologueSeen = bool(f['prologueSeen'], false);
    base.flags.endingSeen = bool(f['endingSeen'], false);
  }

  if (isObj(raw['meta'])) {
    const m = raw['meta'];
    base.meta.title = str(m['title'], base.meta.title);
    base.meta.palette = str(m['palette'], base.meta.palette);
    if (Array.isArray(m['achievements'])) base.meta.achievements = strList(m['achievements']);
    if (Array.isArray(m['notified'])) base.meta.notified = strList(m['notified']);
  }

  if (isObj(raw['progress'])) {
    const p = raw['progress'];
    base.progress.level = Math.max(1, num(p['level'], 1));
    base.progress.xp = Math.max(0, num(p['xp'], 0));
  }

  if (isObj(raw['admin'])) {
    const a = raw['admin'];
    base.admin.role = str(a['role'], 'locked') === 'dev' ? 'dev' : 'locked';
    base.admin.unlockedAt = num(a['unlockedAt'], 0);
    base.admin.overrides = str(a['overrides'], '');
  }

  if (isObj(raw['stats'])) {
    const s = raw['stats'];
    base.stats.runs = num(s['runs'], base.totals.runs);
    base.stats.kills = num(s['kills'], base.totals.kills);
    base.stats.parries = num(s['parries'], base.totals.parries);
    base.stats.deaths = num(s['deaths'], base.totals.deaths);
    base.stats.bestSector = Math.max(1, num(s['bestSector'], base.best.sector));
    base.stats.bestScore = num(s['bestScore'], base.best.score);
    base.stats.peakOverdrive = Math.max(1, num(s['peakOverdrive'], 1));
    base.stats.codexFound = num(s['codexFound'], 0);
    base.stats.clanLevel = num(s['clanLevel'], 0);
    base.stats.treeLevels = num(s['treeLevels'], 0);
    base.stats.bitsEarned = num(s['bitsEarned'], base.totals.bits);
  } else {
    // Первый переход на схему с метриками: восстанавливаем из totals.
    base.stats.runs = base.totals.runs;
    base.stats.kills = base.totals.kills;
    base.stats.parries = base.totals.parries;
    base.stats.deaths = base.totals.deaths;
    base.stats.bestSector = base.best.sector;
    base.stats.bestScore = base.best.score;
    base.stats.bitsEarned = base.totals.bits;
  }

  base.schema = SCHEMA;
  return { data: base, from };
}

/** Локальное сохранение с миграциями и резервной копией. */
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
      return migrate(JSON.parse(raw) as unknown);
    } catch {
      try {
        const bak = localStorage.getItem(BAK);
        if (bak === null) return { data: fresh(), from: 0 };
        return migrate(JSON.parse(bak) as unknown);
      } catch {
        return { data: fresh(), from: 0 };
      }
    }
  }

  commit(): void {
    const text = JSON.stringify(this.data);

    try {
      const prev = localStorage.getItem(KEY);
      if (prev !== null && prev !== text) localStorage.setItem(BAK, prev);
      localStorage.setItem(KEY, text);
    } catch {
      // приватный режим — играем без сохранения
    }
  }

  /** Фиксация итога забега. Курс Кэш → Биты: 40 к 1. */
  recordRun(r: RunResult): void {
    const d = this.data;
    const bits = Math.max(0, Math.floor(r.cash / CASH_PER_BIT));

    d.totals.runs++;
    d.totals.kills += Math.max(0, r.kills);
    d.totals.parries += Math.max(0, r.parries);
    d.totals.bits += bits;
    if (r.sector <= 1 && r.kills === 0) d.totals.deaths++;

    if (r.score > d.best.score) d.best.score = r.score;
    if (r.sector > d.best.sector) d.best.sector = r.sector;
    if (r.kills > d.best.kills) d.best.kills = r.kills;
    if (r.parries > d.best.parries) d.best.parries = r.parries;

    const s = d.stats;
    s.runs = d.totals.runs;
    s.kills = d.totals.kills;
    s.parries = d.totals.parries;
    s.deaths = d.totals.deaths;
    s.bitsEarned = Math.max(s.bitsEarned, d.totals.bits);
    s.bestScore = d.best.score;
    s.bestSector = d.best.sector;

    d.version++;
    this.commit();
  }

  addBits(n: number): void {
    if (!Number.isFinite(n) || n === 0) return;
    this.data.totals.bits = Math.max(0, this.data.totals.bits + Math.round(n));
    this.data.stats.bitsEarned = Math.max(this.data.stats.bitsEarned, this.data.totals.bits);
    this.commit();
  }

  spendBits(n: number): boolean {
    if (!Number.isFinite(n) || n <= 0) return false;
    if (this.data.totals.bits < n) return false;

    this.data.totals.bits -= Math.round(n);
    this.commit();
    return true;
  }

  /** Точечное обновление метрик без перезаписи остальных полей. */
  syncStats(patch: Partial<SaveStats>): void {
    const s = this.data.stats;

    if (typeof patch.runs === 'number') s.runs = Math.max(s.runs, patch.runs);
    if (typeof patch.kills === 'number') s.kills = Math.max(s.kills, patch.kills);
    if (typeof patch.parries === 'number') s.parries = Math.max(s.parries, patch.parries);
    if (typeof patch.deaths === 'number') s.deaths = Math.max(s.deaths, patch.deaths);
    if (typeof patch.bestSector === 'number') s.bestSector = Math.max(s.bestSector, patch.bestSector);
    if (typeof patch.bestScore === 'number') s.bestScore = Math.max(s.bestScore, patch.bestScore);
    if (typeof patch.peakOverdrive === 'number') s.peakOverdrive = Math.max(s.peakOverdrive, patch.peakOverdrive);
    if (typeof patch.codexFound === 'number') s.codexFound = Math.max(s.codexFound, patch.codexFound);
    if (typeof patch.clanLevel === 'number') s.clanLevel = Math.max(s.clanLevel, patch.clanLevel);
    if (typeof patch.treeLevels === 'number') s.treeLevels = Math.max(s.treeLevels, patch.treeLevels);
    if (typeof patch.bitsEarned === 'number') s.bitsEarned = Math.max(s.bitsEarned, patch.bitsEarned);

    this.commit();
  }

  /** Сброс прогресса с сохранением настроек, облика и доступа. */
  resetProgress(): void {
    const settings = this.data.settings;
    const admin = this.data.admin;
    const meta = this.data.meta;

    this.data = fresh();
    this.data.settings = settings;
    this.data.admin = admin;
    this.data.meta.title = meta.title;
    this.data.meta.palette = meta.palette;
    this.commit();
  }
}
