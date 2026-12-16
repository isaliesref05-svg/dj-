import React, { useCallback, useEffect, useRef, useState } from 'react';

interface CrossfaderProps {
  value: number; // -1 (Deck A) .. 0 (Center) .. +1 (Deck B)
  onChange: (val: number) => void;
  onAutoFadeA: () => void;
  onAutoFadeB: () => void;
  onResetCenter: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const Crossfader: React.FC<CrossfaderProps> = ({
  value,
  onChange,
  onAutoFadeA,
  onAutoFadeB,
  onResetCenter,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [justReset, setJustReset] = useState(false);

  const handleReset = useCallback(() => {
    onResetCenter();
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 300);
  }, [onResetCenter]);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = 12;
      const usable = Math.max(1, rect.width - pad * 2);
      const ratio = clamp((clientX - (rect.left + pad)) / usable, 0, 1);
      onChange(-1 + ratio * 2);
    },
    [onChange]
  );

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (e: PointerEvent) => updateFromClientX(e.clientX);
    const handleUp = () => setDragging(false);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragging, updateFromClientX]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
      handleReset();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    updateFromClientX(e.clientX);
    setDragging(true);
  };

  const norm = clamp((value + 1) / 2, 0, 1);

  return (
    <div className="flex items-center gap-2 select-none">
      <button
        type="button"
        onClick={onAutoFadeA}
        title="Yumşaq Deck A-ya keç"
        className="px-2.5 py-1.5 rounded bg-[#21252E] hover:bg-[#2A2F3B] border border-[#343946] text-[11px] font-bold text-sky-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        ◄ A
      </button>

      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleReset();
        }}
        onDoubleClick={(e) => {
          e.preventDefault();
          handleReset();
        }}
        title="Crossfader (Sağ klik = mərkəz 50/50)"
        className="relative flex-1 h-9 flex items-center cursor-pointer touch-none"
      >
        {/* Center notch */}
        <div className="absolute left-1/2 -translate-x-1/2 top-1 bottom-1 w-[2px] bg-[#3E4452] pointer-events-none" />
        {/* Side ticks */}
        <div className="absolute left-3 right-3 top-1.5 flex justify-between pointer-events-none opacity-45">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="w-px h-1.5 bg-[#525866]" />
          ))}
        </div>

        {/* Slot track */}
        <div className="w-full h-1.5 mx-2.5 rounded-full bg-[#07080B] border border-[#262A34]" />

        {/* Crossfader thumb */}
        <div
          style={{
            left: `calc(${(norm * 100).toFixed(2)}% - ${(norm * 22).toFixed(2)}px)`,
          }}
          className={`absolute top-1/2 -translate-y-1/2 w-[22px] h-7 rounded-[3px] border transition-colors ${
            justReset
              ? 'border-white bg-[#3E4554]'
              : dragging
                ? 'border-[#64748B] bg-[#363C49]'
                : 'border-[#111318] bg-gradient-to-r from-[#4B5160] via-[#2D313B] to-[#1F2229]'
          } shadow-md flex items-center justify-center`}
        >
          <div className="w-[2px] h-4 bg-slate-100 rounded-full" />
        </div>
      </div>

      <button
        type="button"
        onClick={onAutoFadeB}
        title="Yumşaq Deck B-yə keç"
        className="px-2.5 py-1.5 rounded bg-[#21252E] hover:bg-[#2A2F3B] border border-[#343946] text-[11px] font-bold text-orange-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        B ►
      </button>
    </div>
  );
};
