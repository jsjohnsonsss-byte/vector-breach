import {
  BaseRule,
  baseProfile,
  type EndOutcome,
  type SectorOutcome,
  type SpawnProfile,
} from './BaseRule';
import {
  MODE_BOSS_RUSH,
  MODE_HORDE,
  MODE_PUZZLE,
  MODE_SANDBOX,
  MODE_SPRINT,
} from '../ModeTypes';
import type { World } from '../../core/World';

/** Спринт: победа по таймеру. */
export class SprintRule extends BaseRule {
  constructor() {
    super(MODE_SPRINT);
  }

  override get allowCardPick(): boolean {
    return false;
  }

  override spawnProfile(_w: World, _wave: number, alive: number, _interval: number): SpawnProfile {
    return baseProfile(3, Math.max(4, alive + 1), 38, 819);
  }

  override onSectorTimeout(w: World): SectorOutcome {
    w.run.victory = true;
    return 'victory';
  }

  override onSectorCleared(w: World): SectorOutcome {
    w.run.victory = true;
    return 'victory';
  }
}

/** Орда: поток без цели, таймер отключён. */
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

  override spawnProfile(w: World, _wave: number, _alive: number, _interval: number): SpawnProfile {
    const kills = w.run.kills;
    const alive = 4 + Math.floor(kills / 35);

    return baseProfile(1 + Math.floor(kills / 90), Math.min(7, alive), 40, 819 + kills * 5);
  }

  override onTick(w: World): void {
    w.run.sectorTicks = 120;
  }

  override checkEnd(w: World): EndOutcome {
    return w.run.dead ? 'defeat' : 'none';
  }
}

/** Лабиринт: заряды не восстанавливаются, поражение при нуле зарядов. */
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

  override get allowSpawn(): boolean {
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

    if (w.run.dead) return 'defeat';
    if (w.run.charges <= 0 && enemies > 0) return 'defeat';

    return 'none';
  }
}

/** Босс-раш: 5 → 10 → победа; спавн волн отключён, боссы от правила. */
export class BossRushRule extends BaseRule {
  constructor() {
    super(MODE_BOSS_RUSH);
  }

  override get allowSpawn(): boolean {
    return false;
  }

  override get allowCardPick(): boolean {
    return false;
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = 5;
    d.endlessDepth = 5;
  }

  override targetFor(): number {
    return 1;
  }

  override isBossSector(w: World): boolean {
    return w.run.sectorIndex === 5 || w.run.sectorIndex === 10;
  }

  override nextSector(w: World): number {
    return w.run.sectorIndex < 10 ? 10 : w.run.sectorIndex + 1;
  }

  override terminalAfter(finished: number): boolean {
    return finished === 5;
  }

  override onSectorCleared(w: World): SectorOutcome {
    if (w.run.sectorIndex >= 10) {
      w.run.victory = true;
      w.run.score += 1000;
      return 'victory';
    }
    return 'advance';
  }
}

/** Песочница: бессмертие, поток, без карт и сжатия. */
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

  override spawnProfile(_w: World, _wave: number, _alive: number, _interval: number): SpawnProfile {
    return baseProfile(3, 6, 45, 1024);
  }

  override onTick(w: World): void {
    w.run.sectorTicks = 120;
  }

  override checkEnd(): EndOutcome {
    return 'none';
  }
}
