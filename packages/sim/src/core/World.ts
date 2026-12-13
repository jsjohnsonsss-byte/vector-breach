import { fromInt, fromFloat } from '../math/Fx';
import { Rng, deriveStreams, STREAM_COUNT } from '../math/Rng';
import { CommandBuffer } from './Command';
import { EntityStore, FACTION_PLAYER, KIND_PLAYER } from './EntityStore';
import { stepWorld } from './Tick';

export interface WorldInit {
  runSeed: number;
  arenaWidthQ: number;
  arenaHeightQ: number;
}

/** Логическая арена GDD: 1080 × 1920 виртуальных единиц. */
export const DEFAULT_ARENA_W = 1080;
export const DEFAULT_ARENA_H = 1920;
export const DEFAULT_RUN_SEED = 20261213;

export class World {
  readonly store: EntityStore;
  readonly commands: CommandBuffer;
  readonly rng: Rng[];
  readonly arenaW: number;
  readonly arenaH: number;
  readonly runSeed: number;

  tick = 0;
  hash = 0x811c9dc5;
  playerIndex = -1;

  constructor(init?: Partial<WorldInit>) {
    this.runSeed = init?.runSeed ?? DEFAULT_RUN_SEED;
    this.arenaW = init?.arenaWidthQ ?? fromInt(DEFAULT_ARENA_W);
    this.arenaH = init?.arenaHeightQ ?? fromInt(DEFAULT_ARENA_H);

    this.store = new EntityStore();
    this.commands = new CommandBuffer();

    // Один сид → 8 независимых потоков случайности (арена, волны, спавн,
    // карты, лут, дрожание ИИ, босс, мутатор).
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
      fromInt(28),
      fromInt(5),
    );
    if (idx < 0) return -1;

    st.sides[idx] = 5;          // пять граней = пять единиц здоровья
    st.angle[idx] = fromInt(0);
    st.spin[idx] = 160;         // ~18.75° в секунду при 120 тиках
    st.vx[idx] = fromFloat(3.25);
    st.vy[idx] = fromFloat(-2.5);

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
