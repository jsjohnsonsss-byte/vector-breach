import type { Batch } from '../gl/Batch';
import { fillSegment } from './NeonStroke';

export class BackgroundGrid {
  private readonly segs: number;
  private readonly buf: Float64Array;

  constructor(segments = 14) {
    this.segs = segments;
    this.buf = new Float64Array((segments + 1) * 2);
  }

  draw(b: Batch, w: number, h: number, t: number): void {
    const sp = Math.max(80, Math.min(w, h) / 8);
    const segs = this.segs;
    const buf = this.buf;
    const amp = 2.4;
    const r = 0.42, g = 0.62, bl = 0.72, a = 0.085;

    for (let x0 = sp * 0.5; x0 < w; x0 += sp) {
      for (let i = 0; i <= segs; i++) {
        const y = (h * i) / segs;
        buf[i * 2] = x0 + amp * Math.sin(t * 0.85 + y * 0.012 + x0 * 0.004);
        buf[i * 2 + 1] = y;
      }
      for (let i = 0; i < segs; i++) {
        fillSegment(b, buf[i * 2], buf[i * 2 + 1], buf[i * 2 + 2], buf[i * 2 + 3], 1.2, r, g, bl, a);
      }
    }

    for (let y0 = sp * 0.5; y0 < h; y0 += sp) {
      for (let i = 0; i <= segs; i++) {
        const x = (w * i) / segs;
        buf[i * 2] = x;
        buf[i * 2 + 1] = y0 + amp * Math.sin(t * 0.85 + x * 0.012 + y0 * 0.004);
      }
      for (let i = 0; i < segs; i++) {
        fillSegment(b, buf[i * 2], buf[i * 2 + 1], buf[i * 2 + 2], buf[i * 2 + 3], 1.2, r, g, bl, a);
      }
    }
  }
}
