/** Десять нот пентатоники в двух октавах (Глава 7.1). */
export const COMBO_NOTES = 10;

const BASE_HZ = 220;
const MINOR_PENTA = [0, 3, 5, 7, 10];

/**
 * Частота ноты комбо. После 10-го убийства высота фиксируется —
 * это защита от режущего писка в наушниках.
 */
export function comboFreq(index: number): number {
  const i = index < 0 ? 0 : index >= COMBO_NOTES ? COMBO_NOTES - 1 : index;
  const octave = Math.floor(i / MINOR_PENTA.length);
  const semis = MINOR_PENTA[i % MINOR_PENTA.length] + octave * 12;
  return BASE_HZ * Math.pow(2, semis / 12);
}

/** Полутоны к частоте: используется прогрессией баса. */
export function semitoneFreq(baseHz: number, semis: number): number {
  return baseHz * Math.pow(2, semis / 12);
}
