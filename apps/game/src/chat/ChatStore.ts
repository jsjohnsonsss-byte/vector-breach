import type { ChannelId, ChatMessage } from './ChatTypes';

const KEY = 'vb.chat.v2';
const CAP = 200;
/** История хранится 7 суток, затем вычищается при загрузке. */
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;

interface Stored {
  version: number;
  nextId: number;
  messages: Record<string, ChatMessage[]>;
}

function fresh(): Stored {
  return { version: 2, nextId: 1, messages: {} };
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** Сохранение истории чата: кольцевая обрезка по 200 сообщений на канал. */
export class ChatStore {
  private data: Stored;

  constructor() {
    this.data = this.load();
  }

  private load(): Stored {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return fresh();

      const parsed = JSON.parse(raw) as Partial<Stored>;
      const base = fresh();

      const messages: Record<string, ChatMessage[]> = {};
      const src = isObj(parsed.messages) ? parsed.messages : {};
      const now = Date.now();

      for (const key of Object.keys(src)) {
        const arr = src[key];
        if (!Array.isArray(arr)) continue;

        const kept: ChatMessage[] = [];
        for (const item of arr) {
          if (!isObj(item)) continue;
          const at = typeof item['at'] === 'number' ? item['at'] : 0;
          if (now - at > MAX_AGE_MS) continue;

          kept.push({
            id: typeof item['id'] === 'number' ? item['id'] : 0,
            channel: (typeof item['channel'] === 'string' ? item['channel'] : 'global') as ChannelId,
            authorId: typeof item['authorId'] === 'string' ? item['authorId'] : 'bot',
            authorName: typeof item['authorName'] === 'string' ? item['authorName'] : '—',
            text: typeof item['text'] === 'string' ? item['text'] : '',
            at,
            self: item['self'] === true,
            system: item['system'] === true,
          });
        }

        messages[key] = kept.slice(-CAP);
      }

      return {
        version: base.version,
        nextId: typeof parsed.nextId === 'number' && parsed.nextId > 0 ? parsed.nextId : 1,
        messages,
      };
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

  nextId(): number {
    const id = this.data.nextId;
    this.data.nextId = id + 1;
    return id;
  }

  list(channel: ChannelId): ChatMessage[] {
    const arr = this.data.messages[channel];
    return arr === undefined ? [] : arr;
  }

  add(msg: ChatMessage): void {
    const arr = this.data.messages[msg.channel] ?? [];
    arr.push(msg);
    while (arr.length > CAP) arr.shift();
    this.data.messages[msg.channel] = arr;
    this.persist();
  }

  clear(channel: ChannelId): void {
    this.data.messages[channel] = [];
    this.persist();
  }

  count(channel: ChannelId): number {
    const arr = this.data.messages[channel];
    return arr === undefined ? 0 : arr.length;
  }
}
