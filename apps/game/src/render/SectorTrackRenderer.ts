import type { World } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import { fillSegment } from './NeonStroke';

const SEGMENTS = 10;
const GAP = 6;
const BAR_H = 4;
const TOP_Y = 46;

/**
 * Десятисегментная шкала прогресса забега над ареной (Глава 3.1):
 * пройденные сектора закрашены цианом, текущий заполняется по цели,
 * будущие — тусклый контур.
 */
export class SectorTrackRenderer {
  draw(world: World, glow: Batch, core: Batch, cssW: number, pulse: number): void {
    const d = world.run;

    const trackW = Math.min(cssW * 0.72, 320);
    const segW = (trackW - GAP * (SEGMENTS - 1)) / SEGMENTS;
    const x0 = (cssW - trackW) / 2;
    const y = TOP_Y;

    const current = (d.sectorIndex - 1) % SEGMENTS;
    const progress =
      d.sectorTargetKills > 0
        ? Math.min(1, d.sectorKills / d.sectorTargetKills)
        : 1;

    for (let i = 0; i < SEGMENTS; i++) {
      const sx = x0 + i * (segW + GAP);

      if (i < current) {
        // Пройденный сектор.
        fillSegment(core, sx, y, sx + segW, y, BAR_H, 0.4, 1.0, 1.0, 0.95);
        fillSegment(glow, sx, y, sx + segW, y, BAR_H * 2.4, 0.0, 0.95, 1.0, 0.3);
        continue;
      }

      if (i === current) {
        // Текущий: тусклая основа + заполнение по цели сектора.
        fillSegment(core, sx, y, sx + segW, y, BAR_H, 0.2, 0.45, 0.5, 0.35);
        const filled = segW * progress;
        if (filled > 1) {
          const blink = 0.55 + 0.4 * pulse;
          fillSegment(core, sx, y, sx + filled, y, BAR_H, 0.0, 0.95, 1.0, blink);
          fillSegment(glow, sx, y, sx + filled, y, BAR_H * 2.6, 0.0, 0.95, 1.0, 0.35);
        }
        continue;
      }

      // Будущий сектор.
      fillSegment(core, sx, y, sx + segW, y, BAR_H, 0.2, 0.28, 0.32, 0.28);
    }
  }
}
