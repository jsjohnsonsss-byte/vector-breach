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
import { actionButton, card, panel, title } from './ui';

interface NpcItem {
  id: string;
  name: string;
}

function npcItems(): NpcItem[] {
  const out: NpcItem[] = [];

  for (const def of contentRegistry.npcList()) {
    out.push({ id: def.id, name: def.name });
  }

  if (out.length === 0) {
    for (const e of buildCodex()) {
      if (e.kind === 9) out.push({ id: e.id, name: e.name });
    }
  }

  return out;
}

function defaultCompression(mode: number): boolean {
  return mode !== 2 && mode !== 3 && mode !== 4 && mode !== 9;
}

function defaultCardPick(mode: number): boolean {
  return mode === 0 || mode === 1 || mode === 6 || mode === 7 || mode === 8;
}

function defaultRecharge(mode: number): boolean {
  return mode !== 4;
}

/**
 * Редактор режимов: 25 параметров карты, этапов, цели, спавна и правил.
 * Отдельное окно отвечает за список НПС, которым разрешено появляться.
 */
export class ModesEditor {
  private readonly root: HTMLDivElement;
  private mode = 0;
  private patch: ModeOverridePatch = {};
  private status = '';
  private statusOk = true;
  private dialogOpen = false;
  private limit = false;
  private draft: string[] = [];

  constructor() {
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    if (this.root.parentElement !== parent) parent.appendChild(this.root);
    this.patch = modeOverride(this.mode);
    this.render();
  }

  private say(text: string, ok: boolean): void {
    this.status = text;
    this.statusOk = ok;
  }

  private setField(key: keyof ModeOverridePatch, value: number): void {
    const next: ModeOverridePatch = { ...this.patch };
    (next as Record<string, unknown>)[String(key)] = value;
    this.patch = saveModeOverride(this.mode, next);
    this.say(`${String(key)} = ${value}`, true);
    this.render();
  }

  private setBool(key: keyof ModeOverridePatch, value: boolean): void {
    const next: ModeOverridePatch = { ...this.patch };
    (next as Record<string, unknown>)[String(key)] = value;
    this.patch = saveModeOverride(this.mode, next);
    this.say(`${String(key)} = ${value ? 'да' : 'нет'}`, true);
    this.render();
  }

  private clearField(key: keyof ModeOverridePatch): void {
    const next: ModeOverridePatch = { ...this.patch };
    delete (next as Record<string, unknown>)[String(key)];
    this.patch = saveModeOverride(this.mode, next);
    this.say(`${String(key)} сброшен`, true);
    this.render();
  }

  private numRow(
    label: string,
    key: keyof ModeOverridePatch,
    def: number,
    min: number,
    max: number,
    step: number,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const name = document.createElement('div');
    name.style.cssText = 'flex:1;min-width:0;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';
    name.textContent = label;

    const cur = this.patch[key];
    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.inputMode = 'decimal';
    input.value = typeof cur === 'number' ? String(cur) : '';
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
        this.clearField(key);
        return;
      }

