import { KIND_BOSS } from '../core/EntityStore';
import { DEFAULT_BALANCE, DEFAULT_ENEMIES } from './DefaultContent';
import type { BalanceNumbers, EnemyStats } from './ContentTypes';

/**
 * Реестр активного контента. Системы читают отсюда, поэтому подмена
 * пака сразу меняет игру. По умолчанию внутри — встроенные значения,
 * то есть игра работает даже без загруженного пака.
 */
export class ContentRegistry {
  balance: BalanceNumbers = DEFAULT_BALANCE;
  enemyVersion = 0;
  balanceVersion = 0;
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

  enemy(kind: number): EnemyStats | null {
    if (kind < 0 || kind >= this.byKind.length) return null;
    return this.byKind[kind];
  }

  /** Враги с правилом «каждая N-я волна», в порядке приоритета. */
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

  /** Враг по умолчанию для обычной волны. */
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

  /** Стоимость врага в бюджете сложности — понадобится генератору волн. */
  cost(kind: number): number {
    const e = this.enemy(kind);
    return e === null ? 0 : e.cost;
  }
}

export const contentRegistry = new ContentRegistry();
