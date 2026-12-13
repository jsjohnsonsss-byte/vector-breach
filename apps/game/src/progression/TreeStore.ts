import { ATTRIBUTES, BOOSTS, COMBAT, recomputeBonuses, type Weaponless } from '@vb/sim';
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
  return { attrs: [0, 0, 0], boosts: {}, attrMax: COMBAT.attrMaxLevel, boostMax: COMBAT.boostMaxLevel };
}

/** Дерево развития: характеристики ЯДРА и узлы КОНТУРА. */
export class TreeStore {
  state: TreeState;

  constructor(private readonly save: SaveStore) {
    this.state = this.load();
  }

  private load(): TreeState {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh();

      const p = JSON.parse(raw) as Partial<TreeState>;
      const base = fresh();
      const attrs = Array.isArray(p.attrs) ? p.attrs.map((v) => (typeof v === 'number' ? v : 0)) : base.attrs;

      return {
        attrs: [attrs[0] ?? 0, attrs[1] ?? 0, attrs[2] ?? 0],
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

  attrCost(index: number): number {
    const lvl = this.state.attrs[index] ?? 0;
    return COMBAT.attrBaseCost + lvl * COMBAT.attrCostStep;
  }

  boostCost(boostId: string): number {
    const def = BOOSTS.find((b) => b.id === boostId);
    if (def === undefined) return 0;
    const lvl = this.state.boosts[boostId] ?? 0;
    return def.cost * (1 + lvl);
  }

  canBuyAttr(index: number): boolean {
    const lvl = this.state.attrs[index] ?? 0;
    if (lvl >= this.state.attrMax) return false;
    return this.save.data.totals.bits >= this.attrCost(index);
  }

  buyAttr(index: number): boolean {
    if (!this.canBuyAttr(index)) return false;
    this.save.data.totals.bits -= this.attrCost(index);
    this.state.attrs[index] = (this.state.attrs[index] ?? 0) + 1;
    this.save.commit();
    this.persist();
    return true;
  }

  canBuyBoost(boostId: string): boolean {
    const def = BOOSTS.find((b) => b.id === boostId);
    if (def === undefined) return false;

    const lvl = this.state.boosts[boostId] ?? 0;
    if (lvl >= this.state.boostMax) return false;
    if (this.save.data.progress.level < def.levelReq) return false;
    return this.save.data.totals.bits >= this.boostCost(boostId);
  }

  buyBoost(boostId: string): boolean {
    if (!this.canBuyBoost(boostId)) return false;
    this.save.data.totals.bits -= this.boostCost(boostId);
    this.state.boosts[boostId] = (this.state.boosts[boostId] ?? 0) + 1;
    this.save.commit();
    this.persist();
    return true;
  }

  /** Подъём всех показателей для теста админом. */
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

  attrLevel(index: number): number {
    return this.state.attrs[index] ?? 0;
  }

  boostLevel(id: string): number {
    return this.state.boosts[id] ?? 0;
  }

  /** Перенос уровней в мир перед стартом забега. */
  applyToWorld(world: World): void {
    for (let i = 0; i < ATTRIBUTES.length; i++) {
      world.run.attrs[i] = this.state.attrs[i] ?? 0;
    }
    for (let i = 0; i < BOOSTS.length; i++) {
      world.run.boostLevels[i] = this.state.boosts[BOOSTS[i].id] ?? 0;
    }
    recomputeBonuses(world);
  }
}

export type { Weaponless };
