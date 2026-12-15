import {
  MODE_BOSS_RUSH,
  MODE_CAMPAIGN,
  MODE_DAILY,
  MODE_DUEL,
  MODE_ENDLESS,
  MODE_HORDE,
  MODE_MUTATOR,
  MODE_PUZZLE,
  MODE_SANDBOX,
  MODE_SPRINT,
} from './ModeTypes';

/** Админские правки режима. Любое поле необязательно: пусто — работает правило. */
export interface ModeOverridePatch {
  // Карта
  arenaW?: number;
  arenaH?: number;
  plates?: boolean;
  hazards?: boolean;
  // Этапы и победа
  campaignSectors?: number;
  bossEvery?: number;
  sectorSeconds?: number;
  bossSectorSeconds?: number;
  // Сжатие
  compression?: boolean;
  compressionSpeed?: number;
  // Цель сектора
  targetBase?: number;
  targetStep?: number;
  // Игрок и правила
  charges?: number;
  recharge?: boolean;
  invincible?: boolean;
  cardPick?: boolean;
  terminalEvery?: number;
  // Спавн
  waveSize?: number;
  maxAlive?: number;
  spawnInterval?: number;
  hpMul?: number;
  speedMul?: number;
  cashMul?: number;
  npcChance?: number;
  npcAllowed?: string[];
}

export const MODE_ADMIN_LIST: Array<{ id: number; name: string; note: string }> = [
  { id: MODE_CAMPAIGN, name: 'КАМПАНИЯ', note: 'сектора и боссы' },
  { id: MODE_ENDLESS, name: 'ЭТАПЫ', note: 'бесконечная лестница' },
  { id: MODE_SPRINT, name: 'СПРИНТ', note: 'на время' },
  { id: MODE_HORDE, name: 'ОРДА', note: 'поток без цели' },
  { id: MODE_PUZZLE, name: 'ЛАБИРИНТ', note: 'заряды не восстанавливаются' },
  { id: MODE_BOSS_RUSH, name: 'БОСС-РАШ', note: 'только боссы' },
  { id: MODE_DUEL, name: 'ДУЭЛЬ', note: 'призрак оппонента' },
  { id: MODE_DAILY, name: 'ВЗЛОМ ДНЯ', note: 'общий сид' },
  { id: MODE_MUTATOR, name: 'АНОМАЛИЯ ДНЯ', note: 'мутатор суток' },
  { id: MODE_SANDBOX, name: 'ПЕСОЧНИЦА', note: 'бессмертие' },
];

const KEY = 'vb.mode.admin.v1';

let cache: Record<string, ModeOverridePatch> | null = null;
const effective = new Map<number, ModeOverridePatch>();

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function readMap(): Record<string, ModeOverridePatch> {
  if (cache !== null) return cache;

  const s = storage();
  if (s === null) {
    cache = {};
    return cache;
  }

  try {
    const raw = s.getItem(KEY);
    if (raw === null) {
      cache = {};
      return cache;
    }

    const parsed = JSON.parse(raw) as unknown;
    cache =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, ModeOverridePatch>)
        : {};
    return cache;
  } catch {
    cache = {};
    return cache;
  }
}

function writeMap(map: Record<string, ModeOverridePatch>): void {
  cache = map;
  effective.clear();

  const s = storage();
  if (s === null) return;

  try {
    s.setItem(KEY, JSON.stringify(map));
  } catch {
    // приватный режим
  }
}

function clampNum(v: unknown, lo: number, hi: number): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return Math.min(hi, Math.max(lo, v));
}

