import { DeckId, DeckSnapshot, EqSettings } from '../types/dj';
import { ThreeBandEq } from './ThreeBandEq';

export class DeckAudioEngine {
  public readonly id: DeckId;
  private readonly ctx: AudioContext;
  private readonly eq: ThreeBandEq;
  private readonly channelGain: GainNode;
  private readonly sourceEnvelopeGain: GainNode;
  public readonly masterFeedGain: GainNode;
  public readonly cueFeedGain: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly analyserBuf: Float32Array<ArrayBuffer>;

  private sourceNode: AudioBufferSourceNode | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private waveformPeaks: number[] | null = null;

  private trackId: string | null = null;
  private trackTitle = 'Mahnı seçilməyib';
  private isDecoding = false;
  private isPlaying = false;

  private playStartCtxTime = 0;
  private playStartOffset = 0;
  private pausedOffset = 0;
  private durationSeconds = 0;
  private cuePointSeconds = 0;

  private volume = 1.0;
  private speed = 1.0;
  private userEq: EqSettings = { low: 0, mid: 0, high: 0 };
  private automixEqOffset: EqSettings = { low: 0, mid: 0, high: 0 };
  private cueToHeadphones = false;
  private manualStopFlag = false;

  public onTrackEnded?: (deckId: DeckId) => void;
  public onTrackLoaded?: (deckId: DeckId, durationSeconds: number) => void;

  constructor(id: DeckId, ctx: AudioContext) {
    this.id = id;
    this.ctx = ctx;

    this.sourceEnvelopeGain = ctx.createGain();
    this.sourceEnvelopeGain.gain.value = 1.0;

    this.eq = new ThreeBandEq(ctx);

    this.channelGain = ctx.createGain();
    this.channelGain.gain.value = this.volume;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.55;
    this.analyserBuf = new Float32Array(this.analyser.fftSize);

    this.masterFeedGain = ctx.createGain();
    this.masterFeedGain.gain.value = 1.0;

    this.cueFeedGain = ctx.createGain();
    this.cueFeedGain.gain.value = 0.0;

    // Graph: source -> sourceEnvelope -> EQ -> channelGain -> analyser -> [masterFeedGain, cueFeedGain]
    this.sourceEnvelopeGain.connect(this.eq.input);
    this.eq.output.connect(this.channelGain);
    this.channelGain.connect(this.analyser);
    this.analyser.connect(this.masterFeedGain);
    this.analyser.connect(this.cueFeedGain);
  }

