import { fromInt } from '../math/Fx';
import { applyCardTexts } from '../cards/registry';
import { KIND_BOSS, KIND_NPC } from '../core/EntityStore';
import { DEFAULT_BALANCE, DEFAULT_ENEMIES } from './DefaultContent';
import {
  clampModeParams,
  MODE_PARAM_DEFAULTS,
  paramsById,
  type ModeParams,
} from '../modes/ModeParams';
import type { BalanceNumbers, CardTextData, EnemyStats } from './ContentTypes';

const TICKS = 120;

type ModePatch = Partial<Omit<ModeParams, 'id' | 'key'>>;

/**
 * Активный контент. База режимов приходит из пака, а оверрайды админа
 * лежат отдельно — загрузка пака больше не стирает правки.
 */
export class ContentRegistry {
  balance: BalanceNumbers = DEFAULT_BALANCE;
  enemyVersion = 0;
  balanceVersion = 0;
  cardVersion = 0;
  modeVersion = 0;
  errors: string[] = [];

  private byKind: Array<EnemyStats | null> = [];
  private ordered: EnemyStats[] = [];
  private npcs: EnemyStats[] = [];

  private modeBase: ModeParams[] = MODE_PARAM_DEFAULTS.map((p: ModeParams) => ({ ...p }));
  private modeOverrides: Record<string, ModePatch> = {};

  constructor() {
    this.applyEnemies(DEFAULT_ENEMIES);
  }

  applyEnemies(list: EnemyStats[]): void {
    const byKind: Array<EnemyStats | null> = new Array(10).fill(null);
    const npcs: EnemyStats[] = [];

    for (const e of list) {
      if (e.kind === KIND_NPC) {
        npcs.push(e);
        continue;
      }
      if (e.kind >= 0 && e.kind < byKind.length) byKind[e.kind] = e;
    }

    this.byKind = byKind;
    this.npcs = npcs.slice().sort((a, b) => a.priority - b.priority);
    this.ordered = list
      .filter((e) => e.kind !== KIND_NPC)
      .slice()
      .sort((a, b) => a.priority - b.priority);
    this.enemyVersion++;
  }

  applyBalance(b: BalanceNumbers): void {
    this.balance = b;
    this.balanceVersion++;
  }

  applyCards(list: CardTextData[]): void {
    applyCardTexts(list);
    this.cardVersion++;
  }

  /** Пак режимов обновляет только базу, правки админа остаются. */
  applyModes(list: ModeParams[]): void {
    const base: ModeParams[] = MODE_PARAM_DEFAULTS.map((p: ModeParams) => ({ ...p }));

    for (const p of list) {
      const idx = base.findIndex((b: ModeParams) => b.id === p.id);
      if (idx < 0) continue;
      base[idx] = clampModeParams({ ...base[idx], ...p });
    }

    this.modeBase = base;
    this.modeVersion++;
  }

  setModeOverride(id: number, patch: ModePatch): void {
    const key = String(id);
    const cur: ModePatch = { ...(this.modeOverrides[key] ?? {}) };
    const keys = Object.keys(patch) as Array<keyof ModePatch>;

    for (const k of keys) {
      const v = patch[k];
      if (typeof v === 'number' && Number.isFinite(v)) cur[k] = v;
    }

    this.modeOverrides[key] = cur;
    this.modeVersion++;
  }

  resetModeOverrides(): void {
    this.modeOverrides = {};
    this.modeVersion++;
  }

  modeOverridesSnapshot(): Record<string, ModePatch> {
    const out: Record<string, ModePatch> = {};
    const keys = Object.keys(this.modeOverrides);
    for (const k of keys) out[k] = { ...this.modeOverrides[k] };
    return out;
  }

  /** Итоговые параметры: база пака плюс правки админа. */
  modeParams(id: number): ModeParams {
    const base = paramsById(this.modeBase, id);
    const ov: ModePatch = this.modeOverrides[String(id)] ?? {};
    return clampModeParams({ ...base, ...ov });
  }

  modeParamsList(): ModeParams[] {
    const out: ModeParams[] = [];
    for (const b of this.modeBase) out.push(this.modeParams(b.id));
    return out;
  }

