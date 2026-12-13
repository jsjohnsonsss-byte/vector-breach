/** Метрики, из которых считаются достижения. */
export type Metric =
  | 'kills'
  | 'parries'
  | 'runs'
  | 'sector'
  | 'score'
  | 'bits'
  | 'overdrive'
  | 'level';

export interface Family {
  id: string;
  title: string;
  metric: Metric;
  /** Пороги ступеней по возрастанию. */
  steps: number[];
  /** Награда в Битах за одну ступень. */
  rewardBits: number;
}

export interface Achievement {
  id: string;
  familyId: string;
  title: string;
  metric: Metric;
  step: number;
  tier: number;
  rewardBits: number;
}

/**
 * Восемь семейств × 4–5 ступеней. Достижения не пишутся вручную —
 * они разворачиваются из этих шаблонов, поэтому добавить новое
 * семейство значит добавить один объект.
 */
export const FAMILIES: Family[] = [
  { id: 'kill', title: 'УНИЧТОЖИТЕЛЬ', metric: 'kills', steps: [50, 200, 500, 1000, 2500], rewardBits: 30 },
  { id: 'parry', title: 'ЗЕРКАЛО', metric: 'parries', steps: [20, 80, 200, 500], rewardBits: 40 },
  { id: 'sector', title: 'ГЛУБИНА', metric: 'sector', steps: [3, 5, 8, 10], rewardBits: 60 },
  { id: 'score', title: 'СЧЁТ', metric: 'score', steps: [500, 2000, 5000, 12000], rewardBits: 35 },
  { id: 'run', title: 'ЗАБЕГИ', metric: 'runs', steps: [5, 20, 50, 150], rewardBits: 25 },
  { id: 'overdrive', title: 'ПЕРЕГРЕВ', metric: 'overdrive', steps: [2, 4, 6, 8], rewardBits: 45 },
  { id: 'bits', title: 'БИТЫ', metric: 'bits', steps: [100, 500, 2000, 5000], rewardBits: 0 },
  { id: 'level', title: 'УРОВЕНЬ', metric: 'level', steps: [5, 10, 20, 35], rewardBits: 50 },
];

function roman(n: number): string {
  const table = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  return n >= 1 && n <= table.length ? table[n - 1] : String(n);
}

/** Плоский список всех достижений: семейство × ступени. */
export const ACHIEVEMENTS: Achievement[] = (() => {
  const out: Achievement[] = [];
  for (const f of FAMILIES) {
    for (let i = 0; i < f.steps.length; i++) {
      out.push({
        id: `${f.id}_${i + 1}`,
        familyId: f.id,
        title: `${f.title} ${roman(i + 1)}`,
        metric: f.metric,
        step: f.steps[i],
        tier: i + 1,
        rewardBits: f.rewardBits,
      });
    }
  }
  return out;
})();

export const ACHIEVEMENT_TOTAL = ACHIEVEMENTS.length;

export function achievementById(id: string): Achievement | null {
  for (const a of ACHIEVEMENTS) if (a.id === id) return a;
  return null;
}

/** Значение метрики в сохранении. */
export interface MetricsSource {
  totals: { runs: number; kills: number; parries: number; bits: number };
  best: { score: number; sector: number; kills: number; parries: number };
  stats: { maxOverdrive: number; deaths: number; bestCombo: number; totalCash: number };
  progress: { xp: number; level: number };
}

export function metricValue(s: MetricsSource, metric: Metric): number {
  switch (metric) {
    case 'kills':
      return s.totals.kills;
    case 'parries':
      return s.totals.parries;
    case 'runs':
      return s.totals.runs;
    case 'sector':
      return s.best.sector;
    case 'score':
      return s.best.score;
    case 'bits':
      return s.totals.bits;
    case 'overdrive':
      return s.stats.maxOverdrive;
    case 'level':
      return s.progress.level;
    default:
      return 0;
  }
}
