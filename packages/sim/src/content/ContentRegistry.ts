import { DEFAULT_BALANCE, DEFAULT_ENEMIES } from './DefaultContent';
import type {
  BalanceNumbers,
  CardOverride,
  EnemyStats,
  ModeParams,
} from './ContentTypes';

const FORGE_KEY = 'vb.npc.forge.v1';

const MODE_PARAMS: Record<number, ModeParams> = {
  0: { aggressionQ: 1024, cashMulQ: 1024 },
  1: { aggressionQ: 1100, cashMulQ: 1024 },
  2: { aggressionQ: 1200, cashMulQ: 900 },
  3: { aggressionQ: 1300, cashMulQ: 1100 },
  4: { aggressionQ: 900, cashMulQ: 800 },
  5: { aggressionQ: 1100, cashMulQ: 1200 },
  6: { aggressionQ: 1024, cashMulQ: 1024 },
  7: { aggressionQ: 1024, cashMulQ: 1024 },
  8: { aggressionQ: 1150, cashMulQ: 1100 },
  9: { aggressionQ: 800, cashMulQ: 1024 },
};

const DEFAULT_WAVE = 3;
const DEFAULT_ALIVE = 5;
const DEFAULT_INTERVAL = 90;
const DEFAULT_CHARGES = 3;

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Единственный источник контента в рантайме. Стартует с встроенных
 * значений, затем накладывает правки мастерской НПС и админки.
 * Все числа боя читаются отсюда, поэтому кнопка «применить» меняет
 * игру без пересборки.
 */
export class ContentRegistry {
  balance: BalanceNumbers = DEFAULT_BALANCE;
  enemyVersion = 0;
  balanceVersion = 0;
  cardVersion = 0;
  errors: string[] = [];

  private all: EnemyStats[] = [];
  private byKind: Array<EnemyStats | null> = [];
  private ordered: EnemyStats[] = [];
  private npcs: EnemyStats[] = [];
  private cards: CardOverride[] = [];

  constructor() {
    this.applyEnemies(DEFAULT_ENEMIES);
    this.loadForge();
  }

  // — Враги —

  applyEnemies(list: EnemyStats[]): void {
    this.all = list.slice();

    const byKind: Array<EnemyStats | null> = new Array(10).fill(null);
    for (const e of list) {
      if (e.kind >= 0 && e.kind < byKind.length && byKind[e.kind] === null) byKind[e.kind] = e;
    }

    this.byKind = byKind;
    this.ordered = list.slice().sort((a, b) => a.priority - b.priority);

    const npcs: EnemyStats[] = [];
    for (const e of this.ordered) {
      if (e.kind === 9 && e.enabled) npcs.push(e);
    }
    this.npcs = npcs;

    this.enemyVersion++;
  }

  applyBalance(b: BalanceNumbers): void {
    this.balance = b;
    this.balanceVersion++;
  }

  /** Правки карт модулей: сохраняются и применяются к пулу. */
  applyCards(list: CardOverride[]): void {
    this.cards = Array.isArray(list) ? list.slice() : [];
    this.cardVersion++;
  }

  cardOverrides(): CardOverride[] {
    return this.cards.slice();
  }

  enemy(kind: number): EnemyStats | null {
    if (kind < 0 || kind >= this.byKind.length) return null;
    return this.byKind[kind];
  }

  allEnemies(): EnemyStats[] {
    return this.all;
  }

  npcList(): EnemyStats[] {
    return this.npcs;
  }

  npcAt(index: number): EnemyStats | null {
    if (index < 0 || index >= this.npcs.length) return null;
    return this.npcs[index];
  }

  npcIndexOf(def: EnemyStats): number {
    for (let i = 0; i < this.npcs.length; i++) {
      if (this.npcs[i].id === def.id) return i;
    }
    return -1;
  }

  specials(): EnemyStats[] {
    const out: EnemyStats[] = [];
    for (const e of this.ordered) {
      if (!e.enabled) continue;
      if (e.kind === 7 || e.kind === 9) continue;
      if (e.every <= 0) continue;
      out.push(e);
    }
    return out;
  }

