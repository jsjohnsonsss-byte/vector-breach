/**
 * Команды ввода, жёстко привязанные к номеру тика симуляции.
 * Лежат в кольцевом Int32Array: ноль объектов и ноль аллокаций в бою.
 * Раскладка одной команды: tick, kind, ax, ay, pointerId.
 */

export const CMD_TAP = 1;
export const CMD_DRAG_BEGIN = 2;
export const CMD_DRAG_MOVE = 3;
export const CMD_DRAG_END = 4;
export const CMD_CANCEL = 5;

export const CMD_STRIDE = 5;
export const CMD_CAPACITY = 1024;

export class CommandBuffer {
  readonly capacity: number;
  dropped = 0;

  private readonly data: Int32Array;
  private head = 0;
  private tail = 0;
  private count = 0;

  constructor(capacity: number = CMD_CAPACITY) {
    this.capacity = capacity;
    this.data = new Int32Array(capacity * CMD_STRIDE);
  }

  get size(): number {
    return this.count;
  }

  /** Возвращает базовый индекс команды в data для чтения полей. */
  at(index: number): number {
    return ((this.head + index) % this.capacity) * CMD_STRIDE;
  }

  tickOf(index: number): number {
    return this.data[this.at(index)];
  }

  kindOf(index: number): number {
    return this.data[this.at(index) + 1];
  }

  axOf(index: number): number {
    return this.data[this.at(index) + 2];
  }

  ayOf(index: number): number {
    return this.data[this.at(index) + 3];
  }

  idOf(index: number): number {
    return this.data[this.at(index) + 4];
  }

  push(tick: number, kind: number, ax: number, ay: number, id: number): boolean {
    if (this.count >= this.capacity) {
      // Переполнение: теряем самую старую команду, но не падаем.
      this.head = (this.head + 1) % this.capacity;
      this.count--;
      this.dropped++;
    }
    const b = this.tail * CMD_STRIDE;
    this.data[b] = tick;
    this.data[b + 1] = kind;
    this.data[b + 2] = ax;
    this.data[b + 3] = ay;
    this.data[b + 4] = id;
    this.tail = (this.tail + 1) % this.capacity;
    this.count++;
    return true;
  }

  /** Убирает из начала команды, которые уже отработаны (tick < upToTick). */
  dropBefore(upToTick: number): number {
    let removed = 0;
    while (this.count > 0 && this.tickOf(0) < upToTick) {
      this.head = (this.head + 1) % this.capacity;
      this.count--;
      removed++;
    }
    return removed;
  }

  clear(): void {
    this.head = 0;
    this.tail = 0;
    this.count = 0;
    this.dropped = 0;
  }
}
