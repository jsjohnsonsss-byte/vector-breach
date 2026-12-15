import { fromFloat, fromInt, mul } from '../math/Fx';
import { length, normInto } from '../math/VecFx';
import { FACTION_ENEMY, KIND_SHARD, wrapAngle } from '../core/EntityStore';
import { contentRegistry } from '../content/ContentRegistry';
import { spawnProjectile } from '../systems/ProjectileSystem';
import { damagePlayer } from '../systems/DamageSystem';
import {
  BLK_CHARGE, BLK_CHASE, BLK_GRAVITY, BLK_ORBIT,
  BLK_SHOT, BLK_SHIELD, BLK_SUMMON, BLK_TELEPORT,
} from './blocks/BlockTypes';
import type { World } from '../core/World';

const dir = new Float64Array(2);
const RAD_TO_Q10 = 368640 / (Math.PI * 2);
const Q = 1024;

/** Гравитация: сила притяжения и максимальный сдвиг игрока за тик. */
const GRAV_PULL_Q = fromFloat(2.2);
const GRAV_MAX_SHIFT_Q = fromFloat(7);

/** Отталкивание щитом: сила и перезарядка касания. */
const SHIELD_PUSH_Q = fromFloat(14);
const SHIELD_COOLDOWN_TICKS = 40;

/** Телепорт: минимальная дистанция от игрока, чтобы не появляться вплотную. */
const TP_MIN_FROM_PLAYER_Q = fromInt(120);
const TP_MAX_FROM_PLAYER_Q = fromInt(320);
const TP_COOLDOWN_TICKS = 120;

/** Призыв: лимит одновременных осколков. */
const SUMMON_LIMIT = 3;

function countShards(w: World): number {
  const st = w.store;
  let n = 0;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.kind[i] === KIND_SHARD) n++;
  }
  return n;
}

/**
 * Блочный ИИ. Блок живёт `dur` тиков, затем управление переходит к
 * следующему. Скорость задаётся один раз и не накапливается; у каждого
 * блока свой внутренний кулдаун, поэтому эффекты не бьют каждый тик.
 */
