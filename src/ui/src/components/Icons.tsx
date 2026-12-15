import React from 'react';
import { AmbientSoundId, Phase } from '../engine/types';

interface IconProps {
  size?: number;
  className?: string;
}

export const TomatoMark: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 7.4C7.4 6.7 3.8 9.2 3.8 13.7C3.8 18.2 7.4 21.1 12 21.1C16.6 21.1 20.2 18.2 20.2 13.7C20.2 9.2 16.6 6.7 12 7.4Z"
      fill="currentColor"
    />
    <path
      d="M12 7.8C10.5 5.2 8.2 4.3 6.2 4.9C6.8 6.8 8.7 8.1 12 7.8Z"
      fill="#34d399"
    />
    <path
      d="M12 7.8C13.5 5.2 15.8 4.3 17.8 4.9C17.2 6.8 15.3 8.1 12 7.8Z"
      fill="#34d399"
    />
    <path
      d="M11.9 7.6L12.7 3.4"
      stroke="#34d399"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5.6v12.8c0 .8.9 1.3 1.6.9l10.1-6.4c.6-.4.6-1.3 0-1.7L9.6 4.7C8.9 4.3 8 4.8 8 5.6Z" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" />
  </svg>
);

export const ResetIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const SkipIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="5 5 15 12 5 19 5 5" fill="currentColor" />
    <line x1="19" y1="5" x2="19" y2="19" />
  </svg>
);

export const PinIcon: React.FC<IconProps & { filled?: boolean }> = ({ size = 14, filled }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 0-2H8a1 1 0 0 0 0 2h1v4.76Z" />
  </svg>
);

export const MiniModeIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <rect x="11" y="13" width="7" height="4" rx="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const ExpandIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="15 3 21 3 21 9" />
    <polyline points="9 21 3 21 3 15" />
    <line x1="21" y1="3" x2="14" y2="10" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);

export const PrevTrackIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="19 5 9 12 19 19 19 5" fill="currentColor" />
    <line x1="5" y1="5" x2="5" y2="19" />
  </svg>
);

export const NextTrackIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polygon points="5 5 15 12 5 19 5 5" fill="currentColor" />
    <line x1="19" y1="5" x2="19" y2="19" />
  </svg>
);

export const MusicNoteIcon: React.FC<IconProps> = ({ size = 12 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 18V5l12-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="18" cy="16" r="3" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size = 12 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const ChevronUpIcon: React.FC<IconProps> = ({ size = 12 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="18 15 12 9 6 15" />
  </svg>
);

export const CoffeeIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
    <path d="M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" />
    <line x1="8" y1="2.5" x2="8" y2="5" />
    <line x1="12" y1="2.5" x2="12" y2="5" />
  </svg>
);

export const MoonIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15.5 14" />
  </svg>
);

export const PaletteIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4a5 5 0 0 0 5-5c0-2.2-4-4-9-4Z" />
    <circle cx="8" cy="10" r="1" fill="currentColor" stroke="none" />
    <circle cx="11.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="16" cy="8.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const SlidersIcon: React.FC<IconProps> = ({ size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="4" y1="7" x2="20" y2="7" />
    <circle cx="9" cy="7" r="2" fill="currentColor" stroke="none" />
    <line x1="4" y1="17" x2="20" y2="17" />
    <circle cx="15" cy="17" r="2" fill="currentColor" stroke="none" />
  </svg>
);

export const SoundWaveIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    className={className}
    aria-hidden="true"
  >
    <line className="sw-bar sw-bar-1" x1="4" y1="10" x2="4" y2="14" />
    <line className="sw-bar sw-bar-2" x1="9.3" y1="6" x2="9.3" y2="18" />
    <line className="sw-bar sw-bar-3" x1="14.7" y1="8" x2="14.7" y2="16" />
    <line className="sw-bar sw-bar-4" x1="20" y1="10.5" x2="20" y2="13.5" />
  </svg>
);

export const AmbientSoundIcon: React.FC<{ id: AmbientSoundId; size?: number }> = ({
  id,
  size = 14,
}) => {
  switch (id) {
    case 'brown':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M3 15c2.2-2.6 4.4-2.6 6.6 0s4.4 2.6 6.6 0 3.3-2.6 4.8 0" />
          <path d="M3 10c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0 3.3-2.2 4.8 0" opacity="0.55" />
        </svg>
      );
    case 'pink':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M3 12c1.8-4.5 3.6-4.5 5.4 0s3.6 4.5 5.4 0 3.6-4.5 5.4 0" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'white':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <line x1="4" y1="12" x2="4" y2="12" />
          <line x1="8" y1="7" x2="8" y2="17" />
          <line x1="12" y1="4" x2="12" y2="20" />
          <line x1="16" y1="8" x2="16" y2="16" />
          <line x1="20" y1="11" x2="20" y2="13" />
        </svg>
      );
    case 'speech':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 6.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-4.5L7 19.5v-4H8a3 3 0 0 1-3-3v-6Z" opacity="0.65" />
          <line x1="4" y1="4" x2="20" y2="20" />
        </svg>
      );
  }
};

