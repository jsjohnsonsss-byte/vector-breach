import type { ClanShopItem } from './ClanTypes';

const ADJ = ['НЕОН', 'ТЁМНЫЙ', 'БАГРОВЫЙ', 'ЛЕДЯНОЙ', 'ЗОЛОТОЙ', 'ПУСТОТНЫЙ', 'ПРИЗМАТИЧЕСКИЙ', 'СТАЛЬНОЙ', 'ЯНТАРНЫЙ', 'ТЕНЕВОЙ'];

const NOUN = [
  'КОНТУР', 'ВЕКТОР', 'ШЛЕЙФ', 'ОРЕОЛ', 'КУПОЛ', 'БАРЬЕР', 'ПУЛЬС',
  'РАЗЛОМ', 'СФЕРА', 'КРИСТАЛЛ', 'ЛУЧ', 'СИГИЛ', 'ЯДРО', 'ВИТОК',
  'ПОТОК', 'КАРКАС', 'ФАНТОМ', 'ИМПУЛЬС', 'КОНУС', 'ВОЛНА',
  'СПИРАЛЬ', 'СЕТКА', 'КЛИН', 'ЩИТ',
];

const KINDS: Array<ClanShopItem['kind']> = ['frame', 'banner', 'title'];

/**
 * Каталог из ста позиций. Каждую неделю из него собирается двенадцать
 * товаров: детерминированно по номеру недели, чтобы у всех игроков
 * ассортимент совпадал.
 */
const CATALOG: Array<{ id: string; name: string; kind: ClanShopItem['kind']; price: number }> = [];

function build(): void {
  let n = 0;

  for (let i = 0; i < 100; i++) {
    const kind = KINDS[i % KINDS.length];
    const adj = ADJ[(i * 7) % ADJ.length];
    const noun = NOUN[(i * 11) % NOUN.length];
    const label = kind === 'frame' ? 'РАМКА' : kind === 'banner' ? 'БАННЕР' : 'ТИТУЛ';

    CATALOG.push({
      id: `shop_${n++}`,
      name: `${label} · ${adj} ${noun}`,
      kind,
      price: 140 + i * 9,
    });
  }
}

build();

function lcg(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shopCatalogSize(): number {
  return CATALOG.length;
}

/** Двенадцать товаров недели. */
export function shopForWeek(week: number): ClanShopItem[] {
  const rnd = lcg(week * 104729 + 7);
  const used = new Set<number>();
  const out: ClanShopItem[] = [];

  while (out.length < 12 && out.length < CATALOG.length) {
    const idx = Math.floor(rnd() * CATALOG.length) % CATALOG.length;
    if (used.has(idx)) continue;
    used.add(idx);

    const c = CATALOG[idx];
    out.push({ id: `${c.id}_w${week}`, name: c.name, price: c.price, kind: c.kind, sold: false });
  }

  return out;
}
