import type { World } from '../../core/World';

export type SectorOutcome = 'advance' | 'victory' | 'wait';
export type EndOutcome = 'none' | 'victory' | 'defeat';

/**
 * Профиль появления врагов на текущем секторе. Считается правилом
 * режима, поэтому каждый режим имеет собственную кривую плотности.
 */
export interface SpawnProfile {
  waveSize: number;
  maxAlive: number;
  intervalTicks: number;
  hpMulQ: number;
  forcedKind: number;
}

export function baseProfile(
  waveSize: number,
  maxAlive: number,
  intervalTicks: number,
  hpMulQ = 1024,
  forcedKind = -1,
): SpawnProfile {
  return { waveSize, maxAlive, intervalTicks, hpMulQ, forcedKind };
}

/**
 * Правило режима. Все решения о секторе, спавне и конце забега
 * принимаются здесь, а системы только исполняют.
 */
export class BaseRule {
  readonly id: number;

  constructor(id: number) {
    this.id = id;
  }

  get allowCompression(): boolean {
    return true;
  }

  get allowCardPick(): boolean {
    return true;
  }

  get allowSpawn(): boolean {
    return true;
  }

  get charges(): number {
    return -1;
  }

  get allowRecharge(): boolean {
    return true;
  }

  get invincible(): boolean {
    return false;
  }

  spawnProfile(_w: World, wave: number, alive: number, interval: number): SpawnProfile {
    return baseProfile(wave, alive, interval);
  }

  targetFor(_w: World, _sector: number, base: number, step: number): number {
    return base + (_sector - 1) * step;
  }

  isBossSector(_w: World): boolean {
    return false;
  }

  /** Открывается ли терминал после указанного сектора. */
  terminalAfter(_finishedSector: number): boolean {
    return false;
  }

  onSectorCleared(_w: World): SectorOutcome {
    return 'advance';
  }

  onSectorTimeout(_w: World): SectorOutcome {
    return 'wait';
  }

  onStart(w: World): void {
    const d = w.run;
    d.sectorIndex = 1;
    d.endlessDepth = 1;
  }

  onSectorStart(_w: World): void {}

  onTick(_w: World): void {}

  onKill(_w: World, _kind: number): void {}

  checkEnd(_w: World): EndOutcome {
    return 'none';
  }

  countsForTarget(w: World, kind: number): boolean {
    return kind !== 7 || !this.isBossSector(w);
  }
}
