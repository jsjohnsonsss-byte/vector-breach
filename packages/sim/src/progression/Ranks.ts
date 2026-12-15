import type { SaveData } from './SaveTypes';

export interface RankAspect {
  id: string;
  name: string;
  hint: string;
  /** Пороги по ступеням: 8 значений от первой до последней. */
  steps: number[];
  /** Подпись ступени. */
  tiers: string[];
}

/** Восемь ступеней, общие для всех аспектов. */
const TIERS = [
  'РЖАВЫЙ',
  'СЕРЫЙ',
  'МЕДНЫЙ',
  'СТАЛЬНОЙ',
  'БИРЮЗОВЫЙ',
  'ПРИЗМАТИЧЕСКИЙ',
  'ПУСТОТНЫЙ',
  'АБСОЛЮТНЫЙ',
];

export const RANK_ASPECTS: RankAspect[] = [
  {
    id: 'combat',
    name: 'БОЙ',
    hint: 'уничтоженные враги за всё время',
    steps: [50, 250, 800, 2500, 7000, 18000, 45000, 100000],
    tiers: TIERS,
  },
  {
    id: 'precision',
    name: 'ТОЧНОСТЬ',
    hint: 'успешные парирования',
    steps: [20, 120, 400, 1200, 3500, 9000, 22000, 50000],
    tiers: TIERS,
  },
  {
    id: 'depth',
    name: 'ГЛУБИНА',
    hint: 'лучший достигнутый сектор',
    steps: [3, 5, 8, 12, 16, 21, 27, 35],
    tiers: TIERS,
  },
  {
    id: 'economy',
    name: 'ЭКОНОМИКА',
    hint: 'заработанные Биты за всё время',
    steps: [100, 600, 2000, 6000, 16000, 40000, 90000, 200000],
    tiers: TIERS,
  },
  {
    id: 'clan',
    name: 'КЛАН',
    hint: 'уровень клана',
    steps: [2, 5, 8, 12, 16, 20, 25, 30],
    tiers: TIERS,
  },
  {
    id: 'explore',
    name: 'ИССЛЕДОВАНИЕ',
    hint: 'открытые записи кодекса',
    steps: [2, 6, 12, 20, 30, 40, 50, 60],
    tiers: TIERS,
  },
];

export interface RankState {
  aspect: RankAspect;
  /** Текущая ступень 0…7, -1 если ещё ничего не набрано. */
  step: number;
  tier: string;
  value: number;
  /** Следующий порог или null, если ступень максимальная. */
  next: number | null;
  /** Прогресс до следующей ступени, 0…1. */
  progress: number;
}

function valueOf(aspect: RankAspect, data: SaveData, clanLevel: number, codexCount: number): number {
  switch (aspect.id) {
    case 'combat':
      return data.totals.kills;
    case 'precision':
      return data.totals.parries;
    case 'depth':
      return data.best.sector;
    case 'economy':
      return data.totals.bits;
    case 'clan':
      return clanLevel;
    case 'explore':
      return codexCount;
    default:
      return 0;
  }
}

export function rankOf(
  aspect: RankAspect,
  data: SaveData,
  clanLevel: number,
  codexCount: number,
): RankState {
  const value = valueOf(aspect, data, clanLevel, codexCount);

  let step = -1;
  for (let i = 0; i < aspect.steps.length; i++) {
    if (value >= aspect.steps[i]) step = i;
  }

  const next = step + 1 < aspect.steps.length ? aspect.steps[step + 1] : null;
  const prev = step >= 0 ? aspect.steps[step] : 0;

  let progress = 1;
  if (next !== null) {
    const span = next - prev;
    progress = span > 0 ? Math.max(0, Math.min(1, (value - prev) / span)) : 1;
  }

  return {
    aspect,
    step,
    tier: step >= 0 ? aspect.tiers[step] : 'НЕ ОТКРЫТ',
    value,
    next,
    progress,
  };
}

export function allRanks(data: SaveData, clanLevel: number, codexCount: number): RankState[] {
  const out: RankState[] = [];
  for (const a of RANK_ASPECTS) out.push(rankOf(a, data, clanLevel, codexCount));
  return out;
}

/** Сводный ранг: сумма шагов по всем аспектам. */
export function overallRank(data: SaveData, clanLevel: number, codexCount: number): RankState {
  const all = allRanks(data, clanLevel, codexCount);
  let sum = 0;
  for (const r of all) sum += r.step + 1;

  const max = RANK_ASPECTS.length * (TIERS.length - 1);
  const ratio = max > 0 ? sum / max : 0;
  const step = Math.min(TIERS.length - 1, Math.floor(ratio * TIERS.length));

  return {
    aspect: {
      id: 'overall',
      name: 'СВОДНЫЙ',
      hint: 'сумма всех ступеней',
      steps: [],
      tiers: TIERS,
    },
    step,
    tier: TIERS[step],
    value: sum,
    next: null,
    progress: ratio,
  };
}
