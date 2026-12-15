import type { ClanSystem } from '../clan/ClanSystem';
import { ClanEmblemPreview } from '../clan/ClanEmblemPreview';
import { normalizeEmblem } from '../clan/EmblemCanvas';

const KEY = 'vb.clan.apps.v1';
const ROSTER_SIZE = 24;

interface RosterClan {
  id: string;
  name: string;
  tag: string;
  level: number;
  members: number;
  minLevel: number;
  open: boolean;
  seed: number;
  hue: number;
  note: string;
}

interface AppRecord {
  clanId: string;
  at: number;
  status: 'pending' | 'accepted' | 'declined';
}

const ADJ = ['НОЧНЫЕ', 'СТАЛЬНЫЕ', 'ПУСТОТНЫЕ', 'ЛЕДЯНЫЕ', 'ЯНТАРНЫЕ', 'ТЕНЕВЫЕ', 'БАГРОВЫЕ', 'ЗОЛОТЫЕ'];
const NOUN = ['ВЕКТОРЫ', 'КОНТУРЫ', 'КЛИНКИ', 'СПИРАЛИ', 'ЯДРА', 'ПРИЗМЫ', 'РАЗЛОМЫ', 'СЕТИ'];

const NOTES = [
  'берём всех, кто не бросает забег на первом секторе',
  'играем вечером, страж дня обязателен',
  'спокойный клан, без требований по времени',
  'нужны парирования, а не скорость',
  'только для тех, кто дошёл до десятого сектора',
  'каждый вносит вклад, иначе исключаем',
];

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function buildRoster(): RosterClan[] {
  const out: RosterClan[] = [];

  for (let i = 0; i < ROSTER_SIZE; i++) {
    const adj = ADJ[i % ADJ.length];
    const noun = NOUN[(i * 3) % NOUN.length];
    const name = `${adj} ${noun}`;
    const tag = name.slice(0, 2).toUpperCase() + String(i + 1);
    const seed = (hash(name) % 9999) + 1;

    out.push({
      id: `clan_${i}`,
      name,
      tag,
      level: 2 + ((i * 7) % 24),
      members: 4 + ((i * 5) % 26),
      minLevel: 1 + (i % 12),
      open: i % 5 !== 0,
      seed,
      hue: (i * 41) % 360,
      note: NOTES[i % NOTES.length],
    });
  }

  return out;
}

function readApps(): AppRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const out: AppRecord[] = [];
    for (const item of parsed) {
      if (typeof item !== 'object' || item === null) continue;

      const rec = item as Record<string, unknown>;
      const clanId = rec['clanId'];
      const at = rec['at'];
      const status = rec['status'];

      if (typeof clanId !== 'string' || typeof at !== 'number') continue;

      out.push({
        clanId,
        at,
        status: status === 'accepted' ? 'accepted' : status === 'declined' ? 'declined' : 'pending',
      });
    }

    return out;
  } catch {
    return [];
  }
}

function writeApps(list: AppRecord[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // приватный режим
  }
}

/**
 * Список кланов: поиск по названию и тегу, условия вступления и подача
 * заявки. Заявка принимается сразу и создаёт клан с этим именем, тегом
 * и эмблемой.
 */
