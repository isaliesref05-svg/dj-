export class ThreeBandEq {
  private readonly ctx: AudioContext;
  public readonly input: GainNode;
  public readonly output: GainNode;

  private readonly lowFilter: BiquadFilterNode;
  private readonly midFilter: BiquadFilterNode;
  private readonly highFilter: BiquadFilterNode;

  private lowDb = 0;
  private midDb = 0;
  private highDb = 0;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.output = ctx.createGain();

    this.lowFilter = ctx.createBiquadFilter();
    this.lowFilter.type = 'lowshelf';
    this.lowFilter.frequency.value = 140;
    this.lowFilter.gain.value = 0;

    this.midFilter = ctx.createBiquadFilter();
    this.midFilter.type = 'peaking';
    this.midFilter.frequency.value = 1000;
    this.midFilter.Q.value = 0.8;
    this.midFilter.gain.value = 0;

    this.highFilter = ctx.createBiquadFilter();
    this.highFilter.type = 'highshelf';
    this.highFilter.frequency.value = 6500;
    this.highFilter.gain.value = 0;

    this.input.connect(this.lowFilter);
    this.lowFilter.connect(this.midFilter);
    this.midFilter.connect(this.highFilter);
    this.highFilter.connect(this.output);
  }

  public setGains(lowDb: number, midDb: number, highDb: number): void {
    const now = this.ctx.currentTime;
    const clampedLow = Math.max(-24, Math.min(6, lowDb));
    const clampedMid = Math.max(-24, Math.min(6, midDb));
    const clampedHigh = Math.max(-24, Math.min(6, highDb));

    if (Math.abs(clampedLow - this.lowDb) > 0.02) {
      this.lowDb = clampedLow;
      this.lowFilter.gain.setTargetAtTime(clampedLow, now, 0.015);
    }
    if (Math.abs(clampedMid - this.midDb) > 0.02) {
      this.midDb = clampedMid;
      this.midFilter.gain.setTargetAtTime(clampedMid, now, 0.015);
    }
    if (Math.abs(clampedHigh - this.highDb) > 0.02) {
      this.highDb = clampedHigh;
      this.highFilter.gain.setTargetAtTime(clampedHigh, now, 0.015);
    }
  }

  public getGains(): { low: number; mid: number; high: number } {
    return { low: this.lowDb, mid: this.midDb, high: this.highDb };
  }
}
