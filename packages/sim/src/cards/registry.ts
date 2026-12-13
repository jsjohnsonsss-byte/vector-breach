import type { CardTextData } from '../content/ContentTypes';

export const CLASS_KINETIC = 0;
export const CLASS_RESONANCE = 1;
export const CLASS_ANOMALY = 2;
export const CLASS_TACT = 3;

export const CARD_COUNT = 16;
export const CARD_MAX_LEVEL = 3;

export interface CardDef {
  id: number;
  cls: number;
  name: string;
  short: string;
}

export const CARD_DEFS: CardDef[] = [
  { id: 1, cls: CLASS_KINETIC, name: 'СВЕРХПРОВОДИМОСТЬ', short: 'Каждый отскок усиливает рывок' },
  { id: 2, cls: CLASS_KINETIC, name: 'КИНЕТИЧЕСКИЙ ВАМПИРИЗМ', short: 'Убийство после отскоков ускоряет заряд' },
  { id: 3, cls: CLASS_KINETIC, name: 'ИНЕРЦИОННЫЙ ТАРАН', short: 'Конус урона в конце рывка' },
  { id: 4, cls: CLASS_KINETIC, name: 'ФАЗОВЫЙ СДВИГ', short: 'Рывок проходит щиты и лучи' },
  { id: 5, cls: CLASS_RESONANCE, name: 'ЗЕРКАЛЬНЫЙ ПРОТОКОЛ', short: 'Парирование даёт веер снарядов' },
  { id: 6, cls: CLASS_RESONANCE, name: 'ДУГОВОЙ РАЗРЯД', short: 'Импульс бьёт молнией по врагам' },
  { id: 7, cls: CLASS_RESONANCE, name: 'ПЕРЕГРУЗКА КОНДЕНСАТОРА', short: 'Убийства дают бесплатный импульс' },
  { id: 8, cls: CLASS_RESONANCE, name: 'РЕВЕРСИВНОЕ ПОЛЕ', short: 'Радиус кольца импульса растёт' },
  { id: 9, cls: CLASS_ANOMALY, name: 'СИНГУЛЯРНЫЙ СЛЕД', short: 'После рывка гравитационная линия' },
  { id: 10, cls: CLASS_ANOMALY, name: 'КВАНТОВЫЙ РАСПАД', short: 'Убитые взрываются осколками' },
  { id: 11, cls: CLASS_ANOMALY, name: 'ГОРИЗОНТ СОБЫТИЙ', short: 'Дыра ловит вражеские пули' },
  { id: 12, cls: CLASS_ANOMALY, name: 'ИСКАЖЕНИЕ МАССЫ', short: 'Враги в гравитации получают больше' },
  { id: 13, cls: CLASS_TACT, name: 'КВАНТОВЫЙ РАЗГОН', short: 'Сильнее замедление прицела' },
  { id: 14, cls: CLASS_TACT, name: 'ФОРСАЖ ЯДРА', short: 'Потолок Перегрева выше' },
  { id: 15, cls: CLASS_TACT, name: 'КЭШ-ИНЖЕКЦИЯ', short: 'Урон рывка растёт от Кэша' },
  { id: 16, cls: CLASS_TACT, name: 'РЕЗЕРВНОЕ КОПИРОВАНИЕ', short: 'Одно воскрешение за забег' },
];

export function applyCardTexts(list: CardTextData[]): void {
  for (const item of list) {
    const idx = item.id - 1;
    if (idx < 0 || idx >= CARD_DEFS.length) continue;
    CARD_DEFS[idx].name = item.name;
    CARD_DEFS[idx].short = item.short;
  }
}

/** Числовые характеристики карт: три значения — три уровня. */
export interface CardStatMeta {
  id: number;
  label: string;
  min: number;
  max: number;
  step: number;
}

