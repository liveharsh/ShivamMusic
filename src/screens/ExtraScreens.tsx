import React, { useEffect, useMemo, useState } from 'react';
import { AppSettings, PlayedEntry, Song } from '../lib/types';
import { api, formatTime } from '../lib/api';
import { PrismIcon, ShivamLogo } from '../lib/icons';
import { CoverArt } from '../components/CoverArt';

// ---------------- REPLAY / STATS ----------------
export const ReplayScreen: React.FC<{
  plays: PlayedEntry[];
  settings: AppSettings;
  onPlaySongs: (songs: Song[], idx: number) => void;
}> = ({ plays, onPlaySongs }) => {
  const [storyOpen, setStoryOpen] = useState(false);

  const stats = useMemo(() => {
    const songMap = new Map<string, { song: Song; count: number }>();
    const artistMap = new Map<string, { name: string; count: number; thumb?: string | null }>();
    let totalMs = 0;

    for (const p of plays) {
      totalMs += p.listenedMs || p.song.durationSec * 1000 || 0;
      const ex = songMap.get(p.song.id);
      if (ex) ex.count++;
      else songMap.set(p.song.id, { song: p.song, count: 1 });
      const aName = p.song.artistText.split(',')[0].trim() || 'Unknown';
      const ae = artistMap.get(aName);
      if (ae) ae.count++;
      else artistMap.set(aName, { name: aName, count: 1, thumb: p.song.thumbnail });
    }

    const topSongs = [...songMap.values()].sort((a, b) => b.count - a.count).slice(0, 10);
    const topArtists = [...artistMap.values()].sort((a, b) => b.count - a.count).slice(0, 8);
    const hours = (totalMs / 3600000).toFixed(1);
    return { topSongs, topArtists, hours, uniqueSongs: songMap.size };
  }, [plays]);

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="t-label-sm" style={{ color: 'var(--primary)', marginBottom: 4 }}>ON-DEVICE STATS</div>
          <h1 className="t-display-sm" style={{ margin: 0 }}>Shivam Replay</h1>
        </div>
        {stats.topSongs.length > 0 && (
          <button className="btn-primary" onClick={() => setStoryOpen(true)}>
            <PrismIcon name="Sparkle" size={16} /> Open Rewind Story
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        {[
          { label: 'Total Plays', value: String(plays.length) },
          { label: 'Hours Listened', value: stats.hours },
          { label: 'Unique Songs', value: String(stats.uniqueSongs) },
          { label: 'Top Artist', value: stats.topArtists[0]?.name || '—' },
        ].map((c) => (
          <div key={c.label} style={{ background: 'var(--tile-surface)', borderRadius: 18, padding: 20, border: '1px solid var(--sidebar-border)' }}>
            <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', textTransform: 'uppercase' }}>{c.label}</div>
            <div className="t-headline-md ellipsis" style={{ marginTop: 8 }}>{c.value}</div>
          </div>
        ))}
      </div>

      {stats.topSongs.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', background: 'var(--tile-surface)', borderRadius: 20, color: 'var(--on-surface-variant)' }}>
          Start listening to build your private Replay stats — everything stays on your computer!
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22 }}>
          <section style={{ background: 'var(--tile-surface)', borderRadius: 20, padding: 20 }}>
            <h2 className="t-title-lg" style={{ margin: '0 0 14px' }}>Top Songs</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {stats.topSongs.map(({ song, count }, i) => {
                const max = stats.topSongs[0].count;
                return (
                  <button
                    key={song.id}
                    onClick={() => onPlaySongs(stats.topSongs.map((x) => x.song), i)}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}
                  >
                    <span className="tnum" style={{ width: 20, color: 'var(--on-surface-variant)', fontSize: 13 }}>{i + 1}</span>
                    <CoverArt src={song.thumbnail} seed={song.id} size={42} radius="8px" hiRes={120} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="t-title-sm ellipsis">{song.title}</div>
                      <div style={{ height: 4, borderRadius: 99, background: 'var(--track-unfilled)', marginTop: 5, overflow: 'hidden' }}>
                        <div style={{ width: `${(count / max) * 100}%`, height: '100%', background: 'var(--spectrum-horiz)' }} />
                      </div>
                    </div>
                    <span className="t-label-sm tnum" style={{ color: 'var(--on-surface-variant)' }}>{count}x</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section style={{ background: 'var(--tile-surface)', borderRadius: 20, padding: 20 }}>
            <h2 className="t-title-lg" style={{ margin: '0 0 14px' }}>Top Artists</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {stats.topArtists.map((a, i) => (
                <div key={a.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="tnum" style={{ width: 20, color: 'var(--on-surface-variant)', fontSize: 13 }}>{i + 1}</span>
                  <CoverArt src={a.thumb} seed={a.name} size={42} radius="50%" icon="Account" hiRes={120} />
                  <div className="t-title-sm ellipsis" style={{ flex: 1 }}>{a.name}</div>
                  <span className="t-label-sm tnum" style={{ color: 'var(--on-surface-variant)' }}>{a.count} plays</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {storyOpen && (
        <div className="overlay-backdrop" onClick={() => setStoryOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 380,
              height: 560,
              borderRadius: 28,
              background: 'linear-gradient(155deg, #7B4BD6, #B65A7D 52%, #1a1228)',
              color: '#fff',
              padding: 32,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              boxShadow: '0 28px 80px rgba(0,0,0,0.65)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="t-label-sm" style={{ letterSpacing: '0.12em' }}>SHIVAM REWIND</span>
              <button onClick={() => setStoryOpen(false)} style={{ color: '#fff' }}><PrismIcon name="Close" size={20} /></button>
            </div>
            <div style={{ textAlign: 'center' }}>
              <CoverArt src={stats.topSongs[0]?.song.thumbnail} seed="top" size={160} radius="20px" style={{ margin: '0 auto 20px', boxShadow: '0 16px 40px rgba(0,0,0,0.4)' }} />
              <div className="t-label-sm" style={{ opacity: 0.8 }}>YOUR #1 TRACK</div>
              <div className="t-headline-md" style={{ marginTop: 6 }}>{stats.topSongs[0]?.song.title}</div>
              <div className="t-body-md" style={{ opacity: 0.85, marginTop: 4 }}>{stats.topSongs[0]?.song.artistText}</div>
              <div className="t-display-md" style={{ marginTop: 22 }}>{stats.hours} hrs</div>
              <div className="t-body-sm" style={{ opacity: 0.8 }}>{plays.length} total plays</div>
            </div>
            <div style={{ textAlign: 'center', fontSize: 12, opacity: 0.72 }}>Shivam Music · Private on your device</div>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------- PODCASTS SCREEN ----------------
export const PodcastsScreen: React.FC<{
  onPlaySongs: (songs: Song[], idx: number) => void;
}> = ({ onPlaySongs }) => {
  const [query, setQuery] = useState('music podcast hindi english');
  const [items, setItems] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);

  const load = (q: string) => {
    setLoading(true);
    api.podcasts(q).then((r) => setItems(r.items || [])).finally(() => setLoading(false));
  };

  useEffect(() => { load(query); }, []);

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <h1 className="t-display-sm" style={{ margin: 0 }}>Podcasts</h1>
      <form
        onSubmit={(e) => { e.preventDefault(); load(query); }}
        style={{ display: 'flex', gap: 10, maxWidth: 460 }}
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search podcasts..."
          style={{
            flex: 1,
            padding: '10px 14px',
            borderRadius: 12,
            border: '1px solid var(--chip-border)',
            background: 'var(--search-field-bg)',
            color: 'var(--on-surface)',
            outline: 'none',
          }}
        />
        <button className="btn-primary" type="submit">Search</button>
      </form>
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><div className="spinner" /></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {items.map((ep, i) => (
            <button
              key={`${ep.id}-${i}`}
              onClick={() => onPlaySongs(items, i)}
              style={{
                display: 'flex',
                gap: 12,
                padding: 12,
                borderRadius: 16,
                background: 'var(--tile-surface)',
                border: '1px solid var(--sidebar-border)',
                textAlign: 'left',
              }}
            >
              <CoverArt src={ep.thumbnail} seed={ep.id} size={64} radius="12px" hiRes={180} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="t-title-sm clamp-2">{ep.title}</div>
                <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)', marginTop: 4 }}>
                  {ep.artistText} · {formatTime(ep.durationSec)}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------------- LISTEN TOGETHER / PARTY BY LINK ----------------
export const TogetherScreen: React.FC<{
  queue: Song[];
  queueIndex: number;
  positionSec: number;
  onPlaySongs: (songs: Song[], idx: number, seekSec?: number) => void;
  onToast: (msg: string) => void;
}> = ({ queue, queueIndex, positionSec, onPlaySongs, onToast }) => {
  const [linkInput, setLinkInput] = useState('');

  const createPartyLink = () => {
    if (!queue.length) {
      onToast('Add at least 1 song to the queue first!');
      return;
    }
    const payload = {
      songs: queue.slice(0, 15).map((s) => ({ id: s.id, title: s.title, artistText: s.artistText, thumbnail: s.thumbnail, durationSec: s.durationSec })),
      index: Math.max(0, queueIndex),
      positionSec: Math.floor(positionSec),
      at: Date.now(),
    };
    const hash = '#party=' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const url = `${window.location.origin}/${hash}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setLinkInput(url);
    onToast('Party link copied! Share it with friends.');
  };

  const joinParty = () => {
    try {
      const m = linkInput.match(/#party=([^&\s]+)/);
      if (!m) return onToast('Paste a valid Shivam Party link.');
      const decoded = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      if (Array.isArray(decoded?.songs) && decoded.songs.length) {
        onPlaySongs(decoded.songs, decoded.index || 0, decoded.positionSec || 0);
        onToast('Joined Party! Syncing playback.');
      }
    } catch {
      onToast('Invalid party link.');
    }
  };

  return (
    <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 720 }}>
      <h1 className="t-display-sm" style={{ margin: 0 }}>Listen Together</h1>
      <div style={{ background: 'var(--tile-surface)', borderRadius: 20, padding: 24, border: '1px solid var(--sidebar-border)' }}>
        <div className="t-title-lg" style={{ marginBottom: 6 }}>Party by link</div>
        <p className="t-body-md" style={{ color: 'var(--on-surface-variant)', margin: '0 0 18px' }}>
          Encode your current queue and exact timestamp into a shareable link — no central server required!
        </p>
        <button className="btn-primary" onClick={createPartyLink}>
          <PrismIcon name="Share" size={16} /> Create & Copy Party Link
        </button>
      </div>

      <div style={{ background: 'var(--tile-surface)', borderRadius: 20, padding: 24, border: '1px solid var(--sidebar-border)' }}>
        <div className="t-title-lg" style={{ marginBottom: 10 }}>Join a party link</div>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Paste http://.../#party=... link"
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: 12,
              border: '1px solid var(--chip-border)',
              background: 'var(--search-field-bg)',
              color: 'var(--on-surface)',
              outline: 'none',
            }}
          />
          <button className="btn-secondary" onClick={joinParty}>Join</button>
        </div>
      </div>
    </div>
  );
};

// ---------------- ABOUT SCREEN ----------------
export const AboutScreen: React.FC = () => (
  <div className="page-pad" style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 740 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <ShivamLogo size={68} />
      <div>
        <h1 className="t-display-sm" style={{ margin: 0 }}>Shivam Music</h1>
        <div className="t-body-md" style={{ color: 'var(--on-surface-variant)' }}>
          Desktop Web Edition · v1.9.1 · Inspired by Prism Desktop
        </div>
      </div>
    </div>

    <div style={{ background: 'var(--tile-surface)', borderRadius: 20, padding: 22, lineHeight: 1.65 }}>
      <p style={{ margin: '0 0 12px' }}>
        <b>Shivam Music</b> brings the complete look, spectrum theme engine, typography, 127 icons, vinyl & cassette decks,
        10-band Web Audio equalizer, vocal-removing Sing mode, live visualizers, and synced multi-source lyrics of Prism Desktop directly into your browser.
      </p>
      <p style={{ margin: 0, color: 'var(--on-surface-variant)', fontSize: 13.5 }}>
        Your listening history, Replay stats, saved Looks, playlists, and settings stay privately on your local device.
        Based on the open-source design of <b>Prism Music</b> by Yigder (GPL-3.0).
      </p>
    </div>

    <div style={{ background: 'var(--tile-surface)', borderRadius: 20, padding: 22 }}>
      <div className="t-title-md" style={{ marginBottom: 12 }}>Keyboard Shortcuts</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, fontSize: 13.5 }}>
        {[
          ['Space', 'Play / Pause'],
          ['Ctrl + K', 'Focus Search'],
          ['F', 'Toggle Full Player'],
          ['A', 'Ambient / Desk Screen'],
          ['N / P', 'Next / Previous Track'],
          ['← / →', 'Seek ±5 seconds'],
          ['↑ / ↓', 'Volume ±5%'],
          ['L', 'Like current song'],
          ['M', 'Mute / Unmute'],
          ['S', 'Shuffle toggle'],
          ['R', 'Cycle Repeat mode'],
          ['Esc', 'Close overlay'],
        ].map(([k, desc]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 10px', borderRadius: 10, background: 'var(--surface-container-low)' }}>
            <span style={{ color: 'var(--on-surface-variant)' }}>{desc}</span>
            <span className="keycap">{k}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);
