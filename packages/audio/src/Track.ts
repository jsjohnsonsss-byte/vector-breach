export interface TrackDef {
  id: string;
  name: string;
  bpm: number;
  root: number;

  bassGain: number;
  drumsGain: number;
  arpGain: number;
  padGain: number;
  leadGain: number;

  cutoff: number;
  decay: number;

  kickMask: number;
  hatMask: number;
  arpMask: number;
  arpOctave: number;

  /** Новое: тембры и характер слоёв. */
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  leadWave: OscillatorType;
  padWave: OscillatorType;

  bassCutoff: number;
  leadCutoff: number;
  /** Расстройка арпеджио и лида, центы 0…40. */
  detune: number;
  /** Свинг: сдвиг нечётных шагов, 0…60 (%). */
  swing: number;
  /** Дребезг хэтов: множитель плотности, 0.4…2. */
  hatDrive: number;
}

export const DEFAULT_TRACK: TrackDef = {
  id: 'default',
  name: 'НЕОНОВЫЙ ВЗЛОМ',
  bpm: 90,
  root: 0,
  bassGain: 0.16,
  drumsGain: 0.32,
  arpGain: 0.05,
  padGain: 0.05,
  leadGain: 0.055,
  cutoff: 1400,
  decay: 1,
  kickMask: 0b0100000101000001,
  hatMask: 0b0000010000010000,
  arpMask: 0b0101010101010101,
  arpOctave: 2,
  bassWave: 'sawtooth',
  arpWave: 'square',
  leadWave: 'sawtooth',
  padWave: 'triangle',
  bassCutoff: 220,
  leadCutoff: 900,
  detune: 8,
  swing: 12,
  hatDrive: 1,
};

export function stepOn(mask: number, step: number): boolean {
  return (mask & (1 << (step & 15))) !== 0;
}

export function cloneTrack(t: TrackDef): TrackDef {
  return { ...t };
}
