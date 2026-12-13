import type { ApiClient, ContentManifest } from './ApiClient';
import enemiesJson from '../content/data/enemies.json';
import balanceJson from '../content/data/balance.json';

/**
 * Локальный «сервер»: паки лежат внутри приложения. Работает без сети,
 * отвечает мгновенно, интерфейс совпадает с будущим HTTP-клиентом.
 * etag собран из версий паков — при правке файла он меняется, и кэш
 * перестаёт считаться актуальным.
 */
export class LocalApi implements ApiClient {
  private readonly version: number;

  constructor() {
    const ev = typeof enemiesJson.version === 'number' ? enemiesJson.version : 1;
    const bv = typeof balanceJson.version === 'number' ? balanceJson.version : 1;
    this.version = ev * 1000 + bv;
  }

  getManifest(): Promise<ContentManifest> {
    return Promise.resolve({
      version: this.version,
      etag: `local-${this.version}`,
      packs: [
        { name: 'enemies', version: enemiesJson.version },
        { name: 'balance', version: balanceJson.version },
      ],
    });
  }

  getEnemyPack(): Promise<unknown> {
    return Promise.resolve(enemiesJson as unknown);
  }

  getBalance(): Promise<unknown> {
    return Promise.resolve(balanceJson as unknown);
  }
}
