import type { World } from '@vb/sim';
import type { AudioEngine } from '@vb/audio';

/**
 * Связывает состояние симуляции со звуком, не меняя ни одной строки
 * в самой симуляции: сравнивает счётчики между кадрами и порождает
 * события. Комбо-нота считается здесь же.
 */
export class AudioBridge {
  private prevKills = 0;
  private prevParry = 0;
  private prevDash = 0;
  private prevPulse = 0;
  private prevHp = 0;
  private prevDead = false;
  private prevSector = 1;
  private prevCardPick = false;

  private combo = 0;
  private comboTicks = 0;

  constructor(private readonly audio: AudioEngine) {}

  reset(world: World): void {
    const d = world.run;
    const st = world.store;
    const p = world.playerIndex;

    this.prevKills = d.kills;
    this.prevParry = d.parryCount;
    this.prevDash = d.dashCount;
    this.prevPulse = d.pulseCount;
    this.prevHp = p >= 0 ? st.hp[p] : 0;
    this.prevDead = d.dead;
    this.prevSector = d.sectorIndex;
    this.prevCardPick = d.pendingCardPick;
    this.combo = 0;
    this.comboTicks = 0;
  }

  tick(world: World, dtMs: number): void {
    const d = world.run;
    const st = world.store;
    const p = world.playerIndex;

    if (this.comboTicks > 0) {
      this.comboTicks -= dtMs;
      if (this.comboTicks <= 0) this.combo = 0;
    }

    if (d.kills > this.prevKills) {
      const gained = d.kills - this.prevKills;
      for (let i = 0; i < gained; i++) {
        this.audio.kill(this.combo);
        if (this.combo < 9) this.combo++;
      }
      this.comboTicks = 1500;
    }

    if (d.parryCount > this.prevParry) this.audio.parry();
    if (d.dashCount > this.prevDash) this.audio.dash();

    if (d.pulseCount > this.prevPulse) {
      if (d.pulseCooldown > 80) this.audio.pulse();
      else this.audio.cooldownClick();
    }

    if (p >= 0) {
      if (st.hp[p] < this.prevHp) this.audio.hurt();
      this.prevHp = st.hp[p];
    }

    if (d.dead && !this.prevDead) this.audio.death();
    if (d.sectorIndex > this.prevSector) this.audio.sector();
    if (d.pendingCardPick && !this.prevCardPick) this.audio.card();

    this.prevKills = d.kills;
    this.prevParry = d.parryCount;
    this.prevDash = d.dashCount;
    this.prevPulse = d.pulseCount;
    this.prevDead = d.dead;
    this.prevSector = d.sectorIndex;
    this.prevCardPick = d.pendingCardPick;
  }
}
