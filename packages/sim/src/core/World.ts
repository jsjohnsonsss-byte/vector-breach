import { ONE, fromInt } from '../math/Fx';
import { deriveStreams, Rng, STREAM_COUNT } from '../math/Rng';
import { CommandBuffer } from './Command';
import { EntityStore, FACTION_PLAYER, KIND_PLAYER } from './EntityStore';
import {
  RunState,
  SECTOR_BASE_KILLS,
  SECTOR_DURATION_TICKS,
} from './RunState';
import { stepWorld } from './Tick';
import { spawnShard } from '../systems/SpawnSystem';
import { canRestart } from '../systems/DamageSystem';
import { MAX_CHARGES } from '../systems/DashSystem';
import { OVERDRIVE_MAX_Q, OVERDRIVE_MIN_Q } from '../systems/OverdriveSystem';
import { sidesForHp } from '../rules/hpFigures';

export const DEFAULT_ARENA_W = 1080;
export const DEFAULT_ARENA_H = 1920;
export const DEFAULT_RUN_SEED = 20261213;

/** Физический хитбокс игрока меньше визуального контура (24 против 28). */
export const PLAYER_RADIUS = 24;
export const PLAYER_VISUAL_RADIUS = 28;
export const PLAYER_MAX_HP = 5;

export interface WorldInit {
  runSeed?: number;
  arenaW?: number;
  arenaH?: number;
}

export class World {
  readonly store: EntityStore;
  readonly commands: CommandBuffer;
  readonly rng: Rng[];
  readonly run: RunState;
  readonly arenaW: number;
  readonly arenaH: number;
  readonly runSeed: number;

  /** Счётчик тиков логики: всегда 120 в секунду реального времени. */
  tick = 0;
  hash = 0x811c9dc5;
  playerIndex = -1;

  /** Масштаб времени физики: ONE — норма, 154 — замедление до 15%. */
  timeScaleQ = ONE;
  /** Аккумулятор дробного шага физики (Q10). */
  accQ = 0;
  /** Отступ стен при сжатии (Q10). 0 — стены на своих местах. */
  wallInsetQ = 0;

  constructor(init?: WorldInit) {
    this.runSeed = init?.runSeed ?? DEFAULT_RUN_SEED;
    this.arenaW = init?.arenaW ?? fromInt(DEFAULT_ARENA_W);
    this.arenaH = init?.arenaH ?? fromInt(DEFAULT_ARENA_H);

    this.store = new EntityStore();
    this.commands = new CommandBuffer();
    this.run = new RunState(this.store.capacity);

    const streams = deriveStreams(this.runSeed);
    const rng: Rng[] = [];
    for (let i = 0; i < STREAM_COUNT; i++) rng.push(new Rng(streams[i]));
    this.rng = rng;

    this.spawnPlayer();
    spawnShard(this);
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

  /**
   * Рестарт после смерти. Тик и хеш НЕ сбрасываются: время забега
   * продолжает идти, поэтому детерминизм и реплеи не ломаются.
   */
  restart(): void {
    const st = this.store;
    st.clear();
    this.playerIndex = -1;
    this.wallInsetQ = 0;

    const d = this.run;
    d.charges = MAX_CHARGES;
    d.maxCharges = MAX_CHARGES;
    d.rechargeTicks = 0;
    d.dashTicks = 0;
    d.dashBounces = 0;
    d.lastDashBounces = 0;
    d.dashCount = 0;
    d.lastSide = 0;
    d.sideStreak = 0;
    d.overheatTicks = 0;
    d.invulnTicks = 0;
    d.dead = false;
    d.deathTicks = 0;
    d.restartRequested = false;
    d.kills = 0;
    d.score = 0;
    d.spawnCooldownTicks = 0;
    d.waveIndex = 0;
    d.pulseTicks = 0;
    d.pulseCooldown = 0;
    d.hitStopTicks = 0;
    d.parryCount = 0;
    d.sectorIndex = 1;
    d.sectorTicks = SECTOR_DURATION_TICKS;
    d.sectorKills = 0;
    d.sectorTargetKills = SECTOR_BASE_KILLS;
    d.sectorCleared = false;
    d.sectorClearTicks = 0;
    d.compressing = false;
    d.runOver = false;
    d.overdriveQ = OVERDRIVE_MIN_Q;
    d.overdriveMaxQ = OVERDRIVE_MAX_Q;
    d.overdriveIdleTicks = 0;
    d.bestOverdriveQ = OVERDRIVE_MIN_Q;
    d.cash = 0;
    d.trail.clear();
    d.dragActive = false;
    d.aiming = false;
    d.pathCount = 0;
    d.focusTicks = 0;

    this.spawnPlayer();
    spawnShard(this);
  }

  step(): void {
    stepWorld(this);
    if (this.run.restartRequested && canRestart(this)) this.restart();
  }

  hashHex(): string {
    return (this.hash >>> 0).toString(16).padStart(8, '0');
  }
}
