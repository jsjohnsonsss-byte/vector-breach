export type ClanRole = 'leader' | 'officer' | 'veteran' | 'member' | 'rookie';

export interface ClanMember {
  id: string;
  name: string;
  role: ClanRole;
  level: number;
  cxp: number;
  bot: boolean;
  lastSeenDay: number;
}

export interface ClanQuest {
  id: string;
  kind: 'daily' | 'weekly' | 'monthly';
  title: string;
  metric: 'kills' | 'parries' | 'runs' | 'sectors';
  target: number;
  progress: number;
  rewardCp: number;
  rewardBits: number;
  claimed: boolean;
  period: number;
}

export interface ClanBossContribution {
  memberId: string;
  name: string;
  damage: number;
}

export interface ClanBoss {
  week: number;
  name: string;
  hp: number;
  maxHp: number;
  contributions: ClanBossContribution[];
  attemptsLeft: number;
  attemptsMax: number;
}

export interface ClanShopItem {
  id: string;
  name: string;
  price: number;
  kind: 'frame' | 'banner' | 'title';
  sold: boolean;
}

export interface ClanLogEntry {
  id: number;
  at: number;
  text: string;
}

/**
 * Эмблема клана. shape/pattern/hue/glow необязательны — старые
 * сохранения читаются, студия подставляет значения по умолчанию.
 */
export interface ClanEmblem {
  seed: number;
  shape?: string;
  pattern?: string;
  hue?: number;
  glow?: number;
}

export interface ClanData {
  version: number;
  name: string;
  tag: string;
  emblem: ClanEmblem;
  level: number;
  cxp: number;
  cp: number;
  createdDay: number;
  members: ClanMember[];
  quests: ClanQuest[];
  boss: ClanBoss;
  shop: ClanShopItem[];
  log: ClanLogEntry[];
  week: number;
  day: number;
  month: number;
  nextLogId: number;
  lastScore: number;
  perks: string[];
  equipped: Record<string, string>;
}
