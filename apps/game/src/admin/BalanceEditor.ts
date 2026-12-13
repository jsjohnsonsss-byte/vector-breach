import { contentRegistry, type BalanceNumbers } from '@vb/sim';
import type { AdminStore } from './AdminStore';
import { card, numberField, panel } from './ui';

interface Field {
  key: keyof BalanceNumbers;
  label: string;
  min: number;
  max: number;
  step: number;
}

const FIELDS: Field[] = [
  { key: 'sectorDurationSec', label: 'Сектор, сек', min: 15, max: 300, step: 1 },
  { key: 'bossSectorDurationSec', label: 'Босс-сектор, сек', min: 30, max: 600, step: 1 },
  { key: 'sectorBaseKills', label: 'Цель сектора', min: 1, max: 40, step: 1 },
  { key: 'sectorKillStep', label: 'Прирост цели', min: 0, max: 20, step: 1 },
  { key: 'dashDamageBase', label: 'Урон рывка', min: 10, max: 1000, step: 5 },
  { key: 'parryDamage', label: 'Урон парирования', min: 10, max: 3000, step: 10 },
  { key: 'pulseRadius', label: 'Радиус импульса', min: 40, max: 400, step: 5 },
  { key: 'pulseCooldownMs', label: 'КД импульса, мс', min: 100, max: 3000, step: 50 },
  { key: 'deathLockMs', label: 'Замок рестарта, мс', min: 200, max: 5000, step: 50 },
  { key: 'overdriveMax', label: 'Потолок Перегрева', min: 2, max: 20, step: 0.5 },
  { key: 'cashPerBit', label: 'Кэш на 1 Бит', min: 1, max: 500, step: 1 },
  { key: 'terminalPrice', label: 'Цена терминала', min: 0, max: 5000, step: 10 },
  { key: 'rerollPrice', label: 'Цена реролла', min: 0, max: 5000, step: 10 },
];

/** Редактор чисел баланса. Значения применяются к реестру сразу. */
export class BalanceEditor {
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
    this.root.appendChild(panel('ЧИСЛА БАЛАНСА'));

    const box = card();
    const current = contentRegistry.balance;

    for (const f of FIELDS) {
      box.appendChild(
        numberField(f.label, current[f.key], f.min, f.max, f.step, (v) => {
          this.store.setBalanceField(f.key, v);
        }),
      );
    }

    this.root.appendChild(box);

    const note = document.createElement('div');
    note.textContent =
      'Длительности и цели применяются со следующего сектора. Урон, радиус и цены — сразу.';
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.35);font:9px/1.5 ui-monospace,monospace';
    this.root.appendChild(note);
  }
}
