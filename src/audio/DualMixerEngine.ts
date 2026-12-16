import { AudioRoutingMode, AudioSettings, AutomixTransitionStatus, DeckId } from '../types/dj';
import { DeckAudioEngine } from './DeckAudioEngine';

export class DualMixerEngine {
  public readonly ctx: AudioContext;
  public readonly deckA: DeckAudioEngine;
  public readonly deckB: DeckAudioEngine;

  private readonly masterBus: GainNode;
  private readonly masterVolGain: GainNode;
  private readonly masterAnalyser: AnalyserNode;
  private readonly masterBuf: Float32Array<ArrayBuffer>;

  private readonly cueBus: GainNode;
  private readonly cueMixCueGain: GainNode;
  private readonly cueMixMasterGain: GainNode;
  private readonly headphoneVolGain: GainNode;

  // Routing nodes
  private readonly splitMerger: ChannelMergerNode;
  private readonly masterMonoGain: GainNode;
  private readonly hpMonoGain: GainNode;
  private readonly hpStreamDest: MediaStreamAudioDestinationNode;
  private hpAudioEl: HTMLAudioElement | null = null;
  private masterStreamDest: MediaStreamAudioDestinationNode | null = null;
  private masterAudioEl: HTMLAudioElement | null = null;

  private crossfader = 0; // -1 (Deck A) .. 0 (Center) .. +1 (Deck B)
  private masterVolume = 0.85;
  private headphoneVolume = 0.85;
  private headphoneMix = 0.0;
  private routingMode: AudioRoutingMode = 'single';

  // Automix transition state
  private automixRaf: number | null = null;
  private automixStatus: AutomixTransitionStatus = {
    active: false,
    fromDeck: 'A',
    toDeck: 'B',
    progress: 0,
    remainingSeconds: 0,
    totalSeconds: 7.5,
  };

  constructor() {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx({ latencyHint: 'interactive' });

    this.deckA = new DeckAudioEngine('A', this.ctx);
    this.deckB = new DeckAudioEngine('B', this.ctx);

    this.masterBus = this.ctx.createGain();
    this.masterVolGain = this.ctx.createGain();
    this.masterVolGain.gain.value = this.masterVolume;

    this.masterAnalyser = this.ctx.createAnalyser();
    this.masterAnalyser.fftSize = 256;
    this.masterAnalyser.smoothingTimeConstant = 0.55;
    this.masterBuf = new Float32Array(this.masterAnalyser.fftSize);

    this.cueBus = this.ctx.createGain();
    this.cueMixCueGain = this.ctx.createGain();
    this.cueMixMasterGain = this.ctx.createGain();
    this.headphoneVolGain = this.ctx.createGain();
    this.headphoneVolGain.gain.value = this.headphoneVolume;

    this.splitMerger = this.ctx.createChannelMerger(2);
    this.masterMonoGain = this.ctx.createGain();
    this.hpMonoGain = this.ctx.createGain();
    this.hpStreamDest = this.ctx.createMediaStreamDestination();

    // Master path
    this.deckA.masterFeedGain.connect(this.masterBus);
    this.deckB.masterFeedGain.connect(this.masterBus);
    this.masterBus.connect(this.masterVolGain);
    this.masterVolGain.connect(this.masterAnalyser);

    // Headphone path
    this.deckA.cueFeedGain.connect(this.cueBus);
    this.deckB.cueFeedGain.connect(this.cueBus);
    this.cueBus.connect(this.cueMixCueGain);
    this.masterBus.connect(this.cueMixMasterGain);
    this.cueMixCueGain.connect(this.headphoneVolGain);
    this.cueMixMasterGain.connect(this.headphoneVolGain);

    this.applyCrossfaderGains();
    this.applyHeadphoneMix();
    this.connectRouting('single', '', '');
  }

