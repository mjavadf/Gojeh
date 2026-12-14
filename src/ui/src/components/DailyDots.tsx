import React from 'react';

interface DailyDotsProps {
  cycleCount: number;
  longBreakInterval: number;
  todayCount: number;
  celebrating?: boolean;
}

export const DailyDots: React.FC<DailyDotsProps> = ({
  cycleCount,
  longBreakInterval,
  todayCount,
  celebrating = false,
}) => {
  const slots = Math.max(1, Math.min(8, longBreakInterval));
  const latestFilledIdx = cycleCount > 0 ? Math.min(slots - 1, cycleCount - 1) : -1;

  return (
    <footer className="daily-footer">
      <div className="cycle-dots" aria-label={`${cycleCount} of ${slots} in current cycle`}>
        {Array.from({ length: slots }).map((_, idx) => (
          <span
            key={idx}
            className={`cycle-dot ${idx < cycleCount ? 'is-filled' : ''} ${
              celebrating && idx === latestFilledIdx ? 'is-just-filled' : ''
            }`}
          />
        ))}
      </div>
      <span className="today-count">
        {todayCount} {todayCount === 1 ? 'gojeh' : 'gojehs'} today
      </span>
    </footer>
  );
};
