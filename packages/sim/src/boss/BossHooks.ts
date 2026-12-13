import { recompute } from '../cards/CardSystem';
import { recomputeBonuses } from '../boosts/Boosts';
import type { World } from '../core/World';

export { recompute };

/** Безопасный пересчёт модификаторов: карты в бою с боссом пусты. */
export function recomputeSafe(w: World): void {
  recompute(w);
}

export function recomputeBonusesSafe(w: World): void {
  recomputeBonuses(w);
}
