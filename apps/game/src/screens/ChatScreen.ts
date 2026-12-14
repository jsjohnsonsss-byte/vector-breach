import type { ChatStub } from '../chat/ChatStub';
import type { ChannelId, ChatMessage } from '../chat/ChatTypes';
import { emoteSetFor } from '../chat/ChatEmotes';
import { getClanFx } from '../meta/clanFx';

const MAX_LEN = 200;

interface Accent {
  border: string;
  text: string;
  glow: string;
  bubble: string;
}

function accentFor(hue: number): Accent {
  if (hue < 0) {
    return {
      border: 'rgba(0,243,255,0.5)',
      text: '#00F3FF',
      glow: 'rgba(0,243,255,0.22)',
      bubble: 'rgba(0,40,52,0.55)',
    };
  }
  return {
    border: `hsla(${hue}, 100%, 62%, 0.55)`,
    text: `hsl(${hue}, 100%, 66%)`,
    glow: `hsla(${hue}, 100%, 60%, 0.22)`,
    bubble: `hsla(${hue}, 60%, 12%, 0.6)`,
  };
}

function timeLabel(at: number): string {
  const d = new Date(at);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Чат: каналы, история, отправка с проверкой длины и кулдауна, набор
 * эмоций из клановых возможностей. Окраска берётся из надетой темы.
 */
export class ChatScreen {
  private readonly root: HTMLDivElement;
  private readonly head: HTMLDivElement;
  private readonly clanTag: HTMLDivElement;
  private readonly tabsEl: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly picker: HTMLDivElement;
  private readonly composer: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private readonly sendBtn: HTMLButtonElement;
  private readonly emoteBtn: HTMLButtonElement;
  private readonly statusEl: HTMLDivElement;

  private readonly chat: ChatStub;
  private accent: Accent = accentFor(-1);
  private lastVersion = -1;
  private pickerOpen = false;
  private statusTimer = 0;

  constructor(host: HTMLElement, chat: ChatStub, onBack: () => void) {
    this.chat = chat;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(4,6,10,0.985)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2', 'pointer-events:auto',
    ].join(';');

    // — Шапка —
    this.head = document.createElement('div');
    this.head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:11px',
      'padding:calc(10px + env(safe-area-inset-top)) 15px 9px',
      'border-bottom:1px solid rgba(0,243,255,0.14)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = 'НАЗАД';
    back.style.cssText = [
      'padding:8px 13px', 'border-radius:8px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.4)', 'color:#00F3FF',
      'font:700 11px/1 ui-monospace,monospace', 'letter-spacing:0.12em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = 'ЧАТ';
    caption.style.cssText = 'font:700 12px/1 ui-monospace,monospace;letter-spacing:0.2em';

    this.clanTag = document.createElement('div');
    this.clanTag.style.cssText =
      'margin-left:auto;color:rgba(191,239,245,0.3);font:8px/1 ui-monospace,monospace;letter-spacing:0.12em';

    this.head.appendChild(back);
    this.head.appendChild(caption);
    this.head.appendChild(this.clanTag);

    // — Каналы —
    this.tabsEl = document.createElement('div');
    this.tabsEl.style.cssText = [
      'display:flex', 'gap:5px', 'padding:8px 15px',
      'border-bottom:1px solid rgba(0,243,255,0.08)',
    ].join(';');

    // — Лента —
    this.list = document.createElement('div');
    this.list.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:12px 14px',
      '-webkit-overflow-scrolling:touch',
      'display:flex', 'flex-direction:column', 'gap:7px',
    ].join(';');

    // — Эмоции —
    this.picker = document.createElement('div');
    this.picker.style.cssText = [
      'display:none', 'flex-wrap:wrap', 'gap:5px',
      'padding:9px 15px',
      'border-top:1px solid rgba(0,243,255,0.1)',
      'background:rgba(0,0,0,0.5)',
    ].join(';');

    // — Поле ввода —
    this.composer = document.createElement('div');
    this.composer.style.cssText = [
      'display:flex', 'align-items:center', 'gap:7px',
      'padding:9px 12px calc(9px + env(safe-area-inset-bottom))',
      'border-top:1px solid rgba(0,243,255,0.12)',
    ].join(';');

    this.emoteBtn = document.createElement('button');
    this.emoteBtn.textContent = '☺';
    this.emoteBtn.style.cssText = [
      'width:38px', 'height:36px', 'border-radius:8px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.35)', 'color:#00F3FF',
      'font:700 15px/1 ui-monospace,monospace', 'cursor:pointer', 'flex-shrink:0',
    ].join(';');
    this.emoteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePicker();
    });

    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = MAX_LEN;
    this.input.placeholder = 'Сообщение…';
    this.input.style.cssText = [
      'flex:1', 'min-width:0', 'padding:9px 11px', 'border-radius:8px',
      'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.22)',
      'color:#BFEFF5', 'font:11px/1.3 ui-monospace,monospace',
      'outline:none',
    ].join(';');
    this.input.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.trySend();
    });

    this.sendBtn = document.createElement('button');
    this.sendBtn.textContent = '→';
    this.sendBtn.style.cssText = [
      'width:42px', 'height:36px', 'border-radius:8px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.6)', 'color:#00F3FF',
      'font:700 16px/1 ui-monospace,monospace', 'cursor:pointer', 'flex-shrink:0',
    ].join(';');
    this.sendBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.trySend();
    });

    this.statusEl = document.createElement('div');
    this.statusEl.style.cssText = [
      'padding:0 15px 6px', 'min-height:12px',
      'color:rgba(255,0,85,0.8)', 'font:8px/1.3 ui-monospace,monospace',
      'letter-spacing:0.04em',
    ].join(';');

    this.composer.appendChild(this.emoteBtn);
    this.composer.appendChild(this.input);
    this.composer.appendChild(this.sendBtn);

    this.root.appendChild(this.head);
    this.root.appendChild(this.tabsEl);
    this.root.appendChild(this.list);
    this.root.appendChild(this.picker);
    this.root.appendChild(this.composer);
    this.root.appendChild(this.statusEl);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'flex' : 'none';
    this.chat.setVisible(visible);

    if (!visible) {
      this.pickerOpen = false;
      this.picker.style.display = 'none';
      return;
    }

    this.applyTheme();
    this.chat.markRead();
    this.lastVersion = -1;
    this.render();
  }

  tick(dtMs: number): void {
    this.chat.tick(dtMs);
    if (this.chat.version !== this.lastVersion) this.render();
  }

  /** Окраска каналов и пузырей из надетой клановой темы. */
  private applyTheme(): void {
    const fx = getClanFx();
    this.accent = accentFor(fx.themeHue);

    this.head.style.borderBottomColor = this.accent.border;
    this.tabsEl.style.borderBottomColor = 'rgba(0,243,255,0.08)';
    this.sendBtn.style.borderColor = this.accent.border;
    this.sendBtn.style.color = this.accent.text;
    this.emoteBtn.style.borderColor = this.accent.border;
    this.emoteBtn.style.color = this.accent.text;

    const clan = this.chat.channels().find((c) => c.id === 'clan');
    this.clanTag.textContent = clan === undefined || clan.locked ? 'ЛОКАЛЬНО' : clan.hint.toUpperCase();
    this.clanTag.style.color = fx.themeHue >= 0 ? this.accent.text : 'rgba(191,239,245,0.3)';
  }

  private togglePicker(): void {
    this.pickerOpen = !this.pickerOpen;
    this.picker.style.display = this.pickerOpen ? 'flex' : 'none';
    if (this.pickerOpen) this.renderPicker();
  }

  private renderPicker(): void {
    this.picker.textContent = '';

    const tier = getClanFx().emoteTier;
    const set = emoteSetFor(tier);

    const label = document.createElement('div');
    label.textContent = `ЭМОЦИИ · ${set.name}`;
    label.style.cssText = [
      'width:100%', 'margin-bottom:4px',
      'color:rgba(191,239,245,0.4)', 'font:700 8px/1 ui-monospace,monospace',
      'letter-spacing:0.16em',
    ].join(';');
    this.picker.appendChild(label);

    for (const glyph of set.glyphs) {
      const b = document.createElement('button');
      b.textContent = glyph;
      b.style.cssText = [
        'width:34px', 'height:34px', 'border-radius:7px', 'background:transparent',
        `border:1px solid ${this.accent.border}`, `color:${this.accent.text}`,
        'font:700 14px/1 ui-monospace,monospace', 'cursor:pointer',
      ].join(';');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        this.insert(glyph);
      });
      this.picker.appendChild(b);
    }
  }

  private insert(glyph: string): void {
    const next = this.input.value + glyph;
    this.input.value = next.slice(0, MAX_LEN);
    this.input.focus();
  }

  private trySend(): void {
    const err = this.chat.send(this.input.value);
    if (err !== '') {
      this.showStatus(err);
      return;
    }

    this.input.value = '';
    this.showStatus('');
    this.chat.markRead();
    this.render();
  }

  private showStatus(text: string): void {
    this.statusEl.textContent = text;

    if (this.statusTimer !== 0) window.clearTimeout(this.statusTimer);
    if (text === '') return;

    this.statusTimer = window.setTimeout(() => {
      this.statusEl.textContent = '';
      this.statusTimer = 0;
    }, 2400);
  }

  private render(): void {
    this.lastVersion = this.chat.version;
    this.renderTabs();
    this.renderList();
    if (this.pickerOpen) this.renderPicker();
  }

  private renderTabs(): void {
    this.tabsEl.textContent = '';

    for (const ch of this.chat.channels()) {
      const active = ch.id === this.chat.current;
      const locked = ch.locked;

      const chip = document.createElement('button');
      chip.style.cssText = [
        'flex:1', 'padding:8px 5px', 'border-radius:7px', 'cursor:pointer',
        'background:transparent',
        `border:1px solid ${active ? this.accent.border : 'rgba(191,239,245,0.14)'}`,
        `color:${active ? this.accent.text : locked ? 'rgba(191,239,245,0.22)' : 'rgba(191,239,245,0.55)'}`,
        'font:700 8px/1.2 ui-monospace,monospace', 'letter-spacing:0.06em',
      ].join(';');

      const name = document.createElement('div');
      name.textContent = ch.name;
      name.style.cssText = 'pointer-events:none';

      chip.appendChild(name);

      if (ch.unread > 0) {
        const dot = document.createElement('div');
        dot.textContent = `+${ch.unread}`;
        dot.style.cssText = [
          'margin-top:3px',
          `color:${this.accent.text}`,
          'font:700 7px/1 ui-monospace,monospace',
        ].join(';');
        chip.appendChild(dot);
      }

      if (!locked) {
        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          this.chat.open(ch.id as ChannelId);
          this.chat.markRead();
          this.render();
        });
      }

      this.tabsEl.appendChild(chip);
    }
  }

  private renderList(): void {
    this.list.textContent = '';
    const messages = this.chat.messages();

    if (messages.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'сообщений пока нет';
      empty.style.cssText = [
        'margin:auto', 'color:rgba(191,239,245,0.3)',
        'font:10px/1.5 ui-monospace,monospace',
      ].join(';');
      this.list.appendChild(empty);
      return;
    }

    let lastDay = '';

    for (const msg of messages) {
      const day = new Date(msg.at).toDateString();
      if (day !== lastDay) {
        lastDay = day;
        const sep = document.createElement('div');
        sep.textContent = new Date(msg.at).toLocaleDateString('ru-RU');
        sep.style.cssText = [
          'align-self:center', 'margin:6px 0',
          'color:rgba(191,239,245,0.22)',
          'font:7px/1 ui-monospace,monospace', 'letter-spacing:0.16em',
        ].join(';');
        this.list.appendChild(sep);
      }

      this.list.appendChild(this.bubble(msg));
    }

    this.list.scrollTop = this.list.scrollHeight;
  }

  private bubble(msg: ChatMessage): HTMLDivElement {
    if (msg.system) {
      const sys = document.createElement('div');
      sys.textContent = msg.text;
      sys.style.cssText = [
        'align-self:center', 'max-width:80%', 'text-align:center',
        'padding:5px 9px', 'border-radius:6px',
        'background:rgba(0,0,0,0.4)',
        'color:rgba(191,239,245,0.38)',
        'font:8px/1.4 ui-monospace,monospace', 'letter-spacing:0.04em',
      ].join(';');
      return sys;
    }

    const wrap = document.createElement('div');
    wrap.style.cssText = [
      'display:flex', 'flex-direction:column', 'max-width:82%',
      msg.self ? 'align-self:flex-end' : 'align-self:flex-start',
      `align-items:${msg.self ? 'flex-end' : 'flex-start'}`,
    ].join(';');

    const author = document.createElement('div');
    author.textContent = msg.self ? 'ВЫ' : msg.authorName;
    author.style.cssText = [
      'margin-bottom:3px',
      `color:${msg.self ? this.accent.text : 'rgba(191,239,245,0.42)'}`,
      'font:700 7px/1 ui-monospace,monospace', 'letter-spacing:0.14em',
    ].join(';');

    const body = document.createElement('div');
    body.textContent = msg.text;
    body.style.cssText = [
      'padding:8px 11px',
      'border-radius:10px',
      'max-width:100%',
      'word-break:break-word',
      msg.self
        ? `border:1px solid ${this.accent.border}`
        : 'border:1px solid rgba(0,243,255,0.16)',
      `background:${msg.self ? this.accent.bubble : 'rgba(0,0,0,0.45)'}`,
      msg.self ? `box-shadow:0 0 14px ${this.accent.glow}` : 'none',
      'color:#BFEFF5',
      'font:11px/1.45 ui-monospace,monospace',
    ].join(';');

    const time = document.createElement('div');
    time.textContent = timeLabel(msg.at);
    time.style.cssText = [
      'margin-top:3px', 'color:rgba(191,239,245,0.25)',
      'font:7px/1 ui-monospace,monospace',
    ].join(';');

    wrap.appendChild(author);
    wrap.appendChild(body);
    wrap.appendChild(time);
    return wrap;
  }
}
