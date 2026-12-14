/**
 * Мутаторы дня: правила, меняющие условия забега. Чистые множители,
 * поэтому применяются детерминированно и не ломают реплеи.
 */
export interface MutatorDef {
  id: number;
  name: string;
  hint: string;
  /** Множитель скорости врагов, Q10. */
  aggressionQ: number;
  /** Множитель здоровья врагов, Q10. */
  hpQ: number;
  /** Множитель Кэша, Q10. */
  cashMulQ: number;
  /** Изменение числа зарядов рывка. */
  chargesDelta: number;
}

export const MUTATORS: MutatorDef[] = [
  {
    id: 0, name: 'СТАНДАРТ',
    hint: 'Правила обычного забега, без изменений',
    aggressionQ: 1024, hpQ: 1024, cashMulQ: 1024, chargesDelta: 0,
  },
  {
    id: 1, name: 'РАЗГОН',
    hint: 'Враги быстрее на четверть, но платят больше',
    aggressionQ: 1280, hpQ: 1024, cashMulQ: 1280, chargesDelta: 0,
  },
  {
    id: 2, name: 'ХРУПКИЕ',
    hint: 'Враги слабее, но их больше',
    aggressionQ: 1152, hpQ: 768, cashMulQ: 896, chargesDelta: 0,
  },
  {
    id: 3, name: 'БРОНЯ',
    hint: 'Враги крепче в полтора раза',
    aggressionQ: 896, hpQ: 1536, cashMulQ: 1536, chargesDelta: 0,
  },
  {
    id: 4, name: 'БЕЗ ЗАПАСА',
    hint: 'Два заряда рывка вместо трёх',
    aggressionQ: 1024, hpQ: 1024, cashMulQ: 1536, chargesDelta: -1,
  },
  {
    id: 5, name: 'РАСШИРЕНИЕ',
    hint: 'Пять зарядов рывка, но врагов стало больше',
    aggressionQ: 1100, hpQ: 1100, cashMulQ: 1024, chargesDelta: 2,
  },
  {
    id: 6, name: 'СКУПОСТЬ',
    hint: 'Кэша вдвое меньше, зато враги хилее',
    aggressionQ: 1024, hpQ: 896, cashMulQ: 512, chargesDelta: 0,
  },
  {
    id: 7, name: 'ЩЕДРОСТЬ',
    hint: 'Кэша вдвое больше, но враги злее',
    aggressionQ: 1200, hpQ: 1200, cashMulQ: 2048, chargesDelta: 0,
  },
  {
    id: 8, name: 'ТИШИНА',
    hint: 'Медленные враги, мало Кэша',
    aggressionQ: 820, hpQ: 1100, cashMulQ: 768, chargesDelta: 0,
  },
  {
    id: 9, name: 'ШТОРМ',
    hint: 'Всё быстрое: враги, Кэш, риск',
    aggressionQ: 1400, hpQ: 1024, cashMulQ: 1792, chargesDelta: 1,
  },
  {
    id: 10, name: 'СТЕКЛО',
    hint: 'Враги почти не живут, но бьют больно числом',
    aggressionQ: 1280, hpQ: 640, cashMulQ: 1152, chargesDelta: 0,
  },
  {
    id: 11, name: 'ЯДРО',
    hint: 'Крепкие враги и один заряд рывка',
    aggressionQ: 960, hpQ: 1664, cashMulQ: 1792, chargesDelta: -2,
  },
];

export function mutatorById(id: number): MutatorDef | null {
  for (const m of MUTATORS) if (m.id === id) return m;
  return null;
}

export function mutatorCount(): number {
  return MUTATORS.length;
}