  fallback(): EnemyStats | null {
    for (const e of this.ordered) {
      if (!e.enabled) continue;
      if (e.kind === 7 || e.kind === 9) continue;
      if (e.every !== 0) continue;
      return e;
    }
    return null;
  }

  count(): number {
    let n = 0;
    for (const e of this.ordered) if (e.enabled) n++;
    return n;
  }

  cost(kind: number): number {
    const e = this.enemy(kind);
    return e === null ? 0 : e.cost;
  }

  // — Числа боя —

  /** Урон рывка в Q10. */
  get dashDamage(): number {
    return this.balance.dashDamageBase * 1024;
  }

  get parryDamageQ(): number {
    return this.balance.parryDamage * 1024;
  }

  get pulseRadiusQ(): number {
    return this.balance.pulseRadius * 1024;
  }

  get pulseCooldownTicks(): number {
    return Math.max(1, Math.round((this.balance.pulseCooldownMs / 1000) * 120));
  }

  get deathLockTicks(): number {
    return Math.max(1, Math.round((this.balance.deathLockMs / 1000) * 120));
  }

  get overdriveMaxQ(): number {
    return Math.round(this.balance.overdriveMax * 1024);
  }

  // — Режимы и сектора —

  modeParams(mode: number): ModeParams {
    const p = MODE_PARAMS[mode];
    return p === undefined ? MODE_PARAMS[0] : p;
  }

  waveSizeFor(_mode: number): number {
    return DEFAULT_WAVE;
  }

  maxAliveFor(_mode: number): number {
    return DEFAULT_ALIVE;
  }

  spawnIntervalFor(_mode: number): number {
    return DEFAULT_INTERVAL;
  }

  targetBaseFor(_mode: number): number {
    return this.balance.sectorBaseKills;
  }

  targetStepFor(_mode: number): number {
    return this.balance.sectorKillStep;
  }

  chargesFor(_mode: number): number {
    return DEFAULT_CHARGES;
  }

  sectorTicksFor(_mode: number): number {
    return Math.round(this.balance.sectorDurationSec * 120);
  }

  terminalPrice(): number {
    return this.balance.terminalPrice;
  }

  rerollPrice(): number {
    return this.balance.rerollPrice;
  }

  // — Правки из админки —

  upsertEnemy(def: EnemyStats): void {
    const list = this.all.slice();
    let found = false;

    for (let i = 0; i < list.length; i++) {
      if (list[i].id === def.id) {
        list[i] = def;
        found = true;
        break;
      }
    }

    if (!found) list.push(def);

    this.applyEnemies(list);
    this.saveForge();
  }

  removeEnemy(id: string): void {
    this.applyEnemies(this.all.filter((e) => e.id !== id));
    this.saveForge();
  }

  exportEnemies(): EnemyStats[] {
    return this.all.slice();
  }

  private saveForge(): void {
    const s = storage();
    if (s === null) return;

    try {
      s.setItem(FORGE_KEY, JSON.stringify(this.all));
    } catch {
      // приватный режим
    }
  }

  private loadForge(): void {
    const s = storage();
    if (s === null) return;

    try {
      const raw = s.getItem(FORGE_KEY);
      if (raw === null) return;

      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed) || parsed.length === 0) return;

      const list: EnemyStats[] = [];
      for (const item of parsed) {
        if (typeof item !== 'object' || item === null) continue;

        const rec = item as Record<string, unknown>;
        if (typeof rec['id'] !== 'string' || typeof rec['kind'] !== 'number') continue;

        list.push(rec as unknown as EnemyStats);
      }

      if (list.length > 0) this.applyEnemies(list);
    } catch {
      // повреждённые правки игнорируются
    }
  }
}

export const contentRegistry = new ContentRegistry();

/** Цена услуг Векторного Терминала. */
export function terminalPrice(): number {
  return contentRegistry.balance.terminalPrice;
}

/** Цена переброса карт. */
export function rerollPrice(): number {
  return contentRegistry.balance.rerollPrice;
}

/** Пауза перед возможностью рестарта после смерти, в тиках. */
export function deathLockTicks(): number {
  return Math.max(1, Math.round((contentRegistry.balance.deathLockMs / 1000) * 120));
}
