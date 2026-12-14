/** Внешний вид героя: сигил вокруг фигуры и его оттенок. */

export interface PlayerLooks {
  /** 0 — нет, 1 — треугольник, 2 — шестиугольник, 3 — звезда. */
  sigil: number;
  /** Оттенок сигила, 0…360. */
  hue: number;
  /** Прозрачность сигила, 0…100. */
  alpha: number;
}

const KEY = 'vb.looks.v1';

const DEFAULT_LOOKS: PlayerLooks = { sigil: 2, hue: 186, alpha: 55 };

function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function load(): PlayerLooks {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return { ...DEFAULT_LOOKS };

    const p = JSON.parse(raw) as Partial<PlayerLooks>;
    return {
      sigil: clampNum(Math.round(typeof p.sigil === 'number' ? p.sigil : 2), 0, 3),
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

export function setLooks(next: PlayerLooks): void {
  current = {
    sigil: clampNum(Math.round(next.sigil), 0, 3),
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

export const SIGIL_NAMES = ['НЕТ', 'ТРЕУГОЛЬНИК', 'ШЕСТИУГОЛЬНИК', 'ЗВЕЗДА'];

/** HSV → RGB, все каналы 0…1. */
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
