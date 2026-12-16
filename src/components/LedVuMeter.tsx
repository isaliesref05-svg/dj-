import React from 'react';

interface LedVuMeterProps {
  level: number; // 0 .. 1
  horizontal?: boolean;
  segments?: number;
  className?: string;
}

export const LedVuMeter: React.FC<LedVuMeterProps> = ({
  level,
  horizontal = false,
  segments = 14,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(1, level));
  const activeCount = Math.round(clamped * segments);

  const items = Array.from({ length: segments }, (_, i) => {
    // When vertical, render top-down (index 0 = peak red, last = green)
    const logicalIdx = horizontal ? i : segments - 1 - i;
    const ratio = (logicalIdx + 1) / segments;
    const isActive = logicalIdx < activeCount;

    let activeColor = '#22C55E';
    let dimColor = '#14261B';
    if (ratio > 0.85) {
      activeColor = '#EF4444';
      dimColor = '#2A1417';
    } else if (ratio > 0.65) {
      activeColor = '#F59E0B';
      dimColor = '#292012';
    }

    return (
      <div
        key={i}
        style={{ backgroundColor: isActive ? activeColor : dimColor }}
        className={
          horizontal
            ? 'h-full flex-1 rounded-[1px] transition-colors duration-75'
            : 'w-full flex-1 rounded-[1px] transition-colors duration-75'
        }
      />
    );
  });

  return (
    <div
      className={`${
        horizontal ? 'flex flex-row gap-[2px]' : 'flex flex-col gap-[2px]'
      } bg-[#090A0D] border border-[#232630] p-[3px] rounded-[3px] ${className}`}
    >
      {items}
    </div>
  );
};
