import { CARD_DEFS } from '../cards/registry';
import type {
  BalanceNumbers,
  CardTextData,
  EnemyStats,
} from './ContentTypes';

/**
 * Значения по умолчанию — ровно те, что были зашиты в коде до S11.
 * Пак из JSON накладывается поверх, поэтому игра работает даже если
 * пак повреждён или отсутствует.
 */
export const DEFAULT_ENEMIES: EnemyStats[] = [
  {
    id: 'boss5', kind: 7, name: 'СЕРВЕР-СТРАЖ',
    radius: 60, hp: 2500, cash: 250, cost: 0,
    sides: 6, spin: 110,
    minSector: 5, every: 0, priority: 0, enabled: true,
  },
  {
    id: 'singularity', kind: 5, name: 'СИНГУЛЯРНОСТЬ',
    radius: 30, hp: 300, cash: 40, cost: 60,
    sides: 6, spin: 90,
    minSector: 4, every: 9, priority: 10, enabled: true,
  },
  {
    id: 'weaver', kind: 6, name: 'ТКАЧ',
    radius: 20, hp: 120, cash: 35, cost: 55,
    sides: 3, spin: 500,
    minSector: 4, every: 7, priority: 20, enabled: true,
  },
  {
    id: 'bastion', kind: 4, name: 'БАСТИОН',
    radius: 26, hp: 220, cash: 25, cost: 45,
    sides: 4, spin: 0,
    minSector: 3, every: 4, priority: 30, enabled: true,
  },
  {
    id: 'prism', kind: 3, name: 'СНАЙПЕР-ПРИЗМА',
    radius: 20, hp: 150, cash: 20, cost: 35,
    sides: 4, spin: 0,
    minSector: 1, every: 3, priority: 40, enabled: true,
  },
  {
    id: 'shard', kind: 2, name: 'ОСКОЛОК',
    radius: 18, hp: 100, cash: 10, cost: 20,
    sides: 3, spin: 420,
    minSector: 1, every: 0, priority: 90, enabled: true,
  },
];

export const DEFAULT_BALANCE: BalanceNumbers = {
  sectorDurationSec: 45,
  bossSectorDurationSec: 90,
  sectorBaseKills: 6,
  sectorKillStep: 2,
  dashDamageBase: 100,
  parryDamage: 300,
  pulseRadius: 130,
  pulseCooldownMs: 750,
  deathLockMs: 1580,
  overdriveMax: 8,
  cashPerBit: 40,
  terminalPrice: 250,
  rerollPrice: 50,
};

export const DEFAULT_CARD_TEXTS: CardTextData[] = CARD_DEFS.map((c) => ({
  id: c.id,
  name: c.name,
  short: c.short,
}));
