import { AUCTION_PALETTES, AUCTION_TITLES, awardAuction } from './AuctionData';
import type { ClanSystem } from './ClanSystem';

const KEY = 'vb.auction.v1';
const BOT_NAMES = ['KERNEL', 'NOVA', 'VOID', 'PULSE', 'AXIOM', 'HELIX'];
const LOT_COUNT = 6;
const MAX_BID_MUL = 12;
const LOG_LIMIT = 6;

export interface BidEntry {
  name: string;
  bid: number;
}

export interface AuctionLot {
  id: string;
  rewardId: string;
  kind: 'title' | 'palette';
  name: string;
  hint: string;
  base: number;
  step: number;
  bid: number;
  leader: string;
  leaderId: string;
  myHeld: number;
  endsAt: number;
  state: 'open' | 'won' | 'lost';
  log: BidEntry[];
}

interface AuctionState {
  version: number;
  week: number;
  lots: AuctionLot[];
}

interface RewardPick {
  kind: 'title' | 'palette';
  id: string;
  name: string;
  hint: string;
}

function weekNow(): number {
  return Math.floor(Date.now() / 86400000 / 7);
}

function fresh(week: number): AuctionState {
  return { version: 1, week, lots: [] };
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function shuffle(week: number): RewardPick[] {
  const pool: RewardPick[] = [];

  for (const t of AUCTION_TITLES) {
    pool.push({ kind: 'title', id: t.id, name: t.name, hint: t.hint });
  }
  for (const p of AUCTION_PALETTES) {
    pool.push({ kind: 'palette', id: p.id, name: p.name, hint: p.hint });
  }

  const order: number[] = [];
  for (let i = 0; i < pool.length; i++) order.push(i);

  let seed = (week * 2654435761 + 17) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }

  const out: RewardPick[] = [];
  for (const idx of order) {
    if (out.length >= LOT_COUNT) break;
    out.push(pool[idx]);
  }

  return out;
}

function makeLots(week: number): AuctionLot[] {
  const picks = shuffle(week);
  const now = Date.now();
  const out: AuctionLot[] = [];

  for (let i = 0; i < picks.length; i++) {
    const p = picks[i];
    const base = 220 + i * 140;

    out.push({
      id: `${p.id}_w${week}`,
      rewardId: p.id,
      kind: p.kind,
      name: p.name,
      hint: p.hint,
      base,
      step: 60 + i * 15,
      bid: base,
      leader: '',
      leaderId: '',
      myHeld: 0,
      endsAt: now + Math.round((1 + i * 0.6) * 86400000),
      state: 'open',
      log: [],
    });
  }

  return out;
}

function parseLog(v: unknown): BidEntry[] {
  if (!Array.isArray(v)) return [];

  const out: BidEntry[] = [];
  for (const item of v) {
    if (!isObj(item)) continue;

    const name = item['name'];
    const bid = item['bid'];
    if (typeof name !== 'string' || typeof bid !== 'number') continue;

    out.push({ name, bid: Math.round(bid) });
    if (out.length >= LOG_LIMIT) break;
  }

  return out;
}

/**
 * Клановый аукцион: лоты недели из уникальных титулов и палитр, ставки
 * в CP, боты поднимают цену. Есть шаг и своя сумма; история последних
 * ставок хранится у лота.
 */
export class ClanAuction {
  private state: AuctionState;
  lastMessage = '';

  constructor(private readonly clan: ClanSystem) {
    this.state = this.load();
    this.sync();
  }

