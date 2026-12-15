import { BaseRule, baseProfile, type SectorOutcome, type SpawnProfile } from './BaseRule';
import {
  MODE_CAMPAIGN,
  MODE_DAILY,
  MODE_DUEL,
  MODE_ENDLESS,
  MODE_MUTATOR,
} from '../ModeTypes';
import {
  bossEveryOf,
  campaignSectorsOf,
  defaultBossEvery,
  modeOverride,
} from '../ModeAdmin';
import { CHECKPOINT_STEP } from '../ModeDirector';
import type { World } from '../../core/World';

/**
 * Кампания. Цель считается без учёта боссовых секторов: на боссе она
 * равна 1 (босс засчитывается), после босса растёт как обычно.
 */
export class CampaignRule extends BaseRule {
  constructor() {
    super(MODE_CAMPAIGN);
  }

  private bossEvery(): number {
    return bossEveryOf(this.id, defaultBossEvery(this.id));
  }

  override targetFor(w: World, sector: number, base: number, step: number): number {
    const every = this.bossEvery();
    if (every > 0 && sector % every === 0) return 1;

    const skipped = every > 0 ? Math.floor((sector - 1) / every) : 0;
    return base + (sector - 1 - skipped) * step;
  }

  override isBossSector(w: World): boolean {
    const every = this.bossEvery();
    return every > 0 && w.run.sectorIndex % every === 0;
  }

  override terminalAfter(finished: number): boolean {
    const ov = modeOverride(this.id);
    if (ov.terminalEvery !== undefined) {
      return ov.terminalEvery > 0 && finished % ov.terminalEvery === 0;
    }
    return finished === 5 || finished === 8;
  }

  override spawnProfile(w: World, wave: number, alive: number, interval: number): SpawnProfile {
    const s = w.run.sectorIndex;
    const every = this.bossEvery();
    const isBoss = every > 0 && s % every === 0;
    const surge = !isBoss && s % 3 === 0 ? 1 : 0;
    const elite = !isBoss && s % 4 === 0;

    return baseProfile(
      wave + Math.floor(s / 4) + surge,
      alive + Math.floor(s / 3) + surge,
      Math.max(45, interval - s * 3),
      elite ? 1638 : 1024,
    );
  }

  override onSectorCleared(w: World): SectorOutcome {
    const total = campaignSectorsOf(this.id);
    if (total > 0 && w.run.sectorIndex >= total) return 'victory';
    return 'advance';
  }
}

/** Этапы: бесконечная лестница, победа только если админ задал предел. */
export class StagesRule extends BaseRule {
  constructor() {
    super(MODE_ENDLESS);
  }

  private bossEvery(): number {
    return bossEveryOf(this.id, defaultBossEvery(this.id));
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = Math.max(1, d.startLevel);
    d.endlessDepth = d.sectorIndex;
  }

  override targetFor(w: World, sector: number, base: number, step: number): number {
    const every = this.bossEvery();
    if (every > 0 && sector % every === 0) return 1;

    const skipped = every > 0 ? Math.floor((sector - 1) / every) : 0;
    return base + (sector - 1 - skipped) * step;
  }

  override isBossSector(w: World): boolean {
    const every = this.bossEvery();
    return every > 0 && w.run.sectorIndex % every === 0;
  }

  override terminalAfter(finished: number): boolean {
    const ov = modeOverride(this.id);
    if (ov.terminalEvery !== undefined) {
      return ov.terminalEvery > 0 && finished % ov.terminalEvery === 0;
    }
    return finished % 10 === 0;
  }

  override spawnProfile(w: World, _wave: number, _alive: number, interval: number): SpawnProfile {
    const s = w.run.sectorIndex;
    const every = this.bossEvery();
    const isBoss = every > 0 && s % every === 0;

    return baseProfile(
      2 + Math.floor(s / 3) + (!isBoss && s % 3 === 0 ? 1 : 0),
      2 + Math.floor(s / 2),
      Math.max(40, interval - s * 4),
      !isBoss && s % 3 === 0 ? 1741 : 1024,
    );
  }

  override onTick(w: World): void {
    const d = w.run;
    if (d.sectorIndex > d.endlessDepth) d.endlessDepth = d.sectorIndex;

    if (
      d.endlessDepth >= CHECKPOINT_STEP &&
      d.endlessDepth % CHECKPOINT_STEP === 0 &&
      d.deathless &&
      d.checkpointSector < d.endlessDepth
    ) {
      d.checkpointSector = d.endlessDepth;
    }
  }

  override onSectorCleared(w: World): SectorOutcome {
    const total = campaignSectorsOf(this.id);
    if (total > 0 && w.run.sectorIndex >= total) return 'victory';
    return 'advance';
  }
}

export class DuelRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_DUEL;
  }
}

export class DailyRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_DAILY;
  }
}

export class MutatorRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_MUTATOR;
  }

  override spawnProfile(w: World, wave: number, alive: number, interval: number): SpawnProfile {
    const base = super.spawnProfile(w, wave, alive, interval);

    return baseProfile(
      base.waveSize,
      base.maxAlive + 1,
      Math.max(35, Math.round(base.intervalTicks * 0.9)),
      base.hpMulQ,
      base.forcedKind,
    );
  }
}
