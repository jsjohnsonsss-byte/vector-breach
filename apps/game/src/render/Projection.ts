const Q = 1024;

/**
 * Проекция виртуальной арены (1080×1920 единиц) на экран и обратно.
 * Одна и та же математика используется рендерером, предпросмотром
 * траектории и преобразованием касаний — расхождений быть не может.
 */
export class Projection {
  scale = 1;
  ox = 0;
  oy = 0;
  arenaPxW = 0;
  arenaPxH = 0;

  fit(cssW: number, cssH: number, arenaWQ: number, arenaHQ: number): void {
    const aw = arenaWQ / Q;
    const ah = arenaHQ / Q;
    this.scale = Math.min(cssW / aw, cssH / ah);
    this.arenaPxW = aw * this.scale;
    this.arenaPxH = ah * this.scale;
    this.ox = (cssW - this.arenaPxW) * 0.5;
    this.oy = (cssH - this.arenaPxH) * 0.5;
  }

  toScreenX(xQ: number): number {
    return this.ox + (xQ / Q) * this.scale;
  }

  toScreenY(yQ: number): number {
    return this.oy + (yQ / Q) * this.scale;
  }

  toArenaQ(screenX: number, screenY: number, out: Float64Array): void {
    out[0] = Math.round(((screenX - this.ox) / this.scale) * Q);
    out[1] = Math.round(((screenY - this.oy) / this.scale) * Q);
  }

  metersToPx(units: number): number {
    return units * this.scale;
  }
}
