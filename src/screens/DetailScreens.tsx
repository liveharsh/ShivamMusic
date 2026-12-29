import React, { useEffect, useState } from 'react';
import { AlbumItem, AlbumPage, AppSettings, ArtistPage, PlaylistItem, PlaylistPageData, Route, Shelf, Song } from '../lib/types';
import { api } from '../lib/api';
import { coverBorderRadius } from '../lib/theme';
import { PrismIcon } from '../lib/icons';
import { CoverArt, hiResArt } from '../components/CoverArt';
import { TrackRow } from '../components/TrackRow';
import { ShelfSection } from '../components/BrowseCard';

// ---------------- ALBUM SCREEN ----------------
export const AlbumScreen: React.FC<{
  id: string;
  settings: AppSettings;
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  isSaved: boolean;
  onToggleSave: (album: AlbumItem) => void;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
  onNavigate: (r: Route) => void;
}> = ({ id, settings, currentSongId, playing, likedIds, isSaved, onToggleSave, onPlaySongs, onToggleLike, onOpenSongMenu, onNavigate }) => {
  const [album, setAlbum] = useState<AlbumPage | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.album(id).then(setAlbum).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="page-pad" style={{ display: 'flex', justifyContent: 'center', paddingTop: 90 }}><div className="spinner" /></div>;
  if (!album) return <div className="page-pad">Album not found.</div>;

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', gap: 28, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <CoverArt
          src={album.thumbnail}
          seed={album.id}
          size={210}
          radius={coverBorderRadius(settings.albumShape, 18, settings.cornerScale)}
          hiRes={544}
          style={{ boxShadow: '0 20px 48px rgba(0,0,0,0.35)' }}
        />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="t-label-sm" style={{ color: 'var(--primary)', textTransform: 'uppercase', marginBottom: 6 }}>ALBUM</div>
          <h1 className="t-display-sm" style={{ margin: 0 }}>{album.title}</h1>
          <div className="t-body-md" style={{ color: 'var(--on-surface-variant)', marginTop: 8 }}>
            {album.artists?.map((a) => a.name).join(', ')} {album.year ? `· ${album.year}` : ''} · {album.songs.length} songs
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <button className="btn-primary" onClick={() => album.songs.length && onPlaySongs(album.songs, 0)}>
              <PrismIcon name="Play" size={18} filled /> Play
            </button>
            <button className="btn-secondary" onClick={() => album.songs.length && onPlaySongs([...album.songs].sort(() => Math.random() - 0.5), 0)}>
              <PrismIcon name="Shuffle" size={17} /> Shuffle
            </button>
            <button
              className="btn-secondary"
              onClick={() => onToggleSave({ type: 'album', id: album.id, title: album.title, thumbnail: album.thumbnail, year: album.year, artists: album.artists })}
            >
              <PrismIcon name="Heart" size={17} filled={isSaved} style={isSaved ? { color: 'var(--like-active)' } : undefined} />
              {isSaved ? 'Saved' : 'Save album'}
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {album.songs.map((s, i) => (
          <TrackRow
            key={`${s.id}-${i}`}
            song={s}
            index={i}
            showCover={false}
            isPlaying={playing}
            isCurrent={currentSongId === s.id}
            isLiked={likedIds.has(s.id)}
            settings={settings}
            onPlay={() => onPlaySongs(album.songs, i)}
            onToggleLike={() => onToggleLike(s)}
            onOpenMenu={(e) => onOpenSongMenu(s, e)}
            onOpenArtist={(aid, name) => onNavigate({ name: 'artist', id: aid, title: name })}
          />
        ))}
      </div>
    </div>
  );
};

