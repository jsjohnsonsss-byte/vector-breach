import type { EnemyStats } from '@vb/sim';
import { BLK_CHARGE, BLK_CHASE, BLK_GRAVITY, BLK_ORBIT, BLK_SHOT, BLK_SHIELD, BLK_SUMMON, BLK_TELEPORT } from '@vb/sim';
import type { AdminStore } from './AdminStore';
import { card, numberField, panel, title, toggleField } from './ui';

const BLOCK_NAMES: Record<number, string> = {
  [BLK_CHASE]: 'ПОГОНЯ',
  [BLK_CHARGE]: 'РЫВОК',
  [BLK_SHOT]: 'ВЫСТРЕЛ',
  [BLK_ORBIT]: 'ОРБИТА',
  [BLK_SHIELD]: 'ЩИТ',
  [BLK_TELEPORT]: 'ТЕЛЕПОРТ',
  [BLK_SUMMON]: 'ПРИЗЫВ',
  [BLK_GRAVITY]: 'ГРАВИТАЦИЯ',
};

const PREVIEW = 72;

function drawPreview(canvas: HTMLCanvasElement, sides: number, radius: number, color: number): void {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.floor(PREVIEW * dpr)) {
    canvas.width = Math.floor(PREVIEW * dpr);
    canvas.height = Math.floor(PREVIEW * dpr);
    canvas.style.width = `${PREVIEW}px`;
    canvas.style.height = `${PREVIEW}px`;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, PREVIEW, PREVIEW);

  const cx = PREVIEW / 2;
  const cy = PREVIEW / 2;
  const r = 10 + (Math.min(120, Math.max(6, radius)) / 120) * 22;
  const n = Math.min(8, Math.max(3, Math.round(sides)));
  const css = `#${(color >>> 0).toString(16).padStart(6, '0')}`;

  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.fillStyle = '#0a0c12';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = css;
  ctx.shadowColor = css;
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

/** Редактор врагов: классические архетипы и блочные НПС. */
export class EnemyEditor {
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

    const all = this.store.enemyList();
    const classic = all.filter((e) => e.kind !== 9);
    const npcs = all.filter((e) => e.kind === 9);

    this.root.appendChild(panel(`КЛАССИЧЕСКИЕ · ${classic.length}`));
    for (const e of classic) this.root.appendChild(this.row(e));

    this.root.appendChild(panel(`БЛОЧНЫЕ НПС · ${npcs.length}`));
    if (npcs.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'НПС не загружены — проверь пак enemies.json';
      empty.style.cssText = 'color:rgba(191,239,245,0.4);font:10px/1.4 ui-monospace,monospace';
      this.root.appendChild(empty);
    }
    for (const e of npcs) this.root.appendChild(this.row(e));
  }

  private row(e: EnemyStats): HTMLDivElement {
    const box = card();
    const isNpc = e.kind === 9;

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:10px';

    const canvas = document.createElement('canvas');
    drawPreview(canvas, e.sides, e.radius, e.color);

    const info = document.createElement('div');
    info.style.cssText = 'flex:1;min-width:0';

    const name = title(`${e.name}`, isNpc ? '#B44BFF' : '#00F3FF');

    const sub = document.createElement('div');
    sub.textContent = isNpc
      ? `id ${e.id} · ${e.blocks.length} блока · ${e.enabled ? 'активен' : 'выключен'}`
      : `kind ${e.kind} · ${e.enabled ? 'активен' : 'выключен'}`;
    sub.style.cssText =
      'margin-top:3px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace;letter-spacing:0.06em';

    info.appendChild(name);
    info.appendChild(sub);

    head.appendChild(canvas);
    head.appendChild(info);
    box.appendChild(head);

    if (isNpc) {
      const blocks = document.createElement('div');
      const parts: string[] = [];
      for (const b of e.blocks) {
        const nm = BLOCK_NAMES[b.type] ?? '?';
        parts.push(`${nm} ${b.dur}т/${b.power}${b.count > 0 ? `×${b.count}` : ''}`);
      }
      blocks.textContent = parts.join('  ·  ');
      blocks.style.cssText =
        'margin-top:7px;color:rgba(180,75,255,0.75);font:8px/1.4 ui-monospace,monospace';
      box.appendChild(blocks);
    }

    const redraw = (): void => {
      const fresh = this.store.enemyList().find((x) => x.id === e.id);
      if (fresh !== undefined) drawPreview(canvas, fresh.sides, fresh.radius, fresh.color);
    };

    box.appendChild(
      numberField('Здоровье', e.hp, 1, 50000, 10, (v) => {
        this.store.setEnemyField(e.id, 'hp', v);
      }),
    );

    box.appendChild(
      numberField('Кэш', e.cash, 0, 5000, 5, (v) => {
        this.store.setEnemyField(e.id, 'cash', v);
      }),
    );

    box.appendChild(
      numberField('Радиус', e.radius, 6, 120, 1, (v) => {
        this.store.setEnemyField(e.id, 'radius', v);
        redraw();
      }),
    );

    box.appendChild(
      numberField('Грани', e.sides, 3, 8, 1, (v) => {
        this.store.setEnemyField(e.id, 'sides', v);
        redraw();
      }),
    );

    box.appendChild(
      numberField('С сектора', e.minSector, 1, 10, 1, (v) => {
        this.store.setEnemyField(e.id, 'minSector', v);
      }),
    );

    if (!isNpc) {
      box.appendChild(
        numberField('Каждая N-я волна', e.every, 0, 20, 1, (v) => {
          this.store.setEnemyField(e.id, 'every', v);
        }),
      );
    }

    box.appendChild(
      numberField('Цвет (число)', e.color, 0, 16777215, 4096, (v) => {
        this.store.setEnemyField(e.id, 'color', v);
        redraw();
      }),
    );

    box.appendChild(
      toggleField('Активен', e.enabled, (v) => {
        this.store.setEnemyField(e.id, 'enabled', v);
        this.render();
      }),
    );

    return box;
  }
}
