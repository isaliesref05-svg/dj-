import React, { useRef } from 'react';
import {
  ArrowRight,
  FolderOpen,
  Headphones,
  ListMusic,
  Pause,
  Play,
  SlidersHorizontal,
  Trash2,
  Waves,
} from 'lucide-react';
import {
  AutomixConfig,
  AutomixTransitionStatus,
  DeckId,
  DeckSnapshot,
  TrackItem,
} from '../types/dj';
import { formatTime } from '../utils/format';

interface AutomixViewProps {
  activeDeckId: DeckId; // Which deck is currently holding "1-ci Mahnı"
  deckA: DeckSnapshot;
  deckB: DeckSnapshot;
  tracks: TrackItem[];
  queue: TrackItem[];
  config: AutomixConfig;
  transitionStatus: AutomixTransitionStatus;
  onConfigChange: (next: AutomixConfig) => void;
  onStartTransition: () => void;
  onCancelTransition: () => void;
  onTogglePlayDeck: (deckId: DeckId) => void;
  onSeekDeck: (deckId: DeckId, seconds: number) => void;
  onToggleHeadphoneDeck: (deckId: DeckId) => void;
  onPickTrackForSlot: (slot: '1' | '2', track: TrackItem) => void;
  onUploadFileForSlot: (slot: '1' | '2', file: File) => void;
  onRemoveQueueItem: (index: number) => void;
  onClearQueue: () => void;
}

const MiniWaveform: React.FC<{
  deck: DeckSnapshot;
  accentRgb: string;
  onSeek: (sec: number) => void;
}> = ({ deck, accentRgb, onSeek }) => {
  const peaks = deck.waveformPeaks;
  const playRatio =
    deck.hasTrack && deck.durationSeconds > 0
      ? Math.max(0, Math.min(1, deck.positionSeconds / deck.durationSeconds))
      : 0;

  return (
    <div
      onClick={(e) => {
        if (!deck.hasTrack || deck.durationSeconds <= 0) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const r = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        onSeek(r * deck.durationSeconds);
      }}
      title="Mahnıda istədiyiniz yerə keçmək üçün klikləyin"
      className="relative h-14 bg-[#090A0D] border border-[#252934] rounded overflow-hidden cursor-pointer flex items-center px-1 gap-[1.5px]"
    >
      {peaks && peaks.length > 0 ? (
        peaks.filter((_, idx) => idx % 2 === 0).map((amp, i, arr) => {
          const ratio = i / arr.length;
          const hPct = Math.max(8, Math.min(92, amp * 92));
          return (
            <div
              key={i}
              style={{
                height: `${hPct}%`,
                backgroundColor:
                  ratio <= playRatio
                    ? `rgba(${accentRgb}, 0.92)`
                    : `rgba(${accentRgb}, 0.34)`,
              }}
              className="flex-1 rounded-[1px]"
            />
          );
        })
      ) : (
        <div className="w-full h-px bg-[#262A35]" />
      )}

      {deck.hasTrack && (
        <div
          style={{ left: `${playRatio * 100}%` }}
          className="absolute inset-y-0 w-[2px] bg-white pointer-events-none"
        />
      )}
    </div>
  );
};

