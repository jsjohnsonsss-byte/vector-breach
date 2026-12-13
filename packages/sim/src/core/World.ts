import { ONE, fromInt } from '../math/Fx';
import { deriveStreams, Rng, STREAM_COUNT } from '../math/Rng';
import { CommandBuffer } from './Command';
import { EntityStore, FACTION_PLAYER, KIND_PLAYER } from './EntityStore';
import { RunState } from './RunState';
import { stepWorld } from './Tick';

export const DEFAULT_ARENA_W = 1080;
export const DEFAULT_ARENA_H = 1920;
export const DEFAULT_RUN_SEED = 20261213;

/** Физический хитбокс игрока меньше визуального контура (24 против 28). */
export const PLAYER_RADIUS = 24;
export const PLAYER_VISUAL_RADIUS = 28;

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

  /** Счётчик тиков ввода/логики: всегда 120 в секунду реального времени. */
  tick = 0;
  hash = 0x811c9dc5;
  playerIndex = -1;

  /** Масштаб времени физики: ONE — норма, 154 — замедление до 15%. */
  timeScaleQ = ONE;
  /** Аккумулятор дробного тика физики (Q10). */
  accQ = 0;

  constructor(init?: WorldInit) {
    this.runSeed = init?.runSeed ?? DEFAULT_RUN_SEED;
    this.arenaW = init?.arenaW ?? fromInt(DEFAULT_ARENA_W);
    this.arenaH = init?.arenaH ?? fromInt(DEFAULT_ARENA_H);

    this.store = new EntityStore();
    this.commands = new CommandBuffer();
    this.run = new RunState();

    const streams = deriveStreams(this.runSeed);
    const rng: Rng[] = [];
    for (let i = 0; i < STREAM_COUNT; i++) rng.push(new Rng(streams[i]));
    this.rng = rng;

    this.spawnPlayer();
  }

  spawnPlayer(): number {
    const st = this.store;
    const idx = st.spawn(
      KIND_PLAYER,
      FACTION_PLAYER,
      this.arenaW >> 1,
      this.arenaH >> 1,
      fromInt(PLAYER_RADIUS),
      fromInt(5),
    );
    if (idx < 0) return -1;

    st.sides[idx] = 5;
    st.angle[idx] = 0;
    st.spin[idx] = 160;
    st.lifeTicks[idx] = -1;

    this.playerIndex = idx;
    return idx;
  }

  step(): void {
    stepWorld(this);
  }

  hashHex(): string {
    return (this.hash >>> 0).toString(16).padStart(8, '0');
  }
}
