export interface ChatMessage {
  id: number;
  author: string;
  title: string;
  text: string;
  own: boolean;
  system: boolean;
}

const WINDOW = 200;

/**
 * Окно сообщений чата. Хранит последние 200 — больше не нужно,
 * а память не растёт. Транспорт подставляется снаружи: сейчас
 * заглушка, позже WebSocket.
 */
export class ChatStore {
  readonly messages: ChatMessage[] = [];
  nextId = 1;

  push(author: string, title: string, text: string, own: boolean, system = false): ChatMessage {
    const msg: ChatMessage = { id: this.nextId++, author, title, text, own, system };
    this.messages.push(msg);
    if (this.messages.length > WINDOW) this.messages.shift();
    return msg;
  }

  lastId(): number {
    return this.messages.length === 0 ? 0 : this.messages[this.messages.length - 1].id;
  }
}
