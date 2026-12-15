import { fromInt } from '../math/Fx';
import { contentRegistry } from '../content/ContentRegistry';
import { generateObstacles } from '../levels/LevelGen';
import { FACTION_ENEMY, KIND_SHARD } from '../core/EntityStore';
import { MODE_CAMPAIGN } from './ModeTypes';
import { BaseRule, baseProfile, type EndOutcome, type SectorOutcome, type SpawnProfile } from './rules/BaseRule';
import { CampaignRule, StagesRule, DuelRule, DailyRule, MutatorRule } from './rules/coreRules';
import { SprintRule, HordeRule, PuzzleRule, BossRushRule, SandboxRule } from './rules/specialRules';
import { defaultSectorSeconds, modeOverride } from './ModeAdmin';
import type { World } from '../core/World';

export * from './ModeAdmin';

export const PUZZLE_ENEMIES = 5;
export const PUZZLE_DASHES = 6;
export const CHECKPOINT_STEP = 10;

const RULES: BaseRule[] = [
  new CampaignRule(),
  new StagesRule(),
  new SprintRule(),
  new HordeRule(),
  new PuzzleRule(),
  new BossRushRule(),
  new DuelRule(),
  new DailyRule(),
  new MutatorRule(),
  new SandboxRule(),
];

export function ruleFor(mode: number): BaseRule {
  for (const r of RULES) if (r.id === mode) return r;
  return RULES[MODE_CAMPAIGN];
}

/** Сколько секунд длится текущий сектор: боссовый или обычный. */
export function sectorSecondsFor(w: World): number {
  const d = w.run;
  const ov = modeOverride(d.mode);

  if (isBossSector(w)) {
    if (ov.bossSectorSeconds !== undefined) return ov.bossSectorSeconds;
    return 90;
  }

  if (ov.sectorSeconds !== undefined) return ov.sectorSeconds;
  return defaultSectorSeconds(d.mode);
}

/** Скорость сжатия стен в Q10. */
export function compressionSpeedQ(w: World): number {
  const ov = modeOverride(w.run.mode);
  const spd = ov.compressionSpeed !== undefined ? ov.compressionSpeed : 0.3;
  return Math.max(1, Math.round(spd * 1024));
}

/** Терминал после сектора: правило или админский шаг. */
export function terminalAfterMode(w: World, finished: number): boolean {
  const ov = modeOverride(w.run.mode);

  if (ov.terminalEvery !== undefined) {
    return ov.terminalEvery > 0 && finished % ov.terminalEvery === 0;
  }

  return ruleFor(w.run.mode).terminalAfter(finished);
}

/** Профиль спавна: правило плюс админские значения. */
export function spawnProfile(w: World): SpawnProfile {
  const d = w.run;
  const ov = modeOverride(d.mode);
  const rule = ruleFor(d.mode);

  const baseWave = ov.waveSize !== undefined ? ov.waveSize : contentRegistry.waveSizeFor(d.mode);
  const baseAlive = ov.maxAlive !== undefined ? ov.maxAlive : contentRegistry.maxAliveFor(d.mode);
  const baseInterval = ov.spawnInterval !== undefined ? ov.spawnInterval : contentRegistry.spawnIntervalFor(d.mode);

  const prof = rule.spawnProfile(w, baseWave, baseAlive, baseInterval);

  const wave = ov.waveSize !== undefined ? ov.waveSize : prof.waveSize;
  const visible = ov.maxAlive !== undefined ? ov.maxAlive : prof.maxAlive;
  const interval = ov.spawnInterval !== undefined ? ov.spawnInterval : prof.intervalTicks;
  const hpMul = ov.hpMul !== undefined ? ov.hpMul : 100;

  return baseProfile(
    wave,
    visible,
    interval,
    Math.round((prof.hpMulQ * hpMul) / 100),
    prof.forcedKind,
  );
}