      const v = Number(input.value);
      if (!Number.isFinite(v)) {
        this.render();
        return;
      }
      this.setField(key, v);
    });

    const reset = document.createElement('button');
    reset.textContent = '×';
    reset.title = 'сбросить к правилу';
    reset.style.cssText = [
      'width:24px', 'height:24px', 'border-radius:6px', 'background:transparent',
      'border:1px solid rgba(191,239,245,0.18)', 'color:rgba(191,239,245,0.5)',
      'font:700 11px/1 ui-monospace,monospace', 'cursor:pointer',
    ].join(';');
    reset.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clearField(key);
    });

    row.appendChild(name);
    row.appendChild(input);
    row.appendChild(reset);
    return row;
  }

  private toggleRow(
    label: string,
    key: keyof ModeOverridePatch,
    def: boolean,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const name = document.createElement('div');
    name.style.cssText = 'flex:1;min-width:0;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';
    name.textContent = label;

    const cur = this.patch[key];
    const value = cur === undefined ? def : cur === true;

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
      this.setBool(key, !value);
    });

    row.appendChild(name);
    row.appendChild(b);
    return row;
  }

  private section(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'margin:12px 0 6px', 'color:rgba(0,243,255,0.7)',
      'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.18em',
    ].join(';');
    return el;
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
        this.patch = modeOverride(this.mode);
        this.say('', true);
        this.render();
      });
      chips.appendChild(b);
    }
    this.root.appendChild(chips);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'min-height:12px', 'margin-bottom:6px',
      `color:${this.statusOk ? 'rgba(0,255,156,0.85)' : 'rgba(255,0,85,0.8)'}`,
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');
    this.root.appendChild(status);

    // — КАРТА —
    this.root.appendChild(this.section('КАРТА'));
    const mapCard = card();
    mapCard.appendChild(this.numRow('Ширина арены', 'arenaW', 1080, 480, 1440, 10));
    mapCard.appendChild(this.numRow('Высота арены', 'arenaH', 1920, 960, 2560, 10));
    mapCard.appendChild(this.toggleRow('Барьеры-плиты', 'plates', true));
    mapCard.appendChild(this.toggleRow('Ловушки', 'hazards', true));
    this.root.appendChild(mapCard);

    // — ЭТАПЫ И ПОБЕДА —
    this.root.appendChild(this.section('ЭТАПЫ И ПОБЕДА'));
    const stageCard = card();
    stageCard.appendChild(this.numRow('Секторов до победы', 'campaignSectors', defaultCampaignSectors(this.mode), 0, 100, 1));
    stageCard.appendChild(this.numRow('Босс каждый N-й сектор', 'bossEvery', defaultBossEvery(this.mode), 0, 20, 1));
    stageCard.appendChild(this.numRow('Секунд на сектор', 'sectorSeconds', defaultSectorSeconds(this.mode), 0, 600, 5));
    stageCard.appendChild(this.numRow('Секунд на босса', 'bossSectorSeconds', 90, 0, 600, 5));
    const note = document.createElement('div');
    note.textContent = '0 в «босс каждый» — боссов нет; 0 в «секторов до победы» — бесконечно.';
    note.style.cssText =
      'padding-top:6px;color:rgba(191,239,245,0.32);font:8px/1.4 ui-monospace,monospace';
    stageCard.appendChild(note);
    this.root.appendChild(stageCard);

    // — СЖАТИЕ АРЕНЫ —
    this.root.appendChild(this.section('СЖАТИЕ АРЕНЫ'));
    const compCard = card();
    compCard.appendChild(this.toggleRow('Стены сжимаются', 'compression', defaultCompression(this.mode)));
    compCard.appendChild(this.numRow('Скорость сжатия, ед/тик', 'compressionSpeed', 0.3, 0.05, 3, 0.05));
    this.root.appendChild(compCard);

    // — ЦЕЛЬ СЕКТОРА —
    this.root.appendChild(this.section('ЦЕЛЬ СЕКТОРА'));
    const targetCard = card();
    targetCard.appendChild(this.numRow('База цели', 'targetBase', contentRegistry.targetBaseFor(this.mode), 0, 9999, 1));
    targetCard.appendChild(this.numRow('Прирост за сектор', 'targetStep', contentRegistry.targetStepFor(this.mode), 0, 100, 1));
    this.root.appendChild(targetCard);

    // — ИГРОК И ПРАВИЛА —
    this.root.appendChild(this.section('ИГРОК И ПРАВИЛА'));
    const playerCard = card();
    playerCard.appendChild(this.numRow('Зарядов рывка', 'charges', contentRegistry.chargesFor(this.mode), 1, 12, 1));
    playerCard.appendChild(this.toggleRow('Восстановление зарядов', 'recharge', defaultRecharge(this.mode)));
    playerCard.appendChild(this.toggleRow('Бессмертие', 'invincible', this.mode === 9));
    playerCard.appendChild(this.toggleRow('Карты между секторами', 'cardPick', defaultCardPick(this.mode)));
    playerCard.appendChild(this.numRow('Терминал каждый N-й сектор', 'terminalEvery', 0, 0, 50, 1));
    this.root.appendChild(playerCard);

    // — СПАВН —
    this.root.appendChild(this.section('СПАВН'));
    const spawnCard = card();
    spawnCard.appendChild(this.numRow('Врагов в волне', 'waveSize', contentRegistry.waveSizeFor(this.mode), 1, 12, 1));
    spawnCard.appendChild(this.numRow('Лимит живых', 'maxAlive', contentRegistry.maxAliveFor(this.mode), 1, 24, 1));
    spawnCard.appendChild(this.numRow('Интервал между волнами', 'spawnInterval', contentRegistry.spawnIntervalFor(this.mode), 10, 600, 5));
    spawnCard.appendChild(this.numRow('Здоровье врагов, %', 'hpMul', 100, 10, 1000, 10));
    spawnCard.appendChild(this.numRow('Скорость врагов, %', 'speedMul', 100, 10, 400, 10));
    spawnCard.appendChild(this.numRow('Кэш, %', 'cashMul', 100, 0, 1000, 10));
    spawnCard.appendChild(this.numRow('Шанс НПС, %', 'npcChance', 24, 0, 100, 1));
    this.root.appendChild(spawnCard);

    // — НПС —
    this.root.appendChild(this.section('НПС'));
    const npcCard = card();
    npcCard.appendChild(title(this.npcSummary(), '#B44BFF'));
    npcCard.appendChild(
      actionButton('НАСТРОИТЬ СПИСОК НПС', () => this.openDialog(), true),
    );
    this.root.appendChild(npcCard);

    // — Сброс —
    const resetRow = document.createElement('div');
    resetRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:12px';
    resetRow.appendChild(
      actionButton('СБРОСИТЬ ПРАВКИ РЕЖИМА', () => {
        resetModeOverride(this.mode);
        this.patch = modeOverride(this.mode);
        this.say('режим возвращён к правилу', true);
        this.render();
      }),
    );
    resetRow.appendChild(
      actionButton('СБРОСИТЬ ВСЕ РЕЖИМЫ', () => {
        resetAllModeOverrides();
        this.patch = modeOverride(this.mode);
        this.say('все режимы возвращены к правилам', true);
        this.render();
      }, true),
    );
    this.root.appendChild(resetRow);

    if (this.dialogOpen) this.root.appendChild(this.buildDialog());
  }

  private npcSummary(): string {
    const list = this.patch.npcAllowed;
    if (list === undefined) return 'НПС: разрешены все, подходящие по сектору';
    if (list.length === 0) return 'НПС: никто не появляется';
    return `НПС: выбрано ${list.length} из ${npcItems().length}`;
  }

  private openDialog(): void {
    this.limit = this.patch.npcAllowed !== undefined;
    this.draft = this.patch.npcAllowed !== undefined ? this.patch.npcAllowed.slice() : [];
    this.dialogOpen = true;
    this.render();
  }

  private applyDialog(): void {
    const next: ModeOverridePatch = { ...this.patch };

    if (this.limit) (next as Record<string, unknown>)['npcAllowed'] = this.draft.slice();
    else delete (next as Record<string, unknown>)['npcAllowed'];

    this.patch = saveModeOverride(this.mode, next);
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
      this.applyDialog();
      this.dialogOpen = false;
      this.say('список НПС сохранён', true);
      this.render();
    });

    head.appendChild(cap);
    head.appendChild(done);
    over.appendChild(head);

    const switchBtn = document.createElement('button');
    switchBtn.textContent = this.limit ? 'ОГРАНИЧИТЬ СПИСОК: ВКЛ' : 'ОГРАНИЧИТЬ СПИСОК: ВЫКЛ';
    switchBtn.style.cssText = [
      'width:100%', 'padding:10px', 'border-radius:8px', 'cursor:pointer',
      'background:transparent',
      `border:1px solid ${this.limit ? 'rgba(180,75,255,0.75)' : 'rgba(191,239,245,0.2)'}`,
      `color:${this.limit ? '#B44BFF' : 'rgba(191,239,245,0.55)'}`,
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
    ].join(';');
    switchBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.limit = !this.limit;
      if (this.limit && this.draft.length === 0) {
        for (const it of npcItems()) this.draft.push(it.id);
      }
      this.render();
    });
    over.appendChild(switchBtn);

    const hint = document.createElement('div');
    hint.textContent = this.limit
      ? 'Появляются только отмеченные. Пустой список — НПС не спавнятся.'
      : 'Выключено — разрешены все НПС, подходящие по сектору.';
    hint.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.35);font:8px/1.4 ui-monospace,monospace';
    over.appendChild(hint);

    const list = document.createElement('div');
    list.style.cssText = 'flex:1;overflow-y:auto;margin-top:10px;';

    const items = npcItems();

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'список НПС пуст';
      empty.style.cssText = 'color:rgba(191,239,245,0.3);font:10px/1.5 ui-monospace,monospace';
      list.appendChild(empty);
    }

    for (const it of items) {
      const on = this.draft.indexOf(it.id) >= 0;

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
      nm.textContent = it.name;
      nm.style.cssText = [
        `color:${on ? '#B44BFF' : 'rgba(191,239,245,0.65)'}`,
        'font:700 9px/1.3 ui-monospace,monospace;letter-spacing:0.05em',
      ].join(';');

      const id = document.createElement('div');
      id.textContent = it.id;
      id.style.cssText =
        'margin-top:2px;color:rgba(191,239,245,0.3);font:7px/1.2 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(id);

      row.appendChild(mark);
      row.appendChild(info);
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.limit) return;

        const idx = this.draft.indexOf(it.id);
        if (idx >= 0) this.draft.splice(idx, 1);
        else this.draft.push(it.id);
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
      this.draft = npcItems().map((x) => x.id);
      this.render();
    });

    const none = document.createElement('button');
    none.textContent = 'НИКТО';
    none.style.cssText =
      'flex:1;padding:9px;border-radius:7px;background:transparent;border:1px solid rgba(255,0,85,0.5);color:#FF0055;font:700 9px/1 ui-monospace,monospace;cursor:pointer';
    none.addEventListener('click', (e) => {
      e.stopPropagation();
      this.limit = true;
      this.draft = [];
      this.render();
    });

    tools.appendChild(all);
    tools.appendChild(none);
    over.appendChild(tools);

    return over;
  }
}
