import {
  ATTRIBUTES,
  BOOSTS,
  attrCost,
  boostCost,
  recomputeBonuses,
} from '@vb/sim';
import type { World } from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';

const KEY = 'vb.tree.v2';

interface Data {
  version: number;
  boosts: number[];
  attrs: number[];
}

function fresh(): Data {
  return {
    version: 2,
    boosts: new Array(BOOSTS.length).fill(0),
    attrs: new Array(ATTRIBUTES.length).fill(0),
  };
}

/**
 * Постоянная прокачка: сто карт дерева и три атрибута. Покупка идёт за
 * Биты, узлы открываются последовательно внутри ветви.
 */
export class TreeStore {
  private data: Data;

  constructor(private readonly save: SaveStore) {
    this.data = this.load();
  }

  private load(): Data {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh();

      const parsed = JSON.parse(raw) as Partial<Data>;
      const base = fresh();

      const boosts: number[] = [];
      for (let i = 0; i < BOOSTS.length; i++) {
        const v = Array.isArray(parsed.boosts) ? parsed.boosts[i] : 0;
        boosts.push(typeof v === 'number' && v > 0 ? Math.min(5, Math.round(v)) : 0);
      }

      const attrs: number[] = [];
      for (let i = 0; i < ATTRIBUTES.length; i++) {
        const v = Array.isArray(parsed.attrs) ? parsed.attrs[i] : 0;
        attrs.push(typeof v === 'number' && v > 0 ? Math.min(20, Math.round(v)) : 0);
      }

      return { version: base.version, boosts, attrs };
    } catch {
      return fresh();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим
    }
  }

  levelOf(id: string): number {
    for (let i = 0; i < BOOSTS.length; i++) {
      if (BOOSTS[i].id === id) return this.data.boosts[i];
    }
    return 0;
  }

  attrLevel(index: number): number {
    return index >= 0 && index < this.data.attrs.length ? this.data.attrs[index] : 0;
  }

  /** Узел доступен, если куплен предыдущий в ветви. */
  unlocked(id: string): boolean {
    for (const card of BOOSTS) {
      if (card.id !== id) continue;
      if (card.requires === null) return true;
      return this.levelOf(card.requires) > 0;
    }
    return false;
  }

  boostPrice(id: string): number {
    for (const card of BOOSTS) {
      if (card.id === id) return boostCost(card, this.levelOf(id));
    }
    return 0;
  }

  attrPrice(index: number): number {
    const attr = ATTRIBUTES[index];
    if (attr === undefined) return 0;
    return attrCost(attr, this.attrLevel(index));
  }

  buyBoost(id: string): string {
    const card = BOOSTS.find((c) => c.id === id);
    if (card === undefined) return 'узел не найден';

    if (!this.unlocked(id)) return 'сначала купи предыдущий узел';

    const level = this.levelOf(id);
    if (level >= card.maxLevel) return 'узел на максимуме';

    const price = boostCost(card, level);
    if (this.save.data.totals.bits < price) return 'недостаточно Бит';

    this.save.data.totals.bits -= price;
    this.save.commit();

    const index = BOOSTS.findIndex((c) => c.id === id);
    this.data.boosts[index] = level + 1;
    this.persist();

    return `открыто: ${card.name} · уровень ${level + 1}`;
  }

  buyAttr(index: number): string {
    const attr = ATTRIBUTES[index];
    if (attr === undefined) return 'атрибут не найден';

    const level = this.attrLevel(index);
    if (level >= attr.maxLevel) return 'атрибут на максимуме';

    const price = attrCost(attr, level);
    if (this.save.data.totals.bits < price) return 'недостаточно Бит';

    this.save.data.totals.bits -= price;
    this.save.commit();

    this.data.attrs[index] = level + 1;
    this.persist();

    return `вложено: ${attr.name} · уровень ${level + 1}`;
  }

  totalBoostLevels(): number {
    let n = 0;
    for (const v of this.data.boosts) n += v;
    return n;
  }

  /** Перенос уровней в мир перед забегом. */
  applyToWorld(world: World): void {
    const d = world.run;

    for (let i = 0; i < this.data.boosts.length && i < d.boostLevels.length; i++) {
      d.boostLevels[i] = this.data.boosts[i];
    }

    for (let i = 0; i < this.data.attrs.length && i < d.attrs.length; i++) {
      d.attrs[i] = this.data.attrs[i];
    }

    recomputeBonuses(world);
  }

  reset(): void {
    const bits = this.save.data.totals.bits;
    this.data = fresh();
    this.persist();
    void bits;
  }
}
