import { World } from '../core/World';
import type { RunReplay, VerifyResult } from './ReplayTypes';

/** Сколько подряд тиков без сдвига считаем «мир встал». */
const STALL_LIMIT = 8;
/** Запас итераций сверх заявленного числа тиков. */
const ITER_SLACK = 3000;

/**
 * Валидатор: создаёт чистый мир с тем же сидом и прогоняет записанные
 * команды и события. Совпадение финального хеша доказывает, что результат
 * получен честной игрой, а не подменой чисел в сохранении.
 */
export function verifyReplay(r: RunReplay): VerifyResult {
  const t0 = performance.now();

  const w = new World({ runSeed: r.seed });

  let ci = 0;
  let mi = 0;
  let stall = 0;
  let lastTick = -1;

  const limit = r.ticks + ITER_SLACK;

  for (let iter = 0; iter < limit; iter++) {
    if (w.tick >= r.ticks) break;

    while (ci < r.commands.length && r.commands[ci].tick <= w.tick) {
      const c = r.commands[ci++];
      w.commands.push(w.tick, c.kind, c.ax, c.ay, 0);
    }

    while (mi < r.meta.length && r.meta[mi].tick <= w.tick) {
      const m = r.meta[mi++];
      if (m.kind === 'card') w.chooseCard(m.arg);
      else if (m.kind === 'buy') w.buyTerminal(m.arg);
      else w.closeTerminal();
    }

    if (w.tick === lastTick) {
      stall++;
      if (stall > STALL_LIMIT) {
        return {
          ok: false,
          reason: 'мир остановился: пропущено событие выбора',
          ms: performance.now() - t0,
          hashA: 0,
          hashB: r.finalHash >>> 0,
        };
      }
    } else {
      stall = 0;
      lastTick = w.tick;
    }

    w.step();
  }

  const hashA = w.hash >>> 0;
  const hashB = r.finalHash >>> 0;

  if (w.tick !== r.ticks) {
    return {
      ok: false,
      reason: `тиков ${w.tick} вместо ${r.ticks}`,
      ms: performance.now() - t0,
      hashA,
      hashB,
    };
  }

  if (hashA !== hashB) {
    return {
      ok: false,
      reason: 'хеш состояния не совпал',
      ms: performance.now() - t0,
      hashA,
      hashB,
    };
  }

  if (w.run.score !== r.score || w.run.kills !== r.kills) {
    return {
      ok: false,
      reason: 'счёт или убийства не совпали',
      ms: performance.now() - t0,
      hashA,
      hashB,
    };
  }

  return { ok: true, reason: 'совпало', ms: performance.now() - t0, hashA, hashB };
}
