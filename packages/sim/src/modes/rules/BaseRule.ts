import type { World } from '../../core/World';

export type SectorOutcome = 'advance' | 'victory' | 'wait';
export type EndOutcome = 'none' | 'victory' | 'defeat';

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

  /** Номер следующего сектора после зачистки. Босс-раш перепрыгивает. */
  nextSector(w: World): number {
    return w.run.sectorIndex + 1;
  }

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

  /**
   * Что идёт в цель сектора: на босс-секторе — только босс,
   * в обычном секторе — все, кроме босса.
   */
  countsForTarget(w: World, kind: number): boolean {
    if (this.isBossSector(w)) return kind === 7;
    return kind !== 7;
  }
}
