import React, { useEffect, useState } from 'react';
import { AppSettings, BrowseItem, Route, Shelf, Song } from '../lib/types';
import { api } from '../lib/api';
import { ShelfSection } from '../components/BrowseCard';

export const ExploreScreen: React.FC<{
  settings: AppSettings;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onNavigate: (r: Route) => void;
  onPlayItem: (item: BrowseItem) => void;
}> = ({ settings, onPlaySongs, onNavigate, onPlayItem }) => {
  const [country, setCountry] = useState('IN');
  const [exploreShelves, setExploreShelves] = useState<Shelf[]>([]);
  const [moodShelves, setMoodShelves] = useState<Shelf[]>([]);
  const [charts, setCharts] = useState<{ shelves: Shelf[]; countries: { code: string; name: string }[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .explore(country)
      .then((res) => {
        if (!cancelled) {
          setExploreShelves(res.exploreShelves || []);
          setMoodShelves(res.moodShelves || []);
          setCharts(res.charts || null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || 'Could not load Explore');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [country]);

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <h1 className="t-display-sm" style={{ margin: 0 }}>Explore</h1>

      {loading && !exploreShelves.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 64, gap: 12, color: 'var(--on-surface-variant)' }}>
          <div className="spinner" />
          <span>Loading new releases, moods & charts...</span>
        </div>
      ) : error && !exploreShelves.length ? (
        <div style={{ textAlign: 'center', padding: 48, background: 'var(--tile-surface)', borderRadius: 20 }}>
          <div className="t-title-md" style={{ marginBottom: 8 }}>{error}</div>
          <button className="btn-primary" onClick={() => setCountry((c) => c)}>Retry</button>
        </div>
      ) : (
        <>
          {exploreShelves.map((sh, i) => (
            <ShelfSection
              key={`${sh.title}-${i}`}
              title={sh.title}
              items={sh.items}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
              onPlayAlbumOrPlaylist={onPlayItem}
            />
          ))}

          {moodShelves.map((sh, i) => (
            <ShelfSection
              key={`${sh.title}-m-${i}`}
              title={sh.title}
              items={sh.items}
              settings={settings}
              onPlaySongs={onPlaySongs}
              onNavigate={onNavigate}
            />
          ))}

          {charts && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <h2 className="t-headline-sm" style={{ margin: 0 }}>Top Charts</h2>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {charts.countries.map((c) => (
                    <button
                      key={c.code}
                      className={`pill-chip ${country === c.code ? 'active' : ''}`}
                      onClick={() => setCountry(c.code)}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
              {charts.shelves.map((sh, i) => (
                <ShelfSection
                  key={`${sh.title}-c-${i}`}
                  title={sh.title}
                  items={sh.items}
                  settings={settings}
                  onPlaySongs={onPlaySongs}
                  onNavigate={onNavigate}
                />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
};
