import { ATTRIBUTES, BOOSTS, attrCost, boostCost } from '@vb/sim';
import type { TreeStore } from '../progression/TreeStore';
import { card, panel, title } from './ui';

/**
 * Навыки: читаемый обзор дерева и атрибутов. Ничего не меняет —
 * только показывает уровни, проценты и цены, чтобы сверять баланс.
 */
export class StatsEditor {
  private readonly root: HTMLDivElement;

  constructor(private readonly tree: TreeStore) {
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  private render(): void {
    this.root.textContent = '';

    this.root.appendChild(panel('АТРИБУТЫ'));
    const attrCard = card();
    attrCard.appendChild(title('уровни из дерева', '#00F3FF'));

    for (let i = 0; i < ATTRIBUTES.length; i++) {
      const attr = ATTRIBUTES[i];
      const level = this.tree.attrLevel(i);
      attrCard.appendChild(
        this.line(
          `${attr.name}: ${level}/${attr.maxLevel}  ·  +${attr.perLevel}% за уровень  ·  цена ${attrCost(attr, level)}`,
          'rgba(191,239,245,0.7)',
          9,
        ),
      );
    }

    this.root.appendChild(attrCard);

    this.root.appendChild(panel('ВЕТВИ'));
    const branches = card();

    const names: string[] = [];
    for (const b of BOOSTS) if (names.indexOf(b.branchName) < 0) names.push(b.branchName);

    for (const name of names) {
      let levels = 0;
      let max = 0;

      for (const b of BOOSTS) {
        if (b.branchName !== name) continue;
        levels += this.tree.levelOf(b.id);
        max += b.maxLevel;
      }

      branches.appendChild(this.line(`${name}: ${levels} / ${max}`, 'rgba(191,239,245,0.65)', 9));
    }

    this.root.appendChild(branches);

    this.root.appendChild(panel('ПЕРВЫЕ ДЕСЯТЬ УЗЛОВ'));
    const prices = card();

    for (let i = 0; i < 10 && i < BOOSTS.length; i++) {
      const b = BOOSTS[i];
      prices.appendChild(
        this.line(
          `${b.branchName} · ${b.name}: ур. ${this.tree.levelOf(b.id)} · ${boostCost(b, this.tree.levelOf(b.id))} БИТ`,
          'rgba(191,239,245,0.55)',
          8,
        ),
      );
    }

    this.root.appendChild(prices);

    this.root.appendChild(panel('ВСЕГО'));
    const total = card();
    total.appendChild(
      this.line(`уровней узлов: ${this.tree.totalBoostLevels()} / ${BOOSTS.length * 5}`, '#00FF9C', 10),
    );
    this.root.appendChild(total);
  }

  private line(text: string, color: string, size: number): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'padding:5px 0', `color:${color}`, `font:${size}px/1.4 ui-monospace,monospace`,
      'border-bottom:1px solid rgba(0,243,255,0.06)',
    ].join(';');
    return el;
  }
}
