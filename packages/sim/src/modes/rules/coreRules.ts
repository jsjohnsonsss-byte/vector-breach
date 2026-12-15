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

/**
 * Кампания: десять секторов с растущей плотностью. Каждый третий
 * сектор — всплеск (+1 к волне), каждый четвёртый — элита (HP ×1.6).
 */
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

  override onSectorCleared(_w: World): SectorOutcome {
    return 'advance';
  }
}

/**
 * Этапы: бесконечная лестница. Старт с выбранного уровня, крутая
 * кривая плотности, элиты каждые три сектора, чекпоинты.
 */
export class StagesRule extends BaseRule {
  constructor() {
    super(MODE_ENDLESS);
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = Math.max(1, d.startLevel);
    d.endlessDepth = d.sectorIndex;
  }

  override spawnProfile(w: World, wave: number, alive: number, interval: number): SpawnProfile {
    const s = w.run.sectorIndex;

    return baseProfile(
      2 + Math.floor(s / 3) + (s % 3 === 0 ? 1 : 0),
      2 + Math.floor(s / 2),
      Math.max(40, interval - s * 4),
      s % 3 === 0 ? 1741 : 1024,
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

/** Аномалия дня: кампания с суточным мутатором и плотнее на 10%. */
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
