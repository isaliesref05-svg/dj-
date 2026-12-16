import React, { useEffect, useRef } from 'react';
import { DeckSnapshot } from '../types/dj';

interface ScrollingWaveformsProps {
  deckA: DeckSnapshot;
  deckB: DeckSnapshot;
}

function drawScrollingStrip(
  canvas: HTMLCanvasElement | null,
  deck: DeckSnapshot,
  rgb: string
) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width <= 4 || height <= 4) return;

  if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  // Subtle center beat grid background line
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, height / 2 - 0.5, width, 1);

  const barCount = 88;
  const slot = width / barCount;
  const barW = Math.max(2, slot - 2);
  const peaks = deck.waveformPeaks;

  if (!peaks || peaks.length === 0 || !deck.hasTrack || deck.durationSeconds <= 0.01) {
    ctx.fillStyle = `rgba(${rgb}, 0.25)`;
    for (let i = 0; i < barCount; i++) {
      ctx.fillRect(i * slot, height / 2 - 1, barW, 2);
    }
    ctx.restore();
    return;
  }

  const centerRatio = Math.max(0, Math.min(1, deck.positionSeconds / deck.durationSeconds));
  const windowSpan = Math.min(1, 22 / Math.max(22, deck.durationSeconds));

  for (let i = 0; i < barCount; i++) {
    const offset = i / barCount - 0.5;
    const sampleRatio = centerRatio + offset * windowSpan;
    let amp = 0.04;
    if (sampleRatio >= 0 && sampleRatio <= 1) {
      const idx = Math.max(0, Math.min(peaks.length - 1, Math.floor(sampleRatio * (peaks.length - 1))));
      amp = Math.max(0.06, Math.min(1, peaks[idx]));
    }
    const bh = Math.max(2, amp * (height - 6));
    const isPast = offset < 0;
    ctx.fillStyle = isPast ? `rgba(${rgb}, 0.42)` : `rgba(${rgb}, 0.92)`;
    ctx.fillRect(i * slot, (height - bh) / 2, barW, bh);
  }

  ctx.restore();
}

export const ScrollingWaveforms: React.FC<ScrollingWaveformsProps> = ({ deckA, deckB }) => {
  const canvasARef = useRef<HTMLCanvasElement>(null);
  const canvasBRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    drawScrollingStrip(canvasARef.current, deckA, '56, 189, 248');
    drawScrollingStrip(canvasBRef.current, deckB, '251, 146, 60');
  }, [deckA, deckB]);

  return (
    <div className="bg-[#0C0D11] border-b border-[#22252F] select-none">
      {/* Deck A Strip */}
      <div className="relative h-10 bg-[#0B0C10] overflow-hidden">
        <canvas ref={canvasARef} className="w-full h-full block" />
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-white/85 pointer-events-none" />
        <div className="absolute top-1 left-2 px-1.5 py-0.5 rounded bg-[#14161C]/90 border border-[#262A35] text-[9.5px] font-bold tracking-wider text-sky-400 pointer-events-none">
          DECK A
        </div>
        {deckA.hasTrack && (
          <div className="absolute top-1 right-2 px-1.5 py-0.5 rounded bg-[#14161C]/85 text-[10px] text-[#9CA3AF] truncate max-w-[260px] pointer-events-none">
            {deckA.trackTitle}
          </div>
        )}
      </div>

      <div className="h-px bg-[#242833]" />

      {/* Deck B Strip */}
      <div className="relative h-10 bg-[#0B0C10] overflow-hidden">
        <canvas ref={canvasBRef} className="w-full h-full block" />
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-white/85 pointer-events-none" />
        <div className="absolute top-1 left-2 px-1.5 py-0.5 rounded bg-[#14161C]/90 border border-[#262A35] text-[9.5px] font-bold tracking-wider text-orange-400 pointer-events-none">
          DECK B
        </div>
        {deckB.hasTrack && (
          <div className="absolute top-1 right-2 px-1.5 py-0.5 rounded bg-[#14161C]/85 text-[10px] text-[#9CA3AF] truncate max-w-[260px] pointer-events-none">
            {deckB.trackTitle}
          </div>
        )}
      </div>
    </div>
  );
};
