import { bossOfDay } from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';
import { PERKS, perkById } from './ClanPerks';
import { shopForWeek } from './ClanShopCatalog';
import { normalizeEmblem } from './ClanEmblemPreview';
import type {
  ClanBoss,
  ClanData,
  ClanEmblem,
  ClanMember,
  ClanQuest,
  ClanShopItem,
} from './ClanTypes';

const KEY = 'vb.clan.v1';

export const CLAN_MIN_LEVEL = 2;
export const CLAN_CREATE_BITS = 0;
export const CLAN_LEVEL_MAX = 30;
export const CLAN_NAME_MIN = 3;
export const CLAN_NAME_MAX = 16;
export const CLAN_TAG_MIN = 2;
export const CLAN_TAG_MAX = 5;

const CXP_PER_LEVEL = 500;
const BOSS_ATTEMPTS = 4;
const BOT_NAMES = ['KERNEL', 'NOVA', 'VOID', 'PULSE', 'AXIOM'];

const QUEST_POOL: Array<{ metric: ClanQuest['metric']; title: string; target: number; rewardCp: number; rewardBits: number }> = [
  { metric: 'kills', title: 'Уничтожить врагов', target: 60, rewardCp: 40, rewardBits: 15 },
  { metric: 'parries', title: 'Сделать парирований', target: 20, rewardCp: 50, rewardBits: 20 },
  { metric: 'sectors', title: 'Пройти секторов', target: 6, rewardCp: 60, rewardBits: 25 },
  { metric: 'runs', title: 'Совершить забегов', target: 2, rewardCp: 30, rewardBits: 10 },
];

export interface ClanRunStats {
  score: number;
  kills: number;
  parries: number;
  sectors: number;
}

export interface KickResult {
  ok: boolean;
  message: string;
  lostXp: number;
}

function dayNow(): number {
  return Math.floor(Date.now() / 86400000);
}

function weekNow(): number {
  return Math.floor(dayNow() / 7);
}

