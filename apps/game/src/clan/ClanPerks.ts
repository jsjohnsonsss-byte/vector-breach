import type { PerkCategory } from './ClanTypes';

export interface ClanPerk {
  id: string;
  name: string;
  hint: string;
  category: PerkCategory;
  tier: number;
  levelReq: number;
  price: number;
}

/** Возможности клана: строго по нарастанию, без «шляпы» на 10-м уровне. */
export const PERKS: ClanPerk[] = [
  { id: 'frame_basic', name: 'РАМКА · КОНТУР', hint: 'простая рамка эмблемы', category: 'frame', tier: 1, levelReq: 2, price: 120 },
  { id: 'banner_grid', name: 'БАННЕР · СЕТКА', hint: 'фон шапки клана', category: 'banner', tier: 1, levelReq: 3, price: 160 },
  { id: 'title_member', name: 'ТИТУЛ · УЧАСТНИК', hint: 'подпись в профиле', category: 'title', tier: 1, levelReq: 4, price: 200 },
  { id: 'trail_soft', name: 'ШЛЕЙФ · МЯГКИЙ', hint: 'след за фигурой', category: 'trail', tier: 1, levelReq: 5, price: 260 },
  { id: 'aura_ring', name: 'ОРЕОЛ · КОЛЬЦО', hint: 'кольцо вокруг героя', category: 'aura', tier: 1, levelReq: 6, price: 320 },
  { id: 'badge_chevron', name: 'ЗНАК · ШЕВРОН', hint: 'значок у ника', category: 'badge', tier: 1, levelReq: 7, price: 380 },
  { id: 'frame_double', name: 'РАМКА · ДВОЙНАЯ', hint: 'двойной контур', category: 'frame', tier: 2, levelReq: 9, price: 460 },
  { id: 'banner_rift', name: 'БАННЕР · РАЗЛОМ', hint: 'анимированный фон', category: 'banner', tier: 2, levelReq: 10, price: 520 },
  { id: 'title_veteran', name: 'ТИТУЛ · ВЕТЕРАН', hint: 'редкая подпись', category: 'title', tier: 2, levelReq: 12, price: 620 },
  { id: 'trail_neon', name: 'ШЛЕЙФ · НЕОН', hint: 'яркий след', category: 'trail', tier: 2, levelReq: 14, price: 720 },
  { id: 'aura_corona', name: 'ОРЕОЛ · КОРОНА', hint: 'корона над героем', category: 'aura', tier: 2, levelReq: 16, price: 860 },
  { id: 'badge_star', name: 'ЗНАК · ЗВЕЗДА', hint: 'золотой значок', category: 'badge', tier: 2, levelReq: 18, price: 980 },
  { id: 'frame_prism', name: 'РАМКА · ПРИЗМА', hint: 'переливающийся контур', category: 'frame', tier: 3, levelReq: 20, price: 1100 },
  { id: 'banner_void', name: 'БАННЕР · ПУСТОТА', hint: 'живой фон', category: 'banner', tier: 3, levelReq: 22, price: 1250 },
  { id: 'title_core', name: 'ТИТУЛ · ЯДРО КЛАНА', hint: 'высший титул', category: 'title', tier: 3, levelReq: 24, price: 1400 },
  { id: 'trail_void', name: 'ШЛЕЙФ · ПУСТОТНЫЙ', hint: 'след с разрывом', category: 'trail', tier: 3, levelReq: 26, price: 1600 },
  { id: 'aura_eclipse', name: 'ОРЕОЛ · ЗАТМЕНИЕ', hint: 'высший ореол', category: 'aura', tier: 3, levelReq: 28, price: 1800 },
  { id: 'badge_eternal', name: 'ЗНАК · ВЕЧНЫЙ', hint: 'значок мастеров', category: 'badge', tier: 3, levelReq: 30, price: 2000 },
];

export function perkById(id: string): ClanPerk | null {
  for (const p of PERKS) if (p.id === id) return p;
  return null;
}

export function perksOf(category: PerkCategory): ClanPerk[] {
  const out: ClanPerk[] = [];
  for (const p of PERKS) if (p.category === category) out.push(p);
  return out;
}

/**
 * Оттенок по надетым возможностям. Второй аргумент — запасной оттенок,
 * если ничего не надето; поэтому вызовы с двумя аргументами допустимы.
 */
export function equippedHue(
  equipped: Record<string, string> | null | undefined,
  fallback = 186,
): number {
  if (equipped === null || equipped === undefined) return fallback;

  let tier = 0;

  for (const key of Object.keys(equipped)) {
    const p = perkById(equipped[key]);
    if (p !== null && p.tier > tier) tier = p.tier;
  }

  if (tier === 0) return fallback;
  return (168 + tier * 42) % 360;
}
