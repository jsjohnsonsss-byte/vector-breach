/**
 * Состояние забега, не относящееся к отдельным сущностям: ввод, заряды,
 * активный рывок, предпросмотр траектории. Один объект на мир — память
 * не выделяется во время боя.
 */

/** Ёмкость буфера предпросмотра траектории (точек). */
export const PATH_CAP = 96;

export class RunState {
  // — Ввод —
  dragActive = false;
  aiming = false;
  /** 0 — «Рогатка» (тянем назад), 1 — «Указка» (ведём в сторону полёта). */
  mode = 0;
  anchorX = 0;
  anchorY = 0;
  pointerX = 0;
  pointerY = 0;
  focusTicks = 0;
  aimDistanceQ = 0;

  // — Рывок —
  charges = 3;
  maxCharges = 3;
  rechargeTicks = 0;
  dashTicks = 0;
  dashTotalTicks = 0;
  dashDX = 0;
  dashDY = 0;
  dashBounces = 0;
  lastDashBounces = 0;
  maxBounces = 2;
  dashCount = 0;

  // — Перегрев стен —
  lastSide = 0;
  sideStreak = 0;
  overheatTicks = 0;

  // — Предпросмотр траектории —
  readonly pathX = new Float64Array(PATH_CAP);
  readonly pathY = new Float64Array(PATH_CAP);
  pathCount = 0;
  pathBounces = 0;
}
