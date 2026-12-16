import React, { useCallback, useEffect, useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  accentColor: string;
  size?: number;
  formatValue?: (val: number) => string;
  onChange: (val: number) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const a1 = Math.min(startAngle, endAngle);
  const a2 = Math.max(startAngle, endAngle);
  const start = polarToCartesian(cx, cy, r, a1);
  const end = polarToCartesian(cx, cy, r, a2);
  const largeArc = a2 - a1 > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  accentColor,
  size = 44,
  formatValue,
  onChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const [justReset, setJustReset] = useState(false);
  const dragRef = useRef<{ startY: number; startVal: number }>({ startY: 0, startVal: value });

  const resetToDefault = useCallback(() => {
    const def = clamp(defaultValue, min, max);
    onChange(def);
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 320);
  }, [defaultValue, min, max, onChange]);

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (e: PointerEvent) => {
      const dy = dragRef.current.startY - e.clientY;
      const delta = (dy / 130) * (max - min);
      onChange(clamp(dragRef.current.startVal + delta, min, max));
    };
    const handleUp = () => setDragging(false);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragging, max, min, onChange]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) {
      e.preventDefault();
      e.stopPropagation();
      resetToDefault();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    dragRef.current = { startY: e.clientY, startVal: value };
    setDragging(true);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const step = (max - min) / 36;
    onChange(clamp(value + (e.deltaY < 0 ? step : -step), min, max));
  };

  const range = Math.max(0.0001, max - min);
  const norm = clamp((value - min) / range, 0, 1);
  const defNorm = clamp((defaultValue - min) / range, 0, 1);
  const angle = -135 + norm * 270;
  const startAngle = -135 + defNorm * 270;
  const hasArc = Math.abs(angle - startAngle) >= 2;
  const isAtDefault = Math.abs(value - defaultValue) < range * 0.015;

  const cx = 22;
  const cy = 22;
  const r = 18;
  const trackPath = describeArc(cx, cy, r, -135, 135);
  const activeArcPath = hasArc ? describeArc(cx, cy, r, startAngle, angle) : '';

  const displayStr = formatValue
    ? formatValue(value)
    : `${Math.round(norm * 100)}%`;

  return (
    <div
      className="group relative flex flex-col items-center select-none touch-none"
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        resetToDefault();
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        resetToDefault();
      }}
      title={`${label}: ${displayStr} (Sağ klik və ya ikiqat klik = sıfırla)`}
    >
      <div
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        style={{ width: size, height: size }}
        className={`relative cursor-ns-resize rounded-full transition-transform duration-150 ${
          justReset ? 'scale-95' : 'scale-100'
        }`}
      >
        <svg viewBox="0 0 44 44" className="w-full h-full overflow-visible">
          {/* Background track arc */}
          <path
            d={trackPath}
            fill="none"
            stroke="#242730"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Active value arc */}
          {hasArc && (
            <path
              d={activeArcPath}
              fill="none"
              stroke={accentColor}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}
          {/* Default center notch tick */}
          {(() => {
            const p1 = polarToCartesian(cx, cy, 20.5, startAngle);
            const p2 = polarToCartesian(cx, cy, 23, startAngle);
            return (
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isAtDefault ? accentColor : '#525866'}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            );
          })()}
          {/* Metallic knob cap */}
          <circle
            cx={cx}
            cy={cy}
            r="13.5"
            fill="#191C22"
            stroke={justReset ? accentColor : dragging ? '#64748B' : '#303542'}
            strokeWidth={justReset ? '1.8' : '1.2'}
          />
          <circle cx={cx} cy={cy} r="10.5" fill="#121419" />
          {/* Rotating indicator line */}
          <g transform={`rotate(${angle} ${cx} ${cy})`}>
            <line
              x1={cx}
              y1={cy - 4}
              x2={cx}
              y2={cy - 12}
              stroke={isAtDefault ? '#E4E4E7' : accentColor}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>

      <span className="mt-0.5 text-[10px] font-semibold tracking-wide text-[#9CA3AF] leading-none">
        {label}
      </span>

      {/* Live readout tooltip while dragging or hovering */}
      <span
        className={`mt-0.5 text-[9.5px] font-mono-tabular leading-none transition-opacity duration-150 ${
          dragging || justReset ? 'opacity-100 text-white' : 'opacity-70 text-[#71717A] group-hover:opacity-100'
        }`}
      >
        {displayStr}
      </span>
    </div>
  );
};
