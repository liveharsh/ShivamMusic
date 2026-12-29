import React, { useEffect, useMemo, useState } from 'react';
import { AppSettings, BrowseItem, PlayedEntry, Route, Shelf, Song } from '../lib/types';
import { api } from '../lib/api';
import { coverBorderRadius } from '../lib/theme';
import { PrismIcon } from '../lib/icons';
import { CoverArt } from '../components/CoverArt';
import { ShelfSection } from '../components/BrowseCard';

interface HomeScreenProps {
  settings: AppSettings;
  plays: PlayedEntry[];
  likedSongs: Song[];
  currentSong: Song | null;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onStartRadio: (song: Song) => void;
  onNavigate: (r: Route) => void;
  onPlayItem: (item: BrowseItem) => void;
}

function greetingForHour(h: number): string {
  if (h < 5) return 'Late night vibes';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  plays,
  likedSongs,
  currentSong,
  onPlaySongs,
  onStartRadio,
  onNavigate,
  onPlayItem,
}) => {
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .home(retryTick > 0)
      .then((res) => {
        if (!cancelled) setShelves(res.shelves || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load Home feed');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retryTick]);

  const dateLabel = useMemo(() => {
    return new Date()
      .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
      .toUpperCase();
  }, []);

  const recentSongs = useMemo(() => {
    const seen = new Set<string>();
    const out: Song[] = [];
    for (const p of [...plays].reverse()) {
      if (!seen.has(p.song.id)) {
        seen.add(p.song.id);
        out.push(p.song);
      }
      if (out.length >= 20) break;
    }
    return out;
  }, [plays]);

  // Quick Picks extracted from first song shelf or combined songs
  const quickPicks = useMemo(() => {
    const picks: Song[] = [];
    const seen = new Set<string>();
    for (const sh of shelves) {
      for (const it of sh.items) {
        if (it.type === 'song' && !seen.has(it.song.id)) {
          seen.add(it.song.id);
          picks.push(it.song);
        }
      }
      if (picks.length >= 16) break;
    }
    if (!picks.length) {
      return [...recentSongs, ...likedSongs].slice(0, 16);
    }
    return picks.slice(0, 16);
  }, [shelves, recentSongs, likedSongs]);

  // Speed Dial tiles
  const speedDial = useMemo(() => {
    const items: BrowseItem[] = [];
    const seen = new Set<string>();
    for (const s of [...recentSongs, ...likedSongs]) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        items.push({ type: 'song', id: s.id, title: s.title, subtitle: s.artistText, thumbnail: s.thumbnail, song: s });
      }
      if (items.length >= 18) break;
    }
    for (const sh of shelves) {
      for (const it of sh.items) {
        if (items.length >= 18) break;
        if (!seen.has(it.id) && it.type !== 'mood') {
          seen.add(it.id);
          items.push(it);
        }
      }
    }
    return items;
  }, [recentSongs, likedSongs, shelves]);

  const continueSong = recentSongs[0] || currentSong;

  const shortcutTiles = [
    { key: 'liked', title: 'Liked Songs', icon: 'Heart', onClick: () => onNavigate({ name: 'playlist', id: 'LM', title: 'Liked Songs' }) },
    { key: 'replay', title: 'Replay', icon: 'Replay', onClick: () => onNavigate({ name: 'replay' }) },
    { key: 'library', title: 'Library', icon: 'Library', onClick: () => onNavigate({ name: 'library' }) },
    { key: 'explore', title: 'Moods & Charts', icon: 'Mood', onClick: () => onNavigate({ name: 'explore' }) },
    { key: 'search', title: 'Search', icon: 'Search', onClick: () => onNavigate({ name: 'search', query: '' }) },
    { key: 'downloads', title: 'Downloads', icon: 'Download', onClick: () => onNavigate({ name: 'downloads' }) },
    { key: 'eq', title: 'Equalizer', icon: 'Equalizer', onClick: () => onNavigate({ name: 'settings', page: 'sound_quality' }) },
    { key: 'together', title: 'Listen Together', icon: 'Groups', onClick: () => onNavigate({ name: 'together' }) },
  ];

  // Build quick pick columns of 4
  const qpColumns: Song[][] = [];
  for (let i = 0; i < quickPicks.length; i += 4) qpColumns.push(quickPicks.slice(i, i + 4));

  // Build Speed Dial pages (3x rows)
  const dialPerPage = 3 * settings.speedDialRows;
  const dialPages: BrowseItem[][] = [];
  for (let i = 0; i < speedDial.length; i += dialPerPage) {
    dialPages.push(speedDial.slice(i, i + dialPerPage));
  }

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {/* Top Greeting Header */}
      {settings.homeHeader !== 'NONE' && (
        <div
          style={{
            position: 'relative',
            borderRadius: settings.homeHeader === 'NOW_PLAYING' ? 22 : 0,
            overflow: settings.homeHeader === 'NOW_PLAYING' ? 'hidden' : 'visible',
            padding: settings.homeHeader === 'NOW_PLAYING' ? '28px 26px' : 0,
          }}
        >
          {settings.homeHeader === 'NOW_PLAYING' && continueSong?.thumbnail && (
            <img
              src={continueSong.thumbnail}
              alt=""
              style={{
                position: 'absolute',
                inset: '-20%',
                width: '140%',
                height: '140%',
                objectFit: 'cover',
                filter: 'blur(48px) brightness(0.45)',
                zIndex: 0,
                pointerEvents: 'none',
              }}
            />
          )}
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', marginBottom: 4 }}>
                {dateLabel}
              </div>
              <h1 className="t-display-md" style={{ margin: 0, color: 'var(--on-surface)' }}>
                {greetingForHour(new Date().getHours())}
                {settings.greetingShowName && settings.accountName ? `, ${settings.accountName}` : ''}
              </h1>
              {settings.continueLine && continueSong && (
                <button
                  onClick={() => onPlaySongs([continueSong], 0)}
                  style={{
                    marginTop: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '7px 14px',
                    borderRadius: 999,
                    background: 'var(--tile-surface)',
                    border: '1px solid var(--chip-border)',
                  }}
                >
                  <span style={{ width: 20, height: 3, borderRadius: 99, background: 'var(--spectrum-horiz)' }} />
                  <span className="t-body-md ellipsis" style={{ maxWidth: 320 }}>
                    Continue {continueSong.album?.title || continueSong.title}
                  </span>
                  <PrismIcon name="Forward" size={14} style={{ color: 'var(--on-surface-variant)' }} />
                </button>
              )}
            </div>

            <div
              style={{
                padding: '7px 13px',
                borderRadius: `calc(9px * ${settings.cornerScale})`,
                background: 'var(--inverse-surface)',
                color: 'var(--inverse-on-surface)',
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              Space play · Ctrl K search · F player
            </div>
          </div>
        </div>
      )}

      {/* Shortcut Tiles */}
      {settings.homeShowTiles && (
        <div className="shortcut-grid">
          {shortcutTiles.map((t) => (
            <button key={t.key} className="shortcut-tile" onClick={t.onClick}>
              <div className="shortcut-tile-icon">
                <PrismIcon name={t.icon} size={20} />
              </div>
              <span className="shortcut-tile-title clamp-2">{t.title}</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 64, gap: 14, color: 'var(--on-surface-variant)' }}>
          <div className="spinner" />
          <span className="t-body-md">Loading YouTube Music...</span>
        </div>
      ) : error && !shelves.length ? (
        <div style={{ textAlign: 'center', padding: 48, background: 'var(--tile-surface)', borderRadius: 20 }}>
          <div className="t-title-md" style={{ marginBottom: 8 }}>Couldn't reach YouTube Music</div>
          <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)', marginBottom: 16 }}>{error}</div>
          <button className="btn-primary" onClick={() => setRetryTick((x) => x + 1)}>Retry</button>
        </div>
      ) : (
        <>
          {/* Quick Picks */}
          {settings.homeShowQuickPicks && qpColumns.length > 0 && (
            <section>
              <div className="shelf-header">
                <h2 className="t-headline-sm" style={{ margin: 0 }}>Quick picks</h2>
              </div>
              <div className="quick-picks-scroll">
                {qpColumns.map((col, ci) => (
                  <div key={ci} className="quick-picks-col">
                    {col.map((song, ri) => (
                      <button
                        key={song.id}
                        className="quick-pick-row"
                        onClick={() => (settings.quickPicksRadio ? onStartRadio(song) : onPlaySongs(quickPicks, ci * 4 + ri))}
                      >
                        <CoverArt
                          src={song.thumbnail}
                          seed={song.id}
                          size={48}
                          radius={coverBorderRadius(settings.songShape, 9, settings.cornerScale)}
                          hiRes={180}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="t-title-sm ellipsis" style={{ color: 'var(--on-surface)' }}>{song.title}</div>
                          <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)' }}>{song.artistText}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recently Played */}
          {settings.homeShowRecent && recentSongs.length > 0 && (
            <ShelfSection
              title="Recently played"
              items={recentSongs.slice(0, 14).map((song) => ({
                type: 'song',
                id: song.id,
                title: song.title,
                subtitle: song.artistText,
                thumbnail: song.thumbnail,
                song,
              }))}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
            />
          )}

          {/* Liked Songs */}
          {settings.homeShowLiked && likedSongs.length > 0 && (
            <ShelfSection
              title="Your Liked Songs"
              items={likedSongs.slice(0, 14).map((song) => ({
                type: 'song',
                id: song.id,
                title: song.title,
                subtitle: song.artistText,
                thumbnail: song.thumbnail,
                song,
              }))}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
            />
          )}

          {/* Speed Dial */}
          {settings.homeShowSpeedDial && dialPages.length > 0 && (
            <section>
              <div className="shelf-header">
                <h2 className="t-headline-sm" style={{ margin: 0 }}>Speed dial</h2>
              </div>
              <div className="dial-scroll">
                {dialPages.slice(0, 2).map((page, pi) => (
                  <div key={pi} className="dial-page">
                    {page.map((it) => (
                      <button
                        key={it.id}
                        className="dial-tile"
                        onClick={() => {
                          if (it.type === 'song') onPlaySongs([it.song], 0);
                          else if (it.type === 'album') onNavigate({ name: 'album', id: it.id, title: it.title });
                          else if (it.type === 'artist') onNavigate({ name: 'artist', id: it.id, title: it.title });
                          else if (it.type === 'playlist') onNavigate({ name: 'playlist', id: it.id, title: it.title });
                        }}
                      >
                        <CoverArt src={it.thumbnail} seed={it.id} size="100%" radius="0" hiRes={260} />
                        <div className="dial-tile-scrim">
                          <span className="clamp-2">{it.title}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Replay Card */}
          {settings.homeShowReplay && plays.length > 0 && (
            <button
              onClick={() => onNavigate({ name: 'replay' })}
              style={{
                padding: '22px 26px',
                borderRadius: `calc(22px * ${settings.cornerScale})`,
                background: 'linear-gradient(135deg, #7B4BD6, #B65A7D 58%, #A49A33)',
                color: '#fff',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div>
                <div className="t-label-sm" style={{ opacity: 0.85, marginBottom: 4 }}>SHIVAM REPLAY</div>
                <div className="t-headline-md" style={{ margin: 0 }}>
                  {plays.length} plays recorded on this device
                </div>
                <div className="t-body-md" style={{ opacity: 0.85, marginTop: 4 }}>
                  Open your top songs, artists, and listening story
                </div>
              </div>
              <PrismIcon name="Forward" size={26} />
            </button>
          )}

          {/* YouTube Music Home Shelves */}
          {shelves.map((shelf, i) => (
            <ShelfSection
              key={`${shelf.title}-${i}`}
              title={shelf.title}
              subtitle={shelf.subtitle}
              items={shelf.items}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
              onPlayAlbumOrPlaylist={onPlayItem}
            />
          ))}
        </>
      )}

      {/* Customize Home Button */}
      {settings.homeCustomizeButton && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 12 }}>
          <button
            className="btn-secondary"
            style={{ borderRadius: 999 }}
            onClick={() => onNavigate({ name: 'settings', page: 'home_library' })}
          >
            <PrismIcon name="Edit" size={16} /> Customize Home
          </button>
        </div>
      )}
    </div>
  );
};
