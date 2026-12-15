import { fromFloat, fromInt, mul } from '../math/Fx';
import { length, normInto } from '../math/VecFx';
import {
  FACTION_ENEMY,
  FACTION_PLAYER,
  KIND_BASTION,
  KIND_BOSS,
  KIND_PROJECTILE,
  KIND_SINGULARITY,
  KIND_WEAVER,
} from '../core/EntityStore';
import { SECTOR_TRANSITION_TICKS } from '../core/RunState';
import { sidesForHp } from '../rules/hpFigures';
import { isShieldFacing } from '../ai/archetypes/Bastion';
import { killWeaverPair } from '../ai/archetypes/Weaver';
import { SINGULARITY_CORE_Q } from '../ai/archetypes/Singularity';
import {
  OVERDRIVE_KILL_Q,
  OVERDRIVE_RICOCHET_Q,
  bumpOverdrive,
  cashMultiplierQ,
  halveOverdrive,
} from './OverdriveSystem';
import { spawnProjectile } from './ProjectileSystem';
import { SYN_BALL_LIGHTNING, SYN_TIME_LOOP, hasSynergy } from '../cards/CardSystem';
import { autoReflect } from './ParrySystem';
import { extendSectorTimer } from './RunDirector';
import { contentRegistry } from '../content/ContentRegistry';
import { scaled } from '../boosts/Boosts';
import { countsForTarget, invincible, notifyKill } from '../modes/ModeDirector';
import type { World } from '../core/World';

const BOUNCE_MULT_Q = [1024, 1536, 2048, 2560];

export const INVULN_TICKS = 144;
const BASTION_PUSH_Q = fromFloat(18);

export const FIELD_RADIUS_Q = fromInt(150);
export const HOLE_MIN_RADIUS_Q = fromInt(38);
export const HOLE_MAX_RADIUS_Q = fromInt(92);
export const HOLE_PULL_FACTOR_Q = 2048;

const dir = new Float64Array(2);

export function dashDamageQ(w: World): number {
  const d = w.run;
  const b = d.dashBounces < 0 ? 0 : d.dashBounces > 3 ? 3 : d.dashBounces;

  let multQ = BOUNCE_MULT_Q[b];
  if (d.dashBounces > 0) {
    multQ += d.dashBounces * d.mods.bounceDamageQ;
    multQ += scaled(multQ, d.bonuses.get('bounceDamage')) - multQ;
  }

  const base = contentRegistry.dashDamage();
  let dmg = Math.floor((base * multQ) / 1024) * 1024;
  dmg = scaled(dmg, d.bonuses.get('dashDamage'));

  if (d.mods.cashDamage) {
    const steps = Math.min(6, Math.floor(d.cash / 100));
    dmg = Math.floor((dmg * (1024 + steps * d.mods.cashStepQ)) / 1024);
  }

  const crit = d.bonuses.get('critChance');
  if (crit > 0 && w.rng[5].nextInt(1024) < crit) dmg *= 2;

  return dmg;
}

function massBonusQ(w: World, i: number): number {
  const d = w.run;
  if (d.mods.massDistortQ === 0) return 1024;

  const st = w.store;
  if (d.gravTicks > 0 && length(d.gravX - st.x[i], d.gravY - st.y[i]) <= FIELD_RADIUS_Q) {
    return 1024 + d.mods.massDistortQ;
  }
  if (
    d.holeTicks > 0 &&
    length(d.holeX - st.x[i], d.holeY - st.y[i]) <= mul(d.holeRadiusQ, HOLE_PULL_FACTOR_Q)
  ) {
    return 1024 + d.mods.massDistortQ;
  }
  return 1024;
}

function killPlayer(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0) return;

  if (invincible(w)) {
    st.hp[player] = fromInt(5);
    st.sides[player] = sidesForHp(5);
    d.invulnTicks = INVULN_TICKS;
    return;
  }

  if (d.mods.rewind && !d.rewindUsed) {
    d.rewindUsed = true;
    const hp = Math.max(1, d.mods.rewindHp);
    st.hp[player] = fromInt(hp);
    st.sides[player] = sidesForHp(hp);
    st.flash[player] = 10;
    d.invulnTicks = INVULN_TICKS;
    d.hitStopTicks = 12;
    extendSectorTimer(w, 1200);
    halveOverdrive(w);
    return;
  }

  st.hp[player] = 0;
  d.dead = true;
  d.deathTicks = 0;
  d.runOver = true;
  d.deathless = false;
  d.aiming = false;
  d.dragActive = false;
  d.pathCount = 0;
  d.dashTicks = 0;
  d.pulseTicks = 0;
  d.hitStopTicks = 0;
  st.vx[player] = 0;
  st.vy[player] = 0;
}

