import { BaseRule, baseProfile, type SectorOutcome, type SpawnProfile } from './BaseRule';
import {
  MODE_CAMPAIGN,
  MODE_DAILY,
  MODE_DUEL,
  MODE_ENDLESS,
  MODE_MUTATOR,
} from '../ModeTypes';
import { CHECKPOINT_STEP } from '../ModeDirector';
import type { World } from '../../core/World';

/** Кампания: десять секторов, всплески и элиты, терминалы на 5 и 8. */
export class CampaignRule extends BaseRule {
  constructor() {
    super(MODE_CAMPAIGN);
  }

  override spawnProfile(w: World, wave: number, alive: number, interval: number): SpawnProfile {
    const s = w.run.sectorIndex;
    const surge = s % 3 === 0 && s % 5 !== 0 ? 1 : 0;
    const elite = s % 4 === 0 && s % 5 !== 0;

    return baseProfile(
      wave + Math.floor(s / 4) + surge,
      alive + Math.floor(s / 3) + surge,
      Math.max(45, interval - s * 3),
      elite ? 1638 : 1024,
    );
  }

  override isBossSector(w: World): boolean {
    return w.run.sectorIndex % 5 === 0;
  }

  override terminalAfter(finished: number): boolean {
    return finished === 5 || finished === 8;
  }

  override onSectorCleared(_w: World): SectorOutcome {
    return 'advance';
  }
}

/** Этапы: бесконечная лестница, терминал каждые десять секторов. */
export class StagesRule extends BaseRule {
  constructor() {
    super(MODE_ENDLESS);
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = Math.max(1, d.startLevel);
    d.endlessDepth = d.sectorIndex;
  }

  override spawnProfile(w: World, _wave: number, _alive: number, interval: number): SpawnProfile {
    const s = w.run.sectorIndex;

    return baseProfile(
      2 + Math.floor(s / 3) + (s % 3 === 0 ? 1 : 0),
      2 + Math.floor(s / 2),
      Math.max(40, interval - s * 4),
      s % 3 === 0 ? 1741 : 1024,
    );
  }

  override isBossSector(w: World): boolean {
    return w.run.sectorIndex % 5 === 0;
  }

  override terminalAfter(finished: number): boolean {
    return finished % 10 === 0;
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

  override onSectorCleared(_w: World): SectorOutcome {
    return 'advance';
  }
}

/** Дуэль: плотность кампании плюс призрак лучшего забега. */
export class DuelRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_DUEL;
  }
}

/** Взлом дня: правила кампании, сид общий для всех. */
export class DailyRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_DAILY;
  }
}

/** Аномалия дня: кампания с мутатором, плотнее и быстрее на 10%. */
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
