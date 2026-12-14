import { equippedHue, perkById } from '../clan/ClanPerks';

const CLAN_KEY = 'vb.clan.v1';

/**
 * Оформление, которое клан надет прямо сейчас. Читается из сохранения
 * клана и кэшируется по строке: рендерер может спрашивать каждый кадр,
 * разбор JSON происходит только при реальном изменении.
 */
export interface ClanFx {
  trailHue: number;
  auraHue: number;
  hudHue: number;
  themeHue: number;
  /** Открытая ступень набора эмоций: 0 — базовые. */
  emoteTier: number;
}

const NONE: ClanFx = { trailHue: -1, auraHue: -1, hudHue: -1, themeHue: -1, emoteTier: 0 };

let cachedRaw: string | null = null;
let cachedFx: ClanFx = { ...NONE };

function emoteTierOf(equipped: Record<string, string>): number {
  const id = equipped['emote'];
  if (id === undefined) return 0;

  const p = perkById(id);
  return p === null ? 0 : p.tier;
}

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
      emoteTier: emoteTierOf(eq),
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

/** Сброс кэша — например, после выхода из клана. */
export function invalidateClanFx(): void {
  cachedRaw = null;
  cachedFx = { ...NONE };
}
