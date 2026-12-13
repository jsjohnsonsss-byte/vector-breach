/**
 * Контракт обмена с сервером. Сейчас реализован только локальный
 * адаптер: когда появится настоящий API, меняется одна строка —
 * какая реализация передаётся в ConfigService.
 */

export interface ContentManifest {
  version: number;
  etag: string;
  packs: Array<{ name: string; version: number }>;
}

export interface ApiClient {
  getManifest(): Promise<ContentManifest>;
  getEnemyPack(): Promise<unknown>;
  getBalance(): Promise<unknown>;
  getCardPack(): Promise<unknown>;
}
