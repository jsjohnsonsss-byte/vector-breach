import type { World } from '@vb/sim';
import { DEATH_LOCK_TICKS } from '@vb/sim';

/** Курс Кэш → Биты (GL-11): 40 Кэша = 1 Бит, без боссов. */
const CASH_PER_BIT = 40;

/**
 * Экран результатов: оттенок, заголовок, сводка забега и подсказка.
 * Пока блокировка рестарта не истекла, показываем «восстановление»,
 * чтобы игрок не бил по экрану впустую.
 */
export class DeathOverlay {
  private readonly root: HTMLDivElement;
  private readonly tint: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly stats: HTMLDivElement;
  private readonly hint: HTMLDivElement;

  private lastTitle = '';
  private lastStats = '';
  private lastHint = '';

  constructor(host: HTMLElement) {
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

    this.root.appendChild(this.tint);
    this.root.appendChild(this.title);
    this.root.appendChild(this.stats);
    this.root.appendChild(this.hint);
    host.appendChild(this.root);
  }

  update(world: World): void {
    const d = world.run;

    if (!d.dead) {
      if (this.root.style.display !== 'none') {
        this.root.style.display = 'none';
        this.lastTitle = '';
        this.lastStats = '';
        this.lastHint = '';
      }
      return;
    }

    if (this.root.style.display !== 'flex') this.root.style.display = 'flex';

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

    const hint = ready ? 'Нажми, чтобы перезапустить' : 'секунду…';
    if (hint !== this.lastHint) {
      this.lastHint = hint;
      this.hint.textContent = hint;
    }
  }
}
