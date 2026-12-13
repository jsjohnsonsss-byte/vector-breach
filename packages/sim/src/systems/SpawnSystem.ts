import { fromInt } from '../math/Fx';
import {
  FACTION_ENEMY,
  KIND_SHARD,
} from '../core/EntityStore';
import type { World } from '../core/World';
import {
  SHARD_HP,
  SHARD_RADIUS,
} from '../ai/archetypes/Shard';

/** Не ближе 300 единиц от игрока (правило честного спавна). */
const MIN_DIST_FROM_PLAYER_Q = fromInt(300);
/** Отступ от стен для точки появления. */
const WALL_MARGIN_Q = fromInt(70);
/** Пауза между волнами, когда арена пуста. */
export const RESPAWN_TICKS = 90;

const SCRATCH = new Float64Array(2);

/**
 * Спавн по методу Пуассоновского диска: точка выбирается отбраковкой,
 * поэтому враг никогда не появляется вплотную к игроку. Использует
 * отдельный поток ГПСЧ (индекс 2), чтобы добавление карт не сдвигало
 * последовательность точек появления.
 */
export function spawnShard(w: World): number {
  const st = w.store;
  const player = w.playerIndex;
  const rng = w.rng[2];

  const minX = WALL_MARGIN_Q;
  const maxX = w.arenaW - WALL_MARGIN_Q;
  const minY = WALL_MARGIN_Q;
  const maxY = w.arenaH - WALL_MARGIN_Q;

  let x = (minX + maxX) >> 1;
  let y = (minY + maxY) >> 1;

  for (let attempt = 0; attempt < 32; attempt++) {
    const cx = rng.rangeQ(minX, maxX);
    const cy = rng.rangeQ(minY, maxY);

    if (player < 0 || !st.isAlive(player)) {
      x = cx;
      y = cy;
      break;
    }

    const dx = cx - st.x[player];
    const dy = cy - st.y[player];
    if (dx * dx + dy * dy >= MIN_DIST_FROM_PLAYER_Q * MIN_DIST_FROM_PLAYER_Q) {
      x = cx;
      y = cy;
      break;
    }
  }

  const idx = st.spawn(
    KIND_SHARD,
    FACTION_ENEMY,
    x,
    y,
    fromInt(SHARD_RADIUS),
    fromInt(SHARD_HP),
  );
  if (idx < 0) return -1;

  st.sides[idx] = 3;
  st.spin[idx] = 420;
  SCRATCH[0] = 0;
  SCRATCH[1] = 0;
  return idx;
}

/** Держит на арене одну волну: пусто → пауза → новый Осколок. */
export function updateSpawns(w: World): void {
  const st = w.store;
  let enemies = 0;
  for (let i = 0; i < st.capacity; i++) {
    if (st.alive[i] === 1 && st.faction[i] === FACTION_ENEMY) enemies++;
  }

  if (enemies > 0) return;

  if (w.run.spawnCooldownTicks > 0) {
    w.run.spawnCooldownTicks--;
    return;
  }

  spawnShard(w);
  w.run.spawnCooldownTicks = RESPAWN_TICKS;
}
