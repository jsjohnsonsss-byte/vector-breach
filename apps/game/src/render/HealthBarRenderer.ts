import type { World } from '@vb/sim';
import {
  KIND_BASTION,
  KIND_BOSS,
  KIND_PRISM,
  KIND_SINGULARITY,
  KIND_WEAVER,
  isCriticalForm,
} from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { fillSegment } from './NeonStroke';

const Q = 1024;

/**
 * Полоски здоровья врагов. Раньше единственным сигналом была яркая
 * вспышка, а у Бастиона со щитом не было вообще ничего — теперь видно,
 * сколько осталось и что удар вообще прошёл.
 */
export class HealthBarRenderer {
  constructor(private readonly proj: Projection) {}

  private colorFor(kind: number): [number, number, number] {
    switch (kind) {
      case KIND_BASTION:
        return [1.0, 0.47, 0.0];
      case KIND_PRISM:
        return [0.71, 0.29, 1.0];
      case KIND_SINGULARITY:
        return [0.54, 0.17, 1.0];
      case KIND_WEAVER:
        return [1.0, 0.0, 0.33];
      case KIND_BOSS:
        return [1.0, 0.47, 0.0];
      default:
        return [1.0, 0.0, 0.33];
    }
  }

  draw(world: World, fill: Batch, glow: Batch, core: Batch): void {
    const st = world.store;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (i === world.playerIndex) continue;

      const kind = st.kind[i];
      // Осколки гибнут с одного удара, снарядам полоска не нужна.
      if (kind < KIND_BASTION) continue;

      const maxHp = st.maxHp[i];
      if (maxHp <= 0) continue;

      const ratio = st.hp[i] <= 0 ? 0 : st.hp[i] / maxHp;
      if (ratio >= 1 && kind !== KIND_BOSS) continue;

      const px = this.proj.toScreenX(st.x[i]);
      const py = this.proj.toScreenY(st.y[i]);
      const r = (st.radius[i] / Q) * this.proj.scale;

      const w = Math.max(22, Math.min(76, r * 2));
      const y = py - r - 12;
      const x0 = px - w / 2;

      fillSegment(fill, x0, y, x0 + w, y, 5, 0.05, 0.06, 0.08, 0.85);

      const [cr, cg, cb] = this.colorFor(kind);
      const filled = w * ratio;
      if (filled > 1) {
        fillSegment(core, x0, y, x0 + filled, y, 3.4, cr, cg, cb, 0.95);
        fillSegment(glow, x0, y, x0 + filled, y, 9, cr, cg, cb, 0.3);
      }

      void isCriticalForm;
    }
  }
}
