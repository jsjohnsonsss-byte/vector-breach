import type { SaveStore } from '../save/SaveStore';

/**
 * Кодовая фраза владельца. Хранится только её хеш: в APK строки нет,
 * сравнивать нечего. Это замок от случайных нажатий, а не защита —
 * настоящая проверка прав появится на сервере (S14).
 */
const OWNER_KEY = 'VECTOR-BREACH-OWNER-2026';

function normalize(code: string): string {
  return code.replace(/\s+/g, '').toUpperCase();
}

/** FNV-1a 32 бита: достаточно для сверки кода. */
function hashKey(code: string): number {
  const s = normalize(code);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export class AdminAccess {
  private readonly ownerHash: number;

  constructor(private readonly save: SaveStore) {
    this.ownerHash = hashKey(OWNER_KEY);
  }

  get unlocked(): boolean {
    return this.save.data.admin.role === 'dev';
  }

  /** Возвращает true, если код верный и доступ открыт. */
  tryUnlock(code: string): boolean {
    if (code.trim().length === 0) return false;
    if (hashKey(code) !== this.ownerHash) return false;

    this.save.data.admin.role = 'dev';
    this.save.data.admin.unlockedAt = Date.now();
    this.save.commit();
    return true;
  }

  lock(): void {
    this.save.data.admin.role = 'locked';
    this.save.commit();
  }
}
