import {
  MODE_ADMIN_LIST,
  buildCodex,
  contentRegistry,
  defaultBossEvery,
  defaultCampaignSectors,
  defaultSectorSeconds,
  modeOverride,
  resetAllModeOverrides,
  resetModeOverride,
  saveModeOverride,
  type ModeOverridePatch,
} from '@vb/sim';
import { actionButton, card, title } from './ui';

type FieldKind = 'num' | 'bool';

interface FieldDef {
  key: keyof ModeOverridePatch;
  label: string;
  kind: FieldKind;
  min: number;
  max: number;
  step: number;
  def: (mode: number) => number;
}

const FIELDS: FieldDef[] = [
  { key: 'arenaW', label: 'Ширина арены', kind: 'num', min: 480, max: 1440, step: 10, def: () => 1080 },
  { key: 'arenaH', label: 'Высота арены', kind: 'num', min: 960, max: 2560, step: 10, def: () => 1920 },
  { key: 'plates', label: 'Барьеры-плиты', kind: 'bool', min: 0, max: 1, step: 1, def: () => 1 },
  { key: 'hazards', label: 'Ловушки', kind: 'bool', min: 0, max: 1, step: 1, def: () => 1 },
  { key: 'campaignSectors', label: 'Секторов до победы', kind: 'num', min: 0, max: 100, step: 1, def: defaultCampaignSectors },
  { key: 'bossEvery', label: 'Босс каждый N-й', kind: 'num', min: 0, max: 20, step: 1, def: defaultBossEvery },
  { key: 'sectorSeconds', label: 'Секунд на сектор', kind: 'num', min: 0, max: 600, step: 5, def: defaultSectorSeconds },
  { key: 'bossSectorSeconds', label: 'Секунд на босса', kind: 'num', min: 0, max: 600, step: 5, def: () => 90 },
  { key: 'compression', label: 'Стены сжимаются', kind: 'bool', min: 0, max: 1, step: 1, def: (m) => (m === 2 || m === 3 || m === 4 || m === 9 ? 0 : 1) },
  { key: 'compressionSpeed', label: 'Скорость сжатия', kind: 'num', min: 0.05, max: 3, step: 0.05, def: () => 0.3 },
  { key: 'targetBase', label: 'База цели', kind: 'num', min: 0, max: 9999, step: 1, def: () => contentRegistry.targetBaseFor(0) },
  { key: 'targetStep', label: 'Прирост за сектор', kind: 'num', min: 0, max: 100, step: 1, def: () => contentRegistry.targetStepFor(0) },
  { key: 'charges', label: 'Зарядов рывка', kind: 'num', min: 1, max: 12, step: 1, def: () => 3 },
  { key: 'recharge', label: 'Восстановление зарядов', kind: 'bool', min: 0, max: 1, step: 1, def: (m) => (m === 4 ? 0 : 1) },
  { key: 'invincible', label: 'Бессмертие', kind: 'bool', min: 0, max: 1, step: 1, def: (m) => (m === 9 ? 1 : 0) },
  { key: 'cardPick', label: 'Карты между секторами', kind: 'bool', min: 0, max: 1, step: 1, def: (m) => (m === 0 || m === 1 || m === 6 || m === 7 || m === 8 ? 1 : 0) },
  { key: 'terminalEvery', label: 'Терминал каждый N-й', kind: 'num', min: 0, max: 50, step: 1, def: () => 0 },
  { key: 'waveSize', label: 'Врагов в волне', kind: 'num', min: 1, max: 12, step: 1, def: () => 3 },
  { key: 'maxAlive', label: 'Лимит живых', kind: 'num', min: 1, max: 24, step: 1, def: () => 5 },
  { key: 'spawnInterval', label: 'Интервал волн', kind: 'num', min: 10, max: 600, step: 5, def: () => 90 },
  { key: 'hpMul', label: 'Здоровье врагов, %', kind: 'num', min: 10, max: 1000, step: 10, def: () => 100 },
  { key: 'speedMul', label: 'Скорость врагов, %', kind: 'num', min: 10, max: 400, step: 10, def: () => 100 },
  { key: 'cashMul', label: 'Кэш, %', kind: 'num', min: 0, max: 1000, step: 10, def: () => 100 },
  { key: 'npcChance', label: 'Шанс НПС, %', kind: 'num', min: 0, max: 100, step: 1, def: () => 24 },
];

function npcNames(): string[] {
  const out: string[] = [];

  for (const def of contentRegistry.npcList()) out.push(def.name);
  if (out.length > 0) return out;

  for (const e of buildCodex()) if (e.kind === 9) out.push(e.name);
  return out;
}

/**
 * Режимы: черновик правок и явная кнопка «ПРИМЕНИТЬ». Пока кнопка не
 * нажата, игра работает по старым значениям. Список НПС — отдельным
 * окном, чтобы не захламлять форму.
 */
