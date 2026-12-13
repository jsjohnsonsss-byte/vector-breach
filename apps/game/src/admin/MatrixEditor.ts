import { DEFAULT_MATRIX, loadMatrixStyle, saveMatrixStyle, type MatrixStyle } from '../ui/MatrixBackdrop';
import { card, numberField, panel, textField, toggleField } from './ui';

/** Редактор матричного фона меню: скорость, плотность, цвет, глифы. */
export class MatrixEditor {
  private readonly root: HTMLDivElement;
  private style: MatrixStyle;

  constructor() {
    this.style = loadMatrixStyle();
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  private apply(): void {
    saveMatrixStyle(this.style);
  }

  private render(): void {
    this.root.textContent = '';

    const note = document.createElement('div');
    note.textContent =
      'Стиль применяется к фону главного меню. Для каждого события можно сохранить свой набор — экспорт появится вместе с сервером.';
    note.style.cssText =
      'margin-bottom:10px;color:rgba(191,239,245,0.38);font:9px/1.5 ui-monospace,monospace';
    this.root.appendChild(note);

    this.root.appendChild(panel('ДВИЖЕНИЕ'));

    const move = card();
    move.appendChild(
      numberField('Скорость, ×10', Math.round(this.style.speed * 10), 2, 40, 1, (v) => {
        this.style.speed = v / 10;
        this.apply();
      }),
    );
    move.appendChild(
      numberField('Плотность, ×10', Math.round(this.style.density * 10), 3, 20, 1, (v) => {
        this.style.density = v / 10;
        this.apply();
      }),
    );
    move.appendChild(
      numberField('Длина хвоста', this.style.tail, 4, 40, 1, (v) => {
        this.style.tail = v;
        this.apply();
      }),
    );
    move.appendChild(
      numberField('Глитч, %', this.style.glitch, 0, 100, 2, (v) => {
        this.style.glitch = v;
        this.apply();
      }),
    );
    this.root.appendChild(move);

    this.root.appendChild(panel('ЦВЕТ И ЯРКОСТЬ'));

    const col = card();
    col.appendChild(
      numberField('Оттенок 0…360', this.style.hue, 0, 360, 1, (v) => {
        this.style.hue = v;
        this.apply();
      }),
    );
    col.appendChild(
      numberField('Яркость, %', Math.round(this.style.brightness * 100), 20, 100, 2, (v) => {
        this.style.brightness = v / 100;
        this.apply();
      }),
    );
    col.appendChild(
      textField('Цвет фона', this.style.bg, 9, (v) => {
        if (v.length >= 4) {
          this.style.bg = v;
          this.apply();
        }
      }),
    );
    col.appendChild(
      toggleField('Скан-линии', this.style.scanlines, (v) => {
        this.style.scanlines = v;
        this.apply();
        this.render();
      }),
    );
    this.root.appendChild(col);

    this.root.appendChild(panel('НАБОР СИМВОЛОВ'));

    const glyphBox = card();
    glyphBox.appendChild(
      textField('Глифы', this.style.glyphs, 80, (v) => {
        if (v.length > 0) {
          this.style.glyphs = v;
          this.apply();
        }
      }),
    );

    const presets = document.createElement('div');
    presets.style.cssText = 'display:flex;gap:5px;margin-top:8px;flex-wrap:wrap';

    const sets: Array<[string, string]> = [
      ['ЦИФРЫ', '01'],
      ['МАТРИЦА', '01ΔΞΣΨΩ<>/#|▓▒░アカサタナ'],
      ['РУНЫ', 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊ'],
      ['СИМВОЛЫ', '◢◣◤◥▖▗▘▝▓▒░'],
    ];

    for (const [label, set] of sets) {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = [
        'flex:1 0 40%', 'padding:8px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent', 'border:1px solid rgba(0,243,255,0.4)',
        'color:rgba(191,239,245,0.7)', 'font:700 8px/1 ui-monospace,monospace',
      ].join(';');
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.style.glyphs = set;
        this.apply();
        this.render();
      });
      presets.appendChild(b);
    }

    glyphBox.appendChild(presets);
    this.root.appendChild(glyphBox);

    const reset = document.createElement('button');
    reset.textContent = 'СБРОСИТЬ СТИЛЬ';
    reset.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:11px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(255,0,85,0.5)',
      'color:#FF0055', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.style = { ...DEFAULT_MATRIX };
      this.apply();
      this.render();
    });
    this.root.appendChild(reset);
  }
      }
