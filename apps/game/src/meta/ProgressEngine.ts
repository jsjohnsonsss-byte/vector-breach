import {
  ACHIEVEMENTS,
  achievementById,
  metricValue,
  type MetricsSource,
} from './achievements';
import type { SaveStore } from '../save/SaveStore';
import type { World } from '@vb/sim';

export interface UnlockedInfo {
  id: string;
  title: string;
  rewardBits: number;
}

/**
 * Начисление прогресса после забега: опыт, уровень, достижения.
 * Достижения проверяются накопительно, поэтому одна удачная попытка
 * может закрыть сразу несколько ступеней.
 */
export class ProgressEngine {
  /** Опыт до следующего уровня (для полоски в профиле). */
  xpToNext(level: number): number {
    return 45 * level * level;
  }

  /** Уровень по общему опыту. */
  levelFromXp(xp: number): number {
    const lvl = Math.floor(Math.sqrt(Math.max(0, xp) / 45)) + 1;
    return lvl < 1 ? 1 : lvl > 1000 ? 1000 : lvl;
  }

  applyRun(world: World, save: SaveStore): UnlockedInfo[] {
    const data = save.data;
    const run = world.run;

    const gainedXp =
      run.kills * 2 +
      run.parryCount * 5 +
      run.sectorIndex * 25 +
      Math.floor(run.score / 50);

    data.progress.xp += gainedXp;
    data.progress.level = this.levelFromXp(data.progress.xp);

    const peak = run.bestOverdriveQ / 1024;
    if (peak > data.stats.maxOverdrive) data.stats.maxOverdrive = peak;
    if (run.kills > data.stats.bestCombo) data.stats.bestCombo = run.kills;
    data.stats.deaths++;
    data.stats.totalCash += run.cash;

    const unlocked: UnlockedInfo[] = [];
    const src: MetricsSource = data;

    for (const a of ACHIEVEMENTS) {
      if (data.meta.achievements.indexOf(a.id) >= 0) continue;
      if (metricValue(src, a.metric) < a.step) continue;

      data.meta.achievements.push(a.id);
      data.totals.bits += a.rewardBits;
      unlocked.push({ id: a.id, title: a.title, rewardBits: a.rewardBits });
    }

    save.commit();
    void achievementById;
    return unlocked;
  }

  /** Счётчик открытых достижений. */
  unlockedCount(save: SaveStore): number {
    return save.data.meta.achievements.length;
  }
}
