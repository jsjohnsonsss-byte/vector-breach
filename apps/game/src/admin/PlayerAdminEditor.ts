import { ATTRIBUTES, BOOSTS, buildCodex } from '@vb/sim';
import { ACH_FAMILIES } from '../meta/AchievementData';
import { TITLES, PALETTES } from '../meta/cosmetics';
import { PERKS } from '../clan/ClanPerks';
import { actionButton, card, panel, title } from './ui';

const SAVE_KEY = 'vb.save.v1';
const CLAN_KEY = 'vb.clan.v1';
const TREE_KEY = 'vb.tree.v2';
const CODEX_KEY = 'vb.codex.v1';
const ACCOUNT_KEY = 'vb.account.v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // приватный режим
  }
}

function reload(): void {
  window.setTimeout(() => window.location.reload(), 120);
}

/**
 * Админская выдача: находит игрока по ID (в офлайне это единственный
 * локальный аккаунт) и выдаёт любые параметры. После изменения данные
 * пишутся в localStorage и приложение перезапускается.
 */
export class PlayerAdminEditor {
  private readonly root: HTMLDivElement;
  private query = '';
  private status = '';
  private statusOk = true;
  private foundId: string | null = null;

  constructor() {
    this.root = document.createElement('div');
    this.root.appendChild(panel('ПОИСК ИГРОКА'));
    this.render();
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.root);
    this.render();
  }

  private say(text: string, ok: boolean): void {
    this.status = text;
    this.statusOk = ok;
    this.render();
  }

  private render(): void {
    this.root.textContent = '';

    const head = panel('ПОИСК ИГРОКА');
    this.root.appendChild(head);

    const box = card();
    box.appendChild(title('ID аккаунта или пусто — текущий', '#00F3FF'));

    const input = document.createElement('input');
    input.type = 'text';
    input.value = this.query;
    input.placeholder = 'нажми «НАЙТИ» или оставь пустым';
    input.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'padding:9px 11px',
      'border-radius:8px', 'background:rgba(0,10,14,0.92)',
      'border:1px solid rgba(0,243,255,0.25)', 'color:#BFEFF5',
      'font:11px/1.3 ui-monospace,monospace', 'outline:none', 'margin-bottom:6px',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('input', () => { this.query = input.value; });

    box.appendChild(input);

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px';
    btnRow.appendChild(actionButton('НАЙТИ', () => this.find()));
    btnRow.appendChild(actionButton('ВЫДАТЬ ВСЁ', () => this.giveAll(), true));
    btnRow.appendChild(actionButton('СБРОС ПРОГРЕССА', () => this.resetAll(), true));
    box.appendChild(btnRow);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'margin-top:8px', 'min-height:12px',
      `color:${this.statusOk ? 'rgba(0,255,156,0.85)' : 'rgba(255,0,85,0.8)'}`,
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');
    box.appendChild(status);

    this.root.appendChild(box);

    if (this.foundId !== null) {
      this.root.appendChild(panel('ИГРОК НАЙДЕН'));
      const info = card();
      info.appendChild(title(this.foundId, '#00FF9C'));
      const stats = readJson<Record<string, unknown>>(SAVE_KEY, {});
      const totals = (stats['totals'] as Record<string, unknown> | undefined) ?? {};
      info.appendChild(this.line(`БИТЫ: ${String(totals['bits'] ?? 0)}`));
      info.appendChild(this.line(`ЗАБЕГОВ: ${String(totals['runs'] ?? 0)}`));
      const progress = (stats['progress'] as Record<string, unknown> | undefined) ?? {};
      info.appendChild(this.line(`УРОВЕНЬ: ${String(progress['level'] ?? 1)}`));
      this.root.appendChild(info);
    }
  }

  private line(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = 'padding:4px 0;color:rgba(191,239,245,0.65);font:9px/1.4 ui-monospace,monospace';
    return el;
  }

  private find(): void {
    const acc = readJson<{ id?: unknown }>(ACCOUNT_KEY, {});
    const id = typeof acc.id === 'string' ? acc.id : '';
    const q = this.query.trim();

    if (q.length > 0 && q !== id) {
      this.foundId = null;
      this.say('игрок с таким ID не найден в локальном аккаунте', false);
      return;
    }

    this.foundId = id;
    this.say(`найден: ${id}`, true);
  }

  private giveAll(): void {
    const acc = readJson<{ id?: string }>(ACCOUNT_KEY, {});
    if (this.foundId === null) this.foundId = acc.id ?? null;
    if (this.foundId === null) {
      this.say('сначала найди игрока', false);
      return;
    }

    // — Сохранение игрока —
    const save = readJson<Record<string, unknown>>(SAVE_KEY, {});
    save['totals'] = { runs: 999, kills: 99999, parries: 99999, deaths: 0, bits: 999999 };
    save['best'] = { score: 999999, sector: 30, kills: 99999, parries: 99999 };
    save['progress'] = { level: 50, xp: 0 };
    save['meta'] = {
      title: 'eternal',
      palette: 'cyan',
      achievements: ACH_FAMILIES.flatMap((f) => f.steps.map((_, i) => `${f.id}_${i + 1}`)),
      notified: [],
    };
    save['flags'] = { tutorialSeen: true, prologueSeen: true, endingSeen: true };
    save['stats'] = {
      runs: 999, kills: 99999, parries: 99999, deaths: 0,
      bestSector: 30, bestScore: 999999, peakOverdrive: 12,
      codexFound: buildCodex().length, clanLevel: 30, treeLevels: 1000, bitsEarned: 999999,
    };
    save['schema'] = 4;
    save['version'] = 99;
    writeJson(SAVE_KEY, save);

    // — Дерево —
    const tree = readJson<Record<string, unknown>>(TREE_KEY, {});
    tree['version'] = 2;
    tree['boosts'] = new Array(BOOSTS.length).fill(5);
    tree['attrs'] = new Array(ATTRIBUTES.length).fill(20);
    writeJson(TREE_KEY, tree);

    // — Кодекс —
    const codex = readJson<Record<string, unknown>>(CODEX_KEY, {});
    const ids = buildCodex().map((e) => e.id);
    codex['version'] = 1;
    codex['seen'] = ids;
    codex['claimed'] = ids;
    writeJson(CODEX_KEY, codex);

    // — Клан —
    const clan = readJson<Record<string, unknown> | null>(CLAN_KEY, null);
    if (clan !== null) {
      clan['level'] = 30;
      clan['cxp'] = 999999;
      clan['cp'] = 999999;
      clan['perks'] = PERKS.map((p) => p.id);
      clan['equipped'] = {};
      writeJson(CLAN_KEY, clan);
    }

    this.say('выдано всё: Биты, уровни, дерево, кодекс, клан. Перезапуск…', true);
    reload();
  }

  private resetAll(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(TREE_KEY);
      localStorage.removeItem(CODEX_KEY);
    } catch {
      // приватный режим
    }
    this.say('прогресс сброшен. Перезапуск…', true);
    reload();
  }
}
