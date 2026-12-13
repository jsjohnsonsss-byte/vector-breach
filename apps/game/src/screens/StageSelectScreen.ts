import { LEVELS_PER_STAGE, stageFirstLevel, stageLastLevel } from '@vb/sim';
import type { ModeStore } from '../modes/ModeStore';
import { t } from '../ui/i18n';

export interface StageHandlers {
  onBack: () => void;
  onStart: (stage: number) => void;
}

/**
 * Карусель этапов: горизонтальная лента с привязкой к карточкам.
 * Каждый этап — 10 уровней; открыт, если игрок дошёл до его начала.
 */
export class StageSelectScreen {
  private readonly root: HTMLDivElement;
  private readonly strip: HTMLDivElement;
  private readonly info: HTMLDivElement;
  private readonly store: ModeStore;
  private readonly handlers: StageHandlers;
  private difficulty = 1;

  constructor(host: HTMLElement, store: ModeStore, handlers: StageHandlers) {
    this.store = store;
    this.handlers = handlers;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:radial-gradient(circle at 50% 30%, rgba(0,36,48,0.6), rgba(4,6,10,0.98) 70%)',
      'z-index:9991', 'font-family:ui-monospace,monospace',
      'color:#9fe9f2', 'pointer-events:auto',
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
    back.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      handlers.onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('stages');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.strip = document.createElement('div');
    this.strip.style.cssText = [
      'display:flex', 'gap:12px', 'padding:18px 16px',
      'overflow-x:auto', 'scroll-snap-type:x mandatory',
      '-webkit-overflow-scrolling:touch',
      'scrollbar-width:none',
    ].join(';');

    this.info = document.createElement('div');
    this.info.style.cssText = [
      'padding:0 16px calc(24px + env(safe-area-inset-bottom))',
      'color:rgba(191,239,245,0.4)',
      'font:9px/1.5 ui-monospace,monospace',
      'text-align:center',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.strip);
    this.root.appendChild(this.info);
    host.appendChild(this.root);
  }

  setContext(difficulty: number): void {
    this.difficulty = difficulty;
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) this.render();
  }

  private render(): void {
    this.strip.textContent = '';
    const rec = this.store.get(1, this.difficulty);
    const maxStage = Math.max(1, Math.ceil((rec.bestDepth + LEVELS_PER_STAGE - 1) / LEVELS_PER_STAGE) + 1);

    for (let stage = 1; stage <= maxStage; stage++) {
      const first = stageFirstLevel(stage);
      const last = stageLastLevel(stage);
      const unlocked = first <= Math.max(1, rec.bestDepth);

      const card = document.createElement('button');
      card.style.cssText = [
        'flex:0 0 62%', 'scroll-snap-align:center',
        'aspect-ratio:3 / 4', 'padding:16px', 'box-sizing:border-box',
        'border-radius:14px', 'text-align:left',
        `border:1px solid ${unlocked ? 'rgba(0,243,255,0.6)' : 'rgba(191,239,245,0.12)'}`,
        `background:${unlocked ? 'rgba(0,30,40,0.6)' : 'rgba(0,0,0,0.5)'}`,
        'cursor:pointer', 'display:flex', 'flex-direction:column', 'justify-content:space-between',
        `box-shadow:${unlocked ? '0 0 24px rgba(0,243,255,0.12)' : 'none'}`,
      ].join(';');

      const num = document.createElement('div');
      num.textContent = `ЭТАП ${stage}`;
      num.style.cssText = [
        `color:${unlocked ? '#00F3FF' : 'rgba(191,239,245,0.3)'}`,
        'font:700 18px/1 ui-monospace,monospace', 'letter-spacing:0.16em',
      ].join(';');

      const range = document.createElement('div');
      range.textContent = `УРОВНИ ${first}–${last}`;
      range.style.cssText = [
        'margin-top:8px',
        `color:${unlocked ? 'rgba(191,239,245,0.6)' : 'rgba(191,239,245,0.25)'}`,
        'font:10px/1.4 ui-monospace,monospace', 'letter-spacing:0.1em',
      ].join(';');

      const mark = document.createElement('div');
      mark.textContent = unlocked ? t('startMode') : t('locked');
      mark.style.cssText = [
        'margin-top:auto',
        `color:${unlocked ? '#00FF9C' : 'rgba(255,0,85,0.5)'}`,
        'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.16em',
      ].join(';');

      card.appendChild(num);
      card.appendChild(range);
      card.appendChild(mark);

      if (unlocked) {
        card.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          this.handlers.onStart(stage);
        });
      }

      this.strip.appendChild(card);
    }

    this.info.textContent = `${t('level')} ${rec.bestDepth}  ·  ${t('modeBest')} ${rec.bestScore}\n${t('stagesHint')}`;
    this.info.style.whiteSpace = 'pre-line';
  }
}
