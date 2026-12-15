import { contentRegistry, type EnemyStats, type NpcBlock } from '@vb/sim';
import { actionButton, card, panel } from './ui';

const BLOCK_LIST: Array<{ type: number; name: string }> = [
  { type: 0, name: 'ПОГОНЯ' },
  { type: 1, name: 'ТАРАН' },
  { type: 2, name: 'ВЫСТРЕЛ' },
  { type: 3, name: 'ОРБИТА' },
  { type: 4, name: 'ЩИТ' },
  { type: 5, name: 'ТЕЛЕПОРТ' },
  { type: 6, name: 'ПРИЗЫВ' },
  { type: 7, name: 'ГРАВИТАЦИЯ' },
];

const COLOR_PRESETS = [
  0xff0055, 0xb44bff, 0xff7700, 0x00f3ff,
  0x8a2bff, 0xff2e6a, 0x9fe8ff, 0x00ff9c,
];

const PRESETS: Array<{ name: string; blocks: number[]; hp: number; cost: number }> = [
  { name: 'ПРОСТОЙ', blocks: [0], hp: 110, cost: 28 },
  { name: 'ТАРАННЫЙ', blocks: [1], hp: 140, cost: 40 },
  { name: 'СТРЕЛОК', blocks: [2], hp: 130, cost: 38 },
  { name: 'ЩИТОВИК', blocks: [4], hp: 210, cost: 55 },
  { name: 'ГРАВИТОН', blocks: [7], hp: 170, cost: 55 },
  { name: 'ПРИЗЫВАТЕЛЬ', blocks: [6], hp: 160, cost: 58 },
  { name: 'ГИБРИД', blocks: [2, 3], hp: 190, cost: 70 },
  { name: 'БОСС', blocks: [4, 3, 2], hp: 900, cost: 0 },
];

interface Draft {
  id: string;
  name: string;
  boss: boolean;
  hp: number;
  radius: number;
  cost: number;
  cash: number;
  color: number;
  from: number;
  to: number;
  blocks: number[];
  lore: string;
}

function emptyDraft(): Draft {
  return {
    id: '',
    name: '',
    boss: false,
    hp: 140,
    radius: 22,
    cost: 40,
    cash: 20,
    color: 0xc85cff,
    from: 1,
    to: 12,
    blocks: [0],
    lore: '',
  };
}

function toStats(d: Draft): EnemyStats {
  const blocks: NpcBlock[] = d.blocks.map((type) => ({
    type,
    dur: type === 1 ? 180 : 240,
    power: type === 2 ? 520 : type === 1 ? 380 : 300,
    count: type === 6 ? 2 : 1,
  }));

  return {
    id: d.id.length > 0 ? d.id : `forge_${Date.now().toString(36)}`,
    kind: d.boss ? 7 : 9,
    name: d.name.trim().length > 0 ? d.name.trim() : 'БЕЗ ИМЕНИ',
    radius: d.radius,
    hp: d.hp,
    cash: d.cash,
    cost: d.cost,
    sides: d.boss ? 6 : 3 + (d.blocks.length % 4),
    spin: d.boss ? 110 : 180,
    color: d.color,
    minSector: d.from,
    maxSector: Math.max(d.from, d.to),
    every: 0,
    priority: d.boss ? 5 : 60,
    enabled: true,
    blocks,
    boss: d.boss,
    lore: d.lore.trim().length > 0 ? d.lore.trim() : 'Собран в мастерской решётки.',
  };
}

function fromStats(e: EnemyStats): Draft {
  return {
    id: e.id,
    name: e.name,
    boss: e.boss,
    hp: e.hp,
    radius: e.radius,
    cost: e.cost,
    cash: e.cash,
    color: e.color,
    from: e.minSector,
    to: e.maxSector,
    blocks: e.blocks.map((b) => b.type),
    lore: e.lore,
  };
}

function hexLabel(c: number): string {
  return `#${c.toString(16).padStart(6, '0').toUpperCase()}`;
}

/**
 * Мастерская НПС и боссов: пресеты, блоки поведения, цвет контура,
 * диапазон секторов, описание для кодекса. «ПРИМЕНИТЬ» пишет в реестр
 * и в локальные правки — противник появляется в игре сразу.
 */
export class NpcForgeEditor {
  private readonly root: HTMLDivElement;
  private draft: Draft = emptyDraft();
  private status = '';
  private statusOk = true;

  constructor() {
    this.root = document.createElement('div');
  }

  mount(parent: HTMLElement): void {
    if (this.root.parentElement !== parent) parent.appendChild(this.root);
    this.render();
  }

  private say(text: string, ok: boolean): void {
    this.status = text;
    this.statusOk = ok;
  }

