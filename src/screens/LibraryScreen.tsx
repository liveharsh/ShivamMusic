import React, { useMemo, useRef, useState } from 'react';
import {
  AlbumItem,
  AppSettings,
  ArtistItem,
  PlayedEntry,
  PlaylistItem,
  Route,
  Song,
  YtmAccountInfo,
  YtmHistorySection,
} from '../lib/types';
import { coverBorderRadius } from '../lib/theme';
import { PrismIcon } from '../lib/icons';
import { CoverArt } from '../components/CoverArt';
import { TrackRow } from '../components/TrackRow';
import { BrowseCard } from '../components/BrowseCard';

type LibTab = 'PLAYLISTS' | 'SONGS' | 'ALBUMS' | 'ARTISTS' | 'HISTORY';

export const LibraryScreen: React.FC<{
  settings: AppSettings;
  likedSongs: Song[];
  playlists: PlaylistItem[];
  savedAlbums: AlbumItem[];
  savedArtists: ArtistItem[];
  plays: PlayedEntry[];
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
  onNewPlaylist: () => void;
  onNavigate: (r: Route) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  ytmAccount: YtmAccountInfo;
  ytmPlaylists: PlaylistItem[];
  ytmHistorySections: YtmHistorySection[];
  syncing: boolean;
  onOpenSignIn: () => void;
  onSyncYtm: () => void;
}> = ({
  settings,
  likedSongs,
  playlists,
  savedAlbums,
  savedArtists,
  plays,
  currentSongId,
  playing,
  likedIds,
  onPlaySongs,
  onToggleLike,
  onOpenSongMenu,
  onNewPlaylist,
  onNavigate,
  onUpdateSettings,
  ytmAccount,
  ytmPlaylists,
  ytmHistorySections,
  syncing,
  onOpenSignIn,
  onSyncYtm,
}) => {
  const [tab, setTab] = useState<LibTab>('PLAYLISTS');
  const recentPlays = useMemo(() => [...plays].reverse().slice(0, 150), [plays]);
  const allPlaylists = useMemo(() => [...playlists, ...ytmPlaylists], [playlists, ytmPlaylists]);

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1 className="t-display-sm" style={{ margin: 0 }}>Library</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn-secondary"
            style={{ padding: '7px 14px', fontSize: 13 }}
            onClick={() => onUpdateSettings({ libraryView: settings.libraryView === 'GRID' ? 'LIST' : 'GRID' })}
          >
            <PrismIcon name={settings.libraryView === 'GRID' ? 'Rows' : 'Grid'} size={15} />
            {settings.libraryView === 'GRID' ? 'List' : 'Grid'}
          </button>
          <button className="btn-primary" style={{ padding: '7px 16px', fontSize: 13 }} onClick={onNewPlaylist}>
            <PrismIcon name="PlaylistAdd" size={16} /> New playlist
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
        {(['PLAYLISTS', 'SONGS', 'ALBUMS', 'ARTISTS', 'HISTORY'] as LibTab[]).map((t) => (
          <button key={t} className={`pill-chip ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t[0] + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* YouTube Music Account Sync Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
          padding: '14px 18px',
          borderRadius: 16,
          background: 'var(--tile-surface)',
          border: '1px solid var(--sidebar-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {ytmAccount.signedIn && ytmAccount.avatar ? (
            <img src={ytmAccount.avatar} alt="" referrerPolicy="no-referrer" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'color-mix(in srgb, var(--primary) 16%, transparent)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <PrismIcon name="Person" size={20} />
            </div>
          )}
          <div>
            <div className="t-title-sm">
              {ytmAccount.signedIn ? `${ytmAccount.name} · Connected` : 'Connect YouTube Music Account'}
            </div>
            <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>
              {ytmAccount.signedIn
                ? `${ytmPlaylists.length} YTM playlists · ${likedSongs.length} liked · ${ytmHistorySections.reduce((a, s) => a + s.songs.length, 0)} history tracks synced`
                : 'Login karke apni saari playlists, liked songs, aur listening history le aao'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {ytmAccount.signedIn && (
            <button className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13 }} disabled={syncing} onClick={onSyncYtm}>
              <PrismIcon name="Refresh" size={15} /> {syncing ? 'Syncing...' : 'Sync now'}
            </button>
          )}
          <button className="btn-primary" style={{ padding: '7px 15px', fontSize: 13 }} onClick={onOpenSignIn}>
            {ytmAccount.signedIn ? 'Account' : 'Sign in'}
          </button>
        </div>
      </div>

      {tab === 'PLAYLISTS' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div className="shortcut-grid">
            <button className="shortcut-tile" onClick={() => onNavigate({ name: 'playlist', id: 'LM', title: 'Liked Songs' })}>
              <CoverArt size={56} radius="0" spectrum icon="Heart" />
              <div style={{ padding: '0 12px' }}>
                <div className="t-title-sm">Liked Songs</div>
                <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>{likedSongs.length} songs</div>
              </div>
            </button>
            <button className="shortcut-tile" onClick={() => onNavigate({ name: 'replay' })}>
              <div className="shortcut-tile-icon"><PrismIcon name="Replay" size={22} /></div>
              <div style={{ padding: '0 12px' }}>
                <div className="t-title-sm">Replay</div>
                <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>{plays.length} plays</div>
              </div>
            </button>
            <button className="shortcut-tile" onClick={() => onNavigate({ name: 'local' })}>
              <div className="shortcut-tile-icon"><PrismIcon name="Folder" size={22} /></div>
              <div style={{ padding: '0 12px' }}>
                <div className="t-title-sm">Local Files</div>
                <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Play MP3 / FLAC / WAV</div>
              </div>
            </button>
            <button className="shortcut-tile" onClick={() => onNavigate({ name: 'downloads' })}>
              <div className="shortcut-tile-icon"><PrismIcon name="Download" size={22} /></div>
              <div style={{ padding: '0 12px' }}>
                <div className="t-title-sm">Downloads</div>
                <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Saved offline tracks</div>
              </div>
            </button>
          </div>

          <div
            style={{
              display: settings.libraryView === 'GRID' ? 'grid' : 'flex',
              gridTemplateColumns: settings.libraryView === 'GRID' ? 'repeat(auto-fill, minmax(168px, 1fr))' : undefined,
              flexDirection: settings.libraryView === 'LIST' ? 'column' : undefined,
              gap: 18,
            }}
          >
            {allPlaylists.map((pl) => (
              <BrowseCard
                key={pl.id}
                item={{
                  type: 'playlist',
                  id: pl.id,
                  title: pl.title,
                  subtitle: pl.isYtm ? (pl.subtitle || 'YouTube Music') : `${pl.songs?.length || 0} songs`,
                  thumbnail: pl.thumbnail || pl.songs?.[0]?.thumbnail,
                }}
                settings={settings}
                onClick={() => onNavigate({ name: 'playlist', id: pl.id, title: pl.title })}
                onPlay={pl.songs?.length ? () => onPlaySongs(pl.songs!, 0) : undefined}
              />
            ))}
          </div>
          {allPlaylists.length === 0 && (
            <div style={{ padding: 36, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 18, color: 'var(--on-surface-variant)' }}>
              No playlists yet. Sign in to YouTube Music above or click <b>New playlist</b>!
            </div>
          )}
        </div>
      )}

      {tab === 'SONGS' && (
        likedSongs.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 18, color: 'var(--on-surface-variant)' }}>
            Heart any song to save it here.
          </div>
        ) : (
          <div>
            {likedSongs.map((s, i) => (
              <TrackRow
                key={`${s.id}-${i}`}
                song={s}
                index={i}
                isPlaying={playing}
                isCurrent={currentSongId === s.id}
                isLiked={likedIds.has(s.id)}
                settings={settings}
                showAlbum
                onPlay={() => onPlaySongs(likedSongs, i)}
                onToggleLike={() => onToggleLike(s)}
                onOpenMenu={(e) => onOpenSongMenu(s, e)}
              />
            ))}
          </div>
        )
      )}

      {tab === 'ALBUMS' && (
        savedAlbums.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 18, color: 'var(--on-surface-variant)' }}>
            Save albums from any album page to keep them here.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))', gap: 18 }}>
            {savedAlbums.map((al) => (
              <BrowseCard key={al.id} item={al} settings={settings} onClick={() => onNavigate({ name: 'album', id: al.id, title: al.title })} />
            ))}
          </div>
        )
      )}

      {tab === 'ARTISTS' && (
        savedArtists.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 18, color: 'var(--on-surface-variant)' }}>
            Artists you listen to will appear here.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))', gap: 18 }}>
            {savedArtists.map((ar) => (
              <BrowseCard key={ar.id} item={ar} settings={settings} onClick={() => onNavigate({ name: 'artist', id: ar.id, title: ar.title })} />
            ))}
          </div>
        )
      )}

      {tab === 'HISTORY' && (
        ytmHistorySections.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {ytmHistorySections.map((sec) => (
              <section key={sec.title}>
                <h2 className="t-title-lg" style={{ margin: '0 0 8px' }}>{sec.title}</h2>
                {sec.songs.map((s, i) => (
                  <TrackRow
                    key={`${sec.title}-${s.id}-${i}`}
                    song={s}
                    index={i}
                    isPlaying={playing}
                    isCurrent={currentSongId === s.id}
                    isLiked={likedIds.has(s.id)}
                    settings={settings}
                    onPlay={() => onPlaySongs(sec.songs, i)}
                    onToggleLike={() => onToggleLike(s)}
                    onOpenMenu={(e) => onOpenSongMenu(s, e)}
                    onOpenArtist={(id, name) => onNavigate({ name: 'artist', id, title: name })}
                    onOpenAlbum={(id, title) => onNavigate({ name: 'album', id, title })}
                  />
                ))}
              </section>
            ))}
          </div>
        ) : recentPlays.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 18, color: 'var(--on-surface-variant)' }}>
            Play some music or sign in to YouTube Music to see your listening history.
          </div>
        ) : (
          <div>
            {recentPlays.map((p, i) => (
              <TrackRow
                key={`${p.song.id}-${p.at}-${i}`}
                song={p.song}
                index={i}
                isPlaying={playing}
                isCurrent={currentSongId === p.song.id}
                isLiked={likedIds.has(p.song.id)}
                settings={settings}
                onPlay={() => onPlaySongs(recentPlays.map((x) => x.song), i)}
                onToggleLike={() => onToggleLike(p.song)}
                onOpenMenu={(e) => onOpenSongMenu(p.song, e)}
              />
            ))}
          </div>
        )
      )}
    </div>
  );
};

// ---------------- LOCAL FILES SCREEN ----------------
export const LocalFilesScreen: React.FC<{
  settings: AppSettings;
  localSongs: Song[];
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  onAddFiles: (files: FileList) => void;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
}> = ({ settings, localSongs, currentSongId, playing, likedIds, onAddFiles, onPlaySongs, onToggleLike, onOpenSongMenu }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="t-display-sm" style={{ margin: 0 }}>Local Files</h1>
          <div className="t-body-md" style={{ color: 'var(--on-surface-variant)', marginTop: 4 }}>
            Play MP3, FLAC, WAV, OGG, and M4A directly from your computer in the browser
          </div>
        </div>
        <button className="btn-primary" onClick={() => inputRef.current?.click()}>
          <PrismIcon name="Upload" size={17} /> Add audio files
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          multiple
          hidden
          onChange={(e) => e.target.files && onAddFiles(e.target.files)}
        />
      </div>

      {localSongs.length === 0 ? (
        <div
          onClick={() => inputRef.current?.click()}
          style={{
            border: '2px dashed var(--chip-border)',
            borderRadius: 22,
            padding: 56,
            textAlign: 'center',
            cursor: 'pointer',
            color: 'var(--on-surface-variant)',
          }}
        >
          <PrismIcon name="Folder" size={40} style={{ marginBottom: 12 }} />
          <div className="t-title-md" style={{ color: 'var(--on-surface)' }}>Click to select music files from your PC</div>
          <div className="t-body-sm" style={{ marginTop: 6 }}>Works completely offline with EQ, visualizers, and vinyl mode</div>
        </div>
      ) : (
        <div>
          {localSongs.map((s, i) => (
            <TrackRow
              key={`${s.id}-${i}`}
              song={s}
              index={i}
              isPlaying={playing}
              isCurrent={currentSongId === s.id}
              isLiked={likedIds.has(s.id)}
              settings={settings}
              onPlay={() => onPlaySongs(localSongs, i)}
              onToggleLike={() => onToggleLike(s)}
              onOpenMenu={(e) => onOpenSongMenu(s, e)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------- DOWNLOADS SCREEN ----------------
export const DownloadsScreen: React.FC<{
  settings: AppSettings;
  downloads: Song[];
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
  onRemoveDownload: (id: string) => void;
}> = ({ settings, downloads, currentSongId, playing, likedIds, onPlaySongs, onToggleLike, onOpenSongMenu, onRemoveDownload }) => (
  <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
    <div>
      <h1 className="t-display-sm" style={{ margin: 0 }}>Downloads</h1>
      <div className="t-body-md" style={{ color: 'var(--on-surface-variant)', marginTop: 4 }}>
        Songs you saved for offline quick playback
      </div>
    </div>
    {downloads.length === 0 ? (
      <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 20, color: 'var(--on-surface-variant)' }}>
        No saved downloads yet. Use the ⋯ menu on any song and click <b>Save for offline</b>.
      </div>
    ) : (
      <div>
        {downloads.map((s, i) => (
          <div key={`${s.id}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ flex: 1 }}>
              <TrackRow
                song={s}
                index={i}
                isPlaying={playing}
                isCurrent={currentSongId === s.id}
                isLiked={likedIds.has(s.id)}
                settings={settings}
                onPlay={() => onPlaySongs(downloads, i)}
                onToggleLike={() => onToggleLike(s)}
                onOpenMenu={(e) => onOpenSongMenu(s, e)}
              />
            </div>
            <button className="icon-btn" title="Remove download" onClick={() => onRemoveDownload(s.id)}>
              <PrismIcon name="Delete" size={16} />
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);
