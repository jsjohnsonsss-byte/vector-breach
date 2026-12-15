import { fromInt } from '../math/Fx';
import type { World } from '../core/World';

export const BOOST_COUNT = 12;
export const ATTR_COUNT = 3;

/** Имена бонусов в порядке индексов boostLevels. */
export const BOOST_KEYS = [
  'dashDamage',
  'bounceDamage',
  'critChance',
  'cash',
  'invuln',
  'overdriveGain',
  'pulseRadius',
  'parryWindow',
  'recharge',
  'moveSpeed',
  'maxHp',
  'armor',
] as const;

export type BoostKey = (typeof BOOST_KEYS)[number];

/** Прибавка одного уровня улучшения, в Q10 от базы. */
const PER_LEVEL_Q: Record<BoostKey, number> = {
  dashDamage: 92,
  bounceDamage: 72,
  critChance: 20,
  cash: 82,
  invuln: 56,
  overdriveGain: 82,
  pulseRadius: 72,
  parryWindow: 82,
  recharge: 72,
  moveSpeed: 36,
  maxHp: 0,
  armor: 26,
};

/** Вклад одного очка атрибута. */
const ATTR_GAIN_Q = [102, 82, 82];

const Q = 1024;

/**
 * Бонусы дерева: множители в Q10, где 1024 — «без изменений».
 * `critChance` — исключение: вероятность 0…1024, поэтому её база 0.
 */
export class Bonuses {
  private readonly values = new Int32Array(BOOST_KEYS.length);
  private readonly base = new Int32Array(BOOST_KEYS.length);

  constructor() {
    this.reset();
  }

  reset(): void {
    for (let i = 0; i < BOOST_KEYS.length; i++) {
      const key = BOOST_KEYS[i];
      this.base[i] = key === 'critChance' ? 0 : Q;
      this.values[i] = this.base[i];
    }
  }

  setIndex(i: number, value: number): void {
    if (i < 0 || i >= this.values.length) return;
    this.values[i] = value;
  }

  set(key: BoostKey, value: number): void {
    const i = BOOST_KEYS.indexOf(key);
    if (i < 0) return;
    this.values[i] = value;
  }

  get(key: BoostKey): number {
    const i = BOOST_KEYS.indexOf(key);
    if (i < 0) return Q;
    return this.values[i];
  }

  getIndex(i: number): number {
    if (i < 0 || i >= this.values.length) return Q;
    return this.values[i];
  }

  addTo(key: BoostKey, delta: number): void {
    const i = BOOST_KEYS.indexOf(key);
    if (i < 0) return;
    this.values[i] = this.values[i] + delta;
  }
}

/** Применить бонус к величине: floor(value × q / 1024). */
export function scaled(value: number, q: number): number {
  if (q === Q) return value;
  return Math.floor((value * q) / Q);
}

/** Дополнительный процент: (q − 1024) / 1024. */
export function percentOf(q: number): number {
  return ((q - Q) / Q) * 100;
}

/**
 * Пересчёт бонусов из атрибутов и уровней улучшений. Вызывается при
 * старте мира, после выбора улучшения и при входе в бой.
 */
export function recomputeBonuses(w: World): void {
  const d = w.run;
  const b = d.bonuses;
  b.reset();

  // Атрибуты: 0 — кинетика, 1 — резонанс, 2 — такт.
  const a0 = Math.max(0, d.attrs[0]);
  const a1 = Math.max(0, d.attrs[1]);
  const a2 = Math.max(0, d.attrs[2]);

  if (a0 > 0) {
    b.addTo('dashDamage', a0 * ATTR_GAIN_Q[0]);
    b.addTo('bounceDamage', a0 * (ATTR_GAIN_Q[0] >> 1));
  }
  if (a1 > 0) {
    b.addTo('pulseRadius', a1 * ATTR_GAIN_Q[1]);
    b.addTo('parryWindow', a1 * ATTR_GAIN_Q[1]);
  }
  if (a2 > 0) {
    b.addTo('cash', a2 * ATTR_GAIN_Q[2]);
    b.addTo('overdriveGain', a2 * ATTR_GAIN_Q[2]);
    b.addTo('recharge', a2 * (ATTR_GAIN_Q[2] >> 1));
  }

  // Уровни улучшений.
  for (let i = 0; i < BOOST_KEYS.length && i < d.boostLevels.length; i++) {
    const lvl = Math.max(0, d.boostLevels[i]);
    if (lvl === 0) continue;

    const key = BOOST_KEYS[i];

    if (key === 'maxHp') {
      b.set('maxHp', Q + lvl * Q);
      continue;
    }

    b.addTo(key, lvl * PER_LEVEL_Q[key]);
  }

  // Потолки, чтобы дерево не ломало баланс.
  cap(b, 'dashDamage', Q + 3072);
  cap(b, 'bounceDamage', Q + 2048);
  cap(b, 'cash', Q + 2048);
  cap(b, 'overdriveGain', Q + 2048);
  cap(b, 'pulseRadius', Q + 1536);
  cap(b, 'parryWindow', Q + 2048);
  cap(b, 'recharge', Q + 1536);
  cap(b, 'invuln', Q + 1024);
  cap(b, 'critChance', 512);
  cap(b, 'armor', Q + 768);
  cap(b, 'moveSpeed', Q + 512);

  void fromInt;
}

function cap(b: Bonuses, key: BoostKey, max: number): void {
  if (b.get(key) > max) b.set(key, max);
}
