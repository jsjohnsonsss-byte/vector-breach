import { fromInt, mul } from '../math/Fx';
import { dot, length, normInto } from '../math/VecFx';
import {
  FACTION_ENEMY,
  FACTION_PLAYER,
  KIND_BOSS,
  KIND_PROJECTILE,
} from '../core/EntityStore';
import {
  PROJ_SPEED_RETURN_Q,
  parryDamageQ,
  spawnProjectile,
} from './ProjectileSystem';
import { OVERDRIVE_PARRY_Q, bumpOverdrive } from './OverdriveSystem';
import { SYN_CHRONO, hasSynergy } from '../cards/CardSystem';
import { hurtEnemy, killEnemy } from './DamageSystem';
import { contentRegistry } from '../content/ContentRegistry';
import { arcDamageQ, pulseDamageQ, pulseStunTicks } from '../tuning/CombatTuning';
import { scaled } from '../boosts/Boosts';
import type { World } from '../core/World';

export const PULSE_TICKS = 19;
export const PARRY_HISTORY_TICKS = 6;
export const HITSTOP_TICKS = 7;
export const PARRY_FLASH_TICKS = 16;
export const ARC_VISIBLE_TICKS = 26;

const COS_45_Q = 724;
const MAX_ARC_SEGMENTS = 4;

const base = new Float64Array(2);
const candidate = new Float64Array(2);
const best = new Float64Array(2);
const fanDir = new Float64Array(2);

export function pulseRadiusQ(w: World): number {
  const r = contentRegistry.pulseRadiusQ() + mul(contentRegistry.pulseRadiusQ(), w.run.mods.parryRadiusBonusQ);
  return scaled(r, w.run.bonuses.get('parryRadius'));
}

export function pulseCooldownTicks(): number {
  return contentRegistry.pulseCooldownTicks();
}

export function tryPulse(w: World): boolean {
  const d = w.run;
  if (d.pulseTicks > 0 || d.pulseCooldown > 0) return false;

  d.pulseTicks = PULSE_TICKS;
  d.pulseCooldown = pulseCooldownTicks();
  d.pulseCount++;

  // Импульс теперь реально бьёт: урон + оглушение + отброс.
  applyPulseDamage(w);
  resolvePulse(w);
  if (d.mods.arcTargets > 0) applyArc(w);
  return true;
}

export function forcePulse(w: World): void {
  const d = w.run;
  d.pulseTicks = PULSE_TICKS;
  d.pulseCooldown = pulseCooldownTicks();
  d.pulseCount++;
  applyPulseDamage(w);
  resolvePulse(w);
  if (d.mods.arcTargets > 0) applyArc(w);
}

export function updatePulse(w: World): void {
  if (w.run.pulseTicks <= 0) return;
  resolvePulse(w);
}

/** Урон кольца по всем врагам в радиусе. */
function applyPulseDamage(w: World): void {
  const st = w.store;
  const d = w.run;
  const p = w.playerIndex;
  if (p < 0 || !st.isAlive(p)) return;

  const px = st.x[p];
  const py = st.y[p];
  const reach = pulseRadiusQ(w);
  const dmg = scaled(pulseDamageQ(), d.bonuses.get('pulseDamage'));
  const stun = pulseStunTicks();

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;

    const dist = length(px - st.x[i], py - st.y[i]);
    if (dist > reach + st.radius[i]) continue;

    hurtEnemy(w, i, dmg);
    if (stun > 0) st.aiTimer[i] = stun;

    if (st.hp[i] <= 0) killEnemy(w, i, false);
  }
}

function resolvePulse(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0 || !st.isAlive(player)) return;

  const px = st.x[player];
  const py = st.y[player];
  const reach = pulseRadiusQ(w);

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_PROJECTILE) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;

    let hit = false;
    const rr = reach + st.radius[i];

    if (length(px - st.x[i], py - st.y[i]) <= rr) hit = true;
    else {
      const ages = Math.min(d.trail.count(i), PARRY_HISTORY_TICKS);
      for (let age = 0; age < ages; age++) {
        if (length(px - d.trail.x(i, age), py - d.trail.y(i, age)) <= rr) {
          hit = true;
          break;
        }
      }
    }

    if (hit) reflect(w, i);
  }
}

