import type { World } from '@vb/sim';
import { DEATH_LOCK_TICKS } from '@vb/sim';

/**
 * Экран смерти: экран получает оттенок, сверху — заголовок и подсказка.
 * Пока блокировка рестарта не истекла, показываем «восстановление»,
 * чтобы игрок не бил по экрану впустую.
 */
export class DeathOverlay {
  private readonly tint: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private lastTitle = '';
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
      'background:radial-gradient(circle at 50% 45%, rgba(255,0,85,0.16), rgba(5,5,8,0.86) 72%)',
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

    this.hint = document.createElement('div');
    this.hint.style.cssText = [
      'position:relative',
      'margin-top:12px',
      'color:#BFEFF5',
      'font:12px/1.4 ui-monospace,monospace',
      'letter-spacing:0.08em',
      'opacity:0.85',
      'padding:0 24px',
    ].join(';');

    this.root.appendChild(this.tint);
    this.root.appendChild(this.title);
    this.root.appendChild(this.hint);
    host.appendChild(this.root);
  }

  update(world: World): void {
    const d = world.run;

    if (!d.dead) {
      if (this.root.style.display !== 'none') {
        this.root.style.display = 'none';
        this.lastTitle = '';
        this.lastHint = '';
      }
      return;
    }

    if (this.root.style.display !== 'flex') this.root.style.display = 'flex';

    const ready = d.deathTicks >= DEATH_LOCK_TICKS;
    const title = ready ? 'ВЗЛОМ ПРОВАЛЕН' : 'СИСТЕМА ВОССТАНАВЛИВАЕТСЯ';
    const hint = ready ? 'Нажми, чтобы перезапустить' : 'секунду…';

    if (title !== this.lastTitle) {
      this.lastTitle = title;
      this.title.textContent = title;
      // Гасим мигание: после сбоя система работает стабильно.
      this.title.style.color = ready ? '#FF0055' : '#8b93a3';
    }
    if (hint !== this.lastHint) {
      this.lastHint = hint;
      this.hint.textContent = hint;
    }
  }
}
