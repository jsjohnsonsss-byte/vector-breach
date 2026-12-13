import type { SaveData } from '../save/SaveStore';

export interface TitleDef {
  id: string;
  name: string;
  /** Условие открытия для подсказки в интерфейсе. */
  hint: string;
  unlocked: (s: SaveData) => boolean;
}

export interface PaletteDef {
  id: string;
  name: string;
  /** Цвет фигуры игрока. */
  hex: number;
  hint: string;
  unlocked: (s: SaveData) => boolean;
}

/** Титул показывается в профиле и в чате рядом с ником. */
export const TITLES: TitleDef[] = [
  {
    id: 'novice', name: 'НОВИЧОК', hint: 'Доступно сразу',
    unlocked: () => true,
  },
  {
    id: 'breaker', name: 'ВЗЛОМЩИК', hint: 'Дойди до 5-го сектора',
    unlocked: (s) => s.best.sector >= 5,
  },
  {
    id: 'mirror', name: 'ЗЕРКАЛО', hint: '200 парирований',
    unlocked: (s) => s.totals.parries >= 200,
  },
  {
    id: 'ricochet', name: 'РИКОШЕТ', hint: '500 уничтожений',
    unlocked: (s) => s.totals.kills >= 500,
  },
  {
    id: 'architect', name: 'АРХИТЕКТОР', hint: '20-й уровень',
    unlocked: (s) => s.progress.level >= 20,
  },
];

/** Палитры меняют только цвет фигуры игрока — не боевые числа. */
export const PALETTES: PaletteDef[] = [
  {
    id: 'cyan', name: 'ЦИАН', hex: 0x00f3ff, hint: 'Доступно сразу',
    unlocked: () => true,
  },
  {
    id: 'matrix', name: 'МАТРИЦА', hex: 0x00ff9c, hint: '1000 уничтожений',
    unlocked: (s) => s.totals.kills >= 1000,
  },
  {
    id: 'amber', name: 'ЯНТАРЬ', hex: 0xffb300, hint: '500 парирований',
    unlocked: (s) => s.totals.parries >= 500,
  },
  {
    id: 'ghost', name: 'ПРИЗРАК', hex: 0xffffff, hint: '35-й уровень',
    unlocked: (s) => s.progress.level >= 35,
  },
];

export function titleById(id: string): TitleDef {
  for (const t of TITLES) if (t.id === id) return t;
  return TITLES[0];
}

export function paletteById(id: string): PaletteDef {
  for (const p of PALETTES) if (p.id === id) return p;
  return PALETTES[0];
}

export function paletteHex(id: string): number {
  return paletteById(id).hex;
}

export function titleName(id: string): string {
  return titleById(id).name;
}
