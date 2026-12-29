import React, { useState } from 'react';
import { PlaylistItem, Song } from '../lib/types';
import { PrismIcon } from '../lib/icons';

interface SongMenuProps {
  song: Song;
  x: number;
  y: number;
  isLiked: boolean;
  onClose: () => void;
  onPlayNow: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onStartRadio: () => void;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  onOpenAlbum?: () => void;
  onOpenArtist?: () => void;
  onSaveOffline?: () => void;
  onCopyLink: () => void;
}

export const SongContextMenu: React.FC<SongMenuProps> = ({
  song,
  x,
  y,
  isLiked,
  onClose,
  onPlayNow,
  onPlayNext,
  onAddToQueue,
  onStartRadio,
  onToggleLike,
  onAddToPlaylist,
  onOpenAlbum,
  onOpenArtist,
  onSaveOffline,
  onCopyLink,
}) => {
  const left = Math.min(x, window.innerWidth - 230);
  const top = Math.min(y, window.innerHeight - 360);

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 115 }} onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div className="dropdown-menu" style={{ left, top }}>
        <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid color-mix(in srgb, var(--on-bg) 10%, transparent)', marginBottom: 4 }}>
          <div className="t-title-sm ellipsis">{song.title}</div>
          <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)' }}>{song.artistText}</div>
        </div>
        <button className="menu-item" onClick={() => { onPlayNow(); onClose(); }}>
          <PrismIcon name="Play" size={16} /> Play now
        </button>
        <button className="menu-item" onClick={() => { onPlayNext(); onClose(); }}>
          <PrismIcon name="PlaylistPlay" size={16} /> Play next
        </button>
        <button className="menu-item" onClick={() => { onAddToQueue(); onClose(); }}>
          <PrismIcon name="QueueMusic" size={16} /> Add to queue
        </button>
        <button className="menu-item" onClick={() => { onStartRadio(); onClose(); }}>
          <PrismIcon name="Radio" size={16} /> Start radio
        </button>
        <div className="menu-sep" />
        <button className="menu-item" onClick={() => { onToggleLike(); onClose(); }}>
          <PrismIcon name="Heart" size={16} filled={isLiked} style={isLiked ? { color: 'var(--like-active)' } : undefined} />
          {isLiked ? 'Remove from Liked' : 'Save to Liked Songs'}
        </button>
        <button className="menu-item" onClick={() => { onAddToPlaylist(); onClose(); }}>
          <PrismIcon name="PlaylistAdd" size={16} /> Add to playlist
        </button>
        {onSaveOffline && !song.isLocal && (
          <button className="menu-item" onClick={() => { onSaveOffline(); onClose(); }}>
            <PrismIcon name="Download" size={16} /> Save for offline
          </button>
        )}
        <div className="menu-sep" />
        {onOpenAlbum && song.album?.id && (
          <button className="menu-item" onClick={() => { onOpenAlbum(); onClose(); }}>
            <PrismIcon name="Album" size={16} /> Go to album
          </button>
        )}
        {onOpenArtist && song.artists?.some((a) => a.id) && (
          <button className="menu-item" onClick={() => { onOpenArtist(); onClose(); }}>
            <PrismIcon name="Account" size={16} /> Go to artist
          </button>
        )}
        <button className="menu-item" onClick={() => { onCopyLink(); onClose(); }}>
          <PrismIcon name="Share" size={16} /> Copy song link
        </button>
      </div>
    </>
  );
};

interface AddToPlaylistModalProps {
  song: Song;
  playlists: PlaylistItem[];
  onClose: () => void;
  onAdd: (playlistId: string) => void;
  onCreateNew: () => void;
}

export const AddToPlaylistModal: React.FC<AddToPlaylistModalProps> = ({ song, playlists, onClose, onAdd, onCreateNew }) => (
  <div className="overlay-backdrop" onClick={onClose}>
    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <h3 className="t-headline-sm" style={{ margin: 0 }}>Add to playlist</h3>
        <button className="icon-btn" onClick={onClose}><PrismIcon name="Close" size={18} /></button>
      </div>
      <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)', marginBottom: 16 }}>
        {song.title} · {song.artistText}
      </div>
      <button className="btn-secondary" style={{ width: '100%', marginBottom: 12 }} onClick={onCreateNew}>
        <PrismIcon name="PlaylistAdd" size={16} /> Create new playlist
      </button>
      {playlists.length === 0 ? (
        <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)', textAlign: 'center', padding: 16 }}>
          No playlists yet. Create one above!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {playlists.map((pl) => (
            <button
              key={pl.id}
              className="menu-item"
              style={{ padding: '10px 12px', background: 'var(--tile-surface)' }}
              onClick={() => { onAdd(pl.id); onClose(); }}
            >
              <PrismIcon name="QueueMusic" size={18} style={{ color: 'var(--primary)' }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="t-title-sm ellipsis">{pl.title}</div>
                <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>
                  {(pl.songs?.length || 0)} songs
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  </div>
);

interface PlaylistNameModalProps {
  title: string;
  initial?: string;
  confirmLabel?: string;
  onClose: () => void;
  onConfirm: (name: string) => void;
}

export const PlaylistNameModal: React.FC<PlaylistNameModalProps> = ({
  title,
  initial = '',
  confirmLabel = 'Create',
  onClose,
  onConfirm,
}) => {
  const [name, setName] = useState(initial);
  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
        <h3 className="t-headline-sm" style={{ margin: '0 0 14px' }}>{title}</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              onConfirm(name.trim());
              onClose();
            }
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            style={{
              width: '100%',
              padding: '11px 14px',
              borderRadius: 12,
              background: 'var(--search-field-bg)',
              border: '1px solid var(--chip-border)',
              color: 'var(--on-surface)',
              fontSize: 15,
              outline: 'none',
              marginBottom: 16,
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={!name.trim()}>{confirmLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
};
