/** Глубина истории позиций снаряда (GDD требует проверку 6 тиков). */
export const HIST_DEPTH = 8;

/**
 * Кольцевая история позиций снарядов. Нужна парированию: попадание
 * проверяется не только в текущем тике, но и за последние 0.05 секунды,
 * иначе быстрый сгусток «проскакивает» кольцо импульса между тиками.
 */
export class ProjectileTrail {
  private readonly hx: Int32Array;
  private readonly hy: Int32Array;
  private readonly head: Uint8Array;
  private readonly stored: Uint8Array;

  constructor(capacity: number) {
    this.hx = new Int32Array(capacity * HIST_DEPTH);
    this.hy = new Int32Array(capacity * HIST_DEPTH);
    this.head = new Uint8Array(capacity);
    this.stored = new Uint8Array(capacity);
  }

  reset(index: number): void {
    this.head[index] = 0;
    this.stored[index] = 0;
  }

  clear(): void {
    this.head.fill(0);
    this.stored.fill(0);
  }

  push(index: number, x: number, y: number): void {
    const h = this.head[index];
    const base = index * HIST_DEPTH + h;
    this.hx[base] = x;
    this.hy[base] = y;
    this.head[index] = (h + 1) % HIST_DEPTH;
    if (this.stored[index] < HIST_DEPTH) this.stored[index]++;
  }

  count(index: number): number {
    return this.stored[index];
  }

  private slot(index: number, age: number): number {
    const h = (((this.head[index] - 1 - age) % HIST_DEPTH) + HIST_DEPTH) % HIST_DEPTH;
    return index * HIST_DEPTH + h;
  }

  x(index: number, age: number): number {
    return this.hx[this.slot(index, age)];
  }

  y(index: number, age: number): number {
    return this.hy[this.slot(index, age)];
  }
}
