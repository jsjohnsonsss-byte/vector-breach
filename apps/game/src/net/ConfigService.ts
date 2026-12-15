export interface ConfigLoadResult {
  version: number;
  enemies: number;
  modes: number;
  fromCache: boolean;
  errors: string[];
}

interface ConfigApi {
  getManifest(): Promise<{ version?: number } | null>;
  getEnemyPack(): Promise<unknown>;
  getModePack(): Promise<unknown>;
}

function readList(raw: unknown, field: string): unknown[] {
  if (Array.isArray(raw)) return raw;

  if (raw !== null && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    const byField = rec[field];
    if (Array.isArray(byField)) return byField;

    const byList = rec['list'];
    if (Array.isArray(byList)) return byList;
  }

  return [];
}

/**
 * Загрузка манифеста и счётчиков паков. Не бросает исключений: если
 * пак не прочитался, возвращает нули и описание ошибки, игра работает
 * на встроенном контенте.
 */
export class ConfigService {
  async load(api: ConfigApi): Promise<ConfigLoadResult> {
    const errors: string[] = [];
    let version = 0;
    let enemies = 0;
    let modes = 0;

    try {
      const manifest = await api.getManifest();
      if (manifest !== null && manifest !== undefined && typeof manifest.version === 'number') {
        version = manifest.version;
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }

    try {
      const raw = await api.getEnemyPack();
      enemies = readList(raw, 'enemies').length;
      if (enemies === 0) errors.push('пак врагов пуст');
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }

    try {
      const raw = await api.getModePack();
      modes = readList(raw, 'modes').length;
      if (modes === 0) errors.push('пак режимов пуст');
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }

    return { version, enemies, modes, fromCache: true, errors };
  }
}
