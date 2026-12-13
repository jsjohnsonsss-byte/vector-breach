import {
  ATTRIBUTES,
  BOOSTS,
  CARD_DEFS,
  CARD_STATS,
  CARD_STAT_META,
  COMBAT,
  resetCardStats,
  setCardStat,
} from '@vb/sim';
import type { AdminStore } from './AdminStore';
import type { TreeStore } from '../progression/TreeStore';
import { card, numberField, panel, title } from './ui';

/** Числовые характеристики навыков, потолки деревьев, «поднять всё». */
export class StatsEditor {
  private readonly root: HTMLDivElement;

  constructor(
    private readonly store: AdminStore,
    private readonly tree: TreeStore,
  ) {
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  render(): void {
    this.root.textContent = '';

    this.root.appendChild(panel('ИМПУЛЬС И МОЛНИЯ'));
    const combat = card();
    combat.appendChild(
      numberField('Урон импульса', COMBAT.pulseDamage, 1, 2000, 5, (v) => {
        COMBAT.pulseDamage = v;
      }),
    );
    combat.appendChild(
      numberField('Урон молнии', COMBAT.arcDamage, 1, 2000, 5, (v) => {
        COMBAT.arcDamage = v;
      }),
    );
    combat.appendChild(
      numberField('Оглушение, мс', COMBAT.pulseStunMs, 0, 3000, 50, (v) => {
        COMBAT.pulseStunMs = v;
      }),
    );
    this.root.appendChild(combat);

    this.root.appendChild(panel('ПОТОЛКИ ДЕРЕВЬЕВ'));
    const caps = card();
    caps.appendChild(
      numberField('Макс. уровень характеристик', this.tree.state.attrMax, 1, 999, 1, (v) => {
        this.tree.setCaps(v, this.tree.state.boostMax);
      }),
    );
    caps.appendChild(
      numberField('Макс. уровень узла КОНТУРА', this.tree.state.boostMax, 1, 20, 1, (v) => {
        this.tree.setCaps(this.tree.state.attrMax, v);
      }),
    );
    this.root.appendChild(caps);

    this.root.appendChild(panel('ТЕСТ: ПОДНЯТЬ ВСЁ'));
    const all = document.createElement('div');
    all.style.cssText = 'display:flex;gap:8px;margin-bottom:10px';

    all.appendChild(
      this.action('ВСЕ ХАРАКТЕРИСТИКИ И УЗЛЫ', () => {
        this.tree.maxAll();
        this.render();
      }),
    );

    all.appendChild(
      this.action('ВСЕ КАРТЫ НА 3', () => {
        for (let i = 0; i < CARD_DEFS.length; i++) {
          for (let l = 1; l <= 3; l++) setCardStat(i + 1, l, CARD_STATS[i][l - 1]);
        }
        this.render();
      }),
    );

    this.root.appendChild(all);

    this.root.appendChild(panel('ХАРАКТЕРИСТИКИ КАРТ'));
    const note = document.createElement('div');
    note.textContent = 'Три значения — три уровня карты. Применяется к новому забегу.';
    note.style.cssText =
      'margin-bottom:9px;color:rgba(191,239,245,0.35);font:9px/1.4 ui-monospace,monospace';
    this.root.appendChild(note);

    for (let i = 0; i < CARD_DEFS.length; i++) {
      const meta = CARD_STAT_META[i];
      const box = card();
      box.appendChild(title(`${CARD_DEFS[i].id}. ${CARD_DEFS[i].name}`, '#B44BFF'));

      for (let lvl = 1; lvl <= 3; lvl++) {
        box.appendChild(
          numberField(`${meta.label} · ур.${lvl}`, CARD_STATS[i][lvl - 1], meta.min, meta.max, meta.step, (v) => {
            setCardStat(i + 1, lvl, v);
          }),
        );
      }

      this.root.appendChild(box);
    }

    const reset = this.action('СБРОСИТЬ ХАРАКТЕРИСТИКИ КАРТ', () => {
      resetCardStats();
      this.render();
    });
    this.root.appendChild(reset);

    void ATTRIBUTES;
    void BOOSTS;
    void this.store;
  }

  private action(label: string, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'flex:1', 'padding:10px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.5)', 'color:#00F3FF',
      'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.08em', 'cursor:pointer',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });
    return b;
  }
}
