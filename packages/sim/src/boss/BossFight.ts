import { fromFloat, fromInt, mul } from '../math/Fx';
import { normInto } from '../math/VecFx';
import { FACTION_ENEMY, KIND_BOSS, KIND_SHARD } from '../core/EntityStore';
import { BOSS_FIGHT_TICKS } from '../core/RunState';
import { recompute } from '../cards/CardSystem';
import { recomputeBonuses } from '../boosts/Boosts';
import { spawnProjectile } from '../systems/ProjectileSystem';
import { spawnShard } from '../systems/SpawnSystem';
import { generateObstacles } from '../levels/LevelGen';
import type { World } from '../core/World';

export const CLAN_BOSS_RADIUS = 70;
export const CLAN_BOSS_HP = 30000;
export const CLAN_BOSS_SPIN = 90;

const SPREAD_PERIOD = 240;
const RADIAL_PERIOD = 360;
const SUMMON_PERIOD = 720;
const MAX_SUMMONS = 4;
const WARMUP_TICKS = 150;
const RADIAL = 8;

const dir = new Float64Array(2);
const spread = new Float64Array(2);

function clanBossRemaining(): number {
  try {
    const raw = localStorage.getItem('vb.clan.v1');
    if (raw === null) return -1;

    const parsed = JSON.parse(raw) as { boss?: { hp?: unknown } };
    const hp = parsed.boss === undefined ? null : parsed.boss.hp;

    if (typeof hp !== 'number' || !Number.isFinite(hp) || hp <= 0) return -1;
    return Math.round(hp);
  } catch {
    return -1;
  }
}

function countShards(w: World): number {
  const st = w.store;
  let n = 0;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.kind[i] === KIND_SHARD) n++;
  }

  return n;
}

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

  const remaining = clanBossRemaining();
  const hp = remaining > 0 ? remaining : CLAN_BOSS_HP;

  const idx = st.spawn(
    KIND_BOSS,
    FACTION_ENEMY,
    w.arenaW >> 1,
    Math.floor(w.arenaH * 0.3),
    fromInt(CLAN_BOSS_RADIUS),
    fromInt(hp),
  );

  if (idx >= 0) {
    st.sides[idx] = 6;
    st.spin[idx] = CLAN_BOSS_SPIN;
    st.aiTimer[idx] = WARMUP_TICKS;
  }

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
  const bx = st.x[boss];
  const by = st.y[boss];
  const br = st.radius[boss];

  if (p >= 0 && st.isAlive(p)) {
    normInto(dir, 0, st.x[p] - bx, st.y[p] - by);
    st.aimDX[boss] = dir[0];
    st.aimDY[boss] = dir[1];
    st.vx[boss] = mul(dir[0], fromFloat(0.9));
    st.vy[boss] = mul(dir[1], fromFloat(0.9));
  } else {
    st.vx[boss] = 0;
    st.vy[boss] = 0;
  }

  if (st.aiTimer[boss] > 0) st.aiTimer[boss]--;

  const warm = w.tick > WARMUP_TICKS;

  // Веер из пяти сгустков строго из центра босса.
  if (warm && w.tick % SPREAD_PERIOD === 30 && p >= 0 && st.isAlive(p)) {
    normInto(dir, 0, st.x[p] - bx, st.y[p] - by);

    for (let k = -2; k <= 2; k++) {
      spread[0] = dir[0] - mul(dir[1], k * 190);
      spread[1] = dir[1] + mul(dir[0], k * 190);
      normInto(spread, 0, spread[0], spread[1]);

      spawnProjectile(
        w,
        bx + mul(spread[0], br + fromInt(6)),
        by + mul(spread[1], br + fromInt(6)),
        spread[0],
        spread[1],
        fromFloat(620 / 120),
        fromInt(1),
        FACTION_ENEMY,
        300,
      );
    }

    d.bossFightAbility = 2;
    d.bossFightAbilityTimer = 40;
  }

  // Круговой залп из босса.
  if (warm && w.tick % RADIAL_PERIOD === 30) {
    for (let k = 0; k < RADIAL; k++) {
      const a = (k / RADIAL) * Math.PI * 2;
      const ax = Math.round(Math.cos(a) * 1024);
      const ay = Math.round(Math.sin(a) * 1024);

      spawnProjectile(
        w,
        bx,
        by,
        ax,
        ay,
        fromFloat(500 / 120),
        fromInt(1),
        FACTION_ENEMY,
        300,
      );
    }

    d.bossFightAbility = 1;
    d.bossFightAbilityTimer = 40;
  }

  // Подкрепление вокруг босса.
  if (warm && w.tick % SUMMON_PERIOD === 120 && countShards(w) < MAX_SUMMONS) {
    for (let k = 0; k < 3; k++) {
      if (countShards(w) >= MAX_SUMMONS) break;

      const a = (k / 3) * Math.PI * 2 + w.tick * 0.01;
      const sx = bx + Math.round(Math.cos(a) * fromInt(170));
      const sy = by + Math.round(Math.sin(a) * fromInt(170));

      const idx = spawnShard(w);
      if (idx < 0) continue;

      st.x[idx] = sx;
      st.y[idx] = sy;
      st.dmg[idx] = 1;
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
  let bossAlive = false;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.kind[i] === KIND_BOSS) bossAlive = true;
  }

  if (!bossAlive || d.dead) d.bossFightOver = true;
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
