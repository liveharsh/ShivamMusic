import React, { useEffect, useState } from 'react';
import { AppSettings, BrowseItem, Route, SearchSections, Song } from '../lib/types';
import { api } from '../lib/api';
import { PrismIcon } from '../lib/icons';
import { TrackRow } from '../components/TrackRow';
import { ShelfSection } from '../components/BrowseCard';

type SearchTab = 'ALL' | 'SONGS' | 'ALBUMS' | 'ARTISTS' | 'PLAYLISTS';

interface SearchScreenProps {
  query: string;
  recentSearches: string[];
  settings: AppSettings;
  currentSongId?: string | null;
  playing: boolean;
  likedIds: Set<string>;
  onSearchFor: (q: string) => void;
  onAddRecent: (q: string) => void;
  onClearRecent: () => void;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToggleLike: (song: Song) => void;
  onOpenSongMenu: (song: Song, e: React.MouseEvent) => void;
  onNavigate: (r: Route) => void;
  onPlayItem: (item: BrowseItem) => void;
}

const SUGGESTIONS = ['Arijit Singh', 'AP Dhillon', 'Shreya Ghoshal', 'Lo-fi chill', 'The Weeknd', 'Taylor Swift', 'Punjabi hits', '90s Bollywood'];

export const SearchScreen: React.FC<SearchScreenProps> = ({
  query,
  recentSearches,
  settings,
  currentSongId,
  playing,
  likedIds,
  onSearchFor,
  onAddRecent,
  onClearRecent,
  onPlaySongs,
  onToggleLike,
  onOpenSongMenu,
  onNavigate,
  onPlayItem,
}) => {
  const [tab, setTab] = useState<SearchTab>('ALL');
  const [results, setResults] = useState<SearchSections | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      api
        .search(trimmed)
        .then((res) => {
          if (!cancelled) setResults(res);
        })
        .catch((err) => {
          if (!cancelled) setError(err.message || 'Search failed');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const songs = (results?.songs || []).filter((s) => !(settings.explicitHide && s.explicit));
  const albums = results?.albums || [];
  const artists = results?.artists || [];
  const playlists = results?.playlists || [];

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h1 className="t-headline-md" style={{ margin: 0 }}>
          {query.trim() ? `Results for "${query}"` : 'Search'}
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = query.trim();
            if (q) { onAddRecent(q); onSearchFor(q); }
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            maxWidth: 520,
            padding: '10px 14px',
            borderRadius: `calc(14px * ${settings.cornerScale})`,
            background: 'var(--search-field-bg)',
            border: '1px solid var(--sidebar-border)',
          }}
        >
          <PrismIcon name="Search" size={18} style={{ color: 'var(--search-placeholder)' }} />
          <input
            value={query}
            onChange={(e) => onSearchFor(e.target.value)}
            placeholder="Search songs, albums, artists, playlists..."
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--on-surface)',
              fontSize: 15,
            }}
          />
          {query && (
            <button type="button" onClick={() => onSearchFor('')} style={{ color: 'var(--search-placeholder)', display: 'flex' }}>
              <PrismIcon name="Close" size={16} />
            </button>
          )}
        </form>
      </div>

      <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
        {(['ALL', 'SONGS', 'ALBUMS', 'ARTISTS', 'PLAYLISTS'] as SearchTab[]).map((t) => (
          <button key={t} className={`pill-chip ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t[0] + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {!query.trim() ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {recentSearches.length > 0 && (
            <section>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h2 className="t-title-lg" style={{ margin: 0 }}>Recent searches</h2>
                <button className="t-label-md" style={{ color: 'var(--on-surface-variant)' }} onClick={onClearRecent}>
                  Clear
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {recentSearches.map((q) => (
                  <button key={q} className="pill-chip" onClick={() => onSearchFor(q)}>
                    <PrismIcon name="History" size={14} /> {q}
                  </button>
                ))}
              </div>
            </section>
          )}
          <section>
            <h2 className="t-title-lg" style={{ margin: '0 0 12px' }}>Try searching</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map((s) => (
                <button key={s} className="btn-secondary" style={{ padding: '8px 16px', fontSize: 13 }} onClick={() => { onAddRecent(s); onSearchFor(s); }}>
                  <PrismIcon name="Search" size={14} /> {s}
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 64, gap: 12, color: 'var(--on-surface-variant)' }}>
          <div className="spinner" />
          <span>Searching YouTube Music...</span>
        </div>
      ) : error ? (
        <div style={{ padding: 36, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 18 }}>
          <div className="t-title-md">{error}</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          {(tab === 'ALL' || tab === 'SONGS') && songs.length > 0 && (
            <section>
              <h2 className="t-headline-sm" style={{ margin: '0 0 10px' }}>Songs</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {(tab === 'ALL' ? songs.slice(0, 8) : songs).map((s, i) => (
                  <TrackRow
                    key={`${s.id}-${i}`}
                    song={s}
                    index={i}
                    isPlaying={playing}
                    isCurrent={currentSongId === s.id}
                    isLiked={likedIds.has(s.id)}
                    settings={settings}
                    showAlbum
                    onPlay={() => { onAddRecent(query.trim()); onPlaySongs(songs, i); }}
                    onToggleLike={() => onToggleLike(s)}
                    onOpenMenu={(e) => onOpenSongMenu(s, e)}
                    onOpenArtist={(id, name) => onNavigate({ name: 'artist', id, title: name })}
                    onOpenAlbum={(id, title) => onNavigate({ name: 'album', id, title })}
                  />
                ))}
              </div>
            </section>
          )}

          {(tab === 'ALL' || tab === 'ALBUMS') && albums.length > 0 && (
            <ShelfSection
              title="Albums"
              items={albums}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
              onPlayAlbumOrPlaylist={onPlayItem}
            />
          )}

          {(tab === 'ALL' || tab === 'ARTISTS') && artists.length > 0 && (
            <ShelfSection
              title="Artists"
              items={artists}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
            />
          )}

          {(tab === 'ALL' || tab === 'PLAYLISTS') && playlists.length > 0 && (
            <ShelfSection
              title="Playlists"
              items={playlists}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
              onPlayAlbumOrPlaylist={onPlayItem}
            />
          )}
        </div>
      )}
    </div>
  );
};
