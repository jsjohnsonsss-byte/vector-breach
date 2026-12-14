import { DIFFICULTIES } from '@vb/sim';
import type { SaveData } from '../save/SaveStore';
import { titleName } from '../meta/cosmetics';
import { btn } from '../ui/kit';

export interface HubActions {
  onPlay: () => void;
  onModes: () => void;
  onTutorial: () => void;
  onProfile: () => void;
  onChat: () => void;
  onClan: () => void;
  onRating: () => void;
  onSettings: () => void;
  onAdmin: () => void;
  onDifficulty: (diff: number) => void;
}

/**
 * Главное меню: карточка профиля, ряд сложности, главная кнопка и сетка
 * разделов. Собирается из компонентов кита, публичный API не изменился.
 */
export class HubScreen {
  private readonly root: HTMLDivElement;
  private readonly hero: HTMLDivElement;
  private readonly adminBtn: HTMLButtonElement;
  private readonly diffChips: HTMLButtonElement[] = [];
  private readonly diffHint: HTMLDivElement;
  private readonly onAdminRef: () => void;
  private readonly onDifficultyRef: (diff: number) => void;

  private diff = 1;

  constructor(host: HTMLElement, actions: HubActions) {
    this.onAdminRef = actions.onAdmin;
    this.onDifficultyRef = actions.onDifficulty;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:radial-gradient(circle at 50% 32%, rgba(0,36,48,0.55), rgba(5,5,8,0.94) 70%)',
      'z-index:9990', 'font-family:ui-monospace,monospace',
      'padding:calc(14px + env(safe-area-inset-top)) 16px calc(14px + env(safe-area-inset-bottom))',
      'box-sizing:border-box', 'pointer-events:auto', 'overflow-y:auto',
    ].join(';');

    // Шапка
    const brand = document.createElement('div');
    brand.style.cssText = 'text-align:center;margin-bottom:12px';

    const title = document.createElement('div');
    title.textContent = 'VECTOR BREACH';
    title.style.cssText = [
      'color:#00F3FF', 'font:700 24px/1.1 ui-monospace,monospace',
      'letter-spacing:0.16em',
      'text-shadow:0 0 18px rgba(0,243,255,0.5), 0 0 46px rgba(0,243,255,0.2)',
    ].join(';');

