import { AURAS, CORES, SIGILS, getLooks, hueToRgb } from '../meta/looks';

const TAU = Math.PI * 2;

/**
 * Витрина героя: фигура, сигил, ореол и ядро — всё из настроек облика.
 * Рисуется на 2D-канвасе, анимация своя, требует только текущей палитры.
 */
export class HeroPreview {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private palette = 0x00f3ff;
  private running = false;
  private t = 0;
  private last = 0;
  private readonly size: number;

  constructor(host: HTMLElement, size = 148) {
    this.size = size;

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = [
      `width:${size}px`, `height:${size}px`, 'display:block',
      'margin:0 auto', 'pointer-events:none',
    ].join(';');
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    this.prepare();
    this.draw();
  }

  setPalette(hex: number): void {
    this.palette = hex;
  }

  setVisible(visible: boolean): void {
    if (visible === this.running) return;
    this.running = visible;

    if (visible) {
      this.last = performance.now();
      requestAnimationFrame(this.loop);
    }
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(64, now - this.last) / 1000;
    this.last = now;
    this.t += dt;
    this.draw();
    requestAnimationFrame(this.loop);
  };

  private prepare(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.floor(this.size * dpr);
    if (this.canvas.width !== px) {
      this.canvas.width = px;
      this.canvas.height = px;
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    if (ctx === null) return;

    this.prepare();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = this.size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, s, s);

    const cx = s / 2;
    const cy = s / 2;
    const baseR = s * 0.17;
    const looks = getLooks();
    const [hr, hg, hb] = hueToRgb(looks.hue);
    const hueCss = `rgba(${Math.round(hr * 255)},${Math.round(hg * 255)},${Math.round(hb * 255)},`;
    const alpha = looks.alpha / 100;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.2);
    const spin = this.t * 0.55;

    const pal = this.palette;
    const pr = ((pal >> 16) & 255) / 255;
    const pg = ((pal >> 8) & 255) / 255;
    const pb = (pal & 255) / 255;
    const palCss = `rgb(${Math.round(pr * 255)},${Math.round(pg * 255)},${Math.round(pb * 255)})`;

    // Ореол
    const aura = AURAS[looks.aura];
    if (aura !== undefined && aura.rings > 0) {
      for (let k = 0; k < aura.rings; k++) {
        const radius = baseR * (aura.radiusMul / 100 + k * 0.12);
        const segs = aura.dash > 0 ? aura.dash : 22;
        const step = TAU / segs;
        const phase = spin * (aura.spin / 20) + k;
        const a = Math.max(0.05, alpha * (0.75 - k * 0.14) * (0.7 + 0.3 * pulse));

        ctx.strokeStyle = `${hueCss}${a.toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.shadowColor = `${hueCss}0.55)`;
        ctx.shadowBlur = 8;

        for (let i = 0; i < segs; i++) {
          const a0 = phase + i * step;
          const a1 = aura.dash > 0 ? a0 + step * 0.55 : a0 + step * 0.92;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, a0, a1);
          ctx.stroke();
        }
      }
      ctx.shadowBlur = 0;
    }

    // Сигил
    const sigil = SIGILS[looks.sigil];
    if (sigil !== undefined && sigil.sides >= 3) {
      const radius = baseR * (sigil.radiusMul / 100);
      ctx.strokeStyle = `${hueCss}${Math.min(1, alpha + 0.25).toFixed(3)})`;
      ctx.shadowColor = `${hueCss}0.7)`;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.2;

      for (let layer = 0; layer < sigil.layers; layer++) {
        const rot = spin + layer * (Math.PI / Math.max(1, sigil.layers));
        const rr = radius * (1 - layer * 0.12);
        const pts = sigil.sides;

        ctx.beginPath();
        for (let i = 0; i < pts; i++) {
          const a = rot + (TAU * i) / pts - Math.PI / 2;
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();

        if (sigil.star && layer === 1) {
          for (let i = 0; i < pts; i++) {
            const a = rot + (TAU * i) / pts + Math.PI / pts - Math.PI / 2;
            const x = cx + Math.cos(a) * rr * 0.62;
            const y = cy + Math.sin(a) * rr * 0.62;
            const a2 = rot + (TAU * ((i + 1) % pts)) / pts + Math.PI / pts - Math.PI / 2;
            ctx.moveTo(x, y);
            ctx.lineTo(cx + Math.cos(a2) * rr * 0.62, cy + Math.sin(a2) * rr * 0.62);
          }
        }

        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }

    // Фигура героя
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (TAU * i) / 5 + this.t * 0.35;
      const x = cx + Math.cos(a) * baseR;
      const y = cy + Math.sin(a) * baseR;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();

    ctx.fillStyle = '#05070c';
    ctx.fill();
    ctx.strokeStyle = palCss;
    ctx.lineWidth = baseR * 0.14;
    ctx.shadowColor = palCss;
    ctx.shadowBlur = 16 + 8 * pulse;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Ядро
    const core = CORES[looks.core];
    if (core !== undefined && core.shape !== 0) {
      const sz = baseR * (core.sizeMul / 100);
      ctx.strokeStyle = `${hueCss}${Math.min(1, alpha + 0.35).toFixed(3)})`;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.shadowColor = `${hueCss}0.8)`;
      ctx.shadowBlur = 10;

      ctx.beginPath();
      if (core.shape === 2) {
        ctx.moveTo(cx - sz, cy);
        ctx.lineTo(cx + sz, cy);
        ctx.moveTo(cx, cy - sz);
        ctx.lineTo(cx, cy + sz);
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (core.shape === 3) {
        ctx.moveTo(cx, cy - sz);
        ctx.lineTo(cx + sz, cy);
        ctx.lineTo(cx, cy + sz);
        ctx.lineTo(cx - sz, cy);
        ctx.closePath();
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (core.shape === 6 || core.shape === 7) {
        const n = core.shape === 6 ? 6 : 8;
        for (let i = 0; i < n; i++) {
          const a = spin + (TAU * i) / n;
          ctx.moveTo(cx + Math.cos(a) * sz * 0.42, cy + Math.sin(a) * sz * 0.42);
          ctx.lineTo(cx + Math.cos(a) * sz, cy + Math.sin(a) * sz);
        }
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.arc(cx, cy, Math.max(2, sz * 0.42), 0, TAU);
        ctx.fill();
      }

      ctx.shadowBlur = 0;
    }
  }
}