  private render(): void {
    this.root.textContent = '';

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'min-height:12px', 'margin-bottom:8px',
      `color:${this.statusOk ? 'rgba(0,255,156,0.85)' : 'rgba(255,0,85,0.8)'}`,
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');
    this.root.appendChild(status);

    this.root.appendChild(panel('МАСТЕРСКАЯ'));
    const form = card();

    form.appendChild(this.textRow('Имя', this.draft.name, (v) => { this.draft.name = v; }));
    form.appendChild(this.textRow('Описание для кодекса', this.draft.lore, (v) => { this.draft.lore = v; }));
    form.appendChild(this.numRow('HP', this.draft.hp, 10, 20000, 10, (v) => { this.draft.hp = v; }));
    form.appendChild(this.numRow('Радиус', this.draft.radius, 8, 80, 1, (v) => { this.draft.radius = v; }));
    form.appendChild(this.numRow('Стоимость в бюджете', this.draft.cost, 0, 300, 1, (v) => { this.draft.cost = v; }));
    form.appendChild(this.numRow('Кэш за убийство', this.draft.cash, 0, 500, 1, (v) => { this.draft.cash = v; }));
    form.appendChild(this.numRow('Сектор с', this.draft.from, 1, 30, 1, (v) => { this.draft.from = v; }));
    form.appendChild(this.numRow('Сектор по', this.draft.to, 1, 30, 1, (v) => { this.draft.to = v; }));

    // — Цвет —
    const colorRow = document.createElement('div');
    colorRow.style.cssText = 'padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const colorCap = document.createElement('div');
    colorCap.textContent = `Цвет контура · ${hexLabel(this.draft.color)}`;
    colorCap.style.cssText = 'color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';

    const swatches = document.createElement('div');
    swatches.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;margin-top:6px';

    for (const c of COLOR_PRESETS) {
      const css = `#${c.toString(16).padStart(6, '0')}`;
      const active = c === this.draft.color;

      const b = document.createElement('button');
      b.style.cssText = [
        'width:26px', 'height:26px', 'border-radius:6px', 'cursor:pointer',
        `background:${css}`, `box-shadow:0 0 8px ${css}`,
        `border:1px solid ${active ? '#fff' : 'rgba(0,0,0,0.4)'}`,
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.draft.color = c;
        this.render();
      });
      swatches.appendChild(b);
    }

    colorRow.appendChild(colorCap);
    colorRow.appendChild(swatches);
    form.appendChild(colorRow);

    // — Босс —
    const bossRow = document.createElement('div');
    bossRow.style.cssText = 'display:flex;align-items:center;gap:8px;padding:7px 0';

    const bossName = document.createElement('div');
    bossName.textContent = 'Это босс';
    bossName.style.cssText = 'flex:1;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';

