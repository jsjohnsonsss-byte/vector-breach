import { Pool } from './Pool';

export const MAX_ENTITIES = 512;

export const KIND_NONE = 0;
export const KIND_PLAYER = 1;
export const KIND_SHARD = 2;
export const KIND_PRISM = 3;
export const KIND_BASTION = 4;
export const KIND_SINGULARITY = 5;
export const KIND_WEAVER = 6;
export const KIND_BOSS = 7;
export const KIND_PROJECTILE = 8;

export const FACTION_PLAYER = 1;
export const FACTION_ENEMY = 2;

/** Полный оборот в Q10-градусах: 360 * 1024. */
export const ANGLE_TURN = 368640;

export function wrapAngle(a: number): number {
  let v = a % ANGLE_TURN;
  if (v < 0) v += ANGLE_TURN;
  return v;
}

/**
 * Хранилище сущностей Struct-of-Arrays. Все поля — типизированные массивы
 * фиксированной длины: во время боя память не выделяется вообще.
 * Координаты, радиусы и HP хранятся в Q10 (1.0 = 1024).
 */
export class EntityStore {
  readonly capacity: number;
  readonly pool: Pool;

  readonly kind: Uint8Array;
  readonly alive: Uint8Array;
  readonly faction: Uint8Array;
  readonly sides: Uint8Array;

  readonly x: Int32Array;
  readonly y: Int32Array;
  readonly vx: Int32Array;
  readonly vy: Int32Array;
  readonly radius: Int32Array;
  readonly hp: Int32Array;
  readonly maxHp: Int32Array;
  readonly angle: Int32Array;
  readonly spin: Int32Array;
  readonly lifeTicks: Int32Array;

  /** Состояние ИИ и таймер состояния (в тиках). */
  readonly aiState: Uint8Array;
  readonly aiTimer: Int32Array;
  /** Зафиксированное направление атаки (Q10, нормализованное). */
  readonly aimDX: Int32Array;
  readonly aimDY: Int32Array;
  /** Вспышка попадания: >0 — сущность подсвечена белым. */
  readonly flash: Uint8Array;
  /** Урон, который нанесёт снаряд при попадании (Q10). */
  readonly dmg: Int32Array;

  aliveCount = 0;

  constructor(capacity: number = MAX_ENTITIES) {
    this.capacity = capacity;
    this.pool = new Pool(capacity);

    this.kind = new Uint8Array(capacity);
    this.alive = new Uint8Array(capacity);
    this.faction = new Uint8Array(capacity);
    this.sides = new Uint8Array(capacity);

    this.x = new Int32Array(capacity);
    this.y = new Int32Array(capacity);
    this.vx = new Int32Array(capacity);
    this.vy = new Int32Array(capacity);
    this.radius = new Int32Array(capacity);
    this.hp = new Int32Array(capacity);
    this.maxHp = new Int32Array(capacity);
    this.angle = new Int32Array(capacity);
    this.spin = new Int32Array(capacity);
    this.lifeTicks = new Int32Array(capacity);

    this.aiState = new Uint8Array(capacity);
    this.aiTimer = new Int32Array(capacity);
    this.aimDX = new Int32Array(capacity);
    this.aimDY = new Int32Array(capacity);
    this.flash = new Uint8Array(capacity);
    this.dmg = new Int32Array(capacity);
  }

  clear(): void {
    this.alive.fill(0);
    this.kind.fill(KIND_NONE);
    this.flash.fill(0);
    this.dmg.fill(0);
    this.pool.reset();
    this.aliveCount = 0;
  }

  isAlive(index: number): boolean {
    return index >= 0 && index < this.capacity && this.alive[index] === 1;
  }

  spawn(
    kind: number,
    faction: number,
    x: number,
    y: number,
    radius: number,
    hp: number,
  ): number {
    const i = this.pool.allocate();
    if (i < 0) return -1;

    this.kind[i] = kind;
    this.alive[i] = 1;
    this.faction[i] = faction;
    this.sides[i] = 3;

    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = 0;
    this.vy[i] = 0;
    this.radius[i] = radius;
    this.hp[i] = hp;
    this.maxHp[i] = hp;
    this.angle[i] = 0;
    this.spin[i] = 0;
    this.lifeTicks[i] = -1;

    this.aiState[i] = 0;
    this.aiTimer[i] = 0;
    this.aimDX[i] = 0;
    this.aimDY[i] = 0;
    this.flash[i] = 0;
    this.dmg[i] = 0;

    this.aliveCount++;
    return i;
  }

  kill(index: number): void {
    if (index < 0 || index >= this.capacity) return;
    if (this.alive[index] === 0) return;

    this.alive[index] = 0;
    this.kind[index] = KIND_NONE;
    this.lifeTicks[index] = -1;
    this.aiState[index] = 0;
    this.aiTimer[index] = 0;
    this.flash[index] = 0;
    this.dmg[index] = 0;
    this.aliveCount--;
    this.pool.release(index);
  }
}
