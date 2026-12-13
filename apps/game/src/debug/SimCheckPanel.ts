import type { SelfCheckReport } from '@vb/sim';

export class SimCheckPanel {
  private readonly el: HTMLDivElement;

  constructor(host: HTMLElement, report: SelfCheckReport) {
    this.el = document.createElement('div');
    this.el.style.cssText = [
      'position:fixed',
      'left:calc(6px + env(safe-area-inset-left))',
      'right:calc(6px + env(safe-area-inset-right))',
      'bottom:calc(6px + env(safe-area-inset-bottom))',
      'padding:7px 9px',
      `border:1px solid ${report.ok ? 'rgba(0,243,255,0.55)' : 'rgba(255,0,85,0.75)'}`,
      'border-radius:7px',
      'background:rgba(0,0,0,0.8)',
      'color:#9fe9f2',
      'font:10px/1.45 ui-monospace,monospace',
      'white-space:pre',
      'z-index:9997',
      'pointer-events:auto',
    ].join(';');

    const lines: string[] = [
      `SIM ${report.passed}/${report.total}  ${report.ok ? 'OK' : 'FAIL'}  ${report.ms.toFixed(1)} ms`,
      `hash ${report.hash}`,
    ];
    for (const r of report.results) {
      const mark = r.ok ? '·' : '!';
      lines.push(`${mark} ${r.name} — ${r.detail}`);
    }
    this.el.textContent = lines.join('\n');

    this.el.addEventListener('pointerdown', () => {
      this.el.style.display = 'none';
    });

    host.appendChild(this.el);
  }
}
