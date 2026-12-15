import type { World } from '@vb/sim';
import { DEATH_LOCK_TICKS } from '@vb/sim';
import { t } from './i18n';
import { lockInput } from './InputLock';

const CASH_PER_BIT = 40;

const FADE_TITLE = 30;
const FADE_STATS = 26;
const STATS_DELAY = 22;

export interface DeathActions {
  onRestart: () => void;
  onHub: () => void;
}

/**
 * Экран результатов. Показывается сам, пока run.dead или run.victory.
 * Текст идёт по шагам, кнопки открываются после замка рестарта.
 * Появление ставит блокировку ввода, чтобы тап, которым игрок умер,
 * не попал в кнопки этого же экрана.
 */
export class DeathOverlay {
  private readonly root: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly stats: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly actions: HTMLDivElement;

  private visible = false;
  private lastStats = '';

  constructor(host: HTMLElement, handlers: DeathActions) {
    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'align-items:center', 'justify-content:center', 'text-align:center',
      'pointer-events:none', 'z-index:9994',
      'font-family:ui-monospace,monospace',
      'background:radial-gradient(circle at 50% 45%, rgba(255,0,85,0.16), rgba(5,5,8,0.92) 72%)',
    ].join(';');

    this.title = document.createElement('div');
    this.title.textContent = 'ВЗЛОМ ПРОВАЛЕН';
    this.title.style.cssText = [
      'color:#FF0055', 'font:700 23px/1.25 ui-monospace,monospace',
      'letter-spacing:0.14em', 'text-shadow:0 0 16px rgba(255,0,85,0.7)',
      'padding:0 16px', 'opacity:0', 'transition:opacity 220ms linear',
    ].join(';');

    const sub = document.createElement('div');
    sub.textContent = 'ROOT ACCESS DENIED';
    sub.style.cssText = [
      'margin-top:7px', 'color:rgba(191,239,245,0.45)',
      'font:9px/1 ui-monospace,monospace', 'letter-spacing:0.32em',
    ].join(';');

    this.stats = document.createElement('div');
    this.stats.style.cssText = [
      'margin-top:18px', 'color:#BFEFF5',
      'font:12px/1.7 ui-monospace,monospace', 'letter-spacing:0.05em',
      'white-space:pre-line', 'opacity:0', 'transition:opacity 220ms linear',
    ].join(';');

    this.hint = document.createElement('div');
    this.hint.textContent = 'Нажми, чтобы перезапустить';
    this.hint.style.cssText = [
      'margin-top:18px', 'color:#00F3FF',
      'font:11px/1.4 ui-monospace,monospace', 'letter-spacing:0.1em',
      'opacity:0', 'transition:opacity 200ms linear',
    ].join(';');

    this.actions = document.createElement('div');
    this.actions.style.cssText = [
      'display:none', 'flex-direction:row', 'gap:10px', 'margin-top:18px',
      'pointer-events:auto',
    ].join(';');

    this.actions.appendChild(this.button(t('restart'), true, handlers.onRestart));
    this.actions.appendChild(this.button(t('toHub'), false, handlers.onHub));

    this.root.appendChild(this.title);
    this.root.appendChild(sub);
    this.root.appendChild(this.stats);
    this.root.appendChild(this.hint);
    this.root.appendChild(this.actions);
    host.appendChild(this.root);
  }

  private button(label: string, primary: boolean, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'min-width:140px', 'padding:12px 16px', 'border-radius:8px',
      'background:rgba(0,0,0,0.4)',
      `border:1.5px solid ${primary ? 'rgba(0,243,255,0.85)' : 'rgba(191,239,245,0.3)'}`,
      `color:${primary ? '#00F3FF' : 'rgba(191,239,245,0.78)'}`,
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.14em',
      'cursor:pointer',
    ].join(';');

    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });

    return b;
  }

  /** Внешнее скрытие: показать может только update(). */
  setVisible(visible: boolean): void {
    if (!visible) this.hide();
  }

  private hide(): void {
    if (!this.visible) return;

    this.visible = false;
    this.root.style.display = 'none';
    this.title.style.opacity = '0';
    this.stats.style.opacity = '0';
    this.hint.style.opacity = '0';
    this.actions.style.display = 'none';
    this.lastStats = '';
  }

  update(world: World): void {
    const d = world.run;
    const over = d.dead || d.victory;

    if (!over) {
      this.hide();
      return;
    }

    if (!this.visible) {
      this.visible = true;
      this.root.style.display = 'flex';
      this.title.style.opacity = '0';
      this.stats.style.opacity = '0';
      this.hint.style.opacity = '0';
      this.actions.style.display = 'none';
      this.lastStats = '';

      // Сквозной тап со арены не должен попасть в кнопки.
      lockInput(320);
    }

    const ticks = d.deathTicks;

    if (d.victory) {
      this.title.textContent = 'СИСТЕМА ВЗЛОМАНА';
      this.title.style.color = '#00FF9C';
      this.title.style.textShadow = '0 0 16px rgba(0,255,156,0.7)';
    } else {
      this.title.textContent = 'ВЗЛОМ ПРОВАЛЕН';
      this.title.style.color = '#FF0055';
      this.title.style.textShadow = '0 0 16px rgba(255,0,85,0.7)';
    }

    this.title.style.opacity = String(clamp01(ticks / FADE_TITLE));

    const statsAlpha = clamp01((ticks - STATS_DELAY) / FADE_STATS);
    this.stats.style.opacity = String(statsAlpha);

    const bits = Math.floor(d.cash / CASH_PER_BIT);
    const peak = (d.bestOverdriveQ / 1024).toFixed(1);

    const text =
      `СЕКТОР ${d.sectorIndex}   ·   УНИЧТОЖЕНО ${d.kills}\n` +
      `СЧЁТ ${d.score}   ·   ПАРИРОВАНО ${d.parryCount}\n` +
      `КЭШ ${d.cash}   ·   БИТЫ +${bits}\n` +
      `ПИК ПЕРЕГРЕВА x${peak}`;

    if (text !== this.lastStats) {
      this.lastStats = text;
      this.stats.textContent = text;
    }

    const ready = ticks >= DEATH_LOCK_TICKS;

    this.hint.style.opacity = ready ? '1' : '0';
    this.actions.style.display = ready ? 'flex' : 'none';
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
