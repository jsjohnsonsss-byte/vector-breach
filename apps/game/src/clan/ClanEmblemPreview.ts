import type { ClanEmblem } from './ClanTypes';

export const EMBLEM_SHAPES = ['hex', 'diamond', 'circle', 'triangle', 'star'] as const;
export const EMBLEM_PATTERNS = ['none', 'rings', 'spokes', 'chevrons', 'dots', 'lattice'] as const;

export const EMBLEM_SHAPE_NAMES: Record<string, string> = {
  hex: 'ШЕСТИУГОЛЬНИК',
  diamond: 'РОМБ',
  circle: 'КРУГ',
  triangle: 'ТРЕУГОЛЬНИК',
  star: 'ЗВЕЗДА',
};

export const EMBLEM_PATTERN_NAMES: Record<string, string> = {
  none: 'БЕЗ УЗОРА',
  rings: 'КОЛЬЦА',
  spokes: 'ЛУЧИ',
  chevrons: 'ШЕВРОНЫ',
  dots: 'ТОЧКИ',
  lattice: 'СЕТКА',
};

export interface EmblemNormalized {
  seed: number;
  shape: string;
  pattern: string;
  hue: number;
  glow: number;
}

function pick<T extends readonly string[]>(list: T, value: unknown, def: T[number]): string {
  if (typeof value === 'string' && list.indexOf(value) >= 0) return value;
  return def;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Приведение эмблемы к полному виду: старые сохранения читаются. */
export function normalizeEmblem(e: ClanEmblem | null | undefined): EmblemNormalized {
  const seed = e !== null && e !== undefined && typeof e.seed === 'number' ? Math.round(e.seed) : 1;

  return {
    seed,
    shape: pick(EMBLEM_SHAPES, e?.shape, 'hex'),
    pattern: pick(EMBLEM_PATTERNS, e?.pattern, 'rings'),
    hue: clamp(typeof e?.hue === 'number' ? e.hue : 186, 0, 360),
    glow: clamp(typeof e?.glow === 'number' ? e.glow : 60, 15, 100),
  };
}

function hueColor(hue: number): [number, number, number] {
  const h = (((hue % 360) + 360) % 360) / 60;
  const sector = Math.floor(h) % 6;
  const l = 0.56;
  const s = 1;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((sector % 2) - 1));
  const m = l - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;

  if (sector === 0) {
    r = c;
    g = x;
  } else if (sector === 1) {
    r = x;
    g = c;
  } else if (sector === 2) {
    g = c;
    b = x;
  } else if (sector === 3) {
    g = x;
    b = c;
  } else if (sector === 4) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

/**
 * Отрисовка эмблемы клана на canvas. Форма, узор, оттенок и свечение
 * берутся из эмблемы, сид даёт небольшой сдвиг поворота и фазы узора.
 */
export function drawEmblem(
  ctx: CanvasRenderingContext2D,
  size: number,
  emblem: EmblemNormalized,
  t: number,
): void {
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.34;
  const k = emblem.glow / 100;

  const [r, g, b] = hueColor(emblem.hue);
  const col = `rgba(${r},${g},${b},`;
  const rot = ((emblem.seed % 360) / 360) * Math.PI * 2 + t * 0.12;

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 2);
  grad.addColorStop(0, `${col}${(0.2 * k).toFixed(3)})`);
  grad.addColorStop(1, `${col}0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.shadowColor = `${col}${(0.85 * k).toFixed(3)})`;
  ctx.shadowBlur = 14 * k;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = `${col}${(0.6 + 0.35 * k).toFixed(3)})`;
  ctx.fillStyle = 'rgba(5,5,8,0.94)';

  // — Форма —
  ctx.beginPath();

  if (emblem.shape === 'circle') {
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
  } else if (emblem.shape === 'diamond') {
    ctx.moveTo(cx, cy - R * 1.15);
    ctx.lineTo(cx + R * 0.95, cy);
    ctx.lineTo(cx, cy + R * 1.15);
    ctx.lineTo(cx - R * 0.95, cy);
    ctx.closePath();
  } else if (emblem.shape === 'triangle') {
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      const x = cx + Math.cos(a) * R * 1.1;
      const y = cy + Math.sin(a) * R * 1.1;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (emblem.shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + rot * 0.3;
      const rr = i % 2 === 0 ? R * 1.12 : R * 0.52;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else {
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI * 2) / 6;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;

  // — Узор —
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = `${col}${(0.4 + 0.35 * k).toFixed(3)})`;
  ctx.fillStyle = `${col}${(0.55 + 0.35 * k).toFixed(3)})`;

  const phase = (emblem.seed % 6) * 0.15;

  if (emblem.pattern === 'rings') {
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.32 * i), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (emblem.pattern === 'spokes') {
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI * 2) / 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.18, cy + Math.sin(a) * R * 0.18);
      ctx.lineTo(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86);
      ctx.stroke();
    }
  } else if (emblem.pattern === 'chevrons') {
    for (let i = 0; i < 3; i++) {
      const y = cy - R * 0.45 + i * R * 0.45 + Math.sin(t + phase + i) * 2;
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.7, y + R * 0.3);
      ctx.lineTo(cx, y);
      ctx.lineTo(cx + R * 0.7, y + R * 0.3);
      ctx.stroke();
    }
  } else if (emblem.pattern === 'dots') {
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        ctx.beginPath();
        ctx.arc(cx + i * R * 0.5, cy + j * R * 0.5, Math.max(1.6, R * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (emblem.pattern === 'lattice') {
    for (let i = -2; i <= 2; i++) {
      const d = i * R * 0.42;
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.9, cy + d);
      ctx.lineTo(cx + R * 0.9, cy + d);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + d, cy - R * 0.9);
      ctx.lineTo(cx + d, cy + R * 0.9);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** Анимированный предпросмотр эмблемы: canvas, перерисовка каждый кадр. */
export class ClanEmblemPreview {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly size: number;
  private emblem: EmblemNormalized = normalizeEmblem(null);
  private visible = false;
  private raf = 0;
  private t = 0;
  private last = 0;

  constructor(host: HTMLElement, size: number) {
    this.size = size;
    this.canvas = document.createElement('canvas');

    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(size * dpr));
    this.canvas.height = Math.max(1, Math.floor(size * dpr));
    this.canvas.style.cssText = `width:${size}px;height:${size}px;display:block;`;

    this.ctx = this.canvas.getContext('2d');
    if (this.ctx !== null) this.ctx.scale(dpr, dpr);

    host.appendChild(this.canvas);
  }

  setEmblem(e: ClanEmblem | null | undefined): void {
    this.emblem = normalizeEmblem(e);
    if (!this.visible) this.drawOnce();
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;

    this.visible = visible;
    this.canvas.style.display = visible ? 'block' : 'none';

    if (visible) this.start();
    else this.stop();
  }

  private drawOnce(): void {
    const ctx = this.ctx;
    if (ctx === null) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dpr = this.canvas.width / this.size;
    ctx.scale(dpr, dpr);
    drawEmblem(ctx, this.size, this.emblem, this.t);
    ctx.restore();
  }

  private start(): void {
    if (this.raf !== 0) return;

    this.last = performance.now();

    const loop = (now: number): void => {
      const dt = Math.min(50, now - this.last) / 1000;
      this.last = now;
      this.t += dt;
      this.drawOnce();
      this.raf = requestAnimationFrame(loop);
    };

    this.raf = requestAnimationFrame(loop);
    this.drawOnce();
  }

  private stop(): void {
    if (this.raf !== 0) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }
}
