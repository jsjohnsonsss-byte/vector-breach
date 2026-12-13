import { DIFFICULTIES } from '@vb/sim';
import type { SaveData } from '../save/SaveStore';
import { titleName } from '../meta/cosmetics';
import { t } from '../ui/i18n';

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

/** Главное меню: кнопки, сводка, выбор сложности, значок наушников. */
export class HubScreen {
  private readonly root: HTMLDivElement;
  private readonly record: HTMLDivElement;
  private readonly adminBtn: HTMLButtonElement;
  private readonly diffBtns: HTMLButtonElement[] = [];
  private readonly diffHint: HTMLDivElement;
  private readonly onAdminRef: () => void;
  private readonly onDifficultyRef: (diff: number) => void;

  private diff = 1;

  constructor(host: HTMLElement, actions: HubActions) {
    this.onAdminRef = actions.onAdmin;
    this.onDifficultyRef = actions.onDifficulty;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed',
      'inset:0',
      'display:none',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'background:radial-gradient(circle at 50% 38%, rgba(0,40,55,0.5), rgba(5,5,8,0.9) 70%)',
      'z-index:9990',
      'font-family:ui-monospace,monospace',
      'padding:16px',
      'box-sizing:border-box',
      'text-align:center',
      'pointer-events:auto',
    ].join(';');

    const title = document.createElement('div');
    title.style.cssText = [
      'color:#00F3FF',
      'font:700 25px/1.1 ui-monospace,monospace',
      'letter-spacing:0.14em',
      'text-shadow:0 0 18px rgba(0,243,255,0.55), 0 0 46px rgba(0,243,255,0.22)',
    ].join(';');
    title.textContent = t('appTitle');

    const sub = document.createElement('div');
    sub.style.cssText = [
      'margin-top:7px',
      'color:rgba(191,239,245,0.62)',
      'font:9px/1 ui-monospace,monospace',
      'letter-spacing:0.34em',
    ].join(';');
    sub.textContent = t('appSubtitle');

    this.record = document.createElement('div');
    this.record.style.cssText = [
      'margin-top:13px',
      'padding:8px 12px',
      'border:1px solid rgba(0,243,255,0.22)',
      'border-radius:8px',
      'background:rgba(0,0,0,0.55)',
      'color:#9fe9f2',
      'font:10px/1.6 ui-monospace,monospace',
      'letter-spacing:0.05em',
      'white-space:pre-line',
      'min-width:212px',
    ].join(';');

    // Ряд сложности: пять кнопок в духе игры.
    const diffRow = document.createElement('div');
    diffRow.style.cssText = 'display:flex;gap:4px;margin-top:12px;max-width:236px;flex-wrap:wrap;justify-content:center';

