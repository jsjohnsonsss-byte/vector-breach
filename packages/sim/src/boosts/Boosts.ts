import type { World } from '../core/World';

const Q = 1024;

/** Ветвь дерева: тип — строка, чтобы старый код компилировался без правок. */
export type BoostBranch = string;

export const BoostBranch = {
  KINETIC: 'kinetic',
  IMPACT: 'impact',
  RESONANCE: 'resonance',
  ARC: 'arc',
  RADIUS: 'radius',
  WINDOW: 'window',
  DEFENSE: 'defense',
  ECONOMY: 'economy',
  OVERDRIVE: 'overdrive',
  ENERGY: 'energy',
} as const;

export interface AttributeDef {
  id: string;
  name: string;
  hint: string;
  maxLevel: number;
  costBase: number;
  costStep: number;
  keys: string[];
  perLevelQ: number;
  [k: string]: unknown;
}

export interface BoostDef {
  id: string;
  name: string;
  short: string;
  hint: string;
  branch: string;
  branchId: string;
  branchName: string;
  tier: number;
  maxLevel: number;
  costBase: number;
  costStep: number;
  cost: number;
  price: number;
  requires: string | null;
  key: string;
  perLevelQ: number;
  [k: string]: unknown;
}

/** Три атрибута: по одному очку за уровень аккаунта. */
export const ATTRIBUTES: AttributeDef[] = [
  {
    id: 'attr_kinetic',
    name: 'КИНЕТИКА',
    hint: 'урон рывка и отскока',
    maxLevel: 20,
    costBase: 120,
    costStep: 45,
    keys: ['dashDamage', 'bounceDamage'],
    perLevelQ: 96,
  },
  {
    id: 'attr_resonance',
    name: 'РЕЗОНАНС',
    hint: 'импульс, радиус и окно парирования',
    maxLevel: 20,
    costBase: 120,
    costStep: 45,
    keys: ['pulseDamage', 'parryRadius', 'parryWindow'],
    perLevelQ: 84,
  },
  {
    id: 'attr_tact',
    name: 'ТАКТ',
    hint: 'кэш, перегрев, крит и восстановление',
    maxLevel: 20,
    costBase: 120,
    costStep: 45,
    keys: ['cash', 'overdriveGain', 'critChance', 'recharge'],
    perLevelQ: 64,
  },
];

interface BranchSpec {
  id: string;
  name: string;
  key: string;
  per: number;
  names: string[];
}

