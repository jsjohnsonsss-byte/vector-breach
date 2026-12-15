const KEY = 'vb.looks.v1';

export const ALPHA_MIN = 15;

export interface LookOption {
  id: string;
  name: string;
  level: number;
}

export const SIGILS: LookOption[] = [

export const SIGILS: LookOption[] = [
  { id: 'none', name: 'БЕЗ СИГИЛА', level: 0 },
  { id: 'diamond', name: 'РОМБ', level: 2 },
  { id: 'cross', name: 'КРЕСТ', level: 4 },
  { id: 'arcs', name: 'ДУГИ', level: 6 },
  { id: 'twin', name: 'ДВОЙНОЙ КОНТУР', level: 8 },
  { id: 'star', name: 'ЗВЕЗДА', level: 10 },
  { id: 'prism', name: 'ПРИЗМА', level: 13 },
  { id: 'void', name: 'ПУСТОТНЫЙ', level: 17 },
  { id: 'crown', name: 'ВЕНЕЦ', level: 22 },
];

export const AURAS: LookOption[] = [
  { id: 'none', name: 'БЕЗ ОРЕОЛА', level: 0 },
  { id: 'ring', name: 'КОЛЬЦО', level: 2 },
  { id: 'pulse', name: 'ПУЛЬС', level: 4 },
  { id: 'double', name: 'ДВОЙНОЕ КОЛЬЦО', level: 6 },
  { id: 'spikes', name: 'ШИПЫ', level: 9 },
  { id: 'orbit', name: 'ОРБИТА', level: 12 },
  { id: 'helix', name: 'СПИРАЛЬ', level: 15 },
  { id: 'nebula', name: 'НЕБУЛА', level: 18 },
  { id: 'corona', name: 'КОРОНА', level: 21 },
  { id: 'eclipse', name: 'ЗАТМЕНИЕ', level: 25 },
];

export const CORES: LookOption[] = [
  { id: 'dot', name: 'ТОЧКА', level: 0 },
  { id: 'square', name: 'КВАДРАТ', level: 3 },
  { id: 'triangle', name: 'ТРЕУГОЛЬНИК', level: 6 },
  { id: 'ring', name: 'КОЛЬЦО', level: 9 },
  { id: 'cross', name: 'КРЕСТ', level: 13 },
  { id: 'hex', name: 'ШЕСТИУГОЛЬНИК', level: 18 },
];
export interface Looks {
  sigil: string;
  aura: string;
  core: string;
  hue: number;
  alpha: number;
}

export const DEFAULT_LOOKS: Looks = {
  sigil: 'none',
  aura: 'ring',
  core: 'dot',
  hue: 0,
  alpha: ALPHA_MIN,
};

export const LOOKS_TOTAL = SIGILS.length + AURAS.length + CORES.length;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function valid(list: LookOption[], id: unknown, def: string): string {
  if (typeof id !== 'string') return def;
  for (const o of list) if (o.id === id) return id;
  return def;
}

/** Градусы (числом или строкой) → цвет 0xRRGGBB. */
export function hueToRgb(hue: number | string): number {
  const deg = typeof hue === 'number' ? hue : Number(hue);
  const safe = Number.isFinite(deg) ? deg : 0;
  const h = (((safe % 360) + 360) % 360) / 60;

  const sector = Math.floor(h) % 6;
  const s = 1;
  const l = 0.56;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((sector % 2) - 1));
  const m = l - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (sector === 0) {
    r = c;
    g = x;
  } else if (sector === 1) {
    r = x;
    g = c;
  } else if (sector === 2) {
    g = c;
    b = x;
  } else if (sector === 3) {
    g = x;
    b = c;
  } else if (sector === 4) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const rr = Math.max(0, Math.min(255, Math.round((r + m) * 255)));
  const gg = Math.max(0, Math.min(255, Math.round((g + m) * 255)));
  const bb = Math.max(0, Math.min(255, Math.round((b + m) * 255)));

  return (rr << 16) | (gg << 8) | bb;
}

let current: Looks | null = null;

export function getLooks(): Looks {
  if (current !== null) return current;

  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) {
      current = { ...DEFAULT_LOOKS };
      return current;
    }

    const parsed = JSON.parse(raw) as Partial<Looks>;
    current = {
      sigil: valid(SIGILS, parsed.sigil, DEFAULT_LOOKS.sigil),
      aura: valid(AURAS, parsed.aura, DEFAULT_LOOKS.aura),
      core: valid(CORES, parsed.core, DEFAULT_LOOKS.core),
      hue: clamp(typeof parsed.hue === 'number' ? parsed.hue : 0, 0, 360),
      alpha: clamp(
        typeof parsed.alpha === 'number' ? parsed.alpha : ALPHA_MIN,
        ALPHA_MIN,
        100,
      ),
    };
    return current;
  } catch {
    current = { ...DEFAULT_LOOKS };
    return current;
  }
}

export function setLooks(patch: Partial<Looks>): Looks {
  const base = getLooks();
  const next: Looks = {
    sigil: patch.sigil !== undefined ? valid(SIGILS, patch.sigil, base.sigil) : base.sigil,
    aura: patch.aura !== undefined ? valid(AURAS, patch.aura, base.aura) : base.aura,
    core: patch.core !== undefined ? valid(CORES, patch.core, base.core) : base.core,
    hue: patch.hue !== undefined ? clamp(patch.hue, 0, 360) : base.hue,
    alpha: patch.alpha !== undefined ? clamp(patch.alpha, ALPHA_MIN, 100) : base.alpha,
  };

  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // приватный режим
  }
  return next;
}

export function resetLooks(): void {
  current = { ...DEFAULT_LOOKS };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // приватный режим
  }
}
