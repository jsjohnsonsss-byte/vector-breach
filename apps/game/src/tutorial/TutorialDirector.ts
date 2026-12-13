import type { World } from '@vb/sim';
import {
  FACTION_ENEMY,
  KIND_PRISM,
  KIND_PROJECTILE,
  PLAYER_MAX_HP,
  fromInt,
  spawnPrism,
  spawnShard,
} from '@vb/sim';
import { TUTORIAL_STEPS, type TutorialContext } from './tutorialSteps';
import { TutorialOverlay } from './TutorialOverlay';

/**
 * Ведёт игрока по восьми шагам. Вмешательство в мир минимальное:
 * здоровье восстанавливается каждый кадр (умереть нельзя), таймер
 * сектора не даёт стенам сжаться, а на шагах с врагами появляется
 * нужный противник, если его нет.
 */
export class TutorialDirector {
  active = false;
  index = 0;

  private readonly overlay: TutorialOverlay;
  private readonly onFinish: (completed: boolean) => void;

  private prevKills = 0;
  private prevParry = 0;
  private prevDashCount = 0;
  private prevAiming = false;

  private killsGained = false;
  private ricochetKill = false;
  private cancelledDash = false;

  private readonly ctx: TutorialContext = {
    killsGained: false,
    ricochetKill: false,
    cancelledDash: false,
  };

  constructor(host: HTMLElement, onFinish: (completed: boolean) => void) {
    this.onFinish = onFinish;
    this.overlay = new TutorialOverlay(host, {
      onSkip: () => this.finish(false),
      onDone: () => this.finish(true),
    });
  }

  begin(w: World): void {
    this.active = true;
    this.index = 0;
    this.killsGained = false;
    this.ricochetKill = false;
    this.cancelledDash = false;

    const d = w.run;
    this.prevKills = d.kills;
    this.prevParry = d.parryCount;
    this.prevDashCount = d.dashCount;
    this.prevAiming = d.aiming;

    this.overlay.show();
    this.render();
  }

  stop(): void {
    this.active = false;
    this.overlay.hide();
  }

  /** До шага симуляции: неуязвимость, страховка таймера, нужный враг. */
  beforeStep(w: World): void {
    if (!this.active) return;

    const d = w.run;
    if (d.sectorTicks < 600) d.sectorTicks = 600;

    const st = w.store;
    const p = w.playerIndex;
    if (p >= 0 && st.isAlive(p)) {
      st.hp[p] = fromInt(PLAYER_MAX_HP);
      st.sides[p] = 5;
    }

    const step = TUTORIAL_STEPS[this.index];
    if (step.id === 'kill' && this.countEnemies(w) === 0) {
      spawnShard(w);
    }
    if (step.id === 'parry' && !this.hasPrism(w) && !this.hasEnemyProjectile(w)) {
      spawnPrism(w);
    }
  }

  /** После шагов симуляции: проверка условий и переход к следующему шагу. */
  tick(w: World): void {
    if (!this.active) return;

    const d = w.run;

    this.killsGained = d.kills > this.prevKills;
    if (this.killsGained && d.dashBounces >= 2) this.ricochetKill = true;
    if (this.prevAiming && !d.aiming && d.dashCount === this.prevDashCount) {
      this.cancelledDash = true;
    }

    this.ctx.killsGained = this.killsGained;
    this.ctx.ricochetKill = this.ricochetKill;
    this.ctx.cancelledDash = this.cancelledDash;

    const step = TUTORIAL_STEPS[this.index];
    const done = step.done(w, this.ctx);

    this.prevKills = d.kills;
    this.prevParry = d.parryCount;
    this.prevDashCount = d.dashCount;
    this.prevAiming = d.aiming;

    if (!done) return;

    if (this.index >= TUTORIAL_STEPS.length - 1) {
      this.finish(true);
      return;
    }

    this.index++;
    this.render();
  }

  private render(): void {
    const step = TUTORIAL_STEPS[this.index];
    const isFinal = this.index >= TUTORIAL_STEPS.length - 1;
    this.overlay.setStep(this.index, step.title, step.hint, isFinal);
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
