import { DIFFICULTIES } from '@vb/sim';
import { getTrackLibrary } from '@vb/audio';
import type { SaveData } from '../save/SaveStore';
import { readReturnSummary } from '../meta/ReturnLoop';
import { xpForLevel } from '../meta/ProgressEngine';
import { titleName, paletteHex } from '../meta/cosmetics';
import { HeroPreview } from '../ui/HeroPreview';
import { CreditsScreen } from '../ui/CreditsScreen';
import { guardElement } from '../ui/InputLock';
import { btn } from '../ui/kit';

export interface HubActions {
  onPlay: () => void;
  onModes: () => void;
  onTutorial: () => void;
  onProfile: () => void;
  onCosmetics: () => void;
  onCodex: () => void;
  onBosses: () => void;
  onChat: () => void;
  onClan: () => void;
  onAuction: () => void;
  onRating: () => void;
  onSettings: () => void;
  onAdmin: () => void;
  onDifficulty: (diff: number) => void;
}

function readClanCp(): number {
  try {
    const raw = localStorage.getItem('vb.clan.v1');
    if (raw === null) return 0;

    const parsed = JSON.parse(raw) as { cp?: unknown };
    return typeof parsed.cp === 'number' ? Math.round(parsed.cp) : 0;
  } catch {
    return 0;
  }
}

/**
 * Главное меню: кошелёк и опыт над витриной, сам герой, сводка, стрик,
 * сложность и разделы. При появлении гасит HUD боя и блокирует касания.
 */
