import { compileBalance, compileEnemies, contentRegistry } from '@vb/sim';
import type { ApiClient } from './ApiClient';

const CACHE_KEY = 'vb.content.v1';

interface Cached {
  etag: string;
  version: number;
  enemies: unknown;
  balance: unknown;
}

export interface LoadedContent {
  version: number;
  enemies: number;
  balanceVersion: number;
  fromCache: boolean;
  errors: string[];
}

/**
 * Загрузка контента. Сравнивает etag манифеста с локальным кэшем:
 * если совпал — паки не запрашиваются вовсе (экономия запросов),
 * иначе скачиваются, валидируются и накладываются на реестр.
 */
export class ConfigService {
  async load(api: ApiClient): Promise<LoadedContent> {
    const manifest = await api.getManifest();
    const cache = this.readCache();

    if (cache !== null && cache.etag === manifest.etag) {
      const applied = this.apply(cache.enemies, cache.balance);
      return {
        version: cache.version,
        enemies: applied.enemies,
        balanceVersion: contentRegistry.balanceVersion,
        fromCache: true,
        errors: applied.errors,
      };
    }

    const enemies = await api.getEnemyPack();
    const balance = await api.getBalance();
    const applied = this.apply(enemies, balance);

    this.writeCache({
      etag: manifest.etag,
      version: manifest.version,
      enemies,
      balance,
    });

    return {
      version: manifest.version,
      enemies: applied.enemies,
      balanceVersion: contentRegistry.balanceVersion,
      fromCache: false,
      errors: applied.errors,
    };
  }

  private apply(
    enemiesRaw: unknown,
    balanceRaw: unknown,
  ): { enemies: number; errors: string[] } {
    const errors: string[] = [];

    const e = compileEnemies(enemiesRaw);
    errors.push(...e.errors);
    if (e.ok && e.pack !== null) contentRegistry.applyEnemies(e.pack.enemies);

    const b = compileBalance(balanceRaw);
    errors.push(...b.errors);
    if (b.ok && b.pack !== null) contentRegistry.applyBalance(b.pack.balance);

    contentRegistry.errors = errors;
    return { enemies: contentRegistry.count(), errors };
  }

  private readCache(): Cached | null {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw === null) return null;

      const parsed = JSON.parse(raw) as Partial<Cached>;
      if (typeof parsed.etag !== 'string') return null;

      return {
        etag: parsed.etag,
        version: typeof parsed.version === 'number' ? parsed.version : 0,
        enemies: parsed.enemies ?? null,
        balance: parsed.balance ?? null,
      };
    } catch {
      return null;
    }
  }

  private writeCache(cache: Cached): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // приватный режим — просто работаем без кэша
    }
  }
}
