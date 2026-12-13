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

/** Реестр 16 карт. Тексты заменяются паком cards.json. */
export const CARD_DEFS: CardDef[] = [
  { id: 1, cls: CLASS_KINETIC, name: 'СВЕРХПРОВОДИМОСТЬ', short: 'Каждый отскок +50% урона, +1 отскок' },
  { id: 2, cls: CLASS_KINETIC, name: 'КИНЕТИЧЕСКИЙ ВАМПИРИЗМ', short: 'Убийство после 2+ отскоков возвращает заряд' },
  { id: 3, cls: CLASS_KINETIC, name: 'ИНЕРЦИОННЫЙ ТАРАН', short: 'Конус 180 ед. в конце рывка, 120 урона' },
  { id: 4, cls: CLASS_KINETIC, name: 'ФАЗОВЫЙ СДВИГ', short: 'Рывок проходит щиты и лазерные лучи' },
  { id: 5, cls: CLASS_RESONANCE, name: 'ЗЕРКАЛЬНЫЙ ПРОТОКОЛ', short: 'Парирование даёт веер снарядов и сброс КД' },
  { id: 6, cls: CLASS_RESONANCE, name: 'ДУГОВОЙ РАЗРЯД', short: 'Импульс бьёт молнией по ближайшим врагам' },
  { id: 7, cls: CLASS_RESONANCE, name: 'ПЕРЕГРУЗКА КОНДЕНСАТОРА', short: 'Каждое 3-е убийство — бесплатный импульс' },
  { id: 8, cls: CLASS_RESONANCE, name: 'РЕВЕРСИВНОЕ ПОЛЕ', short: 'Радиус кольца +35%' },
  { id: 9, cls: CLASS_ANOMALY, name: 'СИНГУЛЯРНЫЙ СЛЕД', short: 'После рывка гравитационная линия тянет врагов' },
  { id: 10, cls: CLASS_ANOMALY, name: 'КВАНТОВЫЙ РАСПАД', short: 'Убитые взрываются на неоновые осколки' },
  { id: 11, cls: CLASS_ANOMALY, name: 'ГОРИЗОНТ СОБЫТИЙ', short: 'Дружественная дыра ловит вражеские пули' },
  { id: 12, cls: CLASS_ANOMALY, name: 'ИСКАЖЕНИЕ МАССЫ', short: 'Враги в гравитации получают больше урона' },
  { id: 13, cls: CLASS_TACT, name: 'КВАНТОВЫЙ РАЗГОН', short: 'Замедление до 5%, кольцо Фокуса 4 с' },
  { id: 14, cls: CLASS_TACT, name: 'ФОРСАЖ ЯДРА', short: 'Потолок Перегрева x12, распад медленнее' },
  { id: 15, cls: CLASS_TACT, name: 'КЭШ-ИНЖЕКЦИЯ', short: 'Урон рывка растёт от накопленного Кэша' },
  { id: 16, cls: CLASS_TACT, name: 'РЕЗЕРВНОЕ КОПИРОВАНИЕ', short: 'Одно воскрешение за забег с 2 HP' },
];

/** Замена текстов карт из пака. Класс и id не меняются — только тексты. */
export function applyCardTexts(list: CardTextData[]): void {
  for (const item of list) {
    const idx = item.id - 1;
    if (idx < 0 || idx >= CARD_DEFS.length) continue;
    CARD_DEFS[idx].name = item.name;
    CARD_DEFS[idx].short = item.short;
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
  deathShards: number;
  deathShardDamageQ: number;
  blackHole: boolean;
  massDistortQ: number;

  slowScaleQ: number;
  focusTicks: number;
  overdriveMaxQ: number;
  overdriveDecayDiv: number;
  cashDamage: boolean;
  rewind: boolean;
}

/** Базовые модификаторы. Потолок Перегрева приходит из баланса. */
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
    deathShards: 0,
    deathShardDamageQ: 0,
    blackHole: false,
    massDistortQ: 0,

    slowScaleQ: 154,
    focusTicks: 300,
    overdriveMaxQ,
    overdriveDecayDiv: 1,
    cashDamage: false,
    rewind: false,
  };
}
