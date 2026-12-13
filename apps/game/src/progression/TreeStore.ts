import { ATTRIBUTES, BOOSTS, COMBAT, recomputeBonuses } from '@vb/sim';
import type { World } from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';

const KEY = 'vb.tree.v1';

export interface TreeState {
  attrs: number[];
  boosts: Record<string, number>;
  attrMax: number;
  boostMax: number;
}

function fresh(): TreeState {
  return {
    attrs: [0, 0, 0],
    boosts: {},
    attrMax: COMBAT.attrMaxLevel,
    boostMax: COMBAT.boostMaxLevel,
  };
}

/** Дерево развития: характеристики ЯДРА и узлы КОНТУРА. */
export class TreeStore {
  state: TreeState;

  constructor(private readonly save: SaveStore) {
    this.state = this.load();
  }

  get bits(): number {
    return this.save.data.totals.bits;
  }

  private load(): TreeState {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh();

      const p = JSON.parse(raw) as Partial<TreeState>;
      const base = fresh();
      const rawAttrs = Array.isArray(p.attrs) ? p.attrs : base.attrs;

      return {
        attrs: [
          typeof rawAttrs[0] === 'number' ? rawAttrs[0] : 0,
          typeof rawAttrs[1] === 'number' ? rawAttrs[1] : 0,
          typeof rawAttrs[2] === 'number' ? rawAttrs[2] : 0,
        ],
        boosts: typeof p.boosts === 'object' && p.boosts !== null ? p.boosts : {},
        attrMax: typeof p.attrMax === 'number' ? p.attrMax : base.attrMax,
        boostMax: typeof p.boostMax === 'number' ? p.boostMax : base.boostMax,
      };
    } catch {
      return fresh();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // приватный режим
    }
  }

  attrLevel(index: number): number {
    return this.state.attrs[index] ?? 0;
  }

  boostLevel(id: string): number {
    return this.state.boosts[id] ?? 0;
  }

  attrCost(index: number): number {
    return COMBAT.attrBaseCost + this.attrLevel(index) * COMBAT.attrCostStep;
  }

  boostCost(boostId: string): number {
    const def = BOOSTS.find((b) => b.id === boostId);
    if (def === undefined) return 0;
    return def.cost * (1 + this.boostLevel(boostId));
  }

  canBuyAttr(index: number): boolean {
    if (this.attrLevel(index) >= this.state.attrMax) return false;
    return this.bits >= this.attrCost(index);
  }

  buyAttr(index: number): boolean {
    if (!this.canBuyAttr(index)) return false;
    this.save.data.totals.bits -= this.attrCost(index);
    this.state.attrs[index] = this.attrLevel(index) + 1;
    this.save.commit();
    this.persist();
    return true;
  }

  canBuyBoost(boostId: string): boolean {
    const def = BOOSTS.find((b) => b.id === boostId);
    if (def === undefined) return false;
    if (this.boostLevel(boostId) >= this.state.boostMax) return false;
    if (this.save.data.progress.level < def.levelReq) return false;
    return this.bits >= this.boostCost(boostId);
  }

  buyBoost(boostId: string): boolean {
    if (!this.canBuyBoost(boostId)) return false;
    this.save.data.totals.bits -= this.boostCost(boostId);
    this.state.boosts[boostId] = this.boostLevel(boostId) + 1;
    this.save.commit();
    this.persist();
    return true;
  }

  /** Тестовая кнопка админа: поднять всё до потолка. */
  maxAll(): void {
    for (let i = 0; i < ATTRIBUTES.length; i++) this.state.attrs[i] = this.state.attrMax;
    for (const b of BOOSTS) this.state.boosts[b.id] = this.state.boostMax;
    this.save.commit();
    this.persist();
  }

  reset(): void {
    this.state.attrs = [0, 0, 0];
    this.state.boosts = {};
    this.persist();
  }

  setCaps(attrMax: number, boostMax: number): void {
    this.state.attrMax = Math.max(1, Math.round(attrMax));
    this.state.boostMax = Math.max(1, Math.round(boostMax));
    this.persist();
  }

  /** Перенос уровней в мир перед стартом забега или боя с боссом. */
  applyToWorld(world: World): void {
    for (let i = 0; i < ATTRIBUTES.length; i++) {
      world.run.attrs[i] = this.attrLevel(i);
    }
    for (let i = 0; i < BOOSTS.length; i++) {
      world.run.boostLevels[i] = this.boostLevel(BOOSTS[i].id);
    }
    recomputeBonuses(world);
  }
}
