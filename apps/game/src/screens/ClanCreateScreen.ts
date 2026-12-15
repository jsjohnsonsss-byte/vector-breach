import {
  CLAN_NAME_MAX,
  CLAN_NAME_MIN,
  CLAN_TAG_MAX,
  CLAN_TAG_MIN,
  type ClanSystem,
} from '../clan/ClanSystem';
import {
  EMBLEM_PATTERNS,
  EMBLEM_PATTERN_NAMES,
  EMBLEM_SHAPES,
  EMBLEM_SHAPE_NAMES,
  EmblemCanvas,
  defaultEmblem,
  normalizeEmblem,
} from '../clan/EmblemCanvas';
import type { ClanEmblem } from '../clan/ClanTypes';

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
  row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:7px 0';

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
  val.style.cssText =
    'min-width:42px;text-align:right;color:#B44BFF;font:700 9px/1 ui-monospace,monospace';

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

/** Создание клана: название, тег и эмблема с живым предпросмотром. */
export class ClanCreateScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly clan: ClanSystem;
  private readonly onBack: () => void;
  private readonly onCreated: () => void;
  private readonly preview: EmblemCanvas;

  private name = '';
  private tag = '';
  private emblem: ClanEmblem = defaultEmblem();
  private status = '';

  constructor(host: HTMLElement, clan: ClanSystem, onBack: () => void, onCreated: () => void) {
    this.clan = clan;
    this.onBack = onBack;
    this.onCreated = onCreated;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:calc(12px + env(safe-area-inset-top)) 14px 10px',
      'border-bottom:1px solid rgba(180,75,255,0.2)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = 'НАЗАД';
    back.style.cssText = [
      'padding:8px 11px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      onBack();
    });

    const cap = document.createElement('div');
    cap.textContent = 'СОЗДАНИЕ КЛАНА';
    cap.style.cssText =
      'flex:1;font:700 12px/1 ui-monospace,monospace;letter-spacing:0.18em;color:#B44BFF';

    head.appendChild(back);
    head.appendChild(cap);

    const stage = document.createElement('div');
    stage.style.cssText =
      'display:flex;justify-content:center;padding:8px 0 4px;flex-shrink:0';

    this.preview = new EmblemCanvas(stage, 140);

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
      this.status = '';
      this.render();
    }
  }

  private render(): void {
    this.body.textContent = '';

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText =
      'min-height:12px;margin-bottom:8px;color:rgba(255,0,85,0.85);font:9px/1.3 ui-monospace,monospace';
    this.body.appendChild(status);

    // — Название и тег —
    this.section('НАЗВАНИЕ И ТЕГ');

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.placeholder = `название ${CLAN_NAME_MIN}–${CLAN_NAME_MAX}`;
    nameInput.value = this.name;
    nameInput.maxLength = CLAN_NAME_MAX;
    nameInput.style.cssText = this.inputStyle();
    nameInput.addEventListener('pointerdown', (e) => e.stopPropagation());
    nameInput.addEventListener('input', () => {
      this.name = nameInput.value;
    });
    this.body.appendChild(nameInput);

    const tagInput = document.createElement('input');
    tagInput.type = 'text';
    tagInput.placeholder = `тег ${CLAN_TAG_MIN}–${CLAN_TAG_MAX}`;
    tagInput.value = this.tag;
    tagInput.maxLength = CLAN_TAG_MAX;
    tagInput.style.cssText = this.inputStyle();
    tagInput.addEventListener('pointerdown', (e) => e.stopPropagation());
    tagInput.addEventListener('input', () => {
      this.tag = tagInput.value.toUpperCase();
    });
    this.body.appendChild(tagInput);

    // — Форма —
    this.section('ФОРМА');
    const shapes = document.createElement('div');
    shapes.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px';

    for (const s of EMBLEM_SHAPES) {
      shapes.appendChild(
        chip(EMBLEM_SHAPE_NAMES[s], this.emblem.shape === s, () => {
          this.emblem = normalizeEmblem({ ...this.emblem, shape: s });
          this.preview.setEmblem(this.emblem);
          this.render();
        }),
      );
    }
    this.body.appendChild(shapes);

    // — Узор —
    this.section('УЗОР');
    const pats = document.createElement('div');
    pats.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px';

    for (const p of EMBLEM_PATTERNS) {
      pats.appendChild(
        chip(EMBLEM_PATTERN_NAMES[p], this.emblem.pattern === p, () => {
          this.emblem = normalizeEmblem({ ...this.emblem, pattern: p });
          this.preview.setEmblem(this.emblem);
          this.render();
        }),
      );
    }
    this.body.appendChild(pats);

    // — Цвет, свечение, поворот, шипы —
    this.section('ЦВЕТ И ФОРМА');

    this.body.appendChild(
      slider('Оттенок', 0, 360, 5, this.emblem.hue, (v) => `${v}°`, (v) => {
        this.emblem = normalizeEmblem({ ...this.emblem, hue: v });
        this.preview.setEmblem(this.emblem);
      }),
    );

    this.body.appendChild(
      slider('Свечение', 15, 100, 5, this.emblem.glow, (v) => `${v}%`, (v) => {
        this.emblem = normalizeEmblem({ ...this.emblem, glow: v });
        this.preview.setEmblem(this.emblem);
      }),
    );

    this.body.appendChild(
      slider('Поворот', 0, 360, 15, this.emblem.rotation, (v) => `${v}°`, (v) => {
        this.emblem = normalizeEmblem({ ...this.emblem, rotation: v });
        this.preview.setEmblem(this.emblem);
      }),
    );

    this.body.appendChild(
      slider('Шипы', 0, 12, 1, this.emblem.spikes, (v) => `${v}`, (v) => {
        this.emblem = normalizeEmblem({ ...this.emblem, spikes: v });
        this.preview.setEmblem(this.emblem);
      }),
    );

    this.body.appendChild(
      slider('Кольца', 0, 6, 1, this.emblem.rings, (v) => `${v}`, (v) => {
        this.emblem = normalizeEmblem({ ...this.emblem, rings: v });
        this.preview.setEmblem(this.emblem);
      }),
    );

    // — Создать —
    const create = document.createElement('button');
    create.textContent = 'СОЗДАТЬ КЛАН';
    create.style.cssText = [
      'width:100%', 'margin-top:12px', 'padding:13px', 'border-radius:9px',
      'background:transparent', 'border:1.5px solid rgba(180,75,255,0.8)', 'color:#B44BFF',
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    create.addEventListener('click', (e) => {
      e.stopPropagation();
      const msg = this.clan.create(this.name, this.tag, this.emblem);

      if (msg.length > 0) {
        this.status = msg;
        this.render();
        return;
      }

      this.onCreated();
    });
    this.body.appendChild(create);

    const note = document.createElement('div');
    note.textContent =
      'Эмблему может менять только глава и заместитель. Все правки фиксируются в журнале клана.';
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private inputStyle(): string {
    return [
      'width:100%', 'box-sizing:border-box', 'padding:10px 12px',
      'margin-bottom:6px', 'border-radius:8px',
      'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(180,75,255,0.25)',
      'color:#BFEFF5', 'font:700 11px/1.2 ui-monospace,monospace',
      'outline:none', 'letter-spacing:0.06em',
    ].join(';');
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
