import {
  compileBalance,
  compileCards,
  compileEnemies,
  compileModes,
  contentRegistry,
} from '@vb/sim';
import type { ApiClient } from './ApiClient';

const CACHE_KEY = 'vb.content.v3';

interface Cached {
  etag: string;
  version: number;
  enemies: unknown;
  balance: unknown;
  cards: unknown;
  modes: unknown;
}

export interface LoadedContent {
  version: number;
  enemies: number;
  modes: number;
  fromCache: boolean;
  errors: string[];
}

/** Загрузка паков: совпал etag — ничего не скачиваем. */
export class ConfigService {
  async load(api: ApiClient): Promise<LoadedContent> {
    const manifest = await api.getManifest();
    const cache = this.readCache();

    if (cache !== null && cache.etag === manifest.etag) {
      const applied = this.apply(cache.enemies, cache.balance, cache.cards, cache.modes);
      return {
        version: cache.version,
        enemies: applied.enemies,
        modes: applied.modes,
        fromCache: true,
        errors: applied.errors,
      };
    }

    const enemies = await api.getEnemyPack();
    const balance = await api.getBalance();
    const cards = await api.getCardPack();
    const modes = await api.getModePack();
    const applied = this.apply(enemies, balance, cards, modes);

    this.writeCache({
      etag: manifest.etag,
      version: manifest.version,
      enemies,
      balance,
      cards,
      modes,
    });

    return {
      version: manifest.version,
      enemies: applied.enemies,
      modes: applied.modes,
      fromCache: false,
      errors: applied.errors,
    };
  }

  private apply(
    enemiesRaw: unknown,
    balanceRaw: unknown,
    cardsRaw: unknown,
    modesRaw: unknown,
  ): { enemies: number; modes: number; errors: string[] } {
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

    const m = compileModes(modesRaw);
    errors.push(...m.errors);
    if (m.ok && m.pack !== null) contentRegistry.applyModes(m.pack.modes);

    contentRegistry.errors = errors;
    return {
      enemies: contentRegistry.count(),
      modes: contentRegistry.modeParamsList().length,
      errors,
    };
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
        modes: parsed.modes ?? null,
      };
    } catch {
      return null;
    }
  }

  private writeCache(cache: Cached): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      // приватный режим
    }
  }
}
