import { ACHIEVEMENTS, FAMILIES, metricValue, type Metric } from '../meta/achievements';
import type { SaveStore } from '../save/SaveStore';
import { t } from '../ui/i18n';

/** Достижения: семейства со ступенями и прогрессом. */
export class AchievementsScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;

  constructor(host: HTMLElement, save: SaveStore, onBack: () => void) {
    this.save = save;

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
    caption.textContent = t('achievements');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:14px 16px calc(24px + env(safe-area-inset-bottom))',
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

    for (const fam of FAMILIES) {
      const head = document.createElement('div');
      head.style.cssText = [
        'margin:14px 0 8px', 'color:rgba(0,243,255,0.75)',
        'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.2em',
      ].join(';');
      head.textContent = fam.title;
      this.body.appendChild(head);

      const current = metricValue(d, fam.metric as Metric);

      for (const a of ACHIEVEMENTS) {
        if (a.familyId !== fam.id) continue;

        const done = d.meta.achievements.indexOf(a.id) >= 0;
        const row = document.createElement('div');
        row.style.cssText = [
          'display:flex', 'justify-content:space-between', 'align-items:center',
          'gap:10px', 'padding:8px 10px', 'margin-bottom:5px', 'border-radius:6px',
          `border:1px solid ${done ? 'rgba(0,243,255,0.4)' : 'rgba(191,239,245,0.12)'}`,
          `background:${done ? 'rgba(0,40,52,0.5)' : 'rgba(0,0,0,0.35)'}`,
          'font:11px/1.35 ui-monospace,monospace',
        ].join(';');

        const left = document.createElement('div');
        left.style.cssText = 'flex:1';

        const name = document.createElement('div');
        name.textContent = a.title;
        name.style.cssText = `color:${done ? '#00F3FF' : 'rgba(191,239,245,0.5)'}`;

        const prog = document.createElement('div');
        const shown = Math.min(current, a.step);
        prog.textContent = `${shown} / ${a.step}`;
        prog.style.cssText =
          'margin-top:3px;color:rgba(191,239,245,0.35);font:9px/1 ui-monospace,monospace';

        left.appendChild(name);
        left.appendChild(prog);

        const reward = document.createElement('div');
        reward.textContent = done ? '✓' : a.rewardBits > 0 ? `+${a.rewardBits}` : '—';
        reward.style.cssText = [
          'min-width:38px', 'text-align:right',
          `color:${done ? '#00FF9C' : 'rgba(191,239,245,0.45)'}`,
          'font:700 10px/1 ui-monospace,monospace',
        ].join(';');

        row.appendChild(left);
        row.appendChild(reward);
        this.body.appendChild(row);
      }
    }
  }
}
