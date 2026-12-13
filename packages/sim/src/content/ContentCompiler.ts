import { DEFAULT_BALANCE, DEFAULT_CARD_TEXTS, DEFAULT_ENEMIES } from './DefaultContent';
import type {
  BalanceNumbers,
  BalancePack,
  CardTextData,
  CardsPack,
  EnemyPack,
  EnemyStats,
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

/** Валидация пака врагов: ошибка в поле не ломает игру. */
export function compileEnemies(raw: unknown): EnemyCompile {
  const errors: string[] = [];

  if (!isObj(raw)) return { ok: false, pack: null, errors: ['пак врагов: ожидался объект'] };

  const rawList = raw['enemies'];
  if (!Array.isArray(rawList)) {
    return { ok: false, pack: null, errors: ['пак врагов: нет массива enemies'] };
  }

  const out: EnemyStats[] = [];
  const seen = new Set<number>();

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!isObj(item)) {
      errors.push(`enemies[${i}]: не объект`);
      continue;
    }

    const kindRaw = num(item['kind'], -1);
    if (kindRaw < 2 || kindRaw > 7) {
      errors.push(`enemies[${i}]: kind ${String(item['kind'])} вне 2…7`);
      continue;
    }
    if (seen.has(kindRaw)) {
      errors.push(`enemies[${i}]: дубликат kind ${kindRaw}`);
      continue;
    }

    const def = defaultByKind(kindRaw);
    if (def === null) {
      errors.push(`enemies[${i}]: kind ${kindRaw} неизвестен`);
      continue;
    }

    const radius = num(item['radius'], def.radius);
    if (radius < 6 || radius > 120) {
      errors.push(`enemies[${i}]: radius ${radius} вне 6…120, взято ${def.radius}`);
    }

    const hp = num(item['hp'], def.hp);
    if (hp < 1 || hp > 50000) {
      errors.push(`enemies[${i}]: hp ${hp} вне 1…50000, взято ${def.hp}`);
    }

    const sides = num(item['sides'], def.sides);
    if (sides < 3 || sides > 8) {
      errors.push(`enemies[${i}]: sides ${sides} вне 3…8, взято ${def.sides}`);
    }

    const minSector = num(item['minSector'], def.minSector);
    const every = num(item['every'], def.every);

    seen.add(kindRaw);
    out.push({
      id: str(item['id'], def.id),
      kind: kindRaw,
      name: str(item['name'], def.name),
      radius: radius >= 6 && radius <= 120 ? radius : def.radius,
      hp: hp >= 1 && hp <= 50000 ? hp : def.hp,
      cash: Math.max(0, num(item['cash'], def.cash)),
      cost: Math.max(0, num(item['cost'], def.cost)),
      sides: sides >= 3 && sides <= 8 ? sides : def.sides,
      spin: num(item['spin'], def.spin),
      minSector: minSector < 1 ? 1 : minSector > 10 ? 10 : minSector,
      every: every < 0 ? 0 : every > 20 ? 20 : every,
      priority: num(item['priority'], def.priority),
      enabled: bool(item['enabled'], def.enabled),
    });
  }

  if (out.length === 0) {
    return { ok: false, pack: null, errors: [...errors, 'пак врагов: ни одной валидной записи'] };
  }

  return { ok: true, pack: { version: num(raw['version'], 1), enemies: out }, errors };
}

/** Валидация чисел баланса: любое поле можно не указывать. */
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

/** Валидация текстов карт: неизвестные id отбрасываются. */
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

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