  private load(): AuctionState {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh(weekNow());

      const parsed = JSON.parse(raw) as Partial<AuctionState>;
      const week = typeof parsed.week === 'number' ? parsed.week : weekNow();

      const lots: AuctionLot[] = [];
      if (Array.isArray(parsed.lots)) {
        for (const rawLot of parsed.lots) {
          if (!isObj(rawLot)) continue;

          const kind = rawLot['kind'] === 'palette' ? 'palette' : 'title';
          const stateRaw = rawLot['state'];
          const state: AuctionLot['state'] =
            stateRaw === 'won' ? 'won' : stateRaw === 'lost' ? 'lost' : 'open';

          lots.push({
            id: String(rawLot['id'] ?? ''),
            rewardId: String(rawLot['rewardId'] ?? ''),
            kind,
            name: String(rawLot['name'] ?? ''),
            hint: String(rawLot['hint'] ?? ''),
            base: typeof rawLot['base'] === 'number' ? rawLot['base'] : 200,
            step: typeof rawLot['step'] === 'number' ? rawLot['step'] : 50,
            bid: typeof rawLot['bid'] === 'number' ? rawLot['bid'] : 200,
            leader: String(rawLot['leader'] ?? ''),
            leaderId: String(rawLot['leaderId'] ?? ''),
            myHeld: typeof rawLot['myHeld'] === 'number' ? rawLot['myHeld'] : 0,
            endsAt: typeof rawLot['endsAt'] === 'number' ? rawLot['endsAt'] : Date.now(),
            state,
            log: parseLog(rawLot['log']),
          });
        }
      }

      return { version: 1, week, lots };
    } catch {
      return fresh(weekNow());
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // приватный режим
    }
  }

  private sync(): void {
    const week = weekNow();

    if (this.state.week !== week || this.state.lots.length === 0) {
      this.state = fresh(week);
      this.state.lots = makeLots(week);
      this.persist();
    }
  }

  lots(): AuctionLot[] {
    return this.state.lots;
  }

  cp(): number {
    return this.clan.data === null ? 0 : this.clan.data.cp;
  }

  private persistClan(): void {
    if (this.clan.data === null) return;
    this.clan.setLastScore(this.clan.data.lastScore);
  }

  private charge(amount: number): boolean {
    const c = this.clan.data;
    if (c === null) return false;
    if (c.cp < amount) return false;

    c.cp -= amount;
    this.persistClan();
    return true;
  }

  private refund(amount: number): void {
    const c = this.clan.data;
    if (c === null || amount <= 0) return;

    c.cp += amount;
    this.persistClan();
  }

  private pushLog(lot: AuctionLot, name: string, bid: number): void {
    lot.log.unshift({ name, bid });
    if (lot.log.length > LOG_LIMIT) lot.log.length = LOG_LIMIT;
  }

  private placeBid(lot: AuctionLot, amount: number, name: string, id: string): string {
    const value = Math.round(amount);

    if (!Number.isFinite(value)) return 'неверная сумма';
    if (value <= lot.bid) return `ставка должна быть выше ${lot.bid} CP`;
    if (value > lot.base * MAX_BID_MUL) return `потолок лота ${lot.base * MAX_BID_MUL} CP`;
    if (lot.leaderId === id) return 'вы уже лидируете';

    const extra = value - lot.myHeld;
    if (extra > 0 && !this.charge(extra)) return 'недостаточно CP';

    lot.bid = value;
    lot.myHeld = id === 'you' ? value : 0;
    lot.leader = name;
    lot.leaderId = id;

    this.pushLog(lot, name, value);
    this.persist();
    return `ставка ${value} CP · ${name}`;
  }

  /** Шаговая ставка: цена поднимается ровно на шаг лота. */
  bid(lotId: string): string {
    this.sync();

    if (this.clan.data === null) return 'сначала вступи в клан';

    let lot: AuctionLot | null = null;
    for (const l of this.state.lots) if (l.id === lotId) lot = l;
    if (lot === null) return 'лот не найден';
    if (lot.state !== 'open') return 'лот уже закрыт';

    return this.placeBid(lot, lot.bid + lot.step, 'ВЫ', 'you');
  }

  /** Своя сумма: не ниже шага, но выше текущей ставки. */
  bidCustom(lotId: string, amount: number): string {
    this.sync();

    if (this.clan.data === null) return 'сначала вступи в клан';

    let lot: AuctionLot | null = null;
    for (const l of this.state.lots) if (l.id === lotId) lot = l;
    if (lot === null) return 'лот не найден';
    if (lot.state !== 'open') return 'лот уже закрыт';

    const value = Math.round(amount);
    if (value < lot.bid + lot.step) {
      return `минимум ${lot.bid + lot.step} CP`;
    }

    return this.placeBid(lot, value, 'ВЫ', 'you');
  }

  /** Время и активность ботов. */
  tick(): void {
    this.sync();

    const now = Date.now();
    let changed = false;

    for (const lot of this.state.lots) {
      if (lot.state !== 'open') continue;

      if (now >= lot.endsAt) {
        this.closeLot(lot);
        changed = true;
        continue;
      }

      if (Math.random() < 0.08) {
        if (this.botBid(lot)) changed = true;
      }
    }

    if (changed) this.persist();
  }

  private botBid(lot: AuctionLot): boolean {
    if (lot.bid >= lot.base * MAX_BID_MUL) return false;

    const bot = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
    if (lot.leaderId === bot) return false;

    if (lot.leaderId === 'you' && lot.myHeld > 0) {
      this.refund(lot.myHeld);
      lot.myHeld = 0;
    }

    lot.bid += lot.step;
    lot.leader = bot;
    lot.leaderId = bot;

    this.pushLog(lot, bot, lot.bid);
    this.lastMessage = `${bot} поднял ставку: ${lot.bid} CP`;
    return true;
  }

  private closeLot(lot: AuctionLot): void {
    if (lot.leaderId === 'you') {
      lot.state = 'won';
      awardAuction(lot.rewardId);
      lot.myHeld = 0;
      this.lastMessage = `лот «${lot.name}» ваш`;
      return;
    }

    lot.state = 'lost';
    if (lot.myHeld > 0) {
      this.refund(lot.myHeld);
      lot.myHeld = 0;
    }
    this.lastMessage = `лот «${lot.name}» ушёл другому`;
  }
}
