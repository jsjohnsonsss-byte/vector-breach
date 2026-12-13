import type { SettingsStore } from '../settings/SettingsStore';
import { t } from '../ui/i18n';

export interface SettingsActions {
  onBack: () => void;
  onResetProgress: () => void;
  /** Проверка кодовой фразы: true — доступ открыт. */
  tryUnlock: (code: string) => boolean;
  /** Вызывается после успешного открытия доступа. */
  onUnlocked: () => void;
}

/**
 * Настройки: управление, видео, звук, доступ, прочее.
 * Раздел «Доступ» — единственная дверь в локальную админку.
 */
export class SettingsScreen {
  private readonly root: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly store: SettingsStore;
  private readonly actions: SettingsActions;
  private built = false;

  constructor(host: HTMLElement, store: SettingsStore, actions: SettingsActions) {
    this.store = store;
    this.actions = actions;

    this.root = document.createElement('div');
    this.root.style.cssText = [
      'position:fixed', 'inset:0', 'display:none', 'flex-direction:column',
      'background:rgba(5,5,8,0.97)', 'z-index:9991',
      'font-family:ui-monospace,monospace', 'color:#9fe9f2',
      'pointer-events:auto',
    ].join(';');

    const head = document.createElement('div');
    head.style.cssText = [
      'display:flex', 'align-items:center', 'gap:12px',
      'padding:calc(12px + env(safe-area-inset-top)) 16px 12px',
      'border-bottom:1px solid rgba(0,243,255,0.18)',
    ].join(';');

    const back = document.createElement('button');
    back.textContent = t('back');
    back.style.cssText = [
      'padding:8px 14px', 'border-radius:7px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.45)', 'color:#00F3FF',
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.14em', 'cursor:pointer',
    ].join(';');
    back.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      actions.onBack();
    });

    const caption = document.createElement('div');
    caption.textContent = t('settings');
    caption.style.cssText = 'font:700 13px/1 ui-monospace,monospace;letter-spacing:0.18em';

    head.appendChild(back);
    head.appendChild(caption);

    this.list = document.createElement('div');
    this.list.style.cssText = [
      'flex:1', 'overflow-y:auto',
      'padding:14px 16px calc(24px + env(safe-area-inset-bottom))',
      '-webkit-overflow-scrolling:touch',
    ].join(';');

    this.root.appendChild(head);
    this.root.appendChild(this.list);
    host.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    if (visible && !this.built) {
      this.built = true;
      this.rebuild();
    }
    this.root.style.display = visible ? 'flex' : 'none';
  }

  private rebuild(): void {
    this.list.textContent = '';
    const s = this.store.current;

    this.section('УПРАВЛЕНИЕ');

    this.segmented(
      'Схема прицеливания',
      [
        { id: 'slingshot', label: 'РОГАТКА' },
        { id: 'pointer', label: 'УКАЗКА' },
      ],
      s.aimScheme,
      (id) => {
        this.store.set('aimScheme', id === 'pointer' ? 'pointer' : 'slingshot');
        this.rebuild();
      },
    );

    this.slider(
      'Дальность предпросмотра',
      0,
      3,
      1,
      s.predictionBounces,
      (v) => this.store.set('predictionBounces', v),
      (v) => `${v} отск.`,
    );

    this.section('ВИДЕО');

    this.toggle('Safe Visuals (вспышки ≤ 3 Гц)', s.safeVisuals, () => {
      this.store.set('safeVisuals', !this.store.current.safeVisuals);
      this.rebuild();
    });

    this.toggle('Outdoor Mode (высокий контраст)', s.outdoorMode, () => {
      this.store.set('outdoorMode', !this.store.current.outdoorMode);
      this.rebuild();
    });

    this.section('ЗВУК');

    this.slider('Мастер', 0, 100, 5, s.masterVolume, (v) => this.store.set('masterVolume', v), (v) => `${v}`);
    this.slider('Музыка', 0, 100, 5, s.musicVolume, (v) => this.store.set('musicVolume', v), (v) => `${v}`);
    this.slider('Эффекты', 0, 100, 5, s.sfxVolume, (v) => this.store.set('sfxVolume', v), (v) => `${v}`);

    this.note(t('soundSoon'));

    this.section(t('access'));
    this.accessBlock();

    this.section('ПРОЧЕЕ');

    this.slider('Виброотклик', 0, 100, 5, s.haptics, (v) => this.store.set('haptics', v), (v) => `${v}`);

    this.button('Сбросить прогресс', false, () => {
      this.actions.onResetProgress();
      this.note('Прогресс сброшен');
    });
  }

  /** Поле кодовой фразы. Ответ показывается под полем. */
  private accessBlock(): void {
    const row = this.row(t('accessHint'));

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;gap:6px;align-items:center;min-width:52%';

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 40;
    input.placeholder = t('accessCode');
    input.style.cssText = [
      'flex:1', 'min-width:0', 'padding:7px 9px', 'border-radius:6px',
      'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.3)',
      'color:#BFEFF5', 'font:10px/1.2 ui-monospace,monospace', 'outline:none',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());

    const btn = document.createElement('button');
    btn.textContent = t('accessOpen');
    btn.style.cssText = [
      'padding:7px 10px', 'border-radius:6px', 'background:transparent',
      'border:1px solid rgba(0,243,255,0.6)', 'color:#00F3FF',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em', 'cursor:pointer',
    ].join(';');
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const ok = this.actions.tryUnlock(input.value);
      input.value = '';
      this.note(ok ? t('accessOk') : t('accessBad'));
      if (ok) this.actions.onUnlocked();
    });

    wrap.appendChild(input);
    wrap.appendChild(btn);
    row.appendChild(wrap);
  }

  private section(title: string): void {
    const el = document.createElement('div');
    el.textContent = title;
    el.style.cssText = [
      'margin:18px 0 8px', 'color:rgba(0,243,255,0.75)',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.22em',
    ].join(';');
    this.list.appendChild(el);
  }

  private row(label: string): HTMLDivElement {
    const el = document.createElement('div');
    el.style.cssText = [
      'display:flex', 'align-items:center', 'justify-content:space-between',
      'gap:12px', 'padding:11px 0',
      'border-bottom:1px solid rgba(0,243,255,0.09)',
      'font:12px/1.35 ui-monospace,monospace',
    ].join(';');

    const cap = document.createElement('div');
    cap.textContent = label;
    cap.style.cssText = 'color:#BFEFF5;flex:1';

    el.appendChild(cap);
    this.list.appendChild(el);
    return el;
  }

  private note(text: string): void {
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = [
      'margin:10px 0 2px', 'color:rgba(191,239,245,0.42)',
      'font:10px/1.4 ui-monospace,monospace', 'letter-spacing:0.04em',
    ].join(';');
    this.list.appendChild(el);
  }

  private segmented(
    label: string,
    options: { id: string; label: string }[],
    value: string,
    onPick: (id: string) => void,
  ): void {
    const row = this.row(label);
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;gap:6px';

    for (const opt of options) {
      const active = opt.id === value;
      const b = document.createElement('button');
      b.textContent = opt.label;
      b.style.cssText = [
        'padding:7px 11px', 'border-radius:6px', 'cursor:pointer',
        `border:1px solid ${active ? 'rgba(0,243,255,0.8)' : 'rgba(0,243,255,0.22)'}`,
        `color:${active ? '#00F3FF' : 'rgba(191,239,245,0.6)'}`,
        'background:transparent',
        'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
      ].join(';');
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        onPick(opt.id);
      });
      wrap.appendChild(b);
    }

    row.appendChild(wrap);
  }

  private toggle(label: string, value: boolean, onFlip: () => void): void {
    const row = this.row(label);
    const b = document.createElement('button');
    b.textContent = value ? 'ВКЛ' : 'ВЫКЛ';
    b.style.cssText = [
      'min-width:62px', 'padding:7px 10px', 'border-radius:6px', 'cursor:pointer',
      `border:1px solid ${value ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.22)'}`,
      `color:${value ? '#00F3FF' : 'rgba(191,239,245,0.55)'}`,
      'background:transparent',
      'font:700 10px/1 ui-monospace,monospace', 'letter-spacing:0.1em',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onFlip();
    });
    row.appendChild(b);
  }

  private slider(
    label: string,
    min: number,
    max: number,
    step: number,
    value: number,
    onInput: (v: number) => void,
    fmt: (v: number) => string,
  ): void {
    const row = this.row(label);

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:52%';

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.style.cssText = 'flex:1;accent-color:#00F3FF;height:20px';

    const val = document.createElement('span');
    val.textContent = fmt(value);
    val.style.cssText = 'min-width:52px;text-align:right;color:#00F3FF';

    input.addEventListener('input', () => {
      const v = Number(input.value);
      val.textContent = fmt(v);
      onInput(v);
    });
    input.addEventListener('pointerdown', (e) => e.stopPropagation());

    wrap.appendChild(input);
    wrap.appendChild(val);
    row.appendChild(wrap);
  }

  private button(label: string, primary: boolean, onTap: () => void): void {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = [
      'width:100%', 'margin-top:14px', 'padding:12px', 'border-radius:8px',
      'background:transparent',
      `border:1px solid ${primary ? 'rgba(0,243,255,0.8)' : 'rgba(191,239,245,0.25)'}`,
      `color:${primary ? '#00F3FF' : 'rgba(191,239,245,0.72)'}`,
      'font:700 12px/1 ui-monospace,monospace', 'letter-spacing:0.16em', 'cursor:pointer',
    ].join(';');
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onTap();
    });
    this.list.appendChild(b);
  }
}
