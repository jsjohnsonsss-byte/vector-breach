import { ATTRIBUTES, BOOSTS, attrCost, boostCost } from '@vb/sim';
import type { TreeStore } from '../progression/TreeStore';
import type { AdminStore } from './AdminStore';
import { actionButton, card, numField, panel, title } from './ui';

const BITS_KEY = 'vb.bits.give.v1';

/**
 * Навыки: обзор дерева и атрибутов, выдача Бит для теста, сброс.
 * Потолки и проценты берутся из данных дерева, здесь только управление.
 */
export class StatsEditor {
  private readonly root: HTMLDivElement;
  private given = 0;

  constructor(
    private readonly store: AdminStore,
    private readonly tree: TreeStore,
  ) {
    this.root = document.createElement('div');
    this.given = readGiven();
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

      const line = document.createElement('div');
      line.textContent =
        `${attr.name}: ${level}/${attr.maxLevel}  ·  +${attr.perLevel}% за уровень  ·  цена ${attrCost(attr, level)}`;
      line.style.cssText = [
        'padding:5px 0', 'color:rgba(191,239,245,0.7)',
        'font:9px/1.4 ui-monospace,monospace',
        'border-bottom:1px solid rgba(0,243,255,0.06)',
      ].join(';');
      attrCard.appendChild(line);
    }

    this.root.appendChild(attrCard);

    this.root.appendChild(panel('ВЕТВИ'));
    const branchCard = card();

    const names: string[] = [];
    for (const b of BOOSTS) {
      if (names.indexOf(b.branchName) < 0) names.push(b.branchName);
    }

    for (const name of names) {
      let levels = 0;
      let max = 0;

      for (const b of BOOSTS) {
        if (b.branchName !== name) continue;
        levels += this.tree.levelOf(b.id);
        max += b.maxLevel;
      }

      const line = document.createElement('div');
      line.textContent = `${name}: ${levels} / ${max}`;
      line.style.cssText = [
        'padding:5px 0', 'color:rgba(191,239,245,0.65)',
        'font:9px/1.4 ui-monospace,monospace',
        'border-bottom:1px solid rgba(0,243,255,0.06)',
      ].join(';');
      branchCard.appendChild(line);
    }

    this.root.appendChild(branchCard);

    this.root.appendChild(panel('ВЫДАЧА БИТ'));
    const give = card();
    give.appendChild(
      numField('Сколько выдать', 1000, 0, 100000, 100, (v) => {
        this.given = v;
      }),
    );

    give.appendChild(
      actionButton('ВЫДАТЬ СЕБЕ', () => {
        this.store.grantBits(this.given);
        this.render();
      }),
    );

    give.appendChild(
      actionButton('СБРОСИТЬ ДЕРЕВО', () => {
        this.tree.reset();
        this.render();
      }, true),
    );

    this.root.appendChild(give);

    this.root.appendChild(panel('КАРТА ЦЕН'));
    const prices = card();
    for (const b of BOOSTS.slice(0, 10)) {
      const line = document.createElement('div');
      line.textContent = `${b.branchName} · ${b.name}: ${boostCost(b, this.tree.levelOf(b.id))} БИТ`;
      line.style.cssText = [
        'padding:4px 0', 'color:rgba(191,239,245,0.55)',
        'font:8px/1.4 ui-monospace,monospace',
      ].join(';');
      prices.appendChild(line);
    }
    this.root.appendChild(prices);
  }
}

function readGiven(): number {
  try {
    const raw = localStorage.getItem(BITS_KEY);
    if (raw === null) return 1000;

    const parsed = JSON.parse(raw) as { v?: unknown };
    return typeof parsed.v === 'number' ? parsed.v : 1000;
  } catch {
    return 1000;
  }
}
