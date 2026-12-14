/** Внешний вид героя: 30 элементов, открываются по уровню аккаунта. */

export interface SigilDef {
  id: number;
  name: string;
  level: number;
  sides: number;
  layers: number;
  star: boolean;
  radiusMul: number;
}

export interface AuraDef {
  id: number;
  name: string;
  level: number;
  rings: number;
  dash: number;
  spin: number;
  radiusMul: number;
}

export interface CoreDef {
  id: number;
  name: string;
  level: number;
  shape: number;
  sizeMul: number;
}

export const SIGILS: SigilDef[] = [
  { id: 0, name: 'БЕЗ СИГИЛА', level: 1, sides: 0, layers: 0, star: false, radiusMul: 100 },
  { id: 1, name: 'ТРЕУГОЛЬНИК', level: 1, sides: 3, layers: 1, star: false, radiusMul: 175 },
  { id: 2, name: 'ГЕКС', level: 3, sides: 6, layers: 1, star: false, radiusMul: 175 },
  { id: 3, name: 'ЗВЕЗДА', level: 6, sides: 3, layers: 2, star: true, radiusMul: 180 },
  { id: 4, name: 'ПЕНТА', level: 9, sides: 5, layers: 1, star: false, radiusMul: 180 },
  { id: 5, name: 'ДВОЙНОЙ КОНТУР', level: 12, sides: 4, layers: 2, star: false, radiusMul: 185 },
  { id: 6, name: 'ОКТА', level: 16, sides: 8, layers: 1, star: false, radiusMul: 185 },
  { id: 7, name: 'ДВЕ ЗВЕЗДЫ', level: 20, sides: 5, layers: 2, star: true, radiusMul: 190 },
  { id: 8, name: 'ФРАКТАЛ', level: 24, sides: 6, layers: 3, star: false, radiusMul: 195 },
  { id: 9, name: 'ЯДРО-СИГИЛ', level: 28, sides: 7, layers: 2, star: true, radiusMul: 200 },
];

export const AURAS: AuraDef[] = [
  { id: 0, name: 'БЕЗ ОРЕОЛА', level: 1, rings: 0, dash: 0, spin: 0, radiusMul: 200 },
  { id: 1, name: 'ТОНКОЕ КОЛЬЦО', level: 2, rings: 1, dash: 0, spin: 20, radiusMul: 200 },
  { id: 2, name: 'ПУНКТИР', level: 5, rings: 1, dash: 14, spin: 40, radiusMul: 205 },
  { id: 3, name: 'ДВОЙНОЕ', level: 8, rings: 2, dash: 0, spin: -30, radiusMul: 210 },
  { id: 4, name: 'ТРОЙНОЕ', level: 11, rings: 3, dash: 0, spin: 25, radiusMul: 215 },
  { id: 5, name: 'ПУЛЬС', level: 14, rings: 1, dash: 6, spin: 60, radiusMul: 220 },
  { id: 6, name: 'СЕТКА', level: 18, rings: 2, dash: 20, spin: -50, radiusMul: 220 },
  { id: 7, name: 'ОРБИТА', level: 22, rings: 3, dash: 10, spin: 35, radiusMul: 225 },
  { id: 8, name: 'ШИРОКИЙ', level: 26, rings: 4, dash: 0, spin: -20, radiusMul: 235 },
  { id: 9, name: 'КОРОНА', level: 30, rings: 5, dash: 16, spin: 45, radiusMul: 245 },
];

export const CORES: CoreDef[] = [
  { id: 0, name: 'БЕЗ ЯДРА', level: 1, shape: 0, sizeMul: 0 },
  { id: 1, name: 'ТОЧКА', level: 2, shape: 1, sizeMul: 22 },
  { id: 2, name: 'КРЕСТ', level: 4, shape: 2, sizeMul: 45 },
  { id: 3, name: 'РОМБ', level: 7, shape: 3, sizeMul: 40 },
  { id: 4, name: 'ТРИ ТОЧКИ', level: 10, shape: 4, sizeMul: 28 },
  { id: 5, name: 'КВАДРАТ', level: 13, shape: 5, sizeMul: 42 },
  { id: 6, name: 'ШЕСТЬ ЛУЧЕЙ', level: 17, shape: 6, sizeMul: 46 },
  { id: 7, name: 'ВОСЬМИУГОЛЬНИК', level: 21, shape: 7, sizeMul: 48 },
  { id: 8, name: 'СПИРАЛЬ', level: 25, shape: 8, sizeMul: 40 },
  { id: 9, name: 'ГЛИФ', level: 29, shape: 9, sizeMul: 50 },
];

export interface PlayerLooks {
  sigil: number;
  aura: number;
  core: number;
  hue: number;
  alpha: number;
}

const KEY = 'vb.looks.v2';

function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const DEFAULT_LOOKS: PlayerLooks = { sigil: 2, aura: 1, core: 1, hue: 186, alpha: 55 };

function load(): PlayerLooks {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return { ...DEFAULT_LOOKS };

    const p = JSON.parse(raw) as Partial<PlayerLooks>;
    return {
      sigil: clampNum(Math.round(typeof p.sigil === 'number' ? p.sigil : 2), 0, SIGILS.length - 1),
      aura: clampNum(Math.round(typeof p.aura === 'number' ? p.aura : 1), 0, AURAS.length - 1),
      core: clampNum(Math.round(typeof p.core === 'number' ? p.core : 1), 0, CORES.length - 1),
      hue: clampNum(Math.round(typeof p.hue === 'number' ? p.hue : 186), 0, 360),
      alpha: clampNum(Math.round(typeof p.alpha === 'number' ? p.alpha : 55), 0, 100),
    };
  } catch {
    return { ...DEFAULT_LOOKS };
  }
}

let current: PlayerLooks = load();

export function getLooks(): PlayerLooks {
  return current;
}

/** Выбор элемента блокируется уровнем аккаунта. */
export function canUse(level: number, kind: 'sigil' | 'aura' | 'core', id: number): boolean {
  const req =
    kind === 'sigil' ? SIGILS[id]?.level : kind === 'aura' ? AURAS[id]?.level : CORES[id]?.level;
  if (req === undefined) return false;
  return level >= req;
}

export function setLooks(next: PlayerLooks): void {
  current = {
    sigil: clampNum(Math.round(next.sigil), 0, SIGILS.length - 1),
    aura: clampNum(Math.round(next.aura), 0, AURAS.length - 1),
    core: clampNum(Math.round(next.core), 0, CORES.length - 1),
    hue: clampNum(Math.round(next.hue), 0, 360),
    alpha: clampNum(Math.round(next.alpha), 0, 100),
  };

  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // приватный режим
  }
}

export function resetLooks(): void {
  setLooks(DEFAULT_LOOKS);
}

export const LOOKS_TOTAL = SIGILS.length + AURAS.length + CORES.length;

/** HSV → RGB, каналы 0…1. */
export function hueToRgb(hue: number): [number, number, number] {
  const h = ((hue % 360) + 360) % 360;
  const hp = h / 60;
  const x = 1 - Math.abs((hp % 2) - 1);

  if (hp < 1) return [1, x, 0];
  if (hp < 2) return [x, 1, 0];
  if (hp < 3) return [0, 1, x];
  if (hp < 4) return [0, x, 1];
  if (hp < 5) return [x, 0, 1];
  return [1, 0, x];
}
