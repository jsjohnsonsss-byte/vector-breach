export type AimScheme = 'slingshot' | 'pointer';

export interface Settings {
  aimScheme: AimScheme;
  predictionBounces: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  btOffsetMs: number;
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
  btOffsetMs: 0,
  haptics: 60,
  safeVisuals: false,
  outdoorMode: false,
};