export function crushPlayer(w: World): void {
  const st = w.store;
  const player = w.playerIndex;
  if (player < 0) return;
  st.flash[player] = 8;
  killPlayer(w);
}

export function damagePlayer(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0 || !st.isAlive(player)) return;

  if (invincible(w)) {
    st.flash[player] = 4;
    return;
  }

  st.hp[player] -= fromInt(1);
  st.flash[player] = 8;
  d.invulnTicks = scaled(INVULN_TICKS, d.bonuses.get('invuln'));
  st.sides[player] = sidesForHp(st.hp[player] >> 10);
  halveOverdrive(w);

  if (st.hp[player] <= 0) killPlayer(w);
}

export function hurtEnemy(w: World, i: number, dmgQ: number): void {
  const bonus = massBonusQ(w, i);
  const dealt = Math.floor((dmgQ * bonus) / 1024);

  w.store.hp[i] -= dealt;
  w.store.flash[i] = 8;

  if (w.run.bossFight && w.store.kind[i] === KIND_BOSS) {
    w.run.bossFightDamage += dealt >> 10;
  }
}

export function killEnemy(w: World, i: number, ricochet: boolean): void {
  const st = w.store;
  const d = w.run;

  const kind = st.kind[i];
  const noCash = st.dmg[i] === 1;
  const kx = st.x[i];
  const ky = st.y[i];
  const ownCash = st.cashValue[i];

  st.kill(i);

  if (kind === KIND_WEAVER) killWeaverPair(w, i);

  d.kills++;
  d.score += 10;
  d.killsSincePulse++;

  const gain = scaled(OVERDRIVE_KILL_Q, d.bonuses.get('overdriveGain'));
  bumpOverdrive(w, ricochet ? scaled(OVERDRIVE_RICOCHET_Q, d.bonuses.get('overdriveGain')) : gain);

    if (!noCash) {
    const def = contentRegistry.enemy(kind);
    const baseCash = ownCash > 0 ? ownCash : def === null ? 0 : def.cash;

    // Награда растёт с глубиной: +5% за сектор, потолок +200%.
    const depthQ = 1024 + Math.min(2048, (d.sectorIndex - 1) * 51);

    const withBonus = scaled(baseCash * 1024, d.bonuses.get('cash'));
    const withDiff = Math.floor((withBonus * w.diffRewardQ) / 1024);
    const withDepth = Math.floor((withDiff * depthQ) / 1024);

    d.cash += Math.floor((withDepth * cashMultiplierQ(w)) / (1024 * 1024));
  }

  if (d.charges < d.maxCharges) {
    d.charges++;
    if (d.charges >= d.maxCharges) d.rechargeTicks = 0;
  }

  if (d.mods.vampirismQ > 0 && d.dashBounces >= 2) {
    if (d.rechargeTicks > 0) {
      d.rechargeTicks -= Math.floor((d.rechargeTicks * d.mods.vampirismQ) / 1024);
    }
  }

  if (d.mods.deathShards > 0) {
    const n = d.mods.deathShards;
    for (let s = 0; s < n; s++) {
      const ang = (s / n) * Math.PI * 2;
      dir[0] = Math.round(Math.cos(ang) * 1024);
      dir[1] = Math.round(Math.sin(ang) * 1024);
      spawnProjectile(w, kx, ky, dir[0], dir[1], fromFloat(5), d.mods.deathShardDamageQ, FACTION_PLAYER, 60);
    }
  }

  if (hasSynergy(w, SYN_TIME_LOOP) && (d.gravTicks > 0 || d.holeTicks > 0)) {
    extendSectorTimer(w, 180);
  }

  notifyKill(w, kind);

  if (countsForTarget(w, kind)) {
    d.sectorKills++;
    checkSectorGoal(w);
  }
}

export function checkSectorGoal(w: World): void {
  const d = w.run;
  if (d.sectorCleared || d.runOver) return;
  if (d.sectorKills < d.sectorTargetKills) return;

  d.sectorCleared = true;
  d.sectorClearTicks = SECTOR_TRANSITION_TICKS;
  d.compressing = false;
  w.wallInsetQ = 0;
}

