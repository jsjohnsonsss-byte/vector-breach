/**
 * Сиды суток. Ключ — календарная дата в UTC, из него детерминированно
 * получается и сид забега, и номер мутатора дня. Один и тот же день
 * даёт одинаковый забег на любом устройстве.
 */

function pad2(v: number): string {
  return v < 10 ? `0${v}` : String(v);
}

/** Ключ суток: ГГГГ-ММ-ДД по UTC. */
export function dayKey(date?: Date): string {
  const d = date ?? new Date();
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Ключ недели: ГГГГ-WNN, где NN — номер недели от начала года. */
export function weekKey(date?: Date): string {
  const d = date ?? new Date();
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const diff = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - start;
  const week = Math.floor(diff / 86400000 / 7) + 1;
  return `${d.getUTCFullYear()}-W${pad2(week)}`;
}

/** Стабильный 32-битный хеш строки. */
export function hashKey(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= h >>> 13;
  }
  return h >>> 0;
}

/** Сид забега на сутки. */
export function dailySeed(date?: Date): number {
  return hashKey(`vb-daily-${dayKey(date)}`);
}

/** Сид забега на неделю — используется в недельных испытаниях. */
export function weeklySeed(date?: Date): number {
  return hashKey(`vb-weekly-${weekKey(date)}`);
}

/** Номер мутатора дня. Диапазон задаёт вызывающая сторона. */
export function mutatorOfDay(count: number, date?: Date): number {
  if (count <= 0) return 0;
  return hashKey(`vb-mut-${dayKey(date)}`) % count;
}