// ---------------- ARTIST SCREEN ----------------
export const ArtistScreen: React.FC<{
  id: string;
  settings: AppSettings;
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
  onNavigate: (r: Route) => void;
}> = ({ id, settings, currentSongId, playing, likedIds, onPlaySongs, onToggleLike, onOpenSongMenu, onNavigate }) => {
  const [artist, setArtist] = useState<ArtistPage | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.artist(id).then(setArtist).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="page-pad" style={{ display: 'flex', justifyContent: 'center', paddingTop: 90 }}><div className="spinner" /></div>;
  if (!artist) return <div className="page-pad">Artist not found.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ position: 'relative', padding: '48px 34px 28px', overflow: 'hidden' }}>
        {artist.thumbnail && (
          <img
            src={hiResArt(artist.thumbnail, 1000) || ''}
            alt=""
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.34, filter: 'blur(2px)' }}
          />
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.2), var(--bg))' }} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap' }}>
          <CoverArt
            src={artist.thumbnail}
            seed={artist.id}
            size={160}
            radius={coverBorderRadius(settings.artistShape, 18, settings.cornerScale)}
            icon="Account"
            hiRes={544}
            style={{ boxShadow: '0 18px 40px rgba(0,0,0,0.4)' }}
          />
          <div>
            <h1 className="t-display-md" style={{ margin: 0 }}>{artist.name}</h1>
            {artist.subscribers && <div className="t-body-md" style={{ color: 'var(--on-surface-variant)', marginTop: 4 }}>{artist.subscribers}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn-primary" onClick={() => artist.topSongs.length && onPlaySongs(artist.topSongs, 0)}>
                <PrismIcon name="Play" size={18} filled /> Play
              </button>
              <button className="btn-secondary" onClick={() => artist.topSongs.length && onPlaySongs([...artist.topSongs].sort(() => Math.random() - 0.5), 0)}>
                <PrismIcon name="Shuffle" size={17} /> Shuffle
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingTop: 10 }}>
        {artist.topSongs.length > 0 && (
          <section>
            <h2 className="t-headline-sm" style={{ margin: '0 0 10px' }}>Top Songs</h2>
            {artist.topSongs.slice(0, 10).map((s, i) => (
              <TrackRow
                key={`${s.id}-${i}`}
                song={s}
                index={i}
                isPlaying={playing}
                isCurrent={currentSongId === s.id}
                isLiked={likedIds.has(s.id)}
                settings={settings}
                onPlay={() => onPlaySongs(artist.topSongs, i)}
                onToggleLike={() => onToggleLike(s)}
                onOpenMenu={(e) => onOpenSongMenu(s, e)}
              />
            ))}
          </section>
        )}

        {artist.albums.length > 0 && <ShelfSection title="Albums" items={artist.albums} settings={settings} onPlaySongs={onPlaySongs} onNavigate={onNavigate} />}
        {artist.singles.length > 0 && <ShelfSection title="Singles & EPs" items={artist.singles} settings={settings} onPlaySongs={onPlaySongs} onNavigate={onNavigate} />}
        {artist.related.length > 0 && <ShelfSection title="Fans also like" items={artist.related} settings={settings} onPlaySongs={onPlaySongs} onNavigate={onNavigate} />}

        {artist.bio && (
          <section style={{ maxWidth: 760, background: 'var(--tile-surface)', borderRadius: 18, padding: 20 }}>
            <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', marginBottom: 6 }}>ABOUT</div>
            <p className="t-body-md" style={{ margin: 0, lineHeight: 1.6, color: 'var(--on-surface)' }}>{artist.bio}</p>
          </section>
        )}
      </div>
    </div>
  );
};

