import type { SaveStore } from '../save/SaveStore';
import {
  ACH_FAMILIES,
  entries,
  familyTotal,
  statValue,
  type AchEntry,
  type AchFamily,
} from '../meta/AchievementData';
import { screenShell, sectionTitle } from '../ui/kit';

/**
 * Достижения по семействам: восемь ступеней в каждом, прогресс и
 * кнопка получения. Забранные помечаются и больше не предлагаются.
 */
export class AchievementsScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;
  private status = '';

  constructor(host: HTMLElement, save: SaveStore, onBack: () => void) {
    this.save = save;

    const shell = screenShell('ДОСТИЖЕНИЯ', onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.status = '';
      this.render();
    }
  }

  private render(): void {
    this.body.textContent = '';

    const d = this.save.data;
    const list: AchEntry[] = entries(d.stats, d.meta.achievements);

    let reached = 0;
    let claimed = 0;

    for (const e of list) {
      if (e.reached) reached++;
      if (e.claimed) claimed++;
    }

    const head = document.createElement('div');
    head.textContent =
      `ПОЛУЧЕНО ${claimed} / ${familyTotal()}   ·   ДОСТИГНУТО ${reached}   ·   БИТЫ ${d.totals.bits}`;
    head.style.cssText = [
      'margin-bottom:9px', 'padding:9px 11px', 'border-radius:9px',
      'border:1px solid rgba(255,179,0,0.28)', 'background:rgba(26,16,0,0.5)',
      'color:rgba(255,179,0,0.85)',
      'font:700 9px/1.4 ui-monospace,monospace', 'letter-spacing:0.06em',
    ].join(';');
    this.body.appendChild(head);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'margin-bottom:9px', 'min-height:11px',
      'color:rgba(0,255,156,0.85)', 'font:9px/1.3 ui-monospace,monospace',
    ].join(';');
    this.body.appendChild(status);

    const families: AchFamily[] = ACH_FAMILIES;

    for (const fam of families) {
      const rows: AchEntry[] = [];
      for (const e of list) if (e.familyId === fam.id) rows.push(e);

      const value = statValue(d.stats, fam.metric);

      let done = 0;
      for (const r of rows) if (r.claimed) done++;

      this.body.appendChild(sectionTitle(`${fam.name} · ${done}/${rows.length} · ${fam.hint}`));

      const box = document.createElement('div');
      box.style.cssText = [
        'padding:9px 10px', 'margin-bottom:9px', 'border-radius:9px',
        'border:1px solid rgba(191,239,245,0.1)', 'background:rgba(0,0,0,0.32)',
      ].join(';');

      for (const e of rows) box.appendChild(this.row(e, value));
      this.body.appendChild(box);
    }

    const note = document.createElement('div');
    note.textContent = 'Ступени считаются по накопленным метрикам. Награда выдаётся один раз.';
    note.style.cssText =
      'margin-top:8px;color:rgba(191,239,245,0.28);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private row(e: AchEntry, value: number): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = [
      'display:flex', 'align-items:center', 'gap:8px', 'padding:5px 0',
      'border-bottom:1px solid rgba(191,239,245,0.05)',
    ].join(';');

    const tier = document.createElement('div');
    tier.textContent = String(e.tier);
    tier.style.cssText = [
      'min-width:14px',
      `color:${e.claimed ? 'rgba(0,255,156,0.7)' : e.reached ? '#FFB300' : 'rgba(191,239,245,0.25)'}`,
      'font:700 8px/1 ui-monospace,monospace',
    ].join(';');

    const info = document.createElement('div');
    info.style.cssText = 'flex:1;min-width:0';

    const nm = document.createElement('div');
    nm.textContent = String(e.step);
    nm.style.cssText = [
      `color:${e.claimed ? 'rgba(0,255,156,0.75)' : e.reached ? '#FFB300' : 'rgba(191,239,245,0.55)'}`,
      'font:700 9px/1.3 ui-monospace,monospace',
    ].join(';');

    const prog = document.createElement('div');
    prog.textContent = `${Math.min(value, e.step)} / ${e.step}   ·   +${e.reward} БИТ`;
    prog.style.cssText = [
      'margin-top:2px', 'color:rgba(191,239,245,0.35)',
      'font:8px/1.2 ui-monospace,monospace',
    ].join(';');

    info.appendChild(nm);
    info.appendChild(prog);

    const btn = document.createElement('button');
    btn.textContent = e.claimed ? 'ПОЛУЧЕНО' : e.reached ? 'ЗАБРАТЬ' : '—';
    btn.disabled = e.claimed || !e.reached;
    btn.style.cssText = [
      'min-width:70px', 'padding:6px 8px', 'border-radius:5px',
      'background:transparent', 'cursor:pointer',
      `border:1px solid ${e.claimed || !e.reached ? 'rgba(191,239,245,0.14)' : 'rgba(255,179,0,0.75)'}`,
      `color:${e.claimed ? 'rgba(0,255,156,0.6)' : e.reached ? '#FFB300' : 'rgba(191,239,245,0.22)'}`,
      'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
    ].join(';');

    if (e.reached && !e.claimed) {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.claim(e);
      });
    }

    row.appendChild(tier);
    row.appendChild(info);
    row.appendChild(btn);
    return row;
  }

  private claim(e: AchEntry): void {
    const d = this.save.data;

    if (d.meta.achievements.indexOf(e.id) >= 0) {
      this.status = 'уже получено';
      this.render();
      return;
    }

    d.meta.achievements.push(e.id);
    this.save.addBits(e.reward);
    this.status = `получено: +${e.reward} БИТ`;
    this.render();
  }
}
