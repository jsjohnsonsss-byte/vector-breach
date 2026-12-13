export interface ContentStatus {
  version: number;
  enemies: number;
  fromCache: boolean;
  errors: string[];
}

/**
 * Маленький индикатор загруженного контента: версия, число врагов и
 * признак ошибок пака. Тап — скрыть до следующего запуска.
 */
export class ContentPanel {
  private readonly el: HTMLDivElement;
  private acc = 0;

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    this.el.style.cssText = [
      'position:fixed',
      'right:calc(8px + env(safe-area-inset-right))',
      'bottom:calc(8px + env(safe-area-inset-bottom))',
      'padding:3px 7px',
      'border-radius:5px',
      'background:rgba(0,0,0,0.5)',
      'border:1px solid rgba(0,243,255,0.18)',
      'color:rgba(191,239,245,0.55)',
      'font:9px/1.3 ui-monospace,monospace',
      'letter-spacing:0.08em',
      'white-space:pre',
      'pointer-events:auto',
      'z-index:9992',
    ].join(';');
    this.el.textContent = 'CNT …';

    this.el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.el.style.display = 'none';
    });

    host.appendChild(this.el);
  }

  set(status: ContentStatus): void {
    this.acc = 0;
    const bad = status.errors.length > 0;
    const tag = bad ? `CNT ERR ${status.errors.length}` : 'CNT';
    this.el.textContent = `${tag} v${status.version} · ${status.enemies} вр.${status.fromCache ? ' · кэш' : ''}`;
    this.el.style.color = bad ? '#FF0055' : 'rgba(191,239,245,0.55)';
    this.el.style.borderColor = bad ? 'rgba(255,0,85,0.55)' : 'rgba(0,243,255,0.18)';

    for (const err of status.errors.slice(0, 3)) console.warn('[content]', err);
  }

  setPending(): void {
    this.el.textContent = 'CNT загрузка…';
  }
}
