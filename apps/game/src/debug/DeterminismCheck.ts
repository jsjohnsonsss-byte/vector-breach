import { World, stepWorld } from '@vb/sim';

export interface DeterminismReport {
  ok: boolean;
  ticks: number;
  hashA: string;
  hashB: string;
  ms: number;
}

/**
 * Два независимых мира с одним сидом прогоняются 10 000 тиков.
 * Совпадение хешей доказывает детерминизм внутри процесса, а значение
 * hashA можно сравнивать между запусками и между устройствами.
 */
export function checkDeterminism(seed: number, ticks = 10000): DeterminismReport {
  const t0 = performance.now();

  const a = new World({ runSeed: seed });
  const b = new World({ runSeed: seed });

  for (let i = 0; i < ticks; i++) {
    stepWorld(a);
    stepWorld(b);
  }

  const hashA = a.hashHex();
  const hashB = b.hashHex();

  return {
    ok: hashA === hashB && a.tick === b.tick,
    ticks,
    hashA,
    hashB,
    ms: performance.now() - t0,
  };
}
