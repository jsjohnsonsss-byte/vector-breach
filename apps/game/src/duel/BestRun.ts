import type { RunReplay } from '@vb/sim';

const KEY = 'vb.bestrun.v1';

/** Лучшая запись забега: с ней бежит призрак в «Дуэли». */
export function saveBestReplay(replay: RunReplay, score: number): void {
  try {
    const prev = loadBestEntry();
    if (prev !== null && prev.score >= score) return;

    localStorage.setItem(KEY, JSON.stringify({ score, replay }));
  } catch {
    // приватный режим или переполнение — просто не сохраняем
  }
}

export interface BestEntry {
  score: number;
  replay: RunReplay;
}

export function loadBestEntry(): BestEntry | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;

    const parsed = JSON.parse(raw) as Partial<BestEntry>;
    if (typeof parsed.score !== 'number') return null;
    if (parsed.replay === undefined || parsed.replay === null) return null;
    if (!Array.isArray(parsed.replay.commands)) return null;

    return { score: parsed.score, replay: parsed.replay };
  } catch {
    return null;
  }
}
