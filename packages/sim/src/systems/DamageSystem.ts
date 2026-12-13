import { fromFloat, fromInt, mul } from '../math/Fx';
import { dot, length, normInto } from '../math/VecFx';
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
import type { World } from '../core/World';

export const DASH_BASE_DAMAGE = 100;
const BOUNCE_MULT_Q = [1024, 1536, 2048, 2560];
export const INVULN_TICKS = 144;
export const DEATH_LOCK_TICKS = 72;

/** Кэш по виду сущности (индексация по KIND_*). */
const CASH_BY_KIND = [0, 0, 10, 20, 25, 40, 35, 250, 0];

/** Отброс игрока при ударе в щит Бастиона. */
const BASTION_PUSH_Q = fromFloat(18);

const dir = new Float64Array(2);

export function dashDamageQ(bounces: number): number {
  const b = bounces < 0 ? 0 : bounces > 3 ? 3 : bounces;
  return Math.floor((DASH_BASE_DAMAGE * BOUNCE_MULT_Q[b]) / 1024) * 1024;
}

function killPlayer(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0) return;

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

function damagePlayer(w: World): void {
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

function rewardKill(w: World, kind: number, ricochet: boolean, noCash: boolean): void {
  const d = w.run;

  d.kills++;
  d.score += 10;
  bumpOverdrive(w, ricochet ? OVERDRIVE_RICOCHET_Q : OVERDRIVE_KILL_Q);

  if (!noCash) {
    const base = kind < CASH_BY_KIND.length ? CASH_BY_KIND[kind] : 0;
    d.cash += Math.floor((base * cashMultiplierQ(w)) / 1024);
  }

  if (d.charges < d.maxCharges) {
    d.charges++;
    if (d.charges >= d.maxCharges) d.rechargeTicks = 0;
  }

  // В босс-секторе цель закрывает только сам босс, не подкрепление.
  const bossSector = d.sectorIndex % 5 === 0;
  if (!bossSector || kind === KIND_BOSS) {
    d.sectorKills++;
    checkSectorGoal(w);
  }
}

function checkSectorGoal(w: World): void {
  const d = w.run;
  if (d.sectorCleared || d.runOver) return;
  if (d.sectorKills < d.sectorTargetKills) return;

  d.sectorCleared = true;
  d.sectorClearTicks = SECTOR_TRANSITION_TICKS;
  d.compressing = false;
  w.wallInsetQ = 0;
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

  // 1. Контакт игрока с врагом.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;

    const touch = pr + st.radius[i];
    const dist = length(px - st.x[i], py - st.y[i]);

    // Сингулярность: касание ядра снимает грань даже в рывке.
    if (st.kind[i] === KIND_SINGULARITY) {
      if (dist <= SINGULARITY_CORE_Q + pr) {
        if (dashing && d.dashBounces >= 2) {
          st.hp[i] -= dashDamageQ(d.dashBounces);
          st.flash[i] = 6;
          if (st.hp[i] <= 0) {
            st.kill(i);
            rewardKill(w, KIND_SINGULARITY, true, false);
          }
          continue;
        }
        if (d.invulnTicks > 0) continue;
        damagePlayer(w);
      }
      continue;
    }

    if (dist > touch) continue;

    if (dashing) {
      // Бастион прикрыт щитом: удар в лоб отбрасывает игрока.
      if (st.kind[i] === KIND_BASTION && isShieldFacing(w, i, px, py)) {
        st.flash[i] = 4;
        normInto(dir, 0, px - st.x[i], py - st.y[i]);
        const cur = w.playerIndex;
        if (cur >= 0) {
          st.vx[cur] = mul(dir[0], BASTION_PUSH_Q);
          st.vy[cur] = mul(dir[1], BASTION_PUSH_Q);
        }
        d.dashTicks = 0;
        continue;
      }

      // Сингулярность уязвима только к рывку с 2+ отскоками (обработано выше).
      const dmg = dashDamageQ(d.dashBounces);
      const wasBounces = d.dashBounces;
      st.hp[i] -= dmg;
      st.flash[i] = 6;

      if (st.hp[i] <= 0) {
        const kind = st.kind[i];
        const noCash = st.dmg[i] === 1;
        st.kill(i);
        if (kind === KIND_WEAVER) killWeaverPair(w, i);
        rewardKill(w, kind, wasBounces >= 1, noCash);
      }
      continue;
    }

    if (d.invulnTicks > 0) continue;
    damagePlayer(w);
  }

  // 2. Снаряды.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_PROJECTILE) continue;

    if (st.faction[i] === FACTION_ENEMY) {
      const dist = length(px - st.x[i], py - st.y[i]);
      if (dist > pr + st.radius[i]) continue;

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

      st.hp[j] -= st.dmg[i];
      st.flash[j] = 8;
      st.kill(i);

      if (st.hp[j] <= 0) {
        const kind = st.kind[j];
        st.kill(j);
        if (kind === KIND_WEAVER) killWeaverPair(w, j);
        rewardKill(w, kind, false, false);
      }
      break;
    }
  }

  // 3. Лазер Ткача между узлами.
  resolveWeaverLaser(w, px, py, pr);
  void dot;
}

/** Отрезок между двумя узлами Ткача смертелен при пересечении. */
function resolveWeaverLaser(w: World, px: number, py: number, pr: number): void {
  const st = w.store;
  const d = w.run;
  if (d.invulnTicks > 0) return;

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
