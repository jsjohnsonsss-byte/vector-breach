import { ENDING, ENDING_TITLE } from '../lore/Story';

/**
 * Финал кампании: решётка говорит последнюю фразу, игрок получает
 * титул «ВЕЧНЫЙ КОНТУР». Показывается один раз за сохранение.
 */
export class EndingScreen {
  private readonly root: HTMLDivElement;
  private readonly onDone: () => void;

  constructor(host: HTMLElement, onDone: () => void) {
    this.onDone = onDone;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:flex-start', 'justify-content:center',
      'padding:calc(28px + env(safe-area-inset-top)) 22px calc(24px + env(safe-area-inset-bottom))',
      'box-sizing:border-box',
      'background:radial-gradient(circle at 50% 32%, rgba(0,60,48,0.9), rgba(2,6,6,0.99) 70%)',
      'z-index:9996', 'pointer-events:auto', 'overflow-y:auto',
      'font-family:ui-monospace,monospace',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = ENDING_TITLE;
    title.style.cssText = [
      'color:#00FF9C', 'font:700 23px/1.1 ui-monospace,monospace',
      'letter-spacing:0.28em', 'margin-bottom:16px',
      'text-shadow:0 0 22px rgba(0,255,156,0.55)',
    ].join(';');

    this.root.appendChild(title);

    for (let i = 0; i < ENDING.length; i++) {
      const p = document.createElement('div');
      p.textContent = ENDING[i];
      p.style.cssText = [
        'max-width:440px', 'width:100%', 'margin-bottom:11px',
        `color:${i === ENDING.length - 1 ? 'rgba(0,255,156,0.85)' : 'rgba(191,239,245,0.78)'}`,
        `font:${i === ENDING.length - 1 ? '700 12px' : '11px'}/1.65 ui-monospace,monospace`,
        'letter-spacing:0.02em',
        'border-left:1px solid rgba(0,255,156,0.25)',
        'padding-left:10px',
      ].join(';');
      this.root.appendChild(p);
    }

    const reward = document.createElement('div');
    reward.textContent = 'ТИТУЛ «ВЕЧНЫЙ КОНТУР» ПОЛУЧЕН';
    reward.style.cssText = [
      'margin-top:10px', 'padding:8px 12px', 'border-radius:8px',
      'border:1px solid rgba(0,255,156,0.5)', 'background:rgba(0,26,16,0.6)',
      'color:#00FF9C', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.14em',
    ].join(';');
    this.root.appendChild(reward);

    const btn = document.createElement('button');
    btn.textContent = 'В МЕНЮ';
    btn.style.cssText = [
      'margin-top:20px', 'width:100%', 'max-width:440px',
      'padding:14px', 'border-radius:10px', 'background:transparent',
      'border:1.5px solid rgba(0,255,156,0.8)', 'color:#00FF9C',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.16em',
      'cursor:pointer', 'box-shadow:0 0 24px rgba(0,255,156,0.18) inset',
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