export class HubScreen {
  private readonly root: HTMLDivElement;
  private readonly hero: HeroPreview;
  private readonly info: HTMLDivElement;
  private readonly walletBits: HTMLDivElement;
  private readonly walletLevel: HTMLDivElement;
  private readonly walletFill: HTMLDivElement;
  private readonly walletHint: HTMLDivElement;
  private readonly returnBox: HTMLDivElement;
  private readonly adminBtn: HTMLButtonElement;
  private readonly credits: CreditsScreen;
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
      'background:radial-gradient(circle at 50% 26%, rgba(0,36,48,0.6), rgba(5,5,8,0.96) 72%)',
      'z-index:9990', 'font-family:ui-monospace,monospace',
      'padding:calc(12px + env(safe-area-inset-top)) 14px calc(12px + env(safe-area-inset-bottom))',
      'box-sizing:border-box', 'pointer-events:auto', 'overflow-y:auto',
      'overflow-x:hidden',
    ].join(';');

    const brand = document.createElement('div');
    brand.style.cssText = 'text-align:center;margin-bottom:4px';

    const title = document.createElement('div');
    title.textContent = 'VECTOR BREACH';
    title.style.cssText = [
      'color:#00F3FF', 'font:700 22px/1.1 ui-monospace,monospace',
      'letter-spacing:0.18em',
      'text-shadow:0 0 18px rgba(0,243,255,0.55), 0 0 46px rgba(0,243,255,0.22)',
    ].join(';');

    const sub = document.createElement('div');
    sub.textContent = 'НЕОНОВЫЙ ВЗЛОМ';
    sub.style.cssText =
      'margin-top:5px;color:rgba(191,239,245,0.45);font:7px/1 ui-monospace,monospace;letter-spacing:0.36em';

    brand.appendChild(title);
    brand.appendChild(sub);

    // — Кошелёк и опыт —
    const wallet = document.createElement('div');
    wallet.style.cssText = [
      'padding:7px 11px', 'margin-bottom:8px', 'border-radius:10px',
      'border:1px solid rgba(0,243,255,0.18)', 'background:rgba(0,0,0,0.45)',
    ].join(';');

    const wrow = document.createElement('div');
    wrow.style.cssText = 'display:flex;align-items:baseline;gap:8px';

    this.walletBits = document.createElement('div');
    this.walletBits.style.cssText =
      'flex:1;color:#FFB300;font:700 11px/1 ui-monospace,monospace;letter-spacing:0.06em';

    this.walletLevel = document.createElement('div');
    this.walletLevel.style.cssText =
      'color:rgba(191,239,245,0.65);font:9px/1 ui-monospace,monospace;letter-spacing:0.08em';

    wrow.appendChild(this.walletBits);
    wrow.appendChild(this.walletLevel);

    const wbar = document.createElement('div');
    wbar.style.cssText =
      'margin-top:6px;height:4px;border-radius:2px;background:rgba(191,239,245,0.12);overflow:hidden';

    this.walletFill = document.createElement('div');
    this.walletFill.style.cssText =
      'height:100%;width:0%;background:#00F3FF;transition:width 160ms linear';
    wbar.appendChild(this.walletFill);

    this.walletHint = document.createElement('div');
    this.walletHint.style.cssText =
      'margin-top:4px;color:rgba(191,239,245,0.35);font:7px/1.3 ui-monospace,monospace';

    wallet.appendChild(wrow);
    wallet.appendChild(wbar);
    wallet.appendChild(this.walletHint);

    // — Витрина героя —
    const stage = document.createElement('div');
    stage.style.cssText = [
      'position:relative', 'margin:2px auto 6px', 'width:100%', 'max-width:260px',
      'display:flex', 'justify-content:center',
    ].join(';');

    const glow = document.createElement('div');
    glow.style.cssText = [
      'position:absolute', 'inset:6% 18%', 'border-radius:50%',
      'background:radial-gradient(circle, rgba(0,243,255,0.16), rgba(0,243,255,0) 70%)',
      'pointer-events:none',
    ].join(';');

    stage.appendChild(glow);
    this.hero = new HeroPreview(stage, 148);

    this.info = document.createElement('div');
    this.info.style.cssText = [
      'padding:10px 12px', 'margin-bottom:8px', 'border-radius:11px',
      'border:1px solid rgba(0,243,255,0.2)',
      'background:linear-gradient(160deg, rgba(0,40,52,0.5), rgba(0,0,0,0.55))',
      'color:#9fe9f2', 'font:10px/1.6 ui-monospace,monospace',
      'white-space:pre-line', 'letter-spacing:0.04em', 'text-align:center',
    ].join(';');

    this.returnBox = document.createElement('div');
    this.returnBox.style.cssText = [
      'padding:9px 11px', 'margin-bottom:10px', 'border-radius:10px',
      'border:1px solid rgba(255,179,0,0.25)',
      'background:rgba(24,14,0,0.42)',
      'color:#BFEFF5', 'font:9px/1.55 ui-monospace,monospace',
      'white-space:pre-line', 'letter-spacing:0.03em',
    ].join(';');
    this.returnBox.style.display = 'none';

    const diffRow = document.createElement('div');
    diffRow.style.cssText =
      'display:flex;gap:4px;margin-bottom:5px;flex-wrap:wrap;justify-content:center';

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
      'text-align:center;margin-bottom:10px;color:rgba(191,239,245,0.3);font:8px/1.4 ui-monospace,monospace';

    const play = btn('ИГРАТЬ', actions.onPlay, { primary: true, width: '100%' });
    play.style.marginBottom = '6px';

    const modes = btn('РЕЖИМЫ', actions.onModes, { width: '100%' });
    modes.style.marginBottom = '9px';

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px';

    const items: Array<{ label: string; action: () => void }> = [
      { label: 'ПРОФИЛЬ', action: actions.onProfile },
      { label: 'КОСМЕТИКА', action: actions.onCosmetics },
      { label: 'КОДЕКС', action: actions.onCodex },
      { label: 'СТРАЖИ', action: actions.onBosses },
      { label: 'РЕЙТИНГ', action: actions.onRating },
      { label: 'КЛАН', action: actions.onClan },
      { label: 'АУКЦИОН', action: actions.onAuction },
      { label: 'ЧАТ', action: actions.onChat },
      { label: 'ОБУЧЕНИЕ', action: actions.onTutorial },
      { label: 'НАСТРОЙКИ', action: actions.onSettings },
    ];

    for (const it of items) {
      const b = btn(it.label, it.action, { width: '100%' });
      b.style.padding = '11px 4px';
      b.style.fontSize = '9px';
      b.style.letterSpacing = '0.06em';
      grid.appendChild(b);
    }

    this.adminBtn = btn('АДМИНКА', () => this.onAdminRef(), {
      width: '100%', accent: 'rgba(255,179,0,0.75)',
    });
    this.adminBtn.style.marginTop = '6px';
    this.adminBtn.style.borderColor = 'rgba(255,179,0,0.6)';
    this.adminBtn.style.color = '#FFB300';
    this.adminBtn.style.display = 'none';

    const creditsBtn = btn('КРЕДИТЫ', () => this.credits.show(), { width: '100%' });
    creditsBtn.style.marginTop = '6px';
    creditsBtn.style.padding = '9px 8px';
    creditsBtn.style.fontSize = '9px';
    creditsBtn.style.color = 'rgba(191,239,245,0.45)';

    const footer = document.createElement('div');
    footer.textContent = '◄))  ЛУЧШЕ В НАУШНИКАХ  ·  СВАЙП — РЫВОК, ТАП — ИМПУЛЬС';
    footer.style.cssText =
      'margin-top:9px;text-align:center;color:rgba(0,243,255,0.35);font:7px/1.4 ui-monospace,monospace;letter-spacing:0.12em';

    this.root.appendChild(brand);
    this.root.appendChild(wallet);
    this.root.appendChild(stage);
    this.root.appendChild(this.info);
    this.root.appendChild(this.returnBox);
    this.root.appendChild(diffRow);
    this.root.appendChild(this.diffHint);
    this.root.appendChild(play);
    this.root.appendChild(modes);
    this.root.appendChild(grid);
    this.root.appendChild(this.adminBtn);
    this.root.appendChild(creditsBtn);
    this.root.appendChild(footer);
    host.appendChild(this.root);

    this.credits = new CreditsScreen(host);

    this.setDifficulty(1);
  }

  setDifficulty(diff: number): void {
    this.diff = diff;
    getTrackLibrary().setActiveDifficulty(diff);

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
    this.hero.setVisible(visible);

    if (!visible) {
      this.credits.hide();
      return;
    }

    const huds = document.querySelectorAll<HTMLElement>('[data-hud="run"]');
    huds.forEach((el) => {
      el.style.display = 'none';
    });

    guardElement(this.root, 400);
  }

  refresh(data: SaveData): void {
    const title = titleName(data.meta.title);
    const diff = DIFFICULTIES.find((x) => x.id === this.diff);
    const track = getTrackLibrary().resolveFor(this.diff);

    this.hero.setPalette(paletteHex(data.meta.palette));

    // Кошелёк и опыт
    const level = Math.max(1, data.progress.level);
    const xp = Math.max(0, data.progress.xp);
    const need = xpForLevel(level);
    const frac = need > 0 ? Math.min(1, xp / need) : 0;
    const cp = readClanCp();

    this.walletBits.textContent = `◆ БИТЫ ${data.totals.bits}`;
    this.walletLevel.textContent = `УР. ${level}${cp > 0 ? `  ·  CP ${cp}` : ''}`;
    this.walletFill.style.width = `${(frac * 100).toFixed(1)}%`;
    this.walletHint.textContent =
      `ОПЫТ ${Math.floor(xp)} / ${need}` + (cp > 0 ? '   ·   КЛАНОВЫЕ CP' : '');

    this.info.textContent =
      `УРОВЕНЬ ${data.progress.level}   ·   БИТЫ ${data.totals.bits}\n` +
      `${title}\n` +
      `РЕКОРД ${data.best.score}   ·   СЕКТОР ${data.best.sector}\n` +
      `СЛОЖНОСТЬ ${diff === undefined ? '—' : diff.name}   ·   ${track.name}`;

    const r = readReturnSummary();

    if (r.streak === 0 && r.quests.length === 0) {
      this.returnBox.style.display = 'none';
    } else {
      const lines: string[] = [
        `СТРИК ${r.streak}   ·   ЛУЧШИЙ ${r.best}   ·   ЗАВТРА +${r.nextReward} БИТ`,
        'ЗАДАНИЯ ДНЯ',
      ];

      for (const q of r.quests) {
        lines.push(`${q.done ? '✓' : '·'} ${q.label}  ${q.progress}/${q.target}  (+${q.reward})`);
      }

      this.returnBox.textContent = lines.join('\n');
      this.returnBox.style.display = 'block';
    }

    this.adminBtn.style.display = data.admin.role === 'dev' ? 'block' : 'none';
  }
}
