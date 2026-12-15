import { fromInt } from '../math/Fx';
import { contentRegistry } from '../content/ContentRegistry';
import { generateObstacles } from '../levels/LevelGen';
import { FACTION_ENEMY, KIND_SHARD } from '../core/EntityStore';
import { MODE_CAMPAIGN, modeById } from './ModeTypes';
import { BaseRule, type EndOutcome, type SectorOutcome, type SpawnProfile } from './rules/BaseRule';
import { CampaignRule, StagesRule, DuelRule, DailyRule, MutatorRule } from './rules/coreRules';
import {
  SprintRule,
  HordeRule,
  PuzzleRule,
  BossRushRule,
  SandboxRule,
} from './rules/specialRules';
import type { World } from '../core/World';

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

/** Профиль спавна текущего сектора по правилу режима. */
export function spawnProfile(w: World): SpawnProfile {
  const d = w.run;
  const wave = contentRegistry.waveSizeFor(d.mode);
  const alive = contentRegistry.maxAliveFor(d.mode);
  const interval = contentRegistry.spawnIntervalFor(d.mode);

  return ruleFor(d.mode).spawnProfile(w, wave, alive, interval);
}

export function applyModeStart(w: World): void {
  const d = w.run;
  const def = modeById(d.mode);
  const rule = ruleFor(d.mode);

  rule.onStart(w);

  d.deathless = true;
  d.victory = false;
  d.checkpointSector = 0;
  d.puzzleDashes = 0;

  const base = contentRegistry.targetBaseFor(d.mode);
  const step = contentRegistry.targetStepFor(d.mode);
  d.sectorTargetKills = rule.targetFor(w, d.sectorIndex, base, step);

  d.sectorTicks = def.sectorSeconds > 0
    ? def.sectorSeconds * 120
    : contentRegistry.sectorTicksFor(d.mode);

  const charges = rule.charges >= 0 ? rule.charges : contentRegistry.chargesFor(d.mode);
  d.maxCharges = charges;
  d.charges = charges;
  d.rechargeTicks = 0;

  if (d.mode === 4) {
    d.puzzleDashes = charges;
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
  return ruleFor(w.run.mode).allowCompression;
}

export function allowCardPick(w: World): boolean {
  return ruleFor(w.run.mode).allowCardPick;
}

export function allowSpawn(w: World): boolean {
  return ruleFor(w.run.mode).allowSpawn;
}

export function allowRecharge(w: World): boolean {
  return ruleFor(w.run.mode).allowRecharge;
}

export function invincible(w: World): boolean {
  return ruleFor(w.run.mode).invincible;
}

export function isBossSector(w: World): boolean {
  return ruleFor(w.run.mode).isBossSector(w);
}

export function retargetSector(w: World): void {
  const d = w.run;
  const rule = ruleFor(d.mode);
  const def = modeById(d.mode);

  const base = contentRegistry.targetBaseFor(d.mode);
  const step = contentRegistry.targetStepFor(d.mode);
  d.sectorTargetKills = rule.targetFor(w, d.sectorIndex, base, step);

  if (def.sectorSeconds > 0) d.sectorTicks = def.sectorSeconds * 120;
  else if (rule.isBossSector(w)) d.sectorTicks = contentRegistry.bossSectorTicks();
  else d.sectorTicks = contentRegistry.sectorTicksFor(d.mode);

  rule.onSectorStart(w);
}

export { BaseRule };
export type { EndOutcome, SectorOutcome, SpawnProfile };