  enemy(kind: number): EnemyStats | null {
    if (kind < 0 || kind >= this.byKind.length) return null;
    return this.byKind[kind];
  }

  npcAt(index: number): EnemyStats | null {
    if (index < 0 || index >= this.npcs.length) return null;
    return this.npcs[index];
  }

  npcCount(): number {
    return this.npcs.length;
  }

  npcList(): EnemyStats[] {
    const out: EnemyStats[] = [];
    for (const e of this.npcs) if (e.enabled) out.push(e);
    return out;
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
      if (e.kind === KIND_BOSS) continue;
      if (e.kind === KIND_NPC) continue;
      if (e.every <= 0) continue;
      out.push(e);
    }
    return out;
  }

  fallback(): EnemyStats | null {
    for (const e of this.ordered) {
      if (!e.enabled) continue;
      if (e.kind === KIND_BOSS) continue;
      if (e.kind === KIND_NPC) continue;
      if (e.every !== 0) continue;
      return e;
    }
    return null;
  }

  count(): number {
    let n = 0;
    for (const e of this.ordered) if (e.enabled) n++;
    for (const e of this.npcs) if (e.enabled) n++;
    return n;
  }

  cost(kind: number): number {
    const e = this.enemy(kind);
    return e === null ? 0 : e.cost;
  }

  spawnIntervalFor(mode: number): number {
    return Math.max(20, this.modeParams(mode).spawnIntervalTicks);
  }

  waveSizeFor(mode: number): number {
    return Math.max(1, this.modeParams(mode).waveSize);
  }

  maxAliveFor(mode: number): number {
    return Math.max(1, this.modeParams(mode).maxAlive);
  }

  aggressionFor(mode: number): number {
    return this.modeParams(mode).aggressionQ;
  }

  cashMulFor(mode: number): number {
    return this.modeParams(mode).cashMulQ;
  }

  chargesFor(mode: number): number {
    return Math.max(1, this.modeParams(mode).charges);
  }

  sectorTicksFor(mode: number): number {
    const sec = this.modeParams(mode).sectorSeconds;
    return sec > 0 ? Math.round(sec * TICKS) : this.sectorTicks();
  }

  targetBaseFor(mode: number): number {
    return Math.max(1, this.modeParams(mode).targetBase);
  }

  targetStepFor(mode: number): number {
    return Math.max(0, this.modeParams(mode).targetStep);
  }

  sectorTicks(): number {
    return Math.round(this.balance.sectorDurationSec * TICKS);
  }

  bossSectorTicks(): number {
    return Math.round(this.balance.bossSectorDurationSec * TICKS);
  }

  baseKills(): number {
    return Math.round(this.balance.sectorBaseKills);
  }

  killStep(): number {
    return Math.round(this.balance.sectorKillStep);
  }

  dashDamage(): number {
    return Math.round(this.balance.dashDamageBase);
  }

  parryDamageQ(): number {
    return fromInt(Math.round(this.balance.parryDamage));
  }

  pulseRadiusQ(): number {
    return fromInt(Math.round(this.balance.pulseRadius));
  }

  pulseCooldownTicks(): number {
    return Math.round((this.balance.pulseCooldownMs / 1000) * TICKS);
  }

  deathLockTicks(): number {
    return Math.round((this.balance.deathLockMs / 1000) * TICKS);
  }

  overdriveMaxQ(): number {
    return fromInt(Math.round(this.balance.overdriveMax));
  }

  cashPerBit(): number {
    return Math.max(1, Math.round(this.balance.cashPerBit));
  }

  terminalPrice(): number {
    return Math.round(this.balance.terminalPrice);
  }

  rerollPrice(): number {
    return Math.round(this.balance.rerollPrice);
  }
}

export const contentRegistry = new ContentRegistry();

export function sectorTicks(): number {
  return contentRegistry.sectorTicks();
}

export function bossSectorTicks(): number {
  return contentRegistry.bossSectorTicks();
}

export function deathLockTicks(): number {
  return contentRegistry.deathLockTicks();
}

export function terminalPrice(): number {
  return contentRegistry.terminalPrice();
}

export function rerollPrice(): number {
  return contentRegistry.rerollPrice();
}

export function cashPerBit(): number {
  return contentRegistry.cashPerBit();
}
