import { getLooks } from '../meta/looks';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: number): Rgb {
  return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 };
}

function rgbToHsl(rgb: Rgb): [number, number, number] {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;

    h /= 6;
  }

  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const hh = ((h % 1) + 1) % 1;

  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  const hue = (t: number): number => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };

  return {
    r: Math.round(hue(hh + 1 / 3) * 255),
    g: Math.round(hue(hh) * 255),
    b: Math.round(hue(hh - 1 / 3) * 255),
  };
}

function rgba(c: Rgb, a: number): string {
  return `rgba(${c.r},${c.g},${c.b},${a})`;
}

/**
 * Живой предпросмотр героя. Читает облик из looks каждый кадр, поэтому
 * смена палитры, сигила, ореола и ядра видна сразу. Корона рисуется
 * отдельным силуэтом с зубцами и самоцветами.
 */
export class HeroPreview {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly size: number;
  private base: Rgb = { r: 0, g: 243, b: 255 };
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
    this.canvas.style.cssText = `width:${size}px;height:${size}px;display:none;pointer-events:none;`;

    this.ctx = this.canvas.getContext('2d');
    if (this.ctx !== null) this.ctx.scale(dpr, dpr);

    host.appendChild(this.canvas);
  }

  setPalette(hex: number): void {
    this.base = hexToRgb(hex);
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;

    this.visible = visible;
    this.canvas.style.display = visible ? 'block' : 'none';

    if (visible) this.start();
    else this.stop();
  }

  private start(): void {
    if (this.raf !== 0) return;

    this.last = performance.now();
    const loop = (now: number): void => {
      const dt = Math.min(50, now - this.last) / 1000;
      this.last = now;
      this.t += dt;
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };

    this.raf = requestAnimationFrame(loop);
    this.draw();
  }

  private stop(): void {
    if (this.raf !== 0) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    if (ctx === null) return;

    const size = this.size;
    const cx = size / 2;
    const cy = size / 2 + size * 0.04;
    const R = size * 0.27;

    const looks = getLooks();
    const hsl = rgbToHsl(this.base);
    const h = (hsl[0] + looks.hue / 360) % 1;
    const col = hslToRgb(h, hsl[1], hsl[2]);
    const k = looks.alpha / 100;

    ctx.clearRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R * 2.1);
    grad.addColorStop(0, rgba(col, 0.16 * k));
    grad.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    this.drawAura(ctx, looks.aura, cx, cy, R, col, k);
    this.drawSigil(ctx, looks.sigil, cx, cy, R, col, k);
    this.drawCore(ctx, looks.core, cx, cy, R, col, k);
    this.drawBody(ctx, cx, cy, R, col, k);

    if (looks.aura === 'corona') this.drawCrown(ctx, cx, cy, R, col, k);
  }

  private strokeCircle(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    col: Rgb,
    alpha: number,
    width: number,
    dash?: number[],
  ): void {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.setLineDash(dash ?? []);
    ctx.lineWidth = width;
    ctx.strokeStyle = rgba(col, alpha);
    ctx.shadowColor = rgba(col, 0.8);
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
  }

  private drawAura(
    ctx: CanvasRenderingContext2D,
    aura: string,
    cx: number,
    cy: number,
    R: number,
    col: Rgb,
    k: number,
  ): void {
    const t = this.t;

    if (aura === 'pulse') {
      const r = R * 1.5 + Math.sin(t * 2.2) * R * 0.06;
      this.strokeCircle(ctx, cx, cy, r, col, (0.36 + 0.2 * Math.sin(t * 2.2)) * k, 1.6);
      return;
    }

    if (aura === 'ring') {
      this.strokeCircle(ctx, cx, cy, R * 1.52, col, 0.42 * k, 1.2, [9, 7]);
      return;
    }

    if (aura === 'double') {
      this.strokeCircle(ctx, cx, cy, R * 1.44, col, 0.4 * k, 1.2);
      this.strokeCircle(ctx, cx, cy, R * 1.76, col, 0.28 * k, 1, [6, 8]);
      return;
    }

    if (aura === 'spikes') {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + t * 0.2;
        const r0 = R * 1.3;
        const r1 = R * (i % 2 === 0 ? 1.62 : 1.46);

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = rgba(col, 0.55 * k);
        ctx.stroke();
      }
      return;
    }

    if (aura === 'orbit') {
      for (let i = 0; i < 2; i++) {
        const a = t * 1.3 + i * Math.PI;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R * 1.58, cy + Math.sin(a) * R * 1.58, Math.max(2, R * 0.07), 0, Math.PI * 2);
        ctx.fillStyle = rgba(col, 0.85 * k);
        ctx.fill();
      }
      return;
    }

    if (aura === 'helix') {
      for (let i = 0; i < 3; i++) {
        const a0 = t * 0.8 + i * ((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.5, a0, a0 + Math.PI * 0.55);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = rgba(col, 0.42 * k);
        ctx.stroke();
      }
      return;
    }

    if (aura === 'nebula') {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + t * 0.3;
        const rr = R * (1.25 + 0.1 * Math.sin(t + i));
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R * 0.25, cy + Math.sin(a * 1.7) * R * 0.25, rr, 0, Math.PI * 2);
        ctx.fillStyle = rgba(col, 0.035 * k);
        ctx.fill();
      }
      return;
    }

    if (aura === 'eclipse') {
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.72, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(5,5,8,0.88)';
      ctx.fill();
      this.strokeCircle(ctx, cx, cy, R * 1.72, col, 0.7 * k, 1.6);
      this.strokeCircle(ctx, cx, cy, R * 1.42, col, 0.22 * k, 1);
      return;
    }

    // corona рисуется поверх тела
  }

  private drawSigil(
    ctx: CanvasRenderingContext2D,
    sigil: string,
    cx: number,
    cy: number,
    R: number,
    col: Rgb,
    k: number,
  ): void {
    if (sigil === 'none') return;

    ctx.save();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rgba(col, 0.7 * k);
    ctx.shadowColor = rgba(col, 0.8 * k);
    ctx.shadowBlur = 8;

    const poly = (pts: Array<[number, number]>): void => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i];
        if (i === 0) ctx.moveTo(cx + x, cy + y);
        else ctx.lineTo(cx + x, cy + y);
      }
      ctx.closePath();
      ctx.stroke();
    };

    if (sigil === 'star') {
      const r = R * 1.12;
      for (let d = 0; d < 2; d++) {
        const pts: Array<[number, number]> = [];
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + d * Math.PI + (i * Math.PI * 2) / 3;
          pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        poly(pts);
      }
    } else if (sigil === 'twin') {
      const r = R * 1.24;
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      poly(pts);
    } else if (sigil === 'diamond') {
      poly([[0, -R * 1.28], [R * 0.9, 0], [0, R * 1.28], [-R * 0.9, 0]]);
    } else if (sigil === 'cross') {
      ctx.beginPath();
      ctx.moveTo(cx - R * 1.3, cy);
      ctx.lineTo(cx + R * 1.3, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 1.3);
      ctx.lineTo(cx, cy + R * 1.3);
      ctx.stroke();
    } else if (sigil === 'arcs') {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.36, a, a + 0.6);
        ctx.stroke();
      }
    } else if (sigil === 'prism') {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        pts.push([Math.cos(a) * R * 1.3, Math.sin(a) * R * 1.3]);
      }
      poly(pts);
    } else if (sigil === 'void') {
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (sigil === 'crown') {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * R * 0.55, cy - R * 1.38, Math.max(2, R * 0.07), 0, Math.PI * 2);
        ctx.fillStyle = rgba(col, 0.8 * k);
        ctx.fill();
      }
    }

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  private drawCore(
    ctx: CanvasRenderingContext2D,
    core: string,
    cx: number,
    cy: number,
    R: number,
    col: Rgb,
    k: number,
  ): void {
    ctx.save();
    ctx.fillStyle = rgba(col, 0.95 * k);
    ctx.strokeStyle = rgba(col, 0.9 * k);
    ctx.shadowColor = rgba(col, 0.9 * k);
    ctx.shadowBlur = 12 * k;
    ctx.lineWidth = 1.6;

    const r = R * 0.34;

    if (core === 'dot') {
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (core === 'square') {
      const s = r * 0.7;
      ctx.strokeRect(cx - s, cy - s, s * 2, s * 2);
    } else if (core === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.87, cy + r * 0.5);
      ctx.lineTo(cx - r * 0.87, cy + r * 0.5);
      ctx.closePath();
      ctx.stroke();
    } else if (core === 'ring') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (core === 'cross') {
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();
    } else if (core === 'hex') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  private drawBody(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    R: number,
    col: Rgb,
    k: number,
  ): void {
    const rot = -Math.PI / 2 + this.t * 0.25;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * Math.PI * 2) / 5;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();

    ctx.fillStyle = 'rgba(5,5,8,0.92)';
    ctx.fill();

    ctx.shadowColor = rgba(col, 0.9 * k);
    ctx.shadowBlur = 14 * k;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = rgba(col, 0.95 * k);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.stroke();
    ctx.restore();
  }

  /** Корона: силуэт с пятью зубцами, лентой и самоцветами. */
  private drawCrown(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    R: number,
    col: Rgb,
    k: number,
  ): void {
    const w = R * 1.5;
    const h = R * 0.62;
    const x0 = cx - w / 2;
    const y0 = cy - R * 1.78;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, y0 + h);
    ctx.lineTo(x0, y0 + h * 0.34);
    ctx.lineTo(x0 + w * 0.14, y0 + h * 0.72);
    ctx.lineTo(x0 + w * 0.28, y0);
    ctx.lineTo(x0 + w * 0.41, y0 + h * 0.72);
    ctx.lineTo(x0 + w * 0.5, y0 - h * 0.18);
    ctx.lineTo(x0 + w * 0.59, y0 + h * 0.72);
    ctx.lineTo(x0 + w * 0.72, y0);
    ctx.lineTo(x0 + w * 0.86, y0 + h * 0.72);
    ctx.lineTo(x0 + w, y0 + h * 0.34);
    ctx.lineTo(x0 + w, y0 + h);
    ctx.closePath();

    ctx.fillStyle = 'rgba(5,5,8,0.92)';
    ctx.fill();

    ctx.shadowColor = rgba(col, 0.9 * k);
    ctx.shadowBlur = 14 * k;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = rgba(col, 0.95 * k);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.stroke();

    const gems: Array<[number, number]> = [
      [x0 + w * 0.28, y0 + h * 0.2],
      [x0 + w * 0.5, y0 - h * 0.04],
      [x0 + w * 0.72, y0 + h * 0.2],
      [x0 + w * 0.5, y0 + h * 0.9],
    ];

    ctx.fillStyle = rgba(col, 0.9 * k);
    for (const [gx, gy] of gems) {
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(1.4, h * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
