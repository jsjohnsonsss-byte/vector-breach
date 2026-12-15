import type { ClanSystem } from '../clan/ClanSystem';
import { PERKS } from '../clan/ClanPerks';
import { ClanEmblemPreview } from '../clan/ClanEmblemPreview';
import { ClanEmblemStudio } from '../clan/ClanEmblemStudio';

type Tab = 'overview' | 'members' | 'quests' | 'boss' | 'shop' | 'perks' | 'log';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'ОБЗОР' },
  { id: 'members', label: 'УЧАСТНИКИ' },
  { id: 'quests', label: 'ЗАДАЧИ' },
  { id: 'boss', label: 'СТРАЖ' },
  { id: 'shop', label: 'МАГАЗИН' },
  { id: 'perks', label: 'ВОЗМОЖНОСТИ' },
  { id: 'log', label: 'ЖУРНАЛ' },
];

/**
 * Экран клана. Эмблему может менять только глава и заместитель —
 * кнопка скрыта для остальных, а ClanSystem.saveEmblem проверяет роль.
 */
export class ClanScreen {
  private readonly root: HTMLDivElement;
  private readonly head: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private readonly emblemHost: HTMLDivElement;
  private readonly emblemPreview: ClanEmblemPreview;
  private readonly studio: ClanEmblemStudio;
  private readonly clan: ClanSystem;
  private readonly onBack: () => void;
  private readonly onBossFight: () => void;
  private readonly onLeave: () => void;

  private tab: Tab = 'overview';

