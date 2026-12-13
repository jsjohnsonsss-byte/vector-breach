import { FACTION_ENEMY, KIND_PRISM, KIND_SHARD } from '../core/EntityStore';
import { updateShard } from '../ai/archetypes/Shard';
import { updatePrism } from '../ai/archetypes/Prism';
import type { World } from '../core/World';

/**
 * Единая точка обновления ИИ. Архетип выбирается по виду сущности;
 * новые враги добавляются одной веткой switch.
 */
export function updateAi(w: World): void {
  const st = w.store;
  const player = w.playerIndex;
  if (player < 0) return;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;

    switch (st.kind[i]) {
      case KIND_SHARD:
        updateShard(w, i, player);
        break;
      case KIND_PRISM:
        updatePrism(w, i, player);
        break;
      default:
        st.vx[i] = 0;
        st.vy[i] = 0;
        break;
    }
  }
}
