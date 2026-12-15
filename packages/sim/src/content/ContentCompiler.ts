import { DEFAULT_ARCHETYPES, DEFAULT_BALANCE, DEFAULT_ENEMIES } from './DefaultContent';
import type {
  BalanceNumbers,
  BalancePack,
  EnemyPack,
  EnemyStats,
  NpcBlock,
} from './ContentTypes';

export interface EnemyCompile {
  ok: boolean;
  pack: EnemyPack | null;
  errors: string[];
}

export interface BalanceCompile {
  ok: boolean;
  pack: BalancePack | null;
  errors: string[];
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

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function defaultByKind(kind: number): EnemyStats {
  for (const e of DEFAULT_ARCHETYPES) if (e.kind === kind) return e;
  for (const e of DEFAULT_ENEMIES) if (e.kind === kind) return e;
  return DEFAULT_ARCHETYPES[0];
}

function parseBlocks(v: unknown, def: NpcBlock[]): NpcBlock[] {
  if (!Array.isArray(v)) return def.map((b) => ({ ...b }));

  const out: NpcBlock[] = [];
  for (const item of v) {
    if (!isObj(item)) continue;

    const type = num(item['type'], -1);
    if (type < 0 || type > 7) continue;

    out.push({
      type,
      dur: clamp(num(item['dur'], 220), 20, 900),
      power: clamp(num(item['power'], 300), 0, 2000),
      count: clamp(Math.round(num(item['count'], 1)), 1, 6),
    });
  }

  return out;
}

/** Валидация пака: некорректное поле заменяется значением по умолчанию. */
export function compileEnemies(raw: unknown): EnemyCompile {
  const errors: string[] = [];

  if (!isObj(raw)) return { ok: false, pack: null, errors: ['пак врагов: ожидался объект'] };

  const list = raw['enemies'];
  if (!Array.isArray(list)) return { ok: false, pack: null, errors: ['пак врагов: нет массива enemies'] };

  const out: EnemyStats[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!isObj(item)) {
      errors.push(`enemies[${i}]: не объект`);
      continue;
    }

    const kind = num(item['kind'], -1);
    if (kind < 2 || kind > 9) {
      errors.push(`enemies[${i}]: kind ${kind} вне 2…9`);
      continue;
    }

    const def = defaultByKind(kind);
    const id = str(item['id'], `${def.id}_${i}`);

    if (seen.has(id)) {
      errors.push(`enemies[${i}]: дубликат id ${id}`);
      continue;
    }
    seen.add(id);

    const radius = clamp(num(item['radius'], def.radius), 6, 120);
    const hp = clamp(num(item['hp'], def.hp), 1, 50000);
    const sides = clamp(Math.round(num(item['sides'], def.sides)), 3, 8);
    const minSector = clamp(Math.round(num(item['minSector'], def.minSector)), 1, 30);
    const maxSector = clamp(Math.round(num(item['maxSector'], def.maxSector)), minSector, 30);

    out.push({
      id,
      kind,
      name: str(item['name'], def.name),
      radius,
      hp,
      cash: Math.max(0, num(item['cash'], def.cash)),
      cost: Math.max(0, num(item['cost'], def.cost)),
      sides,
      spin: num(item['spin'], def.spin),
      color: clamp(Math.round(num(item['color'], def.color)), 0, 0xffffff),
      minSector,
      maxSector,
      every: clamp(Math.round(num(item['every'], def.every)), 0, 20),
      priority: num(item['priority'], def.priority),
      enabled: bool(item['enabled'], def.enabled),
      blocks: parseBlocks(item['blocks'], def.blocks),
      boss: bool(item['boss'], def.boss),
      lore: str(item['lore'], def.lore),
    });
  }

  if (out.length === 0) {
    return { ok: false, pack: null, errors: [...errors, 'пак врагов: ни одной валидной записи'] };
  }

  return { ok: true, pack: { version: num(raw['version'], 1), enemies: out }, errors };
}

export function compileBalance(raw: unknown): BalanceCompile {
  const errors: string[] = [];

  if (!isObj(raw)) return { ok: false, pack: null, errors: ['пак баланса: ожидался объект'] };

  const src = isObj(raw['balance']) ? raw['balance'] : raw;
  const d = DEFAULT_BALANCE;

  const balance: BalanceNumbers = {
    sectorDurationSec: clamp(num(src['sectorDurationSec'], d.sectorDurationSec), 15, 300),
    bossSectorDurationSec: clamp(num(src['bossSectorDurationSec'], d.bossSectorDurationSec), 30, 600),
    sectorBaseKills: clamp(num(src['sectorBaseKills'], d.sectorBaseKills), 1, 40),
    sectorKillStep: clamp(num(src['sectorKillStep'], d.sectorKillStep), 0, 20),
    dashDamageBase: clamp(num(src['dashDamageBase'], d.dashDamageBase), 10, 1000),
    parryDamage: clamp(num(src['parryDamage'], d.parryDamage), 10, 3000),
    pulseRadius: clamp(num(src['pulseRadius'], d.pulseRadius), 40, 400),
    pulseCooldownMs: clamp(num(src['pulseCooldownMs'], d.pulseCooldownMs), 100, 3000),
    deathLockMs: clamp(num(src['deathLockMs'], d.deathLockMs), 200, 5000),
    overdriveMax: clamp(num(src['overdriveMax'], d.overdriveMax), 2, 20),
    cashPerBit: clamp(num(src['cashPerBit'], d.cashPerBit), 1, 500),
    terminalPrice: clamp(num(src['terminalPrice'], d.terminalPrice), 0, 5000),
    rerollPrice: clamp(num(src['rerollPrice'], d.rerollPrice), 0, 5000),
  };

  return { ok: true, pack: { version: num(raw['version'], 1), balance }, errors };
}
