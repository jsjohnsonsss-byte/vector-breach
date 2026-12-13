interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: Record<string, unknown>;
}

interface AppPlugin {
  addListener?: (event: string, cb: (data: unknown) => void) => unknown;
}

export class AndroidBridge {
  readonly native: boolean;
  private readonly cap: CapacitorGlobal | null;

  constructor() {
    const g = globalThis as unknown as { Capacitor?: CapacitorGlobal };
    this.cap = g.Capacitor ?? null;
    this.native = this.cap?.isNativePlatform?.() ?? false;
  }

  install(): void {
    const plugins = this.cap?.Plugins as Record<string, AppPlugin> | undefined;
    const app = plugins?.['App'];

    if (app && typeof app.addListener === 'function') {
      try {
        app.addListener('backButton', () => {
          window.dispatchEvent(new CustomEvent('vb:back'));
        });
        app.addListener('appStateChange', (data: unknown) => {
          window.dispatchEvent(new CustomEvent('vb:lifecycle', { detail: data }));
        });
      } catch {
        // плагин недоступен — работаем как обычная страница
      }
    }

    document.addEventListener('visibilitychange', () => {
      window.dispatchEvent(new CustomEvent('vb:lifecycle', { detail: { isActive: !document.hidden } }));
    });

    const doc = document as unknown as { addEventListener: (t: string, f: (e: Event) => void) => void };
    doc.addEventListener('gesturestart', (e: Event) => e.preventDefault());
    document.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    document.documentElement.classList.toggle('is-native', this.native);
  }
}