export const CARD_STAT_META: CardStatMeta[] = [
  { id: 1, label: 'Бонус урона отскока, Q10', min: 0, max: 4096, step: 64 },
  { id: 2, label: 'Ускорение заряда, Q10', min: 0, max: 1024, step: 32 },
  { id: 3, label: 'Урон тарана', min: 0, max: 900, step: 10 },
  { id: 4, label: 'Фазовый сдвиг (0/1)', min: 0, max: 1, step: 1 },
  { id: 5, label: 'Снарядов в веере', min: 0, max: 12, step: 1 },
  { id: 6, label: 'Целей молнии', min: 0, max: 12, step: 1 },
  { id: 7, label: 'Убийств до импульса', min: 0, max: 12, step: 1 },
  { id: 8, label: 'Бонус радиуса, Q10', min: 0, max: 2048, step: 32 },
  { id: 9, label: 'Длительность следа, тиков', min: 0, max: 1200, step: 20 },
  { id: 10, label: 'Осколков', min: 0, max: 16, step: 1 },
  { id: 11, label: 'Чёрная дыра (0/1)', min: 0, max: 1, step: 1 },
  { id: 12, label: 'Искажение массы, Q10', min: 0, max: 2048, step: 32 },
  { id: 13, label: 'Масштаб замедления, Q10', min: 20, max: 1024, step: 8 },
  { id: 14, label: 'Потолок Перегрева, Q10', min: 1024, max: 24576, step: 512 },
  { id: 15, label: 'Шаг Кэш-инжекции, Q10', min: 0, max: 512, step: 16 },
  { id: 16, label: 'HP при воскрешении', min: 0, max: 5, step: 1 },
];

const DEFAULT_STATS: number[][] = [
  [512, 768, 1024],
  [256, 410, 614],
  [120, 160, 200],
  [1, 1, 1],
  [3, 4, 5],
  [2, 3, 4],
  [3, 3, 2],
  [358, 512, 666],
  [240, 300, 360],
  [4, 6, 8],
  [1, 1, 1],
  [358, 512, 717],
  [51, 41, 31],
  [12288, 14336, 16384],
  [102, 154, 205],
  [2, 3, 4],
];

/** Мутируемая таблица: сюда пишет админка, отсюда читают карты. */
export const CARD_STATS: number[][] = DEFAULT_STATS.map((row) => row.slice());

export function cardStat(cardId: number, level: number): number {
  const row = CARD_STATS[cardId - 1];
  if (row === undefined) return 0;
  const idx = level - 1;
  if (idx < 0) return 0;
  return row[Math.min(idx, row.length - 1)];
}

export function setCardStat(cardId: number, level: number, value: number): void {
  const row = CARD_STATS[cardId - 1];
  if (row === undefined) return;
  const meta = CARD_STAT_META[cardId - 1];
  const idx = level - 1;
  if (idx < 0 || idx >= row.length) return;
  row[idx] = Math.round(Math.min(meta.max, Math.max(meta.min, value)));
}

export function resetCardStats(): void {
  for (let i = 0; i < CARD_STATS.length; i++) {
    CARD_STATS[i] = DEFAULT_STATS[i].slice();
  }
}

export interface Mods {
  extraBounces: number;
  bounceDamageQ: number;
  vampirismQ: number;
  ramDamageQ: number;
  phaseShield: boolean;

  parryFan: number;
  parryResetPulse: boolean;
  arcTargets: number;
  arcDamageQ: number;
  overloadEvery: number;
  parryRadiusBonusQ: number;

  gravityTrail: boolean;
  gravityTicks: number;
  deathShards: number;
  deathShardDamageQ: number;
  blackHole: boolean;
  massDistortQ: number;

  slowScaleQ: number;
  focusTicks: number;
  overdriveMaxQ: number;
  overdriveDecayDiv: number;
  cashDamage: boolean;
  cashStepQ: number;
  rewind: boolean;
  rewindHp: number;
}

export function makeMods(overdriveMaxQ = 8192): Mods {
  return {
    extraBounces: 0,
    bounceDamageQ: 0,
    vampirismQ: 0,
    ramDamageQ: 0,
    phaseShield: false,

    parryFan: 0,
    parryResetPulse: false,
    arcTargets: 0,
    arcDamageQ: 0,
    overloadEvery: 0,
    parryRadiusBonusQ: 0,

    gravityTrail: false,
    gravityTicks: 240,
    deathShards: 0,
    deathShardDamageQ: 60 * 1024,
    blackHole: false,
    massDistortQ: 0,

    slowScaleQ: 154,
    focusTicks: 300,
    overdriveMaxQ,
    overdriveDecayDiv: 1,
    cashDamage: false,
    cashStepQ: 102,
    rewind: false,
    rewindHp: 2,
  };
}
