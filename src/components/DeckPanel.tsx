import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, Headphones, Pause, Play, Square } from 'lucide-react';
import { DeckSnapshot } from '../types/dj';
import { formatSpeedPercent, formatTime } from '../utils/format';
import { VerticalFader } from './VerticalFader';

interface DeckPanelProps {
  deck: DeckSnapshot;
  isPitchRightSide: boolean; // Deck A has pitch on right; Deck B has pitch on left
  onTogglePlay: () => void;
  onJumpCue: () => void;
  onSetCue: () => void;
  onStop: () => void;
  onToggleHeadphone: () => void;
  onSeek: (seconds: number) => void;
  onSpeedChange: (speed: number) => void;
  onFileSelect: (file: File) => void;
}

export const DeckPanel: React.FC<DeckPanelProps> = ({
  deck,
  isPitchRightSide,
  onTogglePlay,
  onJumpCue,
  onSetCue,
  onStop,
  onToggleHeadphone,
  onSeek,
  onSpeedChange,
  onFileSelect,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const [platterAngle, setPlatterAngle] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const isA = deck.id === 'A';
  const accentHex = isA ? '#38BDF8' : '#FB923C';
  const accentRgb = isA ? '56, 189, 248' : '251, 146, 60';

  // Spin platter smoothly while playing
  useEffect(() => {
    if (!deck.isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      // ~33.3 RPM style rotation scaled by deck speed
      setPlatterAngle((prev) => (prev + dt * 200 * deck.speed) % 360);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [deck.isPlaying, deck.speed]);

  // Draw static overview waveform
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w <= 2 || h <= 2) return;

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const peaks = deck.waveformPeaks;
    if (!peaks || peaks.length === 0) {
      ctx.fillStyle = 'rgba(113, 113, 122, 0.25)';
      ctx.fillRect(0, h / 2 - 0.5, w, 1);
      ctx.restore();
      return;
    }

    const barW = Math.max(1, w / peaks.length);
    const playRatio = deck.durationSeconds > 0 ? deck.positionSeconds / deck.durationSeconds : 0;

    for (let i = 0; i < peaks.length; i++) {
      const amp = Math.max(0.05, Math.min(1, peaks[i]));
      const barH = amp * (h - 6);
      const ratio = i / peaks.length;
      ctx.fillStyle =
        ratio <= playRatio ? `rgba(${accentRgb}, 0.92)` : `rgba(${accentRgb}, 0.36)`;
      ctx.fillRect(i * barW, (h - barH) / 2, Math.max(1, barW - 0.5), barH);
    }

    ctx.restore();
  }, [deck.waveformPeaks, deck.positionSeconds, deck.durationSeconds, accentRgb]);

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!deck.hasTrack || deck.durationSeconds <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * deck.durationSeconds);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelect(file);
  };

  const remaining = Math.max(0, deck.durationSeconds - deck.positionSeconds);
  const playheadPct =
    deck.hasTrack && deck.durationSeconds > 0
      ? Math.max(0, Math.min(100, (deck.positionSeconds / deck.durationSeconds) * 100))
      : 0;
  const cuePct =
    deck.hasTrack && deck.durationSeconds > 0 && deck.cuePointSeconds > 0.05
      ? Math.max(0, Math.min(100, (deck.cuePointSeconds / deck.durationSeconds) * 100))
      : null;

  const pitchFader = (
    <div className="w-[50px] shrink-0 bg-[#121419] border border-[#262A35] rounded px-1 py-1.5 flex flex-col items-center justify-between">
      <VerticalFader
        value={deck.speed}
        min={0.84}
        max={1.16}
        defaultValue={1.0}
        reversed
        accentColor={accentHex}
        height={175}
        topLabel="-16"
        bottomLabel="+16"
        tooltip="Tempo / Sürət (Sağ klik = 0.0%)"
        onChange={onSpeedChange}
      />
    </div>
  );

  const mainDeckBody = (
    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
      {/* Header: Deck badge + Track title + Time + Browse */}
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="px-2 py-0.5 rounded bg-[#101217] border text-xs font-extrabold tracking-wide shrink-0"
          style={{ borderColor: accentHex, color: accentHex }}
        >
          {deck.id}
        </span>

        <div className="flex-1 min-w-0">
          <div className="text-[13.5px] font-semibold text-[#E4E4E7] truncate">
            {deck.isDecoding ? 'Audio hazırlanır...' : deck.trackTitle}
          </div>
        </div>

        <div
          className="font-mono-tabular text-[13px] font-bold whitespace-nowrap shrink-0"
          style={{ color: accentHex }}
        >
          {deck.hasTrack
            ? `${formatTime(deck.positionSeconds)}  -${formatTime(remaining)}`
            : '00:00  -00:00'}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFileSelect(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Kompüterdən audio fayl seç"
          className="p-1.5 rounded bg-[#222630] hover:bg-[#2C313E] border border-[#323746] text-[#9CA3AF] hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Vinyl Platter + Overview Waveform */}
      <div className="flex items-center gap-3">
        {/* Vinyl Platter */}
        <div className="relative w-[92px] h-[92px] shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <circle cx="50" cy="50" r="48" fill="#090A0D" stroke="#2D313D" strokeWidth="2" />
            <circle cx="50" cy="50" r="41" fill="none" stroke="#1B1E26" strokeWidth="1" />
            <circle cx="50" cy="50" r="34" fill="none" stroke="#161820" strokeWidth="1" />
            <circle cx="50" cy="50" r="27" fill="none" stroke="#1B1E26" strokeWidth="1" />
            <g transform={`rotate(${platterAngle} 50 50)`}>
              <rect
                x="48.5"
                y="7"
                width="3"
                height="24"
                rx="1.5"
                fill={accentHex}
              />
            </g>
            <circle cx="50" cy="50" r="16" fill="#14161D" stroke={accentHex} strokeWidth="1.4" />
            <text
              x="50"
              y="54.5"
              textAnchor="middle"
              fill={accentHex}
              fontSize="12"
              fontWeight="800"
              fontFamily="Outfit, sans-serif"
            >
              {deck.id}
            </text>
          </svg>
        </div>

        {/* Overview Waveform + Tempo readout */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-wider text-[#71717A]">TEMPO</span>
            <button
              type="button"
              onContextMenu={(e) => {
                e.preventDefault();
                onSpeedChange(1.0);
              }}
              onDoubleClick={() => onSpeedChange(1.0)}
              title="Sağ klik = 0.0% normal sürət"
              className="font-mono-tabular text-xs font-bold text-[#E4E4E7] hover:text-white cursor-pointer"
            >
              {formatSpeedPercent(deck.speed)}
            </button>
          </div>

          <div
            onClick={handleWaveformClick}
            title="Mahnıda istədiyiniz yerə keçmək üçün klikləyin"
            className="relative h-[64px] bg-[#090A0D] border border-[#252934] rounded overflow-hidden cursor-pointer"
          >
            <canvas ref={waveCanvasRef} className="w-full h-full block" />
            {cuePct !== null && (
              <div
                style={{ left: `${cuePct}%` }}
                className="absolute inset-y-0 w-[2px] bg-amber-400 pointer-events-none"
              />
            )}
            <div
              style={{ left: `${playheadPct}%` }}
              className="absolute inset-y-0 w-[2px] bg-white pointer-events-none"
            />
          </div>
        </div>
      </div>

      {/* Hardware Transport Row */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!deck.hasTrack}
          className={`h-9 px-3.5 rounded border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
            deck.isPlaying
              ? 'bg-[#2B2313] border-amber-500/70 text-amber-300'
              : 'bg-[#19281E] hover:bg-[#1F3325] border-emerald-600/70 text-emerald-400'
          }`}
        >
          {deck.isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          <span>{deck.isPlaying ? 'PAUSE' : 'PLAY'}</span>
        </button>

        <button
          type="button"
          onClick={onJumpCue}
          disabled={!deck.hasTrack}
          title="Cue nöqtəsinə qayıt"
          className="h-9 px-3.5 rounded bg-[#22252F] hover:bg-[#2A2E3B] border border-amber-600/60 text-amber-300 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          CUE
        </button>

        <button
          type="button"
          onClick={onSetCue}
          disabled={!deck.hasTrack}
          title="Cue nöqtəsini indiki yerə qoy"
          className="h-9 px-2.5 rounded bg-[#21242D] hover:bg-[#2B2F3A] border border-[#323644] text-[#9CA3AF] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          SET
        </button>

        <button
          type="button"
          onClick={onStop}
          disabled={!deck.hasTrack}
          title="Dayandır (00:00)"
          className="h-9 w-9 rounded bg-[#21242D] hover:bg-[#2B2F3A] border border-[#323644] text-[#E4E4E7] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 shrink-0"
        >
          <Square className="w-3 h-3 fill-current" />
        </button>

        <button
          type="button"
          onClick={onToggleHeadphone}
          title="Nauşnikdə dinlə (Pre-listen)"
          className={`h-9 px-3 rounded border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            deck.cueToHeadphones
              ? 'bg-[#362E11] border-amber-400 text-amber-300'
              : 'bg-[#21242D] hover:bg-[#2B2F3A] border-[#323644] text-[#9CA3AF]'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>NAUŞNİK</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`bg-[#181B22] border rounded-md p-2.5 flex gap-2.5 transition-colors ${
        isDragOver ? (isA ? 'border-sky-400 bg-[#182230]' : 'border-orange-400 bg-[#261D17]') : 'border-[#2B303C]'
      }`}
    >
      {isPitchRightSide ? (
        <>
          {mainDeckBody}
          {pitchFader}
        </>
      ) : (
        <>
          {pitchFader}
          {mainDeckBody}
        </>
      )}
    </div>
  );
};
