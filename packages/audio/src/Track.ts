export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';

/**
 * Полное описание трека. Все числа читаются секвенсором прямо,
 * поэтому админ может собрать любой характер звучания без кода.
 */
export interface TrackDef {
  id: string;
  name: string;
  custom: boolean;

  bpm: number;
  /** Корень, полутоны от ля. */
  root: number;
  /** 0 — минорная пентатоника, 1 — фригийский, 2 — дорийский, 3 — гармонический минор. */
  scale: number;

  bassGain: number;
  drumsGain: number;
  arpGain: number;
  padGain: number;
  leadGain: number;

  bassWave: Wave;
  arpWave: Wave;
  leadWave: Wave;
  padWave: Wave;

  bassCutoff: number;
  arpCutoff: number;
  leadCutoff: number;
  padCutoff: number;

  detune: number;
  swing: number;
  hatDrive: number;
  decay: number;

  arpOctave: number;
  /** 0 — вверх, 1 — вниз, 2 — вверх-вниз, 3 — качели. */
  arpPattern: number;
  /** 0 — терция и квинта, 1 — тоника и квинта с октавой, 2 — две терции. */
  padVoicing: number;
  /** 0 — выдержанная, 1 — квинта, 2 — терция сверху. */
  leadMode: number;

  kickMask: number;
  hatMask: number;
  openHatMask: number;
  clapMask: number;
  arpMask: number;
}

export function stepOn(mask: number, step: number): boolean {
  return (mask & (1 << (step & 15))) !== 0;
}

export function cloneTrack(t: TrackDef): TrackDef {
  return { ...t };
}

export function sanitizeTrack(t: TrackDef): TrackDef {
  const clamp = (v: number, lo: number, hi: number): number =>
    Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;

  return {
    ...t,
    bpm: Math.round(clamp(t.bpm, 40, 200)),
    root: Math.round(clamp(t.root, -24, 24)),
    scale: Math.round(clamp(t.scale, 0, 3)),
    bassGain: clamp(t.bassGain, 0, 0.5),
    drumsGain: clamp(t.drumsGain, 0, 0.6),
    arpGain: clamp(t.arpGain, 0, 0.4),
    padGain: clamp(t.padGain, 0, 0.4),
    leadGain: clamp(t.leadGain, 0, 0.4),
    bassCutoff: Math.round(clamp(t.bassCutoff, 60, 4000)),
    arpCutoff: Math.round(clamp(t.arpCutoff, 100, 8000)),
    leadCutoff: Math.round(clamp(t.leadCutoff, 100, 8000)),
    padCutoff: Math.round(clamp(t.padCutoff, 60, 6000)),
    detune: clamp(t.detune, 0, 45),
    swing: clamp(t.swing, 0, 60),
    hatDrive: clamp(t.hatDrive, 0.2, 2.5),
    decay: clamp(t.decay, 0.3, 3),
    arpOctave: Math.round(clamp(t.arpOctave, 1, 4)),
    arpPattern: Math.round(clamp(t.arpPattern, 0, 3)),
    padVoicing: Math.round(clamp(t.padVoicing, 0, 2)),
    leadMode: Math.round(clamp(t.leadMode, 0, 2)),
  };
}