/**
 * Slow GPU-composited aurora ribbons behind Aurora Glass surfaces.
 */
export const AuroraRibbons: React.FC<{ overCover?: boolean; isRunning?: boolean }> = ({
  overCover = false,
  isRunning = false,
}) => (
  <div
    className={`aurora-ribbons ${overCover ? 'over-cover' : ''} ${isRunning ? 'is-running' : ''}`}
    aria-hidden="true"
  >
    <span className="aurora-band aurora-band-a" />
    <span className="aurora-band aurora-band-b" />
  </div>
);

/**
 * Tactile minimalist paper-cut hills, phase-aware sky (sun / morning mist / twilight moon),
 * and pine silhouettes rendered behind the timer on the Paper Ember theme.
 */
export const PaperScenery: React.FC<{
  phase: Phase;
  overCover?: boolean;
  isRunning?: boolean;
}> = ({ phase, overCover = false, isRunning = false }) => {
  const isRest = phase === 'longBreak';
  return (
    <div
      className={`paper-scenery ${overCover ? 'over-cover' : ''} ${isRunning ? 'is-running' : ''}`}
      aria-hidden="true"
    >
      <svg
        className="paper-scenery-svg"
        viewBox="0 0 340 520"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
      >
        <defs>
          <radialGradient id="paperSunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--paper-sun)" stopOpacity="0.62" />
            <stop offset="68%" stopColor="var(--paper-sun)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--paper-sun)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="paperHillFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--paper-hill-far)" stopOpacity="0.54" />
            <stop offset="100%" stopColor="var(--paper-hill-far)" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="paperHillNear" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--paper-hill-near)" stopOpacity="0.48" />
            <stop offset="100%" stopColor="var(--paper-hill-near)" stopOpacity="0.10" />
          </linearGradient>
        </defs>

        {/* Celestial body: warm sun on Focus/Break, calm twilight crescent moon + stars on Rest */}
        <circle cx="272" cy="146" r="58" fill="url(#paperSunGlow)" />
        {isRest ? (
          <g>
            <path
              d="M279 131 A16 16 0 1 0 286 156 A12.5 12.5 0 1 1 279 131 Z"
              fill="var(--paper-sun)"
              opacity="0.72"
            />
            <circle cx="236" cy="126" r="1.7" fill="var(--paper-tree)" opacity="0.34" />
            <circle cx="304" cy="118" r="1.4" fill="var(--paper-tree)" opacity="0.28" />
            <circle cx="294" cy="176" r="1.2" fill="var(--paper-tree)" opacity="0.26" />
          </g>
        ) : (
          <circle cx="272" cy="146" r="19" fill="var(--paper-sun)" opacity="0.44" />
        )}

        {/* Distant rolling ridge */}
        <path
          d="M-10 340 Q 52 292, 128 318 T 274 304 Q 312 298, 350 322 L 350 520 L -10 520 Z"
          fill="url(#paperHillFar)"
        />

        {/* Near warm hill */}
        <path
          d="M-10 374 Q 76 346, 166 368 T 350 356 L 350 520 L -10 520 Z"
          fill="url(#paperHillNear)"
        />

        {/* Minimalist left pine cluster */}
        <g fill="var(--paper-tree)" opacity="0.34">
          <path d="M26 328 L16 348 L21 348 L13 365 L19 365 L10 384 L42 384 L33 365 L39 365 L31 348 L36 348 Z" />
          <rect x="24.5" y="384" width="3" height="8" rx="1" />
          <path d="M52 344 L44 360 L48 360 L42 374 L46 374 L39 388 L65 388 L58 374 L62 374 L56 360 L60 360 Z" />
          <rect x="50.8" y="388" width="2.4" height="6" rx="1" />
          <path d="M8 352 L1 366 L5 366 L-1 380 L17 380 L11 366 L15 366 Z" />
        </g>

        {/* Minimalist right pine cluster */}
        <g fill="var(--paper-tree)" opacity="0.34">
          <path d="M312 324 L302 344 L307 344 L299 362 L305 362 L296 382 L328 382 L319 362 L325 362 L317 344 L322 344 Z" />
          <rect x="310.5" y="382" width="3" height="8" rx="1" />
          <path d="M286 342 L279 357 L283 357 L277 371 L281 371 L274 385 L298 385 L291 371 L295 371 L289 357 L293 357 Z" />
          <rect x="284.8" y="385" width="2.4" height="6" rx="1" />
          <path d="M332 348 L325 363 L329 363 L323 378 L341 378 L335 363 L339 363 Z" />
        </g>
      </svg>
    </div>
  );
};