    const sub = document.createElement('div');
    sub.textContent = 'НЕОНОВЫЙ ВЗЛОМ';
    sub.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.5);font:8px/1 ui-monospace,monospace;letter-spacing:0.34em';

    brand.appendChild(title);
    brand.appendChild(sub);

    // Карточка оператора
    this.hero = document.createElement('div');
    this.hero.style.cssText = [
      'padding:12px 13px', 'margin-bottom:11px', 'border-radius:12px',
      'border:1px solid rgba(0,243,255,0.22)',
      'background:linear-gradient(160deg, rgba(0,40,52,0.55), rgba(0,0,0,0.5))',
      'color:#9fe9f2', 'font:10px/1.6 ui-monospace,monospace',
      'white-space:pre-line', 'letter-spacing:0.04em',
      'box-shadow:0 0 26px rgba(0,243,255,0.08)',
    ].join(';');

    // Ряд сложности
    const diffRow = document.createElement('div');
    diffRow.style.cssText =
      'display:flex;gap:4px;margin-bottom:6px;flex-wrap:wrap;justify-content:center';

    for (const d of DIFFICULTIES) {
      const chip = document.createElement('button');
      chip.textContent = d.name;
      chip.dataset.diff = String(d.id);
      chip.style.cssText = [
        'flex:1 0 30%', 'padding:8px 3px', 'border-radius:7px', 'cursor:pointer',
        'background:transparent', 'border:1px solid rgba(191,239,245,0.16)',
        'color:rgba(191,239,245,0.5)',
        'font:700 7px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
      ].join(';');
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setDifficulty(d.id);
        this.onDifficultyRef(d.id);
      });
      this.diffChips.push(chip);
      diffRow.appendChild(chip);
    }

    this.diffHint = document.createElement('div');
    this.diffHint.style.cssText =
      'text-align:center;margin-bottom:12px;color:rgba(191,239,245,0.3);font:8px/1.4 ui-monospace,monospace';

    // Главные кнопки
    const play = btn('ИГРАТЬ', actions.onPlay, { primary: true, width: '100%' });
    play.style.marginBottom = '7px';

    const modes = btn('РЕЖИМЫ', actions.onModes, { width: '100%' });
    modes.style.marginBottom = '11px';

    // Сетка разделов
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px';

    const items: Array<{ label: string; action: () => void }> = [
      { label: 'ПРОФИЛЬ', action: actions.onProfile },
      { label: 'РЕЙТИНГ', action: actions.onRating },
      { label: 'КЛАН', action: actions.onClan },
      { label: 'ЧАТ', action: actions.onChat },
      { label: 'ОБУЧЕНИЕ', action: actions.onTutorial },
      { label: 'НАСТРОЙКИ', action: actions.onSettings },
    ];

    for (const it of items) {
      const b = btn(it.label, it.action, { width: '100%' });
      b.style.padding = '12px 8px';
      b.style.fontSize = '10px';
      grid.appendChild(b);
    }

    this.adminBtn = btn('АДМИНКА', () => this.onAdminRef(), {
      width: '100%',
      accent: 'rgba(255,179,0,0.75)',
    });
    this.adminBtn.style.marginTop = '7px';
    this.adminBtn.style.borderColor = 'rgba(255,179,0,0.6)';
    this.adminBtn.style.color = '#FFB300';
    this.adminBtn.style.display = 'none';

    const footer = document.createElement('div');
    footer.textContent = '◄))  ЛУЧШЕ В НАУШНИКАХ  ·  СВАЙП — РЫВОК, ТАП — ИМПУЛЬС';
    footer.style.cssText =
      'margin-top:12px;text-align:center;color:rgba(0,243,255,0.4);font:7px/1.4 ui-monospace,monospace;letter-spacing:0.12em';

    this.root.appendChild(brand);
    this.root.appendChild(this.hero);
    this.root.appendChild(diffRow);
    this.root.appendChild(this.diffHint);
    this.root.appendChild(play);
    this.root.appendChild(modes);
    this.root.appendChild(grid);
    this.root.appendChild(this.adminBtn);
    this.root.appendChild(footer);
    host.appendChild(this.root);

    this.setDifficulty(1);
  }

  setDifficulty(diff: number): void {
    this.diff = diff;

    for (const chip of this.diffChips) {
      const active = Number(chip.dataset.diff) === diff;
      chip.style.borderColor = active ? 'rgba(255,179,0,0.85)' : 'rgba(191,239,245,0.16)';
      chip.style.color = active ? '#FFB300' : 'rgba(191,239,245,0.5)';
      chip.style.background = active ? 'rgba(38,26,0,0.55)' : 'transparent';
    }

    const found = DIFFICULTIES.find((x) => x.id === diff);
    this.diffHint.textContent = found === undefined ? '' : found.hint;
  }

  get difficulty(): number {
    return this.diff;
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
  }

  refresh(data: SaveData): void {
    const title = titleName(data.meta.title);
    const diff = DIFFICULTIES.find((x) => x.id === this.diff);

    this.hero.textContent =
      `ОПЕРАТОР · ${title}\n` +
      `УРОВЕНЬ ${data.progress.level}   ·   БИТЫ ${data.totals.bits}\n` +
      `РЕКОРД ${data.best.score}   ·   СЕКТОР ${data.best.sector}\n` +
      `СЛОЖНОСТЬ ${diff === undefined ? '—' : diff.name}`;

    this.adminBtn.style.display = data.admin.role === 'dev' ? 'block' : 'none';
  }
}