export class ModesEditor {
  private readonly root: HTMLDivElement;
  private mode = 0;
  private saved: ModeOverridePatch = {};
  private draft: ModeOverridePatch = {};
  private status = '';
  private statusOk = true;
  private dialogOpen = false;
  private limit = false;
  private picked: string[] = [];

  constructor() {
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    if (this.root.parentElement !== parent) parent.appendChild(this.root);
    this.load();
    this.render();
  }

  private load(): void {
    this.saved = modeOverride(this.mode);
    this.draft = { ...this.saved };
    this.limit = this.saved.npcAllowed !== undefined;
    this.picked = this.saved.npcAllowed !== undefined ? this.saved.npcAllowed.slice() : [];
  }

  private dirty(): boolean {
    return JSON.stringify(this.saved) !== JSON.stringify(this.draft);
  }

  private say(text: string, ok: boolean): void {
    this.status = text;
    this.statusOk = ok;
  }

  private setNum(key: keyof ModeOverridePatch, v: number): void {
    (this.draft as Record<string, unknown>)[String(key)] = v;
    this.render();
  }

  private setBool(key: keyof ModeOverridePatch, v: boolean): void {
    (this.draft as Record<string, unknown>)[String(key)] = v;
    this.render();
  }

  private clearField(key: keyof ModeOverridePatch): void {
    delete (this.draft as Record<string, unknown>)[String(key)];
    this.render();
  }

  private render(): void {
    this.root.textContent = '';

    // — Выбор режима —
    const chips = document.createElement('div');
    chips.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px';

    for (const m of MODE_ADMIN_LIST) {
      const active = m.id === this.mode;
      const b = document.createElement('button');
      b.textContent = m.name;
      b.style.cssText = [
        'flex:1 0 30%', 'padding:7px 4px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${active ? 'rgba(0,243,255,0.8)' : 'rgba(0,243,255,0.18)'}`,
        `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.55)'}`,
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.mode = m.id;
        this.status = '';
        this.load();
        this.render();
      });
      chips.appendChild(b);
    }
    this.root.appendChild(chips);

    // — Статус и признак несохранённых правок —
    const bar = document.createElement('div');
    bar.style.cssText = [
      'display:flex', 'align-items:center', 'gap:8px', 'margin-bottom:8px',
      'padding:8px 10px', 'border-radius:8px',
      `border:1px solid ${this.dirty() ? 'rgba(255,179,0,0.5)' : 'rgba(0,243,255,0.14)'}`,
      `background:${this.dirty() ? 'rgba(30,20,0,0.5)' : 'rgba(0,0,0,0.3)'}`,
      'font:9px/1.3 ui-monospace,monospace',
    ].join(';');

    const state = document.createElement('div');
    state.textContent = this.dirty() ? 'ЕСТЬ НЕСОХРАНЁННЫЕ ПРАВКИ' : 'ПРАВКИ ПРИМЕНЕНЫ';
    state.style.cssText = [
      'flex:1',
      `color:${this.dirty() ? '#FFB300' : 'rgba(0,191,120,0.8)'}`,
      'font-weight:700', 'letter-spacing:0.06em',
    ].join(';');

    bar.appendChild(state);
    this.root.appendChild(bar);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'min-height:12px', 'margin-bottom:6px',
      `color:${this.statusOk ? 'rgba(0,255,156,0.85)' : 'rgba(255,0,85,0.8)'}`,
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');
    this.root.appendChild(status);

    // — Поля —
    const form = card();

    for (const f of FIELDS) {
      const cur = this.draft[f.key];
      const def = f.def(this.mode);

      if (f.kind === 'bool') {
        const value = cur === undefined ? def === 1 : cur === true;
        form.appendChild(this.boolRow(f.label, value, () => this.setBool(f.key, !value), () => this.clearField(f.key)));
        continue;
      }

      const value = typeof cur === 'number' ? cur : null;
      form.appendChild(
        this.numRow(
          f.label,
          value,
          def,
          f.min,
          f.max,
          f.step,
          (v) => this.setNum(f.key, v),
          () => this.clearField(f.key),
        ),
      );
    }

    this.root.appendChild(form);

    // — НПС —
    const npcCard = card();
    npcCard.appendChild(title(this.npcSummary(), '#B44BFF'));
    npcCard.appendChild(
      actionButton('НАСТРОИТЬ СПИСОК НПС', () => {
        this.dialogOpen = true;
        this.render();
      }, true),
    );
    this.root.appendChild(npcCard);

    // — Кнопки —
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:12px';

