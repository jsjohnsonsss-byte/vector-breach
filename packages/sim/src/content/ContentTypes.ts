/** Блок поведения НПС: тип, длительность в тиках, сила, количество. */
export interface NpcBlock {
  type: number;
  dur: number;
  power: number;
  count: number;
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
  /** С какого сектора появляется. */
  minSector: number;
  /** По какой сектор включительно. */
  maxSector: number;
  /** Каждая N-я волна. 0 — вне обычных волн. */
  every: number;
  priority: number;
  enabled: boolean;
  /** Блоки поведения. Пусто у классических архетипов. */
  blocks: NpcBlock[];
  /** Босс: не участвует в обычных волнах. */
  boss: boolean;
  /** Описание для кодекса. */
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

/** Множители режима: агрессия и доход. */
export interface ModeParams {
  aggressionQ: number;
  cashMulQ: number;
}

/** Правка карты модулей из админки. */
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
