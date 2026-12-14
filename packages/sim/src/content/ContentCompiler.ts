import {
  DEFAULT_BALANCE,
  DEFAULT_CARD_TEXTS,
  DEFAULT_ENEMIES,
  DEFAULT_MODE_PARAMS,
} from './DefaultContent';
import { MAX_BLOCKS, blockTypeFromName, type BlockSpec } from '../ai/blocks/BlockTypes';
import { clampModeParams, MODE_PARAM_DEFAULTS, type ModeParams } from '../modes/ModeParams';
import type {
  BalanceNumbers,
  BalancePack,
  CardTextData,
  CardsPack,
  EnemyPack,
  EnemyStats,
  ModesPack,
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

export interface CardsCompile {
  ok: boolean;
  pack: CardsPack | null;
  errors: string[];
}

export interface ModesCompile {
  ok: boolean;
  pack: ModesPack | null;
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

function defaultByKind(kind: number): EnemyStats | null {
  for (const e of DEFAULT_ENEMIES) {
    if (e.kind === kind) return e;
  }
  return null;
}

function parseBlocks(raw: unknown, errors: string[], tag: string): BlockSpec[] {
  if (!Array.isArray(raw)) return [];

  const out: BlockSpec[] = [];

  for (let i = 0; i < raw.length && out.length < MAX_BLOCKS; i++) {
    const item = raw[i];
    if (!isObj(item)) {
      errors.push(`${tag}: blocks[${i}] не объект`);
      continue;
    }

    const typeName = str(item['type'], '');
    const type = blockTypeFromName(typeName);
    if (type < 0) {
      errors.push(`${tag}: blocks[${i}] неизвестный тип «${typeName}»`);
      continue;
    }

    out.push({
      type,
      dur: Math.max(10, Math.min(600, Math.round(num(item['dur'], 90)))),
      power: Math.max(0, Math.min(5000, Math.round(num(item['power'], 300)))),
      count: Math.max(0, Math.min(8, Math.round(num(item['count'], 0)))),
    });
  }

  return out;
}

export function compileEnemies(raw: unknown): EnemyCompile {
  const errors: string[] = [];

  if (!isObj(raw)) return { ok: false, pack: null, errors: ['пак врагов: ожидался объект'] };

  const rawList = raw['enemies'];
  if (!Array.isArray(rawList)) {
    return { ok: false, pack: null, errors: ['пак врагов: нет массива enemies'] };
  }

  const out: EnemyStats[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!isObj(item)) {
      errors.push(`enemies[${i}]: не объект`);
      continue;
    }

    const id = str(item['id'], `e${i}`);
    if (seen.has(id)) {
      errors.push(`enemies[${i}]: дубликат id ${id}`);
      continue;
    }

    const kindRaw = num(item['kind'], -1);
    const isNpc = kindRaw === 9;

    if (!isNpc && (kindRaw < 2 || kindRaw > 7)) {
      errors.push(`enemies[${i}]: kind ${String(item['kind'])} вне 2…7 или 9`);
      continue;
    }

    const def = isNpc ? null : defaultByKind(kindRaw);
    if (!isNpc && def === null) {
      errors.push(`enemies[${i}]: kind ${kindRaw} неизвестен`);
      continue;
    }

    const base = def as EnemyStats | null;
    const radius = num(item['radius'], base === null ? 20 : base.radius);
    const hp = num(item['hp'], base === null ? 120 : base.hp);
    const sides = num(item['sides'], base === null ? 3 : base.sides);

    const blocks = isNpc ? parseBlocks(item['blocks'], errors, `enemies[${i}]`) : [];
    if (isNpc && blocks.length === 0) {
      errors.push(`enemies[${i}]: НПС без блоков поведения`);
      continue;
    }

    seen.add(id);
    out.push({
      id,
      kind: kindRaw,
      name: str(item['name'], base === null ? id : base.name),
      radius: radius >= 6 && radius <= 120 ? radius : 20,
      hp: hp >= 1 && hp <= 50000 ? hp : 120,
      cash: Math.max(0, num(item['cash'], base === null ? 12 : base.cash)),
      cost: Math.max(0, num(item['cost'], base === null ? 30 : base.cost)),
      sides: sides >= 3 && sides <= 8 ? sides : 3,
      spin: num(item['spin'], base === null ? 300 : base.spin),
      minSector: Math.max(1, Math.min(10, Math.round(num(item['minSector'], 3)))),
      every: Math.max(0, Math.min(20, Math.round(num(item['every'], 0)))),
      priority: num(item['priority'], 60),
      enabled: bool(item['enabled'], true),
      color: Math.max(0, Math.min(0xffffff, Math.round(num(item['color'], 0xff0055)))),
      blocks,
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

export function compileCards(raw: unknown): CardsCompile {
  const errors: string[] = [];

  if (!isObj(raw)) return { ok: false, pack: null, errors: ['пак карт: ожидался объект'] };

  const rawList = raw['cards'];
  if (!Array.isArray(rawList)) {
    return { ok: false, pack: null, errors: ['пак карт: нет массива cards'] };
  }

  const out: CardTextData[] = [];
  const seen = new Set<number>();

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!isObj(item)) {
      errors.push(`cards[${i}]: не объект`);
      continue;
    }

    const id = num(item['id'], -1);
    if (id < 1 || id > DEFAULT_CARD_TEXTS.length) {
      errors.push(`cards[${i}]: id ${String(item['id'])} вне 1…${DEFAULT_CARD_TEXTS.length}`);
      continue;
    }
    if (seen.has(id)) {
      errors.push(`cards[${i}]: дубликат id ${id}`);
      continue;
    }

    const def = DEFAULT_CARD_TEXTS[id - 1];
    seen.add(id);
    out.push({
      id,
      name: str(item['name'], def.name),
      short: str(item['short'], def.short),
    });
  }

  if (out.length === 0) {
    return { ok: false, pack: null, errors: [...errors, 'пак карт: ни одной записи'] };
  }

  return { ok: true, pack: { version: num(raw['version'], 1), cards: out }, errors };
}

/** Пак параметров режимов: неизвестные id пропускаются. */
export function compileModes(raw: unknown): ModesCompile {
  const errors: string[] = [];

  if (!isObj(raw)) return { ok: false, pack: null, errors: ['пак режимов: ожидался объект'] };

  const rawList = raw['modes'];
  if (!Array.isArray(rawList)) {
    return { ok: false, pack: null, errors: ['пак режимов: нет массива modes'] };
  }

  const out: ModeParams[] = [];
  const seen = new Set<number>();

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!isObj(item)) {
      errors.push(`modes[${i}]: не объект`);
      continue;
    }

    const id = num(item['id'], -1);
    if (id < 0 || id >= MODE_PARAM_DEFAULTS.length) {
      errors.push(`modes[${i}]: id ${String(item['id'])} вне 0…${MODE_PARAM_DEFAULTS.length - 1}`);
      continue;
    }
    if (seen.has(id)) {
      errors.push(`modes[${i}]: дубликат id ${id}`);
      continue;
    }

    const def = MODE_PARAM_DEFAULTS[id];
    seen.add(id);

    out.push(
      clampModeParams({
        id,
        key: str(item['key'], def.key),
        spawnIntervalTicks: num(item['spawnIntervalTicks'], def.spawnIntervalTicks),
        waveSize: num(item['waveSize'], def.waveSize),
        maxAlive: num(item['maxAlive'], def.maxAlive),
        aggressionQ: num(item['aggressionQ'], def.aggressionQ),
        sectorSeconds: num(item['sectorSeconds'], def.sectorSeconds),
        targetBase: num(item['targetBase'], def.targetBase),
        targetStep: num(item['targetStep'], def.targetStep),
        cashMulQ: num(item['cashMulQ'], def.cashMulQ),
        charges: num(item['charges'], def.charges),
      }),
    );
  }

  if (out.length === 0) {
    return { ok: false, pack: null, errors: [...errors, 'пак режимов: ни одной записи'] };
  }

  return { ok: true, pack: { version: num(raw['version'], 1), modes: out }, errors };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
