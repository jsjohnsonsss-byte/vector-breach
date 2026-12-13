import { fromInt } from '../../math/Fx';
import { length } from '../../math/VecFx';
import type { World } from '../../core/World';

/** Сингулярность: неподвижная аккреционная воронка. */
export const SINGULARITY_RADIUS = 30;
export const SINGULARITY_HP = 300;
/** Контакт с ядром снимает грань. */
export const SINGULARITY_CORE_Q = fromInt(34);

/** Воронка не двигается и медленно вращает диск. */
export function updateSingularity(w: World, i: number): void {
  const st = w.store;
  st.vx[i] = 0;
  st.vy[i] = 0;
  void length;
}
