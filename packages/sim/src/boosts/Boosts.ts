import type { World } from '../core/World';

const Q = 1024;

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
  levelReq: number;
  maxLevel: number;
  costBase: number;
  costStep: number;
  keys: string[];
  /** Прибавка за уровень в процентах — для отображения. */
  perLevel: number;
  /** Прибавка за уровень в Q10 — для расчёта. */
  perLevelQ: number;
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
  levelReq: number;
  maxLevel: number;
  costBase: number;
  costStep: number;
  cost: number;
  price: number;
  requires: string | null;
  key: string;
  perLevel: number;
  perLevelQ: number;
}

function pct(perQ: number): number {
  return Math.round((perQ / Q) * 1000) / 10;
}

export const ATTRIBUTES: AttributeDef[] = [
  {
    id: 'attr_kinetic', name: 'КИНЕТИКА', hint: 'урон рывка и отскока',
    levelReq: 1, maxLevel: 20, costBase: 120, costStep: 45,
    keys: ['dashDamage', 'bounceDamage'], perLevel: pct(96), perLevelQ: 96,
  },
  {
    id: 'attr_resonance', name: 'РЕЗОНАНС', hint: 'импульс, радиус и окно парирования',
    levelReq: 1, maxLevel: 20, costBase: 120, costStep: 45,
    keys: ['pulseDamage', 'parryRadius', 'parryWindow'], perLevel: pct(84), perLevelQ: 84,
  },
  {
    id: 'attr_tact', name: 'ТАКТ', hint: 'кэш, перегрев, крит и восстановление',
    levelReq: 1, maxLevel: 20, costBase: 120, costStep: 45,
    keys: ['cash', 'overdriveGain', 'critChance', 'recharge'], perLevel: pct(64), perLevelQ: 64,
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
  { id: 'kinetic', name: 'КИНЕТИКА', key: 'dashDamage', per: 88,
    names: ['ОСТРИЕ', 'ТАРАН', 'РАЗГОН', 'ПРОБОЙ', 'СДВИГ', 'РАЗЛОМ', 'ТЯГА', 'НАПОР', 'ПРОЛОМ', 'АБСОЛЮТ'] },
  { id: 'impact', name: 'ОТСКОК', key: 'bounceDamage', per: 72,
    names: ['РИКОШЕТ', 'ДВОЙНОЙ', 'ТРОЙНОЙ', 'ЛОМАНАЯ', 'КЛИН', 'СПИРАЛЬ', 'ВИХРЬ', 'КАСКАД', 'ЛАВИНА', 'БЕСКОНЕЧНОСТЬ'] },
  { id: 'resonance', name: 'РЕЗОНАНС', key: 'pulseDamage', per: 82,
    names: ['КОЛЬЦО', 'ВОЛНА', 'ЭХО', 'ГУЛ', 'ОБЕРТОН', 'ФОРСАЖ', 'АМПЛИТУДА', 'РАЗРЯД', 'УДАР', 'РЕЗОНАНС-МАКС'] },
  { id: 'arc', name: 'ДУГА', key: 'arcDamage', per: 76,
    names: ['ИСКРА', 'МОЛНИЯ', 'ЦЕПЬ', 'ДУГА', 'ВЕТВЛЕНИЕ', 'ДРЕВО', 'СЕТЬ', 'ШТОРМ', 'ГРОЗА', 'ПЛАЗМА'] },
  { id: 'radius', name: 'РАДИУС', key: 'parryRadius', per: 66,
    names: ['КОНТУР', 'ОРЕОЛ', 'СФЕРА', 'КУПОЛ', 'ПОЛЕ', 'ПУЛЬСАР', 'ВОЛНОВОД', 'КОКОН', 'БАРЬЕР', 'ГОРИЗОНТ'] },
  { id: 'window', name: 'ОКНО', key: 'parryWindow', per: 78,
    names: ['ТАЙМИНГ', 'ЗАДЕРЖКА', 'ПАУЗА', 'ФОКУС', 'СИНХРА', 'ТОЧНОСТЬ', 'ИДЕАЛ', 'СОВЕРШЕНСТВО', 'МАСТЕРСТВО', 'АБСОЛЮТ-ОКНО'] },
  { id: 'defense', name: 'ЗАЩИТА', key: 'invuln', per: 60,
    names: ['БРОНЯ', 'ПАНЦИРЬ', 'ЩИТ', 'РЕЗЕРВ', 'ФАЗА', 'ОТВОД', 'СТАБИЛЬНОСТЬ', 'КРЕПОСТЬ', 'ЦИТАДЕЛЬ', 'НЕУЯЗВИМОСТЬ'] },
  { id: 'economy', name: 'ЭКОНОМИКА', key: 'cash', per: 84,
    names: ['КЭШ', 'СБОР', 'ПРИТОК', 'ЖИЛА', 'ПОТОК', 'РЕЗЕРВ', 'БАНК', 'ДОБЫЧА', 'НАКОПЛЕНИЕ', 'ИЗОБИЛИЕ'] },
  { id: 'overdrive', name: 'ПЕРЕГРЕВ', key: 'overdriveGain', per: 80,
    names: ['РОСТ', 'НАКАЛ', 'ПИК', 'УДЕРЖАНИЕ', 'ПЛАМЯ', 'ГОРЕНИЕ', 'ВЗРЫВ', 'СВЕРХНОВАЯ', 'ПРЕДЕЛ', 'КРИТИЧНОСТЬ'] },
  { id: 'energy', name: 'ЭНЕРГИЯ', key: 'recharge', per: 70,
    names: ['ЗАРЯД', 'ОТКЛИК', 'СБРОС', 'ЦИКЛ', 'УСКОРЕНИЕ', 'РЕКУПЕРАЦИЯ', 'БАТАРЕЯ', 'РЕАКТОР', 'БЕЗЛИМИТ', 'ЯДРО'] },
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
        hint: `+${pct(br.per)}% за уровень`,
        branch: br.id,
        branchId: br.id,
        branchName: br.name,
        tier,
        levelReq: tier,
        maxLevel: 5,
        costBase: cost,
        costStep: 15,
        cost,
        price: cost,
        requires: prev,
        key: br.key,
        perLevel: pct(br.per),
        perLevelQ: br.per,
      });

      prev = id;
    }
  }

  return out;
}

