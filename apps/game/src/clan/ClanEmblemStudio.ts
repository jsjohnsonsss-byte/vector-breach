import type { ClanSystem } from './ClanSystem';
import {
  ClanEmblemPreview,
  EMBLEM_PATTERNS,
  EMBLEM_PATTERN_NAMES,
  EMBLEM_SHAPES,
  EMBLEM_SHAPE_NAMES,
  normalizeEmblem,
  type EmblemNormalized,
} from './ClanEmblemPreview';

function chip(label: string, active: boolean, onTap: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = [
    'flex:1 0 30%', 'padding:8px 4px', 'border-radius:6px', 'cursor:pointer',
    'background:transparent',
    `border:1px solid ${active ? 'rgba(180,75,255,0.8)' : 'rgba(191,239,245,0.16)'}`,
    `color:${active ? '#B44BFF' : 'rgba(191,239,245,0.55)'}`,
    'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
  ].join(';');
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onTap();
  });
  return b;
}

function slider(
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  fmt: (v: number) => string,
  onInput: (v: number) => void,
): HTMLDivElement {
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 0';

  const name = document.createElement('div');
  name.textContent = label;
  name.style.cssText = 'flex:1;color:rgba(191,239,245,0.7);font:9px/1.3 ui-monospace,monospace';

  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.style.cssText = 'flex:1;accent-color:#B44BFF;height:20px';
  input.addEventListener('pointerdown', (e) => e.stopPropagation());

  const val = document.createElement('span');
  val.textContent = fmt(value);
  val.style.cssText = 'min-width:42px;text-align:right;color:#B44BFF;font:700 9px/1 ui-monospace,monospace';

  input.addEventListener('input', () => {
    const v = Number(input.value);
    val.textContent = fmt(v);
    onInput(v);
  });

  row.appendChild(name);
  row.appendChild(input);
  row.appendChild(val);
  return row;
}

/**
 * Студия эмблемы клана: форма, узор, оттенок, свечение и сид. Живой
 * предпросмотр — тот же, что и у героя, поэтому результат виден сразу.
 */
export class ClanEmblemStudio {
  private readonly root: HTMLDivElement;
  private readonly preview: ClanEmblemPreview;
  private readonly body: HTMLDivElement;
  private readonly clan: ClanSystem;
  private readonly onClose: () => void;
  private emblem: EmblemNormalized;
  private status = '';

  constructor(host: HTMLElement, clan: ClanSystem, onClose: () => void) {
    this.clan = clan;
    this.onClose = onClose;
    this.emblem = normalizeEmblem(clan.data === null ? null : clan.data.emblem);

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9993',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2',
      'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:calc(12px + env(safe-area-inset-top)) 14px 10px',
      'border-bottom:1px solid rgba(180,75,255,0.2)',
    ].join(';');

    const cap = document.createElement('div');
    cap.textContent = 'ЭМБЛЕМА КЛАНА';
    cap.style.cssText =
      'flex:1;font:700 12px/1 ui-monospace,monospace;letter-spacing:0.2em;color:#B44BFF';