  public async ensureResumed(): Promise<void> {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public getDeck(id: DeckId): DeckAudioEngine {
    return id === 'A' ? this.deckA : this.deckB;
  }

  public setCrossfader(val: number): void {
    this.crossfader = Math.max(-1, Math.min(1, val));
    this.applyCrossfaderGains();
  }

  public getCrossfader(): number {
    return this.crossfader;
  }

  private applyCrossfaderGains(): void {
    const xf = this.crossfader;
    const now = this.ctx.currentTime;
    // Equal-power crossfader curve (both decks at 100% in center, smooth cosine roll-off on opposite side)
    const gainA = xf <= 0 ? 1.0 : Math.cos(xf * Math.PI * 0.5);
    const gainB = xf >= 0 ? 1.0 : Math.cos(-xf * Math.PI * 0.5);

    this.deckA.masterFeedGain.gain.setTargetAtTime(gainA, now, 0.01);
    this.deckB.masterFeedGain.gain.setTargetAtTime(gainB, now, 0.01);
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1.2, vol));
    this.masterVolGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.012);
  }

  public setHeadphoneVolume(vol: number): void {
    this.headphoneVolume = Math.max(0, Math.min(1.2, vol));
    this.headphoneVolGain.gain.setTargetAtTime(this.headphoneVolume, this.ctx.currentTime, 0.012);
  }

  public setHeadphoneMix(mix: number): void {
    this.headphoneMix = Math.max(0, Math.min(1, mix));
    this.applyHeadphoneMix();
  }

  private applyHeadphoneMix(): void {
    const now = this.ctx.currentTime;
    this.cueMixCueGain.gain.setTargetAtTime(1 - this.headphoneMix, now, 0.012);
    this.cueMixMasterGain.gain.setTargetAtTime(this.headphoneMix, now, 0.012);
  }

  public async configureAudio(settings: AudioSettings): Promise<string | null> {
    this.setMasterVolume(settings.masterVolume);
    this.setHeadphoneVolume(settings.headphoneVolume);
    this.setHeadphoneMix(settings.headphoneMix);
    return this.connectRouting(settings.routingMode, settings.masterDeviceId, settings.headphoneDeviceId);
  }

  private async connectRouting(
    mode: AudioRoutingMode,
    masterDeviceId: string,
    headphoneDeviceId: string
  ): Promise<string | null> {
    this.routingMode = mode;

    // Disconnect previous routing sinks safely
    try {
      this.masterAnalyser.disconnect();
    } catch { /* ignore */ }
    try {
      this.headphoneVolGain.disconnect();
    } catch { /* ignore */ }
    try {
      this.splitMerger.disconnect();
    } catch { /* ignore */ }
    try {
      this.masterMonoGain.disconnect();
      this.hpMonoGain.disconnect();
    } catch { /* ignore */ }

    if (this.hpAudioEl) {
      this.hpAudioEl.pause();
      this.hpAudioEl.srcObject = null;
    }
    if (this.masterAudioEl) {
      this.masterAudioEl.pause();
      this.masterAudioEl.srcObject = null;
    }

    if (mode === 'split') {
      // Left channel = Master mono, Right channel = Headphone Cue mono
      this.masterAnalyser.connect(this.masterMonoGain);
      this.headphoneVolGain.connect(this.hpMonoGain);
      this.masterMonoGain.connect(this.splitMerger, 0, 0);
      this.hpMonoGain.connect(this.splitMerger, 0, 1);
      this.splitMerger.connect(this.ctx.destination);
      return null;
    }

    if (mode === 'dual') {
      // Master output -> default or chosen master sink; Headphones -> secondary <audio> element with setSinkId
      let warning: string | null = null;
      if (masterDeviceId && typeof (this.ctx as unknown as { setSinkId?: (id: string) => Promise<void> }).setSinkId === 'function') {
        try {
          await (this.ctx as unknown as { setSinkId: (id: string) => Promise<void> }).setSinkId(masterDeviceId);
        } catch {
          // Fallback to default destination
        }
      }
      this.masterAnalyser.connect(this.ctx.destination);

      if (headphoneDeviceId) {
        this.headphoneVolGain.connect(this.hpStreamDest);
        const audio = this.hpAudioEl ?? new Audio();
        audio.srcObject = this.hpStreamDest.stream;
        const audioWithSink = audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
        if (typeof audioWithSink.setSinkId === 'function') {
          try {
            await audioWithSink.setSinkId(headphoneDeviceId);
            await audio.play().catch(() => {});
            this.hpAudioEl = audio;
          } catch {
            warning = 'Brauzer ikinci nauşnik çıxışına icazə vermədi — Split rejimindən istifadə edə bilərsiniz.';
          }
        } else {
          warning = 'Bu brauzer 2-ci cihaz (setSinkId) rejimini dəstəkləmir. Split rejimi aktiv edə bilərsiniz.';
        }
      }
      return warning;
    }

    // Single mode: Master goes stereo to default destination
    if (masterDeviceId) {
      if (!this.masterStreamDest) {
        this.masterStreamDest = this.ctx.createMediaStreamDestination();
      }
      const audio = this.masterAudioEl ?? new Audio();
      const audioWithSink = audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
      if (typeof audioWithSink.setSinkId === 'function') {
        try {
          this.masterAnalyser.connect(this.masterStreamDest);
          audio.srcObject = this.masterStreamDest.stream;
          await audioWithSink.setSinkId(masterDeviceId);
          await audio.play().catch(() => {});
          this.masterAudioEl = audio;
          return null;
        } catch {
          // Fallback below
        }
      }
    }

    this.masterAnalyser.connect(this.ctx.destination);
    return null;
  }

  public async triggerTestTone(target: 'master' | 'headphone'): Promise<void> {
    await this.ensureResumed();
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(target === 'master' ? 523.25 : 587.33, now);
    osc.frequency.setValueAtTime(target === 'master' ? 659.25 : 783.99, now + 0.22);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.02);
    env.gain.setValueAtTime(0.18, now + 0.42);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(env);
    if (target === 'master') {
      env.connect(this.masterVolGain);
    } else {
      if (this.routingMode === 'single') {
        env.connect(this.masterVolGain);
      } else {
        env.connect(this.headphoneVolGain);
      }
    }

    osc.start(now);
    osc.stop(now + 0.56);
  }

  public getMasterPeak(): number {
    this.masterAnalyser.getFloatTimeDomainData(this.masterBuf);
    let max = 0;
    for (let i = 0; i < this.masterBuf.length; i += 2) {
      const a = Math.abs(this.masterBuf[i]);
      if (a > max) max = a;
    }
    return Math.min(1, max * 1.1);
  }

  public getAutomixStatus(): AutomixTransitionStatus {
    return { ...this.automixStatus };
  }

  public cancelAutomixTransition(): void {
    if (this.automixRaf !== null) {
      cancelAnimationFrame(this.automixRaf);
      this.automixRaf = null;
    }
    this.deckA.clearAutomixEqOffset();
    this.deckB.clearAutomixEqOffset();
    this.automixStatus = {
      ...this.automixStatus,
      active: false,
      progress: 0,
      remainingSeconds: 0,
    };
  }

  /**
   * Executes a smooth wedding-grade crossfade between fromDeck and toDeck over `durationSec` (e.g. 7-8 seconds).
   * Combines an equal-power S-curve crossfade with gentle bass-swap EQ blending so the transition is barely noticeable.
   */
  public async startAutomixTransition(options: {
    fromDeck: DeckId;
    toDeck: DeckId;
    durationSeconds: number;
    smoothBassSwap: boolean;
    onCrossfaderChange: (val: number) => void;
    onProgress?: (status: AutomixTransitionStatus) => void;
    onComplete?: () => void;
  }): Promise<void> {
    this.cancelAutomixTransition();
    await this.ensureResumed();

    const { fromDeck, toDeck, durationSeconds, smoothBassSwap, onCrossfaderChange, onProgress, onComplete } = options;
    const outDeck = this.getDeck(fromDeck);
    const inDeck = this.getDeck(toDeck);

    if (!inDeck.getSnapshot().hasTrack) return;

    const startXf = fromDeck === 'A' ? -1 : 1;
    const endXf = toDeck === 'A' ? -1 : 1;

    // Lock crossfader to outgoing deck before starting incoming deck
    this.setCrossfader(startXf);
    onCrossfaderChange(startXf);

    if (smoothBassSwap) {
      // Pre-scoop incoming track's bass slightly so both kicks don't clash at the start
      inDeck.setAutomixEqOffset(-12, -2, 0);
      outDeck.setAutomixEqOffset(0, 0, 0);
    }

    if (!inDeck.getSnapshot().isPlaying) {
      await inDeck.play();
    }

    const durationMs = Math.max(2000, durationSeconds * 1000);
    const startTime = performance.now();

    this.automixStatus = {
      active: true,
      fromDeck,
      toDeck,
      progress: 0,
      remainingSeconds: durationSeconds,
      totalSeconds: durationSeconds,
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      // Smooth sine-in-out S-curve for ultra-gentle wedding blend
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      const xf = startXf + (endXf - startXf) * eased;

      this.setCrossfader(xf);
      onCrossfaderChange(xf);

      if (smoothBassSwap) {
        // Outgoing track: gently reduce bass & highs in the second half so it melts out cleanly
        const outBassCut = t < 0.2 ? 0 : -14 * Math.min(1, (t - 0.2) / 0.65);
        const outMidCut = t < 0.45 ? 0 : -4 * ((t - 0.45) / 0.55);
        outDeck.setAutomixEqOffset(outBassCut, outMidCut, 0);

        // Incoming track: glide mid in early, swap bass smoothly around midpoint (0.35 -> 0.78)
        const inMid = t < 0.35 ? -2 * (1 - t / 0.35) : 0;
        const inBass =
          t < 0.3
            ? -12
            : t < 0.78
              ? -12 * (1 - (t - 0.3) / 0.48)
              : 0;
        inDeck.setAutomixEqOffset(inBass, inMid, 0);
      }

      const status: AutomixTransitionStatus = {
        active: t < 1,
        fromDeck,
        toDeck,
        progress: t,
        remainingSeconds: Math.max(0, (durationMs - elapsed) / 1000),
        totalSeconds: durationSeconds,
      };
      this.automixStatus = status;
      onProgress?.(status);

      if (t < 1) {
        this.automixRaf = requestAnimationFrame(tick);
      } else {
        this.automixRaf = null;
        outDeck.pause();
        outDeck.clearAutomixEqOffset();
        inDeck.clearAutomixEqOffset();
        this.setCrossfader(endXf);
        onCrossfaderChange(endXf);
        this.automixStatus = { ...status, active: false, progress: 1, remainingSeconds: 0 };
        onComplete?.();
      }
    };

    this.automixRaf = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.cancelAutomixTransition();
    this.deckA.dispose();
    this.deckB.dispose();
    void this.ctx.close();
  }
}
