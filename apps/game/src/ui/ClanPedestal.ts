import type { ClanEmblem } from '../clan/ClanTypes';
import { drawEmblem, normalizeEmblem } from '../clan/EmblemCanvas';

/**
 * Эмблема на пьедестале: кольцо-основание с бликом и сама эмблема.
 * Поля эмблемы всегда полные — normalizeEmblem заполняет недостающие.
 */
export class ClanPedestal {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly size: number;
  private emblem: ClanEmblem = normalizeEmblem(null);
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

  setEmblem(e: Partial<ClanEmblem> | null | undefined): void {
    this.emblem = normalizeEmblem(e);
    if (!this.visible) this.paint();
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;

    this.visible = visible;
    this.canvas.style.display = visible ? 'block' : 'none';

    if (visible) this.start();
    else this.stop();
  }

  private paint(): void {
    const ctx = this.ctx;
    if (ctx === null) return;

    const size = this.size;
    const cx = size / 2;
    const cy = size * 0.62;
    const rx = size * 0.34;
    const ry = size * 0.1;
    const e = this.emblem;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dpr = this.canvas.width / size;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    // Пьедестал
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    grad.addColorStop(0, 'rgba(0,243,255,0.16)');
    grad.addColorStop(1, 'rgba(0,243,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,243,255,0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0,243,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Эмблема на пьедестале
    ctx.save();
    ctx.translate(0, -size * 0.1);
    drawEmblem(ctx, size, e, this.t);
    ctx.restore();

    ctx.restore();
  }

  private start(): void {
    if (this.raf !== 0) return;

    this.last = performance.now();

    const loop = (now: number): void => {
      const dt = Math.min(50, now - this.last) / 1000;
      this.last = now;
      this.t += dt;
      this.paint();
      this.raf = requestAnimationFrame(loop);
    };

    this.raf = requestAnimationFrame(loop);
    this.paint();
  }

  private stop(): void {
    if (this.raf !== 0) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }
}