export function applyModeStart(w: World): void {
  const d = w.run;
  const rule = ruleFor(d.mode);
  const ov = modeOverride(d.mode);

  rule.onStart(w);

  d.deathless = true;
  d.victory = false;
  d.checkpointSector = 0;
  d.puzzleDashes = 0;

  const base = ov.targetBase !== undefined ? ov.targetBase : contentRegistry.targetBaseFor(d.mode);
  const step = ov.targetStep !== undefined ? ov.targetStep : contentRegistry.targetStepFor(d.mode);
  d.sectorTargetKills = Math.max(1, rule.targetFor(w, d.sectorIndex, base, step));

  const sec = sectorSecondsFor(w);
  d.sectorTicks = sec > 0 ? Math.round(sec * 120) : 0;

  const charges = ov.charges !== undefined
    ? ov.charges
    : rule.charges >= 0
      ? rule.charges
      : contentRegistry.chargesFor(d.mode);

  d.maxCharges = Math.max(1, charges);
  d.charges = d.maxCharges;
  d.rechargeTicks = 0;

  if (d.mode === 4) {
    d.puzzleDashes = d.maxCharges;
    spawnPuzzleEnemies(w);
  }

  rule.onSectorStart(w);
  generateObstacles(w);
}

function spawnPuzzleEnemies(w: World): void {
  const st = w.store;
  const ax = Math.floor(w.arenaW * 0.22);
  const bx = Math.floor(w.arenaW * 0.78);
  const ay = Math.floor(w.arenaH * 0.24);
  const by = Math.floor(w.arenaH * 0.76);
  const cx = w.arenaW >> 1;
  const cy = w.arenaH >> 1;

  const points: Array<[number, number]> = [
    [ax, ay], [bx, ay], [ax, by], [bx, by], [cx, cy],
  ];

  for (const p of points) {
    const idx = st.spawn(KIND_SHARD, FACTION_ENEMY, p[0], p[1], fromInt(18), fromInt(100));
    if (idx < 0) continue;
    st.sides[idx] = 3;
    st.spin[idx] = 420;
  }
}

export function updateMode(w: World): void {
  const d = w.run;
  if (d.runOver || d.victory) return;
  ruleFor(d.mode).onTick(w);
}

export function checkModeEnd(w: World): EndOutcome {
  const d = w.run;
  if (d.runOver || d.victory) return 'none';

  const out = ruleFor(d.mode).checkEnd(w);

  if (out === 'victory' && !d.victory) {
    d.victory = true;
    d.runOver = true;
  } else if (out === 'defeat' && !d.runOver) {
    d.runOver = true;
  }

  return out;
}

export function notifyKill(w: World, kind: number): void {
  ruleFor(w.run.mode).onKill(w, kind);
}

export function countsForTarget(w: World, kind: number): boolean {
  return ruleFor(w.run.mode).countsForTarget(w, kind);
}

export function sectorCleared(w: World): SectorOutcome {
  return ruleFor(w.run.mode).onSectorCleared(w);
}

export function sectorTimeout(w: World): SectorOutcome {
  return ruleFor(w.run.mode).onSectorTimeout(w);
}

export function allowCompression(w: World): boolean {
  const ov = modeOverride(w.run.mode);
  if (ov.compression !== undefined) return ov.compression;
  return ruleFor(w.run.mode).allowCompression;
}

export function allowCardPick(w: World): boolean {
  const ov = modeOverride(w.run.mode);
  if (ov.cardPick !== undefined) return ov.cardPick;
  return ruleFor(w.run.mode).allowCardPick;
}

export function allowSpawn(w: World): boolean {
  return ruleFor(w.run.mode).allowSpawn;
}

export function allowRecharge(w: World): boolean {
  const ov = modeOverride(w.run.mode);
  if (ov.recharge !== undefined) return ov.recharge;
  return ruleFor(w.run.mode).allowRecharge;
}

export function invincible(w: World): boolean {
  const ov = modeOverride(w.run.mode);
  if (ov.invincible !== undefined) return ov.invincible;
  return ruleFor(w.run.mode).invincible;
}

export function isBossSector(w: World): boolean {
  return ruleFor(w.run.mode).isBossSector(w);
}

/** Новый сектор: цель и таймер по правилу с учётом админских правок. */
export function retargetSector(w: World): void {
  const d = w.run;
  const rule = ruleFor(d.mode);
  const ov = modeOverride(d.mode);

  const base = ov.targetBase !== undefined ? ov.targetBase : contentRegistry.targetBaseFor(d.mode);
  const step = ov.targetStep !== undefined ? ov.targetStep : contentRegistry.targetStepFor(d.mode);

  d.sectorTargetKills = Math.max(1, rule.targetFor(w, d.sectorIndex, base, step));

  const sec = sectorSecondsFor(w);
  d.sectorTicks = sec > 0 ? Math.round(sec * 120) : 0;

  rule.onSectorStart(w);
}

export { BaseRule };
export type { EndOutcome, SectorOutcome, SpawnProfile };