    actions.appendChild(
      actionButton('ПРИМЕНИТЬ ИЗМЕНЕНИЯ', () => {
        const next: ModeOverridePatch = { ...this.draft };

        if (this.limit) (next as Record<string, unknown>)['npcAllowed'] = this.picked.slice();
        else delete (next as Record<string, unknown>)['npcAllowed'];

        this.saved = saveModeOverride(this.mode, next);
        this.draft = { ...this.saved };
        this.say('изменения применены к игре', true);
        this.render();
      }, true),
    );

    actions.appendChild(
      actionButton('ОТМЕНИТЬ ПРАВКИ', () => {
        this.load();
        this.say('черновик сброшен', true);
        this.render();
      }),
    );

    actions.appendChild(
      actionButton('СБРОСИТЬ РЕЖИМ', () => {
        resetModeOverride(this.mode);
        this.load();
        this.say('режим возвращён к правилу', true);
        this.render();
      }),
    );

    actions.appendChild(
      actionButton('СБРОСИТЬ ВСЕ', () => {
        resetAllModeOverrides();
        this.load();
        this.say('все режимы возвращены к правилам', true);
        this.render();
      }),
    );

    this.root.appendChild(actions);

    if (this.dialogOpen) this.root.appendChild(this.buildDialog());
  }

  private npcSummary(): string {
    if (!this.limit) return `НПС: разрешены все (${npcNames().length})`;
    if (this.picked.length === 0) return 'НПС: никто не появляется';
    return `НПС: выбрано ${this.picked.length} из ${npcNames().length}`;
  }

  private numRow(
    label: string,
    value: number | null,
    def: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
    onReset: () => void,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const name = document.createElement('div');
    name.textContent = label;
    name.style.cssText = 'flex:1;min-width:0;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';

    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.inputMode = 'decimal';
    input.value = value === null ? '' : String(value);
    input.placeholder = String(def);
    input.style.cssText = [
      'width:86px', 'box-sizing:border-box', 'padding:6px 8px', 'border-radius:6px',
      'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(0,243,255,0.25)',
      'color:#00F3FF', 'font:700 10px/1 ui-monospace,monospace',
      'outline:none', 'text-align:right',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('change', () => {
      if (input.value.trim().length === 0) {
        onReset();
        return;
      }

      const v = Number(input.value);
      if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    });

    const reset = document.createElement('button');
    reset.textContent = '×';
    reset.title = 'вернуть значение правила';
    reset.style.cssText = [
      'width:24px', 'height:24px', 'border-radius:6px', 'background:transparent',
      'border:1px solid rgba(191,239,245,0.18)', 'color:rgba(191,239,245,0.5)',
      'font:700 11px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('click', (e) => {
      e.stopPropagation();
      onReset();
    });

    row.appendChild(name);
    row.appendChild(input);
    row.appendChild(reset);
    return row;
  }

  private boolRow(
    label: string,
    value: boolean,
    onFlip: () => void,
    onReset: () => void,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const name = document.createElement('div');
    name.textContent = label;
    name.style.cssText = 'flex:1;min-width:0;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';

    const b = document.createElement('button');
    b.textContent = value ? 'ВКЛ' : 'ВЫКЛ';
    b.style.cssText = [
      'min-width:56px', 'padding:6px 9px', 'border-radius:6px', 'cursor:pointer',
      'background:transparent',
      `border:1px solid ${value ? 'rgba(0,243,255,0.75)' : 'rgba(191,239,245,0.2)'}`,
      `color:${value ? '#00F3FF' : 'rgba(191,239,245,0.5)'}`,
      'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
    ].join(';');
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onFlip();
    });

    const reset = document.createElement('button');
    reset.textContent = '×';
    reset.title = 'вернуть значение правила';
    reset.style.cssText = [
      'width:24px', 'height:24px', 'border-radius:6px', 'background:transparent',
      'border:1px solid rgba(191,239,245,0.18)', 'color:rgba(191,239,245,0.5)',
      'font:700 11px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('click', (e) => {
      e.stopPropagation();
      onReset();
    });

    row.appendChild(name);
    row.appendChild(b);
    row.appendChild(reset);
    return row;
  }

  private buildDialog(): HTMLDivElement {
    const over = document.createElement('div');
    over.style.cssText = [
      'position:fixed', 'inset:0', 'display:flex', 'flex-direction:column',
      'padding:calc(14px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom))',
      'box-sizing:border-box', 'background:rgba(4,6,10,0.97)', 'z-index:9996',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:10px;margin-bottom:10px';

    const cap = document.createElement('div');
    cap.textContent = 'НПС В РЕЖИМЕ';
    cap.style.cssText = 'flex:1;font:700 12px/1 ui-monospace,monospace;letter-spacing:0.18em;color:#B44BFF';

    const done = document.createElement('button');
    done.textContent = 'ГОТОВО';
    done.style.cssText = [
      'padding:8px 12px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.6)', 'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    done.addEventListener('click', (e) => {
      e.stopPropagation();
      this.dialogOpen = false;
      this.say('список НПС обновлён в черновике — нажми «ПРИМЕНИТЬ»', true);
      this.render();
    });

    head.appendChild(cap);
    head.appendChild(done);
    over.appendChild(head);

    const toggle = document.createElement('button');
    toggle.textContent = this.limit ? 'ОГРАНИЧИТЬ СПИСОК: ВКЛ' : 'ОГРАНИЧИТЬ СПИСОК: ВЫКЛ';
    toggle.style.cssText = [
      'width:100%', 'padding:10px', 'border-radius:8px', 'cursor:pointer',
      'background:transparent',
      `border:1px solid ${this.limit ? 'rgba(180,75,255,0.75)' : 'rgba(191,239,245,0.2)'}`,
      `color:${this.limit ? '#B44BFF' : 'rgba(191,239,245,0.55)'}`,
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
    ].join(';');
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      this.limit = !this.limit;

      if (this.limit && this.picked.length === 0) {
        for (const def of contentRegistry.npcList()) this.picked.push(def.id);
      }

      this.render();
    });
    over.appendChild(toggle);

    const hint = document.createElement('div');
    hint.textContent = this.limit
      ? 'Появляются только отмеченные. Пустой список — НПС не спавнятся.'
      : 'Выключено — разрешены все НПС, подходящие по сектору.';
    hint.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.35);font:8px/1.4 ui-monospace,monospace';
    over.appendChild(hint);

    const list = document.createElement('div');
    list.style.cssText = 'flex:1;overflow-y:auto;margin-top:10px;';

    const npcs = contentRegistry.npcList();

    if (npcs.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'список НПС пуст';
      empty.style.cssText = 'color:rgba(191,239,245,0.3);font:10px/1.5 ui-monospace,monospace';
      list.appendChild(empty);
    }

    for (const def of npcs) {
      const on = this.picked.indexOf(def.id) >= 0;

      const row = document.createElement('button');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:9px', 'width:100%',
        'padding:8px 10px', 'margin-bottom:4px', 'border-radius:7px',
        'background:transparent', 'cursor:pointer', 'text-align:left',
        `border:1px solid ${on && this.limit ? 'rgba(180,75,255,0.65)' : 'rgba(191,239,245,0.1)'}`,
        this.limit ? '' : 'opacity:0.45',
      ].join(';');

      const mark = document.createElement('div');
      mark.textContent = on ? '◆' : '◇';
      mark.style.cssText = [
        'min-width:14px',
        `color:${on ? '#B44BFF' : 'rgba(191,239,245,0.35)'}`,
        'font:700 10px/1 ui-monospace,monospace',
      ].join(';');

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = def.name;
      nm.style.cssText = [
        `color:${on ? '#B44BFF' : 'rgba(191,239,245,0.65)'}`,
        'font:700 9px/1.3 ui-monospace,monospace;letter-spacing:0.05em',
      ].join(';');

      const meta = document.createElement('div');
      meta.textContent = `${def.id} · сектора ${def.minSector}–${def.maxSector}`;
      meta.style.cssText =
        'margin-top:2px;color:rgba(191,239,245,0.3);font:7px/1.2 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(meta);

      row.appendChild(mark);
      row.appendChild(info);
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.limit) return;

        const idx = this.picked.indexOf(def.id);
        if (idx >= 0) this.picked.splice(idx, 1);
        else this.picked.push(def.id);
        this.render();
      });

      list.appendChild(row);
    }

    over.appendChild(list);

    const tools = document.createElement('div');
    tools.style.cssText = 'display:flex;gap:6px;margin-top:10px';

    const all = document.createElement('button');
    all.textContent = 'ВСЕ';
    all.style.cssText =
      'flex:1;padding:9px;border-radius:7px;background:transparent;border:1px solid rgba(0,243,255,0.4);color:#00F3FF;font:700 9px/1 ui-monospace,monospace;cursor:pointer';
    all.addEventListener('click', (e) => {
      e.stopPropagation();
      this.limit = true;
      this.picked = contentRegistry.npcList().map((x) => x.id);
      this.render();
    });

    const none = document.createElement('button');
    none.textContent = 'НИКТО';
    none.style.cssText =
      'flex:1;padding:9px;border-radius:7px;background:transparent;border:1px solid rgba(255,0,85,0.5);color:#FF0055;font:700 9px/1 ui-monospace,monospace;cursor:pointer';
    none.addEventListener('click', (e) => {
      e.stopPropagation();
      this.limit = true;
      this.picked = [];
      this.render();
    });

    tools.appendChild(all);
    tools.appendChild(none);
    over.appendChild(tools);

    return over;
  }
}
