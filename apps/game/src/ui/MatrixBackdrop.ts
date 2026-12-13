export interface MatrixStyle {
  speed: number;
  density: number;
  tail: number;
  hue: number;
  brightness: number;
  glyphs: string;
  scanlines: boolean;
  glitch: number;
  /** Цвет заливки под матрицей. */
  bg: string;
}

const KEY = 'vb.matrix.v1';

export const DEFAULT_MATRIX: MatrixStyle = {
  speed: 1,
  density: 1,
  tail: 16,
  hue: 148,
  brightness: 0.85,
  glyphs: '01ΔΞΣΨΩ<>/#|▓▒░アカサタナ',
  scanlines: true,
  glitch: 18,
  bg: '#03060a',
};

export function loadMatrixStyle(): MatrixStyle {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return { ...DEFAULT_MATRIX };
    const p = JSON.parse(raw) as Partial<MatrixStyle>;
    return { ...DEFAULT_MATRIX, ...p };
  } catch {
    return { ...DEFAULT_MATRIX };
  }
}

export function saveMatrixStyle(s: MatrixStyle): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // приватный режим
  }
}

interface Drop {
  x: number;
  y: number;
  speed: number;
  len: number;
}

/**
 * Матричный фон меню: колонки символов с хвостами, скан-линии и
 * редкие глитч-срезы. Полностью перекрывает игровую сцену.
 */
export class MatrixBackdrop {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private style: MatrixStyle;
  private visible = false;
  private t = 0;
  private glitch = 0;
  private drops: Drop[] = [];
  private cols = 0;
  private w = 0;
  private h = 0;
  private fontSize = 14;

  constructor(host: HTMLElement) {
    this.style = loadMatrixStyle();

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = [
      'position:fixed', 'inset:0', 'display:none',
      'pointer-events:none', 'z-index:9985',
    ].join(';');
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
  }

  setStyle(style: MatrixStyle): void {
    this.style = style;
    this.drops = [];
    this.resize(true);
  }

  getStyle(): MatrixStyle {
    return this.style;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.canvas.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.drops = [];
      this.resize(true);
    }
  }

  private resize(force = false): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);

    if (!force && this.canvas.width === w && this.canvas.height === h) return;

    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;

    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.fontSize = 15;
    this.cols = Math.max(6, Math.floor(this.w / this.fontSize));
    this.drops = [];
  }

  private spawnDrops(): void {
    const count = Math.floor(this.cols * Math.min(1.6, this.style.density));
    this.drops = [];

    for (let i = 0; i < count; i++) {
      this.drops.push({
        x: Math.floor(Math.random() * this.cols),
        y: -Math.random() * this.h,
        speed: (0.6 + Math.random() * 1.6) * this.style.speed * 60,
        len: Math.round(this.style.tail * (0.6 + Math.random() * 0.8)),
      });
    }
  }

  tick(dtMs: number): void {
    if (!this.visible) return;
    const ctx = this.ctx;
    if (ctx === null) return;

    const st = this.style;
    this.resize();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.drops.length === 0) this.spawnDrops();

    const dt = Math.min(dtMs, 50) / 1000;
    this.t += dt;

    // Фон полностью перекрывает сцену.
    ctx.fillStyle = st.bg;
    ctx.fillRect(0, 0, this.w, this.h);

    // Мягкое вертикальное свечение сверху.
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, `hsla(${st.hue}, 100%, 55%, 0.07)`);
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `hsla(${st.hue}, 100%, 55%, 0.04)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);

    const glyphs = st.glyphs.length > 0 ? st.glyphs : DEFAULT_MATRIX.glyphs;
    const fs = this.fontSize;
    ctx.font = `${fs}px ui-monospace, monospace`;
    ctx.textBaseline = 'top';

    for (const drop of this.drops) {
      drop.y += drop.speed * dt;
      if (drop.y - drop.len * fs > this.h) {
        drop.y = -Math.random() * 120;
        drop.x = Math.floor(Math.random() * this.cols);
        drop.speed = (0.6 + Math.random() * 1.6) * st.speed * 60;
        drop.len = Math.round(st.tail * (0.6 + Math.random() * 0.8));
      }

      for (let k = 0; k < drop.len; k++) {
        const gy = drop.y - k * fs;
        if (gy < -fs || gy > this.h) continue;

        const fade = 1 - k / drop.len;
        const bright = st.brightness * fade * fade;
        const ch = glyphs[Math.floor(Math.random() * glyphs.length)];

        if (k === 0) {
          ctx.fillStyle = `hsla(${st.hue}, 100%, 88%, ${Math.min(1, bright + 0.35)})`;
        } else {
          ctx.fillStyle = `hsla(${st.hue}, 100%, 58%, ${bright * 0.85})`;
        }

        ctx.fillText(ch, drop.x * fs, gy);
      }
    }

    // Глитч-срезы.
    if (this.glitch <= 0 && Math.random() < (st.glitch / 100) * 0.012) {
      this.glitch = 110;
    }
    if (this.glitch > 0) {
      this.glitch -= dtMs;
      const count = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const y = Math.random() * this.h;
        const hh = 1 + Math.random() * 5;
        ctx.fillStyle = `hsla(${st.hue}, 100%, 70%, ${0.05 + Math.random() * 0.12})`;
        ctx.fillRect(0, y, this.w, hh);
      }
    }

    // Скан-линии.
    if (st.scanlines) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < this.h; y += 3) {
        ctx.fillRect(0, y, this.w, 1);
      }
    }

    // Виньетка, чтобы центр читался.
    const vig = ctx.createRadialGradient(
      this.w / 2, this.h * 0.45, this.w * 0.15,
      this.w / 2, this.h * 0.45, this.w * 0.85,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.w, this.h);
  }
}
