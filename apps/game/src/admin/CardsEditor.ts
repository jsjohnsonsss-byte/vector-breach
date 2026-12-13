import { CARD_DEFS } from '@vb/sim';
import type { AdminStore } from './AdminStore';
import { card, panel, textField, title } from './ui';

const CLASS_NAMES = ['КИНЕТИКА', 'РЕЗОНАНС', 'АНОМАЛИЯ', 'ТАКТ'];

/** Редактор текстов 16 карт: имя и краткое описание. */
export class CardsEditor {
  private readonly root: HTMLDivElement;

  constructor(private readonly store: AdminStore) {
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  render(): void {
    this.root.textContent = '';
    this.root.appendChild(panel('ТЕКСТЫ КАРТ'));

    for (const def of CARD_DEFS) {
      const box = card();

      const head = title(`${def.id}. ${def.name}`, '#B44BFF');
      const cls = document.createElement('div');
      cls.textContent = CLASS_NAMES[def.cls] ?? '';
      cls.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.35);font:9px/1 ui-monospace,monospace;letter-spacing:0.14em';

      box.appendChild(head);
      box.appendChild(cls);

      box.appendChild(
        textField('Имя', def.name, 32, (v) => {
          this.store.setCardText(def.id, 'name', v);
        }),
      );

      box.appendChild(
        textField('Описание', def.short, 64, (v) => {
          this.store.setCardText(def.id, 'short', v);
        }),
      );

      this.root.appendChild(box);
    }
  }
}
