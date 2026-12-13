import type { RunReplay, ReplayCommand, ReplayMeta, ReplayMetaKind } from './ReplayTypes';
import type { World } from '../core/World';

const MAX_COMMANDS = 24000;
const MAX_META = 512;

/**
 * Пишет забег: каждую команду ввода и каждое событие выбора. Память
 * ограничена жёстко — при переполнении запись останавливается, и такой
 * забег помечается непроверенным, но игра не падает.
 */
export class ReplayRecorder {
  private seed = 0;
  private active = false;
  private overflow = false;

  private readonly commands: ReplayCommand[] = [];
  private readonly meta: ReplayMeta[] = [];

  get isActive(): boolean {
    return this.active;
  }

  get isOverflow(): boolean {
    return this.overflow;
  }

  begin(seed: number): void {
    this.seed = seed;
    this.active = true;
    this.overflow = false;
    this.commands.length = 0;
    this.meta.length = 0;
  }

  stop(): void {
    this.active = false;
  }

  pushCommand(tick: number, kind: number, ax: number, ay: number): void {
    if (!this.active) return;
    if (this.commands.length >= MAX_COMMANDS) {
      this.overflow = true;
      return;
    }
    this.commands.push({ tick, kind, ax, ay });
  }

  noteMeta(tick: number, kind: ReplayMetaKind, arg: number): void {
    if (!this.active) return;
    if (this.meta.length >= MAX_META) {
      this.overflow = true;
      return;
    }
    this.meta.push({ tick, kind, arg });
  }

  /** Закрывает запись и возвращает лог. null — писать было нечего. */
  finish(world: World): RunReplay | null {
    if (!this.active) return null;
    this.active = false;

    if (this.overflow || this.commands.length === 0) return null;

    const d = world.run;
    return {
      seed: this.seed,
      ticks: world.tick,
      finalHash: world.hash >>> 0,
      score: d.score,
      sector: d.sectorIndex,
      kills: d.kills,
      parries: d.parryCount,
      commands: this.commands.slice(),
      meta: this.meta.slice(),
    };
  }
}
