import type { LeaderboardEntry } from '../net/ApiClient';
import { t } from '../ui/i18n';

export interface LeaderboardSource {
  load: () => Promise<LeaderboardEntry[]>;
  ownId: () => string;
}

/** Рейтинг по текущему сиду: место, ник, счёт, сектор, проверка. */
export class LeaderboardScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly source: LeaderboardSource;
  private loading = false;

  constructor(host: HTMLElement, source: LeaderboardSource, onBack: () => void) {
    this.source = source;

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
      onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('rating');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:12px 14px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) void this.refresh();
  }

  private async refresh(): Promise<void> {
    if (this.loading) return;
    this.loading = true;

    this.body.textContent = '';
    this.note('загрузка…');

    try {
      const list = await this.source.load();
      this.render(list);
    } catch {
      this.body.textContent = '';
      this.note('не удалось загрузить рейтинг');
    } finally {
      this.loading = false;
    }
  }

  private render(list: LeaderboardEntry[]): void {
    this.body.textContent = '';
    const own = this.source.ownId();

    if (list.length === 0) {
      this.note(t('boardEmpty'));
    }

    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const mine = e.id === own && !e.ref;

      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:9px',
        'padding:9px 10px', 'margin-bottom:5px', 'border-radius:7px',
        `border:1px solid ${mine ? 'rgba(0,243,255,0.6)' : 'rgba(191,239,245,0.1)'}`,
        `background:${mine ? 'rgba(0,40,52,0.5)' : 'rgba(0,0,0,0.3)'}`,
      ].join(';');

      const rank = document.createElement('div');
      rank.textContent = String(i + 1);
      rank.style.cssText = [
        'min-width:22px', 'text-align:right',
        `color:${i < 3 ? '#FFB300' : 'rgba(191,239,245,0.4)'}`,
        'font:700 11px/1 ui-monospace,monospace',
      ].join(';');

      const mid = document.createElement('div');
      mid.style.cssText = 'flex:1;min-width:0';

      const name = document.createElement('div');
      name.textContent = e.nickname;
      name.style.cssText = [
        'color:#BFEFF5', 'font:700 11px/1.3 ui-monospace,monospace',
        'letter-spacing:0.06em', 'overflow:hidden', 'text-overflow:ellipsis', 'white-space:nowrap',
      ].join(';');

      const sub = document.createElement('div');
      const mark = e.verified ? '✓' : '…';
      const tag = e.ref ? `  ·  ${e.nickname.includes('ЭТАЛОН') ? 'ЭТАЛОН' : ''}` : '';
      sub.textContent = `${t('sector')} ${e.sector}  ·  ${mark}${tag}`;
      sub.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.38);font:9px/1 ui-monospace,monospace';

      mid.appendChild(name);
      mid.appendChild(sub);

      const score = document.createElement('div');
      score.textContent = String(e.score);
      score.style.cssText = 'color:#00F3FF;font:700 12px/1 ui-monospace,monospace';

      row.appendChild(rank);
      row.appendChild(mid);
      row.appendChild(score);
      this.body.appendChild(row);
    }

    this.note(t('boardNote'));
  }

  private note(text: string): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'margin-top:12px', 'color:rgba(191,239,245,0.35)',
      'font:9px/1.5 ui-monospace,monospace',
    ].join(';');
    this.body.appendChild(el);
  }
}
