/**
 * Контент-как-данные. Враги и числа баланса описываются структурами,
 * которые приходят из JSON-пака. Код систем читает их через реестр,
 * поэтому правка пака меняет игру без пересборки.
 */

export interface EnemyStats {
  /** Строковый идентификатор для админки и логов. */
  id: string;
  /** Числовой вид (KIND_*). */
  kind: number;
  name: string;
  /** Радиус хитбокса в виртуальных единицах. */
  radius: number;
  hp: number;
  /** Кэш за уничтожение. */
  cash: number;
  /** Стоимость в бюджете сложности. */
  cost: number;
  /** Число граней контура и скорость вращения (Q10-градусы за тик). */
  sides: number;
  spin: number;
  /** С какого сектора может появиться. */
  minSector: number;
  /** Каждая N-я волна. 0 — только по особому правилу (осколок, босс). */
  every: number;
  /** Порядок проверки: меньше — раньше. */
  priority: number;
  enabled: boolean;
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

export interface EnemyPack {
  version: number;
  enemies: EnemyStats[];
}

export interface BalancePack {
  version: number;
  balance: BalanceNumbers;
}
