import { ProjectileTrail } from './ProjectileTrail';

/** Ёмкость буфера предпросмотра траектории (точек). */
export const PATH_CAP = 96;

/** Длительность сектора: 45 секунд при 120 тиках. */
export const SECTOR_DURATION_TICKS = 5400;
/** Пауза между секторами: 2 секунды. */
export const SECTOR_TRANSITION_TICKS = 240;
/** Базовая цель сектора по уничтожениям. */
export const SECTOR_BASE_KILLS = 6;
/** Прирост цели за каждый следующий сектор. */
export const SECTOR_KILL_STEP = 2;

export class RunState {
  // — Ввод —
  dragActive = false;
  aiming = false;
  /** 0 — «Рогатка» (тянем назад), 1 — «Указка» (ведём в сторону полёта). */
  mode = 0;
  anchorX = 0;
  anchorY = 0;
  pointerX = 0;
  pointerY = 0;
  focusTicks = 0;
  aimDistanceQ = 0;

  // — Рывок —
  charges = 3;
  maxCharges = 3;
  rechargeTicks = 0;
  dashTicks = 0;
  dashTotalTicks = 0;
  dashDX = 0;
  dashDY = 0;
  dashBounces = 0;
  lastDashBounces = 0;
  maxBounces = 2;
  dashCount = 0;

  // — Перегрев стен —
  lastSide = 0;
  sideStreak = 0;
  overheatTicks = 0;

  // — Игрок и урон —
  /** Временная неуязвимость после урона: 1.2 секунды = 144 тика. */
  invulnTicks = 0;
  dead = false;
  deathTicks = 0;
  restartRequested = false;

  // — Импульс и парирование —
  /** Остаток жизни кольца импульса (0.16 с = 19 тиков). */
  pulseTicks = 0;
  /** Перезарядка импульса (0.75 с = 90 тиков). */
  pulseCooldown = 0;
  /** Успешных парирований за забег. */
  parryCount = 0;
  /** Остановка кадра для акцента удара (0.06 с = 7 тиков). */
  hitStopTicks = 0;

  // — Счёт забега —
  kills = 0;
  score = 0;
  spawnCooldownTicks = 0;
  /** Номер волны: каждая третья — со Снайпером-Призмой. */
  waveIndex = 0;

  // — Сектор —
  sectorIndex = 1;
  sectorTicks = SECTOR_DURATION_TICKS;
  sectorKills = 0;
  sectorTargetKills = SECTOR_BASE_KILLS;
  sectorCleared = false;
  sectorClearTicks = 0;
  /** Идёт сжатие стен после истечения таймера. */
  compressing = false;
  /** Забег окончен (смерть), ждём рестарта. */
  runOver = false;

  // — Перегрев (Overdrive) —
  /** Множитель в Q10: 1024 = x1.0. */
  overdriveQ = 1024;
  overdriveMaxQ = 8192;
  overdriveIdleTicks = 0;
  bestOverdriveQ = 1024;

  // — Экономика —
  /** Кэш — временная валюта забега, сгорает при рестарте. */
  cash = 0;

  // — История позиций снарядов для парирования —
  readonly trail: ProjectileTrail;

  // — Предпросмотр траектории —
  readonly pathX = new Float64Array(PATH_CAP);
  readonly pathY = new Float64Array(PATH_CAP);
  pathCount = 0;
  pathBounces = 0;

  constructor(entityCapacity: number) {
    this.trail = new ProjectileTrail(entityCapacity);
  }
}
