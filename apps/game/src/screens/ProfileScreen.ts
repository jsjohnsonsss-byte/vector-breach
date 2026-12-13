import type { SaveStore } from '../save/SaveStore';
import { ACHIEVEMENT_TOTAL } from '../meta/achievements';
import { titleName, paletteById } from '../meta/cosmetics';
import { t } from '../ui/i18n';

export interface ProfileActions {
  onBack: () => void;
  onAccount: () => void;
  onTree: () => void;
  onAchievements: () => void;
  onCosmetics: () => void;
}

/** Профиль: уровень, опыт, сводка, вход в аккаунт, развитие и косметику. */
export class ProfileScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;
  private readonly actions: ProfileActions;

  constructor(host: HTMLElement, save: SaveStore, actions: ProfileActions) {
    this.save = save;
    this.actions = actions;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(5,5,8,0.97)', 'z-index:9991',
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
    back.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      actions.onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('profile');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:16px 16px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible) this.render();
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private render(): void {
    const d = this.save.data;
    this.body.textContent = '';

    const title = titleName(d.meta.title);
    const pal = paletteById(d.meta.palette);

    const card = document.createElement('div');
    card.style.cssText = [
      'padding:14px', 'border:1px solid rgba(0,243,255,0.25)', 'border-radius:10px',
      'background:rgba(0,0,0,0.45)',
    ].join(';');

    const lvl = document.createElement('div');
    lvl.textContent = `${t('level')} ${d.progress.level}`;
    lvl.style.cssText = 'color:#00F3FF;font:700 20px/1 ui-monospace,monospace;letter-spacing:0.1em';

    const titleEl = document.createElement('div');
    titleEl.textContent = title;
    titleEl.style.cssText =
      'margin-top:6px;color:#FFB300;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.16em';

    const palEl = document.createElement('div');
    palEl.textContent = `${t('palette')}: ${pal.name}`;
    palEl.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.55);font:10px/1 ui-monospace,monospace;letter-spacing:0.1em';

    const xpBar = document.createElement('div');
    xpBar.style.cssText =
      'margin-top:12px;height:4px;background:rgba(191,239,245,0.14);border-radius:2px;overflow:hidden';

    const need = 45 * d.progress.level * d.progress.level;
    const prev = 45 * (d.progress.level - 1) * (d.progress.level - 1);
    const frac = need > prev ? Math.min(1, (d.progress.xp - prev) / (need - prev)) : 1;

    const xpFill = document.createElement('div');
    xpFill.style.cssText = `height:100%;width:${(frac * 100).toFixed(1)}%;background:#00F3FF`;
    xpBar.appendChild(xpFill);

    const xpText = document.createElement('div');
    xpText.textContent = `XP ${d.progress.xp}`;
    xpText.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace';

    card.appendChild(lvl);
    card.appendChild(titleEl);
    card.appendChild(palEl);
    card.appendChild(xpBar);
    card.appendChild(xpText);
    this.body.appendChild(card);

    this.section(t('stats'));
    this.row(t('record'), String(d.best.score));
    this.row(t('sector'), String(d.best.sector));
    this.row(t('kills'), String(d.totals.kills));
    this.row(t('parries'), String(d.totals.parries));
    this.row(t('runs'), String(d.totals.runs));
    this.row(t('deaths'), String(d.stats.deaths));
    this.row(t('peak'), `x${d.stats.maxOverdrive.toFixed(1)}`);
    this.row(t('bits'), String(d.totals.bits));

    this.section(t('meta'));
    this.button(t('account'), () => this.actions.onAccount());
    this.button(t('tree'), () => this.actions.onTree());
    this.button(`${t('achievements')}  ${d.meta.achievements.length}/${ACHIEVEMENT_TOTAL}`, () =>
      this.actions.onAchievements(),
    );
    this.button(t('cosmetics'), () => this.actions.onCosmetics());
  }

  private section(title: string): void {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = [
      'margin:18px 0 6px', 'color:rgba(0,243,255,0.75)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
    ].join(';');
    this.body.appendChild(el);
  }

  private row(label: string, value: string): void {
    const el = document.createElement('div');
    el.style.cssText = [
      'display:flex', 'justify-content:space-between', 'gap:12px',
      'padding:8px 0', 'border-bottom:1px solid rgba(0,243,255,0.07)',
      'font:11px/1.4 ui-monospace,monospace', 'color:#BFEFF5',
    ].join(';');

    const l = document.createElement('span');
    l.textContent = label;
    l.style.color = 'rgba(191,239,245,0.6)';

    const v = document.createElement('span');
    v.textContent = value;
    v.style.color = '#00F3FF';

    el.appendChild(l);
    el.appendChild(v);
    this.body.appendChild(el);
  }

  private button(label: string, onTap: () => void): void {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'width:100%', 'margin-top:10px', 'padding:12px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(0,243,255,0.45)',
      'color:#00F3FF', 'font:700 11px/1 ui-monospace,monospace',
      'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });
    this.body.appendChild(b);
  }
}
