import { KIND_SHARD } from '../core/EntityStore';
import { updateShard } from '../ai/archetypes/Shard';
import type { World } from '../core/World';

/**
 * Единая точка обновления ИИ. Архетип выбирается по виду сущности;
 * новые враги добавляются одной строкой в switch.
 */
export function updateAi(w: World): void {
  const st = w.store;
  const player = w.playerIndex;
  if (player < 0) return;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== 2) continue;

    switch (st.kind[i]) {
      case KIND_SHARD:
        updateShard(w, i, player);
        break;
      default:
        st.vx[i] = 0;
        st.vy[i] = 0;
        break;
    }
  }
}
