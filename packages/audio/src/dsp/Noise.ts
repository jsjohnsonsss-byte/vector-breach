let cached: AudioBuffer | null = null;
let cachedRate = 0;

/**
 * Буфер белого шума на 2 секунды, сгенерированный детерминированным
 * LCG. Используется для хэтов, ударов и щелчков — без аудиофайлов.
 */
export function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cached !== null && cachedRate === ctx.sampleRate) return cached;

  const len = Math.floor(ctx.sampleRate * 2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);

  let s = 0x1234567;
  for (let i = 0; i < len; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    data[i] = (s / 4294967296) * 2 - 1;
  }

  cached = buf;
  cachedRate = ctx.sampleRate;
  return buf;
}
