import type {
  AccountProfile,
  ApiClient,
  ContentManifest,
  LeaderboardEntry,
  SubmitPayload,
  SubmitResult,
} from './ApiClient';
import enemiesJson from '../content/data/enemies.json';
import balanceJson from '../content/data/balance.json';
import cardsJson from '../content/data/cards.json';
import modesJson from '../content/data/modes.json';

const ACCOUNT_KEY = 'vb.account.v1';
const BOARD_KEY = 'vb.board.v2';
const BOARD_LIMIT = 100;
const NICK_MAX = 16;

interface StoredAccount {
  id: string;
  nickname: string;
  createdAt: number;
  runs: number;
  bestScore: number;
  bestSector: number;
}

interface StoredBoardEntry {
  seed: number;
  id: string;
  nickname: string;
  score: number;
  sector: number;
  at: number;
  verified: boolean;
}

function genId(): string {
  const bytes = new Uint8Array(6);
  const c = globalThis.crypto;
  if (c !== undefined && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);

  let s = '';
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
  return s;
}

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

function packOr<T>(value: unknown, fallback: T): T {
  return value === null || value === undefined ? fallback : (value as T);
}

export class LocalApi implements ApiClient {
  private readonly contentVersion: number;
  private cachedAccount: AccountProfile | null = null;

  constructor() {
    const ev = packOr<{ version?: number }>(enemiesJson, { version: 1 }).version ?? 1;
    const bv = packOr<{ version?: number }>(balanceJson, { version: 1 }).version ?? 1;
    const cv = packOr<{ version?: number }>(cardsJson, { version: 1 }).version ?? 1;
    const mv = packOr<{ version?: number }>(modesJson, { version: 1 }).version ?? 1;
    this.contentVersion = ev * 100000 + bv * 1000 + cv * 10 + mv;
  }

  getManifest(): Promise<ContentManifest> {
    return Promise.resolve({
      version: this.contentVersion,
      etag: `local-${this.contentVersion}`,
      packs: [
        { name: 'enemies', version: packOr<{ version?: number }>(enemiesJson, { version: 1 }).version ?? 1 },
        { name: 'balance', version: packOr<{ version?: number }>(balanceJson, { version: 1 }).version ?? 1 },
        { name: 'cards', version: packOr<{ version?: number }>(cardsJson, { version: 1 }).version ?? 1 },
        { name: 'modes', version: packOr<{ version?: number }>(modesJson, { version: 1 }).version ?? 1 },
      ],
    });
  }

  getEnemyPack(): Promise<unknown> {
    return Promise.resolve(packOr(enemiesJson, { version: 1, enemies: [] }));
  }

  getBalance(): Promise<unknown> {
    return Promise.resolve(packOr(balanceJson, { version: 1 }));
  }

  getCardPack(): Promise<unknown> {
    return Promise.resolve(packOr(cardsJson, { version: 1, cards: [] }));
  }

  getModePack(): Promise<unknown> {
    return Promise.resolve(packOr(modesJson, { version: 1, modes: [] }));
  }

  getAccount(): Promise<AccountProfile> {
    if (this.cachedAccount !== null) return Promise.resolve(this.cachedAccount);

    const stored = readJson<StoredAccount | null>(ACCOUNT_KEY, null);
    const acc: StoredAccount =
      stored !== null && typeof stored.id === 'string'
        ? stored
        : { id: genId(), nickname: '', createdAt: Date.now(), runs: 0, bestScore: 0, bestSector: 1 };

    writeJson(ACCOUNT_KEY, acc);
    this.cachedAccount = this.toProfile(acc);
    return Promise.resolve(this.cachedAccount);
  }

  renameAccount(nickname: string): Promise<AccountProfile> {
    const acc = readJson<StoredAccount | null>(ACCOUNT_KEY, null);
    if (acc === null) return this.getAccount();

    acc.nickname = nickname.trim().slice(0, NICK_MAX);
    writeJson(ACCOUNT_KEY, acc);
    this.cachedAccount = this.toProfile(acc);
    return Promise.resolve(this.cachedAccount);
  }

  submitRun(payload: SubmitPayload): Promise<SubmitResult> {
    const acc = readJson<StoredAccount | null>(ACCOUNT_KEY, null);
    if (acc === null) return Promise.resolve({ accepted: false, rank: 0, reason: 'аккаунт не найден' });

    acc.runs++;
    if (payload.score > acc.bestScore) {
      acc.bestScore = payload.score;
      acc.bestSector = payload.sector;
    }
    writeJson(ACCOUNT_KEY, acc);
    this.cachedAccount = this.toProfile(acc);

    const board = readJson<StoredBoardEntry[]>(BOARD_KEY, []);
    const nick = acc.nickname.length > 0 ? acc.nickname : `ОПЕРАТОР-${acc.id.slice(0, 4).toUpperCase()}`;

    let existing: StoredBoardEntry | null = null;
    for (const e of board) {
      if (e.id === acc.id && e.seed === payload.seed) {
        existing = e;
        break;
      }
    }

    const better =
      existing === null ||
      payload.score > existing.score ||
      (payload.score === existing.score && payload.sector > existing.sector);

    if (existing === null) {
      board.push({ seed: payload.seed, id: acc.id, nickname: nick, score: payload.score, sector: payload.sector, at: Date.now(), verified: payload.verified });
    } else if (better) {
      existing.nickname = nick;
      existing.score = payload.score;
      existing.sector = payload.sector;
      existing.at = Date.now();
      existing.verified = payload.verified;
    }

    const sorted = this.sort(board);
    writeJson(BOARD_KEY, sorted.slice(0, BOARD_LIMIT * 4));

    let rank = 0;
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].id === acc.id && sorted[i].seed === payload.seed) {
        rank = i + 1;
        break;
      }
    }

    return Promise.resolve({ accepted: true, rank, reason: better ? 'обновлено' : 'предыдущий результат лучше' });
  }

  getLeaderboard(seed: number): Promise<LeaderboardEntry[]> {
    const board = readJson<StoredBoardEntry[]>(BOARD_KEY, []);
    const mine = board.filter((e) => e.seed === seed);
    const sorted = this.sort(mine).slice(0, BOARD_LIMIT);

    const out: LeaderboardEntry[] = [];
    for (const e of sorted) {
      out.push({ id: e.id, nickname: e.nickname, score: e.score, sector: e.sector, at: e.at, verified: e.verified, ref: false });
    }
    return Promise.resolve(out);
  }

  private sort(list: StoredBoardEntry[]): StoredBoardEntry[] {
    return list.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.sector !== a.sector) return b.sector - a.sector;
      return a.at - b.at;
    });
  }

  private toProfile(acc: StoredAccount): AccountProfile {
    return {
      id: acc.id,
      nickname: acc.nickname.length > 0 ? acc.nickname : `ОПЕРАТОР-${acc.id.slice(0, 4).toUpperCase()}`,
      role: 'player',
      createdAt: acc.createdAt,
      runs: acc.runs,
      bestScore: acc.bestScore,
      bestSector: acc.bestSector,
    };
  }
}
