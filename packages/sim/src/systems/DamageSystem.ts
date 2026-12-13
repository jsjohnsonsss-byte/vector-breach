import { fromInt } from '../math/Fx';
import { length } from '../math/VecFx';
import {
  FACTION_ENEMY,
  FACTION_PLAYER,
  KIND_PROJECTILE,
} from '../core/EntityStore';
import { sidesForHp } from '../rules/hpFigures';
import type { World } from '../core/World';

/** Базовый урон рывка (Глава 5 GDD, таблица урона). */
export const DASH_BASE_DAMAGE = 100;
/** Множитель урона по числу отскоков: 0 → 1.0, 1 → 1.5, 2 → 2.0, 3+ → 2.5. */
const BOUNCE_MULT_Q = [1024, 1536, 2048, 2560];
/** Неуязвимость после урона: 1.2 секунды. */
export const INVULN_TICKS = 144;
/** Пауза перед возможностью рестарта после смерти. */
export const DEATH_LOCK_TICKS = 72;

export function dashDamageQ(bounces: number): number {
  const b = bounces < 0 ? 0 : bounces > 3 ? 3 : bounces;
  return Math.floor((DASH_BASE_DAMAGE * BOUNCE_MULT_Q[b]) / 1024) * 1024;
}

/** Единая точка снятия грани здоровья у игрока. */
function damagePlayer(w: World): void {
  const st = w.store;
  const d = w.run;
  const player = w.playerIndex;
  if (player < 0 || !st.isAlive(player)) return;

  st.hp[player] -= fromInt(1);
  st.flash[player] = 8;
  d.invulnTicks = INVULN_TICKS;
  st.sides[player] = sidesForHp(st.hp[player] >> 10);

  if (st.hp[player] <= 0) {
    st.hp[player] = 0;
    d.dead = true;
    d.deathTicks = 0;
    d.aiming = false;
    d.dragActive = false;
    d.pathCount = 0;
    d.dashTicks = 0;
    d.pulseTicks = 0;
    d.hitStopTicks = 0;
    st.vx[player] = 0;
    st.vy[player] = 0;
  }
}

/** Награда за уничтожение: счёт, заряд рывка. */
function rewardKill(w: World): void {
  const d = w.run;
  d.kills++;
  d.score += 10;
  if (d.charges < d.maxCharges) {
    d.charges++;
    if (d.charges >= d.maxCharges) d.rechargeTicks = 0;
  }
}

/**
 * Единственная точка нанесения урона. Здесь же — защита от двойного
 * срабатывания: контакт обрабатывается один раз за тик на пару
 * «игрок ↔ враг», иначе при касании двух врагов урон удвоился бы.
 */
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
    if (dist > touch) continue;

    if (dashing) {
      const dmg = dashDamageQ(d.dashBounces);
      st.hp[i] -= dmg;
      st.flash[i] = 6;

      if (st.hp[i] <= 0) {
        st.kill(i);
        rewardKill(w);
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

    // Отражённый снаряд: попадание по врагу наносит его урон.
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
        st.kill(j);
        rewardKill(w);
      }
      break;
    }
  }
}

/** Рестарт тапом разрешён только спустя короткую задержку. */
export function canRestart(w: World): boolean {
  const d = w.run;
  return d.dead && d.deathTicks >= DEATH_LOCK_TICKS;
}
