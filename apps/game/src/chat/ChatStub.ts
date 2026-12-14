import { dayKey } from '@vb/sim';
import { ChatStore } from './ChatStore';
import { filterText } from './Profanity';
import type { ChannelId, ChatChannel, ChatMessage } from './ChatTypes';

const CLAN_KEY = 'vb.clan.v1';
const MAX_LEN = 200;
const COOLDOWN_MS = 2000;

const BOT_NAMES = ['KERNEL', 'NOVA', 'VOID', 'PULSE', 'AXIOM', 'HELIX'];

const BOT_LINES = [
  'кто-нибудь прошёл пятый сектор без парирований?',
  'у призмы телеграф длинный, успеваю двумя рывками',
  'в чёрном льду ловушки жёстче, но кэш окупает',
  'нашёл связку кинетики и резонанса — работает',
  'не забывайте про отмену рывка, спасает',
  'сингулярность лучше отражённым снимать',
  'на девятом секторе барьеры появляются внезапно',
  'кто пробовал пять зарядов? темп совсем другой',
  'взлом дня сегодня злой, сид странный',
  'перегрев до восьми держать тяжело, но кэш двойной',
  'мне кажется, кэш-инжекция недооценена',
  'лабиринт проходится в три рывка, если знать углы',
  'парирование в прыжке не работает, проверял',
  'босс клана любит кольца, держите дистанцию',
  'этапы после десятого — совсем другая игра',
];

interface ClanInfo {
  name: string;
  tag: string;
}

function readClan(): ClanInfo | null {
  try {
    const raw = localStorage.getItem(CLAN_KEY);
    if (raw === null) return null;

    const parsed = JSON.parse(raw) as { name?: unknown; tag?: unknown };
    if (typeof parsed.name !== 'string' || typeof parsed.tag !== 'string') return null;
    return { name: parsed.name, tag: parsed.tag };
  } catch {
    return null;
  }
}

/**
 * Локальный транспорт чата. Пока сервера нет, часть сообщений пишут
 * боты: это показывает работу каналов, истории и уведомлений.
 */
export class ChatStub {
  private readonly store = new ChatStore();
  private channel: ChannelId = 'global';
  private readonly unread: Record<ChannelId, number> = { global: 0, daily: 0, clan: 0 };
  private lastSentAt = 0;
  private botTimer = 0;
  private botDelay = 9000;
  private dailyKey = dayKey();
  private ver = 0;
  private visible = false;

  get version(): number {
    return this.ver;
  }

  get current(): ChannelId {
    return this.channel;
  }

  channels(): ChatChannel[] {
    const clan = readClan();

    return [
      {
        id: 'global',
        name: 'ОБЩИЙ',
        hint: 'все операторы',
        locked: false,
        unread: this.unread.global,
      },
      {
        id: 'daily',
        name: 'ВЗЛОМ ДНЯ',
        hint: `сид ${dayKey()}`,
        locked: false,
        unread: this.unread.daily,
      },
      {
        id: 'clan',
        name: 'КЛАН',
        hint: clan === null ? 'нужен клан' : `${clan.name} [${clan.tag}]`,
        locked: clan === null,
        unread: this.unread.clan,
      },
    ];
  }

  messages(): ChatMessage[] {
    return this.store.list(this.channel);
  }

  /** Переключение канала; заблокированный канал молча игнорируется. */
  open(id: ChannelId): void {
    for (const ch of this.channels()) {
      if (ch.id === id && !ch.locked) {
        this.channel = id;
        this.unread[id] = 0;
        this.touch();
        return;
      }
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) this.unread[this.channel] = 0;
  }

  markRead(): void {
    this.unread[this.channel] = 0;
  }

  /** Отправка сообщения. Возвращает текст ошибки или пустую строку. */
  send(text: string): string {
    const raw = text.trim();
    if (raw.length === 0) return 'пустое сообщение';
    if (raw.length > MAX_LEN) return `не больше ${MAX_LEN} символов`;

    const now = Date.now();
    if (now - this.lastSentAt < COOLDOWN_MS) return 'слишком часто — подожди пару секунд';

    let allowed = false;
    for (const ch of this.channels()) {
      if (ch.id === this.channel && !ch.locked) allowed = true;
    }
    if (!allowed) return 'канал недоступен';

    this.lastSentAt = now;
    this.push({
      channel: this.channel,
      authorId: 'you',
      authorName: 'ВЫ',
      text: filterText(raw),
      self: true,
      system: false,
    });

    return '';
  }

  tick(dtMs: number): void {
    const today = dayKey();
    if (today !== this.dailyKey) {
      this.dailyKey = today;
      this.store.clear('daily');
      this.unread.daily = 0;
      this.push({
        channel: 'daily',
        authorId: 'system',
        authorName: 'СИСТЕМА',
        text: `новый сид суток: ${today}`,
        self: false,
        system: true,
      });
    }

    this.botTimer += dtMs;
    if (this.botTimer < this.botDelay) return;

    this.botTimer = 0;
    this.botDelay = 8000 + Math.floor(Math.random() * 12000);
    this.postBot();
  }

  private postBot(): void {
    const opened: ChannelId[] = [];
    for (const ch of this.channels()) {
      if (!ch.locked) opened.push(ch.id);
    }
    if (opened.length === 0) return;

    const pick = opened[Math.floor(Math.random() * opened.length)];
    const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
    const line = BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)];

    this.push({
      channel: pick,
      authorId: `bot-${name.toLowerCase()}`,
      authorName: name,
      text: filterText(line),
      self: false,
      system: false,
    });

    if (!this.visible || pick !== this.channel) this.unread[pick]++;
  }

  private push(input: {
    channel: ChannelId;
    authorId: string;
    authorName: string;
    text: string;
    self: boolean;
    system: boolean;
  }): void {
    const msg: ChatMessage = {
      id: this.store.nextId(),
      channel: input.channel,
      authorId: input.authorId,
      authorName: input.authorName,
      text: input.text,
      at: Date.now(),
      self: input.self,
      system: input.system,
    };

    this.store.add(msg);
    this.touch();
  }

  private touch(): void {
    this.ver++;
  }

  count(): number {
    return this.store.count(this.channel);
  }
}
