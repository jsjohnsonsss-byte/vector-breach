import type { SaveStore } from '../save/SaveStore';
import type {
  ClanBoss,
  ClanData,
  ClanEmblem,
  ClanMember,
  ClanQuest,
  ClanShopItem,
} from './ClanTypes';

const KEY = 'vb.clan.v1';

/** Локально: со 2-го уровня и бесплатно. На сервере — 5 уровень и 500 Бит. */
export const CLAN_MIN_LEVEL = 2;
export const CLAN_CREATE_BITS = 0;
export const CLAN_LEVEL_MAX = 30;
export const CLAN_NAME_MIN = 3;
export const CLAN_NAME_MAX = 16;
export const CLAN_TAG_MIN = 2;
export const CLAN_TAG_MAX = 5;

const CXP_PER_LEVEL = 500;
const BOSS_ATTEMPTS = 4;
const BOSS_DAMAGE_MIN = 120;
const BOSS_DAMAGE_MAX = 1400;

const BOT_NAMES = ['KERNEL', 'NOVA', 'VOID', 'PULSE', 'AXIOM'];
const BOSS_NAMES = ['ЯДРО-01', 'КРИПТО-ГИДРА', 'ОРАКУЛ', 'ЧЕРВЬ-9', 'СТРАЖ-ПРАЙМ'];

const QUEST_POOL: Array<{
  metric: ClanQuest['metric'];
  title: string;
  target: number;
  rewardCp: number;
  rewardBits: number;
}> = [
  { metric: 'kills', title: 'Уничтожить врагов', target: 60, rewardCp: 40, rewardBits: 15 },
  { metric: 'parries', title: 'Сделать парирований', target: 20, rewardCp: 50, rewardBits: 20 },
  { metric: 'sectors', title: 'Пройти секторов', target: 6, rewardCp: 60, rewardBits: 25 },
  { metric: 'runs', title: 'Совершить забегов', target: 2, rewardCp: 30, rewardBits: 10 },
];

const SHOP_POOL: Array<{ name: string; kind: ClanShopItem['kind']; price: number }> = [
  { name: 'РАМКА ЭМБЛЕМЫ · НЕОН', kind: 'frame', price: 300 },
  { name: 'БАННЕР КЛАНА · СЕТКА', kind: 'banner', price: 250 },
  { name: 'ТИТУЛ «ЯДРО КЛАНА»', kind: 'title', price: 400 },
  { name: 'БАННЕР КЛАНА · РАЗЛОМ', kind: 'banner', price: 220 },
  { name: 'ТИТУЛ «КУРАТОР»', kind: 'title', price: 350 },
];

