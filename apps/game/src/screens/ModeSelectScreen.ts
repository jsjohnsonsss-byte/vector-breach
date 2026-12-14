import { DIFFICULTIES, MODE_DEFS, MODE_DAILY, MODE_MUTATOR, MUTATORS, dayKey, mutatorOfDay } from '@vb/sim';
import type { ModeStore } from '../modes/ModeStore';
import type { DailyStore } from '../modes/DailyStore';
import { t } from '../ui/i18n';

export interface ModeSelectHandlers {
  onBack: () => void;
  onStart: (mode: number, difficulty: number) => void;
}

const SELECT_LOCK_MS = 320;

/**
 * Выбор режима и сложности. Для режимов дня показывается сид, остаток
 * попытки и текущий мутатор; закрытые режимы не запускаются.
 */
export class ModeSelectScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly store: ModeStore;
  private readonly daily: DailyStore;
  private readonly handlers: ModeSelectHandlers;

  private selectedMode = 0;
  private selectedDiff = 1;
  private lockUntil = 0;

  constructor(
    host: HTMLElement,
    store: ModeStore,
    daily: DailyStore,
    handlers: ModeSelectHandlers,
  ) {
    this.store = store;
    this.daily = daily;
    this.handlers = handlers;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:12px',
      'padding:calc(12px + env(safe-area-inset-top)) 16px 12px',
      'border-bottom:1px solid rgba(0,243,255,0.18)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = t('back');
    back.style.cssText = [
      'padding:8px 14px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('modes');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:14px 14px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.lockUntil = 0;
      this.daily.refresh();
      this.render();
    }
  }

  setDifficulty(diff: number): void {
    this.selectedDiff = diff;
    this.lockUntil = performance.now() + SELECT_LOCK_MS;
    if (this.root.style.display !== 'none') this.render();
  }

  /** Причина, по которой режим нельзя запустить. */
  private blockReason(mode: number): string {
    if (mode === MODE_DAILY && this.daily.played) {
      return `ПОПЫТКА НА ${dayKey()} ИСПОЛЬЗОВАНА`;
    }
    return '';
  }

  private render(): void {
    this.body.textContent = '';
    const mut = MUTATORS[mutatorOfDay(MUTATORS.length)];

    for (const def of MODE_DEFS) {
      const rec = this.store.get(def.id, this.selectedDiff);
      const active = def.id === this.selectedMode;
      const block = this.blockReason(def.id);
      const dailyMode = def.id === MODE_DAILY || def.id === MODE_MUTATOR;

      const card = document.createElement('button');
      card.style.cssText = [
        'display:block', 'width:100%', 'text-align:left',
        'padding:11px 12px', 'margin-bottom:7px', 'border-radius:8px',
        `border:1px solid ${active ? 'rgba(0,243,255,0.85)' : block !== '' ? 'rgba(255,0,85,0.28)' : 'rgba(0,243,255,0.16)'}`,
        `background:${active ? 'rgba(0,40,52,0.45)' : 'rgba(0,0,0,0.35)'}`,
        'cursor:pointer',
      ].join(';');

      card.addEventListener('click', () => {
        if (this.selectedMode === def.id) return;
        this.selectedMode = def.id;
        this.lockUntil = performance.now() + SELECT_LOCK_MS;
        this.render();
      });

      const name = document.createElement('div');
      name.textContent = def.name;
      name.style.cssText =
        `color:${active ? '#00F3FF' : block !== '' ? 'rgba(191,239,245,0.45)' : 'rgba(191,239,245,0.72)'};` +
        'font:700 12px/1.2 ui-monospace,monospace;letter-spacing:0.1em';

      const hint = document.createElement('div');
      hint.textContent = def.hint;
      hint.style.cssText =
        'margin-top:4px;color:rgba(191,239,245,0.4);font:9px/1.4 ui-monospace,monospace';

      const best = document.createElement('div');
      const depth = def.id === 1 ? `  ·  ${t('depth')} ${rec.bestDepth}` : '';
      best.textContent =
        `${t('modeBest')} ${rec.bestScore}${depth}  ·  ${t('modeWins')} ${rec.wins}`;
      best.style.cssText =
        'margin-top:5px;color:rgba(0,255,156,0.65);font:9px/1 ui-monospace,monospace';

      card.appendChild(name);
      card.appendChild(hint);

      if (dailyMode) {
        const stamp = document.createElement('div');
        stamp.textContent = def.id === MODE_DAILY
          ? `СИД ${dayKey()}  ·  РЕКОРД ДНЯ ${this.daily.best}`
          : `МУТАТОР: ${mut.name} — ${mut.hint}`;
        stamp.style.cssText = [
          'margin-top:5px',
          `color:${def.id === MODE_MUTATOR ? 'rgba(255,179,0,0.7)' : 'rgba(0,243,255,0.55)'}`,
          'font:8px/1.4 ui-monospace,monospace;letter-spacing:0.04em',
        ].join(';');
        card.appendChild(stamp);
      }

      card.appendChild(best);

      if (block !== '') {
        const lock = document.createElement('div');
        lock.textContent = block;
        lock.style.cssText =
          'margin-top:5px;color:rgba(255,0,85,0.75);font:8px/1.4 ui-monospace,monospace;letter-spacing:0.06em';
        card.appendChild(lock);
      }

      this.body.appendChild(card);
    }

    const diffHead = document.createElement('div');
    diffHead.textContent = t('difficulty');
    diffHead.style.cssText = [
      'margin:16px 0 7px', 'color:rgba(0,243,255,0.75)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
    ].join(';');
    this.body.appendChild(diffHead);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap';

    for (const diff of DIFFICULTIES) {
      const active = diff.id === this.selectedDiff;
      const b = document.createElement('button');
      b.textContent = diff.name;
      b.style.cssText = [
        'flex:1 0 30%', 'padding:9px 4px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${active ? 'rgba(255,179,0,0.85)' : 'rgba(191,239,245,0.18)'}`,
        `color:${active ? '#FFB300' : 'rgba(191,239,245,0.6)'}`,
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.08em',
      ].join(';');
      b.addEventListener('click', () => {
        this.selectedDiff = diff.id;
        this.lockUntil = performance.now() + SELECT_LOCK_MS;
        this.render();
      });
      row.appendChild(b);
    }

    this.body.appendChild(row);

    const diffHint = document.createElement('div');
    const d = DIFFICULTIES.find((x) => x.id === this.selectedDiff);
    diffHint.textContent = d === undefined ? '' : d.hint;
    diffHint.style.cssText =
      'margin-top:7px;color:rgba(191,239,245,0.35);font:9px/1.4 ui-monospace,monospace';
    this.body.appendChild(diffHint);

    const note = document.createElement('div');
    note.textContent = t('modesHint');
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.35);font:9px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);

    const blocked = this.blockReason(this.selectedMode) !== '';

    const start = document.createElement('button');
    start.textContent = blocked ? 'НЕДОСТУПНО' : t('startMode');
    start.disabled = blocked;
    start.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:13px', 'border-radius:9px',
      'background:transparent',
      `border:1.5px solid ${blocked ? 'rgba(255,0,85,0.35)' : 'rgba(0,243,255,0.85)'}`,
      `color:${blocked ? 'rgba(255,0,85,0.6)' : '#00F3FF'}`,
      'font:700 12px/1 ui-monospace,monospace',
      'letter-spacing:0.16em', 'cursor:pointer',
      `box-shadow:${blocked ? 'none' : '0 0 22px rgba(0,243,255,0.22) inset'}`,
    ].join(';');

    if (!blocked) {
      start.addEventListener('click', () => {
        if (performance.now() < this.lockUntil) return;
        this.handlers.onStart(this.selectedMode, this.selectedDiff);
      });
    }

    this.body.appendChild(start);
  }
}
