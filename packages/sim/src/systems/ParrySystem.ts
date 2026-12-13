import { fromInt, mul } from '../math/Fx';
import { dot, length, normInto } from '../math/VecFx';
import {
  FACTION_ENEMY,
  FACTION_PLAYER,
  KIND_PROJECTILE,
} from '../core/EntityStore';
import { PROJ_PARRY_DAMAGE_Q, PROJ_SPEED_RETURN_Q } from './ProjectileSystem';
import { OVERDRIVE_PARRY_Q, bumpOverdrive } from './OverdriveSystem';
import type { World } from '../core/World';

/** Радиус кольца импульса: 130 единиц. */
export const PULSE_RADIUS_Q = fromInt(130);
/** Время жизни кольца: 0.16 с. */
export const PULSE_TICKS = 19;
/** Перезарядка импульса: 0.75 с. */
export const PULSE_COOLDOWN_TICKS = 90;
/** Проверка истории позиций снарядов: 6 тиков (0.05 с). */
export const PARRY_HISTORY_TICKS = 6;
/** Остановка кадра при парировании: 0.06 с. */
export const HITSTOP_TICKS = 7;
/** Косинус 45° в Q10 — сектор автонаведения отражённого снаряда. */
const COS_45_Q = 724;

const base = new Float64Array(2);
const candidate = new Float64Array(2);
const best = new Float64Array(2);

/**
 * Тап: выпускает кольцо-импульс. Окно парирования действительно открыто
 * весь срок жизни кольца: проверка повторяется каждый подшаг физики
 * функцией updatePulse, а не только в момент нажатия.
 */
export function tryPulse(w: World): boolean {
  const d = w.run;
  if (d.pulseTicks > 0 || d.pulseCooldown > 0) return false;

  d.pulseTicks = PULSE_TICKS;
  d.pulseCooldown = PULSE_COOLDOWN_TICKS;
  resolvePulse(w);
  return true;
}

/** Непрерывная проверка: снаряд, влетевший в кольцо позже нажатия, ловится. */
export function updatePulse(w: World): void {
  if (w.run.pulseTicks <= 0) return;
  resolvePulse(w);
}

function resolvePulse(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0 || !st.isAlive(player)) return;

  const px = st.x[player];
  const py = st.y[player];
  const reach = PULSE_RADIUS_Q;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_PROJECTILE) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;

    let hit = false;
    const rr = reach + st.radius[i];

    if (length(px - st.x[i], py - st.y[i]) <= rr) {
      hit = true;
    } else {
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

/** Отражение сгустка: возврат в сторону ближайшего врага в секторе 45°. */
function reflect(w: World, i: number): void {
  const st = w.store;
  const d = w.run;

  normInto(base, 0, -st.vx[i], -st.vy[i]);
  let tx = base[0];
  let ty = base[1];

  if (findTarget(w, st.x[i], st.y[i], base[0], base[1])) {
    tx = best[0];
    ty = best[1];
  }

  st.faction[i] = FACTION_PLAYER;
  st.dmg[i] = PROJ_PARRY_DAMAGE_Q;
  st.vx[i] = mul(tx, PROJ_SPEED_RETURN_Q);
  st.vy[i] = mul(ty, PROJ_SPEED_RETURN_Q);
  st.lifeTicks[i] = 360;
  st.flash[i] = 8;
  d.trail.reset(i);

  d.parryCount++;
  d.hitStopTicks = HITSTOP_TICKS;
  bumpOverdrive(w, OVERDRIVE_PARRY_Q);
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
