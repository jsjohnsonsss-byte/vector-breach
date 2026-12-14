import type { BlockSpec } from '../ai/blocks/BlockTypes';
import type { ModeParams } from '../modes/ModeParams';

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
  color: number;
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

export interface ModesPack {
  version: number;
  modes: ModeParams[];
}