  constructor(
    host: HTMLElement,
    clan: ClanSystem,
    onBack: () => void,
    onLeave: () => void,
    onBossFight: () => void,
  ) {
    this.clan = clan;
    this.onBack = onBack;
    this.onLeave = onLeave;
    this.onBossFight = onBossFight;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.98)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    this.head = document.createElement('div');
    this.head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:calc(12px + env(safe-area-inset-top)) 14px 10px',
      'border-bottom:1px solid rgba(0,243,255,0.16)',
    ].join(';');

    this.body = document.createElement('div');
    this.body.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:12px 14px calc(20px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.emblemHost = document.createElement('div');
    this.emblemHost.style.cssText = 'flex-shrink:0;width:56px;height:56px;';
    this.emblemPreview = new ClanEmblemPreview(this.emblemHost, 56);

    this.status = document.createElement('div');
    this.status.style.cssText = [
      'min-height:12px', 'padding:0 14px 10px',
      'color:rgba(0,255,156,0.85)', 'font:9px/1.3 ui-monospace,monospace',
    ].join(';');

    this.root.appendChild(this.head);
    this.root.appendChild(this.body);
    this.root.appendChild(this.status);
    host.appendChild(this.root);

    this.studio = new ClanEmblemStudio(host, clan, () => {
      this.emblemPreview.setEmblem(clan.data === null ? null : clan.data.emblem);
      this.render();
    });
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    this.emblemPreview.setVisible(visible);

    if (visible && this.clan.data !== null) {
      this.emblemPreview.setEmblem(this.clan.data.emblem);
      this.render();
    }
  }

  private say(text: string): void {
    this.status.textContent = text;
  }

  private canEditEmblem(): boolean {
    const me = this.clan.memberOf('you');
    if (me === null) return false;
    return me.role === 'leader' || me.role === 'officer';
  }

  private render(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.head.textContent = '';

    const back = document.createElement('button');
    back.textContent = 'НАЗАД';
    back.style.cssText = [
      'padding:8px 11px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onBack();
    });

    const title = document.createElement('div');
    title.style.cssText = 'flex:1;min-width:0';

    const nm = document.createElement('div');
    nm.textContent = `${d.name} [${d.tag}]`;
    nm.style.cssText =
      'color:#00F3FF;font:700 12px/1.2 ui-monospace,monospace;letter-spacing:0.08em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';

    const sub = document.createElement('div');
    sub.textContent = `УР. ${d.level}  ·  CP ${d.cp}  ·  CXP ${d.cxp}`;
    sub.style.cssText =
      'margin-top:3px;color:rgba(191,239,245,0.5);font:8px/1.2 ui-monospace,monospace';

    title.appendChild(nm);
    title.appendChild(sub);

    this.head.appendChild(back);
    this.head.appendChild(this.emblemHost);
    this.head.appendChild(title);

    if (this.canEditEmblem()) {
      const emblemBtn = document.createElement('button');
      emblemBtn.textContent = 'ЭМБЛЕМА';
      emblemBtn.style.cssText = [
        'padding:8px 10px', 'border-radius:7px', 'background:transparent',
        'border:1px solid rgba(180,75,255,0.6)', 'color:#B44BFF',
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.08em', 'cursor:pointer',
      ].join(';');
      emblemBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.studio.setVisible(true);
      });
      this.head.appendChild(emblemBtn);
    }

    this.body.textContent = '';

    const tabs = document.createElement('div');
    tabs.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px';

    for (const t of TABS) {
      const active = t.id === this.tab;
      const b = document.createElement('button');
      b.textContent = t.label;
      b.style.cssText = [
        'flex:1 0 22%', 'padding:7px 4px', 'border-radius:6px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${active ? 'rgba(0,243,255,0.8)' : 'rgba(0,243,255,0.18)'}`,
        `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.55)'}`,
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.tab = t.id;
        this.render();
      });
      tabs.appendChild(b);
    }
    this.body.appendChild(tabs);

    if (this.tab === 'overview') this.renderOverview();
    else if (this.tab === 'members') this.renderMembers();
    else if (this.tab === 'quests') this.renderQuests();
    else if (this.tab === 'boss') this.renderBoss();
    else if (this.tab === 'shop') this.renderShop();
    else if (this.tab === 'perks') this.renderPerks();
    else this.renderLog();
  }

  private section(text: string): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'margin:10px 0 7px', 'color:rgba(0,243,255,0.7)',
      'font:700 9px/1.2 ui-monospace,monospace', 'letter-spacing:0.18em',
    ].join(';');
    return el;
  }

  private card(): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText = [
      'padding:10px 11px', 'margin-bottom:8px', 'border-radius:9px',
      'border:1px solid rgba(0,243,255,0.12)', 'background:rgba(0,0,0,0.35)',
    ].join(';');
    return el;
  }

  private row(text: string, color = 'rgba(191,239,245,0.7)'): HTMLDivElement {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'padding:5px 0', `color:${color}`,
      'font:9px/1.4 ui-monospace,monospace',
      'border-bottom:1px solid rgba(0,243,255,0.05)',
    ].join(';');
    return el;
  }

  private renderOverview(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.body.appendChild(this.section('СОСТАВ'));
    const c1 = this.card();
    c1.appendChild(this.row(`Участников: ${d.members.length}`));
    c1.appendChild(this.row(`Уровень клана: ${d.level} / 30`));
    c1.appendChild(this.row(`Клановый опыт: ${d.cxp}`));
    c1.appendChild(this.row(`Клановые очки: ${d.cp}`));
    c1.appendChild(this.row(`Открыто возможностей: ${d.perks.length} / ${PERKS.length}`));
    this.body.appendChild(c1);

    this.body.appendChild(this.section('ДЕЙСТВИЯ'));
    const c2 = this.card();

    const fight = document.createElement('button');
    fight.textContent = 'БОЙ СО СТРАЖЕМ';
    fight.style.cssText = [
      'width:100%', 'padding:11px', 'border-radius:8px', 'background:transparent',
      'border:1px solid rgba(255,0,85,0.7)', 'color:#FF0055',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    fight.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onBossFight();
    });
    c2.appendChild(fight);

    const leave = document.createElement('button');
    leave.textContent = 'ПОКИНУТЬ КЛАН';
    leave.style.cssText = [
      'width:100%', 'margin-top:7px', 'padding:10px', 'border-radius:8px',
      'background:transparent', 'border:1px solid rgba(191,239,245,0.2)',
      'color:rgba(191,239,245,0.55)',
      'font:700 9px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    leave.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clan.leave();
      this.onLeave();
    });
    c2.appendChild(leave);

    this.body.appendChild(c2);
  }

  private renderMembers(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.body.appendChild(this.section(`УЧАСТНИКИ · ${d.members.length}`));

    for (const m of d.members) {
      const c = this.card();

      const top = document.createElement('div');
      top.style.cssText = 'display:flex;align-items:baseline;gap:8px';

      const nm = document.createElement('div');
      nm.textContent = m.name;
      nm.style.cssText =
        'flex:1;color:#BFEFF5;font:700 10px/1.3 ui-monospace,monospace;letter-spacing:0.05em';

      const role = document.createElement('div');
      role.textContent = m.role.toUpperCase();
      role.style.cssText =
        'color:rgba(191,239,245,0.35);font:700 7px/1 ui-monospace,monospace;letter-spacing:0.1em';

      top.appendChild(nm);
      top.appendChild(role);
      c.appendChild(top);

      const info = document.createElement('div');
      info.textContent = `УР. ${m.level}  ·  ВКЛАД ${m.cxp} CXP`;
      info.style.cssText =
        'margin-top:4px;color:rgba(191,239,245,0.5);font:8px/1.3 ui-monospace,monospace';
      c.appendChild(info);

      if (m.id !== 'you' && m.bot && this.canEditEmblem()) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;margin-top:7px';

        const promote = document.createElement('button');
        promote.textContent = m.role === 'officer' ? 'В УЧАСТНИКИ' : 'В ОФИЦЕРЫ';
        promote.style.cssText = [
          'flex:1', 'padding:7px', 'border-radius:6px', 'background:transparent',
          'border:1px solid rgba(0,243,255,0.4)', 'color:#00F3FF',
          'font:700 8px/1 ui-monospace,monospace', 'cursor:pointer',
        ].join(';');
        promote.addEventListener('click', (e) => {
          e.stopPropagation();
          this.say(this.clan.setRole(m.id, m.role === 'officer' ? 'member' : 'officer'));
          this.render();
        });

        const kick = document.createElement('button');
        kick.textContent = 'ИСКЛЮЧИТЬ';
        kick.style.cssText = [
          'flex:1', 'padding:7px', 'border-radius:6px', 'background:transparent',
          'border:1px solid rgba(255,0,85,0.55)', 'color:#FF0055',
          'font:700 8px/1 ui-monospace,monospace', 'cursor:pointer',
        ].join(';');
        kick.addEventListener('click', (e) => {
          e.stopPropagation();
          const res = this.clan.kickMember(m.id);
          this.say(res.message);
          this.render();
        });

        row.appendChild(promote);
        row.appendChild(kick);
        c.appendChild(row);
      }

      this.body.appendChild(c);
    }
  }

  private renderQuests(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.body.appendChild(this.section('ЗАДАЧИ'));

    for (const q of d.quests) {
      const c = this.card();

      const nm = document.createElement('div');
      nm.textContent = `[${q.kind === 'daily' ? 'ДЕНЬ' : q.kind === 'weekly' ? 'НЕДЕЛЯ' : 'МЕСЯЦ'}] ${q.title}`;
      nm.style.cssText =
        'color:#BFEFF5;font:700 9px/1.35 ui-monospace,monospace;letter-spacing:0.04em';
      c.appendChild(nm);

      const bar = document.createElement('div');
      bar.style.cssText =
        'margin-top:6px;height:4px;border-radius:2px;background:rgba(191,239,245,0.12);overflow:hidden';

      const fill = document.createElement('div');
      const frac = q.target > 0 ? Math.min(1, q.progress / q.target) : 0;
      fill.style.cssText =
        `height:100%;width:${(frac * 100).toFixed(1)}%;background:${q.claimed ? '#00FF9C' : '#00F3FF'}`;
      bar.appendChild(fill);
      c.appendChild(bar);

      const info = document.createElement('div');
      info.textContent = `${q.progress} / ${q.target}  ·  +${q.rewardCp} CP  ·  +${q.rewardBits} БИТ`;
      info.style.cssText =
        'margin-top:6px;color:rgba(191,239,245,0.45);font:8px/1.3 ui-monospace,monospace';
      c.appendChild(info);

      if (!q.claimed && q.progress >= q.target) {
        const btn = document.createElement('button');
        btn.textContent = 'ЗАБРАТЬ';
        btn.style.cssText = [
          'width:100%', 'margin-top:7px', 'padding:8px', 'border-radius:7px',
          'background:transparent', 'border:1px solid rgba(0,255,156,0.6)',
          'color:#00FF9C', 'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
        ].join(';');
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.say(this.clan.claimQuest(q.id));
          this.render();
        });
        c.appendChild(btn);
      } else if (q.claimed) {
        const tag = document.createElement('div');
        tag.textContent = 'ПОЛУЧЕНО';
        tag.style.cssText =
          'margin-top:6px;color:rgba(0,255,156,0.6);font:700 8px/1 ui-monospace,monospace';
        c.appendChild(tag);
      }

      this.body.appendChild(c);
    }
  }

  private renderBoss(): void {
    const d = this.clan.data;
    if (d === null) return;

    const b = d.boss;

    this.body.appendChild(this.section('СТРАЖ СУТОК'));
    const c = this.card();

    c.appendChild(this.row(b.name, '#FF0055'));
    c.appendChild(this.row(`ЗДОРОВЬЕ ${b.hp} / ${b.maxHp}`));

    const frac = b.maxHp > 0 ? Math.min(1, b.hp / b.maxHp) : 0;
    const bar = document.createElement('div');
    bar.style.cssText =
      'margin:6px 0;height:5px;border-radius:3px;background:rgba(255,0,85,0.18);overflow:hidden';
    const fill = document.createElement('div');
    fill.style.cssText = `height:100%;width:${(frac * 100).toFixed(1)}%;background:#FF0055`;
    bar.appendChild(fill);
    c.appendChild(bar);

    c.appendChild(this.row(`Попытки: ${b.attemptsLeft} / ${b.attemptsMax}`));
    this.body.appendChild(c);

    this.body.appendChild(this.section('ВКЛАД'));
    const c2 = this.card();

    if (b.contributions.length === 0) {
      c2.appendChild(this.row('пока никто не атаковал', 'rgba(191,239,245,0.35)'));
    } else {
      for (let i = 0; i < b.contributions.length; i++) {
        const e = b.contributions[i];
        c2.appendChild(this.row(`${i + 1}. ${e.name} — ${e.damage}`, i === 0 ? '#FFB300' : undefined));
      }
    }
    this.body.appendChild(c2);

    const fight = document.createElement('button');
    fight.textContent = 'НАЧАТЬ БОЙ';
    fight.style.cssText = [
      'width:100%', 'padding:12px', 'border-radius:9px', 'background:transparent',
      'border:1.5px solid rgba(255,0,85,0.75)', 'color:#FF0055',
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    fight.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onBossFight();
    });
    this.body.appendChild(fight);
  }

  private renderShop(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.body.appendChild(this.section('МАГАЗИН · ТОВАРЫ НЕДЕЛИ'));

    for (const item of d.shop) {
      const c = this.card();

      const top = document.createElement('div');
      top.style.cssText = 'display:flex;align-items:baseline;gap:8px';

      const nm = document.createElement('div');
      nm.textContent = item.name;
      nm.style.cssText =
        'flex:1;color:#BFEFF5;font:700 9px/1.3 ui-monospace,monospace;letter-spacing:0.04em';

      const price = document.createElement('div');
      price.textContent = item.sold ? 'КУПЛЕНО' : `${item.price} CP`;
      price.style.cssText = [
        'white-space:nowrap',
        `color:${item.sold ? 'rgba(0,255,156,0.6)' : '#FFB300'}`,
        'font:700 8px/1 ui-monospace,monospace',
      ].join(';');

      top.appendChild(nm);
      top.appendChild(price);
      c.appendChild(top);

      if (!item.sold) {
        const btn = document.createElement('button');
        btn.textContent = 'КУПИТЬ';
        btn.style.cssText = [
          'width:100%', 'margin-top:7px', 'padding:8px', 'border-radius:7px',
          'background:transparent', 'border:1px solid rgba(255,179,0,0.6)',
          'color:#FFB300', 'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
        ].join(';');
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.say(this.clan.buyItem(item.id));
          this.render();
        });
        c.appendChild(btn);
      }

      this.body.appendChild(c);
    }
  }

  private renderPerks(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.body.appendChild(this.section(`ВОЗМОЖНОСТИ · ${d.perks.length} / ${PERKS.length}`));

    for (const p of PERKS) {
      const owned = this.clan.perkOwned(p.id);
      const equipped = this.clan.perkEquipped(p.id);

      const c = this.card();

      const nm = document.createElement('div');
      nm.textContent = p.name;
      nm.style.cssText = [
        `color:${equipped ? '#B44BFF' : owned ? '#00F3FF' : 'rgba(191,239,245,0.6)'}`,
        'font:700 9px/1.3 ui-monospace,monospace;letter-spacing:0.05em',
      ].join(';');
      c.appendChild(nm);

      const info = document.createElement('div');
      info.textContent = `${p.category}  ·  УР. КЛАНА ${p.levelReq}  ·  ${owned ? 'ОТКРЫТО' : `${p.price} CP`}`;
      info.style.cssText =
        'margin-top:3px;color:rgba(191,239,245,0.4);font:8px/1.3 ui-monospace,monospace';
      c.appendChild(info);

      const btn = document.createElement('button');
      btn.textContent = equipped ? 'НАДЕТО' : owned ? 'НАДЕТЬ' : 'ОТКРЫТЬ';
      btn.disabled = equipped;
      btn.style.cssText = [
        'width:100%', 'margin-top:7px', 'padding:8px', 'border-radius:7px',
        'background:transparent',
        `border:1px solid ${equipped ? 'rgba(0,255,156,0.4)' : owned ? 'rgba(0,243,255,0.6)' : 'rgba(180,75,255,0.6)'}`,
        `color:${equipped ? 'rgba(0,255,156,0.6)' : owned ? '#00F3FF' : '#B44BFF'}`,
        'font:700 9px/1 ui-monospace,monospace', 'cursor:pointer',
      ].join(';');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.say(owned ? this.clan.equipPerk(p.id) : this.clan.buyPerk(p.id));
        this.render();
      });
      c.appendChild(btn);

      this.body.appendChild(c);
    }
  }

  private renderLog(): void {
    const d = this.clan.data;
    if (d === null) return;

    this.body.appendChild(this.section('ЖУРНАЛ КЛАНА'));
    const c = this.card();

    if (d.log.length === 0) {
      c.appendChild(this.row('журнал пуст', 'rgba(191,239,245,0.35)'));
    } else {
      for (const e of d.log) c.appendChild(this.row(e.text));
    }

    this.body.appendChild(c);
  }
}
