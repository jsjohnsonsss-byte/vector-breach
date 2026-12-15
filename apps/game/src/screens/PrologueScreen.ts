import { PROLOGUE, PROLOGUE_CTA, PROLOGUE_TITLE } from '../lore/Story';

/** Вступление: решётка говорит с игроком до первого забега. */
export class PrologueScreen {
  private readonly root: HTMLDivElement;
  private readonly onDone: () => void;

  constructor(host: HTMLElement, onDone: () => void) {
    this.onDone = onDone;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:center', 'justify-content:center', 'gap:0',
      'padding:calc(24px + env(safe-area-inset-top)) 20px calc(20px + env(safe-area-inset-bottom))',
      'box-sizing:border-box',
      'background:radial-gradient(circle at 50% 30%, rgba(24,0,40,0.9), rgba(3,4,8,0.99) 70%)',
      'z-index:9996', 'pointer-events:auto', 'overflow-y:auto',
      'font-family:ui-monospace,monospace', 'text-align:left',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = PROLOGUE_TITLE;
    title.style.cssText = [
      'color:#B44BFF', 'font:700 24px/1.1 ui-monospace,monospace',
      'letter-spacing:0.3em', 'margin-bottom:16px',
      'text-shadow:0 0 22px rgba(180,75,255,0.55)',
    ].join(';');

    this.root.appendChild(title);

    for (let i = 0; i < PROLOGUE.length; i++) {
      const p = document.createElement('div');
      p.textContent = PROLOGUE[i];
      p.style.cssText = [
        'max-width:420px', 'width:100%',
        'margin-bottom:11px',
        'color:rgba(191,239,245,0.78)',
        `font:${i === PROLOGUE.length - 1 ? '700 12px' : '11px'}/1.65 ui-monospace,monospace`,
        'letter-spacing:0.02em',
        'border-left:1px solid rgba(180,75,255,0.25)',
        'padding-left:10px',
      ].join(';');
      this.root.appendChild(p);
    }

    const btn = document.createElement('button');
    btn.textContent = PROLOGUE_CTA;
    btn.style.cssText = [
      'margin-top:18px', 'width:100%', 'max-width:420px',
      'padding:14px', 'border-radius:10px', 'background:transparent',
      'border:1.5px solid rgba(180,75,255,0.8)', 'color:#B44BFF',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.16em',
      'cursor:pointer', 'box-shadow:0 0 24px rgba(180,75,255,0.2) inset',
    ].join(';');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setVisible(false);
      this.onDone();
    });

    this.root.appendChild(btn);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
  }
}
