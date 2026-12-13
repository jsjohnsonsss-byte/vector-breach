import { fromFloat, fromInt, mul } from '../math/Fx';
import { normInto } from '../math/VecFx';
import { FACTION_ENEMY, KIND_BOSS, KIND_SHARD } from '../core/EntityStore';
import { BOSS_FIGHT_TICKS } from '../core/RunState';
import { recompute } from '../cards/CardSystem';
import { recomputeBonuses } from '../boosts/Boosts';
import { spawnProjectile } from '../systems/ProjectileSystem';
import { generateObstacles } from '../levels/LevelGen';
import type { World } from '../core/World';

export const CLAN_BOSS_RADIUS = 70;
export const CLAN_BOSS_HP = 30000;
export const CLAN_BOSS_SPIN = 90;

const RING_PERIOD = 360;
const SPREAD_PERIOD = 240;
const SUMMON_PERIOD = 720;
const MAX_SUMMONS = 4;
/** Задержка первой атаки: босс не бьёт сразу на старте. */
const WARMUP_TICKS = 150;

const dir = new Float64Array(2);
const spread = new Float64Array(2);

export function startBossFight(w: World): void {
  const st = w.store;
  st.clear();
  w.playerIndex = -1;
  w.wallInsetQ = 0;
  w.accQ = 0;
  w.timeScaleQ = 1024;
  w.commands.clear();
  w.wallFlash.fill(0);

  const d = w.run;
  d.dead = false;
  d.deathTicks = 0;
  d.runOver = false;
  d.restartRequested = false;
  d.charges = 3;
  d.maxCharges = 3;
  d.rechargeTicks = 0;
  d.dashTicks = 0;
  d.dashBounces = 0;
  d.invulnTicks = 0;
  d.pulseTicks = 0;
  d.pulseCooldown = 0;
  d.hitStopTicks = 0;
  d.arcTicks = 0;
  d.arcCount = 0;
  d.kills = 0;
  d.score = 0;
  d.cash = 0;
  d.overdriveQ = 1024;
  d.bestOverdriveQ = 1024;
  d.overdriveIdleTicks = 0;
  d.cardLevels.fill(0);
  d.cardCount = 0;
  d.synergyMask = 0;
  d.offerCount = 0;
  d.pendingCardPick = false;
  d.pendingTerminal = false;
  d.gravTicks = 0;
  d.holeTicks = 0;
  d.holeRadiusQ = 0;
  d.freezeTicks = 0;
  d.bossSpawned = false;
  d.bossRingQ = 0;
  d.trail.clear();
  d.dragActive = false;
  d.aiming = false;
  d.pathCount = 0;
  d.focusTicks = 0;

  d.bossFight = true;
  d.bossFightOver = false;
  d.bossFightTicks = BOSS_FIGHT_TICKS;
  d.bossFightDamage = 0;
  d.bossFightAbility = 0;
  d.bossFightAbilityTimer = 0;

  recompute(w);
  recomputeBonuses(w);

  w.spawnPlayer();

  const idx = st.spawn(
    KIND_BOSS,
    FACTION_ENEMY,
    w.arenaW >> 1,
    Math.floor(w.arenaH * 0.3),
    fromInt(CLAN_BOSS_RADIUS),
    CLAN_BOSS_HP,
  );

  if (idx >= 0) {
    st.sides[idx] = 6;
    st.spin[idx] = CLAN_BOSS_SPIN;
    st.aiTimer[idx] = WARMUP_TICKS;
  }

  // Ловушки и барьеры зависят от сложности — та же арена, что в забеге.
  generateObstacles(w);
}

export function updateBossFight(w: World): void {
  const st = w.store;
  const d = w.run;
  if (!d.bossFight || d.bossFightOver) return;

  let boss = -1;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.kind[i] === KIND_BOSS) {
      boss = i;
      break;
    }
  }
  if (boss < 0) return;

  const p = w.playerIndex;

  if (p >= 0 && st.isAlive(p)) {
    normInto(dir, 0, st.x[p] - st.x[boss], st.y[p] - st.y[boss]);
    st.aimDX[boss] = dir[0];
    st.aimDY[boss] = dir[1];
    st.vx[boss] = mul(dir[0], fromFloat(0.9));
    st.vy[boss] = mul(dir[1], fromFloat(0.9));
  } else {
    st.vx[boss] = 0;
    st.vy[boss] = 0;
  }

  if (st.aiTimer[boss] > 0) st.aiTimer[boss]--;

  // Атаки начинаются после прогрева и с фазовым сдвигом.
  const warm = w.tick > WARMUP_TICKS;

  if (warm && w.tick % RING_PERIOD === 30) {
    d.bossFightAbility = 1;
    d.bossFightAbilityTimer = 60;
  }

  if (warm && w.tick % SPREAD_PERIOD === 30 && p >= 0 && st.isAlive(p)) {
    normInto(dir, 0, st.x[p] - st.x[boss], st.y[p] - st.y[boss]);
    for (let k = -2; k <= 2; k++) {
      spread[0] = dir[0] - mul(dir[1], k * 190);
      spread[1] = dir[1] + mul(dir[0], k * 190);
      normInto(spread, 0, spread[0], spread[1]);
      spawnProjectile(
        w,
        st.x[boss] + mul(spread[0], st.radius[boss]),
        st.y[boss] + mul(spread[1], st.radius[boss]),
        spread[0],
        spread[1],
        fromFloat(620 / 120),
        fromInt(1),
        FACTION_ENEMY,
        300,
      );
    }
  }

  if (warm && w.tick % SUMMON_PERIOD === 120) {
    let count = 0;
    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 1 && st.kind[i] === KIND_SHARD) count++;
    }
    if (count < MAX_SUMMONS) {
      const sx = st.x[boss] + Math.round(Math.cos(w.tick * 0.01) * 180);
      const sy = st.y[boss] + Math.round(Math.sin(w.tick * 0.01) * 180);
      const idx = st.spawn(KIND_SHARD, FACTION_ENEMY, sx, sy, fromInt(18), fromInt(100));
      if (idx >= 0) {
        st.sides[idx] = 3;
        st.spin[idx] = 420;
        st.dmg[idx] = 1;
      }
    }
  }

  if (d.bossFightAbilityTimer > 0) d.bossFightAbilityTimer--;
  else d.bossFightAbility = 0;
}

export function tickBossFight(w: World): void {
  const d = w.run;
  if (!d.bossFight || d.bossFightOver) return;

  if (d.bossFightTicks > 0) d.bossFightTicks--;
  if (d.bossFightTicks <= 0) {
    d.bossFightTicks = 0;
    d.bossFightOver = true;
    return;
  }

  const st = w.store;
  let bossHp = -1;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.kind[i] === KIND_BOSS) bossHp = st.hp[i];
  }

  if (bossHp <= 0 || d.dead) d.bossFightOver = true;
}

export function endBossFight(w: World): void {
  const d = w.run;
  d.bossFight = false;
  d.bossFightOver = false;
  d.bossFightTicks = 0;
  d.bossFightAbility = 0;
  d.bossFightAbilityTimer = 0;
  d.dead = false;
  d.runOver = false;
  d.dragActive = false;
  d.aiming = false;
  d.pathCount = 0;
  w.store.clear();
  w.wallInsetQ = 0;
  w.commands.clear();
  w.obstacles.clear();
  w.wallFlash.fill(0);
}
