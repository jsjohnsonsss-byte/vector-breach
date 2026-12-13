export interface DiagnosticsSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  vertices: number;
  dpr: number;
  cssW: number;
  cssH: number;
}

export class Diagnostics {
  private readonly errors: string[] = [];
  private readonly root: HTMLDivElement;
  private readonly pre: HTMLPreElement;
  private banner: HTMLDivElement | null = null;
  private bannerTimer: number | undefined;

  private visible = false;
  private taps: number[] = [];
  private renderer = '—';
  private version = 'S0';
  private sinceText = 0;
  private lastSnap: DiagnosticsSnapshot = {
    fps: 0, frameMs: 0, drawCalls: 0, vertices: 0, dpr: 1, cssW: 0, cssH: 0,
  };

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed',
      'top:calc(6px + env(safe-area-inset-top))',
      'left:calc(6px + env(safe-area-inset-left))',
      'max-width:78vw',
      'padding:6px 8px',
      'background:rgba(0,0,0,0.78)',
      'border:1px solid rgba(0,243,255,0.45)',
      'border-radius:6px',
      'color:#00F3FF',
      'font:11px/1.35 ui-monospace,monospace',
      'white-space:pre',
      'display:none',
      'z-index:9998',
      'pointer-events:none',
      'overflow:hidden',
    ].join(';');

    this.pre = document.createElement('pre');
    this.pre.style.cssText = 'margin:0;font:inherit;color:inherit';
    this.root.appendChild(this.pre);
    host.appendChild(this.root);

    this.installHandlers();
  }

  get errorList(): string[] {
    return this.errors;
  }

  setRenderer(name: string): void {
    this.renderer = name;
  }

  toggle(): void {
    this.visible = !this.visible;
    this.root.style.display = this.visible ? 'block' : 'none';
    if (this.visible) this.renderText();
  }

  update(snap: DiagnosticsSnapshot, dtMs: number): void {
    this.lastSnap = snap;
    if (!this.visible) return;
    this.sinceText += dtMs;
    if (this.sinceText < 250) return;
    this.sinceText = 0;
    this.renderText();
  }

  private renderText(): void {
    const s = this.lastSnap;
    const errs = this.errors.slice(-4);
    const lines = [
      `VB ${this.version}  ${this.renderer}`,
      `fps ${s.fps.toFixed(0).padStart(3)}   ms ${s.frameMs.toFixed(1)}`,
      `draw ${s.drawCalls}   verts ${s.vertices}`,
      `css ${s.cssW.toFixed(0)}x${s.cssH.toFixed(0)}  dpr ${s.dpr.toFixed(2)}`,
      `errors ${this.errors.length}`,
    ];
    if (errs.length) {
      lines.push('— — —');
      for (const e of errs) lines.push(e.length > 64 ? `${e.slice(0, 64)}…` : e);
    }
    this.pre.textContent = lines.join('\n');
  }

  private installHandlers(): void {
    window.addEventListener('error', (e) => {
      this.record('error', e.message || 'неизвестная ошибка');
    });
    window.addEventListener('unhandledrejection', (e) => {
      this.record('promise', String(e.reason));
    });

    const originalError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      this.record('console', args.map(String).join(' '));
      originalError(...args);
    };

    window.addEventListener('pointerdown', (e) => {
      const top = 72 + (window.visualViewport?.offsetTop ?? 0);
      if (e.clientX > 90 || e.clientY > top) return;
      const now = performance.now();
      this.taps = this.taps.filter((t) => now - t < 700);
      this.taps.push(now);
      if (this.taps.length >= 3) {
        this.taps = [];
        this.toggle();
      }
    }, true);
  }

  private record(kind: string, msg: string): void {
    const line = `[${kind}] ${msg}`;
    this.errors.push(line);
    if (this.errors.length > 12) this.errors.shift();
    this.showBanner(line);
    if (this.visible) this.renderText();
  }

  private showBanner(line: string): void {
    if (!this.banner) {
      this.banner = document.createElement('div');
      this.banner.style.cssText = [
        'position:fixed',
        'left:8px',
        'right:8px',
        'bottom:calc(8px + env(safe-area-inset-bottom))',
        'padding:8px 10px',
        'background:rgba(40,0,8,0.92)',
        'border:1px solid #FF0055',
        'border-radius:8px',
        'color:#FFB3C6',
        'font:12px/1.35 ui-monospace,monospace',
        'z-index:9999',
        'pointer-events:auto',
      ].join(';');
      this.banner.addEventListener('pointerdown', () => {
        if (this.banner) this.banner.style.display = 'none';
      });
      document.body.appendChild(this.banner);
    }
    this.banner.textContent = `⚠ ${line}`;
    this.banner.style.display = 'block';
    if (this.bannerTimer !== undefined) clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      if (this.banner) this.banner.style.display = 'none';
    }, 7000);
  }
}
