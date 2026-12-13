import {
  compileBalance,
  compileCards,
  compileEnemies,
  contentRegistry,
} from '@vb/sim';
import type { ApiClient } from './ApiClient';

const CACHE_KEY = 'vb.content.v2';

interface Cached {
  etag: string;
  version: number;
  enemies: unknown;
  balance: unknown;
  cards: unknown;
}

export interface LoadedContent {
  version: number;
  enemies: number;
  fromCache: boolean;
  errors: string[];
}

/**
 * Загрузка контента. Совпал etag — паки не запрашиваются вовсе,
 * иначе скачиваются, валидируются и накладываются на реестр.
 */
export class ConfigService {
  async load(api: ApiClient): Promise<LoadedContent> {
    const manifest = await api.getManifest();
    const cache = this.readCache();

    if (cache !== null && cache.etag === manifest.etag) {
      const applied = this.apply(cache.enemies, cache.balance, cache.cards);
      return {
        version: cache.version,
        enemies: applied.enemies,
        fromCache: true,
        errors: applied.errors,
      };
    }

    const enemies = await api.getEnemyPack();
    const balance = await api.getBalance();
    const cards = await api.getCardPack();
    const applied = this.apply(enemies, balance, cards);

    this.writeCache({
      etag: manifest.etag,
      version: manifest.version,
      enemies,
      balance,
      cards,
    });

    return {
      version: manifest.version,
      enemies: applied.enemies,
      fromCache: false,
      errors: applied.errors,
    };
  }

  private apply(
    enemiesRaw: unknown,
    balanceRaw: unknown,
    cardsRaw: unknown,
  ): { enemies: number; errors: string[] } {
    const errors: string[] = [];

    const e = compileEnemies(enemiesRaw);
    errors.push(...e.errors);
    if (e.ok && e.pack !== null) contentRegistry.applyEnemies(e.pack.enemies);

    const b = compileBalance(balanceRaw);
    errors.push(...b.errors);
    if (b.ok && b.pack !== null) contentRegistry.applyBalance(b.pack.balance);

    const c = compileCards(cardsRaw);
    errors.push(...c.errors);
    if (c.ok && c.pack !== null) contentRegistry.applyCards(c.pack.cards);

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
        cards: parsed.cards ?? null,
      };
    } catch {
      return null;
    }
  }

  private writeCache(cache: Cached): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // приватный режим — работаем без кэша
    }
  }
}
