import { sanitizeTrack, type TrackDef, type Wave } from './Track';

interface ToneShift {
  bpm: number;
  root: number;
  scale: number;
  detune: number;
  swing: number;
  cutoffMul: number;
  gainMul: number;
  leadWave?: Wave;
  arpWave?: Wave;
  hatDrive: number;
}

/** Характер звучания по сложности: темп, лад, расстройка, яркость. */
const SHIFTS: ToneShift[] = [
  { bpm: -8, root: -2, scale: 0, detune: -3, swing: 4, cutoffMul: 0.82, gainMul: 0.9, hatDrive: 0.8 },
  { bpm: 0, root: 0, scale: 0, detune: 0, swing: 0, cutoffMul: 1, gainMul: 1, hatDrive: 1 },
  { bpm: 6, root: 1, scale: 2, detune: 4, swing: 3, cutoffMul: 1.18, gainMul: 1.05, arpWave: 'sawtooth', hatDrive: 1.15 },
  { bpm: 12, root: 3, scale: 1, detune: 9, swing: 6, cutoffMul: 1.3, gainMul: 1.12, arpWave: 'sawtooth', leadWave: 'square', hatDrive: 1.3 },
  { bpm: 18, root: 5, scale: 3, detune: 14, swing: 10, cutoffMul: 1.45, gainMul: 1.2, arpWave: 'square', leadWave: 'sawtooth', hatDrive: 1.5 },
];

/** Накладывает характер сложности на трек, не меняя исходник. */
export function applyTone(track: TrackDef, difficulty: number): TrackDef {
  const idx = difficulty < 0 ? 0 : difficulty > 4 ? 4 : difficulty;
  const s = SHIFTS[idx];

  return sanitizeTrack({
    ...track,
    bpm: track.bpm + s.bpm,
    root: track.root + s.root,
    scale: (track.scale + s.scale) % 4,
    detune: track.detune + s.detune,
    swing: track.swing + s.swing,
    hatDrive: track.hatDrive * s.hatDrive,
    bassGain: track.bassGain * s.gainMul,
    drumsGain: track.drumsGain * s.gainMul,
    arpGain: track.arpGain * s.gainMul,
    padGain: track.padGain * (2 - s.gainMul),
    leadGain: track.leadGain * s.gainMul,
    bassCutoff: Math.round(track.bassCutoff * s.cutoffMul),
    arpCutoff: Math.round(track.arpCutoff * s.cutoffMul),
    leadCutoff: Math.round(track.leadCutoff * s.cutoffMul),
    padCutoff: Math.round(track.padCutoff * s.cutoffMul),
    arpWave: s.arpWave ?? track.arpWave,
    leadWave: s.leadWave ?? track.leadWave,
  });
}

export function toneName(difficulty: number): string {
  const names = ['СПОКОЙНЫЙ', 'ШТАТНЫЙ', 'НАПРЯЖЁННЫЙ', 'ЖЁСТКИЙ', 'ЛЕДЯНОЙ'];
  const idx = difficulty < 0 ? 0 : difficulty > 4 ? 4 : difficulty;
  return names[idx];
}
