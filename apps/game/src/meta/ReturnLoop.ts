import { dayKey } from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';

const KEY = 'vb.return.v1';
const REWARDS = [20, 30, 45, 60, 80, 110, 200];

type Metric = 'kills' | 'parries' | 'runs' | 'bits';

interface QDef {
  id: string;
  label: string;
  metric: Metric;
  target: number;
  reward: number;
}

const QUESTS: QDef[] = [
  { id: 'kills', label: 'УНИЧТОЖИТЬ 40 ВРАГОВ', metric: 'kills', target: 40, reward: 25 },
  { id: 'parries', label: 'СДЕЛАТЬ 15 ПАРИРОВАНИЙ', metric: 'parries', target: 15, reward: 30 },
  { id: 'runs', label: 'ПРОВЕСТИ 2 ЗАБЕГА', metric: 'runs', target: 2, reward: 35 },
  { id: 'bits', label: 'ЗАРАБОТАТЬ 120 БИТ', metric: 'bits', target: 120, reward: 40 },
];

interface SQuest {
  id: string;
  label: string;
  progress: number;
  target: number;
  reward: number;
  done: boolean;
}

interface State {
  v: number;
  lastDay: string;
  streak: number;
  best: number;
  baseKills: number;
  baseParries: number;
  baseRuns: number;
  baseBits: number;
  claimed: string[];
  quests: SQuest[];
}

export interface ReturnSummary {
  streak: number;
  best: number;
  nextReward: number;
  quests: SQuest[];
}

function hash(text: string): number {
  let h = 0x811c9dc5;

  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }

  return h >>> 0;
}

function prevDay(key: string): string {
  const parts = key.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);

  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');

  return `${yy}-${mm}-${dd}`;
}

function pickDefs(day: string): QDef[] {
  const out: QDef[] = [];
  let seed = hash(day);

  while (out.length < 3) {
    const idx = seed % QUESTS.length;
    seed = (seed * 1664525 + 1013904223) >>> 0;

    const def = QUESTS[idx];
    if (out.indexOf(def) >= 0) continue;

    out.push(def);
  }

  return out;
}

function fresh(day: string, save: SaveStore): State {
  return {
    v: 1,
    lastDay: day,
    streak: 0,
    best: 0,
    baseKills: save.data.stats.kills,
    baseParries: save.data.stats.parries,
    baseRuns: save.data.stats.runs,
    baseBits: save.data.stats.bitsEarned,
    claimed: [],
    quests: [],
  };
}

function load(day: string, save: SaveStore): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return fresh(day, save);

    const parsed = JSON.parse(raw) as Partial<State>;
    if (typeof parsed.lastDay !== 'string') return fresh(day, save);

    return {
      v: 1,
      lastDay: parsed.lastDay,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      best: typeof parsed.best === 'number' ? parsed.best : 0,
      baseKills: typeof parsed.baseKills === 'number' ? parsed.baseKills : 0,
      baseParries: typeof parsed.baseParries === 'number' ? parsed.baseParries : 0,
      baseRuns: typeof parsed.baseRuns === 'number' ? parsed.baseRuns : 0,
      baseBits: typeof parsed.baseBits === 'number' ? parsed.baseBits : 0,
      claimed: Array.isArray(parsed.claimed) ? parsed.claimed.filter((x) => typeof x === 'string') : [],
      quests: Array.isArray(parsed.quests) ? parsed.quests : [],
    };
  } catch {
    return fresh(day, save);
  }
}

function persist(state: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // приватный режим
  }
}

function metricNow(metric: Metric, save: SaveStore): number {
  const s = save.data.stats;

  if (metric === 'kills') return s.kills;
  if (metric === 'parries') return s.parries;
  if (metric === 'runs') return s.runs;
  return s.bitsEarned;
}

function metricBase(metric: Metric, st: State): number {
  if (metric === 'kills') return st.baseKills;
  if (metric === 'parries') return st.baseParries;
  if (metric === 'runs') return st.baseRuns;
  return st.baseBits;
}

/**
 * Стрик входов и три ежедневных задания. Вызывается при загрузке
 * сохранения и после забега. Награды за стрик и задания начисляются
 * автоматически, повторно — никогда.
 */
export function tickReturn(save: SaveStore): ReturnSummary {
  const today = dayKey();
  const st = load(today, save);
  let changed = false;

  if (st.lastDay !== today) {
    if (st.lastDay === prevDay(today) && st.streak > 0) {
      st.streak = (st.streak % REWARDS.length) + 1;
    } else {
      st.streak = 1;
    }

    if (st.streak > st.best) st.best = st.streak;

    st.lastDay = today;
    st.baseKills = save.data.stats.kills;
    st.baseParries = save.data.stats.parries;
    st.baseRuns = save.data.stats.runs;
    st.baseBits = save.data.stats.bitsEarned;
    st.claimed = [];

    save.addBits(REWARDS[st.streak - 1]);
    changed = true;
  }

  const defs = pickDefs(today);
  const list: SQuest[] = [];

  for (const def of defs) {
    let progress = metricNow(def.metric, save) - metricBase(def.metric, st);
    if (progress < 0) progress = 0;

    if (progress >= def.target && st.claimed.indexOf(def.id) < 0) {
      st.claimed.push(def.id);
      save.addBits(def.reward);
      changed = true;
    }

    list.push({
      id: def.id,
      label: def.label,
      progress: Math.min(progress, def.target),
      target: def.target,
      reward: def.reward,
      done: progress >= def.target,
    });
  }

  st.quests = list;

  if (changed || st.quests.length !== list.length) persist(st);

  return {
    streak: st.streak,
    best: st.best,
    nextReward: REWARDS[st.streak % REWARDS.length],
    quests: list,
  };
}

export function readReturnSummary(): ReturnSummary {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return { streak: 0, best: 0, nextReward: REWARDS[0], quests: [] };

    const parsed = JSON.parse(raw) as Partial<State>;
    const streak = typeof parsed.streak === 'number' ? parsed.streak : 0;

    return {
      streak,
      best: typeof parsed.best === 'number' ? parsed.best : 0,
      nextReward: REWARDS[streak % REWARDS.length],
      quests: Array.isArray(parsed.quests) ? parsed.quests : [],
    };
  } catch {
    return { streak: 0, best: 0, nextReward: REWARDS[0], quests: [] };
  }
}
