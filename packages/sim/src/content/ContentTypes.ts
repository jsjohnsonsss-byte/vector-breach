/** Блок поведения НПС: тип, длительность в тиках, сила, количество. */
export interface NpcBlock {
  type: number;
  dur: number;
  power: number;
  count: number;
}

/** Текст карты модуля: id совпадает с номером карты в реестре. */
export interface CardTextData {
  id: number;
  name: string;
  short: string;
  description?: string;
  enabled?: boolean;
  perLevel?: number;
}

/** Правка карты из админки. */
export interface CardOverride {
  id: number;
  enabled?: boolean;
  perLevel?: number;
  name?: string;
  short?: string;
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

/**
 * Настройка режима внутри контента: только множители. Полный ModeParams
 * живёт в modes/ModeParams, поэтому имена не пересекаются.
 */
export interface ModeTuning {
  aggressionQ: number;
  cashMulQ: number;
}

export interface EnemyPack {
  version: number;
  enemies: EnemyStats[];
}

export interface BalancePack {
  version: number;
  balance: BalanceNumbers;
}
