import type { AuctionLot, ClanAuction } from '../clan/ClanAuction';
import { auctionOwned } from '../clan/AuctionData';
import { screenShell } from '../ui/kit';

const MAX_BID_MUL = 12;

function leftText(ms: number): string {
  if (ms <= 0) return 'закрыт';

  const totalMin = Math.ceil(ms / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;

  if (days > 0) return `${days} д ${hours} ч`;
  if (hours > 0) return `${hours} ч ${mins} м`;
  return `${mins} м`;
}

/**
 * Аукцион клана: уникальные титулы и палитры за CP. Есть шаговая
 * ставка и своя сумма; под лотом видна история последних ставок.
 */
export class AuctionScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly auction: ClanAuction;
  private status = '';
  private timer: number | undefined;
  private readonly drafts = new Map<string, string>();

  constructor(host: HTMLElement, auction: ClanAuction, onBack: () => void) {
    this.auction = auction;

    const shell = screenShell('АУКЦИОН КЛАНА', onBack, 'СТАВКИ В CP');
    this.root = shell.root;
    this.body = shell.body;

    this.root.style.display = 'none';
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';

    if (visible) {
      this.status = '';
      this.auction.tick();
      this.render();
      this.start();
    } else {
      this.stop();
    }
  }

  private start(): void {
    this.stop();
    this.timer = window.setInterval(() => {
      this.auction.tick();
      this.render();
    }, 1000);
  }

  private stop(): void {
    if (this.timer !== undefined) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private say(text: string): void {
    this.status = text;
    this.render();
  }

  private render(): void {
    this.body.textContent = '';

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'gap:8px', 'margin-bottom:12px',
      'padding:9px 11px', 'border-radius:9px',
      'border:1px solid rgba(255,179,0,0.25)',
      'background:linear-gradient(160deg, rgba(40,24,0,0.55), rgba(0,0,0,0.55))',
      'font:9px/1.4 ui-monospace,monospace',
    ].join(';');

    const l1 = document.createElement('div');
    l1.textContent = `CP ${this.auction.cp()}`;
    l1.style.cssText = 'flex:1;color:#FFB300;font-weight:700;letter-spacing:0.08em';

    const l2 = document.createElement('div');
    l2.textContent = 'ЛОТЫ НЕДЕЛИ';
    l2.style.cssText = 'color:rgba(191,239,245,0.5);letter-spacing:0.12em';

    head.appendChild(l1);
    head.appendChild(l2);
    this.body.appendChild(head);

    const status = document.createElement('div');
    status.textContent = this.status;
    status.style.cssText = [
      'margin-bottom:9px', 'min-height:12px',
      'color:rgba(0,255,156,0.85)', 'font:9px/1.3 ui-monospace,monospace',
    ].join(';');
    this.body.appendChild(status);

    const lots = this.auction.lots();

    if (lots.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'лоты появятся в начале недели';
      empty.style.cssText = 'color:rgba(191,239,245,0.35);font:10px/1.5 ui-monospace,monospace';
      this.body.appendChild(empty);
      return;
    }

    for (const lot of lots) this.body.appendChild(this.card(lot));

    const note = document.createElement('div');
    note.textContent =
      'Ставки списываются из клановых CP. Если лот перебит, ваша ставка возвращается. Потолок — двенадцать базовых цен.';
    note.style.cssText =
      'margin-top:8px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private card(lot: AuctionLot): HTMLDivElement {
    const won = lot.state === 'won';
    const lost = lot.state === 'lost';
    const owned = auctionOwned(lot.rewardId);
    const cap = lot.base * MAX_BID_MUL;

    const card = document.createElement('div');
    card.style.cssText = [
      'padding:11px 12px', 'margin-bottom:8px', 'border-radius:9px',
      'border:1px solid ' + (won ? 'rgba(0,255,156,0.5)' : lost ? 'rgba(191,239,245,0.12)' : 'rgba(255,179,0,0.35)'),
      'background:' + (won ? 'rgba(0,26,16,0.55)' : 'rgba(0,0,0,0.35)'),
    ].join(';');

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;align-items:baseline;gap:8px';

    const name = document.createElement('div');
    name.textContent = lot.name;
    name.style.cssText = [
      'flex:1;min-width:0',
      `color:${won ? '#00FF9C' : lost ? 'rgba(191,239,245,0.35)' : '#FFB300'}`,
      'font:700 11px/1.3 ui-monospace,monospace', 'letter-spacing:0.06em',
    ].join(';');

    const kind = document.createElement('div');
    kind.textContent = lot.kind === 'title' ? 'ТИТУЛ' : 'ПАЛИТРА';
    kind.style.cssText =
      'color:rgba(191,239,245,0.4);font:700 7px/1 ui-monospace,monospace;letter-spacing:0.12em';

    top.appendChild(name);
    top.appendChild(kind);
    card.appendChild(top);

    const hint = document.createElement('div');
    hint.textContent = `${lot.hint}  ·  потолок ${cap} CP`;
    hint.style.cssText =
      'margin-top:4px;color:rgba(191,239,245,0.35);font:8px/1.4 ui-monospace,monospace';
    card.appendChild(hint);

    const info = document.createElement('div');
    info.textContent =
      `ТЕКУЩАЯ СТАВКА ${lot.bid} CP   ·   ШАГ ${lot.step}   ·   ` +
      `${lot.leader.length > 0 ? `ЛИДЕР ${lot.leader}` : 'СТАВОК НЕТ'}`;
    info.style.cssText =
      'margin-top:7px;color:rgba(191,239,245,0.65);font:9px/1.4 ui-monospace,monospace';
    card.appendChild(info);

    // — История ставок —
    if (lot.log.length > 0) {
      const log = document.createElement('div');
      log.style.cssText =
        'margin-top:6px;padding-left:8px;border-left:1px solid rgba(255,179,0,0.25)';

      for (let i = 0; i < Math.min(3, lot.log.length); i++) {
        const e = lot.log[i];
        const line = document.createElement('div');
        line.textContent = `${e.name} — ${e.bid} CP`;
        line.style.cssText = [
          'font:8px/1.4 ui-monospace,monospace',
          `color:${e.name === 'ВЫ' ? 'rgba(0,243,255,0.7)' : 'rgba(191,239,245,0.32)'}`,
        ].join(';');
        log.appendChild(line);
      }
      card.appendChild(log);
    }

    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:8px';

    const time = document.createElement('div');
    time.textContent = lot.state === 'open'
      ? `ДО КОНЦА ${leftText(lot.endsAt - Date.now())}`
      : won ? 'ВЫИГРАН' : 'ПРОИГРАН';
    time.style.cssText = [
      'flex:1',
      `color:${lot.state === 'open' ? 'rgba(0,243,255,0.7)' : won ? 'rgba(0,255,156,0.8)' : 'rgba(191,239,245,0.3)'}`,
      'font:8px/1.3 ui-monospace,monospace', 'letter-spacing:0.06em',
    ].join(';');

    foot.appendChild(time);

    if (lot.state === 'open') {
      const next = Math.min(cap, lot.bid + lot.step);

      const btn = document.createElement('button');
      btn.textContent = `+${lot.step} → ${next} CP`;
      btn.disabled = next <= lot.bid;
      btn.style.cssText = [
        'padding:8px 10px', 'border-radius:7px', 'background:transparent',
        `border:1px solid ${next <= lot.bid ? 'rgba(191,239,245,0.18)' : 'rgba(255,179,0,0.8)'}`,
        `color:${next <= lot.bid ? 'rgba(191,239,245,0.3)' : '#FFB300'}`,
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
        'cursor:pointer',
      ].join(';');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.say(this.auction.bid(lot.id));
      });
      foot.appendChild(btn);
    } else if (owned) {
      const tag = document.createElement('div');
      tag.textContent = 'В КОЛЛЕКЦИИ';
      tag.style.cssText =
        'color:rgba(0,255,156,0.8);font:700 8px/1 ui-monospace,monospace;letter-spacing:0.08em';
      foot.appendChild(tag);
    }

    card.appendChild(foot);

    // — Своя сумма —
    if (lot.state === 'open') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;margin-top:7px';

      const min = Math.min(cap, lot.bid + lot.step);
      const input = document.createElement('input');
      input.type = 'number';
      input.inputMode = 'numeric';
      input.min = String(min);
      input.max = String(cap);
      input.step = String(lot.step);
      input.placeholder = `минимум ${min}`;
      input.value = this.drafts.get(lot.id) ?? '';
      input.style.cssText = [
        'flex:1', 'min-width:0', 'box-sizing:border-box',
        'padding:7px 9px', 'border-radius:7px',
        'background:rgba(0,10,14,0.92)', 'border:1px solid rgba(255,179,0,0.25)',
        'color:#FFB300', 'font:700 9px/1 ui-monospace,monospace',
        'outline:none', 'text-align:right',
      ].join(';');
      input.addEventListener('pointerdown', (e) => e.stopPropagation());
      input.addEventListener('input', () => {
        this.drafts.set(lot.id, input.value);
      });

      const own = document.createElement('button');
      own.textContent = 'СТАВКА';
      own.style.cssText = [
        'padding:7px 11px', 'border-radius:7px', 'background:transparent',
        'border:1px solid rgba(0,243,255,0.7)', 'color:#00F3FF',
        'font:700 8px/1 ui-monospace,monospace', 'letter-spacing:0.06em',
        'cursor:pointer',
      ].join(';');
      own.addEventListener('click', (e) => {
        e.stopPropagation();
        const raw = input.value.trim();
        const amount = raw.length === 0 ? lot.bid + lot.step : Number(raw);

        if (!Number.isFinite(amount)) {
          this.say('неверная сумма');
          return;
        }

        this.drafts.delete(lot.id);
        this.say(this.auction.bidCustom(lot.id, amount));
      });

      row.appendChild(input);
      row.appendChild(own);
      card.appendChild(row);
    }

    return card;
  }
}
