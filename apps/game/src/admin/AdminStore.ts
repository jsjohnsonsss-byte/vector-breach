import {
  CARD_DEFS,
  contentRegistry,
  type BalanceNumbers,
  type CardTextData,
  type EnemyStats,
} from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';
import {
  emptyOverrides,
  type AdminOverrides,
  type CardOverride,
  type EnemyOverride,
} from './AdminTypes';

function pickNum(v: number | undefined, def: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

/**
 * Правки админки. Ключ оверрайда — строковый id врага, а не вид:
 * у блочных НПС вид один на всех (9), различает их только id.
 */
export class AdminStore {
  private baseEnemies: EnemyStats[] = [];
  private baseBalance: BalanceNumbers | null = null;
  private baseCards: CardTextData[] = [];
  private captured = false;

  constructor(private readonly save: SaveStore) {}

  get overrides(): AdminOverrides {
    return this.save.data.admin.overrides;
  }

  captureBase(): void {
    if (this.captured) return;
    this.captured = true;

    this.baseEnemies = [];

    for (let kind = 2; kind <= 7; kind++) {
      const e = contentRegistry.enemy(kind);
      if (e !== null) this.baseEnemies.push({ ...e });
    }

    for (const e of contentRegistry.npcList()) {
      this.baseEnemies.push({ ...e });
    }

    this.baseBalance = { ...contentRegistry.balance };
    this.baseCards = CARD_DEFS.map((c) => ({ id: c.id, name: c.name, short: c.short }));

    this.apply();
  }

  apply(): void {
    const o = this.overrides;

    if (this.baseEnemies.length > 0) {
      const list: EnemyStats[] = [];

      for (const base of this.baseEnemies) {
        const ov: EnemyOverride = o.enemies[base.id] ?? {};
        list.push({
          ...base,
          hp: Math.round(pickNum(ov.hp, base.hp)),
          cash: Math.round(pickNum(ov.cash, base.cash)),
          radius: Math.round(pickNum(ov.radius, base.radius)),
          sides: Math.round(pickNum(ov.sides, base.sides)),
          spin: Math.round(pickNum(ov.spin, base.spin)),
          minSector: Math.round(pickNum(ov.minSector, base.minSector)),
          every: Math.round(pickNum(ov.every, base.every)),
          priority: Math.round(pickNum(ov.priority, base.priority)),
          color: Math.round(pickNum(ov.color, base.color)),
          enabled: typeof ov.enabled === 'boolean' ? ov.enabled : base.enabled,
        });
      }

      contentRegistry.applyEnemies(list);
    }

    const bb = this.baseBalance;
    if (bb !== null) {
      const merged: BalanceNumbers = { ...bb };
      const bo = o.balance;
      const keys = Object.keys(bo) as Array<keyof BalanceNumbers>;
      for (const key of keys) {
        const v = bo[key];
        if (typeof v === 'number' && Number.isFinite(v)) merged[key] = v;
      }
      contentRegistry.applyBalance(merged);
    }

    if (this.baseCards.length > 0) {
      const list: CardTextData[] = [];
      for (const base of this.baseCards) {
        const ov: CardOverride = o.cards[String(base.id)] ?? {};
        list.push({
          id: base.id,
          name: typeof ov.name === 'string' && ov.name.length > 0 ? ov.name : base.name,
          short: typeof ov.short === 'string' && ov.short.length > 0 ? ov.short : base.short,
        });
      }
      contentRegistry.applyCards(list);
    }
  }

  /** Все враги: классические архетипы и блочные НПС. */
  enemyList(): EnemyStats[] {
    const out: EnemyStats[] = [];
    const seen = new Set<string>();

    for (let kind = 2; kind <= 7; kind++) {
      const e = contentRegistry.enemy(kind);
      if (e !== null) {
        out.push(e);
        seen.add(e.id);
      }
    }

    for (const e of contentRegistry.npcList()) {
      if (seen.has(e.id)) continue;
      out.push(e);
    }

    return out;
  }

  setEnemyField(id: string, field: keyof EnemyOverride, value: number | boolean): void {
    const cur: EnemyOverride = this.overrides.enemies[id] ?? {};

    if (typeof value === 'boolean') {
      if (field === 'enabled') cur.enabled = value;
    } else if (field !== 'enabled') {
      cur[field] = value;
    }

    this.overrides.enemies[id] = cur;
    this.save.commit();
    this.apply();
  }

  setBalanceField(key: keyof BalanceNumbers, value: number): void {
    if (!Number.isFinite(value)) return;
    this.overrides.balance[key] = value;
    this.save.commit();
    this.apply();
  }

  setCardText(id: number, field: 'name' | 'short', value: string): void {
    const cur: CardOverride = this.overrides.cards[String(id)] ?? {};
    if (field === 'name') cur.name = value;
    else cur.short = value;

    this.overrides.cards[String(id)] = cur;
    this.save.commit();
    this.apply();
  }

  patchCount(): number {
    let n = 0;
    n += Object.keys(this.overrides.enemies).length;
    n += Object.keys(this.overrides.balance).length;
    n += Object.keys(this.overrides.cards).length;
    return n;
  }

  resetAll(): void {
    this.save.data.admin.overrides = emptyOverrides();
    this.save.commit();
    this.apply();
  }

  exportJson(): string {
    return JSON.stringify(this.overrides, null, 2);
  }

  importJson(text: string): { ok: boolean; error: string } {
    try {
      const parsed = JSON.parse(text) as Partial<AdminOverrides>;
      if (typeof parsed !== 'object' || parsed === null) {
        return { ok: false, error: 'это не объект' };
      }

      this.save.data.admin.overrides = {
        version: 1,
        enemies: typeof parsed.enemies === 'object' && parsed.enemies !== null ? parsed.enemies : {},
        balance: typeof parsed.balance === 'object' && parsed.balance !== null ? parsed.balance : {},
        cards: typeof parsed.cards === 'object' && parsed.cards !== null ? parsed.cards : {},
      };
      this.save.commit();
      this.apply();
      return { ok: true, error: '' };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'ошибка разбора JSON' };
    }
  }
}
