/**
 * Кредиты: стек, версия, благодарности. Открывается из хаба, поверх
 * меню, закрывается тапом в любом месте.
 */
export class CreditsScreen {
  private readonly root: HTMLDivElement;
  private visible = false;

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:center', 'justify-content:center',
      'background:rgba(3,5,8,0.96)', 'z-index:9993',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2',
      'padding:24px', 'box-sizing:border-box', 'text-align:center',
      'pointer-events:auto', 'overflow-y:auto',
    ].join(';');

    const close = document.createElement('div');
    close.style.cssText =
      'position:absolute;top:calc(14px + env(safe-area-inset-top));right:16px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace;letter-spacing:0.14em';
    close.textContent = 'ЗАКРЫТЬ';

    const title = document.createElement('div');
    title.textContent = 'VECTOR BREACH';
    title.style.cssText = [
      'color:#00F3FF', 'font:700 20px/1.1 ui-monospace,monospace',
      'letter-spacing:0.18em',
      'text-shadow:0 0 16px rgba(0,243,255,0.5)',
    ].join(';');

    const version = document.createElement('div');
    version.textContent = 'версия 0.20 · локальная сборка';
    version.style.cssText =
      'margin-top:7px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace;letter-spacing:0.16em';

    const stack = document.createElement('div');
    stack.textContent = [
      'ТЕХНОЛОГИИ',
      '',
      'TypeScript · WebGL2 · Capacitor 6',
      'Симуляция с фиксированным шагом 1/120',
      'Детерминированная математика Q10',
      'Процедурная графика и звук — без ассетов',
      '',
      'ЗВУК',
      '',
      'Синтезатор на осцилляторах и белом шуме',
      'Пентатоника комбо, четыре слоя Dark Synthwave',
      '',
      'ОСОБАЯ БЛАГОДАРНОСТЬ',
      '',
      'Всем, кто тестировал сборки',
      'и присылал отчёты об ошибках',
    ].join('\n');
    stack.style.cssText = [
      'margin-top:22px', 'max-width:340px',
      'color:#BFEFF5', 'font:10px/1.85 ui-monospace,monospace',
      'white-space:pre-line', 'letter-spacing:0.04em',
      'opacity:0.85',
    ].join(';');

    const footer = document.createElement('div');
    footer.textContent = 'СДЕЛАНО НА ЧИСТОМ КОДЕ';
    footer.style.cssText =
      'margin-top:26px;color:rgba(0,243,255,0.4);font:8px/1 ui-monospace,monospace;letter-spacing:0.3em';

    this.root.appendChild(close);
    this.root.appendChild(title);
    this.root.appendChild(version);
    this.root.appendChild(stack);
    this.root.appendChild(footer);

    this.root.addEventListener('click', () => this.hide());

    host.appendChild(this.root);
  }

  show(): void {
    this.visible = true;
    this.root.style.display = 'flex';
  }

  hide(): void {
    this.visible = false;
    this.root.style.display = 'none';
  }

  get isVisible(): boolean {
    return this.visible;
  }
}
