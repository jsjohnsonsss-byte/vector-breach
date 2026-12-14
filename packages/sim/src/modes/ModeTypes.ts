export const MODE_CAMPAIGN = 0;
export const MODE_ENDLESS = 1;
export const MODE_SPRINT = 2;
export const MODE_HORDE = 3;
export const MODE_PUZZLE = 4;
export const MODE_BOSS_RUSH = 5;
export const MODE_DUEL = 6;
export const MODE_DAILY = 7;
export const MODE_MUTATOR = 8;
export const MODE_SANDBOX = 9;
export const MODE_COUNT = 10;

export interface ModeDef {
  id: number;
  key: string;
  name: string;
  hint: string;
  sectorCap: number;
  sectorSeconds: number;
  bossRush: boolean;
  clearToWin: boolean;
}

export const MODE_DEFS: ModeDef[] = [
  {
    id: MODE_CAMPAIGN, key: 'campaign', name: 'КАМПАНИЯ',
    hint: '10 секторов, два босса, карты и терминалы',
    sectorCap: 10, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_ENDLESS, key: 'stages', name: 'ЭТАПЫ',
    hint: 'Этапы по 10 уровней. Чем глубже, тем злее арена',
    sectorCap: 0, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_SPRINT, key: 'sprint', name: 'СПРИНТ',
    hint: 'Один сектор на 20 секунд: сколько успеешь',
    sectorCap: 1, sectorSeconds: 20, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_HORDE, key: 'horde', name: 'ОРДА',
    hint: 'Поток врагов без целей. Держись как можно дольше',
    sectorCap: 0, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_PUZZLE, key: 'puzzle', name: 'ЛАБИРИНТ',
    hint: 'Пять врагов и шесть рывков. Ошибка стоит попытки',
    sectorCap: 1, sectorSeconds: 0, bossRush: false, clearToWin: true,
  },
  {
    id: MODE_BOSS_RUSH, key: 'bossrush', name: 'БОСС-РАШ',
    hint: 'Два босса подряд. Между ними ничего',
    sectorCap: 10, sectorSeconds: 0, bossRush: true, clearToWin: false,
  },
  {
    id: MODE_DUEL, key: 'duel', name: 'ДУЭЛЬ',
    hint: 'Гонка против призрака своего лучшего забега',
    sectorCap: 10, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_DAILY, key: 'daily', name: 'ВЗЛОМ ДНЯ',
    hint: 'Один сид на весь мир. Одна попытка в сутки',
    sectorCap: 10, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_MUTATOR, key: 'mutator', name: 'АНОМАЛИЯ ДНЯ',
    hint: 'Забег с изменёнными правилами и бонусом к награде',
    sectorCap: 10, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
  {
    id: MODE_SANDBOX, key: 'sandbox', name: 'ПЕСОЧНИЦА',
    hint: 'Бессмертие и плотный поток. Для проверки идей',
    sectorCap: 0, sectorSeconds: 0, bossRush: false, clearToWin: false,
  },
];

export function modeById(id: number): ModeDef {
  for (const m of MODE_DEFS) if (m.id === id) return m;
  return MODE_DEFS[0];
}

export interface DifficultyDef {
  id: number;
  key: string;
  name: string;
  hint: string;
  hpQ: number;
  speedQ: number;
  rewardQ: number;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: 0, key: 'guest', name: 'ГОСТЬ', hint: 'Враги тоньше и медленнее', hpQ: 717, speedQ: 870, rewardQ: 614 },
  { id: 1, key: 'operator', name: 'ОПЕРАТОР', hint: 'Штатный режим', hpQ: 1024, speedQ: 1024, rewardQ: 1024 },
  { id: 2, key: 'breaker', name: 'ВЗЛОМЩИК', hint: 'Больше HP, быстрее реакция', hpQ: 1382, speedQ: 1178, rewardQ: 1638 },
  { id: 3, key: 'ghost', name: 'ПРИЗРАК', hint: 'Появляются ловушки и барьеры', hpQ: 1741, speedQ: 1331, rewardQ: 2458 },
  { id: 4, key: 'blackice', name: 'ЧЁРНЫЙ ЛЁД', hint: 'Максимальное давление', hpQ: 2048, speedQ: 1434, rewardQ: 3072 },
];

export function difficultyById(id: number): DifficultyDef {
  for (const d of DIFFICULTIES) if (d.id === id) return d;
  return DIFFICULTIES[1];
}

export const LEVELS_PER_STAGE = 10;

export function stageOf(level: number): number {
  return Math.floor((Math.max(1, level) - 1) / LEVELS_PER_STAGE) + 1;
}

export function stageFirstLevel(stage: number): number {
  return (Math.max(1, stage) - 1) * LEVELS_PER_STAGE + 1;
}

export function stageLastLevel(stage: number): number {
  return stageFirstLevel(stage) + LEVELS_PER_STAGE - 1;
}
