import type { World } from '../core/World';

export const BONUS_KEYS = [
  'dashDamage',
  'pulseDamage',
  'arcDamage',
  'parryRadius',
  'overdriveGain',
  'overdriveDecay',
  'cash',
  'recharge',
  'invuln',
  'focus',
  'sectorTime',
  'critChance',
  'lifesteal',
  'bounceDamage',
] as const;

export type BonusKey = (typeof BONUS_KEYS)[number];

export const BONUS_INDEX: Record<BonusKey, number> = {
  dashDamage: 0,
  pulseDamage: 1,
  arcDamage: 2,
  parryRadius: 3,
  overdriveGain: 4,
  overdriveDecay: 5,
  cash: 6,
  recharge: 7,
  invuln: 8,
  focus: 9,
  sectorTime: 10,
  critChance: 11,
  lifesteal: 12,
  bounceDamage: 13,
};

export type BoostBranch = 'kinetic' | 'precision' | 'resonance';

export interface BoostDef {
  id: string;
  name: string;
  branch: BoostBranch;
  tier: number;
  levelReq: number;
  cost: number;
  maxLevel: number;
  key: BonusKey;
  /** Прибавка за уровень в Q10: 20 = +2%. */
  perLevel: number;
}

export interface AttributeDef {
  id: string;
  name: string;
  keys: BonusKey[];
  /** Прибавка за уровень в Q10 на каждый ключ: 1.5 ≈ +0.15%. */
  perLevel: number;
}

/** Три направления ЯДРА: КИНЕТИКА / ТОЧНОСТЬ / РЕЗОНАНС. */
export const ATTRIBUTES: AttributeDef[] = [
  { id: 'kinetic', name: 'КИНЕТИКА', keys: ['dashDamage', 'pulseDamage', 'bounceDamage'], perLevel: 2 },
  { id: 'precision', name: 'ТОЧНОСТЬ', keys: ['parryRadius', 'focus', 'critChance'], perLevel: 2 },
  { id: 'resonance', name: 'РЕЗОНАНС', keys: ['arcDamage', 'overdriveGain', 'cash'], perLevel: 2 },
];

