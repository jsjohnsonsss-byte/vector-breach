import { equippedHue } from '../clan/ClanPerks';

const CLAN_KEY = 'vb.clan.v1';

/**
 * Оформление, которое клан надет прямо сейчас. Читается из сохранения
 * клана и кэшируется по строке: рендерер может спрашивать каждый кадр,
 * разбор JSON происходит только при реальном изменении.
 */
export interface ClanFx {
  /** Шлейф рывка, -1 — без оформления. */
  trailHue: number;
  /** Ореол вокруг героя. */
  auraHue: number;
  /** Акцент HUD: заряды рывка. */
  hudHue: number;
  /** Общий оттенок раздела клана. */
  themeHue: number;
}

const NONE: ClanFx = { trailHue: -1, auraHue: -1, hudHue: -1, themeHue: -1 };

let cachedRaw: string | null = null;
let cachedFx: ClanFx = { ...NONE };

function compute(raw: string): ClanFx {
  try {
    const parsed = JSON.parse(raw) as { equipped?: Record<string, string> };
    const eq = parsed.equipped;

    if (eq === undefined || eq === null || typeof eq !== 'object') return { ...NONE };

    return {
      trailHue: equippedHue(eq, 'trail'),
      auraHue: equippedHue(eq, 'aura'),
      hudHue: equippedHue(eq, 'hud'),
      themeHue: equippedHue(eq, 'theme'),
    };
  } catch {
    return { ...NONE };
  }
}

export function getClanFx(): ClanFx {
  let raw: string | null = null;

  try {
    raw = localStorage.getItem(CLAN_KEY);
  } catch {
    raw = null;
  }

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedFx = raw === null ? { ...NONE } : compute(raw);
  }

  return cachedFx;
}

/** Принудительный сброс кэша — например, после выхода из клана. */
export function invalidateClanFx(): void {
  cachedRaw = null;
  cachedFx = { ...NONE };
}
