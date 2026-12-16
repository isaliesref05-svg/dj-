export type DeckId = 'A' | 'B';

export type AudioRoutingMode = 'dual' | 'split' | 'single';

export type WorkspaceTab = 'mixer' | 'automix';

export interface FolderSlot {
  id: string;
  label: string;
  createdAt: number;
}

export interface TrackItem {
  id: string;
  folderId: string;
  folderLabel: string;
  title: string;
  fileName: string;
  extension: string;
  sizeBytes: number;
  sizeText: string;
  durationSeconds?: number;
}

export interface EqSettings {
  low: number;  // -24 .. +6 dB (default 0)
  mid: number;  // -24 .. +6 dB (default 0)
  high: number; // -24 .. +6 dB (default 0)
}

export interface DeckSnapshot {
  id: DeckId;
  trackId: string | null;
  trackTitle: string;
  hasTrack: boolean;
  isDecoding: boolean;
  isPlaying: boolean;
  positionSeconds: number;
  durationSeconds: number;
  cuePointSeconds: number;
  volume: number;       // 0 .. 1.15 (default 1.0)
  speed: number;        // 0.84 .. 1.16 (default 1.0)
  eq: EqSettings;
  cueToHeadphones: boolean;
  peakLevel: number;    // 0 .. 1
  waveformPeaks: number[] | null;
}

export interface AudioSettings {
  routingMode: AudioRoutingMode;
  masterDeviceId: string;
  headphoneDeviceId: string;
  masterVolume: number;     // 0 .. 1.2 (default 0.85)
  headphoneVolume: number;  // 0 .. 1.2 (default 0.85)
  headphoneMix: number;     // 0 .. 1 (0 = Cue, 1 = Master, default 0)
}

export interface AutomixConfig {
  transitionSeconds: number;    // 4 .. 15 (default 7.5)
  autoTriggerAtEnd: boolean;    // auto-blend before track 1 finishes
  triggerBeforeEndSeconds: number; // e.g., 9s before end (default 9)
  smoothBassSwap: boolean;      // smooth wedding EQ bass-swap during crossfade
  autoAdvanceQueue: boolean;    // automatically promote track 2 -> track 1 & pull next from queue
}

export interface AutomixTransitionStatus {
  active: boolean;
  fromDeck: DeckId;
  toDeck: DeckId;
  progress: number;          // 0 .. 1
  remainingSeconds: number;
  totalSeconds: number;
}
