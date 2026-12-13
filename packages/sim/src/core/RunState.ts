import { ProjectileTrail } from './ProjectileTrail';

export const PATH_CAP = 96;

export const SECTOR_DURATION_TICKS = 5400;
export const BOSS_SECTOR_DURATION_TICKS = 10800;
export const SECTOR_TRANSITION_TICKS = 240;
export const SECTOR_BASE_KILLS = 6;
export const SECTOR_KILL_STEP = 2;

export class RunState {
  // — Ввод —
  dragActive = false;
  aiming = false;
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
  maxBounces = 3;
  dashCount = 0;

  // — Перегрев стен —
  lastSide = 0;
  sideStreak = 0;
  overheatTicks = 0;

  // — Игрок и урон —
  invulnTicks = 0;
  dead = false;
  deathTicks = 0;
  restartRequested = false;

  // — Импульс и парирование —
  pulseTicks = 0;
  pulseCooldown = 0;
  parryCount = 0;
  hitStopTicks = 0;
  /** Вспышка в точке успешного парирования (визуальное подтверждение). */
  parryFlashTicks = 0;
  parryFlashX = 0;
  parryFlashY = 0;

  // — Счёт забега —
  kills = 0;
  score = 0;
  spawnCooldownTicks = 0;
  waveIndex = 0;

  // — Сектор —
  sectorIndex = 1;
  sectorTicks = SECTOR_DURATION_TICKS;
  sectorKills = 0;
  sectorTargetKills = SECTOR_BASE_KILLS;
  sectorCleared = false;
  sectorClearTicks = 0;
  compressing = false;
  runOver = false;

  // — Босс —
  bossSpawned = false;
  /** Радиус расширяющегося кольцевого лазера (Q10). 0 — неактивен. */
  bossRingQ = 0;

  // — Перегрев (Overdrive) —
  overdriveQ = 1024;
  overdriveMaxQ = 8192;
  overdriveIdleTicks = 0;
  bestOverdriveQ = 1024;

  // — Экономика —
  cash = 0;

  readonly trail: ProjectileTrail;

  readonly pathX = new Float64Array(PATH_CAP);
  readonly pathY = new Float64Array(PATH_CAP);
  pathCount = 0;
  pathBounces = 0;

  constructor(entityCapacity: number) {
    this.trail = new ProjectileTrail(entityCapacity);
  }
}
