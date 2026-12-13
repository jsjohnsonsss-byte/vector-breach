export interface TutorialOverlayHandlers {
  onSkip: () => void;
  onDone: () => void;
}

/** Плашка обучения: прогресс, заголовок, подсказка, пропуск. */
export class TutorialOverlay {
  private readonly root: HTMLDivElement;
  private readonly dots: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly doneBtn: HTMLButtonElement;
  private readonly dotEls: HTMLDivElement[] = [];
  private readonly total: number;

  constructor(host: HTMLElement, total: number, handlers: TutorialOverlayHandlers) {
    this.total = Math.max(1, total);

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed',
      'left:0',
      'right:0',
      'bottom:calc(14px + env(safe-area-inset-bottom))',
      'display:none',
      'flex-direction:column',
      'align-items:center',
      'padding:0 14px',
      'pointer-events:none',
      'z-index:9993',
      'font-family:ui-monospace,monospace',
    ].join(';');

    const card = document.createElement('div');
    card.style.cssText = [
      'width:100%',
      'max-width:420px',
      'box-sizing:border-box',
      'padding:11px 14px 13px',
      'border:1px solid rgba(0,243,255,0.34)',
      'border-radius:10px',
      'background:rgba(4,8,12,0.9)',
      'box-shadow:0 0 26px rgba(0,243,255,0.12)',
      'text-align:center',
    ].join(';');

    this.dots = document.createElement('div');
    this.dots.style.cssText = 'display:flex;gap:5px;justify-content:center;margin-bottom:9px';
    for (let i = 0; i < this.total; i++) {
      const dot = document.createElement('div');
      dot.style.cssText = [
        'width:7px',
        'height:7px',
        'border-radius:50%',
        'background:rgba(191,239,245,0.18)',
      ].join(';');
      this.dotEls.push(dot);
      this.dots.appendChild(dot);
    }

    this.titleEl = document.createElement('div');
    this.titleEl.style.cssText = [
      'color:#00F3FF',
      'font:700 12px/1.2 ui-monospace,monospace',
      'letter-spacing:0.16em',
    ].join(';');

    this.hintEl = document.createElement('div');
    this.hintEl.style.cssText = [
      'margin-top:7px',
      'color:#BFEFF5',
      'font:11px/1.45 ui-monospace,monospace',
      'opacity:0.88',
    ].join(';');

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:center;margin-top:11px';

    this.skipBtn = document.createElement('button');
    this.skipBtn.textContent = 'ПРОПУСТИТЬ';
    this.skipBtn.style.cssText = [
      'padding:8px 13px',
      'border-radius:7px',
      'background:transparent',
      'border:1px solid rgba(191,239,245,0.28)',
      'color:rgba(191,239,245,0.72)',
      'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em',
      'cursor:pointer',
      'pointer-events:auto',
    ].join(';');
    this.skipBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handlers.onSkip();
    });

    this.doneBtn = document.createElement('button');
    this.doneBtn.textContent = 'ГОТОВО';
    this.doneBtn.style.cssText = [
      'display:none',
      'padding:8px 15px',
      'border-radius:7px',
      'background:transparent',
      'border:1px solid rgba(0,243,255,0.85)',
      'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em',
      'cursor:pointer',
      'pointer-events:auto',
    ].join(';');
    this.doneBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handlers.onDone();
    });

    row.appendChild(this.skipBtn);
    row.appendChild(this.doneBtn);

    card.appendChild(this.dots);
    card.appendChild(this.titleEl);
    card.appendChild(this.hintEl);
    card.appendChild(row);
    this.root.appendChild(card);
    host.appendChild(this.root);
  }

  show(): void {
    this.root.style.display = 'flex';
  }

  hide(): void {
    this.root.style.display = 'none';
  }

  setStep(index: number, title: string, hint: string, isFinal: boolean): void {
    for (let i = 0; i < this.dotEls.length; i++) {
      const done = i < index;
      const current = i === index;
      this.dotEls[i].style.background = done
        ? 'rgba(0,243,255,0.85)'
        : current
          ? 'rgba(0,243,255,1)'
          : 'rgba(191,239,245,0.18)';
      this.dotEls[i].style.boxShadow = current ? '0 0 9px rgba(0,243,255,0.85)' : 'none';
    }

    this.titleEl.textContent = title;
    this.hintEl.textContent = hint;

    this.skipBtn.style.display = isFinal ? 'none' : 'inline-block';
    this.doneBtn.style.display = isFinal ? 'inline-block' : 'none';
  }
}
