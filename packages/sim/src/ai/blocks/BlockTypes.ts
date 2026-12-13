/** Числовые типы блоков поведения. */
export const BLK_CHASE = 0;
export const BLK_CHARGE = 1;
export const BLK_SHOT = 2;
export const BLK_ORBIT = 3;
export const BLK_SHIELD = 4;
export const BLK_TELEPORT = 5;
export const BLK_SUMMON = 6;
export const BLK_GRAVITY = 7;

export const MAX_BLOCKS = 3;

export interface BlockSpec {
  type: number;
  /** Длительность блока в тиках. */
  dur: number;
  /** Сила: скорость (ед/с), радиус (ед) или множитель, зависит от блока. */
  power: number;
  /** Количество: снарядов, призывов. */
  count: number;
}

const NAMES: Record<string, number> = {
  chase: BLK_CHASE,
  charge: BLK_CHARGE,
  shot: BLK_SHOT,
  orbit: BLK_ORBIT,
  shield: BLK_SHIELD,
  teleport: BLK_TELEPORT,
  summon: BLK_SUMMON,
  gravity: BLK_GRAVITY,
};

export function blockTypeFromName(name: string): number {
  const v = NAMES[name];
  return v === undefined ? -1 : v;
}