    const close = document.createElement('button');
    close.textContent = 'НАЗАД';
    close.style.cssText = [
      'padding:8px 12px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(180,75,255,0.6)', 'color:#B44BFF',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setVisible(false);
      this.onClose();
    });

    head.appendChild(cap);
    head.appendChild(close);

    const stage = document.createElement('div');
    stage.style.cssText =
      'position:relative;display:flex;justify-content:center;padding:10px 0 6px;flex-shrink:0';

    this.preview = new ClanEmblemPreview(stage, 150);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:8px 16px calc(22px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(stage);
    this.root.appendChild(this.body);
    host.appendChild(this.root);

    this.preview.setEmblem(this.emblem);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    this.preview.setVisible(visible);

    if (visible) {
      this.emblem = normalizeEmblem(this.clan.data === null ? null : this.clan.data.emblem);
      this.preview.setEmblem(this.emblem);
      this.status = '';
      this.render();
    }
  }

  private render(): void {
    this.body.textContent = '';

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText =
      'min-height:12px;margin-bottom:8px;color:rgba(0,255,156,0.85);font:9px/1.3 ui-monospace,monospace';
    this.body.appendChild(status);

    // — Форма —
    this.section('ФОРМА');
    const shapes = document.createElement('div');
    shapes.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px';

    for (const s of EMBLEM_SHAPES) {
      shapes.appendChild(
        chip(EMBLEM_SHAPE_NAMES[s], this.emblem.shape === s, () => {
          this.emblem = { ...this.emblem, shape: s };
          this.preview.setEmblem(this.emblem);
          this.render();
        }),
      );
    }
    this.body.appendChild(shapes);

    // — Узор —
    this.section('УЗОР');
    const pats = document.createElement('div');
    pats.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px';

    for (const p of EMBLEM_PATTERNS) {
      pats.appendChild(
        chip(EMBLEM_PATTERN_NAMES[p], this.emblem.pattern === p, () => {
          this.emblem = { ...this.emblem, pattern: p };
          this.preview.setEmblem(this.emblem);
          this.render();
        }),
      );
    }
    this.body.appendChild(pats);

    // — Цвет и свечение —
    this.section('ЦВЕТ И СВЕЧЕНИЕ');
    this.body.appendChild(
      slider('Оттенок', 0, 360, 5, this.emblem.hue, (v) => `${v}°`, (v) => {
        this.emblem = { ...this.emblem, hue: v };
        this.preview.setEmblem(this.emblem);
      }),
    );
    this.body.appendChild(
      slider('Свечение', 15, 100, 5, this.emblem.glow, (v) => `${v}%`, (v) => {
        this.emblem = { ...this.emblem, glow: v };
        this.preview.setEmblem(this.emblem);
      }),
    );

    // — Сид —
    this.section('СИД');
    const seedRow = document.createElement('div');
    seedRow.style.cssText = 'display:flex;gap:6px;align-items:center;margin-bottom:10px';

    const seedInput = document.createElement('input');
    seedInput.type = 'number';
    seedInput.min = '1';
    seedInput.max = '9999';
    seedInput.value = String(this.emblem.seed);
    seedInput.style.cssText = [
      'flex:1', 'box-sizing:border-box', 'padding:8px 10px', 'border-radius:7px',
      'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(180,75,255,0.25)',
      'color:#B44BFF', 'font:700 10px/1 ui-monospace,monospace',
      'outline:none', 'text-align:right',
    ].join(';');
    seedInput.addEventListener('pointerdown', (e) => e.stopPropagation());
    seedInput.addEventListener('change', () => {
      const v = Number(seedInput.value);
      if (!Number.isFinite(v)) return;
      this.emblem = { ...this.emblem, seed: Math.max(1, Math.round(v)) };
      this.preview.setEmblem(this.emblem);
    });

    const rnd = document.createElement('button');
    rnd.textContent = 'СЛУЧАЙНЫЙ';
    rnd.style.cssText = [
      'padding:8px 11px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.6)', 'color:#00F3FF',
      'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    rnd.addEventListener('click', (e) => {
      e.stopPropagation();
      this.emblem = { ...this.emblem, seed: 1 + Math.floor(Math.random() * 9998) };
      this.preview.setEmblem(this.emblem);
      this.render();
    });

    seedRow.appendChild(seedInput);
    seedRow.appendChild(rnd);
    this.body.appendChild(seedRow);

    // — Действия —
    const save = document.createElement('button');
    save.textContent = 'СОХРАНИТЬ ЭМБЛЕМУ';
    save.style.cssText = [
      'width:100%', 'padding:12px', 'border-radius:9px', 'background:transparent',
      'border:1.5px solid rgba(180,75,255,0.8)', 'color:#B44BFF',
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    save.addEventListener('click', (e) => {
      e.stopPropagation();
      const msg = this.clan.saveEmblem(this.emblem);
      this.status = msg;
      this.render();
    });
    this.body.appendChild(save);

    const reset = document.createElement('button');
    reset.textContent = 'СБРОСИТЬ К ПРЕДУСТАНОВЛЕННОЙ';
    reset.style.cssText = [
      'width:100%', 'margin-top:7px', 'padding:10px', 'border-radius:9px',
      'background:transparent', 'border:1px solid rgba(191,239,245,0.2)',
      'color:rgba(191,239,245,0.6)',
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('click', (e) => {
      e.stopPropagation();
      this.emblem = normalizeEmblem({ seed: 1, shape: 'hex', pattern: 'rings', hue: 186, glow: 60 });
      this.preview.setEmblem(this.emblem);
      this.render();
    });
    this.body.appendChild(reset);

    const note = document.createElement('div');
    note.textContent =
      'Эмблема видна в шапке клана и в списке участников. Свечение по умолчанию 60%, минимум 15%.';
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private section(text: string): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'margin:10px 0 7px', 'color:rgba(180,75,255,0.75)',
      'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.18em',
    ].join(';');
    this.body.appendChild(el);
  }
}