const BRANCHES: BranchSpec[] = [
  {
    id: 'kinetic', name: 'КИНЕТИКА', key: 'dashDamage', per: 88,
    names: ['ОСТРИЕ', 'ТАРАН', 'РАЗГОН', 'ПРОБОЙ', 'СДВИГ', 'РАЗЛОМ', 'ТЯГА', 'НАПОР', 'ПРОЛОМ', 'АБСОЛЮТ'],
  },
  {
    id: 'impact', name: 'ОТСКОК', key: 'bounceDamage', per: 72,
    names: ['РИКОШЕТ', 'ДВОЙНОЙ', 'ТРОЙНОЙ', 'ЛОМАНАЯ', 'КЛИН', 'СПИРАЛЬ', 'ВИХРЬ', 'КАСКАД', 'ЛАВИНА', 'БЕСКОНЕЧНОСТЬ'],
  },
  {
    id: 'resonance', name: 'РЕЗОНАНС', key: 'pulseDamage', per: 82,
    names: ['КОЛЬЦО', 'ВОЛНА', 'ЭХО', 'ГУЛ', 'ОБЕРТОН', 'ФОРСАЖ', 'АМПЛИТУДА', 'РАЗРЯД', 'УДАР', 'РЕЗОНАНС-МАКС'],
  },
  {
    id: 'arc', name: 'ДУГА', key: 'arcDamage', per: 76,
    names: ['ИСКРА', 'МОЛНИЯ', 'ЦЕПЬ', 'ДУГА', 'ВЕТВЛЕНИЕ', 'ДРЕВО', 'СЕТЬ', 'ШТОРМ', 'ГРОЗА', 'ПЛАЗМА'],
  },
  {
    id: 'radius', name: 'РАДИУС', key: 'parryRadius', per: 66,
    names: ['КОНТУР', 'ОРЕОЛ', 'СФЕРА', 'КУПОЛ', 'ПОЛЕ', 'ПУЛЬСАР', 'ВОЛНОВОД', 'КОКОН', 'БАРЬЕР', 'ГОРИЗОНТ'],
  },
  {
    id: 'window', name: 'ОКНО', key: 'parryWindow', per: 78,
    names: ['ТАЙМИНГ', 'ЗАДЕРЖКА', 'ПАУЗА', 'ФОКУС', 'СИНХРА', 'ТОЧНОСТЬ', 'ИДЕАЛ', 'СОВЕРШЕНСТВО', 'МАСТЕРСТВО', 'АБСОЛЮТ-ОКНО'],
  },
  {
    id: 'defense', name: 'ЗАЩИТА', key: 'invuln', per: 60,
    names: ['БРОНЯ', 'ПАНЦИРЬ', 'ЩИТ', 'РЕЗЕРВ', 'ФАЗА', 'ОТВОД', 'СТАБИЛЬНОСТЬ', 'КРЕПОСТЬ', 'ЦИТАДЕЛЬ', 'НЕУЯЗВИМОСТЬ'],
  },
  {
    id: 'economy', name: 'ЭКОНОМИКА', key: 'cash', per: 84,
    names: ['КЭШ', 'СБОР', 'ПРИТОК', 'ЖИЛА', 'ПОТОК', 'РЕЗЕРВ', 'БАНК', 'ДОБЫЧА', 'НАКОПЛЕНИЕ', 'ИЗОБИЛИЕ'],
  },
  {
    id: 'overdrive', name: 'ПЕРЕГРЕВ', key: 'overdriveGain', per: 80,
    names: ['РОСТ', 'НАКАЛ', 'ПИК', 'УДЕРЖАНИЕ', 'ПЛАМЯ', 'ГОРЕНИЕ', 'ВЗРЫВ', 'СВЕРХНОВАЯ', 'ПРЕДЕЛ', 'КРИТИЧНОСТЬ'],
  },
  {
    id: 'energy', name: 'ЭНЕРГИЯ', key: 'recharge', per: 70,
    names: ['ЗАРЯД', 'ОТКЛИК', 'СБРОС', 'ЦИКЛ', 'УСКОРЕНИЕ', 'РЕКУПЕРАЦИЯ', 'БАТАРЕЯ', 'РЕАКТОР', 'БЕЗЛИМИТ', 'ЯДРО'],
  },
];

function buildBoosts(): BoostDef[] {
  const out: BoostDef[] = [];

  for (const br of BRANCHES) {
    let prev: string | null = null;

    for (let t = 0; t < br.names.length; t++) {
      const tier = t + 1;
      const id = `${br.id}_${tier}`;
      const cost = 40 + t * 35;

      out.push({
        id,
        name: br.names[t],
        short: `${br.name} ${tier}`,
        hint: `+${Math.round(br.per / 10.24)}% за уровень`,
        branch: br.id,
        branchId: br.id,
        branchName: br.name,
        tier,
        maxLevel: 10,
        costBase: cost,
        costStep: 15,
        cost,
        price: cost,
        requires: prev,
        key: br.key,
        perLevelQ: br.per,
      });

      prev = id;
    }
  }

  return out;
}

/** Сто карт дерева: десять ветвей по десять узлов. */
export const BOOSTS: BoostDef[] = buildBoosts();

export const BOOST_COUNT = BOOSTS.length;

/** Плоский список ключей бонусов — оставлен для совместимости. */
export const BOOST_KEYS = [
  'dashDamage',
  'bounceDamage',
  'pulseDamage',
  'arcDamage',
  'critChance',
  'cash',
  'invuln',
  'overdriveGain',
  'pulseRadius',
  'parryRadius',
  'parryWindow',
  'recharge',
  'moveSpeed',
  'maxHp',
  'armor',
] as const;

/** Потолки, чтобы дерево не ломало баланс. */
const CAPS: Record<string, number> = {
  dashDamage: Q + 3072,
  bounceDamage: Q + 2048,
  pulseDamage: Q + 2048,
  arcDamage: Q + 2048,
  cash: Q + 2048,
  overdriveGain: Q + 2048,
  pulseRadius: Q + 1536,
  parryRadius: Q + 1536,
  parryWindow: Q + 2048,
  invuln: Q + 1024,
  recharge: Q + 1536,
  moveSpeed: Q + 512,
  maxHp: Q + 2048,
  armor: Q + 768,
  critChance: 512,
};

