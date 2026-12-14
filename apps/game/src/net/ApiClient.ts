export interface ContentManifest {
  version: number;
  etag: string;
  packs: Array<{ name: string; version: number }>;
}

export type AccountRole = 'player' | 'dev';

export interface AccountProfile {
  id: string;
  nickname: string;
  role: AccountRole;
  createdAt: number;
  runs: number;
  bestScore: number;
  bestSector: number;
}

export interface SubmitPayload {
  seed: number;
  score: number;
  sector: number;
  kills: number;
  parries: number;
  verified: boolean;
}

export interface SubmitResult {
  accepted: boolean;
  rank: number;
  reason: string;
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  score: number;
  sector: number;
  at: number;
  verified: boolean;
  ref: boolean;
}

export interface ApiClient {
  getManifest(): Promise<ContentManifest>;
  getEnemyPack(): Promise<unknown>;
  getBalance(): Promise<unknown>;
  getCardPack(): Promise<unknown>;
  getModePack(): Promise<unknown>;

  getAccount(): Promise<AccountProfile>;
  renameAccount(nickname: string): Promise<AccountProfile>;
  submitRun(payload: SubmitPayload): Promise<SubmitResult>;
  getLeaderboard(seed: number): Promise<LeaderboardEntry[]>;
}