export const BOOSTS: BoostDef[] = buildBoosts();
export const BOOST_COUNT = BOOSTS.length;

export const BOOST_KEYS = [
  'dashDamage', 'bounceDamage', 'pulseDamage', 'arcDamage',
  'critChance', 'cash', 'invuln', 'overdriveGain', 'pulseRadius',
  'parryRadius', 'parryWindow', 'recharge', 'moveSpeed', 'maxHp', 'armor',
] as const;

const CAPS: Record<string, number> = {
  dashDamage: Q + 3072, bounceDamage: Q + 2048, pulseDamage: Q + 2048,
  arcDamage: Q + 2048, cash: Q + 2048, overdriveGain: Q + 2048,
  pulseRadius: Q + 1536, parryRadius: Q + 1536, parryWindow: Q + 2048,
  invuln: Q + 1024, recharge: Q + 1536, moveSpeed: Q + 512,
  maxHp: Q + 2048, armor: Q + 768, critChance: 512,
};

export class Bonuses {
  private readonly values: Record<string, number> = {};

  constructor() {
    this.reset();
  }

  reset(): void {
    for (const key of Object.keys(this.values)) delete this.values[key];
    for (const key of BOOST_KEYS) this.values[key] = key === 'critChance' ? 0 : Q;
  }

  get(key: string): number {
    const v = this.values[key];
    return v === undefined ? Q : v;
  }

  set(key: string, value: number): void {
    if (Number.isFinite(value)) this.values[key] = Math.round(value);
  }

  add(key: string, delta: number): void {
    if (!Number.isFinite(delta) || delta === 0) return;
    this.values[key] = this.get(key) + delta;
  }

  setIndex(i: number, value: number): void {
    const key = BOOST_KEYS[i];
    if (key !== undefined) this.set(key, value);
  }

  getIndex(i: number): number {
    const key = BOOST_KEYS[i];
    return key === undefined ? Q : this.get(key);
  }
}

export function scaled(value: number, q: number): number {
  return q === Q ? value : Math.floor((value * q) / Q);
}

export function percentOf(q: number): number {
  return ((q - Q) / Q) * 100;
}

export function boostLevel(w: World, id: string): number {
  for (let i = 0; i < BOOSTS.length; i++) {
    if (BOOSTS[i].id === id && i < w.run.boostLevels.length) return w.run.boostLevels[i];
  }
  return 0;
}

export function recomputeBonuses(w: World): void {
  const d = w.run;
  const b = d.bonuses;
  b.reset();

  for (let i = 0; i < ATTRIBUTES.length; i++) {
    const lvl = d.attrs[i] ?? 0;
    if (lvl <= 0) continue;
    for (const key of ATTRIBUTES[i].keys) b.add(key, lvl * ATTRIBUTES[i].perLevelQ);
  }

  for (let i = 0; i < BOOSTS.length; i++) {
    const lvl = d.boostLevels[i] ?? 0;
    if (lvl <= 0) continue;

    const card = BOOSTS[i];
    if (card.key === 'maxHp') {
      b.add('maxHp', lvl * Q);
      continue;
    }

    b.add(card.key, Math.round(lvl * card.perLevelQ));
  }

  for (const key of Object.keys(CAPS)) {
    if (b.get(key) > CAPS[key]) b.set(key, CAPS[key]);
  }
}

export function boostCost(card: BoostDef, currentLevel: number): number {
  return Math.round(card.costBase + currentLevel * card.costStep);
}

export function attrCost(attr: AttributeDef, currentLevel: number): number {
  return Math.round(attr.costBase + currentLevel * attr.costStep);
}

export function branchBoosts(branchId: string): BoostDef[] {
  const out: BoostDef[] = [];
  for (const card of BOOSTS) if (card.branchId === branchId) out.push(card);
  return out;
}

export function boostUnlocked(w: World, id: string): boolean {
  for (const card of BOOSTS) {
    if (card.id !== id) continue;
    const req = card.requires;
    if (req === null) return true;
    return boostLevel(w, req) > 0;
  }
  return false;
}
