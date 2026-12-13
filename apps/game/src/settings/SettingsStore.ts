import type { World } from '@vb/sim';
import type { SaveStore } from '../save/SaveStore';
import { DEFAULT_SETTINGS, type Settings } from './SettingsSchema';

/**
 * Настройки игрока. Часть применяется к симуляции сразу после выбора,
 * остальные (звук, вибро, контраст) читает соответствующий спринт.
 */
export class SettingsStore {
  private value: Settings;
  private readonly save: SaveStore;

  constructor(save: SaveStore) {
    this.save = save;
    const stored = save.data.settings as Partial<Settings>;
    this.value = { ...DEFAULT_SETTINGS, ...stored };
  }

  get current(): Settings {
    return this.value;
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.value[key] = value;
    this.save.data.settings = { ...this.value };
    this.save.commit();
  }

  /** Применение к миру перед стартом забега. */
  applyToWorld(world: World): void {
    world.run.mode = this.value.aimScheme === 'pointer' ? 1 : 0;

    const b = this.value.predictionBounces;
    world.run.maxBounces = b < 0 ? 0 : b > 3 ? 3 : b;
  }
}