  public async loadFile(file: Blob, title: string, trackId: string): Promise<number> {
    this.stopSourceOnly();
    this.isPlaying = false;
    this.isDecoding = true;
    this.trackId = trackId;
    this.trackTitle = title;
    this.pausedOffset = 0;
    this.cuePointSeconds = 0;
    this.waveformPeaks = null;
    this.audioBuffer = null;

    try {
      const arrayBuffer = await file.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arrayBuffer);

      // Guard in case another file started loading while decoding
      if (this.trackId !== trackId) {
        return decoded.duration;
      }

      this.audioBuffer = decoded;
      this.durationSeconds = Math.max(0.01, decoded.duration);
      this.waveformPeaks = DeckAudioEngine.extractPeaks(decoded, 240);
      this.isDecoding = false;
      this.onTrackLoaded?.(this.id, this.durationSeconds);
      return this.durationSeconds;
    } catch (err) {
      this.isDecoding = false;
      this.audioBuffer = null;
      this.durationSeconds = 0;
      throw err;
    }
  }

  private static extractPeaks(buffer: AudioBuffer, bucketCount: number): number[] {
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
    const totalSamples = ch0.length;
    const step = Math.max(1, Math.floor(totalSamples / bucketCount));
    const subSampleStride = Math.max(1, Math.floor(step / 48));
    const peaks: number[] = new Array(bucketCount).fill(0.04);

    let globalMax = 0.001;
    for (let i = 0; i < bucketCount; i++) {
      const start = i * step;
      const end = Math.min(totalSamples, start + step);
      let max = 0;
      for (let s = start; s < end; s += subSampleStride) {
        const v = Math.max(Math.abs(ch0[s]), Math.abs(ch1[s]));
        if (v > max) max = v;
      }
      peaks[i] = max;
      if (max > globalMax) globalMax = max;
    }

    const normFactor = globalMax > 0.05 ? 1 / globalMax : 1;
    for (let i = 0; i < bucketCount; i++) {
      peaks[i] = Math.min(1, Math.max(0.04, peaks[i] * normFactor));
    }
    return peaks;
  }

  private stopSourceOnly(): void {
    if (this.sourceNode) {
      this.manualStopFlag = true;
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.sourceNode = null;
    }
  }

  public getPositionSeconds(): number {
    if (!this.audioBuffer) return 0;
    if (!this.isPlaying) {
      return Math.max(0, Math.min(this.durationSeconds, this.pausedOffset));
    }
    const elapsed = (this.ctx.currentTime - this.playStartCtxTime) * this.speed;
    return Math.max(0, Math.min(this.durationSeconds, this.playStartOffset + elapsed));
  }

  public async play(): Promise<void> {
    if (!this.audioBuffer) return;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (this.isPlaying) return;

    let offset = this.pausedOffset;
    if (offset >= this.durationSeconds - 0.08) {
      offset = 0;
      this.pausedOffset = 0;
    }

    this.startFromOffset(offset);
  }

  private startFromOffset(offset: number): void {
    if (!this.audioBuffer) return;
    this.stopSourceOnly();

    const clampedOffset = Math.max(0, Math.min(this.durationSeconds - 0.02, offset));
    const src = this.ctx.createBufferSource();
    src.buffer = this.audioBuffer;
    src.playbackRate.value = this.speed;
    src.connect(this.sourceEnvelopeGain);

    const now = this.ctx.currentTime;
    this.sourceEnvelopeGain.gain.cancelScheduledValues(now);
    this.sourceEnvelopeGain.gain.setValueAtTime(0.001, now);
    this.sourceEnvelopeGain.gain.linearRampToValueAtTime(1.0, now + 0.012);

    this.manualStopFlag = false;
    src.onended = () => {
      if (this.manualStopFlag) return;
      this.isPlaying = false;
      this.pausedOffset = this.durationSeconds;
      this.sourceNode = null;
      this.onTrackEnded?.(this.id);
    };

    this.sourceNode = src;
    this.playStartCtxTime = now;
    this.playStartOffset = clampedOffset;
    this.pausedOffset = clampedOffset;
    this.isPlaying = true;
    src.start(now, clampedOffset);
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.pausedOffset = this.getPositionSeconds();
    this.isPlaying = false;
    this.stopSourceOnly();
  }

  public togglePlayPause(): void {
    if (!this.audioBuffer) return;
    if (this.isPlaying) {
      this.pause();
    } else {
      void this.play();
    }
  }

  public stopAndReset(): void {
    this.isPlaying = false;
    this.pausedOffset = 0;
    this.stopSourceOnly();
  }

  public seek(seconds: number): void {
    if (!this.audioBuffer) return;
    const clamped = Math.max(0, Math.min(this.durationSeconds, seconds));
    this.pausedOffset = clamped;
    if (this.isPlaying) {
      this.startFromOffset(clamped);
    }
  }

  public setCueToCurrent(): void {
    if (!this.audioBuffer) return;
    this.cuePointSeconds = this.getPositionSeconds();
  }

  public jumpToCueAndPause(): void {
    if (!this.audioBuffer) return;
    this.isPlaying = false;
    this.stopSourceOnly();
    this.pausedOffset = this.cuePointSeconds;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1.15, vol));
    this.channelGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.012);
  }

  public setSpeed(sp: number): void {
    const clamped = Math.max(0.84, Math.min(1.16, sp));
    if (this.isPlaying) {
      // Snapshot exact position before changing playbackRate so time tracking stays exact
      const currentPos = this.getPositionSeconds();
      this.playStartOffset = currentPos;
      this.playStartCtxTime = this.ctx.currentTime;
      if (this.sourceNode) {
        this.sourceNode.playbackRate.setTargetAtTime(clamped, this.ctx.currentTime, 0.015);
      }
    }
    this.speed = clamped;
  }

  public setEq(low: number, mid: number, high: number): void {
    this.userEq = { low, mid, high };
    this.applyCombinedEq();
  }

  public setAutomixEqOffset(low: number, mid: number, high: number): void {
    this.automixEqOffset = { low, mid, high };
    this.applyCombinedEq();
  }

  public clearAutomixEqOffset(): void {
    this.automixEqOffset = { low: 0, mid: 0, high: 0 };
    this.applyCombinedEq();
  }

  private applyCombinedEq(): void {
    this.eq.setGains(
      this.userEq.low + this.automixEqOffset.low,
      this.userEq.mid + this.automixEqOffset.mid,
      this.userEq.high + this.automixEqOffset.high
    );
  }

  public setCueToHeadphones(on: boolean): void {
    this.cueToHeadphones = on;
    this.cueFeedGain.gain.setTargetAtTime(on ? 1.0 : 0.0, this.ctx.currentTime, 0.012);
  }

  public getPeakLevel(): number {
    if (!this.isPlaying) return 0;
    this.analyser.getFloatTimeDomainData(this.analyserBuf);
    let max = 0;
    for (let i = 0; i < this.analyserBuf.length; i += 2) {
      const a = Math.abs(this.analyserBuf[i]);
      if (a > max) max = a;
    }
    return Math.min(1, max * 1.15);
  }

  public getSnapshot(): DeckSnapshot {
    return {
      id: this.id,
      trackId: this.trackId,
      trackTitle: this.trackTitle,
      hasTrack: this.audioBuffer !== null,
      isDecoding: this.isDecoding,
      isPlaying: this.isPlaying,
      positionSeconds: this.getPositionSeconds(),
      durationSeconds: this.durationSeconds,
      cuePointSeconds: this.cuePointSeconds,
      volume: this.volume,
      speed: this.speed,
      eq: { ...this.userEq },
      cueToHeadphones: this.cueToHeadphones,
      peakLevel: this.getPeakLevel(),
      waveformPeaks: this.waveformPeaks,
    };
  }

  public dispose(): void {
    this.stopSourceOnly();
  }
}
