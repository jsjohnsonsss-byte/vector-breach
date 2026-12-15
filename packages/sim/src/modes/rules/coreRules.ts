import { BaseRule } from './BaseRule';
import type { SectorOutcome } from './BaseRule';
import {
  MODE_CAMPAIGN,
  MODE_DAILY,
  MODE_DUEL,
  MODE_ENDLESS,
  MODE_MUTATOR,
} from '../ModeTypes';
import { CHECKPOINT_STEP } from '../ModeDirector';
import type { World } from '../../core/World';

/** Кампания: 10 секторов, карты, терминалы. */
export class CampaignRule extends BaseRule {
  constructor() {
    super(MODE_CAMPAIGN);
  }

  override targetFor(_w: World, sector: number, base: number, step: number): number {
    return base + (sector - 1) * step;
  }

  override onSectorCleared(_w: World): SectorOutcome {
    return 'advance';
  }
}

/** Этапы: бесконечно, старт с выбранного уровня, чекпоинты. */
export class StagesRule extends BaseRule {
  constructor() {
    super(MODE_ENDLESS);
  }

  override onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = Math.max(1, d.startLevel);
    d.endlessDepth = d.sectorIndex;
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

/** Дуэль: правила кампании плюс призрак оппонента. */
export class DuelRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_DUEL;
  }
}

/** Взлом дня: правила кампании, один сид на всех. */
export class DailyRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_DAILY;
  }
}

/** Аномалия дня: кампания с суточным мутатором. */
export class MutatorRule extends CampaignRule {
  constructor() {
    super();
    (this as { id: number }).id = MODE_MUTATOR;
  }
}
