import type { SaveStats } from '../save/SaveStore';

export type AchMetric = keyof SaveStats;

export interface AchFamily {
  id: string;
  name: string;
  hint: string;
  metric: AchMetric;
  steps: number[];
  rewards: number[];
}

export interface AchEntry {
  id: string;
  familyId: string;
  familyName: string;
  tier: number;
  step: number;
  reward: number;
  reached: boolean;
  claimed: boolean;
}

export const ACH_FAMILIES: AchFamily[] = [
  {
    id: 'harvest', name: 'ЖАТВА', hint: 'уничтоженные враги', metric: 'kills',
    steps: [50, 200, 600, 1500, 4000, 10000, 25000, 60000],
    rewards: [5, 10, 20, 35, 60, 100, 160, 250],
  },
  {
    id: 'mirror', name: 'ЗЕРКАЛО', hint: 'парирования', metric: 'parries',
    steps: [10, 50, 150, 400, 1000, 2500, 6000, 15000],
    rewards: [6, 12, 24, 40, 70, 110, 180, 280],
  },
  {
    id: 'depth', name: 'ГЛУБИНА', hint: 'лучший сектор', metric: 'bestSector',
    steps: [2, 4, 6, 9, 12, 16, 22, 30],
    rewards: [8, 16, 30, 50, 80, 130, 200, 320],
  },
  {
    id: 'score', name: 'СЧЁТ', hint: 'лучший результат', metric: 'bestScore',
    steps: [500, 1500, 4000, 10000, 25000, 60000, 150000, 400000],
    rewards: [5, 12, 25, 45, 80, 130, 200, 300],
  },
  {
    id: 'heat', name: 'ПЕРЕГРЕВ', hint: 'пик множителя', metric: 'peakOverdrive',
    steps: [2, 3, 4, 5, 6, 8, 10, 12],
    rewards: [8, 14, 22, 34, 50, 80, 120, 180],
  },
  {
    id: 'codex', name: 'РЕШЁТКА', hint: 'записи кодекса', metric: 'codexFound',
    steps: [1, 3, 6, 10, 16, 24, 34, 48],
    rewards: [6, 12, 22, 36, 55, 85, 130, 200],
  },
  {
    id: 'clan', name: 'КЛАН', hint: 'уровень клана', metric: 'clanLevel',
    steps: [2, 4, 6, 9, 13, 18, 23, 30],
    rewards: [10, 18, 30, 48, 75, 110, 160, 240],
  },
  {
    id: 'tree', name: 'ДЕРЕВО', hint: 'уровни узлов', metric: 'treeLevels',
    steps: [1, 5, 15, 35, 70, 120, 200, 320],
    rewards: [6, 14, 26, 45, 75, 115, 170, 260],
  },
  {
    id: 'vault', name: 'КОПИЛКА', hint: 'заработанные Биты', metric: 'bitsEarned',
    steps: [50, 250, 800, 2000, 5000, 12000, 30000, 80000],
    rewards: [5, 10, 18, 30, 50, 80, 120, 180],
  },
  {
    id: 'runs', name: 'ОПЫТ', hint: 'завершённые забеги', metric: 'runs',
    steps: [1, 5, 15, 40, 100, 250, 600, 1500],
    rewards: [4, 8, 16, 28, 45, 70, 110, 160],
  },
  {
    id: 'falls', name: 'ПАДЕНИЯ', hint: 'смерти в забегах', metric: 'deaths',
    steps: [1, 5, 15, 40, 100, 250, 600, 1500],
    rewards: [3, 6, 12, 22, 36, 60, 90, 140],
  },
];

export function statValue(stats: SaveStats, metric: AchMetric): number {
  return stats[metric];
}

export function entries(stats: SaveStats, claimed: string[]): AchEntry[] {
  const out: AchEntry[] = [];

  for (const fam of ACH_FAMILIES) {
    const value = statValue(stats, fam.metric);

    for (let t = 0; t < fam.steps.length; t++) {
      const id = `${fam.id}_${t + 1}`;

      out.push({
        id,
        familyId: fam.id,
        familyName: fam.name,
        tier: t + 1,
        step: fam.steps[t],
        reward: fam.rewards[t],
        reached: value >= fam.steps[t],
        claimed: claimed.indexOf(id) >= 0,
      });
    }
  }

  return out;
}

export function familyTotal(): number {
  let n = 0;
  for (const f of ACH_FAMILIES) n += f.steps.length;
  return n;
}

export function familyById(id: string): AchFamily | null {
  for (const f of ACH_FAMILIES) if (f.id === id) return f;
  return null;
}

/** Ближайшая недостигнутая ступень семейства — для подсказки в хабе. */
export function nextTarget(stats: SaveStats, claimed: string[]): AchEntry | null {
  const list = entries(stats, claimed);

  let best: AchEntry | null = null;

  for (const e of list) {
    if (e.claimed || e.reached) continue;
    if (best === null || e.step < best.step) best = e;
  }

  return best;
}
