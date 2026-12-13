import { ONE, fromFloat, fromInt, mul } from '../math/Fx';
import { KIND_PROJECTILE } from './EntityStore';
import { resolveDamage } from '../systems/DamageSystem';
import { updateDash, tickDash } from '../systems/DashSystem';
import { dashStep, freeStep, moveEntity } from '../systems/CollisionSystem';
import { updateInput } from '../systems/InputSystem';
import { updateAi } from '../systems/AiSystem';
import { updateSpawns } from '../systems/SpawnSystem';
import { decayOverdrive } from '../systems/OverdriveSystem';
import { updatePulse } from '../systems/ParrySystem';
import { BOSS5_RING_MAX_Q, BOSS5_RING_SPEED_Q } from '../ai/archetypes/BossGuard';
import {
  checkCrush,
  updateCompression,
  updateSectorTimer,
} from '../systems/RunDirector';
import type { World } from '../core/World';

export const TICKS_PER_SECOND = 120;

const PRIME = 0x01000193;
const BOSS_RING_DAMAGE_BAND_Q = fromInt(16);
const BOSS_RING_DAMAGE_Q = fromInt(1);

function mix32(h: number, v: number): number {
  return Math.imul(h ^ v, PRIME) >>> 0;
}

export function stepWorld(w: World): void {
  const st = w.store;
  const d = w.run;

  // 1. TTL и вспышки.
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    const life = st.lifeTicks[i];
    if (life > 0) {
      const next = life - 1;
      st.lifeTicks[i] = next;
      if (next === 0) st.kill(i);
    }
    if (st.flash[i] > 0) st.flash[i]--;
  }

  // 2. Таймеры импульса и вспышки парирования.
  if (d.pulseTicks > 0) d.pulseTicks--;
  if (d.pulseCooldown > 0) d.pulseCooldown--;
  if (d.parryFlashTicks > 0) d.parryFlashTicks--;

  // 3. Ввод.
  updateInput(w);

  // 4. Сектор и Перегрев.
  updateSectorTimer(w);
  decayOverdrive(w);

  // 5. Физика.
  if (d.hitStopTicks > 0) {
    d.hitStopTicks--;
  } else {
    w.accQ += w.timeScaleQ;
    let steps = 0;

    while (w.accQ >= ONE && steps < 4) {
      w.accQ -= ONE;
      steps++;

      updateDash(w);
      updateAi(w);

      for (let i = 0; i < st.capacity; i++) {
        if (st.alive[i] === 0) continue;

        if (i === w.playerIndex) {
          if (d.dashTicks > 0) dashStep(w);
          else freeStep(w, i);
        } else {
          moveEntity(w, i);
        }
      }

      for (let i = 0; i < st.capacity; i++) {
        if (st.alive[i] === 0) continue;
        if (st.kind[i] !== KIND_PROJECTILE) continue;
        d.trail.push(i, st.x[i], st.y[i]);
      }

      updateCompression(w);
      checkCrush(w);

      if (d.pulseTicks > 0) updatePulse(w);

      if (d.dashTicks > 0) tickDash(w);
      resolveDamage(w);
    }
  }

  // Кольцевой лазер босса: расширяется, наносит урон вне рывка.
  if (d.bossRingQ > 0) {
    d.bossRingQ += BOSS5_RING_SPEED_Q;
    if (d.bossRingQ > BOSS5_RING_MAX_Q) d.bossRingQ = 0;
    else {
      const p = w.playerIndex;
      if (p >= 0 && st.isAlive(p) && d.dashTicks === 0 && d.invulnTicks === 0) {
        const dist = Math.sqrt(
          (st.x[p] - (w.arenaW >> 1)) ** 2 + (st.y[p] - (w.arenaH >> 1)) ** 2,
        );
        const diff = dist - d.bossRingQ;
        if (diff > -BOSS_RING_DAMAGE_BAND_Q && diff < BOSS_RING_DAMAGE_BAND_Q) {
          st.hp[p] -= BOSS_RING_DAMAGE_Q;
          st.flash[p] = 8;
          d.invulnTicks = 144;
          void mul;
          if (st.hp[p] <= 0) {
            st.hp[p] = 0;
            d.dead = true;
            d.deathTicks = 0;
            d.runOver = true;
            d.dashTicks = 0;
          }
        }
      }
    }
  }
  void fromFloat;

  // 6. Спавн.
  if (!d.dead) updateSpawns(w);

  // 7. Хеш.
  let h = w.hash;
  h = mix32(h, w.tick);
  h = mix32(h, st.aliveCount);
  h = mix32(h, d.charges);
  h = mix32(h, d.dashTicks);
  h = mix32(h, d.invulnTicks);
  h = mix32(h, d.dead ? 1 : 0);
  h = mix32(h, d.kills);
  h = mix32(h, d.parryCount);
  h = mix32(h, d.pulseTicks);
  h = mix32(h, d.pulseCooldown);
  h = mix32(h, d.hitStopTicks);
  h = mix32(h, d.waveIndex);
  h = mix32(h, d.sectorIndex);
  h = mix32(h, d.sectorTicks);
  h = mix32(h, d.sectorKills);
  h = mix32(h, d.overdriveQ);
  h = mix32(h, d.cash);
  h = mix32(h, d.bossRingQ);
  h = mix32(h, w.wallInsetQ);
  h = mix32(h, w.accQ);
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    h = mix32(h, st.x[i]);
    h = mix32(h, st.y[i]);
    h = mix32(h, st.angle[i]);
    h = mix32(h, st.hp[i]);
    h = mix32(h, st.aiState[i]);
  }
  w.hash = h;

  // 8. Время вперёд.
  w.tick++;
}