export function updateBlockAi(w: World, i: number, player: number): void {
  const st = w.store;
  const def = contentRegistry.npcAt(st.defIndex[i]);

  if (def === null || def.blocks.length === 0) {
    st.vx[i] = 0;
    st.vy[i] = 0;
    return;
  }

  let bi = st.blockIdx[i];
  if (bi >= def.blocks.length) bi = 0;

  const blk = def.blocks[bi];
  const total = Math.max(10, blk.dur);

  if (st.blockTimer[i] <= 0) st.blockTimer[i] = total;

  const elapsed = total - st.blockTimer[i];
  const over = player >= 0 && st.isAlive(player);

  const dx = over ? st.x[player] - st.x[i] : 0;
  const dy = over ? st.y[player] - st.y[i] : 0;
  const dist = over ? length(dx, dy) : 0;

  switch (blk.type) {
    case BLK_CHASE: {
      if (!over) {
        st.vx[i] = 0;
        st.vy[i] = 0;
        break;
      }
      normInto(dir, 0, dx, dy);
      const sp = fromFloat(blk.power / 120);
      st.vx[i] = mul(dir[0], sp);
      st.vy[i] = mul(dir[1], sp);
      break;
    }

    case BLK_CHARGE: {
      const windup = Math.min(45, total >> 1);

      if (elapsed < windup) {
        // Телеграф: замирает и фиксирует линию удара.
        st.vx[i] = 0;
        st.vy[i] = 0;
        if (over) {
          normInto(dir, 0, dx, dy);
          st.aimDX[i] = dir[0];
          st.aimDY[i] = dir[1];
        }
        break;
      }

      if (elapsed === windup && over) {
        // Толчок один раз: дальше скорость постоянная.
        const sp = fromFloat((blk.power * 2) / 120);
        st.vx[i] = mul(st.aimDX[i], sp);
        st.vy[i] = mul(st.aimDY[i], sp);
      }

      if (st.vx[i] === 0 && st.vy[i] === 0 && over) {
        const sp = fromFloat((blk.power * 2) / 120);
        st.vx[i] = mul(st.aimDX[i], sp);
        st.vy[i] = mul(st.aimDY[i], sp);
      }
      break;
    }

    case BLK_SHOT: {
      st.vx[i] = mul(st.vx[i], 940);
      st.vy[i] = mul(st.vy[i], 940);

      const period = Math.max(24, Math.floor(total / 2));
      if (over && elapsed % period === 0) {
        normInto(dir, 0, dx, dy);
        const n = Math.max(1, blk.count);
        const sp = fromFloat(blk.power / 120);

        for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * 190;
          const vx = dir[0] - mul(dir[1], off);
          const vy = dir[1] + mul(dir[0], off);
          normInto(dir, 0, vx, vy);

          spawnProjectile(
            w,
            st.x[i] + mul(dir[0], st.radius[i]),
            st.y[i] + mul(dir[1], st.radius[i]),
            dir[0],
            dir[1],
            sp,
            fromInt(1),
            FACTION_ENEMY,
            300,
          );
        }
      }
      break;
    }

    case BLK_ORBIT: {
      if (!over) {
        st.vx[i] = 0;
        st.vy[i] = 0;
        break;
      }

      const want = fromInt(blk.power);
      const nx = dist === 0 ? Q : Math.floor((dx * Q) / dist);
      const ny = dist === 0 ? 0 : Math.floor((dy * Q) / dist);

      // Тангенс по кругу плюс мягкая коррекция радиуса.
      const tx = -ny;
      const ty = nx;
      const sp = fromFloat(210 / 120);
      const radial = Math.max(-24, Math.min(24, (dist - want) >> 6));

      st.vx[i] = mul(tx, sp) + Math.floor((nx * radial) / 8);
      st.vy[i] = mul(ty, sp) + Math.floor((ny * radial) / 8);
      break;
    }

    case BLK_SHIELD: {
      st.vx[i] = 0;
      st.vy[i] = 0;

      if (over) {
        normInto(dir, 0, dx, dy);
        st.aimDX[i] = dir[0];
        st.aimDY[i] = dir[1];
      }

      // Отталкивание с кулдауном, чтобы не отбрасывать каждый тик.
      if (over && dist <= st.radius[i] + fromInt(46) && st.aiTimer[i] === 0) {
        st.aiTimer[i] = SHIELD_COOLDOWN_TICKS;

        normInto(dir, 0, st.x[player] - st.x[i], st.y[player] - st.y[i]);
        st.x[player] = Math.max(
          st.radius[player],
          st.x[player] + mul(dir[0], SHIELD_PUSH_Q),
        );
        st.y[player] = Math.max(
          st.radius[player],
          st.y[player] + mul(dir[1], SHIELD_PUSH_Q),
        );
        st.flash[i] = 5;
      }
      break;
    }

    case BLK_TELEPORT: {
      st.vx[i] = 0;
      st.vy[i] = 0;

      if (!over) break;

      if (st.aiTimer[i] > 0) {
        st.aiTimer[i]--;
        break;
      }

      const period = Math.max(70, total);
      if (elapsed % period !== 0) break;

      st.aiTimer[i] = TP_COOLDOWN_TICKS;

      const ang = w.rng[1].nextFloat01() * Math.PI * 2;
      const r = TP_MIN_FROM_PLAYER_Q + w.rng[1].rangeQ(0, TP_MAX_FROM_PLAYER_Q - TP_MIN_FROM_PLAYER_Q);

      const nx = st.x[player] + Math.round(Math.cos(ang) * r);
      const ny = st.y[player] + Math.round(Math.sin(ang) * r);

      st.x[i] = Math.max(st.radius[i], Math.min(w.arenaW - st.radius[i], nx));
      st.y[i] = Math.max(st.radius[i], Math.min(w.arenaH - st.radius[i], ny));
      st.flash[i] = 6;
      break;
    }

    case BLK_SUMMON: {
      st.vx[i] = 0;
      st.vy[i] = 0;

      if (elapsed !== 1) break;
      if (countShards(w) >= SUMMON_LIMIT) break;

      const n = Math.max(1, blk.count);
      for (let k = 0; k < n; k++) {
        if (countShards(w) >= SUMMON_LIMIT) break;

        const ang = (k / n) * Math.PI * 2 + w.tick * 0.01;
        const sx = st.x[i] + Math.round(Math.cos(ang) * fromInt(72));
        const sy = st.y[i] + Math.round(Math.sin(ang) * fromInt(72));

        const idx = st.spawn(KIND_SHARD, FACTION_ENEMY, sx, sy, fromInt(18), fromInt(100));
        if (idx < 0) continue;

        st.sides[idx] = 3;
        st.spin[idx] = 420;
        st.dmg[idx] = 1;
      }
      break;
    }

    case BLK_GRAVITY: {
      st.vx[i] = 0;
      st.vy[i] = 0;

      if (!over) break;

      const radiusQ = fromInt(blk.power);
      if (dist > radiusQ || dist === 0) break;

      // Тянет к себе ограниченным шагом: не телепортирует и не дёргает.
      normInto(dir, 0, -dx, -dy);
      const shiftX = mul(dir[0], GRAV_PULL_Q);
      const shiftY = mul(dir[1], GRAV_PULL_Q);

      const cappedX = Math.max(-GRAV_MAX_SHIFT_Q, Math.min(GRAV_MAX_SHIFT_Q, shiftX));
      const cappedY = Math.max(-GRAV_MAX_SHIFT_Q, Math.min(GRAV_MAX_SHIFT_Q, shiftY));

      st.x[player] = Math.max(
        st.radius[player],
        Math.min(w.arenaW - st.radius[player], st.x[player] + cappedX),
      );
      st.y[player] = Math.max(
        st.radius[player],
        Math.min(w.arenaH - st.radius[player], st.y[player] + cappedY),
      );
      break;
    }

    default: {
      st.vx[i] = 0;
      st.vy[i] = 0;
      break;
    }
  }

  // Контактный урон: только если игрок не в рывке и не в неуязвимости.
  if (over && blk.type !== BLK_SHIELD && dist <= st.radius[i] + st.radius[player]) {
    if (w.run.invulnTicks === 0 && w.run.dashTicks === 0) damagePlayer(w);
  }

  // Поворот: смотрит на цель либо вращается.
  if (over && (st.aimDX[i] !== 0 || st.aimDY[i] !== 0)) {
    st.angle[i] = wrapAngle(Math.round(Math.atan2(st.aimDY[i], st.aimDX[i]) * RAD_TO_Q10));
  } else {
    st.angle[i] = wrapAngle(st.angle[i] + st.spin[i]);
  }

  st.blockTimer[i]--;
  if (st.blockTimer[i] <= 0) {
    st.blockIdx[i] = (bi + 1) % def.blocks.length;
    st.blockTimer[i] = 0;
  }
}
