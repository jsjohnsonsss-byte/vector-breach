/** Блок поведения НПС: тип, длительность в тиках, сила, количество. */
export interface NpcBlock {
  type: number;
  dur: number;
  power: number;
  count: number;
}

/** Текст карты модуля для редактора и админки. */
export interface CardTextData {
  name: string;
  short: string;
  description?: string;
}

/** Описание любого противника: архетипа, НПС или босса. */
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
  /** Цвет контура: 0xRRGGBB. */
  color: number;
  minSector: number;
  maxSector: number;
  /** Каждая N-я волна. 0 — вне обычных волн. */
  every: number;
  priority: number;
  enabled: boolean;
  blocks: NpcBlock[];
  boss: boolean;
  lore: string;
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

export interface CardOverride {
  id: number;
  enabled?: boolean;
  perLevel?: number;
}

export interface EnemyPack {
  version: number;
  enemies: EnemyStats[];
}

export interface BalancePack {
  version: number;
  balance: BalanceNumbers;
}