function sanitize(patch: ModeOverridePatch): ModeOverridePatch {
  const out: ModeOverridePatch = {};

  const arenaW = clampNum(patch.arenaW, 480, 1440);
  if (arenaW !== undefined) out.arenaW = Math.round(arenaW);

  const arenaH = clampNum(patch.arenaH, 960, 2560);
  if (arenaH !== undefined) out.arenaH = Math.round(arenaH);

  if (typeof patch.plates === 'boolean') out.plates = patch.plates;
  if (typeof patch.hazards === 'boolean') out.hazards = patch.hazards;

  const cs = clampNum(patch.campaignSectors, 0, 100);
  if (cs !== undefined) out.campaignSectors = Math.round(cs);

  const be = clampNum(patch.bossEvery, 0, 20);
  if (be !== undefined) out.bossEvery = Math.round(be);

  const ss = clampNum(patch.sectorSeconds, 0, 600);
  if (ss !== undefined) out.sectorSeconds = Math.round(ss);

  const bss = clampNum(patch.bossSectorSeconds, 0, 600);
  if (bss !== undefined) out.bossSectorSeconds = Math.round(bss);

  if (typeof patch.compression === 'boolean') out.compression = patch.compression;

  const spd = clampNum(patch.compressionSpeed, 0.05, 3);
  if (spd !== undefined) out.compressionSpeed = Math.round(spd * 100) / 100;

  const tb = clampNum(patch.targetBase, 0, 9999);
  if (tb !== undefined) out.targetBase = Math.round(tb);

  const ts = clampNum(patch.targetStep, 0, 100);
  if (ts !== undefined) out.targetStep = Math.round(ts);

  const ch = clampNum(patch.charges, 1, 12);
  if (ch !== undefined) out.charges = Math.round(ch);

  if (typeof patch.recharge === 'boolean') out.recharge = patch.recharge;
  if (typeof patch.invincible === 'boolean') out.invincible = patch.invincible;
  if (typeof patch.cardPick === 'boolean') out.cardPick = patch.cardPick;

  const te = clampNum(patch.terminalEvery, 0, 50);
  if (te !== undefined) out.terminalEvery = Math.round(te);

  const wv = clampNum(patch.waveSize, 1, 12);
  if (wv !== undefined) out.waveSize = Math.round(wv);

  const ma = clampNum(patch.maxAlive, 1, 24);
  if (ma !== undefined) out.maxAlive = Math.round(ma);

  const si = clampNum(patch.spawnInterval, 10, 600);
  if (si !== undefined) out.spawnInterval = Math.round(si);

  const hp = clampNum(patch.hpMul, 10, 1000);
  if (hp !== undefined) out.hpMul = Math.round(hp);

  const sp = clampNum(patch.speedMul, 10, 400);
  if (sp !== undefined) out.speedMul = Math.round(sp);

  const ca = clampNum(patch.cashMul, 0, 1000);
  if (ca !== undefined) out.cashMul = Math.round(ca);

  const nc = clampNum(patch.npcChance, 0, 100);
  if (nc !== undefined) out.npcChance = Math.round(nc);

  if (Array.isArray(patch.npcAllowed)) {
    const list: string[] = [];
    for (const v of patch.npcAllowed) {
      if (typeof v === 'string' && v.length > 0) list.push(v);
    }
    out.npcAllowed = list;
  }

  return out;
}

export function modeOverride(id: number): ModeOverridePatch {
  const hit = effective.get(id);
  if (hit !== undefined) return hit;

  const map = readMap();
  const raw = map[String(id)];
  const clean = raw === undefined || raw === null ? {} : sanitize(raw);

  effective.set(id, clean);
  return clean;
}

export function hasModeOverride(id: number): boolean {
  return Object.keys(modeOverride(id)).length > 0;
}

export function saveModeOverride(id: number, patch: ModeOverridePatch): ModeOverridePatch {
  const map = readMap();
  const clean = sanitize(patch);
  map[String(id)] = clean;
  writeMap(map);
  return clean;
}

export function resetModeOverride(id: number): void {
  const map = readMap();
  delete map[String(id)];
  writeMap(map);
}

export function resetAllModeOverrides(): void {
  writeMap({});
}

export function defaultSectorSeconds(mode: number): number {
  if (mode === MODE_SPRINT) return 20;
  if (mode === MODE_HORDE || mode === MODE_PUZZLE || mode === MODE_SANDBOX) return 0;
  if (mode === MODE_BOSS_RUSH) return 60;
  return 45;
}

export function defaultBossSectorSeconds(): number {
  return 90;
}

export function defaultBossEvery(mode: number): number {
  if (mode === MODE_CAMPAIGN || mode === MODE_ENDLESS) return 5;
  return 0;
}

export function bossEveryOf(mode: number, fallback: number): number {
  const ov = modeOverride(mode);
  if (ov.bossEvery !== undefined) return Math.max(0, ov.bossEvery);
  return fallback;
}

export function defaultCampaignSectors(mode: number): number {
  if (mode === MODE_CAMPAIGN) return 10;
  return 0;
}

export function campaignSectorsOf(mode: number): number {
  const ov = modeOverride(mode);
  if (ov.campaignSectors !== undefined) return Math.max(0, ov.campaignSectors);
  return defaultCampaignSectors(mode);
}
