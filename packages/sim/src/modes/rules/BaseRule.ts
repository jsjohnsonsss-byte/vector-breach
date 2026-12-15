import type { World } from '../../core/World';

/** Решение правила о судьбе сектора. */
export type SectorOutcome = 'advance' | 'victory' | 'wait';
/** Решение правила о конце забега по итогам тика. */
export type EndOutcome = 'none' | 'victory' | 'defeat';

/**
 * Правило режима. Каждый режим — наследник с собственными решениями:
 * сжимать ли стены, давать ли карты, спавнить ли врагов, какая цель
 * у сектора и чем заканчивается забег.
 */
export class BaseRule {
  readonly id: number;

  constructor(id: number) {
    this.id = id;
  }

  /** Сжимаются ли стены по таймеру. */
  get allowCompression(): boolean {
    return true;
  }

  /** Предлагаются ли карты между секторами. */
  get allowCardPick(): boolean {
    return true;
  }

  /** Идёт ли автоматический спавн волн. */
  get allowSpawn(): boolean {
    return true;
  }

  /** Заряды рывка; -1 — из параметров режима. */
  get charges(): number {
    return -1;
  }

  /** Восстанавливаются ли заряды рывка. */
  get allowRecharge(): boolean {
    return true;
  }

  /** Игрок неуязвим и не умирает. */
  get invincible(): boolean {
    return false;
  }

  /** Цель сектора. base и step приходят из параметров режима. */
  targetFor(_w: World, _sector: number, base: number, step: number): number {
    return base + (_sector - 1) * step;
  }

  /** Разрешён ли босс на этом секторе. */
  isBossSector(w: World): boolean {
    return w.run.sectorIndex % 5 === 0;
  }

  /** Сектор зачищен: идти дальше, победить или ждать. */
  onSectorCleared(_w: World): SectorOutcome {
    return 'advance';
  }

  /** Истёк таймер сектора. */
  onSectorTimeout(_w: World): SectorOutcome {
    return 'wait';
  }

  /** Забег стартовал. */
  onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = 1;
    d.endlessDepth = 1;
  }

  /** Начался новый сектор. */
  onSectorStart(_w: World): void {}

  /** Каждый тик логики. */
  onTick(_w: World): void {}

  /** Враг уничтожен. */
  onKill(_w: World, _kind: number): void {}

  /** Проверка конца забега на этом тике. */
  checkEnd(_w: World): EndOutcome {
    return 'none';
  }

  /** Засчитывается ли уничтожение в цель сектора. */
  countsForTarget(_w: World, kind: number): boolean {
    return kind !== 7 || !this.isBossSector(_w);
  }
}
