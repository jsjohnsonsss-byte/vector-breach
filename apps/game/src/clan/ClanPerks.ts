import type { PerkCategory } from './ClanTypes';

export interface ClanPerk {
  id: string;
  name: string;
  hint: string;
  category: PerkCategory;
  levelReq: number;
  price: number;
}

/**
 * Возможности клана. Порядок — по нарастанию: дешёвые и простые
 * открываются на низких уровнях, эффектные и дорогие — на высоких.
 */
export const PERKS: ClanPerk[] = [
  { id: 'frame_basic', name: 'РАМКА · КОНТУР', hint: 'простая рамка эмблемы', category: 'frame', levelReq: 2, price: 120 },
  { id: 'banner_grid', name: 'БАННЕР · СЕТКА', hint: 'фон шапки клана', category: 'banner', levelReq: 3, price: 160 },
  { id: 'title_member', name: 'ТИТУЛ · УЧАСТНИК', hint: 'подпись в профиле', category: 'title', levelReq: 4, price: 200 },
  { id: 'trail_soft', name: 'ШЛЕЙФ · МЯГКИЙ', hint: 'след за фигурой', category: 'trail', levelReq: 5, price: 260 },
  { id: 'aura_ring', name: 'ОРЕОЛ · КОЛЬЦО', hint: 'кольцо вокруг героя', category: 'aura', levelReq: 6, price: 320 },
  { id: 'badge_chevron', name: 'ЗНАК · ШЕВРОН', hint: 'значок у ника', category: 'badge', levelReq: 7, price: 380 },
  { id: 'frame_double', name: 'РАМКА · ДВОЙНАЯ', hint: 'двойной контур', category: 'frame', levelReq: 9, price: 460 },
  { id: 'banner_rift', name: 'БАННЕР · РАЗЛОМ', hint: 'анимированный фон', category: 'banner', levelReq: 10, price: 520 },
  { id: 'title_veteran', name: 'ТИТУЛ · ВЕТЕРАН', hint: 'редкая подпись', category: 'title', levelReq: 12, price: 620 },
  { id: 'trail_neon', name: 'ШЛЕЙФ · НЕОН', hint: 'яркий след', category: 'trail', levelReq: 14, price: 720 },
  { id: 'aura_corona', name: 'ОРЕОЛ · КОРОНА', hint: 'корона над героем', category: 'aura', levelReq: 16, price: 860 },
  { id: 'badge_star', name: 'ЗНАК · ЗВЕЗДА', hint: 'золотой значок', category: 'badge', levelReq: 18, price: 980 },
  { id: 'frame_prism', name: 'РАМКА · ПРИЗМА', hint: 'переливающийся контур', category: 'frame', levelReq: 20, price: 1100 },
  { id: 'banner_void', name: 'БАННЕР · ПУСТОТА', hint: 'живой фон', category: 'banner', levelReq: 22, price: 1250 },
  { id: 'title_core', name: 'ТИТУЛ · ЯДРО КЛАНА', hint: 'высший титул', category: 'title', levelReq: 24, price: 1400 },
  { id: 'trail_void', name: 'ШЛЕЙФ · ПУСТОТНЫЙ', hint: 'след с разрывом', category: 'trail', levelReq: 26, price: 1600 },
  { id: 'aura_eclipse', name: 'ОРЕОЛ · ЗАТМЕНИЕ', hint: 'высший ореол', category: 'aura', levelReq: 28, price: 1800 },
  { id: 'badge_eternal', name: 'ЗНАК · ВЕЧНЫЙ', hint: 'значок мастеров', category: 'badge', levelReq: 30, price: 2000 },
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
