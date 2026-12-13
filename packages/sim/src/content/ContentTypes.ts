import type { BlockSpec } from '../ai/blocks/BlockTypes';

/**
 * Контент-как-данные: враги, числа баланса и тексты карт.
 * Классические архетипы имеют kind 2…7 и зашитое поведение.
 * НПС из блочного конструктора имеют kind 9 и массив blocks.
 */

export interface EnemyStats {
  id: string;
  kind: number;
  name: string;
  radius: number;
  hp: number;
  cash: number;
  cost: number;
  sides: number;
  spin: number;
  minSector: number;
  every: number;
  priority: number;
  enabled: boolean;
  /** Цвет контура, 0xRRGGBB. Для kind 9 задаётся в паке. */
  color: number;
  /** Блоки поведения. Только для kind 9. */
  blocks: BlockSpec[];
}

export interface BalanceNumbers {
  sectorDurationSec: number;
  bossSectorDurationSec: number;
  sectorBaseKills: number;
  sectorKillStep: number;
  dashDamageBase: number;
  parryDamage: number;
  pulseRadius: number;
  pulseCooldownMs: number;
  deathLockMs: number;
  overdriveMax: number;
  cashPerBit: number;
  terminalPrice: number;
  rerollPrice: number;
}

export interface CardTextData {
  id: number;
  name: string;
  short: string;
}

export interface EnemyPack {
  version: number;
  enemies: EnemyStats[];
}

export interface BalancePack {
  version: number;
  balance: BalanceNumbers;
}

export interface CardsPack {
  version: number;
  cards: CardTextData[];
}
