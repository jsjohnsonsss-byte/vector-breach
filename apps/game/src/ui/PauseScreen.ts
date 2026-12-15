import type { World } from '@vb/sim';

export interface PauseActions {
  onResume: () => void;
  onRestart: () => void;
  onHub: () => void;
}

/**
 * Меню паузы. Симуляция замирает, пока экран открыт. «В МЕНЮ»
 * завершает забег корректно: результат фиксируется, затем хаб.
 */
export class PauseScreen {
  private readonly root: HTMLDivElement;
  private readonly stats: HTMLDivElement;

  constructor(host: HTMLElement, actions: PauseActions) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:center', 'justify-content:center', 'gap:10px',
      'padding:24px', 'box-sizing:border-box',
      'background:rgba(3,5,9,0.94)', 'z-index:9995',
      'font-family:ui-monospace,monospace', 'pointer-events:auto',
      'text-align:center',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = 'ПАУЗА';
    title.style.cssText = [
      'color:#00F3FF', 'font:700 20px/1.1 ui-monospace,monospace',
      'letter-spacing:0.24em', 'text-shadow:0 0 18px rgba(0,243,255,0.5)',
    ].join(';');

    const sub = document.createElement('div');
    sub.textContent = 'СИМУЛЯЦИЯ ОСТАНОВЛЕНА';
    sub.style.cssText =
      'color:rgba(191,239,245,0.4);font:8px/1 ui-monospace,monospace;letter-spacing:0.28em';

    this.stats = document.createElement('div');
    this.stats.style.cssText = [
      'margin-top:12px', 'padding:10px 14px', 'border-radius:9px',
      'border:1px solid rgba(0,243,255,0.18)', 'background:rgba(0,0,0,0.4)',
      'color:#BFEFF5', 'font:10px/1.7 ui-monospace,monospace',
      'white-space:pre-line', 'letter-spacing:0.04em',
    ].join(';');

    this.root.appendChild(title);
    this.root.appendChild(sub);
    this.root.appendChild(this.stats);

    const resume = this.button('ПРОДОЛЖИТЬ', true);
    resume.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      actions.onResume();
    });

    const restart = this.button('ЗАНОВО', false);
    restart.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      actions.onRestart();
    });

    const hub = this.button('В МЕНЮ', false);
    hub.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      actions.onHub();
    });

    this.root.appendChild(resume);
    this.root.appendChild(restart);
    this.root.appendChild(hub);
    host.appendChild(this.root);
  }

  private button(label: string, primary: boolean): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'min-width:220px', 'padding:12px 18px', 'border-radius:9px',
      'background:transparent', 'cursor:pointer',
      `border:1.5px solid ${primary ? 'rgba(0,243,255,0.85)' : 'rgba(191,239,245,0.28)'}`,
      `color:${primary ? '#00F3FF' : 'rgba(191,239,245,0.75)'}`,
      `font:700 ${primary ? 12 : 10}px/1 ui-monospace,monospace`,
      'letter-spacing:0.14em',
    ].join(';');
    return b;
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
  }

  update(world: World): void {
    const d = world.run;

    this.stats.textContent =
      `СЕКТОР ${d.sectorIndex}   ·   СЧЁТ ${d.score}\n` +
      `УНИЧТОЖЕНО ${d.kills}   ·   ПАРИРОВАНО ${d.parryCount}\n` +
      `КЭШ ${d.cash}   ·   ПЕРЕГРЕВ x${(d.overdriveQ / 1024).toFixed(1)}`;
  }
}
