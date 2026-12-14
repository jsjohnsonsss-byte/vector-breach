import { ProjectileTrail } from './ProjectileTrail';
import { CARD_COUNT, makeMods, type Mods } from '../cards/registry';
import { Bonuses, BOOST_COUNT } from '../boosts/Boosts';

export const PATH_CAP = 96;

export const SECTOR_DURATION_TICKS = 5400;
export const BOSS_SECTOR_DURATION_TICKS = 10800;
export const SECTOR_TRANSITION_TICKS = 240;
export const SECTOR_BASE_KILLS = 6;
export const SECTOR_KILL_STEP = 2;

export const BOSS_FIGHT_TICKS = 5400;

export class RunState {
  // — Режим —
  mode = 0;
  difficulty = 1;
  startLevel = 1;
  endlessDepth = 1;
  deathless = true;
  victory = false;
  checkpointSector = 0;
  puzzleDashes = 0;
  /** Мутатор дня, -1 — не применён. */
  mutatorId = -1;
  /** Песочница: игрок неуязвим, таймеры не идут. */
  sandbox = false;

  // — Ввод —
  dragActive = false;
  aiming = false;
  mode2 = 0;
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
  wormholes = 0;

  // — Стены —
  lastSide = 0;
  sideStreak = 0;
  overheatTicks = 0;

  // — Игрок —
  invulnTicks = 0;
  dead = false;
  deathTicks = 0;
  restartRequested = false;
  rewindUsed = false;

  // — Импульс —
  pulseTicks = 0;
  pulseCooldown = 0;
  pulseCount = 0;
  parryCount = 0;
  hitStopTicks = 0;
  parryFlashTicks = 0;
  parryFlashX = 0;
  parryFlashY = 0;

  // — Молния —
  arcTicks = 0;
  arcCount = 0;
  readonly arcSegments = new Float64Array(32);

  // — Счёт —
  kills = 0;
  score = 0;
  spawnCooldownTicks = 0;
  waveIndex = 0;
  killsSincePulse = 0;

  // — Сектор —
  sectorIndex = 1;
  sectorTicks = SECTOR_DURATION_TICKS;
  sectorKills = 0;
  sectorTargetKills = SECTOR_BASE_KILLS;
  sectorCleared = false;
  sectorClearTicks = 0;
  compressing = false;
  runOver = false;

  // — Босс сектора —
  bossSpawned = false;
  bossRingQ = 0;

  // — Клановый босс —
  bossFight = false;
  bossFightOver = false;
  bossFightTicks = 0;
  bossFightDamage = 0;
  bossFightAbility = 0;
  bossFightAbilityTimer = 0;

  // — Перегрев —
  overdriveQ = 1024;
  overdriveMaxQ = 8192;
  overdriveIdleTicks = 0;
  bestOverdriveQ = 1024;

  // — Экономика —
  cash = 0;

  // — Карты —
  readonly cardLevels = new Int32Array(CARD_COUNT);
  cardCount = 0;
  mods: Mods = makeMods();
  synergyMask = 0;
  readonly offerIds = new Int32Array(3);
  offerCount = 0;
  rerollsLeft = 2;
  pendingCardPick = false;
  pendingTerminal = false;
  afterPickTerminal = false;

  // — Дерево —
  readonly attrs = new Int32Array(3);
  readonly boostLevels = new Int32Array(BOOST_COUNT);
  readonly bonuses = new Bonuses();

  // — Поля карт —
  gravTicks = 0;
  gravX = 0;
  gravY = 0;
  holeTicks = 0;
  holeCooldown = 0;
  holeX = 0;
  holeY = 0;
  holeRadiusQ = 0;
  freezeTicks = 0;

  readonly trail: ProjectileTrail;

  readonly pathX = new Float64Array(PATH_CAP);
  readonly pathY = new Float64Array(PATH_CAP);
  pathCount = 0;
  pathBounces = 0;

  constructor(entityCapacity: number) {
    this.trail = new ProjectileTrail(entityCapacity);
  }
}
