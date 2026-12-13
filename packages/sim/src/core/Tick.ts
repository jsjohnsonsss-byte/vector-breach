import { ONE } from '../math/Fx';
import { KIND_PROJECTILE } from './EntityStore';
import { resolveDamage } from '../systems/DamageSystem';
import { updateDash, tickDash } from '../systems/DashSystem';
import { dashStep, freeStep, moveEntity } from '../systems/CollisionSystem';
import { updateInput } from '../systems/InputSystem';
import { updateAi } from '../systems/AiSystem';
import { updateSpawns } from '../systems/SpawnSystem';
import { decayOverdrive } from '../systems/OverdriveSystem';
import { updatePulse } from '../systems/ParrySystem';
import {
  checkCrush,
  updateCompression,
  updateSectorTimer,
} from '../systems/RunDirector';
import type { World } from './World';

export const TICKS_PER_SECOND = 120;

const PRIME = 0x01000193;

function mix32(h: number, v: number): number {
  return Math.imul(h ^ v, PRIME) >>> 0;
}

/**
 * Один тик. Порядок систем неизменен — иначе разъедется детерминизм.
 *   1. аварийные таймеры жизни и затухание вспышек;
 *   2. таймеры импульса;
 *   3. разбор команд ввода и расчёт замедления;
 *   4. таймер сектора и распад Перегрева (в реальном времени);
 *   5. подшаги физики: кулдауны → ИИ → движение → история снарядов →
 *      сжатие стен → раздавливание → активное кольцо → урон;
 *   6. спавн, если арена пуста;
 *   7. хеш состояния; 8. tick++.
 */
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

  // 2. Таймеры импульса.
  if (d.pulseTicks > 0) d.pulseTicks--;
  if (d.pulseCooldown > 0) d.pulseCooldown--;

  // 3. Ввод.
  updateInput(w);

  // 4. Сектор и Перегрев.
  updateSectorTimer(w);
  decayOverdrive(w);

  // 5. Физика. Hit-stop замораживает мир на несколько тиков.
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

      // История позиций снарядов — для проверки парирования.
      for (let i = 0; i < st.capacity; i++) {
        if (st.alive[i] === 0) continue;
        if (st.kind[i] !== KIND_PROJECTILE) continue;
        d.trail.push(i, st.x[i], st.y[i]);
      }

      updateCompression(w);
      checkCrush(w);

      // Кольцо импульса активно весь срок жизни, а не один тик.
      if (d.pulseTicks > 0) updatePulse(w);

      if (d.dashTicks > 0) tickDash(w);
      resolveDamage(w);
    }
  }

  // 6. Спавн.
  if (!d.dead) updateSpawns(w);

  // 7. Хеш состояния.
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
  h = mix32(h, w.wallInsetQ);
  h = mix32(h, d.pointerX);
  h = mix32(h, d.pointerY);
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
