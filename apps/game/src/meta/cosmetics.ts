import type { SaveData } from '../save/SaveStore';
import { AUCTION_PALETTES, AUCTION_TITLES, auctionOwned } from '../clan/AuctionData';

export interface TitleDef {
  id: string;
  name: string;
  hint: string;
  unlocked: (d: SaveData) => boolean;
}

export interface PaletteDef {
  id: string;
  name: string;
  hint: string;
  hex: number;
  unlocked: (d: SaveData) => boolean;
}

const BASE_TITLES: TitleDef[] = [
  { id: 'init', name: 'ИНИЦИАЛИЗАЦИЯ', hint: 'доступен всем', unlocked: () => true },
  { id: 'wrecker', name: 'ВЗЛОМЩИК', hint: 'лучший сектор 5', unlocked: (d) => d.best.sector >= 5 },
  { id: 'breaker', name: 'РАЗРУШИТЕЛЬ КОНТУРОВ', hint: '500 убийств', unlocked: (d) => d.totals.kills >= 500 },
  { id: 'mirror', name: 'ЗЕРКАЛО', hint: '200 парирований', unlocked: (d) => d.totals.parries >= 200 },
  { id: 'rich', name: 'ХРАНИТЕЛЬ КЭША', hint: '5000 Бит', unlocked: (d) => d.totals.bits >= 5000 },
  { id: 'deep', name: 'ГЛУБИННЫЙ', hint: 'лучший сектор 20', unlocked: (d) => d.best.sector >= 20 },
  { id: 'void', name: 'ПУСТОТНЫЙ', hint: 'лучший счёт 40000', unlocked: (d) => d.best.score >= 40000 },
  { id: 'eternal', name: 'ВЕЧНЫЙ КОНТУР', hint: 'финал пройден', unlocked: (d) => d.flags.endingSeen },
];

const AUCTION_TITLE_DEFS: TitleDef[] = AUCTION_TITLES.map((t) => ({
  id: t.id,
  name: t.name,
  hint: 'аукцион клана',
  unlocked: () => auctionOwned(t.id),
}));

export const TITLES: TitleDef[] = [...BASE_TITLES, ...AUCTION_TITLE_DEFS];

const BASE_PALETTES: PaletteDef[] = [
  { id: 'cyan', name: 'НОЧНОЙ ЦИАН', hint: 'по умолчанию', hex: 0x00f3ff, unlocked: () => true },
  { id: 'matrix', name: 'МАТРИЦА', hint: 'уровень 4', hex: 0x00ff66, unlocked: (d) => d.progress.level >= 4 },
  { id: 'oscil', name: 'ОСЦИЛЛОГРАФ', hint: 'уровень 8', hex: 0xffb300, unlocked: (d) => d.progress.level >= 8 },
  { id: 'amber', name: 'ЯНТАРЬ', hint: 'уровень 12', hex: 0xff7700, unlocked: (d) => d.progress.level >= 12 },
  { id: 'invert', name: 'ИНВЕРСИЯ', hint: 'уровень 16', hex: 0xf2f2f2, unlocked: (d) => d.progress.level >= 16 },
];

const AUCTION_PALETTE_DEFS: PaletteDef[] = AUCTION_PALETTES.map((p) => ({
  id: p.id,
  name: p.name,
  hint: 'аукцион клана',
  hex: p.hex ?? 0x00f3ff,
  unlocked: () => auctionOwned(p.id),
}));

export const PALETTES: PaletteDef[] = [...BASE_PALETTES, ...AUCTION_PALETTE_DEFS];

export function titleById(id: string): TitleDef {
  for (const t of TITLES) if (t.id === id) return t;
  return TITLES[0];
}

export function titleName(id: string): string {
  return titleById(id).name;
}

export function paletteById(id: string): PaletteDef {
  for (const p of PALETTES) if (p.id === id) return p;
  return PALETTES[0];
}

export function paletteHex(id: string): number {
  return paletteById(id).hex;
}