function monthNow(): number {
  const d = new Date();
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

function lcg(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeMembers(day: number): ClanMember[] {
  const out: ClanMember[] = [
    { id: 'you', name: 'ВЫ', role: 'leader', level: 1, cxp: 0, bot: false, lastSeenDay: day },
  ];

  const roles: ClanMember['role'][] = ['officer', 'veteran', 'member', 'member', 'rookie'];

  for (let i = 0; i < BOT_NAMES.length; i++) {
    out.push({
      id: `bot-${i}`, name: BOT_NAMES[i], role: roles[i],
      level: 3 + i * 2, cxp: 100 + i * 40, bot: true, lastSeenDay: day,
    });
  }

  return out;
}

function makeDaily(day: number): ClanQuest[] {
  const rnd = lcg(day * 7919 + 13);
  const out: ClanQuest[] = [];
  const used = new Set<number>();

  while (out.length < 3) {
    const idx = Math.floor(rnd() * QUEST_POOL.length) % QUEST_POOL.length;
    if (used.has(idx)) continue;
    used.add(idx);

    const p = QUEST_POOL[idx];
    const target = Math.round(p.target * (1 + (day % 5) * 0.1));

    out.push({
      id: `d${day}_${idx}`, kind: 'daily', title: `${p.title}: ${target}`,
      metric: p.metric, target, progress: 0,
      rewardCp: p.rewardCp, rewardBits: p.rewardBits,
      claimed: false, period: day,
    });
  }

  return out;
}

function makeWeekly(week: number): ClanQuest {
  return {
    id: `w${week}`, kind: 'weekly', title: 'КЛАНОВЫЙ РУБЕЖ: уничтожить 500 врагов вместе',
    metric: 'kills', target: 500, progress: 0,
    rewardCp: 150, rewardBits: 60, claimed: false, period: week,
  };
}

function makeMonthly(month: number): ClanQuest {
  return {
    id: `m${month}`, kind: 'monthly', title: 'ОПЕРАЦИЯ МЕСЯЦА: пройти 120 секторов вместе',
    metric: 'sectors', target: 120, progress: 0,
    rewardCp: 400, rewardBits: 150, claimed: false, period: month,
  };
}

function makeBoss(_week: number, members: number, level: number): ClanBoss {
  const day = dayNow();
  const def = bossOfDay(day);
  const base = 4000 + members * 600 + level * 300;
  const hp = Math.round((base * def.hpMulQ) / 1024);

  return {
    week: day, name: def.name, hp, maxHp: hp,
    contributions: [], attemptsLeft: BOSS_ATTEMPTS, attemptsMax: BOSS_ATTEMPTS,
  };
}

function makeShop(week: number): ClanShopItem[] {
  return shopForWeek(week);
}

function applyBotDay(d: ClanData, day: number): void {
  const rnd = lcg(day * 104729 + normalizeEmblem(d.emblem).seed);

  for (const m of d.members) {
    if (!m.bot) continue;
    if (m.lastSeenDay === day) continue;
    m.lastSeenDay = day;

    for (const q of d.quests) {
      const share = q.kind === 'daily' ? 0.06 + rnd() * 0.09 : 0.01 + rnd() * 0.02;
      q.progress = Math.min(q.target, q.progress + Math.round(q.target * share));
    }

    d.cxp += 20;
    d.cp += 10;
    m.cxp += 20;
  }

  d.level = clamp(1 + Math.floor(d.cxp / CXP_PER_LEVEL), 1, CLAN_LEVEL_MAX);
}

export class ClanSystem {
  data: ClanData | null = null;

  constructor(private readonly save: SaveStore) {
    this.data = this.load();
    if (this.data !== null) this.sync();
  }

  get inClan(): boolean {
    return this.data !== null;
  }

  canCreate(): boolean {
    return this.save.data.progress.level >= CLAN_MIN_LEVEL && this.save.data.totals.bits >= CLAN_CREATE_BITS;
  }

  create(name: string, tag: string, emblem: ClanEmblem): string {
    if (this.data !== null) return 'клан уже создан';

    const trimmed = name.trim();
    const tagUp = tag.trim().toUpperCase().replace(/[^A-Z0-9А-ЯЁ]/g, '');

    if (trimmed.length < CLAN_NAME_MIN) return `название короче ${CLAN_NAME_MIN} символов`;
    if (trimmed.length > CLAN_NAME_MAX) return `название длиннее ${CLAN_NAME_MAX} символов`;
    if (tagUp.length < CLAN_TAG_MIN) return `тег короче ${CLAN_TAG_MIN} символов`;
    if (tagUp.length > CLAN_TAG_MAX) return `тег длиннее ${CLAN_TAG_MAX} символов`;
    if (this.save.data.progress.level < CLAN_MIN_LEVEL) return `нужен ${CLAN_MIN_LEVEL}-й уровень аккаунта`;
    if (this.save.data.totals.bits < CLAN_CREATE_BITS) return `нужно ${CLAN_CREATE_BITS} Бит`;

    const day = dayNow();
    const week = weekNow();
    const month = monthNow();
    const members = makeMembers(day);
    const norm = normalizeEmblem(emblem);

    this.data = {
      version: 2, name: trimmed, tag: tagUp, emblem: norm,
      level: 1, cxp: 0, cp: 0, createdDay: day, members,
      quests: [...makeDaily(day), makeWeekly(week), makeMonthly(month)],
      boss: makeBoss(week, members.length, 1),
      shop: makeShop(week), log: [], week, day, month,
      nextLogId: 1, lastScore: 0, perks: [], equipped: {},
    };

    this.log(`клан «${trimmed}» [${tagUp}] создан`);
    this.persist();
    return '';
  }

  /** Сохранение эмблемы после студии. */
  saveEmblem(emblem: ClanEmblem): string {
    const d = this.data;
    if (d === null) return 'сначала вступи в клан';

    d.emblem = normalizeEmblem(emblem);
    this.log('эмблема обновлена');
    this.persist();
    return 'эмблема сохранена';
  }

  leave(): void {
    this.data = null;
    try {
      localStorage.removeItem(KEY);
    } catch {
      // приватный режим
    }
  }

  setLastScore(score: number): void {
    if (this.data === null) return;
    this.data.lastScore = score;
    this.persist();
  }

  onRun(stats: ClanRunStats): void {
    const d = this.data;
    if (d === null) return;

    d.lastScore = stats.score;

    for (const q of d.quests) {
      if (q.claimed) continue;
      if (q.metric === 'kills') q.progress = Math.min(q.target, q.progress + stats.kills);
      else if (q.metric === 'parries') q.progress = Math.min(q.target, q.progress + stats.parries);
      else if (q.metric === 'sectors') q.progress = Math.min(q.target, q.progress + stats.sectors);
      else if (q.metric === 'runs') q.progress = Math.min(q.target, q.progress + 1);
    }

    const cxp = stats.kills + stats.parries * 2 + stats.sectors * 10;
    d.cxp += cxp;
    d.cp += Math.max(1, Math.round(stats.score / 40));
    d.level = clamp(1 + Math.floor(d.cxp / CXP_PER_LEVEL), 1, CLAN_LEVEL_MAX);

    const me = this.memberOf('you');
    if (me !== null) me.cxp += cxp;

    this.persist();
  }

  recordBossResult(damage: number): string {
    const d = this.data;
    if (d === null) return 'клана нет';
    if (d.boss.hp <= 0) return 'страж уже уничтожен';
    if (d.boss.attemptsLeft <= 0) return 'попытки на эти сутки исчерпаны';

    const dmg = clamp(Math.round(damage), 0, 99999);
    if (dmg <= 0) return 'урона не было';

    d.boss.attemptsLeft--;
    d.boss.hp = Math.max(0, d.boss.hp - dmg);

    let mine: { memberId: string; name: string; damage: number } | null = null;
    for (const c of d.boss.contributions) if (c.memberId === 'you') mine = c;

    if (mine === null) d.boss.contributions.push({ memberId: 'you', name: 'ВЫ', damage: dmg });
    else mine.damage += dmg;

    d.boss.contributions.sort((a, b) => b.damage - a.damage);

    d.cxp += 40;
    d.level = clamp(1 + Math.floor(d.cxp / CXP_PER_LEVEL), 1, CLAN_LEVEL_MAX);

    this.log(`вклад в стража: ${dmg} урона`);
    this.persist();
    return `вклад ${dmg}`;
  }

  claimQuest(id: string): string {
    const d = this.data;
    if (d === null) return 'клана нет';

    for (const q of d.quests) {
      if (q.id !== id) continue;
      if (q.claimed) return 'уже получено';
      if (q.progress < q.target) return 'цель не достигнута';

      q.claimed = true;
      d.cp += q.rewardCp;
      d.cxp += 60;
      d.level = clamp(1 + Math.floor(d.cxp / CXP_PER_LEVEL), 1, CLAN_LEVEL_MAX);

      if (q.rewardBits > 0) {
        this.save.data.totals.bits += q.rewardBits;
        this.save.commit();
      }

      this.log(`награда за «${q.title}» получена`);
      this.persist();
      return `+${q.rewardCp} CP · +${q.rewardBits} БИТ`;
    }

    return 'задача не найдена';
  }

  buyItem(id: string): string {
    const d = this.data;
    if (d === null) return 'клана нет';

    for (const item of d.shop) {
      if (item.id !== id) continue;
      if (item.sold) return 'уже куплено';
      if (d.cp < item.price) return 'недостаточно CP';

      d.cp -= item.price;
      item.sold = true;
      this.log(`куплено: ${item.name}`);
      this.persist();
      return `куплено: ${item.name}`;
    }

    return 'товар не найден';
  }

  perkOwned(id: string): boolean {
    return this.data !== null && this.data.perks.indexOf(id) >= 0;
  }

  perkEquipped(id: string): boolean {
    const d = this.data;
    if (d === null) return false;
    const p = perkById(id);
    if (p === null) return false;
    return d.equipped[p.category] === id;
  }

  ownPerkCount(): number {
    return this.data === null ? 0 : this.data.perks.length;
  }

  buyPerk(id: string): string {
    const d = this.data;
    if (d === null) return 'клана нет';

    const p = perkById(id);
    if (p === null) return 'возможность не найдена';
    if (d.perks.indexOf(id) >= 0) return 'уже открыто';
    if (d.level < p.levelReq) return `нужен ${p.levelReq}-й уровень клана`;
    if (d.cp < p.price) return 'недостаточно CP';

    d.cp -= p.price;
    d.perks.push(id);
    d.equipped[p.category] = id;

    this.log(`открыта возможность: ${p.name}`);
    this.persist();
    return `открыто: ${p.name}`;
  }

  equipPerk(id: string): string {
    const d = this.data;
    if (d === null) return 'клана нет';

    const p = perkById(id);
    if (p === null) return 'возможность не найдена';
    if (d.perks.indexOf(id) < 0) return 'сначала нужно открыть';

    d.equipped[p.category] = id;
    this.persist();
    return `надето: ${p.name}`;
  }

  equipNone(category: string): string {
    const d = this.data;
    if (d === null) return 'клана нет';
    delete d.equipped[category];
    this.persist();
    return 'снято';
  }

  memberOf(id: string): ClanMember | null {
    const d = this.data;
    if (d === null) return null;
    for (const m of d.members) if (m.id === id) return m;
    return null;
  }

  memberContribution(id: string): number {
    const m = this.memberOf(id);
    return m === null ? 0 : m.cxp;
  }

  /** Исключение: клан теряет ровно вклад участника, его опыт обнуляется. */
  kickMember(id: string): KickResult {
    const d = this.data;
    if (d === null) return { ok: false, message: 'клана нет', lostXp: 0 };
    if (id === 'you') return { ok: true, message: 'лидер не может быть исключён', lostXp: 0 };

    const member = this.memberOf(id);
    if (member === null) return { ok: false, message: 'участник не найден', lostXp: 0 };

    const lost = Math.max(0, member.cxp);
    d.cxp = Math.max(0, d.cxp - lost);
    d.level = clamp(1 + Math.floor(d.cxp / CXP_PER_LEVEL), 1, CLAN_LEVEL_MAX);

    d.members = d.members.filter((m) => m.id !== id);
    member.cxp = 0;

    this.log(`исключён ${member.name}: клан потерял ${lost} опыта`);
    this.persist();

    return { ok: true, message: `${member.name} исключён · −${lost} опыта`, lostXp: lost };
  }

  setRole(id: string, role: ClanMember['role']): string {
    const d = this.data;
    if (d === null) return 'клана нет';
    if (id === 'you') return 'роль лидера не меняется';

    const member = this.memberOf(id);
    if (member === null) return 'участник не найден';

    member.role = role;
    this.log(`роль ${member.name}: ${role}`);
    this.persist();
    return `роль ${member.name}: ${role}`;
  }

  private log(text: string): void {
    const d = this.data;
    if (d === null) return;
    d.log.unshift({ id: d.nextLogId++, at: Date.now(), text });
    if (d.log.length > 40) d.log.length = 40;
  }

  private sync(): void {
    const d = this.data;
    if (d === null) return;

    const day = dayNow();
    const week = weekNow();
    const month = monthNow();
    let changed = false;

    if (d.week !== week) {
      d.week = week;
      d.quests = d.quests.filter((q) => q.kind !== 'weekly');
      d.quests.push(makeWeekly(week));
      d.shop = makeShop(week);
      changed = true;
      this.log('новая неделя: обновлены рубеж и товары');
    }

    if (d.month !== month) {
      d.month = month;
      d.quests = d.quests.filter((q) => q.kind !== 'monthly');
      d.quests.push(makeMonthly(month));
      changed = true;
      this.log('запущена новая операция месяца');
    }

    if (d.day !== day) {
      d.day = day;
      d.quests = d.quests.filter((q) => q.kind !== 'daily');
      for (const q of makeDaily(day)) d.quests.push(q);
      d.boss = makeBoss(day, d.members.length, d.level);
      applyBotDay(d, day);
      changed = true;
      this.log('новый страж занял арену, задачи дня обновлены');
    }

    if (changed) this.persist();
  }

  private persist(): void {
    const d = this.data;
    if (d === null) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      // приватный режим
    }
  }

  private load(): ClanData | null {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return null;

      const parsed = JSON.parse(raw) as Partial<ClanData>;
      if (typeof parsed.name !== 'string' || typeof parsed.tag !== 'string') return null;
      if (parsed.emblem === undefined || parsed.boss === undefined) return null;

      const perks = Array.isArray(parsed.perks) ? parsed.perks.filter((x) => typeof x === 'string') : [];
      const equipped = typeof parsed.equipped === 'object' && parsed.equipped !== null ? (parsed.equipped as Record<string, string>) : {};

      return {
        version: 2, name: parsed.name, tag: parsed.tag,
        emblem: normalizeEmblem(parsed.emblem),
        level: typeof parsed.level === 'number' ? parsed.level : 1,
        cxp: typeof parsed.cxp === 'number' ? parsed.cxp : 0,
        cp: typeof parsed.cp === 'number' ? parsed.cp : 0,
        createdDay: typeof parsed.createdDay === 'number' ? parsed.createdDay : dayNow(),
        members: Array.isArray(parsed.members) ? parsed.members : makeMembers(dayNow()),
        quests: Array.isArray(parsed.quests) ? parsed.quests : [],
        boss: parsed.boss,
        shop: Array.isArray(parsed.shop) ? parsed.shop : [],
        log: Array.isArray(parsed.log) ? parsed.log : [],
        week: typeof parsed.week === 'number' ? parsed.week : weekNow(),
        day: typeof parsed.day === 'number' ? parsed.day : dayNow() - 1,
        month: typeof parsed.month === 'number' ? parsed.month : monthNow(),
        nextLogId: typeof parsed.nextLogId === 'number' ? parsed.nextLogId : 1,
        lastScore: typeof parsed.lastScore === 'number' ? parsed.lastScore : 0,
        perks, equipped,
      };
    } catch {
      return null;
    }
  }
}

export const CLAN_PERK_TOTAL = PERKS.length;
