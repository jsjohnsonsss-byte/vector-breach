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
import type { World } from '../core/World';

export const DASH_BASE_DAMAGE = 100;
const BOUNCE_MULT_Q = [1024, 1536, 2048, 2560];
export const INVULN_TICKS = 144;
export const DEATH_LOCK_TICKS = 72;

const CASH_BY_KIND = [0, 0, 10, 20, 25, 40, 35, 250, 0];
const BASTION_PUSH_Q = fromFloat(18);
/** Радиус гравитационной линии и чёрной дыры. */
export const FIELD_RADIUS_Q = fromInt(190);
export const HOLE_RADIUS_Q = fromInt(120);
export const HOLE_PULL_RADIUS_Q = fromInt(300);

const dir = new Float64Array(2);

/** Урон рывка с учётом отскоков, «Сверхпроводимости» и «Кэш-инжекции». */
export function dashDamageQ(w: World): number {
  const d = w.run;
  const b = d.dashBounces < 0 ? 0 : d.dashBounces > 3 ? 3 : d.dashBounces;

  let multQ = BOUNCE_MULT_Q[b];
  if (d.mods.bounceDamageQ > 0 && d.dashBounces > 0) {
    multQ += d.dashBounces * d.mods.bounceDamageQ;
  }

  let dmg = Math.floor((DASH_BASE_DAMAGE * multQ) / 1024) * 1024;

  if (d.mods.cashDamage) {
    const steps = Math.min(6, Math.floor(d.cash / 100));
    dmg = Math.floor((dmg * (1024 + steps * 102)) / 1024);
  }

  return dmg;
}

/** Множитель «Искажения массы» для врага внутри гравитационного поля. */
function massBonusQ(w: World, i: number): number {
  const d = w.run;
  if (d.mods.massDistortQ === 0) return 1024;

  const st = w.store;
  if (d.gravTicks > 0 && length(d.gravX - st.x[i], d.gravY - st.y[i]) <= FIELD_RADIUS_Q) {
    return 1024 + d.mods.massDistortQ;
  }
  if (d.holeTicks > 0 && length(d.holeX - st.x[i], d.holeY - st.y[i]) <= FIELD_RADIUS_Q) {
    return 1024 + d.mods.massDistortQ;
  }
  return 1024;
}

function killPlayer(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0) return;

  // «Резервное копирование»: один раз за забег отменяет смертельный удар.
  if (d.mods.rewind && !d.rewindUsed) {
    d.rewindUsed = true;
    st.hp[player] = fromInt(2);
    st.sides[player] = sidesForHp(2);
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

  st.hp[player] -= fromInt(1);
  st.flash[player] = 8;
  d.invulnTicks = INVULN_TICKS;
  st.sides[player] = sidesForHp(st.hp[player] >> 10);
  halveOverdrive(w);

  if (st.hp[player] <= 0) killPlayer(w);
}

/** Нанесение урона врагу с учётом «Искажения массы». */
export function hurtEnemy(w: World, i: number, dmgQ: number): void {
  const bonus = massBonusQ(w, i);
  w.store.hp[i] -= Math.floor((dmgQ * bonus) / 1024);
  w.store.flash[i] = 8;
}

/**
 * Полное уничтожение врага: награды, «Квантовый распад», «Вампиризм»,
 * «Перегрузка конденсатора», «Временная петля».
 */
export function killEnemy(w: World, i: number, ricochet: boolean): void {
  const st = w.store;
  const d = w.run;

  const kind = st.kind[i];
  const noCash = st.dmg[i] === 1;
  const kx = st.x[i];
  const ky = st.y[i];

  st.kill(i);

  if (kind === KIND_WEAVER) killWeaverPair(w, i);

  d.kills++;
  d.score += 10;
  d.killsSincePulse++;

  bumpOverdrive(w, ricochet ? OVERDRIVE_RICOCHET_Q : OVERDRIVE_KILL_Q);

  if (!noCash) {
    const base = kind < CASH_BY_KIND.length ? CASH_BY_KIND[kind] : 0;
    d.cash += Math.floor((base * cashMultiplierQ(w)) / 1024);
  }

  if (d.charges < d.maxCharges) {
    d.charges++;
    if (d.charges >= d.maxCharges) d.rechargeTicks = 0;
  }

  // «Кинетический вампиризм»: убийство после 2+ отскоков даёт заряд.
  if (d.mods.vampirismQ > 0 && d.dashBounces >= 2) {
    if (d.rechargeTicks > 0) {
      d.rechargeTicks -= Math.floor((d.rechargeTicks * d.mods.vampirismQ) / 1024);
    }
  }

  // «Квантовый распад»: осколки в четыре стороны.
  if (d.mods.deathShards > 0) {
    const n = d.mods.deathShards;
    for (let s = 0; s < n; s++) {
      const ang = (s / n) * Math.PI * 2;
      dir[0] = Math.round(Math.cos(ang) * 1024);
      dir[1] = Math.round(Math.sin(ang) * 1024);
      spawnProjectile(
        w,
        kx,
        ky,
        dir[0],
        dir[1],
        fromFloat(5),
        d.mods.deathShardDamageQ,
        FACTION_PLAYER,
        60,
      );
    }
  }

  // «Временная петля»: убийство в гравитации продлевает сектор.
  if (
    hasSynergy(w, SYN_TIME_LOOP) &&
    (d.gravTicks > 0 || d.holeTicks > 0)
  ) {
    extendSectorTimer(w, 180);
  }

  const bossSector = d.sectorIndex % 5 === 0;
  if (!bossSector || kind === KIND_BOSS) {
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

/** «Инерционный таран»: конус 180 единиц в точке окончания рывка. */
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
    if (facing < 262) continue; // сектор ±75°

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

      // «Шаровая молния»: во время рывка пули парируются сами.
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
  return d.dead && d.deathTicks >= DEATH_LOCK_TICKS;
}
