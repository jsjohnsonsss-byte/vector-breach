import type { EnemyStats } from '@vb/sim';
import type { AdminStore } from './AdminStore';
import { card, numberField, panel, title, toggleField } from './ui';

const COLORS: Record<number, number> = {
  2: 0xff0055,
  3: 0xb44bff,
  4: 0xff7700,
  5: 0x8a2bff,
  6: 0xff0055,
  7: 0xff7700,
};

const PREVIEW = 72;

function drawPreview(canvas: HTMLCanvasElement, sides: number, radius: number, kind: number): void {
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
  const hex = COLORS[kind] ?? 0x00f3ff;
  const css = `#${hex.toString(16).padStart(6, '0')}`;

  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (-Math.PI / 2) + (Math.PI * 2 * i) / n;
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

/** Редактор врагов: HP, Кэш, радиус, грани, правила появления. */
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

    for (const e of this.store.enemyList()) {
      this.root.appendChild(this.row(e));
    }

    if (this.store.enemyList().length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Нет загруженных врагов';
      empty.style.cssText = 'color:rgba(191,239,245,0.4);font:11px/1.4 ui-monospace,monospace';
      this.root.appendChild(empty);
    }
  }

  private row(e: EnemyStats): HTMLDivElement {
    const box = card();

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:10px';

    const canvas = document.createElement('canvas');
    drawPreview(canvas, e.sides, e.radius, e.kind);

    const info = document.createElement('div');
    info.style.cssText = 'flex:1;min-width:0';

    const name = title(e.name);

    const sub = document.createElement('div');
    sub.textContent = `kind ${e.kind} · ${e.enabled ? 'активен' : 'выключен'}`;
    sub.style.cssText =
      'margin-top:3px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace;letter-spacing:0.08em';

    info.appendChild(name);
    info.appendChild(sub);

    head.appendChild(canvas);
    head.appendChild(info);
    box.appendChild(head);

    const redraw = (): void => {
      const fresh = this.store.enemyList().find((x) => x.kind === e.kind);
      if (fresh !== undefined) drawPreview(canvas, fresh.sides, fresh.radius, fresh.kind);
    };

    box.appendChild(
      numberField('Здоровье', e.hp, 1, 50000, 10, (v) => {
        this.store.setEnemyField(e.kind, 'hp', v);
      }),
    );

    box.appendChild(
      numberField('Кэш', e.cash, 0, 5000, 5, (v) => {
        this.store.setEnemyField(e.kind, 'cash', v);
      }),
    );

    box.appendChild(
      numberField('Радиус', e.radius, 6, 120, 1, (v) => {
        this.store.setEnemyField(e.kind, 'radius', v);
        redraw();
      }),
    );

    box.appendChild(
      numberField('Грани', e.sides, 3, 8, 1, (v) => {
        this.store.setEnemyField(e.kind, 'sides', v);
        redraw();
      }),
    );

    box.appendChild(
      numberField('С сектора', e.minSector, 1, 10, 1, (v) => {
        this.store.setEnemyField(e.kind, 'minSector', v);
      }),
    );

    box.appendChild(
      numberField('Каждая N-я волна', e.every, 0, 20, 1, (v) => {
        this.store.setEnemyField(e.kind, 'every', v);
      }),
    );

    box.appendChild(
      toggleField('Активен', e.enabled, (v) => {
        this.store.setEnemyField(e.kind, 'enabled', v);
        this.render();
      }),
    );

    return box;
  }
}