/** «Дуговой разряд»: цепь от игрока по ближайшим врагам. */
function applyArc(w: World): void {
  const st = w.store;
  const d = w.run;
  const p = w.playerIndex;
  if (p < 0) return;

  const reach = fromInt(320);
  const dmg = scaled(arcDamageQ(), d.bonuses.get('arcDamage'));

  d.arcCount = 0;

  let fromX = st.x[p];
  let fromY = st.y[p];

  for (let n = 0; n < d.mods.arcTargets; n++) {
    let bestIdx = -1;
    let bestDist = 0;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (st.faction[i] !== FACTION_ENEMY) continue;
      if (st.kind[i] === KIND_PROJECTILE) continue;
      if (st.flash[i] > 4) continue;

      const dist = length(fromX - st.x[i], fromY - st.y[i]);
      if (dist > reach) continue;
      if (bestIdx < 0 || dist < bestDist) {
        bestIdx = i;
        bestDist = dist;
      }
    }

    if (bestIdx < 0) break;

    if (d.arcCount < MAX_ARC_SEGMENTS) {
      const o = d.arcCount * 4;
      d.arcSegments[o] = fromX;
      d.arcSegments[o + 1] = fromY;
      d.arcSegments[o + 2] = st.x[bestIdx];
      d.arcSegments[o + 3] = st.y[bestIdx];
      d.arcCount++;
    }

    // Цепь идёт от предыдущей цели, а не от игрока.
    fromX = st.x[bestIdx];
    fromY = st.y[bestIdx];

    hurtEnemy(w, bestIdx, dmg);
    if (st.hp[bestIdx] <= 0) killEnemy(w, bestIdx, false);
  }

  if (d.arcCount > 0) d.arcTicks = ARC_VISIBLE_TICKS;
}

export function autoReflect(w: World, i: number): void {
  reflect(w, i);
}

function reflect(w: World, i: number): void {
  const st = w.store;
  const d = w.run;

  d.parryFlashTicks = PARRY_FLASH_TICKS;
  d.parryFlashX = st.x[i];
  d.parryFlashY = st.y[i];

  normInto(base, 0, -st.vx[i], -st.vy[i]);
  let tx = base[0];
  let ty = base[1];

  if (findTarget(w, st.x[i], st.y[i], base[0], base[1])) {
    tx = best[0];
    ty = best[1];
  }

  const dmg = parryDamageQ();

  st.faction[i] = FACTION_PLAYER;
  st.dmg[i] = dmg;
  st.vx[i] = mul(tx, PROJ_SPEED_RETURN_Q);
  st.vy[i] = mul(ty, PROJ_SPEED_RETURN_Q);
  st.lifeTicks[i] = 360;
  st.flash[i] = 8;
  d.trail.reset(i);

  d.parryCount++;
  d.hitStopTicks = HITSTOP_TICKS;
  bumpOverdrive(w, OVERDRIVE_PARRY_Q);

  if (d.mods.parryFan > 1) {
    for (let k = 1; k < d.mods.parryFan; k++) {
      const ang = (k - (d.mods.parryFan - 1) / 2) * 0.32;
      const cs = Math.cos(ang);
      const sn = Math.sin(ang);
      fanDir[0] = Math.round(tx * cs - ty * sn);
      fanDir[1] = Math.round(tx * sn + ty * cs);
      normInto(fanDir, 0, fanDir[0], fanDir[1]);
      spawnProjectile(
        w,
        st.x[i],
        st.y[i],
        fanDir[0],
        fanDir[1],
        PROJ_SPEED_RETURN_Q * 1.3,
        dmg,
        FACTION_PLAYER,
        300,
      );
    }
  }
  if (d.mods.parryResetPulse) d.pulseCooldown = 0;
  if (hasSynergy(w, SYN_CHRONO)) d.freezeTicks = 144;
}

function findTarget(
  w: World,
  fromX: number,
  fromY: number,
  dirX: number,
  dirY: number,
): boolean {
  const st = w.store;
  let bestDist = 0;
  let found = false;

  for (let j = 0; j < st.capacity; j++) {
    if (st.alive[j] === 0) continue;
    if (st.faction[j] !== FACTION_ENEMY) continue;
    if (st.kind[j] === KIND_PROJECTILE) continue;

    normInto(candidate, 0, st.x[j] - fromX, st.y[j] - fromY);
    if (candidate[0] === 0 && candidate[1] === 0) continue;
    if (dot(candidate[0], candidate[1], dirX, dirY) < COS_45_Q) continue;

    const dist = length(st.x[j] - fromX, st.y[j] - fromY);
    if (!found || dist < bestDist) {
      bestDist = dist;
      best[0] = candidate[0];
      best[1] = candidate[1];
      found = true;
    }
  }

  return found;
}
