/**
 * Фиксированный аллокатор индексов без выделения памяти в рантайме.
 * Свободные слоты лежат в Int32Array-стеке: ноль объектов, ноль работы GC.
 */
export class Pool {
  readonly capacity: number;
  inUse = 0;
  peak = 0;

  private readonly free: Int32Array;
  private available = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.free = new Int32Array(capacity);
    this.reset();
  }

  reset(): void {
    // Обратный порядок — чтобы allocate() отдавал 0, 1, 2, …
    for (let i = 0; i < this.capacity; i++) this.free[i] = this.capacity - 1 - i;
    this.available = this.capacity;
    this.inUse = 0;
    this.peak = 0;
  }

  allocate(): number {
    if (this.available === 0) return -1;
    const idx = this.free[--this.available];
    this.inUse++;
    if (this.inUse > this.peak) this.peak = this.inUse;
    return idx;
  }

  release(index: number): void {
    if (index < 0 || index >= this.capacity) return;
    if (this.available >= this.capacity) return; // защита от двойного освобождения
    this.free[this.available++] = index;
    if (this.inUse > 0) this.inUse--;
  }

  get freeSlots(): number {
    return this.available;
  }
}
