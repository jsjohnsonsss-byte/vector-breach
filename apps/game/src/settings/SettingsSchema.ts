export type AimScheme = 'slingshot' | 'pointer';

export interface Settings {
  /** Схема прицеливания: «Рогатка» тянет назад, «Указка» ведёт вперёд. */
  aimScheme: AimScheme;
  /** Сколько отскоков показывает предпросмотр (0…3). */
  predictionBounces: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  haptics: number;
  safeVisuals: boolean;
  outdoorMode: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  aimScheme: 'slingshot',
  predictionBounces: 3,
  masterVolume: 100,
  musicVolume: 70,
  sfxVolume: 100,
  haptics: 60,
  safeVisuals: false,
  outdoorMode: false,
};
