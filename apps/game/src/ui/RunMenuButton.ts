/**
 * Кнопка выхода в меню прямо из боя. Размещена в левом нижнем углу:
 * там нет ни HUD, ни плашки обучения, ни хотзоны диагностики.
 */
export class RunMenuButton {
  private readonly el: HTMLButtonElement;

  constructor(host: HTMLElement, onTap: () => void) {
    this.el = document.createElement('button');
    this.el.textContent = '≡ МЕНЮ';
    this.el.style.cssText = [
      'position:fixed',
      'left:calc(8px + env(safe-area-inset-left))',
      'bottom:calc(14px + env(safe-area-inset-bottom))',
      'display:none',
      'padding:9px 13px',
      'border-radius:8px',
      'background:rgba(0,0,0,0.55)',
      'border:1px solid rgba(191,239,245,0.28)',
      'color:rgba(191,239,245,0.78)',
      'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.12em',
      'cursor:pointer',
      'pointer-events:auto',
      'z-index:9992',
    ].join(';');

    this.el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });

    host.appendChild(this.el);
  }

  setVisible(visible: boolean): void {
    this.el.style.display = visible ? 'block' : 'none';
  }
}
