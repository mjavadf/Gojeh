import React from 'react';
import { MediaStatus } from '../engine/types';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  MusicNoteIcon,
  NextTrackIcon,
  PauseIcon,
  PlayIcon,
  PrevTrackIcon,
} from './Icons';

interface NowPlayingBarProps {
  visible: boolean;
  collapsed: boolean;
  mediaStatus: MediaStatus | null;
  onToggleCollapse: () => void;
  onTogglePlayPause: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
}

export const NowPlayingBar: React.FC<NowPlayingBarProps> = ({
  visible,
  collapsed,
  mediaStatus,
  onToggleCollapse,
  onTogglePlayPause,
  onPrevTrack,
  onNextTrack,
}) => {
  if (!visible || !mediaStatus?.detected || !mediaStatus.track) {
    return null;
  }

  const [title, artist] = mediaStatus.track.split(' — ');

  if (collapsed) {
    return (
      <div className="now-playing-wrap is-collapsed">
        <button
          type="button"
          className="now-playing-chip"
          onClick={onToggleCollapse}
          title={`${mediaStatus.track} · Click to expand music controls`}
        >
          <span className={`np-note ${mediaStatus.isPlaying ? 'is-playing' : ''}`}>
            <MusicNoteIcon size={11} />
          </span>
          <span className="np-chip-title">{title}</span>
          <ChevronUpIcon size={11} />
        </button>
      </div>
    );
  }

  return (
    <div className="now-playing-wrap">
      <div className="now-playing-bar">
        {mediaStatus.thumbnailDataUrl ? (
          <img src={mediaStatus.thumbnailDataUrl} alt="" className="np-thumb" />
        ) : (
          <span className="np-thumb-fallback">
            <MusicNoteIcon size={12} />
          </span>
        )}

        <div className="np-meta" title={mediaStatus.track}>
          <span className="np-title">{title}</span>
          {artist && <span className="np-artist">{artist}</span>}
        </div>

        <div className="np-controls">
          <button
            type="button"
            className="np-btn"
            onClick={onPrevTrack}
            title="Previous track"
            aria-label="Previous track"
          >
            <PrevTrackIcon size={12} />
          </button>

          <button
            type="button"
            className={`np-btn np-btn-play ${mediaStatus.isPlaying ? 'is-playing' : ''}`}
            onClick={onTogglePlayPause}
            title={mediaStatus.isPlaying ? 'Pause music' : 'Play music'}
            aria-label={mediaStatus.isPlaying ? 'Pause music' : 'Play music'}
          >
            {mediaStatus.isPlaying ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
          </button>

          <button
            type="button"
            className="np-btn"
            onClick={onNextTrack}
            title="Next track"
            aria-label="Next track"
          >
            <NextTrackIcon size={12} />
          </button>

          <button
            type="button"
            className="np-btn np-collapse"
            onClick={onToggleCollapse}
            title="Collapse Now Playing"
            aria-label="Collapse Now Playing"
          >
            <ChevronDownIcon size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};