/**
 * Бонусы: множители в Q10, где 1024 — без изменений. `critChance`
 * исключение — вероятность 0…1024.
 */
export class Bonuses {
  private readonly values: Record<string, number> = {};

  constructor() {
    this.reset();
  }

  reset(): void {
    for (const key of Object.keys(this.values)) delete this.values[key];
    for (const key of BOOST_KEYS) this.values[key] = key === 'critChance' ? 0 : Q;
  }

  /** Строковый ключ: неизвестные имена дают нейтральное значение. */
  get(key: string): number {
    const v = this.values[key];
    return v === undefined ? Q : v;
  }

  set(key: string, value: number): void {
    if (!Number.isFinite(value)) return;
    this.values[key] = Math.round(value);
  }

  add(key: string, delta: number): void {
    if (!Number.isFinite(delta) || delta === 0) return;
    this.values[key] = this.get(key) + delta;
  }

  setIndex(i: number, value: number): void {
    const key = BOOST_KEYS[i];
    if (key === undefined) return;
    this.set(key, value);
  }

  getIndex(i: number): number {
    const key = BOOST_KEYS[i];
    if (key === undefined) return Q;
    return this.get(key);
  }
}

/** Применить бонус: floor(value × q / 1024). */
export function scaled(value: number, q: number): number {
  if (q === Q) return value;
  return Math.floor((value * q) / Q);
}

/** Дополнительный процент: (q − 1024) / 1024. */
export function percentOf(q: number): number {
  return ((q - Q) / Q) * 100;
}

/** Уровень карты по её id. */
export function boostLevel(w: World, id: string): number {
  for (let i = 0; i < BOOSTS.length; i++) {
    if (BOOSTS[i].id === id && i < w.run.boostLevels.length) {
      return w.run.boostLevels[i];
    }
  }
  return 0;
}

/**
 * Пересчёт бонусов. Атрибуты и карты складываются последовательно,
 * затем значения ограничиваются потолками.
 */
export function recomputeBonuses(w: World): void {
  const d = w.run;
  const b = d.bonuses;
  b.reset();

  for (let i = 0; i < ATTRIBUTES.length; i++) {
    const lvl = d.attrs[i] ?? 0;
    if (lvl <= 0) continue;

    const attr = ATTRIBUTES[i];
    for (const key of attr.keys) {
      b.add(key, lvl * attr.perLevelQ);
    }
  }

  for (let i = 0; i < BOOSTS.length; i++) {
    const lvl = d.boostLevels[i] ?? 0;
    if (lvl <= 0) continue;

    const card = BOOSTS[i];
    const key = String(card.key);
    const per = Number(card.perLevelQ);

    if (key === 'maxHp') {
      b.add('maxHp', lvl * Q);
      continue;
    }

    b.add(key, Math.round(lvl * per));
  }

  for (const key of Object.keys(CAPS)) {
    const max = CAPS[key];
    if (b.get(key) > max) b.set(key, max);
  }
}

/** Стоимость следующего уровня карты в Биты. */
export function boostCost(card: BoostDef, currentLevel: number): number {
  const base = Number(card.costBase);
  const step = Number(card.costStep);
  return Math.round(base + currentLevel * step);
}

/** Стоимость следующего уровня атрибута. */
export function attrCost(attr: AttributeDef, currentLevel: number): number {
  return Math.round(attr.costBase + currentLevel * attr.costStep);
}

/** Карты конкретной ветви в порядке узлов. */
export function branchBoosts(branchId: string): BoostDef[] {
  const out: BoostDef[] = [];
  for (const card of BOOSTS) {
    if (card.branchId === branchId) out.push(card);
  }
  return out;
}

/** Открыта ли карта: предыдущий узел ветви должен быть куплен. */
export function boostUnlocked(w: World, id: string): boolean {
  for (let i = 0; i < BOOSTS.length; i++) {
    const card = BOOSTS[i];
    if (card.id !== id) continue;

    const req = card.requires;
    if (req === null || req === undefined) return true;

    return boostLevel(w, req) > 0;
  }

  return false;
}
