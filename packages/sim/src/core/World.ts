import { ONE, fromInt } from '../math/Fx';
import { deriveStreams, Rng, STREAM_COUNT } from '../math/Rng';
import { CommandBuffer } from './Command';
import { EntityStore, FACTION_PLAYER, KIND_PLAYER } from './EntityStore';
import { RunState } from './RunState';
import { stepWorld } from './Tick';
import { spawnShard } from '../systems/SpawnSystem';
import { canRestart } from '../systems/DamageSystem';
import { OVERDRIVE_MIN_Q } from '../systems/OverdriveSystem';
import { sidesForHp } from '../rules/hpFigures';
import { addCard, recompute, rollOffers } from '../cards/CardSystem';
import { advanceSector } from '../systems/RunDirector';
import { contentRegistry } from '../content/ContentRegistry';
import { difficultyById, MODE_CAMPAIGN, MODE_MUTATOR, MODE_SANDBOX, modeById } from '../modes/ModeTypes';
import { applyModeStart, ruleFor } from '../modes/ModeDirector';
import { mutatorById } from '../modes/Mutators';
import { ObstacleField, generateObstacles } from '../levels/LevelGen';
import { modeOverride } from '../modes/ModeAdmin';

export const DEFAULT_ARENA_W = 1080;
export const DEFAULT_ARENA_H = 1920;
export const DEFAULT_RUN_SEED = 20261213;

export const PLAYER_RADIUS = 24;
export const PLAYER_VISUAL_RADIUS = 28;
export const PLAYER_MAX_HP = 5;

export const TERMINAL_PRICE = 250;

export const WALL_FLASH_TICKS = 14;

export interface WorldInit {
  runSeed?: number;
  arenaW?: number;
  arenaH?: number;
  mode?: number;
  difficulty?: number;
  startLevel?: number;
  mutatorId?: number;
}

export class World {
  readonly store: EntityStore;
  readonly commands: CommandBuffer;
  readonly rng: Rng[];
  readonly run: RunState;
  readonly obstacles = new ObstacleField();

  readonly wallFlash = new Int32Array(4);
  readonly wallHitX = new Int32Array(4);
  readonly wallHitY = new Int32Array(4);

  readonly arenaW: number;
  readonly arenaH: number;
  readonly runSeed: number;

  readonly diffHpQ: number;
  readonly diffSpeedQ: number;
  readonly diffRewardQ: number;

  tick = 0;
  hash = 0x811c9dc5;
  playerIndex = -1;

  timeScaleQ = ONE;
  accQ = 0;
  wallInsetQ = 0;

  constructor(init?: WorldInit) {
    this.runSeed = init?.runSeed ?? DEFAULT_RUN_SEED;

    const modeId = modeById(init?.mode ?? MODE_CAMPAIGN).id;
    const ov = modeOverride(modeId);

    this.arenaW = init?.arenaW ?? fromInt(ov.arenaW ?? DEFAULT_ARENA_W);
    this.arenaH = init?.arenaH ?? fromInt(ov.arenaH ?? DEFAULT_ARENA_H);

    const diff = difficultyById(init?.difficulty ?? 1);
    const mp = contentRegistry.modeParams(modeId);
    const rule = ruleFor(modeId);

    let aggressionQ = mp.aggressionQ;
    let cashMulQ = mp.cashMulQ;
    let hpQ = 1024;
    let charges =
      ov.charges !== undefined
        ? ov.charges
        : rule.charges >= 0
          ? rule.charges
          : contentRegistry.chargesFor(modeId);

    const mutId = modeId === MODE_MUTATOR ? (init?.mutatorId ?? 0) : -1;
    const mut = mutId >= 0 ? mutatorById(mutId) : null;

    if (mut !== null) {
      aggressionQ = Math.floor((aggressionQ * mut.aggressionQ) / 1024);
      cashMulQ = Math.floor((cashMulQ * mut.cashMulQ) / 1024);
      hpQ = mut.hpQ;
      charges = Math.max(1, charges + mut.chargesDelta);
    }

    const speedMul = ov.speedMul ?? 100;
    const cashMul = ov.cashMul ?? 100;

    this.diffHpQ = Math.floor((diff.hpQ * hpQ) / 1024);
    this.diffSpeedQ = Math.floor((Math.floor((diff.speedQ * aggressionQ) / 1024) * speedMul) / 100);
    this.diffRewardQ = Math.floor((Math.floor((diff.rewardQ * cashMulQ) / 1024) * cashMul) / 100);

    this.store = new EntityStore();
    this.commands = new CommandBuffer();
    this.run = new RunState(this.store.capacity);

    const d = this.run;
    d.mode = modeId;
    d.difficulty = diff.id;
    d.startLevel = Math.max(1, init?.startLevel ?? 1);
    d.mutatorId = mut === null ? -1 : mut.id;
    d.sandbox = modeId === MODE_SANDBOX;

    const streams = deriveStreams(this.runSeed);
    const rng: Rng[] = [];
    for (let i = 0; i < STREAM_COUNT; i++) rng.push(new Rng(streams[i]));
    this.rng = rng;

    recompute(this);

    d.maxCharges = Math.max(1, charges);
    d.charges = d.maxCharges;
    d.sectorTicks = contentRegistry.sectorTicksFor(modeId);
    d.sectorTargetKills = contentRegistry.targetBaseFor(modeId);

    this.spawnPlayer();
    applyModeStart(this);

    if (rule.allowSpawn) spawnShard(this);
  }

