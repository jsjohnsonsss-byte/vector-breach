import { ONE, clamp, fromFloat, fromInt, mul } from '../math/Fx';
import { length, normInto } from '../math/VecFx';
import {
  CMD_CANCEL,
  CMD_DRAG_BEGIN,
  CMD_DRAG_END,
  CMD_DRAG_MOVE,
  CMD_TAP,
} from '../core/Command';
import { PATH_CAP } from '../core/RunState';
import type { World } from '../core/World';
import { clampAnchor } from '../input/AnchorPolicy';
import { tracePath } from '../input/Trajectory';
import {
  DASH_DIST_FACTOR,
  DASH_MAX_DIST_Q,
  DASH_MIN_DIST_Q,
  tryDash,
} from './DashSystem';

/** Порог, после которого начинается прицеливание и замедление. */
export const AIM_THRESHOLD_Q = fromInt(35);
/** Возврат пальца ближе этого радиуса отменяет рывок. */
export const CANCEL_RADIUS_Q = fromInt(25);
/** Кольцо Фокуса: 2.5 секунды прицеливания. */
export const FOCUS_MAX_TICKS = 300;
/** Замедление до 15% от нормальной скорости мира. */
export const SLOW_SCALE_Q = fromFloat(0.15);

const aimDir = new Float64Array(2);
const anchor = new Float64Array(2);

function computeAim(w: World): number {
  const d = w.run;
  const dx = d.mode === 0 ? d.anchorX - d.pointerX : d.pointerX - d.anchorX;
  const dy = d.mode === 0 ? d.anchorY - d.pointerY : d.pointerY - d.anchorY;
  const len = length(dx, dy);
  normInto(aimDir, 0, dx, dy);
  return len;
}

function refreshAiming(w: World): void {
  const d = w.run;
  const len = length(d.pointerX - d.anchorX, d.pointerY - d.anchorY);

  if (d.aiming) {
    if (len < CANCEL_RADIUS_Q) {
      d.aiming = false;
      d.pathCount = 0;
    }
  } else if (len >= AIM_THRESHOLD_Q) {
    d.aiming = true;
    d.focusTicks = 0;
  }
}

export function updateInput(w: World): void {
  const d = w.run;
  const cmds = w.commands;

  for (let i = 0; i < cmds.size; i++) {
    if (cmds.tickOf(i) > w.tick) break;

    const kind = cmds.kindOf(i);
    const ax = cmds.axOf(i);
    const ay = cmds.ayOf(i);

    if (kind === CMD_DRAG_BEGIN) {
      clampAnchor(ax, ay, w.arenaW, w.arenaH, anchor);
      d.anchorX = anchor[0];
      d.anchorY = anchor[1];
      d.pointerX = anchor[0];
      d.pointerY = anchor[1];
      d.dragActive = true;
      d.aiming = false;
      d.focusTicks = 0;
      d.pathCount = 0;
    } else if (kind === CMD_DRAG_MOVE) {
      if (!d.dragActive) continue;
      d.pointerX = ax;
      d.pointerY = ay;
    } else if (kind === CMD_DRAG_END) {
      if (d.dragActive) {
        d.pointerX = ax;
        d.pointerY = ay;
        refreshAiming(w);
        if (d.aiming) {
          const len = computeAim(w);
          if (len > 0) tryDash(w, aimDir[0], aimDir[1], len);
        }
      }
      d.dragActive = false;
      d.aiming = false;
      d.pathCount = 0;
    } else if (kind === CMD_CANCEL) {
      d.dragActive = false;
      d.aiming = false;
      d.pathCount = 0;
    } else if (kind === CMD_TAP) {
      // Импульс-парирование подключается в S5.
    }
  }

  cmds.dropBefore(w.tick + 1);

  if (d.dragActive) {
    refreshAiming(w);

    if (d.aiming) {
      d.focusTicks++;
      if (d.focusTicks >= FOCUS_MAX_TICKS) {
        // Кольцо Фокуса обнулилось — принудительный сброс без рывка.
        d.dragActive = false;
        d.aiming = false;
        d.pathCount = 0;
      }
    }

    if (d.aiming && w.playerIndex >= 0) {
      const len = computeAim(w);
      const dist = clamp(
        mul(len, DASH_DIST_FACTOR),
        DASH_MIN_DIST_Q,
        DASH_MAX_DIST_Q,
      );
      d.aimDistanceQ = dist;

      const packed = tracePath(
        d.pathX,
        d.pathY,
        PATH_CAP,
        w.store.x[w.playerIndex],
        w.store.y[w.playerIndex],
        aimDir[0],
        aimDir[1],
        dist,
        w.arenaW,
        w.arenaH,
        w.store.radius[w.playerIndex],
        d.maxBounces,
      );

      d.pathCount = packed >> 8;
      d.pathBounces = packed & 0xff;
    }
  }

  w.timeScaleQ = d.aiming ? SLOW_SCALE_Q : ONE;
}