/** 50 узлов КОНТУРА: по ветке на каждый стиль игры. */
export const BOOSTS: BoostDef[] = [
  { id: 'k01', name: 'ОБОЙМА ИМПУЛЬСА', branch: 'kinetic', tier: 1, levelReq: 1, cost: 40, maxLevel: 5, key: 'dashDamage', perLevel: 24 },
  { id: 'k02', name: 'РАЗГОН ЯДРА', branch: 'kinetic', tier: 1, levelReq: 2, cost: 45, maxLevel: 5, key: 'pulseDamage', perLevel: 26 },
  { id: 'k03', name: 'ЖЁСТКИЙ ОТСКОК', branch: 'kinetic', tier: 1, levelReq: 3, cost: 50, maxLevel: 5, key: 'bounceDamage', perLevel: 30 },
  { id: 'k04', name: 'ТЯГА', branch: 'kinetic', tier: 2, levelReq: 5, cost: 70, maxLevel: 5, key: 'dashDamage', perLevel: 34 },
  { id: 'k05', name: 'ПЛАВНЫЙ ХОД', branch: 'kinetic', tier: 2, levelReq: 6, cost: 65, maxLevel: 5, key: 'recharge', perLevel: 22 },
  { id: 'k06', name: 'УСКОРИТЕЛЬ', branch: 'kinetic', tier: 2, levelReq: 8, cost: 80, maxLevel: 5, key: 'pulseDamage', perLevel: 32 },
  { id: 'k07', name: 'ТАРАННЫЙ КЛИН', branch: 'kinetic', tier: 3, levelReq: 10, cost: 110, maxLevel: 5, key: 'bounceDamage', perLevel: 44 },
  { id: 'k08', name: 'ИМПУЛЬСНЫЙ РАЗРЫВ', branch: 'kinetic', tier: 3, levelReq: 12, cost: 120, maxLevel: 5, key: 'pulseDamage', perLevel: 38 },
  { id: 'k09', name: 'СЖАТИЕ', branch: 'kinetic', tier: 3, levelReq: 14, cost: 130, maxLevel: 5, key: 'dashDamage', perLevel: 42 },
  { id: 'k10', name: 'ЗУБЬЯ', branch: 'kinetic', tier: 4, levelReq: 16, cost: 170, maxLevel: 5, key: 'critChance', perLevel: 18 },
  { id: 'k11', name: 'ПРОБОЙ', branch: 'kinetic', tier: 4, levelReq: 18, cost: 180, maxLevel: 5, key: 'bounceDamage', perLevel: 52 },
  { id: 'k12', name: 'КЛИНОК ВЕКТОРА', branch: 'kinetic', tier: 4, levelReq: 20, cost: 190, maxLevel: 5, key: 'dashDamage', perLevel: 48 },
  { id: 'k13', name: 'РАЗГОН ЗАРЯДА', branch: 'kinetic', tier: 5, levelReq: 24, cost: 240, maxLevel: 5, key: 'recharge', perLevel: 30 },
  { id: 'k14', name: 'УДАРНАЯ ВОЛНА', branch: 'kinetic', tier: 5, levelReq: 26, cost: 250, maxLevel: 5, key: 'pulseDamage', perLevel: 46 },
  { id: 'k15', name: 'КРИТИЧЕСКИЙ СДВИГ', branch: 'kinetic', tier: 5, levelReq: 28, cost: 260, maxLevel: 5, key: 'critChance', perLevel: 24 },
  { id: 'k16', name: 'СВЕРХМАССА', branch: 'kinetic', tier: 6, levelReq: 32, cost: 330, maxLevel: 5, key: 'dashDamage', perLevel: 58 },
  { id: 'k17', name: 'КУЛАК ЯДРА', branch: 'kinetic', tier: 6, levelReq: 36, cost: 350, maxLevel: 5, key: 'bounceDamage', perLevel: 64 },

  { id: 'p01', name: 'ШИРОКОЕ ПОЛЕ', branch: 'precision', tier: 1, levelReq: 1, cost: 40, maxLevel: 5, key: 'parryRadius', perLevel: 22 },
  { id: 'p02', name: 'ТОЧНЫЙ ЗАХВАТ', branch: 'precision', tier: 1, levelReq: 2, cost: 45, maxLevel: 5, key: 'focus', perLevel: 26 },
  { id: 'p03', name: 'ХОЛОДНЫЙ РАСЧЁТ', branch: 'precision', tier: 1, levelReq: 3, cost: 50, maxLevel: 5, key: 'critChance', perLevel: 16 },
  { id: 'p04', name: 'БЫСТРАЯ РЕАКЦИЯ', branch: 'precision', tier: 2, levelReq: 5, cost: 70, maxLevel: 5, key: 'invuln', perLevel: 24 },
  { id: 'p05', name: 'СТАБИЛИЗАТОР', branch: 'precision', tier: 2, levelReq: 7, cost: 75, maxLevel: 5, key: 'parryRadius', perLevel: 30 },
  { id: 'p06', name: 'ФОКУС КОНТУРА', branch: 'precision', tier: 2, levelReq: 9, cost: 85, maxLevel: 5, key: 'focus', perLevel: 34 },
  { id: 'p07', name: 'ТОНКИЙ ВЕКТОР', branch: 'precision', tier: 3, levelReq: 11, cost: 115, maxLevel: 5, key: 'critChance', perLevel: 22 },
  { id: 'p08', name: 'ЩИТ РЕАКЦИИ', branch: 'precision', tier: 3, levelReq: 13, cost: 125, maxLevel: 5, key: 'invuln', perLevel: 32 },
  { id: 'p09', name: 'ЗЕРКАЛЬНАЯ ГРАНЬ', branch: 'precision', tier: 3, levelReq: 15, cost: 135, maxLevel: 5, key: 'parryRadius', perLevel: 36 },
  { id: 'p10', name: 'ТАЙМИНГ', branch: 'precision', tier: 4, levelReq: 17, cost: 175, maxLevel: 5, key: 'focus', perLevel: 40 },
  { id: 'p11', name: 'ПРОБИТИЕ', branch: 'precision', tier: 4, levelReq: 19, cost: 185, maxLevel: 5, key: 'critChance', perLevel: 28 },
  { id: 'p12', name: 'НЕУЯЗВИМОСТЬ', branch: 'precision', tier: 4, levelReq: 21, cost: 195, maxLevel: 5, key: 'invuln', perLevel: 40 },
  { id: 'p13', name: 'СИГНАЛ', branch: 'precision', tier: 5, levelReq: 25, cost: 245, maxLevel: 5, key: 'parryRadius', perLevel: 44 },
  { id: 'p14', name: 'ПРИЦЕЛ', branch: 'precision', tier: 5, levelReq: 27, cost: 255, maxLevel: 5, key: 'focus', perLevel: 48 },
  { id: 'p15', name: 'ВЫВЕРЕННЫЙ УДАР', branch: 'precision', tier: 5, levelReq: 29, cost: 265, maxLevel: 5, key: 'critChance', perLevel: 34 },
  { id: 'p16', name: 'АБСОЛЮТНАЯ ФАЗА', branch: 'precision', tier: 6, levelReq: 33, cost: 340, maxLevel: 5, key: 'invuln', perLevel: 48 },
  { id: 'p17', name: 'МАТРИЦА ТОЧНОСТИ', branch: 'precision', tier: 6, levelReq: 37, cost: 360, maxLevel: 5, key: 'parryRadius', perLevel: 52 },

  { id: 'r01', name: 'РАЗРЯД', branch: 'resonance', tier: 1, levelReq: 1, cost: 40, maxLevel: 5, key: 'arcDamage', perLevel: 26 },
  { id: 'r02', name: 'ПЕРЕГРЕВ', branch: 'resonance', tier: 1, levelReq: 2, cost: 45, maxLevel: 5, key: 'overdriveGain', perLevel: 28 },
  { id: 'r03', name: 'СБОР', branch: 'resonance', tier: 1, levelReq: 3, cost: 50, maxLevel: 5, key: 'cash', perLevel: 30 },
  { id: 'r04', name: 'ДУГА', branch: 'resonance', tier: 2, levelReq: 5, cost: 70, maxLevel: 5, key: 'arcDamage', perLevel: 34 },
  { id: 'r05', name: 'ФОРСАЖ', branch: 'resonance', tier: 2, levelReq: 7, cost: 75, maxLevel: 5, key: 'overdriveDecay', perLevel: 26 },
  { id: 'r06', name: 'ИНЖЕКЦИЯ', branch: 'resonance', tier: 2, levelReq: 9, cost: 85, maxLevel: 5, key: 'cash', perLevel: 38 },
  { id: 'r07', name: 'ЦЕПЬ', branch: 'resonance', tier: 3, levelReq: 11, cost: 115, maxLevel: 5, key: 'arcDamage', perLevel: 44 },
  { id: 'r08', name: 'ПЕРЕГРУЗКА', branch: 'resonance', tier: 3, levelReq: 13, cost: 125, maxLevel: 5, key: 'overdriveGain', perLevel: 38 },
  { id: 'r09', name: 'ВАМПИРИЗМ', branch: 'resonance', tier: 3, levelReq: 15, cost: 135, maxLevel: 5, key: 'lifesteal', perLevel: 20 },
  { id: 'r10', name: 'ПОЛЕ ЗАРЯДА', branch: 'resonance', tier: 4, levelReq: 17, cost: 175, maxLevel: 5, key: 'arcDamage', perLevel: 52 },
  { id: 'r11', name: 'ЭКОНОМИЯ', branch: 'resonance', tier: 4, levelReq: 19, cost: 185, maxLevel: 5, key: 'cash', perLevel: 46 },
  { id: 'r12', name: 'ХРОНО', branch: 'resonance', tier: 4, levelReq: 21, cost: 195, maxLevel: 5, key: 'sectorTime', perLevel: 20 },
  { id: 'r13', name: 'ЯДЕРНЫЙ РАЗГОН', branch: 'resonance', tier: 5, levelReq: 25, cost: 245, maxLevel: 5, key: 'overdriveDecay', perLevel: 36 },
  { id: 'r14', name: 'МОЛНИЕВОД', branch: 'resonance', tier: 5, levelReq: 27, cost: 255, maxLevel: 5, key: 'arcDamage', perLevel: 60 },
  { id: 'r15', name: 'ПОЖИРАТЕЛЬ', branch: 'resonance', tier: 5, levelReq: 29, cost: 265, maxLevel: 5, key: 'lifesteal', perLevel: 28 },
  { id: 'r16', name: 'РЕЗОНАНС ЯДРА', branch: 'resonance', tier: 6, levelReq: 33, cost: 340, maxLevel: 5, key: 'overdriveGain', perLevel: 52 },
];

