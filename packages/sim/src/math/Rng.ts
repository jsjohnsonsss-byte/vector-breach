/**
 * xoshiro128** — быстрый детерминированный ГПСЧ на целых 32 битах.
 * Один забег даёт 8 независимых потоков, чтобы добавление новой карты
 * не сдвигало случайности арены, спавна и лута.
 */

export const STREAM_COUNT = 8;

function rotl(x: number, k: number): number {
  return (x << k) | (x >>> (32 - k));
}

function mix32(x: number): number {
  let z = (x + 0x9e3779b9) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
  z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
  return (z ^ (z >>> 15)) >>> 0;
}

export function hashInts(values: ArrayLike<number>, seed = 0): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < values.length; i++) {
    h ^= values[i] >>> 0;
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export class Rng {
  private s0 = 0;
  private s1 = 0;
  private s2 = 0;
  private s3 = 0;

  constructor(seed: number) {
    this.reset(seed);
  }

  reset(seed: number): void {
    let x = seed >>> 0;
    this.s0 = mix32(x ^ 0x9e3779b9) | 0;
    x = mix32(x + 0x85ebca6b);
    this.s1 = x | 0;
    x = mix32(x + 0xc2b2ae35);
    this.s2 = x | 0;
    x = mix32(x + 0x27d4eb2f);
    this.s3 = x | 0;
    if ((this.s0 | this.s1 | this.s2 | this.s3) === 0) this.s0 = 1;
  }

  nextU32(): number {
    const s0 = this.s0;
    const s1 = this.s1;
    const s2 = this.s2;
    const s3 = this.s3;

    const result = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = s1 << 9;

    this.s2 = s2 ^ s0;
    this.s3 = s3 ^ s1;
    this.s1 = s1 ^ this.s2;
    this.s0 = s0 ^ this.s3;
    this.s2 = this.s2 ^ t;
    this.s3 = rotl(this.s3, 11);

    return result;
  }

  nextFloat01(): number {
    return this.nextU32() / 4294967296;
  }

  nextQ(): number {
    return this.nextU32() & 0x3ff;
  }

  nextInt(maxExclusive: number): number {
    if (maxExclusive <= 1) return 0;
    const limit = 4294967296 - (4294967296 % maxExclusive);
    for (let i = 0; i < 32; i++) {
      const v = this.nextU32();
      if (v < limit) return v % maxExclusive;
    }
    return this.nextU32() % maxExclusive;
  }

  rangeQ(minQ: number, maxQ: number): number {
    const span = maxQ - minQ;
    if (span <= 0) return minQ;
    return minQ + Math.floor(this.nextFloat01() * span);
  }

  stateHash(): number {
    return mix32(this.s0 ^ mix32(this.s1 ^ mix32(this.s2 ^ mix32(this.s3))));
  }
}

export function deriveStreams(runSeed: number): Int32Array {
  const out = new Int32Array(STREAM_COUNT);
  let x = mix32(runSeed >>> 0);
  for (let i = 0; i < STREAM_COUNT; i++) {
    x = mix32(x ^ (0x9e3779b9 + i * 0x7f4a7c15));
    out[i] = x | 0;
  }
  return out;
}
