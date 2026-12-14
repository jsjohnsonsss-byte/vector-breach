import {
  FACTION_ENEMY,
  KIND_BASTION,
  KIND_BOSS,
  KIND_NPC,
  KIND_PRISM,
  KIND_PROJECTILE,
  KIND_SHARD,
  KIND_SINGULARITY,
  KIND_WEAVER,
} from '../core/EntityStore';
import { updateShard } from '../ai/archetypes/Shard';
import { updatePrism } from '../ai/archetypes/Prism';
import { updateBastion } from '../ai/archetypes/Bastion';
import { updateSingularity } from '../ai/archetypes/Singularity';
import { updateWeaver } from '../ai/archetypes/Weaver';
import { updateBossGuard } from '../ai/archetypes/BossGuard';
import { updateBlockAi } from '../ai/BlockAI';
import type { World } from '../core/World';

/**
 * Единая точка обновления ИИ. В бою с клановым боссом архетип сектора
 * не вызывается: иначе он ставит своё кольцо и дублирует способности.
 */
export function updateAi(w: World): void {
  const st = w.store;
  const player = w.playerIndex;
  if (player < 0) return;

  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 0) continue;
    if (st.faction[i] !== FACTION_ENEMY) continue;
    if (st.kind[i] === KIND_PROJECTILE) continue;

    if (st.kind[i] === KIND_BOSS && w.run.bossFight) continue;

    switch (st.kind[i]) {
      case KIND_SHARD:
        updateShard(w, i, player);
        break;
      case KIND_PRISM:
        updatePrism(w, i, player);
        break;
      case KIND_BASTION:
        updateBastion(w, i, player);
        break;
      case KIND_SINGULARITY:
        updateSingularity(w, i);
        break;
      case KIND_WEAVER:
        updateWeaver(w, i);
        break;
      case KIND_BOSS:
        updateBossGuard(w, i, player);
        break;
      case KIND_NPC:
        updateBlockAi(w, i, player);
        break;
      default:
        st.vx[i] = 0;
        st.vy[i] = 0;
        break;
    }
  }
}
