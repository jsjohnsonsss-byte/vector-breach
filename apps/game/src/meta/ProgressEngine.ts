import type { World } from '@vb/sim';
import type { SaveStore, SaveStats } from '../save/SaveStore';
import { ACH_FAMILIES, entries, familyById, type AchEntry } from './AchievementData';

export type MetricsSource = SaveStats;

export interface AchNotice {
  id: string;
  title: string;
  reward: number;
}

const CODEX_KEY = 'vb.codex.v1';
const CLAN_KEY = 'vb.clan.v1';
const TREE_KEY = 'vb.tree.v2';

function readNumber(key: string, field: string): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return 0;

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const v = parsed[field];
    return typeof v === 'number' ? v : 0;
  } catch {
    return 0;
  }
}

function readCodexCount(): number {
  try {
    const raw = localStorage.getItem(CODEX_KEY);
    if (raw === null) return 0;

    const parsed = JSON.parse(raw) as { seen?: unknown };
    return Array.isArray(parsed.seen) ? parsed.seen.length : 0;
  } catch {
    return 0;
  }
}

function readTreeLevels(): number {
  try {
    const raw = localStorage.getItem(TREE_KEY);
    if (raw === null) return 0;

    const parsed = JSON.parse(raw) as { boosts?: unknown; attrs?: unknown };
    let sum = 0;

    if (Array.isArray(parsed.boosts)) {
      for (const v of parsed.boosts) if (typeof v === 'number') sum += v;
    }
    if (Array.isArray(parsed.attrs)) {
      for (const v of parsed.attrs) if (typeof v === 'number') sum += v;
    }

    return sum;
  } catch {
    return 0;
  }
}

export function xpForLevel(level: number): number {
  return Math.round(80 * Math.pow(Math.max(1, level), 1.35));
}

/**
 * Прогресс аккаунта и достижения. Вызывается после забега: обновляет
 * метрики, начисляет опыт и возвращает новые достижения для тоста.
 */
export class ProgressEngine {
  applyRun(world: World, save: SaveStore): AchNotice[] {
    const r = world.run;
    const d = save.data;

    save.syncStats({
      runs: d.totals.runs,
      kills: d.totals.kills,
      parries: d.totals.parries,
      deaths: d.totals.deaths,
      bestSector: d.best.sector,
      bestScore: d.best.score,
      peakOverdrive: Math.max(1, r.bestOverdriveQ / 1024),
      codexFound: readCodexCount(),
      clanLevel: readNumber(CLAN_KEY, 'level'),
      treeLevels: readTreeLevels(),
      bitsEarned: d.totals.bits,
    });

    const xp = Math.max(0, r.score) + r.parryCount * 4 + r.sectorIndex * 25;
    d.progress.xp += xp;

    let guard = 0;
    while (d.progress.xp >= xpForLevel(d.progress.level) && guard < 200) {
      d.progress.xp -= xpForLevel(d.progress.level);
      d.progress.level++;
      guard++;
    }

    save.commit();

    return this.collectNew(save);
  }

  private collectNew(save: SaveStore): AchNotice[] {
    const d = save.data;
    const list = entries(d.stats, d.meta.achievements);
    const out: AchNotice[] = [];

    for (const e of list) {
      if (!e.reached) continue;
      if (d.meta.notified.indexOf(e.id) >= 0) continue;

      d.meta.notified.push(e.id);

      const fam = familyById(e.familyId);
      out.push({
        id: e.id,
        title: fam === null ? e.id : `${fam.name} · ${e.tier}`,
        reward: e.reward,
      });
    }

    if (out.length > 0) save.commit();
    return out;
  }

  list(save: SaveStore): AchEntry[] {
    return entries(save.data.stats, save.data.meta.achievements);
  }
}

void ACH_FAMILIES;