    const bossBtn = document.createElement('button');
    bossBtn.textContent = this.draft.boss ? 'ДА' : 'НЕТ';
    bossBtn.style.cssText = [
      'min-width:56px', 'padding:6px 9px', 'border-radius:6px', 'cursor:pointer',
      'background:transparent',
      `border:1px solid ${this.draft.boss ? 'rgba(255,0,85,0.75)' : 'rgba(191,239,245,0.2)'}`,
      `color:${this.draft.boss ? '#FF0055' : 'rgba(191,239,245,0.5)'}`,
      'font:700 8px/1 ui-monospace,monospace',
    ].join(';');
    bossBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.draft.boss = !this.draft.boss;
      this.render();
    });

    bossRow.appendChild(bossName);
    bossRow.appendChild(bossBtn);
    form.appendChild(bossRow);

    this.root.appendChild(form);

    // — Пресеты —
    this.root.appendChild(panel('ПРЕСЕТЫ'));
    const presets = card();
    const grid = document.createElement('div');
    grid.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap';

    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.textContent = p.name;
      b.style.cssText = [
        'flex:1 0 30%', 'padding:8px 4px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent', 'border:1px solid rgba(0,243,255,0.25)',
        'color:rgba(191,239,245,0.65)',
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.05em',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.draft.blocks = p.blocks.slice();
        this.draft.hp = p.hp;
        this.draft.cost = p.cost;
        this.draft.boss = p.name === 'БОСС';
        this.render();
      });
      grid.appendChild(b);
    }

    presets.appendChild(grid);
    this.root.appendChild(presets);

    // — Блоки поведения —
    this.root.appendChild(panel('БЛОКИ ПОВЕДЕНИЯ'));
    const blocks = card();
    const blockGrid = document.createElement('div');
    blockGrid.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap';

    for (const bl of BLOCK_LIST) {
      const on = this.draft.blocks.indexOf(bl.type) >= 0;
      const b = document.createElement('button');
      b.textContent = bl.name;
      b.style.cssText = [
        'flex:1 0 30%', 'padding:8px 4px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${on ? 'rgba(180,75,255,0.8)' : 'rgba(191,239,245,0.16)'}`,
        `color:${on ? '#B44BFF' : 'rgba(191,239,245,0.5)'}`,
        'font:700 8px/1 ui-monospace,monospace',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = this.draft.blocks.indexOf(bl.type);
        if (idx >= 0) this.draft.blocks.splice(idx, 1);
        else this.draft.blocks.push(bl.type);
        this.render();
      });
      blockGrid.appendChild(b);
    }

    blocks.appendChild(blockGrid);
    this.root.appendChild(blocks);

    // — Действия —
    this.root.appendChild(panel('ДЕЙСТВИЯ'));
    const actions = card();

    actions.appendChild(
      actionButton('ПРИМЕНИТЬ', () => {
        if (this.draft.name.trim().length === 0) {
          this.say('нужно имя', false);
          this.render();
          return;
        }

        if (this.draft.blocks.length === 0) {
          this.say('нужен хотя бы один блок поведения', false);
          this.render();
          return;
        }

        const stats = toStats(this.draft);
        contentRegistry.upsertEnemy(stats);
        this.draft.id = stats.id;
        this.say(`применено: ${stats.name}`, true);
        this.render();
      }, true),
    );

    actions.appendChild(
      actionButton('НОВЫЙ ЧЕРНОВИК', () => {
        this.draft = emptyDraft();
        this.say('черновик очищен', true);
        this.render();
      }),
    );

    this.root.appendChild(actions);

    // — Список —
    this.root.appendChild(panel('СОЗДАННЫЕ И ВСТРОЕННЫЕ'));
    const list = card();

    const all = contentRegistry.allEnemies().filter((e) => e.kind === 9 || e.kind === 7);
    let shown = 0;

    for (const e of all) {
      if (shown >= 80) break;
      shown++;

      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:8px', 'padding:5px 0',
        'border-bottom:1px solid rgba(0,243,255,0.05)',
      ].join(';');

      const dot = document.createElement('div');
      dot.style.cssText = [
        'width:8px', 'height:8px', 'border-radius:2px', 'flex-shrink:0',
        `background:#${e.color.toString(16).padStart(6, '0')}`,
      ].join(';');

      const nm = document.createElement('div');
      nm.textContent = `${e.boss ? '★ ' : ''}${e.name}`;
      nm.style.cssText = [
        'flex:1;min-width:0',
        `color:${e.boss ? '#FF0055' : 'rgba(191,239,245,0.7)'}`,
        'font:700 8px/1.3 ui-monospace,monospace',
        'overflow:hidden', 'text-overflow:ellipsis', 'white-space:nowrap',
      ].join(';');

      const info = document.createElement('div');
      info.textContent = `${e.minSector}–${e.maxSector}`;
      info.style.cssText =
        'color:rgba(191,239,245,0.3);font:7px/1 ui-monospace,monospace;white-space:nowrap';

      const edit = document.createElement('button');
      edit.textContent = '✎';
      edit.style.cssText = [
        'width:22px', 'height:22px', 'border-radius:5px', 'background:transparent',
        'border:1px solid rgba(0,243,255,0.25)', 'color:#00F3FF',
        'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
      ].join(';');
      edit.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.draft = fromStats(e);
        this.say(`редактируется: ${e.name}`, true);
        this.render();
      });

      row.appendChild(dot);
      row.appendChild(nm);
      row.appendChild(info);
      row.appendChild(edit);
      list.appendChild(row);
    }

    this.root.appendChild(list);
  }

  private textRow(label: string, value: string, onChange: (v: string) => void): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const name = document.createElement('div');
    name.textContent = label;
    name.style.cssText = 'flex:1;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';

    const input = document.createElement('input');
    input.type = 'text';
    input.value = value;
    input.style.cssText = [
      'width:150px', 'box-sizing:border-box', 'padding:6px 8px', 'border-radius:6px',
      'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(0,243,255,0.25)',
      'color:#00F3FF', 'font:700 9px/1 ui-monospace,monospace', 'outline:none',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('input', () => onChange(input.value));

    row.appendChild(name);
    row.appendChild(input);
    return row;
  }

  private numRow(
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.07)';

    const name = document.createElement('div');
    name.textContent = label;
    name.style.cssText = 'flex:1;color:rgba(191,239,245,0.75);font:9px/1.35 ui-monospace,monospace';

    const input = document.createElement('input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.style.cssText = [
      'width:86px', 'box-sizing:border-box', 'padding:6px 8px', 'border-radius:6px',
      'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(0,243,255,0.25)',
      'color:#00F3FF', 'font:700 10px/1 ui-monospace,monospace',
      'outline:none', 'text-align:right',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('change', () => {
      const v = Number(input.value);
      if (!Number.isFinite(v)) return;
      onChange(Math.min(max, Math.max(min, v)));
    });

    row.appendChild(name);
    row.appendChild(input);
    return row;
  }
}
