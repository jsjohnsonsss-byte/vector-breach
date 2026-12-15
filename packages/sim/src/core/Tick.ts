import { ONE } from '../math/Fx';
import { length, normInto } from '../math/VecFx';
import { FACTION_PLAYER, KIND_PROJECTILE } from './EntityStore';
import {
  FIELD_RADIUS_Q,
  HOLE_MAX_RADIUS_Q,
  HOLE_MIN_RADIUS_Q,
  HOLE_PULL_FACTOR_Q,
  resolveDamage,
} from '../systems/DamageSystem';
import { updateDash, tickDash } from '../systems/DashSystem';
import { dashStep, freeStep, moveEntity } from '../systems/CollisionSystem';
import { updateInput } from '../systems/InputSystem';
import { updateAi } from '../systems/AiSystem';
import { updateSpawns } from '../systems/SpawnSystem';
import { decayOverdrive } from '../systems/OverdriveSystem';
import { updatePulse } from '../systems/ParrySystem';
import { applyHazards } from '../levels/ObstacleSystem';
import { BOSS5_RING_MAX_Q, BOSS5_RING_SPEED_Q } from '../ai/archetypes/BossGuard';
import { checkCrush, updateCompression, updateSectorTimer } from '../systems/RunDirector';
import { checkModeEnd } from '../modes/ModeDirector';
import { tickBossFight, updateBossFight } from '../boss/BossFight';
import type { World } from './World';

export const TICKS_PER_SECOND = 120;

const PRIME = 0x01000193;
const RING_BAND_Q = 16 * 1024;
const RING_DAMAGE_Q = 1024;
const pull = new Float64Array(2);
const HOLE_MARGIN_X_Q = 220 * 1024;
const HOLE_MARGIN_Y_Q = 260 * 1024;

function mix32(h: number, v: number): number {
  return Math.imul(h ^ v, PRIME) >>> 0;
}

export function stepWorld(w: World): void {
  const st = w.store;
  const d = w.run;

  if (d.bossFightOver) return;
  if (d.pendingCardPick || d.pendingTerminal) return;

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

  if (d.pulseTicks > 0) d.pulseTicks--;
  if (d.pulseCooldown > 0) d.pulseCooldown--;
  if (d.parryFlashTicks > 0) d.parryFlashTicks--;
  if (d.arcTicks > 0) d.arcTicks--;
  if (d.gravTicks > 0) d.gravTicks--;
  if (d.freezeTicks > 0) d.freezeTicks--;

  updateInput(w);

  if (!d.bossFight) {
    updateSectorTimer(w);
    updateHole(w);
  }

  decayOverdrive(w);

  if (d.hitStopTicks > 0) {
    d.hitStopTicks--;
  } else {
    w.accQ += w.timeScaleQ;
    let steps = 0;

    while (w.accQ >= ONE && steps < 4) {
      w.accQ -= ONE;
      steps++;

      updateDash(w);
      if (d.freezeTicks === 0) updateAi(w);
      if (d.bossFight) updateBossFight(w);

      for (let i = 0; i < st.capacity; i++) {
        if (st.alive[i] === 0) continue;

        if (i === w.playerIndex) {
          if (d.dashTicks > 0) dashStep(w);
          else freeStep(w, i);
        } else if (d.freezeTicks === 0) {
          moveEntity(w, i);
        }
      }

      if (!d.bossFight) {
        applyGravityFields(w);
        pullIntoHole(w);
      }

      for (let i = 0; i < st.capacity; i++) {
        if (st.alive[i] === 0) continue;
        if (st.kind[i] !== KIND_PROJECTILE) continue;
        d.trail.push(i, st.x[i], st.y[i]);
      }

      if (!d.bossFight) {
        updateCompression(w);
        checkCrush(w);
      }

      if (d.pulseTicks > 0) updatePulse(w);
      if (d.dashTicks > 0) tickDash(w);
      resolveDamage(w);
      applyHazards(w);
    }
  }

  if (!d.bossFight) {
    updateBossRing(w);
    if (!d.dead && !d.victory) {
      updateSpawns(w);
      checkModeEnd(w);
    }
  } else {
    tickBossFight(w);
  }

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
  h = mix32(h, d.sectorIndex);
  h = mix32(h, d.sectorTicks);
  h = mix32(h, d.sectorKills);
  h = mix32(h, d.overdriveQ);
  h = mix32(h, d.cash);
  h = mix32(h, d.bossRingQ);
  h = mix32(h, d.bossFightDamage);
  h = mix32(h, d.bossFightTicks);
  h = mix32(h, d.gravTicks);
  h = mix32(h, d.holeTicks);
  h = mix32(h, d.holeRadiusQ);
  h = mix32(h, d.synergyMask);
  h = mix32(h, w.wallInsetQ);
  h = mix32(h, w.accQ);
  h = mix32(h, w.obstacles.rectCount);
  h = mix32(h, w.obstacles.hazardCount);
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    h = mix32(h, st.x[i]);
    h = mix32(h, st.y[i]);
    h = mix32(h, st.angle[i]);
    h = mix32(h, st.hp[i]);
    h = mix32(h, st.aiState[i]);
  }
  w.hash = h;

  w.tick++;
}