    for (const d of DIFFICULTIES) {
      const b = document.createElement('button');
      b.textContent = d.name;
      b.dataset.diff = String(d.id);
      b.style.cssText = [
        'flex:1 0 30%',
        'padding:7px 3px',
        'border-radius:6px',
        'cursor:pointer',
        'background:transparent',
        'border:1px solid rgba(191,239,245,0.18)',
        'color:rgba(191,239,245,0.55)',
        'font:700 7px/1 ui-monospace,monospace',
        'letter-spacing:0.06em',
      ].join(';');
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.setDifficulty(d.id);
        this.onDifficultyRef(d.id);
      });
      this.diffBtns.push(b);
      diffRow.appendChild(b);
    }

    this.diffHint = document.createElement('div');
    this.diffHint.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.32);font:8px/1.4 ui-monospace,monospace;letter-spacing:0.06em';

    const play = this.button(t('play'), true, actions.onPlay);
    play.style.marginTop = '12px';

    const modes = this.button(t('modes'), false, actions.onModes);
    modes.style.marginTop = '6px';

    const tutorial = this.button(t('tutorial'), false, actions.onTutorial);
    tutorial.style.marginTop = '6px';

    const rowA = document.createElement('div');
    rowA.style.cssText = 'display:flex;gap:7px;margin-top:6px';

    const profile = this.button(t('profile'), false, actions.onProfile);
    profile.style.minWidth = '101px';

    const rating = this.button(t('rating'), false, actions.onRating);
    rating.style.minWidth = '101px';

    rowA.appendChild(profile);
    rowA.appendChild(rating);

    const rowB = document.createElement('div');
    rowB.style.cssText = 'display:flex;gap:7px;margin-top:6px';

    const clan = this.button(t('clan'), false, actions.onClan);
    clan.style.minWidth = '101px';

    const chat = this.button(t('chat'), false, actions.onChat);
    chat.style.minWidth = '101px';

    rowB.appendChild(clan);
    rowB.appendChild(chat);

    const settings = this.button(t('settings'), false, actions.onSettings);
    settings.style.marginTop = '6px';

    this.adminBtn = this.button(t('admin'), false, () => this.onAdminRef());
    this.adminBtn.style.marginTop = '6px';
    this.adminBtn.style.borderColor = 'rgba(255,179,0,0.7)';
    this.adminBtn.style.color = '#FFB300';
    this.adminBtn.style.display = 'none';

    const phones = document.createElement('div');
    phones.textContent = t('headphones');
    phones.style.cssText = [
      'margin-top:10px',
      'padding:5px 11px',
      'border:1px solid rgba(0,243,255,0.3)',
      'border-radius:20px',
      'color:rgba(0,243,255,0.8)',
      'font:8px/1 ui-monospace,monospace',
      'letter-spacing:0.14em',
      'background:rgba(0,20,26,0.5)',
    ].join(';');

    this.root.appendChild(title);
    this.root.appendChild(sub);
    this.root.appendChild(this.record);
    this.root.appendChild(diffRow);
    this.root.appendChild(this.diffHint);
    this.root.appendChild(play);
    this.root.appendChild(modes);
    this.root.appendChild(tutorial);
    this.root.appendChild(rowA);
    this.root.appendChild(rowB);
    this.root.appendChild(settings);
    this.root.appendChild(this.adminBtn);
    this.root.appendChild(phones);
    host.appendChild(this.root);

    this.setDifficulty(1);
  }

  private button(label: string, primary: boolean, onTap: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'min-width:210px',
      'padding:10px 14px',
      'border-radius:9px',
      'background:transparent',
      `border:1.5px solid ${primary ? 'rgba(0,243,255,0.85)' : 'rgba(0,243,255,0.32)'}`,
      `color:${primary ? '#00F3FF' : 'rgba(191,239,245,0.78)'}`,
      `font:700 ${primary ? 14 : 11}px/1 ui-monospace,monospace`,
      'letter-spacing:0.16em',
      `box-shadow:${primary ? '0 0 22px rgba(0,243,255,0.28) inset, 0 0 18px rgba(0,243,255,0.16)' : 'none'}`,
      'cursor:pointer',
      'pointer-events:auto',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });
    return b;
  }

  /** Подсветка выбранной сложности. */
  setDifficulty(diff: number): void {
    this.diff = diff;

    for (const b of this.diffBtns) {
      const active = Number(b.dataset.diff) === diff;
      b.style.borderColor = active ? 'rgba(255,179,0,0.85)' : 'rgba(191,239,245,0.18)';
      b.style.color = active ? '#FFB300' : 'rgba(191,239,245,0.55)';
      b.style.background = active ? 'rgba(40,28,0,0.5)' : 'transparent';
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
    this.record.textContent =
      `${title}   ·   ${t('level')} ${data.progress.level}\n` +
      `${t('record')}  ${data.best.score}\n` +
      `${t('sector')}  ${data.best.sector}   ·   ${t('kills')}  ${data.best.kills}\n` +
      `${t('parries')}  ${data.best.parries}   ·   ${t('bits')}  ${data.totals.bits}`;

    this.adminBtn.style.display = data.admin.role === 'dev' ? 'block' : 'none';
  }
}
