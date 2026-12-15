import { tickReturn } from '../meta/ReturnLoop';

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
  achievements: string[];
  notified: string[];
}

export interface SaveProgress {
  level: number;
  xp: number;
}

export interface SaveAdmin {
  role: 'locked' | 'dev';
  unlockedAt: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  overrides: any;
}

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
    admin: { role: 'locked', unlockedAt: 0, overrides: null },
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

function migrate(raw: unknown): { data: SaveData; from: number } {
  const base = fresh();
  if (!isObj(raw)) return { data: base, from: 0 };

  const from = Math.max(1, num(raw['schema'], 1));

  if (from < 2) {
    base.meta.title = str(raw['title'], 'init');
    base.meta.palette = str(raw['palette'], 'cyan');
    base.progress.level = Math.max(1, num(raw['level'], 1));
    base.progress.xp = Math.max(0, num(raw['xp'], 0));
    base.admin.role = str(raw['role'], 'locked') === 'dev' ? 'dev' : 'locked';
    base.admin.unlockedAt = num(raw['adminUnlockedAt'], 0);
  }

  if (from < 3) base.version = Math.max(1, num(raw['version'], 1));

  if (from < 4) {
    base.meta.achievements = strList(raw['achievements']);
    if (raw['overrides'] !== undefined) base.admin.overrides = raw['overrides'];
  }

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
    if (a['overrides'] !== undefined) base.admin.overrides = a['overrides'];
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

    // Стрик и задания обновляются сразу при запуске.
    tickReturn(this);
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
      // приватный режим
    }
  }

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

    tickReturn(this);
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

  syncStats(patch: Partial<SaveStats>): void {
    const s = this.data.stats;
    const keys = Object.keys(patch) as Array<keyof SaveStats>;

    for (const k of keys) {
      const v = patch[k];
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;

      const cur = s[k];
      s[k] = v > cur ? v : cur;
    }

    this.commit();
  }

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
