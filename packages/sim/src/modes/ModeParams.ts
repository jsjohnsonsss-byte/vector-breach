/**
 * Параметры режима, редактируемые из админки. Каждый режим получает
 * свой набор: интервал спавна, размер волны, лимит, агрессия, таймер,
 * цели и множитель экономики.
 */
export interface ModeParams {
  id: number;
  key: string;
  /** Тики между волнами. */
  spawnIntervalTicks: number;
  /** Сколько врагов появляется за одну волну. */
  waveSize: number;
  /** Сколько врагов может быть одновременно на арене. */
  maxAlive: number;
  /** Множитель скорости врагов, Q10: 1024 = норма. */
  aggressionQ: number;
  /** Длительность сектора в секундах. 0 — из общего баланса. */
  sectorSeconds: number;
  /** Базовая цель сектора по уничтожениям. */
  targetBase: number;
  /** Прирост цели за сектор. */
  targetStep: number;
  /** Множитель Кэша, Q10. */
  cashMulQ: number;
  /** Заряды рывка. */
  charges: number;
}

export const MODE_PARAM_DEFAULTS: ModeParams[] = [
  {
    id: 0, key: 'campaign',
    spawnIntervalTicks: 90, waveSize: 1, maxAlive: 1, aggressionQ: 1024,
    sectorSeconds: 0, targetBase: 6, targetStep: 2, cashMulQ: 1024, charges: 3,
  },
  {
    id: 1, key: 'stages',
    spawnIntervalTicks: 85, waveSize: 2, maxAlive: 2, aggressionQ: 1050,
    sectorSeconds: 0, targetBase: 6, targetStep: 2, cashMulQ: 1126, charges: 3,
  },
  {
    id: 2, key: 'sprint',
    spawnIntervalTicks: 45, waveSize: 2, maxAlive: 3, aggressionQ: 1152,
    sectorSeconds: 20, targetBase: 4, targetStep: 0, cashMulQ: 1228, charges: 3,
  },
  {
    id: 3, key: 'horde',
    spawnIntervalTicks: 45, waveSize: 1, maxAlive: 3, aggressionQ: 1100,
    sectorSeconds: 0, targetBase: 999999, targetStep: 0, cashMulQ: 1228, charges: 3,
  },
  {
    id: 4, key: 'puzzle',
    spawnIntervalTicks: 0, waveSize: 0, maxAlive: 5, aggressionQ: 900,
    sectorSeconds: 0, targetBase: 5, targetStep: 0, cashMulQ: 819, charges: 6,
  },
  {
    id: 5, key: 'bossrush',
    spawnIntervalTicks: 60, waveSize: 1, maxAlive: 1, aggressionQ: 1100,
    sectorSeconds: 0, targetBase: 1, targetStep: 1, cashMulQ: 1536, charges: 3,
  },
  {
    id: 6, key: 'duel',
    spawnIntervalTicks: 90, waveSize: 1, maxAlive: 1, aggressionQ: 1024,
    sectorSeconds: 0, targetBase: 6, targetStep: 2, cashMulQ: 1024, charges: 3,
  },
];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Нормализация значений из пака: всё за пределами диапазона срезается. */
export function clampModeParams(p: ModeParams): ModeParams {
  return {
    id: p.id,
    key: p.key,
    spawnIntervalTicks: Math.round(clamp(p.spawnIntervalTicks, 20, 400)),
    waveSize: Math.round(clamp(p.waveSize, 0, 6)),
    maxAlive: Math.round(clamp(p.maxAlive, 1, 8)),
    aggressionQ: Math.round(clamp(p.aggressionQ, 512, 2560)),
    sectorSeconds: Math.round(clamp(p.sectorSeconds, 0, 300)),
    targetBase: Math.round(clamp(p.targetBase, 1, 999999)),
    targetStep: Math.round(clamp(p.targetStep, 0, 20)),
    cashMulQ: Math.round(clamp(p.cashMulQ, 256, 4096)),
    charges: Math.round(clamp(p.charges, 1, 12)),
  };
}

export function paramsById(list: ModeParams[], id: number): ModeParams {
  for (const p of list) if (p.id === id) return p;
  return MODE_PARAM_DEFAULTS[0];
}
