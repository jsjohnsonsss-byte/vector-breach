/** Полное описание трека: все параметры, включая шаги слоёв. */
export interface TrackDef {
  id: string;
  name: string;
  /** Темп: 60…180. */
  bpm: number;
  /** Сдвиг корня в полутонах: -12…12. */
  root: number;
  /** Громкость слоёв, 0…1. */
  bassGain: number;
  drumsGain: number;
  arpGain: number;
  padGain: number;
  leadGain: number;
  /** Срез фильтра арпеджио, Гц. */
  cutoff: number;
  /** Длина ноты в долях шага. */
  decay: number;
  /** 16-битные маски шагов: бит = шаг. */
  kickMask: number;
  hatMask: number;
  arpMask: number;
  /** Октава арпеджио: 1…3. */
  arpOctave: number;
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
};

/** Безопасное чтение маски шага. */
export function stepOn(mask: number, step: number): boolean {
  return (mask & (1 << (step & 15))) !== 0;
}

export function cloneTrack(t: TrackDef): TrackDef {
  return { ...t };
}
