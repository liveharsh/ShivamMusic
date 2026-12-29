import React from 'react';
import { AppSettings, Song } from '../lib/types';
import { coverBorderRadius } from '../lib/theme';
import { formatTime } from '../lib/api';
import { CoverArt } from './CoverArt';
import { PrismIcon } from '../lib/icons';

interface TrackRowProps {
  song: Song;
  index: number;
  isPlaying: boolean;
  isCurrent: boolean;
  isLiked: boolean;
  settings: AppSettings;
  showCover?: boolean;
  showAlbum?: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
  onOpenMenu: (e: React.MouseEvent) => void;
  onOpenArtist?: (id: string, name: string) => void;
  onOpenAlbum?: (id: string, title: string) => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  song,
  index,
  isPlaying,
  isCurrent,
  isLiked,
  settings,
  showCover = true,
  showAlbum = false,
  onPlay,
  onToggleLike,
  onOpenMenu,
  onOpenArtist,
  onOpenAlbum,
}) => {
  const radius = coverBorderRadius(settings.songShape, 8, settings.cornerScale);

  return (
    <div
      className={`track-row ${isCurrent ? 'playing' : ''}`}
      onDoubleClick={onPlay}
      onClick={onPlay}
      onContextMenu={(e) => {
        e.preventDefault();
        onOpenMenu(e);
      }}
      role="row"
      style={{ cursor: 'pointer' }}
    >
      <div
        className="tnum"
        style={{
          width: 28,
          textAlign: 'center',
          fontSize: 13,
          color: isCurrent ? 'var(--primary)' : 'var(--on-surface-variant)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isCurrent && isPlaying ? (
          <PrismIcon name="Pause" size={14} filled style={{ color: 'var(--primary)' }} />
        ) : (
          <span>{index + 1}</span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        {showCover && <CoverArt src={song.thumbnail} seed={song.id || song.title} size={42} radius={radius} hiRes={180} />}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span
              className="t-title-sm ellipsis"
              style={{ color: isCurrent ? 'var(--primary)' : 'var(--on-surface)' }}
            >
              {song.title}
            </span>
            {song.explicit && (
              <span
                style={{
                  fontSize: 9.5,
                  padding: '1px 4px',
                  borderRadius: 3,
                  border: '1px solid var(--outline-variant)',
                  color: 'var(--on-surface-variant)',
                  lineHeight: 1.1,
                  flexShrink: 0,
                }}
              >
                E
              </span>
            )}
            {song.isLocal && (
              <span className="title-badge" style={{ flexShrink: 0 }}>LOCAL</span>
            )}
          </div>
          <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)' }}>
            {song.artists?.length && onOpenArtist ? (
              song.artists.map((a, i) => (
                <React.Fragment key={`${a.name}-${i}`}>
                  {i > 0 && ', '}
                  {a.id ? (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenArtist(a.id!, a.name);
                      }}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                      onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                    >
                      {a.name}
                    </span>
                  ) : (
                    <span>{a.name}</span>
                  )}
                </React.Fragment>
              ))
            ) : (
              song.artistText
            )}
            {showAlbum && song.album?.title && (
              <>
                {' · '}
                <span
                  onClick={(e) => {
                    if (song.album?.id && onOpenAlbum) {
                      e.stopPropagation();
                      onOpenAlbum(song.album.id, song.album.title);
                    }
                  }}
                  style={{ cursor: song.album?.id && onOpenAlbum ? 'pointer' : 'default' }}
                >
                  {song.album.title}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <button
        className={`icon-btn ${isLiked ? '' : 'track-hover-btn'}`}
        title={isLiked ? 'Remove from Liked Songs' : 'Like song'}
        onClick={(e) => {
          e.stopPropagation();
          onToggleLike();
        }}
        style={{ color: isLiked ? 'var(--like-active)' : 'var(--on-surface-variant)' }}
      >
        <PrismIcon name="Heart" size={16} filled={isLiked} />
      </button>

      <div className="t-body-sm tnum" style={{ color: 'var(--on-surface-variant)', minWidth: 42, textAlign: 'right' }}>
        {song.durationSec > 0 ? formatTime(song.durationSec) : '—'}
      </div>

      <button
        className="icon-btn track-hover-btn"
        title="More options"
        onClick={(e) => {
          e.stopPropagation();
          onOpenMenu(e);
        }}
      >
        <PrismIcon name="More" size={16} />
      </button>
    </div>
  );
};
