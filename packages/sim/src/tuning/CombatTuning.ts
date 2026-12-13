/**
 * Изменяемые числа боя. Раньше они были зашиты в системы, из-за чего
 * правки в контенте не доходили до урона. Теперь единственный источник.
 */
export const COMBAT = {
  /** Урон кольца-импульса, единиц. */
  pulseDamage: 60,
  /** Урон молнии «Дугового разряда», единиц. */
  arcDamage: 80,
  /** Оглушение от импульса, мс. */
  pulseStunMs: 400,
  /** Максимальный уровень пассивной характеристики. */
  attrMaxLevel: 200,
  /** Максимальный уровень одного узла КОНТУРА. */
  boostMaxLevel: 5,
  /** Цена узла КОНТУРА за уровень, Бит. */
  boostBaseCost: 40,
  /** Цена уровня характеристики, Бит (растёт линейно). */
  attrBaseCost: 8,
  attrCostStep: 2,
};

export function pulseDamageQ(): number {
  return Math.max(1, Math.round(COMBAT.pulseDamage)) * 1024;
}

export function arcDamageQ(): number {
  return Math.max(1, Math.round(COMBAT.arcDamage)) * 1024;
}

export function pulseStunTicks(): number {
  return Math.max(0, Math.round((COMBAT.pulseStunMs / 1000) * 120));
}