  spawnPlayer(): number {
    const st = this.store;
    const idx = st.spawn(
      KIND_PLAYER,
      FACTION_PLAYER,
      this.arenaW >> 1,
      this.arenaH >> 1,
      fromInt(PLAYER_RADIUS),
      fromInt(PLAYER_MAX_HP),
    );
    if (idx < 0) return -1;

    st.sides[idx] = sidesForHp(PLAYER_MAX_HP);
    st.angle[idx] = 0;
    st.spin[idx] = 160;
    st.lifeTicks[idx] = -1;

    this.playerIndex = idx;
    return idx;
  }

  chooseCard(slot: number): void {
    const d = this.run;
    if (!d.pendingCardPick) return;
    if (slot < 0 || slot >= d.offerCount) return;

    addCard(this, d.offerIds[slot]);
    d.pendingCardPick = false;
    d.offerCount = 0;

    if (d.afterPickTerminal) {
      d.afterPickTerminal = false;
      d.pendingTerminal = true;
      return;
    }
    advanceSector(this);
  }

  rerollOffers(): boolean {
    const d = this.run;
    if (!d.pendingCardPick) return false;

    const price = contentRegistry.rerollPrice();
    if (d.rerollsLeft <= 0 || d.cash < price) return false;

    d.cash -= price;
    d.rerollsLeft--;
    rollOffers(this);
    return true;
  }

  buyTerminal(kind: number): boolean {
    const d = this.run;
    if (!d.pendingTerminal) return false;

    const price = contentRegistry.terminalPrice();
    if (d.cash < price) return false;

    const p = this.playerIndex;
    if (p < 0) return false;

    if (kind === 0) {
      if (this.store.hp[p] >= fromInt(PLAYER_MAX_HP)) return false;
      this.store.hp[p] += fromInt(1);
      this.store.sides[p] = sidesForHp(this.store.hp[p] >> 10);
    } else {
      const owned: number[] = [];
      for (let i = 0; i < d.cardLevels.length; i++) {
        if (d.cardLevels[i] > 0 && d.cardLevels[i] < 3) owned.push(i);
      }
      if (owned.length === 0) return false;

      const idx = owned[this.rng[3].nextInt(owned.length)];
      addCard(this, idx);
    }

    d.cash -= price;
    return true;
  }

  closeTerminal(): void {
    const d = this.run;
    if (!d.pendingTerminal) return;
    d.pendingTerminal = false;
    advanceSector(this);
  }

  restart(): void {
    const st = this.store;
    st.clear();
    this.playerIndex = -1;
    this.wallInsetQ = 0;
    this.wallFlash.fill(0);
    this.obstacles.clear();

    const d = this.run;
    const rule = ruleFor(d.mode);
    const ov = modeOverride(d.mode);
    const mut = d.mutatorId >= 0 ? mutatorById(d.mutatorId) : null;

    const baseCharges =
      ov.charges !== undefined
        ? ov.charges
        : rule.charges >= 0
          ? rule.charges
          : contentRegistry.chargesFor(d.mode);

    d.maxCharges = mut === null ? Math.max(1, baseCharges) : Math.max(1, baseCharges + mut.chargesDelta);
    d.charges = d.maxCharges;
    d.rechargeTicks = 0;
    d.dashTicks = 0;
    d.dashBounces = 0;
    d.lastDashBounces = 0;
    d.dashCount = 0;
    d.wormholes = 0;
    d.lastSide = 0;
    d.sideStreak = 0;
    d.overheatTicks = 0;
    d.invulnTicks = 0;
    d.dead = false;
    d.deathTicks = 0;
    d.restartRequested = false;
    d.rewindUsed = false;
    d.victory = false;
    d.deathless = true;
    d.endlessDepth = d.startLevel;
    d.checkpointSector = 0;
    d.puzzleDashes = 0;
    d.kills = 0;
    d.score = 0;
    d.spawnCooldownTicks = 0;
    d.waveIndex = 0;
    d.killsSincePulse = 0;
    d.pulseTicks = 0;
    d.pulseCooldown = 0;
    d.pulseCount = 0;
    d.hitStopTicks = 0;
    d.parryCount = 0;
    d.parryFlashTicks = 0;
    d.arcTicks = 0;
    d.arcCount = 0;
    d.sectorIndex = 1;
    d.sectorKills = 0;
    d.sectorTargetKills = contentRegistry.targetBaseFor(d.mode);
    d.sectorCleared = false;
    d.sectorClearTicks = 0;
    d.compressing = false;
    d.runOver = false;
    d.bossSpawned = false;
    d.bossRingQ = 0;
    d.overdriveQ = OVERDRIVE_MIN_Q;
    d.overdriveIdleTicks = 0;
    d.bestOverdriveQ = OVERDRIVE_MIN_Q;
    d.cash = 0;
    d.cardLevels.fill(0);
    d.cardCount = 0;
    d.synergyMask = 0;
    d.offerCount = 0;
    d.rerollsLeft = 2;
    d.pendingCardPick = false;
    d.pendingTerminal = false;
    d.afterPickTerminal = false;
    d.gravTicks = 0;
    d.holeTicks = 0;
    d.holeCooldown = 0;
    d.holeRadiusQ = 0;
    d.freezeTicks = 0;
    d.trail.clear();
    d.dragActive = false;
    d.aiming = false;
    d.pathCount = 0;
    d.focusTicks = 0;

    recompute(this);

    this.spawnPlayer();
    applyModeStart(this);
    generateObstacles(this);

    if (rule.allowSpawn) spawnShard(this);
  }

  step(): void {
    for (let i = 0; i < 4; i++) {
      if (this.wallFlash[i] > 0) this.wallFlash[i]--;
    }
    this.obstacles.decay();

    stepWorld(this);

    if (this.run.restartRequested && canRestart(this)) this.restart();
  }

  hashHex(): string {
    return (this.hash >>> 0).toString(16).padStart(8, '0');
  }
}
