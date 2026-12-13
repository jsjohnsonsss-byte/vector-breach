import { fromInt } from '../math/Fx';

/**
 * Защитный отступ виртуального якоря от краёв арены: игрок должен иметь
 * минимум свободного хода для оттяжки, иначе управление у края «ломается».
 */
export const ANCHOR_TRAVEL_Q = fromInt(220);

/** Пиксели у физического края экрана, где касание не начинается (24 px). */
export const TOUCH_EDGE_GUARD_Q = fromInt(24);

/**
 * Смещает якорь внутрь арены, чтобы от него оставалось не менее
 * ANCHOR_TRAVEL_Q во все стороны. Пишет результат в out[0..1] (Q10).
 */
export function clampAnchor(
  xQ: number,
  yQ: number,
  arenaW: number,
  arenaH: number,
  out: Float64Array,
): void {
  const marginX = Math.min(ANCHOR_TRAVEL_Q, arenaW >> 1);
  const marginY = Math.min(ANCHOR_TRAVEL_Q, arenaH >> 1);

  out[0] = xQ < marginX ? marginX : xQ > arenaW - marginX ? arenaW - marginX : xQ;
  out[1] = yQ < marginY ? marginY : yQ > arenaH - marginY ? arenaH - marginY : yQ;
}
