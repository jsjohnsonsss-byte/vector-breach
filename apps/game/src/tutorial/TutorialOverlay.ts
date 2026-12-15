export interface TutorialOverlayHandlers {
  onSkip: () => void;
  onDone: () => void;
}

/**
 * Плашка обучения: точки прогресса, заголовок, шёпот системы, подсказка.
 * Шёпот отдельным слоем — он гаснет первым и не мешает читать подсказку.
 */
export class TutorialOverlay {
  private readonly root: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly whisperEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly doneBtn: HTMLButtonElement;
  private readonly dotEls: HTMLDivElement[] = [];

  constructor(host: HTMLElement, total: number, handlers: TutorialOverlayHandlers) {
    const count = Math.max(1, total);

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'left:0', 'right:0',
      'bottom:calc(14px + env(safe-area-inset-bottom))',
      'display:none', 'flex-direction:column', 'align-items:center',
      'padding:0 14px', 'pointer-events:none', 'z-index:9993',
      'font-family:ui-monospace,monospace',
    ].join(';');

    const card = document.createElement('div');
    card.style.cssText = [
      'width:100%', 'max-width:430px', 'box-sizing:border-box',
      'padding:11px 14px 13px', 'border-radius:10px',
      'border:1px solid rgba(180,75,255,0.4)',
      'background:rgba(6,4,14,0.92)',
      'box-shadow:0 0 26px rgba(180,75,255,0.14)',
      'text-align:center',
    ].join(';');

    const dots = document.createElement('div');
    dots.style.cssText = 'display:flex;gap:4px;justify-content:center;margin-bottom:9px';

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('div');
      dot.style.cssText = [
        'width:6px', 'height:6px', 'border-radius:50%',
        'background:rgba(191,239,245,0.18)',
      ].join(';');
      this.dotEls.push(dot);
      dots.appendChild(dot);
    }

    this.titleEl = document.createElement('div');
    this.titleEl.style.cssText = [
      'color:#00F3FF', 'font:700 11px/1.2 ui-monospace,monospace',
      'letter-spacing:0.16em',
    ].join(';');

    this.whisperEl = document.createElement('div');
    this.whisperEl.style.cssText = [
      'margin-top:6px', 'color:rgba(180,75,255,0.9)',
      'font:9px/1.45 ui-monospace,monospace',
      'font-style:italic', 'letter-spacing:0.03em',
      'min-height:12px', 'transition:opacity 220ms linear', 'opacity:0',
    ].join(';');

    this.hintEl = document.createElement('div');
    this.hintEl.style.cssText = [
      'margin-top:5px', 'color:#BFEFF5',
      'font:11px/1.45 ui-monospace,monospace', 'opacity:0.88',
    ].join(';');

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;justify-content:center;margin-top:11px';

    this.skipBtn = document.createElement('button');
    this.skipBtn.textContent = 'ПРОПУСТИТЬ';
    this.skipBtn.style.cssText = [
      'padding:8px 13px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(191,239,245,0.28)', 'color:rgba(191,239,245,0.72)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.12em',
      'cursor:pointer', 'pointer-events:auto',
    ].join(';');
    this.skipBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handlers.onSkip();
    });

    this.doneBtn = document.createElement('button');
    this.doneBtn.textContent = 'ГОТОВО';
    this.doneBtn.style.cssText = [
      'display:none', 'padding:8px 15px', 'border-radius:7px',
      'background:transparent', 'border:1px solid rgba(0,243,255,0.85)',
      'color:#00F3FF', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em', 'cursor:pointer', 'pointer-events:auto',
    ].join(';');
    this.doneBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handlers.onDone();
    });

    row.appendChild(this.skipBtn);
    row.appendChild(this.doneBtn);

    card.appendChild(dots);
    card.appendChild(this.titleEl);
    card.appendChild(this.whisperEl);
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
      this.dotEls[i].style.boxShadow = current ? '0 0 8px rgba(0,243,255,0.85)' : 'none';
    }

    this.titleEl.textContent = title;
    this.hintEl.textContent = hint;

    this.skipBtn.style.display = isFinal ? 'none' : 'inline-block';
    this.doneBtn.style.display = isFinal ? 'inline-block' : 'none';
  }

  /** Шёпот: пустая строка скрывает слой, но не сдвигает подсказку. */
  setWhisper(text: string): void {
    this.whisperEl.textContent = text;
    this.whisperEl.style.opacity = text.length > 0 ? '1' : '0';
  }
}