export const BOOST_COUNT = BOOSTS.length;

/** Итоговые бонусы забега, Q10: 1024 = +100%. */
export class Bonuses {
  readonly q = new Int32Array(BONUS_KEYS.length);

  get(key: BonusKey): number {
    return this.q[BONUS_INDEX[key]];
  }

  add(key: BonusKey, v: number): void {
    this.q[BONUS_INDEX[key]] += v;
  }

  clear(): void {
    this.q.fill(0);
  }
}

/** Пересчёт бонусов из уровней узлов и характеристик. */
export function recomputeBonuses(w: World): void {
  const b = w.run.bonuses;
  b.clear();

  for (let a = 0; a < ATTRIBUTES.length; a++) {
    const lvl = w.run.attrs[a];
    if (lvl <= 0) continue;
    const def = ATTRIBUTES[a];
    for (const key of def.keys) b.add(key, Math.round(def.perLevel * lvl));
  }

  for (let i = 0; i < BOOSTS.length; i++) {
    const lvl = w.run.boostLevels[i];
    if (lvl <= 0) continue;
    const def = BOOSTS[i];
    b.add(def.key, Math.round(def.perLevel * lvl));
  }
}

/** Множитель с учётом бонуса: (1024 + bonusQ) / 1024. */
export function scaled(valueQ: number, bonusQ: number): number {
  return Math.floor((valueQ * (1024 + bonusQ)) / 1024);
}
