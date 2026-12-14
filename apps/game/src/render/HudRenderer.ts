import type { World } from '@vb/sim';
import { PLAYER_MAX_HP } from '@vb/sim';
import type { Batch } from '../gl/Batch';
import type { Projection } from './Projection';
import { strokePolyline, fillSegment } from './NeonStroke';
import { getClanFx } from '../meta/clanFx';
import { hueToRgb } from '../meta/looks';

const Q = 1024;
const BAR_W = 56;
const BAR_H = 4;
const BAR_GAP = 3;

/**
 * Диегетический HUD: заряды рывка вокруг героя и полоска здоровья.
 * Активные заряды перекрашиваются надетым оформлением клана (hud).
 */
export class HudRenderer {
  private readonly node = new Float64Array(8);

  constructor(private readonly proj: Projection) {}

  drawCharges(world: World, glow: Batch, pulse: number): void {
    const st = world.store;
    const d = world.run;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const baseR = (st.radius[p] / Q) * this.proj.scale;
    const orbit = baseR * 0.55;

    const hudHue = getClanFx().hudHue;
    const [ar, ag, ab] = hudHue >= 0 ? hueToRgb(hudHue) : [0.4, 1.0, 1.0];

    const total = d.maxCharges;
    const spinning = (world.tick * 0.02) % (Math.PI * 2);

    for (let k = 0; k < total; k++) {
      const a = spinning + (k / total) * Math.PI * 2;
      const nx = px + Math.cos(a) * orbit;
      const ny = py + Math.sin(a) * orbit;

      const active = k < d.charges;
      const s = active ? 3.6 : 2.0;

      const n = this.node;
      n[0] = nx; n[1] = ny - s;
      n[2] = nx + s; n[3] = ny;
      n[4] = nx; n[5] = ny + s;
      n[6] = nx - s; n[7] = ny;

      fillSegment(glow, nx - s, ny, nx + s, ny, 1.2, ar * 0.2, ag, ab, active ? 0.5 : 0.14);

      strokePolyline(glow, glow, n, 4, true, {
        r: active ? ar : 0.35,
        g: active ? ag : 0.4,
        b: active ? ab : 1,
        width: active ? 1.4 : 1,
        glowWidth: active ? 8 : 4,
        glowAlpha: active ? 0.5 + 0.4 * pulse : 0.12,
        coreAlpha: active ? 0.95 : 0.25,
      });
    }
  }

  /** Сегментная полоска здоровья над персонажем. */
  drawHealth(world: World, fill: Batch, glow: Batch, core: Batch): void {
    const st = world.store;
    const p = world.playerIndex;
    if (p < 0 || !st.isAlive(p)) return;

    const px = this.proj.toScreenX(st.x[p]);
    const py = this.proj.toScreenY(st.y[p]);
    const r = (st.radius[p] / Q) * this.proj.scale;
    const y = py - r * 1.55 - 10;

    const hp = Math.max(0, st.hp[p] >> 10);
    const total = PLAYER_MAX_HP;
    const segW = (BAR_W - BAR_GAP * (total - 1)) / total;
    const x0 = px - BAR_W / 2;

    fillSegment(fill, x0, y, x0 + BAR_W, y, BAR_H + 2, 0.04, 0.05, 0.07, 0.8);

    for (let i = 0; i < total; i++) {
      const sx = x0 + i * (segW + BAR_GAP);
      const filled = i < hp;

      if (filled) {
        const low = hp <= 2;
        const cr = low ? 1.0 : 0.0;
        const cg = low ? 0.1 : 0.95;
        const cb = low ? 0.3 : 1.0;
        fillSegment(core, sx, y, sx + segW, y, BAR_H, cr, cg, cb, 0.95);
        fillSegment(glow, sx, y, sx + segW, y, BAR_H * 2.6, cr, cg, cb, 0.22);
      } else {
        fillSegment(fill, sx, y, sx + segW, y, BAR_H, 0.18, 0.22, 0.26, 0.55);
      }
    }
  }
}
