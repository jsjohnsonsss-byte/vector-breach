const KEY = 'vb.codex.v1';

interface Data {
  version: number;
  seen: string[];
  claimed: string[];
}

function fresh(): Data {
  return { version: 1, seen: [], claimed: [] };
}

/** Учёт встреченных сущностей и полученных за них наград. */
export class CodexStore {
  private data: Data;

  constructor() {
    this.data = this.load();
  }

  private load(): Data {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh();

      const parsed = JSON.parse(raw) as Partial<Data>;
      const seen: string[] = [];
      const claimed: string[] = [];

      if (Array.isArray(parsed.seen)) {
        for (const v of parsed.seen) if (typeof v === 'string') seen.push(v);
      }
      if (Array.isArray(parsed.claimed)) {
        for (const v of parsed.claimed) if (typeof v === 'string') claimed.push(v);
      }

      return { version: 1, seen, claimed };
    } catch {
      return fresh();
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим
    }
  }

  has(id: string): boolean {
    return this.data.seen.indexOf(id) >= 0;
  }

  /** Возвращает true, если запись встречена впервые. */
  markSeen(id: string): boolean {
    if (this.has(id)) return false;
    this.data.seen.push(id);
    this.persist();
    return true;
  }

  claimed(id: string): boolean {
    return this.data.claimed.indexOf(id) >= 0;
  }

  /** Забирает награду один раз. Возвращает выданные Биты или 0. */
  claim(id: string, reward: number): number {
    if (!this.has(id) || this.claimed(id) || reward <= 0) return 0;
    this.data.claimed.push(id);
    this.persist();
    return reward;
  }

  get discovered(): number {
    return this.data.seen.length;
  }
}
