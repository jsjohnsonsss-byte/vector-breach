import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * Мост к нативной оболочке. Регистрация слушателя backButton перехватывает
 * системную кнопку «Назад»: без него Capacitor просто закрывает приложение.
 */
export class AndroidBridge {
  readonly native: boolean;

  constructor() {
    this.native = Capacitor.isNativePlatform();
  }

  install(): void {
    try {
      App.addListener('backButton', () => {
        window.dispatchEvent(new CustomEvent('vb:back'));
      });
      App.addListener('appStateChange', (state) => {
        window.dispatchEvent(new CustomEvent('vb:lifecycle', { detail: state }));
      });
    } catch {
      // веб-сборка: событий backButton не бывает
    }

    document.addEventListener('visibilitychange', () => {
      window.dispatchEvent(
        new CustomEvent('vb:lifecycle', { detail: { isActive: !document.hidden } }),
      );
    });

    const doc = document as unknown as {
      addEventListener: (t: string, f: (e: Event) => void) => void;
    };
    doc.addEventListener('gesturestart', (e: Event) => e.preventDefault());
    document.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length > 1) e.preventDefault();
      },
      { passive: false },
    );

    document.documentElement.classList.toggle('is-native', this.native);
  }
}
