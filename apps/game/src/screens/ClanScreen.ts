import type { ClanSystem } from '../clan/ClanSystem';
import { ROLE_LABELS } from '../clan/ClanTypes';
import type { ClanQuest } from '../clan/ClanTypes';
import { PERKS, PERK_CATEGORIES, equippedHue, perksOf } from '../clan/ClanPerks';
import { ClanPedestal } from '../ui/ClanPedestal';
import { t } from '../ui/i18n';

type Tab = 'overview' | 'quests' | 'boss' | 'shop' | 'perks' | 'log';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'ОБЗОР' },
  { id: 'quests', label: 'ЗАДАЧИ' },
  { id: 'boss', label: 'БОСС' },
  { id: 'shop', label: 'МАГАЗИН' },
  { id: 'perks', label: 'ВОЗМОЖНОСТИ' },
  { id: 'log', label: 'ЖУРНАЛ' },
];

function hsl(hue: number, light: number, alpha = 1): string {
  return `hsla(${hue}, 100%, ${light}%, ${alpha})`;
}

/** Клан: пьедестал с эмблемой, задачи, босс, магазин, 100 возможностей. */
export class ClanScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private readonly pedestalHost: HTMLDivElement;
  private readonly pedestal: ClanPedestal;
  private readonly system: ClanSystem;
  private readonly onLeave: () => void;
  private readonly onFight: () => void;

  private tab: Tab = 'overview';

  constructor(
    host: HTMLElement,
    system: ClanSystem,
    onBack: () => void,
    onLeave: () => void,
    onFight: () => void,
  ) {
    this.system = system;
    this.onLeave = onLeave;
    this.onFight = onFight;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:radial-gradient(circle at 50% 12%, rgba(0,32,44,0.75), rgba(5,5,8,0.98) 68%)',
      'z-index:9991', 'font-family:ui-monospace,monospace',
      'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:12px',
      'padding:calc(10px + env(safe-area-inset-top)) 16px 8px',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = t('back');
    back.style.cssText = [
      'padding:8px 14px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('clan');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    const mode = document.createElement('div');
    mode.textContent = 'ЛОКАЛЬНЫЙ';
    mode.style.cssText =
      'margin-left:auto;color:rgba(191,239,245,0.3);font:8px/1 ui-monospace,monospace;letter-spacing:0.12em';

    head.appendChild(back);
    head.appendChild(caption);
    head.appendChild(mode);

    // Пьедестал — виден на всех вкладках.
    this.pedestalHost = document.createElement('div');
    this.pedestalHost.style.cssText = [
      'position:relative', 'padding:2px 12px 0', 'flex-shrink:0',
      'overflow:hidden',
    ].join(';');
    this.pedestal = new ClanPedestal(this.pedestalHost);

    const tabs = document.createElement('div');
    tabs.style.cssText = [
      'display:flex', 'gap:4px', 'padding:6px 12px 7px', 'flex-wrap:wrap',
      'border-bottom:1px solid rgba(0,243,255,0.1)', 'flex-shrink:0',
    ].join(';');

    for (const tab of TABS) {
      const b = document.createElement('button');
      b.textContent = tab.label;
      b.dataset.tab = tab.id;
      b.style.cssText = [
        'flex:1 0 30%', 'padding:8px 4px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent', 'border:1px solid rgba(0,243,255,0.22)',
        'color:rgba(191,239,245,0.6)',
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.tab = tab.id;
        this.render();
      });
      tabs.appendChild(b);
    }

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:10px 14px calc(18px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.status = document.createElement('div');
    this.status.style.cssText =
      'padding:0 14px 8px;color:rgba(191,239,245,0.45);font:9px/1.4 ui-monospace,monospace;flex-shrink:0';

    this.root.appendChild(head);
    this.root.appendChild(this.pedestalHost);
    this.root.appendChild(tabs);
    this.root.appendChild(this.body);
    this.root.appendChild(this.status);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.status.textContent = '';
      this.render();
    }
  }

  private say(text: string): void {
    this.status.textContent = text;
  }

  private render(): void {
    this.body.textContent = '';
    const d = this.system.data;

    if (d === null) {
      this.pedestalHost.style.display = 'none';
      const el = document.createElement('div');
      el.textContent = 'клана нет';
      el.style.cssText = 'color:rgba(191,239,245,0.5);font:11px/1.5 ui-monospace,monospace';
      this.body.appendChild(el);
      return;
    }

    this.pedestalHost.style.display = 'block';
    this.pedestal.render(d);

    const buttons = this.root.querySelectorAll<HTMLButtonElement>('button[data-tab]');
    buttons.forEach((b) => {
      const active = b.dataset.tab === this.tab;
      b.style.borderColor = active ? 'rgba(0,243,255,0.85)' : 'rgba(0,243,255,0.22)';
      b.style.color = active ? '#00F3FF' : 'rgba(191,239,245,0.6)';
    });

    if (this.tab === 'overview') this.renderOverview();
    else if (this.tab === 'quests') this.renderQuests();
    else if (this.tab === 'boss') this.renderBoss();
    else if (this.tab === 'shop') this.renderShop();
    else if (this.tab === 'perks') this.renderPerks();
    else this.renderLog();
  }

  private renderOverview(): void {
    const d = this.system.data;
    if (d === null) return;

    this.body.appendChild(this.section('УЧАСТНИКИ'));

    const badgeHue = equippedHue(d.equipped, 'badge');

    for (const m of d.members) {
      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'align-items:center', 'gap:9px', 'padding:8px 10px',
        'margin-bottom:5px', 'border-radius:7px',
        'border:1px solid rgba(191,239,245,0.1)', 'background:rgba(0,0,0,0.34)',
        'font:10px/1.3 ui-monospace,monospace',
      ].join(';');

      const role = document.createElement('div');
      role.textContent = ROLE_LABELS[m.role];
      role.style.cssText = 'min-width:66px;color:rgba(0,243,255,0.75);font-size:9px';

      const name = document.createElement('div');
      name.textContent = m.bot ? `${m.name} · БОТ` : m.name;
      name.style.cssText = `flex:1;color:${m.bot ? 'rgba(191,239,245,0.5)' : '#BFEFF5'}`;

      if (!m.bot && badgeHue >= 0) {
        const badge = document.createElement('div');
        badge.textContent = '◆';
        badge.style.cssText = `color:${hsl(badgeHue, 65)};font:10px/1 ui-monospace,monospace`;
        row.appendChild(badge);
      }

      const lv = document.createElement('div');
      lv.textContent = `ур. ${m.level}`;
      lv.style.cssText = 'color:rgba(191,239,245,0.4)';

      row.appendChild(role);
      row.appendChild(name);
      row.appendChild(lv);
      this.body.appendChild(row);
    }

    const note = document.createElement('div');
    note.textContent =
      'Участники-боты нужны для проверки коллективных задач и вклада. С сервером их заменят живые игроки.';
    note.style.cssText =
      'margin-top:10px;color:rgba(191,239,245,0.32);font:9px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);

    const leave = document.createElement('button');
    leave.textContent = 'ПОКИНУТЬ КЛАН';
    leave.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:11px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(255,0,85,0.5)',
      'color:#FF0055', 'font:700 10px/1 ui-monospace,monospace',
      'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    leave.addEventListener('click', (e) => {
      e.stopPropagation();
      this.system.leave();
      this.onLeave();
    });
    this.body.appendChild(leave);
  }

  private renderQuests(): void {
    const d = this.system.data;
    if (d === null) return;

    for (const kind of ['daily', 'weekly', 'monthly'] as Array<ClanQuest['kind']>) {
      const title = kind === 'daily' ? 'ДЕНЬ' : kind === 'weekly' ? 'НЕДЕЛЯ' : 'МЕСЯЦ';
      this.body.appendChild(this.section(title));

      const list = d.quests.filter((q) => q.kind === kind);
      if (list.length === 0) {
        const el = document.createElement('div');
        el.textContent = 'нет задач';
        el.style.cssText = 'color:rgba(191,239,245,0.35);font:10px/1.4 ui-monospace,monospace';
        this.body.appendChild(el);
        continue;
      }

      for (const q of list) this.body.appendChild(this.questRow(q));
    }
  }

  private questRow(q: ClanQuest): HTMLDivElement {
    const box = document.createElement('div');
    box.style.cssText = [
      'padding:9px 10px', 'margin-bottom:6px', 'border-radius:7px',
      `border:1px solid ${q.claimed ? 'rgba(0,243,255,0.45)' : 'rgba(191,239,245,0.12)'}`,
      'background:rgba(0,0,0,0.32)',
    ].join(';');

    const title = document.createElement('div');
    title.textContent = q.title;
    title.style.cssText =
      'color:#BFEFF5;font:10px/1.35 ui-monospace,monospace;letter-spacing:0.04em';

    const bar = document.createElement('div');
    bar.style.cssText =
      'margin-top:6px;height:3px;background:rgba(191,239,245,0.14);border-radius:2px;overflow:hidden';

    const fill = document.createElement('div');
    const frac = q.target > 0 ? Math.min(1, q.progress / q.target) : 1;
    fill.style.cssText =
      `height:100%;width:${(frac * 100).toFixed(1)}%;background:${q.claimed ? '#00FF9C' : '#00F3FF'}`;
    bar.appendChild(fill);

    const foot = document.createElement('div');
    foot.style.cssText = [
      'display:flex', 'align-items:center', 'justify-content:space-between',
      'gap:8px', 'margin-top:7px', 'font:9px/1 ui-monospace,monospace',
    ].join(';');

    const prog = document.createElement('div');
    prog.textContent = `${q.progress} / ${q.target}   ·   +${q.rewardCp} CP · +${q.rewardBits} БИТ`;
    prog.style.cssText = 'color:rgba(191,239,245,0.42)';

    const btn = document.createElement('button');
    btn.textContent = q.claimed ? 'ПОЛУЧЕНО' : 'ЗАБРАТЬ';
    btn.disabled = q.claimed || q.progress < q.target;
    btn.style.cssText = [
      'padding:6px 10px', 'border-radius:6px', 'background:transparent',
      `border:1px solid ${q.claimed || q.progress < q.target ? 'rgba(191,239,245,0.18)' : 'rgba(0,243,255,0.7)'}`,
      `color:${q.claimed || q.progress < q.target ? 'rgba(191,239,245,0.3)' : '#00F3FF'}`,
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.08em', 'cursor:pointer',
    ].join(';');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.say(this.system.claimQuest(q.id));
      this.render();
    });

    foot.appendChild(prog);
    foot.appendChild(btn);

    box.appendChild(title);
    box.appendChild(bar);
    box.appendChild(foot);
    return box;
  }

  private renderBoss(): void {
    const d = this.system.data;
    if (d === null) return;

    const boss = d.boss;
    this.body.appendChild(this.section('КЛАНОВЫЙ БОСС'));

    const box = document.createElement('div');
    box.style.cssText = [
      'padding:12px', 'margin-bottom:10px', 'border-radius:9px',
      'border:1px solid rgba(255,0,85,0.35)', 'background:rgba(24,0,10,0.42)',
    ].join(';');

    const name = document.createElement('div');
    name.textContent = boss.name;
    name.style.cssText =
      'color:#FF0055;font:700 13px/1.2 ui-monospace,monospace;letter-spacing:0.1em';

    const hpText = document.createElement('div');
    hpText.textContent = `${boss.hp} / ${boss.maxHp}`;
    hpText.style.cssText =
      'margin-top:5px;color:rgba(191,239,245,0.5);font:10px/1 ui-monospace,monospace';

    const bar = document.createElement('div');
    bar.style.cssText =
      'margin-top:7px;height:5px;background:rgba(191,239,245,0.14);border-radius:3px;overflow:hidden';

    const fill = document.createElement('div');
    const frac = boss.maxHp > 0 ? boss.hp / boss.maxHp : 0;
    fill.style.cssText = `height:100%;width:${(frac * 100).toFixed(1)}%;background:#FF0055`;
    bar.appendChild(fill);

    const attempts = document.createElement('div');
    attempts.textContent = `ПОПЫТКИ ${boss.attemptsLeft} / ${boss.attemptsMax}`;
    attempts.style.cssText =
      'margin-top:9px;color:rgba(191,239,245,0.42);font:9px/1 ui-monospace,monospace';

    const hint = document.createElement('div');
    hint.textContent =
      'Бой идёт 45 секунд в арене. Урон записывается в счётчик только после боя.';
    hint.style.cssText =
      'margin-top:7px;color:rgba(191,239,245,0.3);font:9px/1.4 ui-monospace,monospace';

    const canFight = boss.hp > 0 && boss.attemptsLeft > 0;

    const go = document.createElement('button');
    go.textContent = 'В БОЙ';
    go.disabled = !canFight;
    go.style.cssText = [
      'width:100%', 'margin-top:10px', 'padding:12px', 'border-radius:8px',
      'background:transparent',
      `border:1px solid ${canFight ? 'rgba(255,0,85,0.75)' : 'rgba(191,239,245,0.18)'}`,
      `color:${canFight ? '#FF0055' : 'rgba(191,239,245,0.3)'}`,
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.16em', 'cursor:pointer',
    ].join(';');
    if (canFight) {
      go.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onFight();
      });
    }

    box.appendChild(name);
    box.appendChild(hpText);
    box.appendChild(bar);
    box.appendChild(attempts);
    box.appendChild(hint);
    box.appendChild(go);
    this.body.appendChild(box);

    this.body.appendChild(this.section('ВКЛАД'));

    if (boss.contributions.length === 0) {
      const el = document.createElement('div');
      el.textContent = 'ударов ещё не было';
      el.style.cssText = 'color:rgba(191,239,245,0.35);font:10px/1.4 ui-monospace,monospace';
      this.body.appendChild(el);
      return;
    }

    for (let i = 0; i < boss.contributions.length; i++) {
      const c = boss.contributions[i];
      const row = document.createElement('div');
      row.style.cssText = [
        'display:flex', 'justify-content:space-between', 'gap:10px',
        'padding:7px 9px', 'margin-bottom:4px', 'border-radius:6px',
        'background:rgba(0,0,0,0.3)', 'font:10px/1.3 ui-monospace,monospace',
      ].join(';');

      const nm = document.createElement('span');
      nm.textContent = `${i + 1}. ${c.name}`;
      nm.style.color = i === 0 ? '#FFB300' : 'rgba(191,239,245,0.65)';

      const dm = document.createElement('span');
      dm.textContent = String(c.damage);
      dm.style.color = '#FF0055';

      row.appendChild(nm);
      row.appendChild(dm);
      this.body.appendChild(row);
    }
  }

  private renderShop(): void {
    const d = this.system.data;
    if (d === null) return;

    this.body.appendChild(this.section('МАГАЗИН ЗА CP'));

    const note = document.createElement('div');
    note.textContent = 'Только оформление: боевые числа не меняются.';
    note.style.cssText =
      'margin-bottom:10px;color:rgba(191,239,245,0.32);font:9px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);

    for (const item of d.shop) {
      const box = document.createElement('div');
      box.style.cssText = [
        'display:flex', 'align-items:center', 'gap:10px',
        'padding:10px', 'margin-bottom:6px', 'border-radius:7px',
        `border:1px solid ${item.sold ? 'rgba(0,255,156,0.4)' : 'rgba(191,239,245,0.12)'}`,
        'background:rgba(0,0,0,0.32)',
      ].join(';');

      const info = document.createElement('div');
      info.style.cssText = 'flex:1;min-width:0';

      const nm = document.createElement('div');
      nm.textContent = item.name;
      nm.style.cssText =
        `color:${item.sold ? 'rgba(0,255,156,0.8)' : '#BFEFF5'};font:10px/1.3 ui-monospace,monospace`;

      const pr = document.createElement('div');
      pr.textContent = `${item.price} CP`;
      pr.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.4);font:9px/1 ui-monospace,monospace';

      info.appendChild(nm);
      info.appendChild(pr);

      const btn = document.createElement('button');
      btn.textContent = item.sold ? 'КУПЛЕНО' : 'КУПИТЬ';
      btn.disabled = item.sold || d.cp < item.price;
      btn.style.cssText = [
        'padding:7px 11px', 'border-radius:6px', 'background:transparent',
        `border:1px solid ${item.sold || d.cp < item.price ? 'rgba(191,239,245,0.18)' : 'rgba(0,243,255,0.7)'}`,
        `color:${item.sold || d.cp < item.price ? 'rgba(191,239,245,0.3)' : '#00F3FF'}`,
        'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.08em', 'cursor:pointer',
      ].join(';');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.say(this.system.buyItem(item.id));
        this.render();
      });

      box.appendChild(info);
      box.appendChild(btn);
      this.body.appendChild(box);
    }
  }

  private renderPerks(): void {
    const d = this.system.data;
    if (d === null) return;

    const head = document.createElement('div');
    head.textContent =
      `ОТКРЫТО ${d.perks.length} / ${PERKS.length}   ·   CP ${d.cp}   ·   УРОВЕНЬ КЛАНА ${d.level}`;
    head.style.cssText =
      'margin-bottom:11px;color:rgba(0,243,255,0.6);font:9px/1.4 ui-monospace,monospace;letter-spacing:0.08em';
    this.body.appendChild(head);

    for (const cat of PERK_CATEGORIES) {
      const catHue = equippedHue(d.equipped, cat.id);

      const header = document.createElement('div');
      header.textContent = `${cat.name}  ·  ${cat.hint}`;
      header.style.cssText = [
        'margin:14px 0 7px',
        `color:${catHue >= 0 ? hsl(catHue, 65) : 'rgba(0,243,255,0.7)'}`,
        'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.18em',
      ].join(';');
      this.body.appendChild(header);

      const clear = document.createElement('button');
      clear.textContent = catHue >= 0 ? 'СНЯТЬ' : '—';
      clear.disabled = catHue < 0;
      clear.style.cssText = [
        'padding:4px 8px', 'margin-bottom:6px', 'border-radius:5px',
        'background:transparent', 'border:1px solid rgba(191,239,245,0.18)',
        'color:rgba(191,239,245,0.45)', 'font:700 8px/1 ui-monospace,monospace',
        'cursor:pointer', 'display:block',
      ].join(';');
      if (catHue >= 0) {
        clear.addEventListener('click', (e) => {
          e.stopPropagation();
          this.say(this.system.equipNone(cat.id));
          this.render();
        });
      }
      this.body.appendChild(clear);

      for (const p of perksOf(cat.id)) {
        const owned = this.system.perkOwned(p.id);
        const active = this.system.perkEquipped(p.id);
        const levelOk = d.level >= p.levelReq;

        const row = document.createElement('div');
        row.style.cssText = [
          'display:flex', 'align-items:center', 'gap:8px',
          'padding:8px 9px', 'margin-bottom:4px', 'border-radius:6px',
          `border:1px solid ${active ? hsl(p.hue, 62, 0.7) : owned ? 'rgba(0,255,156,0.3)' : 'rgba(191,239,245,0.1)'}`,
          'background:rgba(0,0,0,0.3)',
        ].join(';');

        const dot = document.createElement('div');
        dot.style.cssText = [
          'width:7px', 'height:7px', 'border-radius:50%',
          `background:${hsl(p.hue, 60)}`,
          `box-shadow:0 0 8px ${hsl(p.hue, 60, 0.7)}`,
        ].join(';');

        const info = document.createElement('div');
        info.style.cssText = 'flex:1;min-width:0';

        const nm = document.createElement('div');
        nm.textContent = p.name;
        nm.style.cssText = [
          `color:${active ? hsl(p.hue, 70) : owned ? '#BFEFF5' : levelOk ? 'rgba(191,239,245,0.6)' : 'rgba(191,239,245,0.28)'}`,
          'font:700 9px/1.3 ui-monospace,monospace',
        ].join(';');

        const sub = document.createElement('div');
        sub.textContent = owned
          ? active
            ? 'НАДЕТО'
            : 'ОТКРЫТО'
          : levelOk
            ? `${p.price} CP`
            : `НУЖЕН УРОВЕНЬ КЛАНА ${p.levelReq}`;
        sub.style.cssText = [
          'margin-top:2px',
          `color:${owned ? 'rgba(0,255,156,0.6)' : levelOk ? 'rgba(191,239,245,0.4)' : 'rgba(255,0,85,0.5)'}`,
          'font:8px/1 ui-monospace,monospace',
        ].join(';');

        info.appendChild(nm);
        info.appendChild(sub);

        const btn = document.createElement('button');
        if (owned) {
          btn.textContent = active ? '✓' : 'НАДЕТЬ';
          btn.disabled = active;
        } else {
          btn.textContent = 'ОТКРЫТЬ';
          btn.disabled = !levelOk || d.cp < p.price;
        }
        btn.style.cssText = [
          'min-width:58px', 'padding:6px 8px', 'border-radius:5px',
          'background:transparent',
          `border:1px solid ${btn.disabled ? 'rgba(191,239,245,0.15)' : hsl(p.hue, 62, 0.75)}`,
          `color:${btn.disabled ? 'rgba(191,239,245,0.25)' : hsl(p.hue, 68)}`,
          'font:700 8px/1 ui-monospace,monospace', 'cursor:pointer',
        ].join(';');
        if (!btn.disabled) {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.say(owned ? this.system.equipPerk(p.id) : this.system.buyPerk(p.id));
            this.render();
          });
        }

        row.appendChild(dot);
        row.appendChild(info);
        row.appendChild(btn);
        this.body.appendChild(row);
      }
    }
  }

  private renderLog(): void {
    const d = this.system.data;
    if (d === null) return;

    this.body.appendChild(this.section('ЖУРНАЛ'));

    if (d.log.length === 0) {
      const el = document.createElement('div');
      el.textContent = 'записей нет';
      el.style.cssText = 'color:rgba(191,239,245,0.35);font:10px/1.4 ui-monospace,monospace';
      this.body.appendChild(el);
      return;
    }

    for (const e of d.log) {
      const row = document.createElement('div');
      row.style.cssText = [
        'padding:7px 9px', 'margin-bottom:4px', 'border-radius:6px',
        'background:rgba(0,0,0,0.3)', 'font:9px/1.4 ui-monospace,monospace',
        'color:rgba(191,239,245,0.6)',
      ].join(';');

      const time = new Date(e.at);
      const hh = String(time.getHours()).padStart(2, '0');
      const mm = String(time.getMinutes()).padStart(2, '0');
      row.textContent = `${hh}:${mm}  ${e.text}`;

      this.body.appendChild(row);
    }
  }

  private section(title: string): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = [
      'margin:12px 0 6px', 'color:rgba(0,243,255,0.75)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
    ].join(';');
    return el;
  }
}
