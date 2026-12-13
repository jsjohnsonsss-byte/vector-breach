import { fromFloat, fromInt, mul } from '../math/Fx';
import { length, normInto } from '../math/VecFx';
import { wrapAngle, FACTION_ENEMY, KIND_SHARD } from '../core/EntityStore';
import { contentRegistry } from '../content/ContentRegistry';
import { spawnProjectile } from '../systems/ProjectileSystem';
import { damagePlayer } from '../systems/DamageSystem';
import {
  BLK_CHARGE,
  BLK_CHASE,
  BLK_GRAVITY,
  BLK_ORBIT,
  BLK_SHOT,
  BLK_SHIELD,
  BLK_SUMMON,
  BLK_TELEPORT,
} from './blocks/BlockTypes';
import type { World } from '../core/World';

const dir = new Float64Array(2);
const pull = new Float64Array(2);
const RAD_TO_Q10 = 368640 / (Math.PI * 2);
const GRAVITY_BASE_Q = fromInt(160);

/**
 * Блочный ИИ. Враг последовательно проходит свои блоки: каждый блок
 * живёт `dur` тиков, затем управление переходит к следующему.
 * Всё детерминировано: никаких обращений к Math.random.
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
  if (bi >= def.blocks.length) {
    bi = 0;
    st.blockIdx[i] = 0;
  }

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
      const half = total >> 1;
      if (elapsed < half) {
        st.vx[i] = 0;
        st.vy[i] = 0;
        if (over) {
          normInto(dir, 0, dx, dy);
          st.aimDX[i] = dir[0];
          st.aimDY[i] = dir[1];
        }
      } else {
        const sp = fromFloat((blk.power * 3) / 120);
        st.vx[i] = mul(st.aimDX[i], sp);
        st.vy[i] = mul(st.aimDY[i], sp);
      }
      break;
    }

    case BLK_SHOT: {
      st.vx[i] = mul(st.vx[i], 900);
      st.vy[i] = mul(st.vy[i], 900);

      const period = Math.max(20, Math.floor(total / 2));
      if (over && elapsed % period === 0) {
        normInto(dir, 0, dx, dy);
        const n = Math.max(1, blk.count);
        const sp = fromFloat(blk.power / 120);

        for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * 200;
          const vx = dir[0] - mul(dir[1], off);
          const vy = dir[1] + mul(dir[0], off);
          normInto(pull, 0, vx, vy);
          spawnProjectile(
            w,
            st.x[i] + mul(pull[0], st.radius[i]),
            st.y[i] + mul(pull[1], st.radius[i]),
            pull[0],
            pull[1],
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
      const radiusQ = fromInt(blk.power);
      const nx = dist === 0 ? 1024 : Math.floor((dx * 1024) / dist);
      const ny = dist === 0 ? 0 : Math.floor((dy * 1024) / dist);

      // Тангенциальное движение по орбите.
      const tx = -ny;
      const ty = nx;
      const radial = dist - radiusQ;
      const sp = fromFloat(220 / 120);

      st.vx[i] = mul(tx, sp) + Math.floor((nx * radial) / 4096);
      st.vy[i] = mul(ty, sp) + Math.floor((ny * radial) / 4096);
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
      // Отталкивает игрока при касании щита.
      if (over && dist <= st.radius[i] + fromInt(40)) {
        st.vx[i] = mul(dir[0], -fromFloat(0.6));
        st.vy[i] = mul(dir[1], -fromFloat(0.6));
      }
      break;
    }

    case BLK_TELEPORT: {
      st.vx[i] = 0;
      st.vy[i] = 0;
      const period = Math.max(40, total);
      if (over && elapsed > 10 && elapsed % period === 0) {
        const ang = w.rng[1].nextFloat01() * Math.PI * 2;
        const r = fromInt(blk.power);
        st.x[i] = Math.max(
          st.radius[i],
          Math.min(w.arenaW - st.radius[i], st.x[player] + Math.round(Math.cos(ang) * r)),
        );
        st.y[i] = Math.max(
          st.radius[i],
          Math.min(w.arenaH - st.radius[i], st.y[player] + Math.round(Math.sin(ang) * r)),
        );
        st.flash[i] = 6;
      }
      break;
    }

    case BLK_SUMMON: {
      st.vx[i] = 0;
      st.vy[i] = 0;
      if (elapsed === 1) {
        const n = Math.max(1, blk.count);
        for (let k = 0; k < n; k++) {
          const ang = (k / n) * Math.PI * 2;
          const sx = st.x[i] + Math.round(Math.cos(ang) * fromInt(70));
          const sy = st.y[i] + Math.round(Math.sin(ang) * fromInt(70));
          const idx = st.spawn(KIND_SHARD, FACTION_ENEMY, sx, sy, fromInt(18), fromInt(100));
          if (idx >= 0) {
            st.sides[idx] = 3;
            st.spin[idx] = 420;
            st.dmg[idx] = 1;
          }
        }
      }
      break;
    }

    case BLK_GRAVITY: {
      st.vx[i] = 0;
      st.vy[i] = 0;
      if (!over) break;

      const radiusQ = fromInt(blk.power);
      if (dist > radiusQ || dist === 0) break;

      normInto(pull, 0, -dx, -dy);
      const px = st.x[player] + Math.round(mul(pull[0], GRAVITY_BASE_Q));
      const py = st.y[player] + Math.round(mul(pull[1], GRAVITY_BASE_Q));

      st.x[player] = Math.max(
        st.radius[player],
        Math.min(w.arenaW - st.radius[player], px),
      );
      st.y[player] = Math.max(
        st.radius[player],
        Math.min(w.arenaH - st.radius[player], py),
      );
      break;
    }

    default: {
      st.vx[i] = 0;
      st.vy[i] = 0;
      break;
    }
  }

  // Ближний контакт: разовый урон с неуязвимостью.
  if (over && blk.type !== BLK_SHIELD && dist <= st.radius[i] + st.radius[player]) {
    if (w.run.invulnTicks === 0 && w.run.dashTicks === 0) damagePlayer(w);
  }

  if (over && (st.aimDX[i] !== 0 || st.aimDY[i] !== 0) && blk.type !== BLK_SHOT) {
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
