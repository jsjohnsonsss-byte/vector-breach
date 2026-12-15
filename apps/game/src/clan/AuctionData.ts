export interface AuctionRewardDef {
  id: string;
  name: string;
  hint: string;
  hex?: number;
}

export const AUCTION_TITLES: AuctionRewardDef[] = [
  { id: 'auc_void', name: 'ПУСТОТНЫЙ КУРСОР', hint: 'аукционный титул' },
  { id: 'auc_emp', name: 'ИМПЕРАТОР РЕШЁТКИ', hint: 'аукционный титул' },
  { id: 'auc_first', name: 'ПЕРВЫЙ ВЗЛОМ', hint: 'аукционный титул' },
  { id: 'auc_last', name: 'ПОСЛЕДНИЙ ТИК', hint: 'аукционный титул' },
];

export const AUCTION_PALETTES: AuctionRewardDef[] = [
  { id: 'auc_blood', name: 'БАГРОВАЯ ЯРОСТЬ', hint: 'аукционная палитра', hex: 0xff0040 },
  { id: 'auc_gold', name: 'ЗОЛОТОЙ КОНТУР', hint: 'аукционная палитра', hex: 0xffb300 },
  { id: 'auc_ice', name: 'ЛЕДЯНОЙ ПРЕДЕЛ', hint: 'аукционная палитра', hex: 0x9fe8ff },
  { id: 'auc_abyss', name: 'БЕЗДНА', hint: 'аукционная палитра', hex: 0x7a2bff },
];

const WON_KEY = 'vb.auction.won.v1';

function readWon(): string[] {
  try {
    const raw = localStorage.getItem(WON_KEY);
    if (raw === null) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const out: string[] = [];
    for (const v of parsed) if (typeof v === 'string') out.push(v);
    return out;
  } catch {
    return [];
  }
}

function writeWon(list: string[]): void {
  try {
    localStorage.setItem(WON_KEY, JSON.stringify(list));
  } catch {
    // приватный режим
  }
}

export function auctionOwned(id: string): boolean {
  return readWon().indexOf(id) >= 0;
}

export function awardAuction(id: string): void {
  const list = readWon();
  if (list.indexOf(id) >= 0) return;
  list.push(id);
  writeWon(list);
}

export function auctionOwnedList(): string[] {
  return readWon();
}

export function auctionRewardById(id: string): AuctionRewardDef | null {
  for (const t of AUCTION_TITLES) if (t.id === id) return t;
  for (const p of AUCTION_PALETTES) if (p.id === id) return p;
  return null;
}
