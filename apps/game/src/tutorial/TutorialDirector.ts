import type { World } from '@vb/sim';
import {
  FACTION_ENEMY,
  KIND_PRISM,
  KIND_PROJECTILE,
  KIND_SHARD,
  PLAYER_MAX_HP,
  fromInt,
  spawnPrism,
  spawnShard,
} from '@vb/sim';
import { TUTORIAL_STEPS, type TutorialContext } from './tutorialSteps';
import { TutorialOverlay } from './TutorialOverlay';

const SAFE_TIMER_TICKS = 600;
const WHISPER_TICKS = 300;

/**
 * Ведёт игрока по девяти шагам. Урон отключён, здоровье возвращается,
 * таймер сектора держится на безопасной отметке. На каждом шаге при
 * входе показывается одна фраза-шёпот, затем — обычная подсказка.
 */
export class TutorialDirector {
  active = false;
  index = 0;
  /** Пройденные шаги: используется для прогресса и достижений. */
  passed = 0;

  private readonly overlay: TutorialOverlay;
  private readonly onFinish: (completed: boolean) => void;

  private prevKills = 0;
  private prevDashCount = 0;
  private prevAiming = false;

  private killsGained = false;
  private cancelledDash = false;
  private whisperTicks = 0;

  private readonly ctx: TutorialContext = {
    killsGained: false,
    cancelledDash: false,
    coinPicked: false,
  };

  constructor(host: HTMLElement, onFinish: (completed: boolean) => void) {
    this.onFinish = onFinish;
    this.overlay = new TutorialOverlay(host, TUTORIAL_STEPS.length, {
      onSkip: () => this.finish(false),
      onDone: () => this.finish(true),
    });
  }

  begin(w: World): void {
    this.active = true;
    this.index = 0;
    this.passed = 0;
    this.killsGained = false;
    this.cancelledDash = false;
    this.whisperTicks = 0;

    const d = w.run;
    this.prevKills = d.kills;
    this.prevDashCount = d.dashCount;
    this.prevAiming = d.aiming;

    // Обучение начинается с чистого счётчика парирований.
    d.parryCount = 0;

    this.overlay.show();
    this.enterStep(w);
  }

  stop(): void {
    this.active = false;
    this.overlay.hide();
  }

  /** До шага симуляции: защита и подготовка арены. */
  beforeStep(w: World): void {
    if (!this.active) return;

    const d = w.run;
    if (d.sectorTicks < SAFE_TIMER_TICKS) d.sectorTicks = SAFE_TIMER_TICKS;
    if (d.compressing) d.compressing = false;

    const st = w.store;
    const p = w.playerIndex;
    if (p >= 0 && st.isAlive(p)) {
      st.hp[p] = fromInt(PLAYER_MAX_HP);
      st.sides[p] = 5;
    }
  }

  /** После шагов симуляции: проверка условия и переход. */
  tick(w: World): void {
    if (!this.active) return;

    const d = w.run;

    if (this.whisperTicks > 0) {
      this.whisperTicks--;
      this.overlay.setWhisper(this.whisperTicks > 0 ? TUTORIAL_STEPS[this.index].whisper : '');
    }

    this.killsGained = d.kills > this.prevKills;
    if (this.prevAiming && !d.aiming && d.dashCount === this.prevDashCount) {
      this.cancelledDash = true;
    }

    this.ctx.killsGained = this.killsGained;
    this.ctx.cancelledDash = this.cancelledDash;

    const step = TUTORIAL_STEPS[this.index];
    const done = step.done(w, this.ctx);

    this.prevKills = d.kills;
    this.prevDashCount = d.dashCount;
    this.prevAiming = d.aiming;

    if (!done) return;

    this.passed++;

    if (this.index >= TUTORIAL_STEPS.length - 1) {
      this.finish(true);
      return;
    }

    this.index++;
    this.enterStep(w);
  }

  /** Вход в шаг: спавн врага, текст шёпота, обновление плашки. */
  private enterStep(w: World): void {
    const step = TUTORIAL_STEPS[this.index];
    const isFinal = this.index >= TUTORIAL_STEPS.length - 1;

    this.whisperTicks = WHISPER_TICKS;

    this.overlay.setStep(this.index, step.title, step.hint, isFinal);
    this.overlay.setWhisper(step.whisper);

    if (!step.spawn) return;

    if (step.id === 'kill' || step.id === 'charges' || step.id === 'overdrive') {
      if (this.countEnemies(w) === 0) spawnShard(w);
      return;
    }

    if (step.id === 'parry') {
      if (!this.hasPrism(w) && !this.hasEnemyProjectile(w)) spawnPrism(w);
      return;
    }

    if (step.id === 'grains') {
      if (this.countEnemies(w) === 0) spawnShard(w);
    }
  }

  private finish(completed: boolean): void {
    this.stop();
    this.onFinish(completed);
  }

  private countEnemies(w: World): number {
    const st = w.store;
    let n = 0;

    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (st.faction[i] !== FACTION_ENEMY) continue;
      if (st.kind[i] === KIND_PROJECTILE) continue;
      n++;
    }

    return n;
  }

  private hasPrism(w: World): boolean {
    const st = w.store;
    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 1 && st.kind[i] === KIND_PRISM) return true;
    }
    return false;
  }

  private hasEnemyProjectile(w: World): boolean {
    const st = w.store;
    for (let i = 0; i < st.capacity; i++) {
      if (st.alive[i] === 0) continue;
      if (st.kind[i] !== KIND_PROJECTILE) continue;
      if (st.faction[i] === FACTION_ENEMY) return true;
    }
    return false;
  }
}

void KIND_SHARD;