// ---------------- PLAYLIST SCREEN ----------------
export const PlaylistScreen: React.FC<{
  id: string;
  likedSongs: Song[];
  ownPlaylists: PlaylistItem[];
  settings: AppSettings;
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
  onRenamePlaylist: (id: string, title: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRemoveSongFromPlaylist: (playlistId: string, songId: string) => void;
  onNavigate: (r: Route) => void;
}> = ({
  id,
  likedSongs,
  ownPlaylists,
  settings,
  currentSongId,
  playing,
  likedIds,
  onPlaySongs,
  onToggleLike,
  onOpenSongMenu,
  onRenamePlaylist,
  onDeletePlaylist,
  onNavigate,
}) => {
  const [data, setData] = useState<PlaylistPageData | null>(null);
  const [loading, setLoading] = useState(true);

  const isLiked = id === 'LM';
  const own = ownPlaylists.find((p) => p.id === id);

  useEffect(() => {
    if (isLiked) {
      setData({ id: 'LM', title: 'Liked Songs', author: 'Shivam Music', songs: likedSongs, isOwn: true });
      setLoading(false);
      return;
    }
    if (own) {
      setData({ id: own.id, title: own.title, author: 'Your playlist', thumbnail: own.thumbnail || own.songs?.[0]?.thumbnail, songs: own.songs || [], isOwn: true });
      setLoading(false);
      return;
    }
    setLoading(true);
    api.playlist(id).then(setData).finally(() => setLoading(false));
  }, [id, isLiked, likedSongs, own]);

  if (loading) return <div className="page-pad" style={{ display: 'flex', justifyContent: 'center', paddingTop: 90 }}><div className="spinner" /></div>;
  if (!data) return <div className="page-pad">Playlist not found.</div>;

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', gap: 28, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <CoverArt
          src={data.thumbnail || data.songs[0]?.thumbnail}
          seed={data.id}
          size={200}
          spectrum={isLiked}
          icon={isLiked ? 'Heart' : 'QueueMusic'}
          radius={coverBorderRadius(settings.albumShape, 18, settings.cornerScale)}
          hiRes={544}
          style={{ boxShadow: '0 20px 48px rgba(0,0,0,0.35)' }}
        />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div className="t-label-sm" style={{ color: 'var(--primary)', textTransform: 'uppercase', marginBottom: 6 }}>
            {isLiked ? 'COLLECTION' : data.isOwn ? 'YOUR PLAYLIST' : 'PLAYLIST'}
          </div>
          <h1 className="t-display-sm" style={{ margin: 0 }}>{data.title}</h1>
          <div className="t-body-md" style={{ color: 'var(--on-surface-variant)', marginTop: 6 }}>
            {data.author || 'Shivam Music'} · {data.songs.length} songs
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <button className="btn-primary" disabled={!data.songs.length} onClick={() => onPlaySongs(data.songs, 0)}>
              <PrismIcon name="Play" size={18} filled /> Play
            </button>
            <button className="btn-secondary" disabled={!data.songs.length} onClick={() => onPlaySongs([...data.songs].sort(() => Math.random() - 0.5), 0)}>
              <PrismIcon name="Shuffle" size={17} /> Shuffle
            </button>
            {data.isOwn && !isLiked && (
              <>
                <button className="btn-secondary" onClick={() => onRenamePlaylist(data.id, data.title)}>
                  <PrismIcon name="Edit" size={16} /> Rename
                </button>
                <button className="btn-secondary" onClick={() => onDeletePlaylist(data.id)}>
                  <PrismIcon name="Delete" size={16} /> Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {data.songs.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 20, color: 'var(--on-surface-variant)' }}>
          No songs here yet. Click the heart or ⋯ menu on any song to add it!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {data.songs.map((s, i) => (
            <TrackRow
              key={`${s.id}-${i}`}
              song={s}
              index={i}
              isPlaying={playing}
              isCurrent={currentSongId === s.id}
              isLiked={likedIds.has(s.id)}
              settings={settings}
              showAlbum
              onPlay={() => onPlaySongs(data.songs, i)}
              onToggleLike={() => onToggleLike(s)}
              onOpenMenu={(e) => onOpenSongMenu(s, e)}
              onOpenArtist={(aid, name) => onNavigate({ name: 'artist', id: aid, title: name })}
              onOpenAlbum={(aid, title) => onNavigate({ name: 'album', id: aid, title })}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------- MOOD SCREEN ----------------
export const MoodScreen: React.FC<{
  params: string;
  title: string;
  settings: AppSettings;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onNavigate: (r: Route) => void;
}> = ({ params, title, settings, onPlaySongs, onNavigate }) => {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.mood(params).then((r) => setShelves(r.shelves || [])).finally(() => setLoading(false));
  }, [params]);

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <h1 className="t-display-sm" style={{ margin: 0 }}>{title}</h1>
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}><div className="spinner" /></div>
      ) : (
        shelves.map((sh, i) => (
          <ShelfSection key={`${sh.title}-${i}`} title={sh.title} items={sh.items} settings={settings} onPlaySongs={onPlaySongs} onNavigate={onNavigate} />
        ))
      )}
    </div>
  );
};