export const AutomixView: React.FC<AutomixViewProps> = ({
  activeDeckId,
  deckA,
  deckB,
  tracks,
  queue,
  config,
  transitionStatus,
  onConfigChange,
  onStartTransition,
  onCancelTransition,
  onTogglePlayDeck,
  onSeekDeck,
  onToggleHeadphoneDeck,
  onPickTrackForSlot,
  onUploadFileForSlot,
  onRemoveQueueItem,
  onClearQueue,
}) => {
  const file1Ref = useRef<HTMLInputElement>(null);
  const file2Ref = useRef<HTMLInputElement>(null);

  const primaryDeck = activeDeckId === 'A' ? deckA : deckB;
  const secondaryDeckId: DeckId = activeDeckId === 'A' ? 'B' : 'A';
  const secondaryDeck = secondaryDeckId === 'A' ? deckA : deckB;

  const primaryRemaining = Math.max(0, primaryDeck.durationSeconds - primaryDeck.positionSeconds);
  const secondaryRemaining = Math.max(0, secondaryDeck.durationSeconds - secondaryDeck.positionSeconds);

  const canStartTransition =
    secondaryDeck.hasTrack && !transitionStatus.active;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Main Automix Wedding Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px_1fr] gap-2.5 items-stretch">
        {/* 1-ci MAHNİ (Active / Playing Now) */}
        <div className="bg-[#161920] border border-[#2A303D] rounded-md p-3.5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold tracking-wider text-sky-400">
                1-Cİ MAHNİ · HAL-HAZIRDA ÇALIR (DECK {primaryDeck.id})
              </div>
              <h2 className="text-base font-bold text-[#F4F4F5] truncate max-w-[340px] mt-0.5">
                {primaryDeck.isDecoding ? 'Hazırlanır...' : primaryDeck.trackTitle}
              </h2>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono-tabular text-sm font-bold text-sky-400">
                {primaryDeck.hasTrack
                  ? `${formatTime(primaryDeck.positionSeconds)} / -${formatTime(primaryRemaining)}`
                  : '00:00 / -00:00'}
              </div>
              <div className="text-[10.5px] text-[#71717A] font-mono-tabular">
                Ümumi: {primaryDeck.hasTrack ? formatTime(primaryDeck.durationSeconds) : '00:00'}
              </div>
            </div>
          </div>

          <MiniWaveform
            deck={primaryDeck}
            accentRgb="56, 189, 248"
            onSeek={(sec) => onSeekDeck(primaryDeck.id, sec)}
          />

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!primaryDeck.hasTrack}
                onClick={() => onTogglePlayDeck(primaryDeck.id)}
                className={`h-9 px-4 rounded border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                  primaryDeck.isPlaying
                    ? 'bg-[#2B2313] border-amber-500/70 text-amber-300'
                    : 'bg-[#19281E] hover:bg-[#1F3325] border-emerald-600/70 text-emerald-400'
                }`}
              >
                {primaryDeck.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>{primaryDeck.isPlaying ? 'PAUSE' : 'BAŞLAT'}</span>
              </button>

              <input
                ref={file1Ref}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadFileForSlot('1', f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => file1Ref.current?.click()}
                className="h-9 px-3 rounded bg-[#21252F] hover:bg-[#2B303D] border border-[#323847] text-xs font-medium text-[#E4E4E7] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
                <span>Fayldan Seç</span>
              </button>
            </div>

            {tracks.length > 0 && (
              <select
                value={primaryDeck.trackId ?? ''}
                onChange={(e) => {
                  const found = tracks.find((t) => t.id === e.target.value);
                  if (found) onPickTrackForSlot('1', found);
                }}
                className="h-9 px-2.5 rounded bg-[#0E1015] border border-[#2C313E] text-xs text-[#E4E4E7] max-w-[190px] focus:outline-none focus:border-sky-500"
              >
                <option value="">Siyahıdan 1-ci mahnı seç...</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.folderLabel})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* CENTER: SMOOTH 7-8 SEC WEDDING TRANSITION BRIDGE */}
        <div className="bg-[#13151B] border border-[#2A303D] rounded-md p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Waves className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold tracking-wide text-[#E4E4E7]">
                AUTOMİX KEÇİD
              </span>
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-emerald-400">
              {config.transitionSeconds.toFixed(1)} san
            </span>
          </div>

          {/* Live Transition Progress / S-Curve Bar */}
          <div className="bg-[#0A0B0F] border border-[#242833] rounded p-2.5 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono-tabular">
              <span className="text-sky-400">1-ci Mahnı</span>
              <span className="text-[#9CA3AF]">
                {transitionStatus.active
                  ? `Keçid gedir: ${transitionStatus.remainingSeconds.toFixed(1)} san`
                  : 'Yumşaq S-əyri hazırdır'}
              </span>
              <span className="text-orange-400">2-ci Mahnı</span>
            </div>

            <div className="h-2.5 rounded-full bg-[#191C24] overflow-hidden border border-[#282C38]">
              <div
                style={{ width: `${Math.round(transitionStatus.progress * 100)}%` }}
                className="h-full bg-gradient-to-r from-sky-400 via-emerald-400 to-orange-400 transition-all duration-75"
              />
            </div>

            {/* Duration Slider with Right-Click Reset to 7.5s */}
            <div
              onContextMenu={(e) => {
                e.preventDefault();
                onConfigChange({ ...config, transitionSeconds: 7.5 });
              }}
              title="Keçid müddəti (Sağ klik = 7.5 saniyə normal toy keçidi)"
              className="pt-1"
            >
              <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] mb-1">
                <span>Keçid müddəti (sağ klik = 7.5s)</span>
                <span className="font-mono-tabular text-[#E4E4E7]">
                  {config.transitionSeconds.toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={15}
                step={0.5}
                value={config.transitionSeconds}
                onChange={(e) =>
                  onConfigChange({ ...config, transitionSeconds: parseFloat(e.target.value) })
                }
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Seamless Wedding Options */}
          <div className="space-y-1.5 text-xs">
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none py-0.5">
              <span className="text-[#D4D4D8] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
                <span>Toy Bas-Balansı (az bilinsin)</span>
              </span>
              <input
                type="checkbox"
                checked={config.smoothBassSwap}
                onChange={(e) =>
                  onConfigChange({ ...config, smoothBassSwap: e.target.checked })
                }
                className="accent-emerald-500 w-4 h-4 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer select-none py-0.5">
              <span className="text-[#D4D4D8]">Sonunda avtomatik keçid et</span>
              <input
                type="checkbox"
                checked={config.autoTriggerAtEnd}
                onChange={(e) =>
                  onConfigChange({ ...config, autoTriggerAtEnd: e.target.checked })
                }
                className="accent-emerald-500 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          {/* Action CTA */}
          {transitionStatus.active ? (
            <button
              type="button"
              onClick={onCancelTransition}
              className="w-full h-10 rounded bg-[#2D1A1D] hover:bg-[#3A2125] border border-red-700/70 text-red-300 text-xs font-bold transition-colors cursor-pointer"
            >
              Keçidi Dayandır
            </button>
          ) : (
            <button
              type="button"
              disabled={!canStartTransition}
              onClick={onStartTransition}
              className="w-full h-10 rounded bg-[#153124] hover:bg-[#1A3D2D] border border-emerald-500/80 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <span>2-ci Mahnıya Yumşaq Keç ({config.transitionSeconds.toFixed(1)}s)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 2-ci MAHNİ (Next Track Ready) */}
        <div className="bg-[#161920] border border-[#2A303D] rounded-md p-3.5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold tracking-wider text-orange-400">
                2-Cİ MAHNİ · NÖVBƏTİ SEÇİLƏN (DECK {secondaryDeck.id})
              </div>
              <h2 className="text-base font-bold text-[#F4F4F5] truncate max-w-[340px] mt-0.5">
                {secondaryDeck.isDecoding ? 'Hazırlanır...' : secondaryDeck.trackTitle}
              </h2>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono-tabular text-sm font-bold text-orange-400">
                {secondaryDeck.hasTrack
                  ? `${formatTime(secondaryDeck.positionSeconds)} / -${formatTime(secondaryRemaining)}`
                  : '00:00 / -00:00'}
              </div>
              <div className="text-[10.5px] text-[#71717A] font-mono-tabular">
                Ümumi: {secondaryDeck.hasTrack ? formatTime(secondaryDeck.durationSeconds) : '00:00'}
              </div>
            </div>
          </div>

          <MiniWaveform
            deck={secondaryDeck}
            accentRgb="251, 146, 60"
            onSeek={(sec) => onSeekDeck(secondaryDeck.id, sec)}
          />

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!secondaryDeck.hasTrack}
                onClick={() => onToggleHeadphoneDeck(secondaryDeck.id)}
                title="2-ci mahnını nauşnikdə qabaqcadan yoxla"
                className={`h-9 px-3 rounded border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                  secondaryDeck.cueToHeadphones
                    ? 'bg-[#362E11] border-amber-400 text-amber-300'
                    : 'bg-[#21252F] hover:bg-[#2B303D] border-[#323847] text-[#9CA3AF]'
                }`}
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>ÖN DİNLƏ</span>
              </button>

              <input
                ref={file2Ref}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadFileForSlot('2', f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => file2Ref.current?.click()}
                className="h-9 px-3 rounded bg-[#21252F] hover:bg-[#2B303D] border border-[#323847] text-xs font-medium text-[#E4E4E7] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 text-orange-400" />
                <span>Fayldan Seç</span>
              </button>
            </div>

            {tracks.length > 0 && (
              <select
                value={secondaryDeck.trackId ?? ''}
                onChange={(e) => {
                  const found = tracks.find((t) => t.id === e.target.value);
                  if (found) onPickTrackForSlot('2', found);
                }}
                className="h-9 px-2.5 rounded bg-[#0E1015] border border-[#2C313E] text-xs text-[#E4E4E7] max-w-[190px] focus:outline-none focus:border-orange-500"
              >
                <option value="">Siyahıdan 2-ci mahnı seç...</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.folderLabel})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Queue Strip (Növbəti Mahnılar) */}
      <div className="bg-[#13151B] border border-[#262A35] rounded-md px-3 py-2 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#D4D4D8]">
          <ListMusic className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Toy Növbəsi ({queue.length}):</span>
          {queue.length === 0 ? (
            <span className="text-[#71717A] font-normal">
              Aşağıdakı siyahıdan 1-ci və 2-ci mahnını seçin və ya &quot;+ Növbə&quot; düyməsi ilə ardıcıl siyahı düzün.
            </span>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              {queue.map((item, i) => (
                <div
                  key={`${item.id}-${i}`}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#1B1F28] border border-[#2D3240] text-[11px] text-[#E4E4E7]"
                >
                  <span className="font-mono-tabular text-[#8E96A4]">{i + 1}.</span>
                  <span className="max-w-[160px] truncate">{item.title}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveQueueItem(i)}
                    className="text-[#71717A] hover:text-red-400 cursor-pointer"
                    title="Növbədən çıxar"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {queue.length > 0 && (
          <button
            type="button"
            onClick={onClearQueue}
            className="text-[11px] text-[#9CA3AF] hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            Növbəni təmizlə
          </button>
        )}
      </div>
    </div>
  );
};
