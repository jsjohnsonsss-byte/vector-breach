import type { World } from '@vb/sim';
import { terminalPrice } from '@vb/sim';

/** Векторный Терминал: цена приходит из баланса (terminalPrice). */
export class TerminalScreen {
  private readonly root: HTMLDivElement;
  private readonly info: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly buy: (kind: number) => void;
  private readonly leave: () => void;

  constructor(host: HTMLElement, buy: (kind: number) => void, leave: () => void) {
    this.buy = buy;
    this.leave = leave;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:center', 'justify-content:center', 'gap:12px', 'padding:22px',
      'box-sizing:border-box', 'background:rgba(4,6,10,0.95)',
      'pointer-events:auto', 'z-index:9993', 'font-family:ui-monospace,monospace',
      'text-align:center',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = 'ВЕКТОРНЫЙ ТЕРМИНАЛ';
    title.style.cssText =
      'color:#FF7700;font:700 14px/1 ui-monospace,monospace;letter-spacing:0.2em';

    this.info = document.createElement('div');
    this.info.style.cssText =
      'color:rgba(191,239,245,0.55);font:10px/1.4 ui-monospace,monospace';

    this.list = document.createElement('div');
    this.list.style.cssText = 'display:flex;flex-direction:column;gap:9px;width:100%;max-width:380px';

    this.root.appendChild(title);
    this.root.appendChild(this.info);
    this.root.appendChild(this.list);
    host.appendChild(this.root);
  }

  show(world: World): void {
    this.root.style.display = 'flex';
    this.render(world);
  }

  hide(): void {
    this.root.style.display = 'none';
  }

  private render(world: World): void {
    const d = world.run;
    const price = terminalPrice();
    this.list.textContent = '';
    this.info.textContent = `КЭШ ${d.cash}  ·  ЦЕНА ${price}`;

    this.option('ВОССТАНОВИТЬ 1 HP', 0, d.cash >= price);
    this.option('УЛУЧШИТЬ СЛУЧАЙНЫЙ МОДУЛЬ', 1, d.cash >= price);

    const leave = document.createElement('button');
    leave.textContent = 'УЙТИ';
    leave.style.cssText = [
      'margin-top:12px', 'padding:11px 20px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(191,239,245,0.3)',
      'color:rgba(191,239,245,0.75)',
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    leave.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.leave();
    });
    this.list.appendChild(leave);
  }

  private option(label: string, kind: number, enabled: boolean): void {
    const b = document.createElement('button');
    b.textContent = label;
    b.disabled = !enabled;
    b.style.cssText = [
      'width:100%', 'padding:12px', 'border-radius:8px', 'background:transparent',
      `border:1px solid ${enabled ? 'rgba(255,119,0,0.7)' : 'rgba(191,239,245,0.16)'}`,
      `color:${enabled ? '#FF7700' : 'rgba(191,239,245,0.32)'}`,
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    if (enabled) {
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.buy(kind);
      });
    }
    this.list.appendChild(b);
  }
}