export function applyRam(w: World): void {
  const d = w.run;
  if (d.mods.ramDamageQ <= 0) return;

  const st = w.store;
  const p = w.playerIndex;
  if (p < 0 || !st.isAlive(p)) return;

  const px = st.x[p];
  const py = st.y[p];
  const reach = fromInt(180);

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;

    const dx = st.x[i] - px;
    const dy = st.y[i] - py;
    if (length(dx, dy) > reach + st.radius[i]) continue;

    normInto(dir, 0, dx, dy);
    const facing = dir[0] * d.dashDX + dir[1] * d.dashDY;
    if (facing < 262) continue;

    hurtEnemy(w, i, d.mods.ramDamageQ);
    if (st.hp[i] <= 0) killEnemy(w, i, false);
  }
}

export function resolveDamage(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;

  if (player < 0 || !st.isAlive(player)) return;

  if (d.dead) {
    d.deathTicks++;
    return;
  }

  if (d.invulnTicks > 0) d.invulnTicks--;

  const pr = st.radius[player];
  const px = st.x[player];
  const py = st.y[player];
  const dashing = d.dashTicks > 0;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;

    const touch = pr + st.radius[i];
    const dist = length(px - st.x[i], py - st.y[i]);

    if (st.kind[i] === KIND_SINGULARITY) {
      if (dist <= SINGULARITY_CORE_Q + pr) {
        if (dashing && d.dashBounces >= 2) {
          hurtEnemy(w, i, dashDamageQ(w));
          if (st.hp[i] <= 0) killEnemy(w, i, true);
        } else if (d.invulnTicks === 0) {
          damagePlayer(w);
        }
      }
      continue;
    }

    if (dist > touch) continue;

    if (dashing) {
      const shielded =
        st.kind[i] === KIND_BASTION && isShieldFacing(w, i, px, py) && !d.mods.phaseShield;

      if (shielded) {
        st.flash[i] = 4;
        normInto(dir, 0, px - st.x[i], py - st.y[i]);
        st.vx[player] = mul(dir[0], BASTION_PUSH_Q);
        st.vy[player] = mul(dir[1], BASTION_PUSH_Q);
        d.dashTicks = 0;
        continue;
      }

      const wasBounces = d.dashBounces;
      hurtEnemy(w, i, dashDamageQ(w));
      if (st.hp[i] <= 0) killEnemy(w, i, wasBounces >= 1);
      continue;
    }

    if (d.invulnTicks > 0) continue;
    damagePlayer(w);
  }

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_PROJECTILE) continue;

    if (st.faction[i] === FACTION_ENEMY) {
      const dist = length(px - st.x[i], py - st.y[i]);
      if (dist > pr + st.radius[i]) continue;

      if (dashing && hasSynergy(w, SYN_BALL_LIGHTNING)) {
        autoReflect(w, i);
        continue;
      }

      st.kill(i);
      if (d.invulnTicks > 0) continue;
      damagePlayer(w);
      continue;
    }

    if (st.faction[i] !== FACTION_PLAYER) continue;

    for (let j = 0; j < st.capacity; j++) {
      if (st.alive[j] === 0) continue;
      if (st.faction[j] !== FACTION_ENEMY) continue;
      if (st.kind[j] === KIND_PROJECTILE) continue;

      const dd = length(st.x[j] - st.x[i], st.y[j] - st.y[i]);
      if (dd > st.radius[j] + st.radius[i]) continue;

      hurtEnemy(w, j, st.dmg[i]);
      st.kill(i);
      if (st.hp[j] <= 0) killEnemy(w, j, false);
      break;
    }
  }

  resolveWeaverLaser(w, px, py, pr);
}

function resolveWeaverLaser(w: World, px: number, py: number, pr: number): void {
  const st = w.store;
  const d = w.run;
  if (d.invulnTicks > 0) return;
  if (d.mods.phaseShield && d.dashTicks > 0) return;

  let a = -1;
  let b = -1;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_WEAVER) continue;
    if (a < 0) a = i;
    else if (b < 0) {
      b = i;
      break;
    }
  }

  if (a < 0 || b < 0) return;

  if (segmentDistance(st.x[a], st.y[a], st.x[b], st.y[b], px, py) <= pr + fromInt(4)) {
    damagePlayer(w);
  }
}

function segmentDistance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;

  const abLen = abx * abx + aby * aby;
  if (abLen === 0) return length(apx, apy);

  let t = (apx * abx + apy * aby) / abLen;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  return length(px - (ax + abx * t), py - (ay + aby * t));
}

export function canRestart(w: World): boolean {
  const d = w.run;
  if (d.sandbox) return false;
  return (d.dead || d.victory) && d.deathTicks >= contentRegistry.deathLockTicks();
}
