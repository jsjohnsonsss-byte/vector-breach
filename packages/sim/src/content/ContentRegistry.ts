import { fromInt } from '../math/Fx';
import { applyCardTexts } from '../cards/registry';
import { KIND_BOSS } from '../core/EntityStore';
import { DEFAULT_BALANCE, DEFAULT_ENEMIES } from './DefaultContent';
import type { BalanceNumbers, CardTextData, EnemyStats } from './ContentTypes';

const TICKS = 120;

/**
 * Реестр активного контента. Системы читают отсюда, поэтому подмена
 * пака сразу меняет игру. По умолчанию внутри — встроенные значения.
 */
export class ContentRegistry {
  balance: BalanceNumbers = DEFAULT_BALANCE;
  enemyVersion = 0;
  balanceVersion = 0;
  cardVersion = 0;
  errors: string[] = [];

  private byKind: Array<EnemyStats | null> = [];
  private ordered: EnemyStats[] = [];

  constructor() {
    this.applyEnemies(DEFAULT_ENEMIES);
  }

  applyEnemies(list: EnemyStats[]): void {
    const byKind: Array<EnemyStats | null> = [null, null, null, null, null, null, null, null, null];
    for (const e of list) {
      if (e.kind >= 0 && e.kind < byKind.length) byKind[e.kind] = e;
    }

    this.byKind = byKind;
    this.ordered = list.slice().sort((a, b) => a.priority - b.priority);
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

  enemy(kind: number): EnemyStats | null {
    if (kind < 0 || kind >= this.byKind.length) return null;
    return this.byKind[kind];
  }

  specials(): EnemyStats[] {
    const out: EnemyStats[] = [];
    for (const e of this.ordered) {
      if (!e.enabled) continue;
      if (e.kind === KIND_BOSS) continue;
      if (e.every <= 0) continue;
      out.push(e);
    }
    return out;
  }

  fallback(): EnemyStats | null {
    for (const e of this.ordered) {
      if (!e.enabled) continue;
      if (e.kind === KIND_BOSS) continue;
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

  // — Производные значения в тиках и Q10 —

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

// — Удобные обёртки для UI и систем —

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
