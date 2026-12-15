import { getSharedAudio } from '@vb/audio';
import type { SettingsStore } from '../settings/SettingsStore';
import { MusicScreen } from './MusicScreen';
import { LANG_OPTIONS, setLang, t, type Lang } from '../ui/i18n';
import {
  btn,
  cardEl,
  numField,
  sectionTitle,
  segmentedRow,
  sliderRow,
  toggleRow,
  screenShell,
} from '../ui/kit';

export interface SettingsActions {
  onBack: () => void;
  onResetProgress: () => void;
  tryUnlock: (code: string) => boolean;
  onUnlocked: () => void;
}

/**
 * Настройки: управление, видео, звук, язык, доступ, сброс. Отсюда же
 * открывается выбор музыки на каждую сложность.
 */
export class SettingsScreen {
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly store: SettingsStore;
  private readonly actions: SettingsActions;
  private readonly music: MusicScreen;
  private built = false;

  constructor(host: HTMLElement, store: SettingsStore, actions: SettingsActions) {
    this.store = store;
    this.actions = actions;

    const shell = screenShell('НАСТРОЙКИ', actions.onBack);
    this.root = shell.root;
    this.body = shell.body;
    host.appendChild(this.root);

    this.music = new MusicScreen(host, () => {
      this.music.setVisible(false);
      this.setVisible(true);
    });
  }

  setVisible(visible: boolean): void {
    if (visible && !this.built) {
      this.built = true;
      this.render();
    }
    this.root.style.display = visible ? 'flex' : 'none';
    if (!visible) this.music.setVisible(false);
  }

  private render(): void {
    this.body.textContent = '';
    const s = this.store.current;

    this.body.appendChild(sectionTitle(t('language')));
    const langCard = cardEl();
    langCard.appendChild(
      segmentedRow(
        t('language'),
        LANG_OPTIONS.map((o) => ({ id: o.id, label: o.label })),
        this.currentLang(),
        (id) => {
          setLang(id as Lang);
          this.render();
        },
      ),
    );
    this.body.appendChild(langCard);

    this.body.appendChild(sectionTitle(t('controls')));
    const ctrl = cardEl();
    ctrl.appendChild(
      segmentedRow(
        t('aimScheme'),
        [
          { id: 'slingshot', label: t('aimSlingshot') },
          { id: 'pointer', label: t('aimPointer') },
        ],
        s.aimScheme,
        (id) => {
          this.store.set('aimScheme', id === 'pointer' ? 'pointer' : 'slingshot');
          this.render();
        },
      ),
    );
    ctrl.appendChild(
      sliderRow(t('prediction'), 0, 3, 1, s.predictionBounces, (v) => `${v}`, (v) => {
        this.store.set('predictionBounces', v);
      }),
    );
    this.body.appendChild(ctrl);

    this.body.appendChild(sectionTitle(t('video')));
    const video = cardEl();
    video.appendChild(
      toggleRow(t('safeVisuals'), s.safeVisuals, () => {
        this.store.set('safeVisuals', !this.store.current.safeVisuals);
        this.render();
      }),
    );
    video.appendChild(
      toggleRow(t('outdoor'), s.outdoorMode, () => {
        this.store.set('outdoorMode', !this.store.current.outdoorMode);
        this.render();
      }),
    );
    this.body.appendChild(video);

    this.body.appendChild(sectionTitle(t('sound')));
    const sound = cardEl();
    sound.appendChild(sliderRow(t('master'), 0, 100, 5, s.masterVolume, (v) => `${v}`, (v) => {
      this.store.set('masterVolume', v);
    }));
    sound.appendChild(sliderRow(t('musicVol'), 0, 100, 5, s.musicVolume, (v) => `${v}`, (v) => {
      this.store.set('musicVolume', v);
    }));
    sound.appendChild(sliderRow(t('sfxVol'), 0, 100, 5, s.sfxVolume, (v) => `${v}`, (v) => {
      this.store.set('sfxVolume', v);
    }));
    sound.appendChild(numField(t('btOffset'), s.btOffsetMs, 0, 250, 5, (v) => {
      this.store.set('btOffsetMs', v);
      getSharedAudio()?.setBtOffsetMs(v);
    }));
    this.body.appendChild(sound);

    const musicBtn = btn(t('musicPick'), () => {
      this.setVisible(false);
      this.music.setVisible(true);
    }, { width: '100%' });
    musicBtn.style.marginTop = '10px';
    this.body.appendChild(musicBtn);

    this.body.appendChild(sectionTitle(t('access')));
    const access = cardEl(t('unlockCode'));

    const input = document.createElement('input');
    input.type = 'password';
    input.style.cssText = [
      'width:100%', 'box-sizing:border-box', 'padding:9px 11px', 'border-radius:8px',
      'background:rgba(0,10,14,0.9)', 'border:1px solid rgba(0,243,255,0.22)',
      'color:#BFEFF5', 'font:11px/1.3 ui-monospace,monospace', 'outline:none',
    ].join(';');
    input.addEventListener('pointerdown', (e) => e.stopPropagation());

    const msg = document.createElement('div');
    msg.style.cssText =
      'margin-top:7px;min-height:11px;font:8px/1.3 ui-monospace,monospace;letter-spacing:0.04em';

    const open = btn(t('unlockOpen'), () => {
      const ok = this.actions.tryUnlock(input.value);
      msg.textContent = ok ? t('unlockOk') : t('unlockBad');
      msg.style.color = ok ? 'rgba(0,255,156,0.8)' : 'rgba(255,0,85,0.8)';
      if (ok) this.actions.onUnlocked();
      input.value = '';
    }, { width: '100%' });
    open.style.marginTop = '8px';

    access.appendChild(input);
    access.appendChild(open);
    access.appendChild(msg);
    this.body.appendChild(access);

    this.body.appendChild(sectionTitle(t('other')));
    const misc = cardEl();
    misc.appendChild(
      sliderRow(t('haptics'), 0, 100, 5, s.haptics, (v) => `${v}%`, (v) => {
        this.store.set('haptics', v);
      }),
    );
    this.body.appendChild(misc);

    const reset = btn(t('resetProgress'), () => {
      this.actions.onResetProgress();
    }, { danger: true, width: '100%' });
    reset.style.marginTop = '10px';
    this.body.appendChild(reset);

    const note = document.createElement('div');
    note.textContent = t('resetHint');
    note.style.cssText =
      'margin-top:9px;color:rgba(191,239,245,0.3);font:8px/1.5 ui-monospace,monospace';
    this.body.appendChild(note);
  }

  private currentLang(): string {
    try {
      const raw = localStorage.getItem('vb.lang.v1');
      return raw === 'en' ? 'en' : 'ru';
    } catch {
      return 'ru';
    }
  }
}