export interface ClanRunStats {
  score: number;
  kills: number;
  parries: number;
  sectors: number;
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
    {
      id: 'you',
      name: 'ВЫ',
      role: 'leader',
      level: 1,
      cxp: 0,
      bot: false,
      lastSeenDay: day,
    },
  ];

  const roles: ClanMember['role'][] = ['officer', 'veteran', 'member', 'member', 'rookie'];

  for (let i = 0; i < BOT_NAMES.length; i++) {
    out.push({
      id: `bot-${i}`,
      name: BOT_NAMES[i],
      role: roles[i],
      level: 3 + i * 2,
      cxp: 100 + i * 40,
      bot: true,
      lastSeenDay: day,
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
    const scale = 1 + (day % 5) * 0.1;
    const target = Math.round(p.target * scale);

    out.push({
      id: `d${day}_${idx}`,
      kind: 'daily',
      title: `${p.title}: ${target}`,
      metric: p.metric,
      target,
      progress: 0,
      rewardCp: p.rewardCp,
      rewardBits: p.rewardBits,
      claimed: false,
      period: day,
    });
  }

  return out;
}

function makeWeekly(week: number): ClanQuest {
  return {
    id: `w${week}`,
    kind: 'weekly',
    title: 'КЛАНОВЫЙ РУБЕЖ: уничтожить 500 врагов вместе',
    metric: 'kills',
    target: 500,
    progress: 0,
    rewardCp: 150,
    rewardBits: 60,
    claimed: false,
    period: week,
  };
}

function makeMonthly(month: number): ClanQuest {
  return {
    id: `m${month}`,
    kind: 'monthly',
    title: 'ОПЕРАЦИЯ МЕСЯЦА: пройти 120 секторов вместе',
    metric: 'sectors',
    target: 120,
    progress: 0,
    rewardCp: 400,
    rewardBits: 150,
    claimed: false,
    period: month,
  };
}

function makeBoss(week: number, members: number, level: number): ClanBoss {
  const hp = 4000 + members * 600 + level * 300;
  return {
    week,
    name: BOSS_NAMES[week % BOSS_NAMES.length],
    hp,
    maxHp: hp,
    contributions: [],
    attemptsLeft: BOSS_ATTEMPTS,
    attemptsMax: BOSS_ATTEMPTS,
  };
}

function makeShop(week: number): ClanShopItem[] {
  const rnd = lcg(week * 104729 + 7);
  const out: ClanShopItem[] = [];
  const used = new Set<number>();

  while (out.length < 4) {
    const idx = Math.floor(rnd() * SHOP_POOL.length) % SHOP_POOL.length;
    if (used.has(idx)) continue;
    used.add(idx);

    const p = SHOP_POOL[idx];
    out.push({
      id: `s${week}_${idx}`,
      name: p.name,
      price: p.price,
      kind: p.kind,
      sold: false,
    });
  }

  return out;
}

function applyBotDay(d: ClanData, day: number): void {
  const rnd = lcg(day * 104729 + d.emblem.seed);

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

/**
 * Локальный «клановый сервер». Хранит один клан в localStorage.
 * Все мутации проходят здесь, поэтому при переезде на настоящий сервер
 * меняются только методы этого класса.
 */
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
    if (this.save.data.progress.level < CLAN_MIN_LEVEL) return false;
    if (this.save.data.totals.bits < CLAN_CREATE_BITS) return false;
    return true;
  }

  /** Пустая строка — успех, иначе текст ошибки. */
  create(name: string, tag: string, emblem: ClanEmblem): string {
    if (this.data !== null) return 'клан уже создан';

    const trimmed = name.trim();
    const tagUp = tag.trim().toUpperCase().replace(/[^A-Z0-9А-ЯЁ]/g, '');

    if (trimmed.length < CLAN_NAME_MIN) return `название короче ${CLAN_NAME_MIN} символов`;
    if (trimmed.length > CLAN_NAME_MAX) return `название длиннее ${CLAN_NAME_MAX} символов`;
    if (tagUp.length < CLAN_TAG_MIN) return `тег короче ${CLAN_TAG_MIN} символов`;
    if (tagUp.length > CLAN_TAG_MAX) return `тег длиннее ${CLAN_TAG_MAX} символов`;

    if (this.save.data.progress.level < CLAN_MIN_LEVEL) {
      return `нужен ${CLAN_MIN_LEVEL}-й уровень аккаунта`;
    }
    if (this.save.data.totals.bits < CLAN_CREATE_BITS) {
      return `нужно ${CLAN_CREATE_BITS} Бит`;
    }

    const day = dayNow();
    const week = weekNow();
    const month = monthNow();

    this.save.data.totals.bits -= CLAN_CREATE_BITS;
    this.save.commit();

    const data: ClanData = {
      version: 1,
      name: trimmed,
      tag: tagUp,
      emblem,
      level: 1,
      cxp: 0,
      cp: 0,
      createdDay: day,
      members: makeMembers(day),
      quests: [...makeDaily(day), makeWeekly(week), makeMonthly(month)],
      boss: makeBoss(week, makeMembers(day).length, 1),
      shop: makeShop(week),
      log: [],
      week,
      day,
      month,
      nextLogId: 1,
      lastScore: 0,
    };

    this.data = data;
    this.log(`клан «${trimmed}» [${tagUp}] создан`);
    this.persist();
    return '';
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
    const d = this.data;
    if (d === null) return;
    d.lastScore = score;
    this.persist();
  }

  /** Вклад забега: прогресс квестов, опыт и очки клана. */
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

  /** Удар по клановому боссу счётом последнего забега. */
  attackBoss(): string {
    const d = this.data;
    if (d === null) return 'клана нет';
    if (d.boss.hp <= 0) return 'босс уже уничтожен';
    if (d.boss.attemptsLeft <= 0) return 'попытки на эту неделю исчерпаны';
    if (d.lastScore <= 0) return 'сначала соверши забег';

    const dmg = clamp(
      Math.round(d.lastScore * 0.6),
      BOSS_DAMAGE_MIN,
      BOSS_DAMAGE_MAX,
    );

    d.boss.attemptsLeft--;
    d.boss.hp = Math.max(0, d.boss.hp - dmg);

    let mine = null as null | { memberId: string; name: string; damage: number };
    for (const c of d.boss.contributions) {
      if (c.memberId === 'you') mine = c;
    }

    if (mine === null) {
      d.boss.contributions.push({ memberId: 'you', name: 'ВЫ', damage: dmg });
      d.boss.contributions.sort((a, b) => b.damage - a.damage);
    } else {
      mine.damage += dmg;
      d.boss.contributions.sort((a, b) => b.damage - a.damage);
    }

    for (const q of d.quests) {
      if (q.metric === 'bossDamage' && !q.claimed) {
        q.progress = Math.min(q.target, q.progress + dmg);
      }
    }

    d.cxp += 40;
    d.level = clamp(1 + Math.floor(d.cxp / CXP_PER_LEVEL), 1, CLAN_LEVEL_MAX);

    this.log(`удар по боссу: ${dmg} урона`);
    this.persist();

    return `урон ${dmg}`;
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

  memberOf(id: string): ClanMember | null {
    const d = this.data;
    if (d === null) return null;
    for (const m of d.members) if (m.id === id) return m;
    return null;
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
      d.boss = makeBoss(week, d.members.length, d.level);
      d.quests = d.quests.filter((q) => q.kind !== 'weekly');
      d.quests.push(makeWeekly(week));
      d.shop = makeShop(week);
      changed = true;
      this.log('новая неделя: новый босс, рубеж и товары');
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
      applyBotDay(d, day);
      changed = true;
      this.log('обновлены задачи дня, участники внесли вклад');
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

      return {
        version: 1,
        name: parsed.name,
        tag: parsed.tag,
        emblem: parsed.emblem,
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
        day: typeof parsed.day === 'number' ? parsed.day : dayNow(),
        month: typeof parsed.month === 'number' ? parsed.month : monthNow(),
        nextLogId: typeof parsed.nextLogId === 'number' ? parsed.nextLogId : 1,
        lastScore: typeof parsed.lastScore === 'number' ? parsed.lastScore : 0,
      };
    } catch {
      return null;
    }
  }
}
