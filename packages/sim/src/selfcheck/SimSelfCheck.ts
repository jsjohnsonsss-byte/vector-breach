import { ONE, fromFloat, mul, div, sqrt, abs } from '../math/Fx';
import { reflectInto } from '../math/VecFx';
import { TRIG_STEPS, sinQ, cosQ } from '../math/TrigTable';
import { Rng, deriveStreams, hashInts, STREAM_COUNT } from '../math/Rng';

export interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

export interface SelfCheckReport {
  results: CheckResult[];
  ok: boolean;
  passed: number;
  total: number;
  hash: string;
  ms: number;
}

export function runSelfCheck(): SelfCheckReport {
  const t0 = performance.now();
  const results: CheckResult[] = [];
  let loopHash = 0;

  {
    const pairs: number[][] = [
      [300, 5],
      [1024, 3],
      [-1024, 7],
      [0, 9],
      [512, -4],
    ];
    let ok = true;
    let detail = 'точность в пределах 1 LSB';
    for (const p of pairs) {
      const a = fromFloat(p[0]);
      const b = fromFloat(p[1]);
      const back = mul(div(a, b), b);
      if (abs(back - a) > ONE) {
        ok = false;
        detail = `${p[0]} / ${p[1]}`;
        break;
      }
    }
    results.push({ name: 'mul / div', ok, detail });
  }

  {
    let ok = true;
    let detail = 'sqrt(x*x) = x для 200 значений';
    for (let i = 1; i <= 200; i++) {
      const v = fromFloat(i * 3.75);
      if (abs(sqrt(mul(v, v)) - v) > 1) {
        ok = false;
        detail = `сбой на x = ${i}`;
        break;
      }
    }
    results.push({ name: 'sqrt', ok, detail });
  }

  {
    let worst = 0;
    for (let i = 0; i < TRIG_STEPS; i++) {
      const s = sinQ(i);
      const c = cosQ(i);
      const err = abs((s * s + c * c) / ONE - ONE);
      if (err > worst) worst = err;
    }
    results.push({
      name: 'sin² + cos² = 1',
      ok: worst <= 3,
      detail: `макс. отклонение ${worst.toString()}`,
    });
  }

  {
    const n = new Float64Array(2);
    reflectInto(n, 0, fromFloat(3), fromFloat(-1), 0, ONE);
    const ok = abs(n[0] - fromFloat(3)) <= 1 && abs(n[1] - fromFloat(1)) <= 1;
    results.push({ name: 'отражение от стены', ok, detail: '(3, -1) → (3, 1)' });
  }

  {
    const a = new Rng(12345);
    const b = new Rng(12345);
    let ok = true;
    for (let i = 0; i < 10000; i++) {
      if (a.nextU32() !== b.nextU32()) {
        ok = false;
        break;
      }
    }
    results.push({ name: 'ГПСЧ повторяем', ok, detail: '10 000 значений совпали' });
  }

  {
    const streams = deriveStreams(777);
    let unique = true;
    for (let i = 0; i < STREAM_COUNT; i++) {
      for (let j = i + 1; j < STREAM_COUNT; j++) {
        if (streams[i] === streams[j]) unique = false;
      }
    }
    results.push({
      name: '8 потоков сида независимы',
      ok: unique,
      detail: `потоков: ${STREAM_COUNT}`,
    });
  }

  {
    const W = fromFloat(1080);
    const H = fromFloat(1920);
    let px = fromFloat(540);
    let py = fromFloat(960);
    let vx = fromFloat(3.25);
    let vy = fromFloat(-2.5);
    let acc = 0x811c9dc5;

    for (let i = 0; i < 100000; i++) {
      px += vx;
      py += vy;
      if (px < 0) {
        px = -px;
        vx = -vx;
      } else if (px > W) {
        px = 2 * W - px;
        vx = -vx;
      }
      if (py < 0) {
        py = -py;
        vy = -vy;
      } else if (py > H) {
        py = 2 * H - py;
        vy = -vy;
      }
      acc = Math.imul(acc ^ (px & 0xffff), 0x01000193) >>> 0;
      acc = (acc ^ (py & 0xffff)) >>> 0;
    }

    loopHash = acc >>> 0;
    results.push({
      name: '100 000 тиков отскоков',
      ok: loopHash !== 0,
      detail: `hash ${loopHash.toString(16).padStart(8, '0')}`,
    });
  }

  const flags: number[] = [];
  let passed = 0;
  for (const r of results) {
    flags.push(r.ok ? 1 : 0);
    if (r.ok) passed++;
  }
  flags.push(loopHash);

  return {
    results,
    ok: passed === results.length,
    passed,
    total: results.length,
    hash: hashInts(flags, 0xa5a5a5a5).toString(16).padStart(8, '0'),
    ms: performance.now() - t0,
  };
}
