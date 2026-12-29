import React from 'react';
import { AppSettings, BrowseItem, Route, Song } from '../lib/types';
import { coverBorderRadius } from '../lib/theme';
import { CoverArt } from './CoverArt';
import { PrismIcon } from '../lib/icons';

interface BrowseCardProps {
  item: BrowseItem;
  settings: AppSettings;
  onClick: () => void;
  onPlay?: () => void;
}

export const BrowseCard: React.FC<BrowseCardProps> = ({ item, settings, onClick, onPlay }) => {
  const isArtist = item.type === 'artist';
  const isSong = item.type === 'song';
  const shape = isArtist ? settings.artistShape : isSong ? settings.songShape : settings.albumShape;
  const radius = coverBorderRadius(shape, isSong ? 12 : 14, settings.cornerScale);

  const subtitle =
    item.type === 'song'
      ? item.song.artistText
      : item.type === 'mood'
        ? ''
        : item.subtitle ||
          (item.type === 'album' ? item.year || 'Album' : item.type === 'artist' ? 'Artist' : item.type === 'playlist' ? item.author || 'Playlist' : '');

  return (
    <div className="browse-card" onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onClick()}>
      <div className="browse-card-media" style={{ borderRadius: radius }}>
        <CoverArt
          src={item.thumbnail}
          seed={item.id || item.title}
          size="100%"
          radius={radius}
          spectrum={item.id === 'LM'}
          icon={isArtist ? 'Account' : item.type === 'playlist' ? 'QueueMusic' : 'Song'}
          alt={item.title}
        />
        {onPlay && (
          <button
            className="browse-card-play"
            aria-label={`Play ${item.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
          >
            <PrismIcon name="Play" size={18} filled />
          </button>
        )}
      </div>
      <div style={{ minWidth: 0, textAlign: isArtist ? 'center' : 'left' }}>
        <div className="t-title-sm ellipsis" style={{ color: 'var(--on-surface)' }}>
          {item.title}
        </div>
        {subtitle && (
          <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)', marginTop: 2 }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};

interface ShelfSectionProps {
  title: string;
  subtitle?: string;
  items: BrowseItem[];
  settings: AppSettings;
  onPlaySongs: (songs: Song[], index: number) => void;
  onNavigate: (route: Route) => void;
  onPlayAlbumOrPlaylist?: (item: BrowseItem) => void;
}

export const ShelfSection: React.FC<ShelfSectionProps> = ({
  title,
  subtitle,
  items,
  settings,
  onPlaySongs,
  onNavigate,
  onPlayAlbumOrPlaylist,
}) => {
  if (!items.length) return null;
  const shelfSongs = items.filter((i): i is Extract<BrowseItem, { type: 'song' }> => i.type === 'song').map((i) => i.song);

  return (
    <section>
      <div className="shelf-header">
        <div>
          {subtitle && (
            <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', textTransform: 'uppercase', marginBottom: 2 }}>
              {subtitle}
            </div>
          )}
          <h2 className="t-headline-sm" style={{ margin: 0, color: 'var(--on-surface)' }}>
            {title}
          </h2>
        </div>
      </div>

      <div className="shelf-scroll">
        {items.map((item, idx) => {
          if (item.type === 'mood') {
            return (
              <button
                key={`${item.id}-${idx}`}
                onClick={() => onNavigate({ name: 'mood', params: item.params, title: item.title })}
                style={{
                  minWidth: 168,
                  height: 60,
                  padding: '0 18px',
                  borderRadius: `calc(14px * ${settings.cornerScale})`,
                  background: item.color ? `${item.color}22` : 'var(--tile-surface)',
                  border: `1px solid ${item.color ? `${item.color}55` : 'var(--chip-border)'}`,
                  borderLeft: `4px solid ${item.color || 'var(--primary)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  fontWeight: 500,
                  fontSize: 14,
                  color: 'var(--on-surface)',
                  flexShrink: 0,
                  textAlign: 'left',
                }}
              >
                <span className="ellipsis">{item.title}</span>
              </button>
            );
          }

          const handleClick = () => {
            if (item.type === 'song') {
              const sIdx = shelfSongs.findIndex((s) => s.id === item.song.id);
              onPlaySongs(shelfSongs, Math.max(0, sIdx));
            } else if (item.type === 'album') {
              onNavigate({ name: 'album', id: item.id, title: item.title });
            } else if (item.type === 'artist') {
              onNavigate({ name: 'artist', id: item.id, title: item.title });
            } else if (item.type === 'playlist') {
              onNavigate({ name: 'playlist', id: item.id, title: item.title });
            }
          };

          const handlePlay =
            item.type === 'song'
              ? handleClick
              : item.type === 'album' || item.type === 'playlist'
                ? () => onPlayAlbumOrPlaylist?.(item)
                : undefined;

          return (
            <BrowseCard
              key={`${item.type}-${item.id}-${idx}`}
              item={item}
              settings={settings}
              onClick={handleClick}
              onPlay={handlePlay}
            />
          );
        })}
      </div>
    </section>
  );
};
