import { World } from '../core/World';
import type { RunReplay } from '../replay/ReplayTypes';

/**
 * Проигрывает записанный забег в отдельном мире и отдаёт позицию игрока.
 * Используется «Дуэлью»: призрак вашего лучшего забега бежит рядом.
 */
export class GhostWorld {
  private readonly w: World;
  private readonly replay: RunReplay;
  private ci = 0;
  private mi = 0;

  constructor(replay: RunReplay) {
    this.replay = replay;
    this.w = new World({ runSeed: replay.seed });
  }

  get x(): number {
    const p = this.w.playerIndex;
    return p < 0 ? 0 : this.w.store.x[p];
  }

  get y(): number {
    const p = this.w.playerIndex;
    return p < 0 ? 0 : this.w.store.y[p];
  }

  get angle(): number {
    const p = this.w.playerIndex;
    return p < 0 ? 0 : this.w.store.angle[p];
  }

  get alive(): boolean {
    const p = this.w.playerIndex;
    return p >= 0 && this.w.store.isAlive(p) && !this.w.run.dead;
  }

  get score(): number {
    return this.w.run.score;
  }

  get finished(): boolean {
    return this.w.tick >= this.replay.ticks;
  }

  sync(targetTick: number): void {
    const cmds = this.replay.commands;
    const meta = this.replay.meta;

    while (this.w.tick < targetTick && !this.finished) {
      while (this.ci < cmds.length && cmds[this.ci].tick <= this.w.tick) {
        const c = cmds[this.ci++];
        this.w.commands.push(this.w.tick, c.kind, c.ax, c.ay, 0);
      }

      while (this.mi < meta.length && meta[this.mi].tick <= this.w.tick) {
        const m = meta[this.mi++];
        if (m.kind === 'card') this.w.chooseCard(m.arg);
        else if (m.kind === 'buy') this.w.buyTerminal(m.arg);
        else this.w.closeTerminal();
      }

      this.w.step();
    }
  }
}
