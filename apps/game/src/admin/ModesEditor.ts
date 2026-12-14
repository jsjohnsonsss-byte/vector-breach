import { contentRegistry, type ModeParams } from '@vb/sim';
import { card, numberField, panel, title } from './ui';

const KEY = 'vb.modes.override.v1';

/** Только числовые поля: строковые (key) не редактируются ползунком. */
type NumKey =
  | 'spawnIntervalTicks'
  | 'waveSize'
  | 'maxAlive'
  | 'aggressionQ'
  | 'sectorSeconds'
  | 'targetBase'
  | 'targetStep'
  | 'cashMulQ'
  | 'charges';

type Override = { [K in NumKey]?: number };

function loadOverrides(): Record<string, Override> {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return {};
    const parsed = JSON.parse(raw) as Record<string, Override>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

/** Редактор параметров всех режимов. Правки применяются сразу. */
export class ModesEditor {
  private readonly root: HTMLDivElement;
  private overrides: Record<string, Override>;

  constructor() {
    this.overrides = loadOverrides();
    this.applyToRegistry();
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  private applyToRegistry(): void {
    const list: ModeParams[] = [];

    for (const base of contentRegistry.modeParamsList()) {
      const ov: Override = this.overrides[String(base.id)] ?? {};
      const merged: ModeParams = { ...base };
      const keys = Object.keys(ov) as NumKey[];

      for (const k of keys) {
        const v = ov[k];
        if (typeof v === 'number' && Number.isFinite(v)) merged[k] = v;
      }

      list.push(merged);
    }

    contentRegistry.applyModes(list);
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.overrides));
    } catch {
      // приватный режим
    }
    this.applyToRegistry();
  }

  private set(id: number, key: NumKey, value: number): void {
    const cur: Override = { ...(this.overrides[String(id)] ?? {}) };
    cur[key] = value;
    this.overrides[String(id)] = cur;
    this.persist();
  }

  private render(): void {
    this.root.textContent = '';

    const hint = document.createElement('div');
    hint.textContent =
      'Параметры применяются к следующему запуску режима. Здесь логика волн и целей, отдельно от общего баланса.';
    hint.style.cssText =
      'margin-bottom:10px;color:rgba(191,239,245,0.4);font:9px/1.5 ui-monospace,monospace';
    this.root.appendChild(hint);

    for (const p of contentRegistry.modeParamsList()) {
      this.root.appendChild(panel(p.key.toUpperCase()));
      const box = card();
      box.appendChild(title(`режим ${p.id}`, '#00F3FF'));

      box.appendChild(
        numberField('Интервал волн, тики', p.spawnIntervalTicks, 20, 400, 5, (v) => {
          this.set(p.id, 'spawnIntervalTicks', v);
        }),
      );
      box.appendChild(
        numberField('Врагов за волну', p.waveSize, 1, 6, 1, (v) => {
          this.set(p.id, 'waveSize', v);
        }),
      );
      box.appendChild(
        numberField('Лимит одновременно', p.maxAlive, 1, 8, 1, (v) => {
          this.set(p.id, 'maxAlive', v);
        }),
      );
      box.appendChild(
        numberField('Агрессия, %', Math.round((p.aggressionQ / 1024) * 100), 50, 250, 5, (v) => {
          this.set(p.id, 'aggressionQ', Math.round((v * 1024) / 100));
        }),
      );
      box.appendChild(
        numberField('Сектор, сек (0 — авто)', p.sectorSeconds, 0, 300, 5, (v) => {
          this.set(p.id, 'sectorSeconds', v);
        }),
      );
      box.appendChild(
        numberField('Цель сектора', p.targetBase, 1, 200, 1, (v) => {
          this.set(p.id, 'targetBase', v);
        }),
      );
      box.appendChild(
        numberField('Прирост цели', p.targetStep, 0, 20, 1, (v) => {
          this.set(p.id, 'targetStep', v);
        }),
      );
      box.appendChild(
        numberField('Кэш, %', Math.round((p.cashMulQ / 1024) * 100), 25, 400, 5, (v) => {
          this.set(p.id, 'cashMulQ', Math.round((v * 1024) / 100));
        }),
      );
      box.appendChild(
        numberField('Зарядов рывка', p.charges, 1, 12, 1, (v) => {
          this.set(p.id, 'charges', v);
        }),
      );

      this.root.appendChild(box);
    }

    const reset = document.createElement('button');
    reset.textContent = 'СБРОСИТЬ ПАРАМЕТРЫ РЕЖИМОВ';
    reset.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:11px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(255,0,85,0.5)',
      'color:#FF0055', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('click', () => {
      this.overrides = {};
      this.persist();
      this.render();
    });
    this.root.appendChild(reset);
  }
}
