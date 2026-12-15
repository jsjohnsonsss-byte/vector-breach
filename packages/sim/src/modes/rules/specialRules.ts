import { BaseRule } from './BaseRule';
import type { EndOutcome, SectorOutcome } from './BaseRule';
import {
  MODE_BOSS_RUSH,
  MODE_HORDE,
  MODE_PUZZLE,
  MODE_SANDBOX,
  MODE_SPRINT,
} from '../ModeTypes';
import type { World } from '../../core/World';

/** Спринт: один сектор на заданное время, победа по таймауту. */
export class SprintRule extends BaseRule {
  constructor() {
    super(MODE_SPRINT);
  }

  override get allowCardPick(): boolean {
    return false;
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = 1;
    d.endlessDepth = 1;
  }

  override onSectorTimeout(w: World): SectorOutcome {
    w.run.victory = true;
    return 'victory';
  }

  override onSectorCleared(w: World): SectorOutcome {
    // Досрочная зачистка тоже победа — сектор один.
    w.run.victory = true;
    return 'victory';
  }
}

/** Орда: бесконечный поток, стены не сжимаются, цель недостижима. */
export class HordeRule extends BaseRule {
  constructor() {
    super(MODE_HORDE);
  }

  override get allowCompression(): boolean {
    return false;
  }

  override get allowCardPick(): boolean {
    return false;
  }

  override targetFor(): number {
    return 999999;
  }

  override isBossSector(): boolean {
    return false;
  }

  override onTick(w: World): void {
    // Таймер всегда полон: сжатие не запускается.
    w.run.sectorTicks = 120;
  }

  override checkEnd(w: World): EndOutcome {
    return w.run.dead ? 'defeat' : 'none';
  }
}

/** Лабиринт: фиксированное число врагов и зарядов, победа по зачистке. */
export class PuzzleRule extends BaseRule {
  constructor() {
    super(MODE_PUZZLE);
  }

  override get allowCompression(): boolean {
    return false;
  }

  override get allowCardPick(): boolean {
    return false;
  }

  override get allowRecharge(): boolean {
    return false;
  }

  override targetFor(): number {
    return 5;
  }

  override onSectorCleared(w: World): SectorOutcome {
    if (w.run.kills > 0) {
      w.run.victory = true;
      w.run.score += 500;
      return 'victory';
    }
    return 'wait';
  }

  override checkEnd(w: World): EndOutcome {
    const st = w.store;
    let enemies = 0;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (st.faction[i] !== 2) continue;
      if (st.kind[i] === 8) continue;
      enemies++;
    }

    if (enemies === 0 && w.run.kills > 0) {
      w.run.victory = true;
      return 'victory';
    }

    return w.run.dead ? 'defeat' : 'none';
  }
}

/** Босс-раш: сектор 5, затем 10, затем победа. */
export class BossRushRule extends BaseRule {
  constructor() {
    super(MODE_BOSS_RUSH);
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = 5;
    d.endlessDepth = 5;
  }

  override targetFor(_w: World, sector: number): number {
    return sector === 5 || sector === 10 ? 1 : 1;
  }

  override isBossSector(w: World): boolean {
    return w.run.sectorIndex === 5 || w.run.sectorIndex === 10;
  }

  override onSectorCleared(w: World): SectorOutcome {
    const d = w.run;

    if (d.sectorIndex < 10) {
      d.sectorIndex = 10;
      return 'advance';
    }

    d.victory = true;
    d.score += 1000;
    return 'victory';
  }
}

/** Песочница: бессмертие, бесконечный поток, без карт и сжатия. */
export class SandboxRule extends BaseRule {
  constructor() {
    super(MODE_SANDBOX);
  }

  override get allowCompression(): boolean {
    return false;
  }

  override get allowCardPick(): boolean {
    return false;
  }

  override get invincible(): boolean {
    return true;
  }

  override targetFor(): number {
    return 999999;
  }

  override isBossSector(): boolean {
    return false;
  }

  override onTick(w: World): void {
    w.run.sectorTicks = 120;
  }

  override checkEnd(): EndOutcome {
    return 'none';
  }
}
