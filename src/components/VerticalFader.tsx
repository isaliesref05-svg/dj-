import React, { useCallback, useEffect, useRef, useState } from 'react';

interface VerticalFaderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  reversed?: boolean; // true = min at top, max at bottom (e.g. DJ pitch fader -16 top .. +16 bottom)
  accentColor: string;
  height?: number;
  topLabel?: string;
  bottomLabel?: string;
  tooltip?: string;
  onChange: (val: number) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const VerticalFader: React.FC<VerticalFaderProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  reversed = false,
  accentColor,
  height = 148,
  topLabel,
  bottomLabel,
  tooltip,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [justReset, setJustReset] = useState(false);

  const resetToDefault = useCallback(() => {
    onChange(clamp(defaultValue, min, max));
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 300);
  }, [defaultValue, min, max, onChange]);

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = 10;
      const usable = Math.max(1, rect.height - pad * 2);
      const rawRatio = clamp((clientY - (rect.top + pad)) / usable, 0, 1);
      const norm = reversed ? rawRatio : 1 - rawRatio;
      onChange(min + norm * (max - min));
    },
    [min, max, reversed, onChange]
  );

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (e: PointerEvent) => updateFromClientY(e.clientY);
    const handleUp = () => setDragging(false);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragging, updateFromClientY]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
      resetToDefault();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    updateFromClientY(e.clientY);
    setDragging(true);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const step = (max - min) / 40;
    const dir = e.deltaY < 0 ? 1 : -1;
    const signed = reversed ? -dir : dir;
    onChange(clamp(value + signed * step, min, max));
  };

  const range = Math.max(0.0001, max - min);
  const norm = clamp((value - min) / range, 0, 1);
  const defNorm = clamp((defaultValue - min) / range, 0, 1);
  const topFraction = reversed ? norm : 1 - norm;
  const defFraction = reversed ? defNorm : 1 - defNorm;

  return (
    <div
      className="flex flex-col items-center select-none touch-none"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        resetToDefault();
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        resetToDefault();
      }}
      title={tooltip || 'Sürüşdürün (Sağ klik = sıfırla)'}
    >
      {label && (
        <span className="text-[10px] font-bold tracking-wide mb-1" style={{ color: accentColor }}>
          {label}
        </span>
      )}
      {topLabel && (
        <span className="text-[9px] font-mono-tabular text-[#71717A] mb-0.5 leading-none">
          {topLabel}
        </span>
      )}

      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        style={{ height }}
        className="relative w-9 flex items-center justify-center cursor-pointer"
      >
        {/* Tick marks */}
        <div className="absolute inset-y-3 left-1.5 right-1.5 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2, 3, 4].map((t) => (
            <div key={t} className="w-full h-px bg-[#262A34]" />
          ))}
        </div>

        {/* Default detent marker */}
        <div
          className="absolute left-0.5 right-0.5 h-[2px] pointer-events-none"
          style={{
            top: `calc(10px + ${(defFraction * 100).toFixed(2)}% * (100% - 20px) / 100%)`,
            backgroundColor: accentColor,
            opacity: 0.55,
          }}
        />

        {/* Recessed fader slot */}
        <div className="w-1.5 h-[calc(100%-16px)] rounded-full bg-[#07080B] border border-[#262A34] relative overflow-hidden">
          {!reversed && (
            <div
              className="absolute bottom-0 left-0 right-0 transition-all duration-75"
              style={{
                height: `${norm * 100}%`,
                backgroundColor: accentColor,
                opacity: 0.45,
              }}
            />
          )}
        </div>

        {/* Hardware fader cap */}
        <div
          style={{
            top: `calc(${(topFraction * 100).toFixed(2)}% - ${(topFraction * 20).toFixed(2)}px)`,
          }}
          className={`absolute left-1/2 -translate-x-1/2 w-7 h-5 rounded-[3px] border transition-colors ${
            justReset
              ? 'border-white bg-[#3A404E]'
              : dragging
                ? 'border-[#64748B] bg-[#363B48]'
                : 'border-[#111318] bg-gradient-to-b from-[#4B5160] via-[#2D313B] to-[#1F2229]'
          } shadow-md flex items-center justify-center`}
        >
          <div className="w-5 h-[2px] bg-slate-100 rounded-full" />
        </div>
      </div>

      {bottomLabel && (
        <span className="text-[9px] font-mono-tabular text-[#71717A] mt-0.5 leading-none">
          {bottomLabel}
        </span>
      )}
    </div>
  );
};
