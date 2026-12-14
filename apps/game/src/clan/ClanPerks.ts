import type { PerkCategory } from './ClanTypes';

export interface ClanPerk {
  id: string;
  category: PerkCategory;
  name: string;
  tier: number;
  /** Требуемый уровень клана. */
  levelReq: number;
  /** Цена в CP. */
  price: number;
  /** Оттенок оформления, 0…360. */
  hue: number;
}

export interface PerkCategoryDef {
  id: PerkCategory;
  name: string;
  hint: string;
}

export const PERK_CATEGORIES: PerkCategoryDef[] = [
  { id: 'frame', name: 'РАМКА ЭМБЛЕМЫ', hint: 'обрамление знака клана' },
  { id: 'banner', name: 'БАННЕР', hint: 'полоса под эмблемой' },
  { id: 'tag', name: 'ТЕГ', hint: 'свечение тега в списках' },
  { id: 'badge', name: 'ЗНАК', hint: 'метка в профиле участника' },
  { id: 'hud', name: 'HUD', hint: 'акцент интерфейса клана' },
  { id: 'anthem', name: 'ГИМН', hint: 'аккорд при входе в клан' },
  { id: 'trail', name: 'ШЛЕЙФ', hint: 'цвет шлейфа героя в забеге' },
  { id: 'aura', name: 'АУРА', hint: 'ореол вокруг героя' },
  { id: 'emote', name: 'ЭМОЦИИ', hint: 'набор меток для чата' },
  { id: 'theme', name: 'ТЕМА', hint: 'общая палитра раздела' },
];

const NAMES: Record<PerkCategory, string[]> = {
  frame: ['НЕОН', 'ПЛАЗМА', 'РАЗЛОМ', 'СПИРАЛЬ', 'СЕТКА', 'ИМПУЛЬС', 'КРИСТАЛЛ', 'ДУГА', 'КОРОНА', 'АБСОЛЮТ'],
  banner: ['ТОНКИЙ', 'РАЗРЫВ', 'СЕТКА', 'ПОТОК', 'ГРАДИЕНТ', 'СДВИГ', 'ГОЛОГРАММА', 'ПУЛЬСАР', 'ШИФР', 'ЗАТМЕНИЕ'],
  tag: ['БЕЛЫЙ', 'ЯНТАРЬ', 'АЛЫЙ', 'ИЗУМРУД', 'ЛАЗУРЬ', 'ФИОЛЕТ', 'ЗОЛОТО', 'ПРИЗМА', 'АВРОРА', 'СИНГУЛЯРНОСТЬ'],
  badge: ['ТОЧКА', 'ГРАНЬ', 'РОМБ', 'ТРЕУГОЛЬНИК', 'ЩИТ', 'СТРЕЛА', 'ВЕНЕЦ', 'ЗВЕЗДА', 'ЯДРО', 'ГЕРБ'],
  hud: ['СТАЛЬ', 'БИРЮЗА', 'САПФИР', 'МАЛАХИТ', 'ИНДИГО', 'МАГЕНТА', 'ЗОЛОТО', 'АМЕТИСТ', 'РАДУГА', 'БЕЗДНА'],
  anthem: ['ОДИН', 'ДВА', 'ТРИ', 'КВАРТА', 'КВИНТА', 'СЕКСТА', 'СЕПТИМА', 'ОКТАВА', 'НОНА', 'ДЕЦИМА'],
  trail: ['ТОНКИЙ', 'ДВОЙНОЙ', 'ПУНКТИР', 'РЕЗКИЙ', 'ДЫМ', 'ИСКРЫ', 'ЛЕНТА', 'МОЛНИЯ', 'ХВОСТ', 'ШТОРМ'],
  aura: ['ЛЕГКАЯ', 'КОЛЬЦО', 'ДВОЙНАЯ', 'СФЕРА', 'ПОЛЕ', 'ВИХРЬ', 'ОРБИТА', 'ПЛАЗМА', 'КУПОЛ', 'ГАЛО'],
  emote: ['БАЗОВЫЕ', 'ГЛИФЫ', 'РУНЫ', 'СИМВОЛЫ', 'СТРЕЛКИ', 'МАТЕМАТИКА', 'КАРТЫ', 'ФИГУРЫ', 'ЭНЕРГИЯ', 'КОД'],
  theme: ['ТЁМНАЯ', 'ГРАФИТ', 'МОРСКАЯ', 'ЛЕСНАЯ', 'ЯНТАРНАЯ', 'БАГРОВАЯ', 'ЛАВАНДОВАЯ', 'ЛЕДЯНАЯ', 'РЖАВАЯ', 'ЧЁРНЫЙ ЛЁД'],
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function build(): ClanPerk[] {
  const out: ClanPerk[] = [];

  for (let c = 0; c < PERK_CATEGORIES.length; c++) {
    const cat = PERK_CATEGORIES[c];
    const names = NAMES[cat.id];

    for (let t = 0; t < names.length; t++) {
      const tier = t + 1;
      out.push({
        id: `${cat.id}_${tier}`,
        category: cat.id,
        name: `${cat.name} · ${names[t]}`,
        tier,
        levelReq: clamp(1 + (tier - 1) * 3 + Math.floor(c / 2), 1, 30),
        price: 60 + tier * 45 + c * 15,
        hue: (tier * 33 + c * 17) % 360,
      });
    }
  }

  return out;
}

/** 100 возможностей: 10 категорий по 10 ступеней. */
export const PERKS: ClanPerk[] = build();

const BY_ID: Map<string, ClanPerk> = new Map();
for (const p of PERKS) BY_ID.set(p.id, p);

export function perkById(id: string): ClanPerk | null {
  const p = BY_ID.get(id);
  return p === undefined ? null : p;
}

export function perksOf(category: PerkCategory): ClanPerk[] {
  const out: ClanPerk[] = [];
  for (const p of PERKS) if (p.category === category) out.push(p);
  return out;
}

/** Оттенок надетой возможности категории; -1, если ничего не надето. */
export function equippedHue(equipped: Record<string, string>, category: PerkCategory): number {
  const id = equipped[category];
  if (id === undefined) return -1;
  const p = perkById(id);
  return p === null ? -1 : p.hue;
}
