/**
 * Фон главного меню: сетка с дыханием, дрейфующие глифы и редкий
 * горизонтальный «глитч». Рисуется на 2D-канвасе, не грузит WebGL.
 */
export class HubBackdrop {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private visible = false;
  private t = 0;
  private glitch = 0;

  constructor(host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = [
      'position:fixed', 'inset:0', 'display:none',
      'pointer-events:none', 'z-index:9985',
    ].join(';');
    host.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.canvas.style.display = visible ? 'block' : 'none';
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
  }

  tick(dtMs: number): void {
    if (!this.visible) return;
    const ctx = this.ctx;
    if (ctx === null) return;

    this.resize();

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;

    this.t += dtMs / 1000;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Сетка с лёгким волнением.
    const step = 34;
    ctx.lineWidth = 0.6;

    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      for (let y = 0; y <= h; y += 12) {
        const off = Math.sin(this.t * 0.7 + y * 0.011 + x * 0.004) * 2.2;
        if (y === 0) ctx.moveTo(x + off, y);
        else ctx.lineTo(x + off, y);
      }
      ctx.strokeStyle = 'rgba(0,243,255,0.055)';
      ctx.stroke();
    }

    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const off = Math.sin(this.t * 0.6 + x * 0.011 + y * 0.004) * 2.2;
        if (x === 0) ctx.moveTo(x, y + off);
        else ctx.lineTo(x, y + off);
      }
      ctx.strokeStyle = 'rgba(0,243,255,0.045)';
      ctx.stroke();
    }

    // Дрейфующие глифы — «загадка» в фоне.
    const glyphs = '01ΔΞΣΨΩ<>/#';
    ctx.font = '10px ui-monospace,monospace';
    ctx.fillStyle = 'rgba(0,243,255,0.16)';

    for (let i = 0; i < 26; i++) {
      const seed = i * 37.13;
      const gx = ((seed * 97 + this.t * (8 + (i % 5) * 3)) % (w + 40)) - 20;
      const gy = (seed * 53) % h;
      const ch = glyphs[(i + Math.floor(this.t * 2)) % glyphs.length];
      ctx.fillText(ch, gx, gy);
    }

    // Редкий глитч-срез.
    if (this.glitch <= 0 && Math.random() < 0.004) this.glitch = 90;
    if (this.glitch > 0) {
      this.glitch -= dtMs;
      const y = Math.random() * h;
      ctx.fillStyle = 'rgba(0,243,255,0.09)';
      ctx.fillRect(0, y, w, 2 + Math.random() * 4);
    }
  }
}
