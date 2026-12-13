export type ClanRole = 'leader' | 'officer' | 'veteran' | 'member' | 'rookie';

export type QuestKind = 'daily' | 'weekly' | 'monthly';

export type QuestMetric = 'kills' | 'parries' | 'sectors' | 'runs' | 'bossDamage';

export interface ClanMember {
  id: string;
  name: string;
  role: ClanRole;
  level: number;
  cxp: number;
  /** Бот-заглушка локального режима: на сервере заменяется живым игроком. */
  bot: boolean;
  lastSeenDay: number;
}

export interface ClanQuest {
  id: string;
  kind: QuestKind;
  title: string;
  metric: QuestMetric;
  target: number;
  progress: number;
  rewardCp: number;
  rewardBits: number;
  claimed: boolean;
  period: number;
}

export interface ClanContribution {
  memberId: string;
  name: string;
  damage: number;
}

export interface ClanBoss {
  week: number;
  name: string;
  hp: number;
  maxHp: number;
  contributions: ClanContribution[];
  attemptsLeft: number;
  attemptsMax: number;
}

export interface ClanShopItem {
  id: string;
  name: string;
  price: number;
  kind: 'banner' | 'frame' | 'title';
  sold: boolean;
}

export interface ClanLogEntry {
  id: number;
  at: number;
  text: string;
}

export interface ClanEmblem {
  seed: number;
  hue: number;
  rings: number;
  spikes: number;
  rotation: number;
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
  /** Счёт последнего забега: им бьют кланового босса. */
  lastScore: number;
}

export const ROLE_LABELS: Record<ClanRole, string> = {
  leader: 'ЛИДЕР',
  officer: 'ОФИЦЕР',
  veteran: 'ВЕТЕРАН',
  member: 'УЧАСТНИК',
  rookie: 'НОВИЧОК',
};
