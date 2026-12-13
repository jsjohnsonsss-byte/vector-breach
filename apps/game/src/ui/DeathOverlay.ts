import type { World } from '@vb/sim';
import { DEATH_LOCK_TICKS } from '@vb/sim';
import { t } from './i18n';

/** Курс Кэш → Биты (GL-11): 40 Кэша = 1 Бит. */
const CASH_PER_BIT = 40;

export interface DeathActions {
  onRestart: () => void;
  onHub: () => void;
}

/**
 * Экран результатов: оттенок, заголовок, сводка, кнопки.
 * Пока блокировка рестарта не истекла, кнопки скрыты — нельзя
 * перезапуститься мгновенно после смерти.
 */
export class DeathOverlay {
  private readonly root: HTMLDivElement;
  private readonly tint: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly stats: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly actions: HTMLDivElement;

  private lastTitle = '';
  private lastStats = '';
  private lastHint = '';

  constructor(host: HTMLElement, handlers: DeathActions) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed',
      'inset:0',
      'display:none',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'text-align:center',
      'pointer-events:none',
      'z-index:9994',
    ].join(';');

    this.tint = document.createElement('div');
    this.tint.style.cssText = [
      'position:absolute',
      'inset:0',
      'background:radial-gradient(circle at 50% 45%, rgba(255,0,85,0.16), rgba(5,5,8,0.88) 72%)',
      'transition:opacity 260ms linear',
    ].join(';');

    this.title = document.createElement('div');
    this.title.style.cssText = [
      'position:relative',
      'color:#FF0055',
      'font:700 22px/1.25 ui-monospace,monospace',
      'letter-spacing:0.12em',
      'text-shadow:0 0 14px rgba(255,0,85,0.65)',
      'padding:0 16px',
    ].join(';');

    this.stats = document.createElement('div');
    this.stats.style.cssText = [
      'position:relative',
      'margin-top:14px',
      'color:#BFEFF5',
      'font:12px/1.65 ui-monospace,monospace',
      'letter-spacing:0.05em',
      'white-space:pre-line',
      'opacity:0.9',
      'padding:0 20px',
    ].join(';');

    this.hint = document.createElement('div');
    this.hint.style.cssText = [
      'position:relative',
      'margin-top:16px',
      'color:#BFEFF5',
      'font:12px/1.4 ui-monospace,monospace',
      'letter-spacing:0.08em',
      'opacity:0.85',
      'padding:0 24px',
    ].join(';');

    this.actions = document.createElement('div');
    this.actions.style.cssText = [
      'position:relative',
      'display:none',
      'gap:10px',
      'margin-top:22px',
      'pointer-events:auto',
    ].join(';');

    this.actions.appendChild(this.button(t('restart'), true, handlers.onRestart));
    this.actions.appendChild(this.button(t('toHub'), false, handlers.onHub));

    this.root.appendChild(this.tint);
    this.root.appendChild(this.title);
    this.root.appendChild(this.stats);
    this.root.appendChild(this.hint);
    this.root.appendChild(this.actions);
    host.appendChild(this.root);
  }

  private button(label: string, primary: boolean, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'min-width:138px',
      'padding:12px 16px',
      'border-radius:8px',
      'background:transparent',
      `border:1.5px solid ${primary ? 'rgba(0,243,255,0.85)' : 'rgba(191,239,245,0.3)'}`,
      `color:${primary ? '#00F3FF' : 'rgba(191,239,245,0.78)'}`,
      'font:700 12px/1 ui-monospace,monospace',
      'letter-spacing:0.14em',
      'cursor:pointer',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });
    return b;
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
  }

  update(world: World): void {
    const d = world.run;
    const ready = d.deathTicks >= DEATH_LOCK_TICKS;

    const title = ready ? 'ВЗЛОМ ПРОВАЛЕН' : 'СИСТЕМА ВОССТАНАВЛИВАЕТСЯ';
    if (title !== this.lastTitle) {
      this.lastTitle = title;
      this.title.textContent = title;
      this.title.style.color = ready ? '#FF0055' : '#8b93a3';
    }

    const bits = Math.floor(d.cash / CASH_PER_BIT);
    const peak = (d.bestOverdriveQ / 1024).toFixed(1);
    const stats =
      `СЕКТОР ${d.sectorIndex}   ·   УБИТО ${d.kills}\n` +
      `СЧЁТ ${d.score}   ·   ПАРИЙ ${d.parryCount}\n` +
      `КЭШ ${d.cash}   ·   БИТЫ +${bits}\n` +
      `ПИК ПЕРЕГРЕВА x${peak}`;
    if (stats !== this.lastStats) {
      this.lastStats = stats;
      this.stats.textContent = stats;
    }

    const hint = ready ? 'Или нажми на экран' : 'секунду…';
    if (hint !== this.lastHint) {
      this.lastHint = hint;
      this.hint.textContent = hint;
    }

    this.actions.style.display = ready ? 'flex' : 'none';
  }
}
