import { ChatStore } from './ChatStore';

/**
 * Локальный чат без сервера: три собеседника-заглушки и системные
 * сообщения. Задача шага — проверить вёрстку, скролл и ввод.
 */
export class ChatStub {
  readonly store = new ChatStore();
  private bobTimer = 0;

  constructor() {
    this.store.push('СИСТЕМА', '', 'Канал VECTOR BREACH · локальный режим', false, true);
    this.store.push('CIPHER', 'ВЗЛОМЩИК', 'Кто до 8-го сектора доходил? У меня стена на 7-м.', false);
    this.store.push('NULL', 'ЗЕРКАЛО', 'Держи импульс под парирование, не на упреждение.', false);
    this.store.push('GHOST', 'НОВИЧОК', 'Как рикошет вообще работает?', false);
  }

  send(text: string): void {
    this.store.push('ВЫ', '', text, true);

    // Ответ-заглушка приходит через секунду, чтобы проверить скролл.
    this.bobTimer = 1;
  }

  tick(dtMs: number): boolean {
    if (this.bobTimer <= 0) return false;
    this.bobTimer -= dtMs / 1000;
    if (this.bobTimer > 0) return false;

    this.bobTimer = 0;
    this.store.push('CIPHER', 'ВЗЛОМЩИК', 'Принято. Пробуй рывок вдоль стены.', false);
    return true;
  }
}
