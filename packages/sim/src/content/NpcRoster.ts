import { contentRegistry } from './ContentRegistry';
import type { EnemyStats } from './ContentTypes';
import {
  BLK_CHARGE, BLK_CHASE, BLK_GRAVITY, BLK_ORBIT,
  BLK_SHOT, BLK_SHIELD, BLK_SUMMON, BLK_TELEPORT,
} from '../ai/blocks/BlockTypes';

export interface Workplace {
  minSector: number;
  maxSector: number;
  /** Относительный вес при выборе: больше — чаще. */
  weight: number;
  /** Сложность поведения — для подписи в кодексе. */
  tier: number;
}

/**
 * Место работы определяется ведущим блоком поведения, а не именем.
 * Простые погони — ранние сектора, призыв и гравитация — поздние.
 * Так ростер сам подстраивается под любой пак НПС из админки.
 */
const BY_BLOCK: Record<number, Workplace> = {
  [BLK_CHASE]: { minSector: 1, maxSector: 8, weight: 100, tier: 1 },
  [BLK_CHARGE]: { minSector: 2, maxSector: 10, weight: 80, tier: 2 },
  [BLK_SHOT]: { minSector: 3, maxSector: 12, weight: 70, tier: 2 },
  [BLK_ORBIT]: { minSector: 4, maxSector: 14, weight: 60, tier: 3 },
  [BLK_SHIELD]: { minSector: 4, maxSector: 15, weight: 55, tier: 3 },
  [BLK_TELEPORT]: { minSector: 6, maxSector: 18, weight: 45, tier: 3 },
  [BLK_GRAVITY]: { minSector: 7, maxSector: 20, weight: 40, tier: 4 },
  [BLK_SUMMON]: { minSector: 8, maxSector: 22, weight: 35, tier: 4 },
};

function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Место работы конкретного НПС. */
export function workplaceOf(def: EnemyStats): Workplace {
  const lead = def.blocks.length > 0 ? def.blocks[0].type : BLK_CHASE;
  const base = BY_BLOCK[lead] ?? BY_BLOCK[BLK_CHASE];

  // Сдвиг по хешу имени разводит однотипных НПС по разным секторам.
  const shift = hashId(def.id) % 3;

  return {
    minSector: Math.min(22, base.minSector + shift),
    maxSector: Math.min(24, base.maxSector + shift),
    weight: base.weight,
    tier: base.tier,
  };
}

/** Работает ли НПС на этом секторе. */
export function npcWorksOn(def: EnemyStats, sector: number): boolean {
  const w = workplaceOf(def);
  return sector >= w.minSector && sector <= w.maxSector;
}

/** Подпись для кодекса: «СЕКТОРА 4–14». */
export function workplaceLabel(def: EnemyStats): string {
  const w = workplaceOf(def);
  return `СЕКТОРА ${w.minSector}–${w.maxSector}`;
}

/** Сколько НПС работает на секторе — для диагностики. */
export function workingOn(sector: number): number {
  let n = 0;
  for (const def of contentRegistry.npcList()) {
    if (npcWorksOn(def, sector)) n++;
  }
  return n;
}