function updateBossRing(w: World): void {
  const d = w.run;
  const st = w.store;

  if (d.bossRingQ <= 0) return;

  d.bossRingQ += BOSS5_RING_SPEED_Q;
  if (d.bossRingQ > BOSS5_RING_MAX_Q) {
    d.bossRingQ = 0;
    return;
  }

  const p = w.playerIndex;
  if (p < 0 || !st.isAlive(p)) return;
  if (d.dashTicks !== 0 || d.invulnTicks !== 0) return;

  const dx = st.x[p] - (w.arenaW >> 1);
  const dy = st.y[p] - (w.arenaH >> 1);
  const dist = Math.sqrt(dx * dx + dy * dy);
  const diff = dist - d.bossRingQ;

  if (diff > -RING_BAND_Q && diff < RING_BAND_Q) {
    st.hp[p] -= RING_DAMAGE_Q;
    st.flash[p] = 8;
    d.invulnTicks = 144;
    if (st.hp[p] <= 0) {
      st.hp[p] = 0;
      d.dead = true;
      d.deathTicks = 0;
      d.runOver = true;
      d.dashTicks = 0;
    }
  }
}

function updateHole(w: World): void {
  const d = w.run;

  if (!d.mods.blackHole) {
    d.holeTicks = 0;
    d.holeRadiusQ = 0;
    return;
  }

  if (d.holeTicks > 0) {
    d.holeTicks--;
    if (d.holeTicks === 0) d.holeCooldown = 240 + w.rng[6].nextInt(240);
    return;
  }

  if (d.holeCooldown > 0) {
    d.holeCooldown--;
    if (d.holeCooldown === 0) spawnHole(w);
    return;
  }

  spawnHole(w);
}

function spawnHole(w: World): void {
  const d = w.run;
  const rng = w.rng[6];

  d.holeX = rng.rangeQ(HOLE_MARGIN_X_Q, w.arenaW - HOLE_MARGIN_X_Q);
  d.holeY = rng.rangeQ(HOLE_MARGIN_Y_Q, w.arenaH - HOLE_MARGIN_Y_Q);
  d.holeRadiusQ = rng.rangeQ(HOLE_MIN_RADIUS_Q, HOLE_MAX_RADIUS_Q);
  d.holeTicks = 300 + rng.nextInt(240);
}

function applyGravityFields(w: World): void {
  const d = w.run;
  const st = w.store;

  if (d.gravTicks <= 0) return;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (i === w.playerIndex) continue;
    if (length(d.gravX - st.x[i], d.gravY - st.y[i]) > FIELD_RADIUS_Q) continue;

    st.vx[i] = Math.floor((st.vx[i] * 920) / 1024);
    st.vy[i] = Math.floor((st.vy[i] * 920) / 1024);
  }
}

function pullIntoHole(w: World): void {
  const d = w.run;
  if (d.holeTicks <= 0) return;

  const st = w.store;
  const pullR = Math.floor((d.holeRadiusQ * HOLE_PULL_FACTOR_Q) / 1024);

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.kind[i] !== KIND_PROJECTILE) continue;
    if (st.faction[i] === FACTION_PLAYER) continue;

    const dx = d.holeX - st.x[i];
    const dy = d.holeY - st.y[i];
    const dist = length(dx, dy);

    if (dist <= d.holeRadiusQ) {
      st.kill(i);
      d.cash += 5;
      continue;
    }
    if (dist > pullR) continue;

    normInto(pull, 0, dx, dy);
    st.vx[i] += Math.round(pull[0] * 3);
    st.vy[i] += Math.round(pull[1] * 3);
  }
}