export class ClanBrowserScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly clan: ClanSystem;
  private readonly leave: () => void;
  private readonly joined: () => void;

  private query = '';
  private status = '';
  private readonly roster = buildRoster();

  constructor(host: HTMLElement, clan: ClanSystem, onBack: () => void, onJoined: () => void) {
    this.clan = clan;
    this.leave = onBack;
    this.joined = onJoined;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:calc(12px + env(safe-area-inset-top)) 14px 10px',
      'border-bottom:1px solid rgba(0,243,255,0.16)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = 'НАЗАД';
    back.style.cssText = [
      'padding:8px 11px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      this.leave();
    });

    const cap = document.createElement('div');
    cap.textContent = 'КЛАНЫ';
    cap.style.cssText =
      'flex:1;font:700 12px/1 ui-monospace,monospace;letter-spacing:0.2em;color:#00F3FF';

    head.appendChild(back);
    head.appendChild(cap);

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:12px 14px calc(20px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.body);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.status = '';
      this.render();
    }
  }

  private say(text: string): void {
    this.status = text;
    this.render();
  }

  private render(): void {
    this.body.textContent = '';

    const search = document.createElement('input');
    search.type = 'text';
    search.placeholder = 'поиск по названию или тегу';
    search.value = this.query;
    search.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'padding:10px 12px',
      'margin-bottom:8px', 'border-radius:8px',
      'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(0,243,255,0.25)',
      'color:#BFEFF5', 'font:700 10px/1.2 ui-monospace,monospace',
      'outline:none', 'letter-spacing:0.04em',
    ].join(';');
    search.addEventListener('pointerdown', (e) => e.stopPropagation());
    search.addEventListener('input', () => {
      this.query = search.value;
      this.render();
    });
    this.body.appendChild(search);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText =
      'min-height:12px;margin-bottom:8px;color:rgba(0,255,156,0.85);font:9px/1.3 ui-monospace,monospace';
    this.body.appendChild(status);

    const q = this.query.trim().toLowerCase();
    const apps = readApps();
    const myLevel = this.clan.data === null ? 1 : this.clan.data.level;

    let shown = 0;

    for (const c of this.roster) {
      if (q.length > 0) {
        const hitName = c.name.toLowerCase().indexOf(q) >= 0;
        const hitTag = c.tag.toLowerCase().indexOf(q) >= 0;
        if (!hitName && !hitTag) continue;
      }

      shown++;
      this.body.appendChild(this.card(c, apps, myLevel));
    }

    if (shown === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'ничего не найдено';
      empty.style.cssText =
        'color:rgba(191,239,245,0.35);font:10px/1.5 ui-monospace,monospace;margin-top:8px';
      this.body.appendChild(empty);
    }
  }

  private card(c: RosterClan, apps: AppRecord[], myLevel: number): HTMLDivElement {
    const card = document.createElement('div');
    card.style.cssText = [
      'padding:10px 11px', 'margin-bottom:8px', 'border-radius:9px',
      'border:1px solid rgba(0,243,255,0.12)', 'background:rgba(0,0,0,0.35)',
    ].join(';');

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:center;gap:9px';

    const emblemHost = document.createElement('div');
    emblemHost.style.cssText = 'flex-shrink:0;width:38px;height:38px;';
    const preview = new ClanEmblemPreview(emblemHost, 38);
    preview.setEmblem(
      normalizeEmblem({ seed: c.seed, hue: c.hue, glow: 55, shape: 'hex', pattern: 'rings' }),
    );
    preview.setVisible(true);

    const info = document.createElement('div');
    info.style.cssText = 'flex:1;min-width:0';

    const nm = document.createElement('div');
    nm.textContent = `${c.name} [${c.tag}]`;
    nm.style.cssText =
      'color:#00F3FF;font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.05em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

    const sub = document.createElement('div');
    sub.textContent = `УР. ${c.level}  ·  ${c.members} участников  ·  вход с ${c.minLevel}`;
    sub.style.cssText =
      'margin-top:3px;color:rgba(191,239,245,0.45);font:8px/1.3 ui-monospace,monospace';

    info.appendChild(nm);
    info.appendChild(sub);

    top.appendChild(emblemHost);
    top.appendChild(info);
    card.appendChild(top);

    const note = document.createElement('div');
    note.textContent = c.note;
    note.style.cssText =
      'margin-top:6px;color:rgba(191,239,245,0.35);font:8px/1.4 ui-monospace,monospace';
    card.appendChild(note);

    const app = apps.find((a) => a.clanId === c.id);

    const btn = document.createElement('button');
    btn.style.cssText = [
      'width:100%', 'margin-top:8px', 'padding:9px', 'border-radius:7px',
      'background:transparent', 'cursor:pointer',
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.08em',
    ].join(';');

    if (this.clan.data !== null) {
      btn.textContent = 'ВЫ УЖЕ В КЛАНЕ';
      btn.disabled = true;
      btn.style.border = '1px solid rgba(191,239,245,0.14)';
      btn.style.color = 'rgba(191,239,245,0.3)';
    } else if (app !== undefined) {
      btn.textContent = app.status === 'pending' ? 'ЗАЯВКА ОТПРАВЛЕНА' : 'ЗАЯВКА ОТКЛОНЕНА';
      btn.disabled = true;
      btn.style.border = '1px solid rgba(255,179,0,0.4)';
      btn.style.color = 'rgba(255,179,0,0.6)';
    } else if (!c.open) {
      btn.textContent = 'НАБОР ЗАКРЫТ';
      btn.disabled = true;
      btn.style.border = '1px solid rgba(191,239,245,0.14)';
      btn.style.color = 'rgba(191,239,245,0.3)';
    } else if (myLevel < c.minLevel) {
      btn.textContent = `НУЖЕН УРОВЕНЬ ${c.minLevel}`;
      btn.disabled = true;
      btn.style.border = '1px solid rgba(255,0,85,0.4)';
      btn.style.color = 'rgba(255,0,85,0.6)';
    } else {
      btn.textContent = 'ПОДАТЬ ЗАЯВКУ';
      btn.style.border = '1px solid rgba(0,243,255,0.7)';
      btn.style.color = '#00F3FF';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.apply(c);
      });
    }

    card.appendChild(btn);
    return card;
  }

  /** Заявка принимается сразу: в офлайне клан создаётся локально. */
  private apply(c: RosterClan): void {
    const apps = readApps();
    apps.push({ clanId: c.id, at: Date.now(), status: 'accepted' });
    writeApps(apps);

    const msg = this.clan.create(
      c.name,
      c.tag,
      normalizeEmblem({ seed: c.seed, hue: c.hue, glow: 55 }),
    );

    if (msg.length > 0) {
      this.say(msg);
      return;
    }

    this.say(`заявка принята: ${c.name} [${c.tag}]`);
    this.joined();
  }
}
