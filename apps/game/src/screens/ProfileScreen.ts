import { allRanks, overallRank } from '@vb/sim';
import type { RankState } from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';
import { titleName, paletteById } from '../meta/cosmetics';
import { btn, cardEl, sectionTitle, screenShell } from '../ui/kit';

export interface ProfileActions {
  onBack: () => void;
  onAccount: () => void;
  onTree: () => void;
  onAchievements: () => void;
  onCosmetics: () => void;
}

const CLAN_KEY = 'vb.clan.v1';
const CODEX_KEY = 'vb.codex.v1';

function clanLevel(): number {
  try {
    const raw = localStorage.getItem(CLAN_KEY);
    if (raw === null) return 0;

    const parsed = JSON.parse(raw) as { level?: unknown };
    return typeof parsed.level === 'number' ? parsed.level : 0;
  } catch {
    return 0;
  }
}

function codexCount(): number {
  try {
    const raw = localStorage.getItem(CODEX_KEY);
    if (raw === null) return 0;

    const parsed = JSON.parse(raw) as { seen?: unknown };
    return Array.isArray(parsed.seen) ? parsed.seen.length : 0;
  } catch {
    return 0;
  }
}

function tierColor(step: number): string {
  if (step < 0) return 'rgba(191,239,245,0.3)';
  if (step <= 1) return '#8b93a3';
  if (step === 2) return '#c88a4b';
  if (step === 3) return '#a9c2d4';
  if (step === 4) return '#00F3FF';
  if (step === 5) return '#B44BFF';
  if (step === 6) return '#FF0055';
  return '#FFB300';
}

/** Профиль: сводный ранг, шесть аспектов и переходы в разделы. */
export class ProfileScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly save: SaveStore;
  private readonly actions: ProfileActions;

  constructor(host: HTMLElement, save: SaveStore, actions: ProfileActions) {
    this.save = save;
    this.actions = actions;

    const shell = screenShell('ПРОФИЛЬ', actions.onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) this.render();
  }

  private render(): void {
    this.body.textContent = '';

    const d = this.save.data;
    const clan = clanLevel();
    const codex = codexCount();
    const overall = overallRank(d, clan, codex);
    const ranks = allRanks(d, clan, codex);

    // — Карточка оператора —
    const head = cardEl();
    head.style.background = 'linear-gradient(160deg, rgba(0,40,52,0.55), rgba(0,0,0,0.55))';

    const title = document.createElement('div');
    title.textContent = titleName(d.meta.title);
    title.style.cssText = [
      'color:#FFB300', 'font:700 13px/1.2 ui-monospace,monospace',
      'letter-spacing:0.1em',
    ].join(';');

    const line = document.createElement('div');
    line.textContent =
      `УРОВЕНЬ ${d.progress.level}   ·   БИТЫ ${d.totals.bits}\n` +
      `РАНГ ${overall.tier}   ·   ПАЛИТРА ${paletteById(d.meta.palette).name}`;
    line.style.cssText = [
      'margin-top:6px', 'color:rgba(191,239,245,0.65)',
      'font:10px/1.6 ui-monospace,monospace', 'white-space:pre-line',
    ].join(';');

    head.appendChild(title);
    head.appendChild(line);
    this.body.appendChild(head);

    // — Ранги —
    this.body.appendChild(sectionTitle('РАНГИ · восемь ступеней'));

    const rankBox = cardEl();
    for (const r of ranks) {
      rankBox.appendChild(this.rankRow(r));
    }
    this.body.appendChild(rankBox);

    // — Статистика —
    this.body.appendChild(sectionTitle('СТАТИСТИКА'));

    const statsBox = cardEl();
    const rows: Array<[string, string]> = [
      ['РЕКОРД', String(d.best.score)],
      ['ЛУЧШИЙ СЕКТОР', String(d.best.sector)],
      ['УБИТО ВСЕГО', String(d.totals.kills)],
      ['ПАРИРОВАНО', String(d.totals.parries)],
      ['ЗАБЕГОВ', String(d.totals.runs)],
      ['РЕШЁТКА', `${codex} образцов`],
    ];

    for (const [k, v] of rows) {
      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'justify-content:space-between', 'gap:10px',
        'padding:6px 0', 'border-bottom:1px solid rgba(0,243,255,0.06)',
        'font:10px/1.4 ui-monospace,monospace',
      ].join(';');

      const key = document.createElement('span');
      key.textContent = k;
      key.style.color = 'rgba(191,239,245,0.5)';

      const val = document.createElement('span');
      val.textContent = v;
      val.style.color = '#BFEFF5';

      row.appendChild(key);
      row.appendChild(val);
      statsBox.appendChild(row);
    }
    this.body.appendChild(statsBox);

    // — Переходы —
    this.body.appendChild(sectionTitle('РАЗДЕЛЫ'));

    const nav = cardEl();
    const items: Array<{ label: string; action: () => void }> = [
      { label: 'ДЕРЕВО РАЗВИТИЯ', action: this.actions.onTree },
      { label: 'ДОСТИЖЕНИЯ', action: this.actions.onAchievements },
      { label: 'КОСМЕТИКА', action: this.actions.onCosmetics },
      { label: 'АККАУНТ', action: this.actions.onAccount },
    ];

    for (const it of items) {
      const b = btn(it.label, it.action, { width: '100%' });
      b.style.marginBottom = '6px';
      b.style.padding = '11px 10px';
      b.style.fontSize = '10px';
      nav.appendChild(b);
    }
    this.body.appendChild(nav);
  }

  private rankRow(r: RankState): HTMLDivElement {
    const row = document.createElement('div');
    row.style.cssText = 'padding:7px 0;border-bottom:1px solid rgba(0,243,255,0.06)';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:baseline;gap:8px';

    const name = document.createElement('div');
    name.textContent = r.aspect.name;
    name.style.cssText = [
      'flex:1;min-width:0',
      'color:rgba(191,239,245,0.7)',
      'font:700 9px/1.2 ui-monospace,monospace;letter-spacing:0.08em',
    ].join(';');

    const tier = document.createElement('div');
    tier.textContent = r.tier;
    tier.style.cssText = [
      `color:${tierColor(r.step)}`,
      'font:700 9px/1.2 ui-monospace,monospace;letter-spacing:0.06em',
    ].join(';');

    top.appendChild(name);
    top.appendChild(tier);

    const bar = document.createElement('div');
    bar.style.cssText = [
      'margin-top:5px', 'height:3px', 'border-radius:2px', 'overflow:hidden',
      'background:rgba(191,239,245,0.12)',
    ].join(';');

    const fill = document.createElement('div');
    fill.style.cssText = [
      'height:100%',
      `width:${(r.progress * 100).toFixed(1)}%`,
      `background:${tierColor(r.step)}`,
    ].join(';');
    bar.appendChild(fill);

    const foot = document.createElement('div');
    foot.textContent =
      r.next === null
        ? `${r.value}  ·  максимум`
        : `${r.value} / ${r.next}  ·  ${r.aspect.hint}`;
    foot.style.cssText = [
      'margin-top:3px', 'color:rgba(191,239,245,0.35)',
      'font:8px/1.3 ui-monospace,monospace',
    ].join(';');

    row.appendChild(top);
    row.appendChild(bar);
    row.appendChild(foot);
    return row;
  }
}
