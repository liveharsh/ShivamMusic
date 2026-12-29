import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { Innertube, Log } from 'youtubei.js';
import { fetchLyrics, fetchAllLyricsCandidates } from './lyrics.mjs';
import { loadStore, updateStore, replaceStore, resetStore } from './store.mjs';
import { findAnimatedCover } from './canvas.mjs';
import { findMusicVideoForSong } from './video.mjs';
import {
  clearAuth,
  connectWithCookie,
  fetchAuthHome,
  fetchAuthPlaylist,
  getBrowserLoginStatus,
  loadAuth,
  publicAccountInfo,
  startBrowserLogin,
  stopBrowserLogin,
  syncFullYtmLibrary,
  toggleYtmLike,
  ytmAuthPost,
} from './ytmAuth.mjs';

Log.setLevel(Log.Level.NONE);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), 'dist');

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Global Innertube instance
let ytPromise = null;
async function getYt() {
  if (!ytPromise) {
    ytPromise = Innertube.create({ retrieve_player: true, lang: 'en', location: 'IN' }).catch((err) => {
      ytPromise = null;
      throw err;
    });
  }
  return ytPromise;
}

// In-memory short caches
const homeCache = { data: null, ts: 0 };
const exploreCache = new Map();
const streamCache = new Map(); // videoId::quality -> { url, mimeType, bitrate, contentLength, expiresAt, userAgent }
const HOME_TTL = 5 * 60 * 1000;

function pickBestThumb(thumbs) {
  if (!thumbs) return null;
  if (typeof thumbs === 'string') return thumbs;
  const arr = Array.isArray(thumbs) ? thumbs : thumbs?.contents || [];
  if (!arr.length) return null;
  const best = [...arr].sort((a, b) => (b.width || 0) - (a.width || 0))[0];
  let url = best?.url || null;
  if (url && url.startsWith('//')) url = 'https:' + url;
  if (url && (url.includes('googleusercontent.com') || url.includes('ggpht.com'))) {
    url = url.replace(/=w\d+-h\d+[^&]*/i, '=w544-h544-l90-rj');
  }
  return url;
}

function textOf(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (typeof v.text === 'string') return v.text;
  if (typeof v.toString === 'function') {
    const s = v.toString();
    return s === '[object Object]' ? '' : s;
  }
  return '';
}

function parseDurationSec(dur) {
  if (!dur) return 0;
  if (typeof dur === 'number') return dur;
  if (typeof dur.seconds === 'number') return dur.seconds;
  const t = textOf(dur);
  if (!t) return 0;
  const parts = t.split(':').map((p) => parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function normalizeArtists(item) {
  const list = item?.artists || item?.authors || [];
  if (Array.isArray(list) && list.length) {
    return list
      .map((a) => ({ id: a.channel_id || a.id || null, name: textOf(a.name || a) }))
      .filter((a) => a.name);
  }
  const sub = textOf(item?.subtitle);
  if (sub) {
    const guess = sub.split('•')[0].trim();
    if (guess && !/^(song|album|single|ep|playlist|video)$/i.test(guess)) {
      return [{ id: null, name: guess }];
    }
  }
  return [];
}

function normalizeSong(raw) {
  if (!raw) return null;
  const id = raw.id || raw.video_id || raw.endpoint?.payload?.videoId || '';
  if (!id) return null;
  const artists = normalizeArtists(raw);
  const albumRaw = raw.album;
  const album = albumRaw?.name || albumRaw?.title
    ? { id: albumRaw.id || null, title: textOf(albumRaw.name || albumRaw.title) }
    : null;
  const badges = raw.badges || [];
  const explicit = Array.isArray(badges)
    ? badges.some((b) => String(b?.label || b?.icon_type || '').toUpperCase().includes('EXPLICIT'))
    : false;
  return {
    id,
    title: textOf(raw.title) || 'Untitled',
    artists,
    artistText: artists.map((a) => a.name).join(', ') || textOf(raw.subtitle) || 'Unknown artist',
    album,
    thumbnail: pickBestThumb(raw.thumbnail || raw.thumbnails),
    durationSec: parseDurationSec(raw.duration),
    explicit,
    views: textOf(raw.views),
  };
}

function normalizeBrowseItem(raw) {
  if (!raw) return null;
  const itemType = String(raw.item_type || '').toLowerCase();
  const nodeType = String(raw.type || '');
  const id = raw.id || raw.endpoint?.payload?.browseId || raw.endpoint?.payload?.videoId || '';
  const title = textOf(raw.title || raw.name);
  if (!title) return null;
  const thumb = pickBestThumb(raw.thumbnail || raw.thumbnails);
  const subtitle = textOf(raw.subtitle);

  // Mood/category button
  if (nodeType.includes('NavigationButton') || raw.endpoint?.payload?.params && !raw.endpoint?.payload?.videoId && !raw.thumbnail) {
    const colorNum = raw.stripe_color || raw.left_stripe_color;
    const color = typeof colorNum === 'number'
      ? '#' + ((colorNum & 0xffffff) >>> 0).toString(16).padStart(6, '0')
      : undefined;
    return {
      type: 'mood',
      id: raw.endpoint?.payload?.params || title,
      title,
      params: raw.endpoint?.payload?.params || '',
      color,
    };
  }

  // Artist
  if (itemType === 'artist' || (typeof id === 'string' && id.startsWith('UC') && !raw.video_id)) {
    return {
      type: 'artist',
      id: id || '',
      title,
      subtitle: subtitle || textOf(raw.subscribers) || 'Artist',
      thumbnail: thumb,
      subscribers: textOf(raw.subscribers),
    };
  }

  // Album
  if (itemType === 'album' || itemType === 'single' || itemType === 'ep' || (typeof id === 'string' && id.startsWith('MPREb'))) {
    const artists = normalizeArtists(raw);
    return {
      type: 'album',
      id,
      title,
      subtitle: subtitle || artists.map((a) => a.name).join(', ') || 'Album',
      thumbnail: thumb,
      year: textOf(raw.year),
      artists,
    };
  }

  // Playlist
  if (itemType === 'playlist' || (typeof id === 'string' && (id.startsWith('VL') || id.startsWith('PL') || id.startsWith('RDCLAK') || id.startsWith('OLAK')))) {
    const cleanId = id.startsWith('VL') ? id.slice(2) : id;
    return {
      type: 'playlist',
      id: cleanId,
      title,
      subtitle: subtitle || textOf(raw.author?.name || raw.author) || 'Playlist',
      thumbnail: thumb,
      author: textOf(raw.author?.name || raw.author),
    };
  }

  // Song / Video
  if (raw.id || raw.video_id || raw.endpoint?.payload?.videoId) {
    const song = normalizeSong(raw);
    if (song) {
      return {
        type: 'song',
        id: song.id,
        title: song.title,
        subtitle: song.artistText,
        thumbnail: song.thumbnail,
        song,
      };
    }
  }

  return null;
}

function normalizeShelves(sections) {
  if (!Array.isArray(sections)) return [];
  const shelves = [];
  for (const sec of sections) {
    const title = textOf(sec?.header?.title || sec?.title);
    const rawItems = sec?.contents || sec?.items || [];
    if (!Array.isArray(rawItems) || !rawItems.length) continue;
    const items = rawItems.map(normalizeBrowseItem).filter(Boolean);
    if (!items.length) continue;
    shelves.push({
      title: title || 'Recommended',
      subtitle: textOf(sec?.header?.strapline),
      items,
      layout: items.every((i) => i.type === 'mood') ? 'moods' : 'cards',
    });
  }
  return shelves;
}

// ---------- API: HOME (Authenticated when signed in) ----------
app.get('/api/home', async (req, res) => {
  try {
    const refresh = req.query.refresh === '1';
    const isSignedIn = Boolean(loadAuth()?.cookie);
    if (!refresh && !isSignedIn && homeCache.data && Date.now() - homeCache.ts < HOME_TTL) {
      return res.json(homeCache.data);
    }
    if (isSignedIn) {
      const authShelves = await fetchAuthHome().catch(() => null);
      if (authShelves && authShelves.length) {
        return res.json({ shelves: authShelves, personalized: true });
      }
    }
    const yt = await getYt();
    const feed = await yt.music.getHomeFeed();
    const shelves = normalizeShelves(feed?.sections || []);
    const payload = { shelves, personalized: false };
    homeCache.data = payload;
    homeCache.ts = Date.now();
    res.json(payload);
  } catch (err) {
    console.error('[/api/home]', err.message);
    res.status(502).json({ error: err.message || 'Failed to load Home feed', shelves: [] });
  }
});

// ---------- API: EXPLORE ----------
app.get('/api/explore', async (req, res) => {
  try {
    const country = String(req.query.country || 'IN').toUpperCase();
    const cached = exploreCache.get(country);
    if (cached && Date.now() - cached.ts < HOME_TTL) return res.json(cached.data);

    const yt = await getYt();
    const explore = await yt.music.getExplore();
    const sections = explore?.sections || [];
    const exploreShelves = [];
    const moodShelves = [];
    for (const s of normalizeShelves(sections)) {
      if (s.layout === 'moods' || /mood|genre/i.test(s.title)) moodShelves.push(s);
      else exploreShelves.push(s);
    }

    // Fetch charts via search/browse fallback
    const chartSearch = await yt.music.search(`Top Songs ${country === 'GLOBAL' ? 'Global' : country === 'IN' ? 'India' : country === 'US' ? 'USA' : country}`, { type: 'song' }).catch(() => null);
    const chartSongs = (chartSearch?.contents?.[0]?.contents || []).map(normalizeBrowseItem).filter(Boolean).slice(0, 20);
    const charts = {
      countries: [
        { code: 'IN', name: 'India' },
        { code: 'GLOBAL', name: 'Global' },
        { code: 'US', name: 'United States' },
        { code: 'GB', name: 'United Kingdom' },
        { code: 'JP', name: 'Japan' },
        { code: 'KR', name: 'South Korea' },
        { code: 'DE', name: 'Germany' },
        { code: 'BR', name: 'Brazil' },
      ],
      shelves: chartSongs.length ? [{ title: `Top Songs · ${country}`, items: chartSongs, layout: 'cards' }] : [],
    };

    const payload = { exploreShelves, moodShelves, charts };
    exploreCache.set(country, { data: payload, ts: Date.now() });
    res.json(payload);
  } catch (err) {
    console.error('[/api/explore]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ---------- API: SEARCH ----------
app.get('/api/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ songs: [], albums: [], artists: [], playlists: [] });
    const yt = await getYt();

    const [songsRes, albumsRes, artistsRes, playlistsRes] = await Promise.all([
      yt.music.search(q, { type: 'song' }).catch(() => null),
      yt.music.search(q, { type: 'album' }).catch(() => null),
      yt.music.search(q, { type: 'artist' }).catch(() => null),
      yt.music.search(q, { type: 'playlist' }).catch(() => null),
    ]);

    const extract = (r) => {
      const out = [];
      for (const sec of r?.contents || []) {
        for (const item of sec?.contents || []) out.push(item);
      }
      return out;
    };

    const songs = extract(songsRes).map(normalizeSong).filter(Boolean).slice(0, 30);
    const albums = extract(albumsRes).map(normalizeBrowseItem).filter((i) => i?.type === 'album').slice(0, 20);
    const artists = extract(artistsRes).map(normalizeBrowseItem).filter((i) => i?.type === 'artist').slice(0, 16);
    const playlists = extract(playlistsRes).map(normalizeBrowseItem).filter((i) => i?.type === 'playlist').slice(0, 20);

    res.json({
      topResult: songs[0] ? { type: 'song', id: songs[0].id, title: songs[0].title, subtitle: songs[0].artistText, thumbnail: songs[0].thumbnail, song: songs[0] } : null,
      songs,
      albums,
      artists,
      playlists,
    });
  } catch (err) {
    console.error('[/api/search]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ---------- API: ALBUM ----------
app.get('/api/album/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const yt = await getYt();
    const album = await yt.music.getAlbum(id);
    const header = album?.header;
    const title = textOf(header?.title) || 'Album';
    const thumb = pickBestThumb(header?.thumbnail?.contents || header?.thumbnail);
    const year = textOf(header?.year);
    const subtitle = textOf(header?.subtitle);
    const artists = [];
    if (header?.strapline_text_one) {
      artists.push({
        id: header?.strapline_text_one?.runs?.[0]?.endpoint?.payload?.browseId || null,
        name: textOf(header.strapline_text_one),
      });
    }
    const songs = (album?.contents || [])
      .map((item) => {
        const s = normalizeSong(item);
        if (!s) return null;
        if (!s.thumbnail) s.thumbnail = thumb;
        if (!s.album) s.album = { id, title };
        if ((!s.artists || !s.artists.length) && artists.length) {
          s.artists = artists;
          s.artistText = artists.map((a) => a.name).join(', ');
        }
        return s;
      })
      .filter(Boolean);

    res.json({
      id,
      title,
      subtitle,
      description: textOf(header?.description),
      year,
      thumbnail: thumb,
      artists,
      songs,
      trackCountText: `${songs.length} songs`,
    });
  } catch (err) {
    console.error('[/api/album]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ---------- API: ARTIST (+ Wikipedia Bio) ----------
app.get('/api/artist/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const yt = await getYt();
    const artist = await yt.music.getArtist(id);
    const header = artist?.header;
    const name = textOf(header?.title) || 'Artist';
    const description = textOf(header?.description);
    const thumb = pickBestThumb(header?.thumbnail?.contents || header?.thumbnail);
    const subscribers = textOf(header?.subscription_button?.subscribe_button_renderer?.long_subscriber_count_text || header?.subscribers);

    const topSongs = [];
    const albums = [];
    const singles = [];
    const related = [];
    const playlists = [];

    for (const sec of artist?.sections || []) {
      const sTitle = textOf(sec?.header?.title || sec?.title).toLowerCase();
      const contents = sec?.contents || [];
      if (sTitle.includes('song')) {
        for (const c of contents) {
          const s = normalizeSong(c);
          if (s) topSongs.push(s);
        }
      } else if (sTitle.includes('album')) {
        for (const c of contents) {
          const it = normalizeBrowseItem(c);
          if (it?.type === 'album') albums.push(it);
        }
      } else if (sTitle.includes('single')) {
        for (const c of contents) {
          const it = normalizeBrowseItem(c);
          if (it?.type === 'album') singles.push(it);
        }
      } else if (sTitle.includes('fan') || sTitle.includes('related') || sTitle.includes('similar')) {
        for (const c of contents) {
          const it = normalizeBrowseItem(c);
          if (it?.type === 'artist') related.push(it);
        }
      } else if (sTitle.includes('playlist')) {
        for (const c of contents) {
          const it = normalizeBrowseItem(c);
          if (it?.type === 'playlist') playlists.push(it);
        }
      }
    }

    let bio = description;
    if (!bio && name) {
      try {
        const w = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`, {
          headers: { 'User-Agent': 'ShivamMusic/1.9.1' },
        });
        if (w.ok) {
          const wj = await w.json();
          if (wj?.extract && /music|singer|rapper|band|artist|composer|songwriter|record|vocal/i.test(wj.extract)) {
            bio = wj.extract;
          }
        }
      } catch {}
    }

    res.json({ id, name, description, bio, thumbnail: thumb, subscribers, topSongs, albums, singles, related, playlists });
  } catch (err) {
    console.error('[/api/artist]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ---------- API: PLAYLIST (supports private YTM playlists & LM when signed in) ----------
app.get('/api/playlist/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (loadAuth()?.cookie) {
      const authPl = await fetchAuthPlaylist(id).catch(() => null);
      if (authPl && (authPl.songs?.length || id === 'LM')) {
        return res.json(authPl);
      }
    }
    const yt = await getYt();
    const pl = await yt.music.getPlaylist(id);
    const header = pl?.header;
    const songs = (pl?.items || []).map(normalizeSong).filter(Boolean);
    res.json({
      id,
      title: textOf(header?.title) || 'Playlist',
      description: textOf(header?.description),
      author: textOf(header?.strapline_text_one || header?.author),
      thumbnail: pickBestThumb(header?.thumbnail?.contents || header?.thumbnail) || songs[0]?.thumbnail || null,
      songs,
    });
  } catch (err) {
    console.error('[/api/playlist]', err.message);
    res.status(502).json({ error: err.message });
  }
});

// ---------- API: MOOD ----------
app.get('/api/mood', async (req, res) => {
  try {
    const params = String(req.query.params || '');
    const yt = await getYt();
    const raw = await yt.actions.execute('/browse', {
      browseId: 'FEmusic_moods_and_genres_category',
      params,
      client: 'YTMUSIC',
    });
    const parsed = raw?.data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    const shelves = [];
    for (const entry of parsed) {
      const car = entry?.musicCarouselShelfRenderer;
      if (!car) continue;
      const title = car?.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs?.map((r) => r.text).join('') || 'Playlists';
      const items = [];
      for (const ci of car?.contents || []) {
        const two = ci?.musicTwoRowItemRenderer;
        if (!two) continue;
        const t = two.title?.runs?.map((r) => r.text).join('') || '';
        const nav = two.navigationEndpoint?.browseEndpoint;
        const thumbs = two.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const thumb = pickBestThumb(thumbs);
        const bid = nav?.browseId || '';
        if (bid && t) {
          items.push({
            type: bid.startsWith('MPREb') ? 'album' : bid.startsWith('UC') ? 'artist' : 'playlist',
            id: bid.startsWith('VL') ? bid.slice(2) : bid,
            title: t,
            subtitle: two.subtitle?.runs?.map((r) => r.text).join('') || '',
            thumbnail: thumb,
          });
        }
      }
      if (items.length) shelves.push({ title, items, layout: 'cards' });
    }
    res.json({ shelves });
  } catch (err) {
    console.error('[/api/mood]', err.message);
    res.status(502).json({ error: err.message, shelves: [] });
  }
});

// ---------- API: NEXT / RADIO / RELATED ----------
app.get('/api/next', async (req, res) => {
  try {
    const videoId = String(req.query.videoId || '');
    if (!videoId) return res.json({ songs: [], relatedSongs: [], relatedArtists: [] });
    const yt = await getYt();
    const up = await yt.music.getUpNext(videoId, true);
    const songs = (up?.contents || [])
      .map((item) => {
        const id = item.video_id || item.id;
        if (!id) return null;
        return {
          id,
          title: textOf(item.title),
          artists: (item.artists || []).map((a) => ({ id: a.channel_id || a.id || null, name: textOf(a.name || a) })),
          artistText: (item.artists || []).map((a) => textOf(a.name || a)).join(', ') || textOf(item.subtitle) || '',
          thumbnail: pickBestThumb(item.thumbnail),
          durationSec: parseDurationSec(item.duration),
        };
      })
      .filter(Boolean);

    res.json({
      songs: songs.filter((s) => s.id !== videoId).slice(0, 25),
      relatedSongs: songs.slice(0, 20),
      relatedArtists: [],
    });
  } catch (err) {
    console.error('[/api/next]', err.message);
    res.json({ songs: [], relatedSongs: [], relatedArtists: [] });
  }
});

// ---------- API: PODCASTS ----------
app.get('/api/podcasts', async (req, res) => {
  try {
    const q = String(req.query.q || 'trending music podcast').trim();
    const yt = await getYt();
    const resData = await yt.music.search(q, { type: 'video' }).catch(() => null);
    const items = [];
    for (const sec of resData?.contents || []) {
      for (const c of sec?.contents || []) {
        const s = normalizeSong(c);
        if (s) items.push({ ...s, isEpisode: true });
      }
    }
    res.json({ items: items.slice(0, 20) });
  } catch (err) {
    res.json({ items: [] });
  }
});

// ---------- STREAM RESOLVER (Prism's exact VISIONOS + visitor_id resolver -> IOS fallback) ----------
const VISIONOS_VERSION = '1.02';
const VISIONOS_UA = `com.google.visionos.youtube/${VISIONOS_VERSION}(RealityDevice14,1; U; CPU visionOS 25_6_0 like Mac OS X; IN)`;
let visionVisitor = null;

async function visionOsPost(endpoint, body, visitor) {
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': VISIONOS_UA,
    'X-Goog-Api-Format-Version': '2',
    'X-YouTube-Client-Name': '101',
    'X-YouTube-Client-Version': VISIONOS_VERSION,
  };
  if (visitor) headers['X-Goog-Visitor-Id'] = visitor;
  const payload = {
    context: {
      client: {
        clientName: 'VISIONOS',
        clientVersion: VISIONOS_VERSION,
        clientScreen: 'WATCH',
        platform: 'MOBILE',
        deviceMake: 'Apple',
        deviceModel: 'RealityDevice14,1',
        osName: 'visionOS',
        osVersion: '25.6.0.23O471',
        hl: 'en',
        gl: 'IN',
        utcOffsetMinutes: 0,
        ...(visitor ? { visitorData: visitor } : {}),
      },
    },
    ...body,
  };
  const r = await fetch(`https://www.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(`VISIONOS ${endpoint} HTTP ${r.status}`);
  return r.json();
}

async function getVisionVisitor(forceFresh = false) {
  if (!forceFresh && visionVisitor) return visionVisitor;
  const data = await visionOsPost('visitor_id', {}, null);
  const id = data?.responseContext?.visitorData;
  if (!id) throw new Error('No visitorData returned');
  visionVisitor = id;
  return id;
}

function pickAudioFormat(formats, quality = 'HIGH') {
  const usable = (formats || []).filter((f) => {
    const mime = f.mimeType || f.mime_type || '';
    return mime.startsWith('audio/') && f.url;
  });
  if (!usable.length) return null;
  const sorted = [...usable].sort((a, b) => {
    const am = a.mimeType || a.mime_type || '';
    const bm = b.mimeType || b.mime_type || '';
    const aMp4 = am.includes('audio/mp4') ? 1 : 0;
    const bMp4 = bm.includes('audio/mp4') ? 1 : 0;
    if (quality === 'LOW') {
      if (aMp4 !== bMp4) return bMp4 - aMp4;
      return (a.bitrate || 0) - (b.bitrate || 0);
    }
    if (quality === 'MEDIUM') {
      if (aMp4 !== bMp4) return bMp4 - aMp4;
      return Math.abs((a.bitrate || 0) - 96000) - Math.abs((b.bitrate || 0) - 96000);
    }
    // Prefer audio/mp4 (AAC 131kbps) for flawless universal browser seeking & Web Audio API decoding
    if (aMp4 !== bMp4) return bMp4 - aMp4;
    return (b.bitrate || 0) - (a.bitrate || 0);
  });
  return sorted[0];
}

const lastStreamErrors = new Map(); // videoId -> { msg, status, at }
let lastGlobalStreamError = null;

async function resolveStream(videoId, quality = 'HIGH', forceFreshVisitor = false) {
  const key = `${videoId}::${quality}`;
  if (!forceFreshVisitor) {
    const cached = streamCache.get(key);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached;
  }

  const errors = [];

  // 1. Primary: Prism's exact VISIONOS player (serves full songs from byte 0 to EOF with zero 1MB cap)
  try {
    let visitor = await getVisionVisitor(forceFreshVisitor);
    let pl = await visionOsPost('player', { videoId, contentCheckOk: true, racyCheckOk: true }, visitor);
    const botCheck =
      pl?.playabilityStatus?.status === 'LOGIN_REQUIRED' &&
      String(pl?.playabilityStatus?.reason || '').toLowerCase().includes('bot');
    if (botCheck) {
      visitor = await getVisionVisitor(true);
      pl = await visionOsPost('player', { videoId, contentCheckOk: true, racyCheckOk: true }, visitor);
    }
    const pick = pickAudioFormat(pl?.streamingData?.adaptiveFormats, quality);
    if (pl?.playabilityStatus?.status === 'OK' && pick) {
      const mimeFull = pick.mimeType || 'audio/mp4';
      const mimeType = mimeFull.split(';')[0];
      const kbps = Math.round((pick.bitrate || 128000) / 1000);
      const codec = mimeFull.includes('opus') ? 'Opus' : mimeFull.includes('mp4a') ? 'AAC' : 'Audio';
      const resolved = {
        url: pick.url,
        mimeType,
        bitrate: pick.bitrate || 128000,
        codec,
        qualityLabel: `${codec} · ${kbps} kbps`,
        contentLength: Number(pick.contentLength || 0),
        durationSec: Number(pl?.videoDetails?.lengthSeconds || 0),
        userAgent: VISIONOS_UA,
        visitor,
        source: 'VISIONOS',
        expiresAt: Date.now() + 2 * 60 * 60 * 1000,
      };
      streamCache.set(key, resolved);
      lastStreamErrors.delete(videoId);
      return resolved;
    }
    const status = pl?.playabilityStatus?.status || 'NO_STREAM';
    const reason = pl?.playabilityStatus?.reason || 'No playable audio format';
    errors.push(`VISIONOS: ${status} (${reason})`);
    console.warn(`[resolveStream] ${videoId} VISIONOS failed:`, status, reason);
  } catch (err) {
    errors.push(`VISIONOS: ${err.message}`);
    console.warn(`[resolveStream] ${videoId} VISIONOS error:`, err.message);
  }

  // 2. Authenticated backup: if user signed in with YouTube Music cookie, try authenticated player
  if (loadAuth()?.cookie) {
    try {
      const pl = await ytmAuthPost('player', { videoId, contentCheckOk: true, racyCheckOk: true });
      const pick = pickAudioFormat(pl?.streamingData?.adaptiveFormats, quality);
      if (pl?.playabilityStatus?.status === 'OK' && pick) {
        const mimeFull = pick.mimeType || 'audio/mp4';
        const mimeType = mimeFull.split(';')[0];
        const kbps = Math.round((pick.bitrate || 128000) / 1000);
        const codec = mimeFull.includes('opus') ? 'Opus' : mimeFull.includes('mp4a') ? 'AAC' : 'Audio';
        const resolved = {
          url: pick.url,
          mimeType,
          bitrate: pick.bitrate || 128000,
          codec,
          qualityLabel: `${codec} · ${kbps} kbps`,
          contentLength: Number(pick.contentLength || 0),
          durationSec: Number(pl?.videoDetails?.lengthSeconds || 0),
          userAgent:
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          source: 'AUTH_WEB_REMIX',
          expiresAt: Date.now() + 90 * 60 * 1000,
        };
        streamCache.set(key, resolved);
        lastStreamErrors.delete(videoId);
        return resolved;
      }
      const status = pl?.playabilityStatus?.status || 'NO_STREAM';
      const reason = pl?.playabilityStatus?.reason || 'No direct URL (ciphered)';
      errors.push(`AUTH: ${status} (${reason})`);
      console.warn(`[resolveStream] ${videoId} AUTH failed:`, status, reason);
    } catch (err) {
      errors.push(`AUTH: ${err.message}`);
      console.warn(`[resolveStream] ${videoId} AUTH error:`, err.message);
    }
  }

  // 3. Backup: youtubei.js IOS client
  try {
    const yt = await getYt();
    const iosUa = 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)';
    const info = await yt.getBasicInfo(videoId, { client: 'IOS' });
    const pick = pickAudioFormat(info.streaming_data?.adaptive_formats, quality);
    if (pick?.url) {
      const mimeFull = pick.mime_type || 'audio/mp4';
      const resolved = {
        url: pick.url,
        mimeType: mimeFull.split(';')[0],
        bitrate: pick.bitrate || 128000,
        codec: mimeFull.includes('opus') ? 'Opus' : 'AAC',
        qualityLabel: `${mimeFull.includes('opus') ? 'Opus' : 'AAC'} · ${Math.round((pick.bitrate || 128000) / 1000)} kbps`,
        contentLength: Number(pick.content_length || 0),
        durationSec: Number(info.basic_info?.duration || 0),
        userAgent: iosUa,
        source: 'IOS',
        expiresAt: Date.now() + 2 * 60 * 60 * 1000,
      };
      streamCache.set(key, resolved);
      lastStreamErrors.delete(videoId);
      return resolved;
    }
    const reason = info.playability_status?.reason || info.playability_status?.status || 'No playable IOS format';
    errors.push(`IOS: ${reason}`);
    console.warn(`[resolveStream] ${videoId} IOS failed:`, reason);
  } catch (err) {
    errors.push(`IOS: ${err.message}`);
    console.warn(`[resolveStream] ${videoId} IOS error:`, err.message);
  }

  const combined = errors.join(' | ') || 'Could not resolve playable audio stream';
  const isBotBlock = /bot|LOGIN_REQUIRED|Sign in to confirm/i.test(combined);
  const friendly = isBotBlock
    ? 'YouTube ne cloud server IP ko block kiya hai (bot check). Live site par YouTube Music cookie login karein ya local PC par chalayein.'
    : combined;
  lastGlobalStreamError = { videoId, error: combined, friendly, isBotBlock, at: Date.now() };
  lastStreamErrors.set(videoId, lastGlobalStreamError);
  throw new Error(friendly);
}

// Health & stream diagnostics endpoint (zero secrets exposed)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    node: process.version,
    signedIn: Boolean(loadAuth()?.cookie),
    lastStreamError: lastGlobalStreamError,
  });
});

app.get('/api/stream-info/:videoId', async (req, res) => {
  try {
    const info = await resolveStream(req.params.videoId, String(req.query.quality || 'HIGH'));
    res.json({
      bitrate: info.bitrate,
      codec: info.codec,
      qualityLabel: info.qualityLabel,
      mimeType: info.mimeType,
      durationSec: info.durationSec,
      source: info.source,
    });
  } catch (err) {
    const meta = lastStreamErrors.get(req.params.videoId);
    res.status(502).json({ error: err.message, isBotBlock: Boolean(meta?.isBotBlock) });
  }
});

const CHUNK_BYTES = 1024 * 1024; // 1 MB bounded slice per request for instant cloud proxy start & seeking

app.get('/api/stream/:videoId', async (req, res) => {
  const videoId = req.params.videoId;
  const quality = String(req.query.quality || 'HIGH');
  let closed = false;
  req.on('close', () => { closed = true; });

  try {
    let info = await resolveStream(videoId, quality);
    let total = info.contentLength || 0;

    // Helper to fetch a bounded byte range from googlevideo (always bounded so it returns 206)
    const fetchChunk = async (startByte, endByte) => {
      const doReq = (targetInfo) =>
        fetch(targetInfo.url, {
          headers: {
            'User-Agent': targetInfo.userAgent,
            'Accept': '*/*',
            'Accept-Encoding': 'identity',
            'Range': `bytes=${startByte}-${endByte}`,
          },
        });
      let r = await doReq(info);
      if (r.status === 403 || r.status === 410) {
        streamCache.delete(`${videoId}::${quality}`);
        info = await resolveStream(videoId, quality, true);
        total = info.contentLength || total;
        r = await doReq(info);
      }
      return r;
    };

    // Parse client Range header
    const rangeHeader = req.headers.range;
    let start = 0;
    let reqEnd = total > 0 ? total - 1 : null;
    const isRangeReq = Boolean(rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader));
    if (isRangeReq) {
      const [sStr, eStr] = rangeHeader.replace('bytes=', '').split('-');
      start = sStr ? parseInt(sStr, 10) : 0;
      if (eStr) reqEnd = parseInt(eStr, 10);
    }

    // Return a fast bounded 1 MB slice on Range requests so cloud proxies (Render/Railway) never stall or truncate
    const sliceEnd = reqEnd !== null ? Math.min(reqEnd, start + CHUNK_BYTES - 1) : start + CHUNK_BYTES - 1;
    const firstResp = await fetchChunk(start, sliceEnd);
    if (!firstResp.ok && firstResp.status !== 206) {
      console.warn(`[/api/stream] ${videoId} upstream HTTP ${firstResp.status}`);
      return res.status(firstResp.status).send(`Stream upstream error (${firstResp.status})`);
    }

    // Extract exact total length from Content-Range: bytes start-end/total
    const cr = firstResp.headers.get('content-range');
    if (cr) {
      const m = cr.match(/\/(\d+)$/);
      if (m) total = parseInt(m[1], 10);
    }
    const finalEnd = total > 0 ? Math.min(sliceEnd, total - 1) : sliceEnd;
    res.status(206);
    res.setHeader('Content-Type', firstResp.headers.get('content-type') || info.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    if (total > 0) {
      res.setHeader('Content-Range', `bytes ${start}-${finalEnd}/${total}`);
    }
    const cl = firstResp.headers.get('content-length');
    if (cl) res.setHeader('Content-Length', cl);

    if (!firstResp.body) return res.end();
    const reader = firstResp.body.getReader();
    try {
      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!res.write(value)) {
          await new Promise((resolve) => {
            const onDrain = () => { res.off('close', onClose); resolve(); };
            const onClose = () => { res.off('drain', onDrain); resolve(); };
            res.once('drain', onDrain);
            res.once('close', onClose);
          });
        }
      }
    } finally {
      if (closed) reader.cancel().catch(() => {});
    }
    if (!closed) res.end();
  } catch (err) {
    console.error('[/api/stream]', videoId, err.message);
    if (!res.headersSent) res.status(502).json({ error: err.message });
    else if (!closed) res.end();
  }
});

// ---------- API: IMAGE PROXY (CORS-safe for Cover Palette Extraction) ----------
app.get('/api/img', async (req, res) => {
  const url = String(req.query.url || '');
  if (!url || !/^https?:\/\//i.test(url)) return res.status(400).send('Invalid url');
  try {
    const upstream = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!upstream.ok) return res.status(upstream.status).end();
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(502).end();
  }
});

const videoStreamCache = new Map();

function pickVideoFormat(formats) {
  const usable = (formats || []).filter((f) => {
    const mime = f.mimeType || f.mime_type || '';
    // Prefer H.264/avc1 MP4 video-only (hardware accelerated in every browser, zero audio clash)
    return mime.startsWith('video/mp4') && mime.includes('avc1') && f.url;
  });
  const fallback = (formats || []).filter((f) => (f.mimeType || f.mime_type || '').startsWith('video/mp4') && f.url);
  const pool = usable.length ? usable : fallback;
  if (!pool.length) return null;
  // Pick crisp 720p (or highest <= 720p, else lowest >= 720p) for silky smooth fast-start background playback
  const target = 720;
  return [...pool].sort((a, b) => {
    const ah = Number(a.height || 0);
    const bh = Number(b.height || 0);
    const aScore = ah <= target ? target - ah : (ah - target) * 2 + 1000;
    const bScore = bh <= target ? target - bh : (bh - target) * 2 + 1000;
    if (aScore !== bScore) return aScore - bScore;
    return (b.bitrate || 0) - (a.bitrate || 0);
  })[0];
}

async function resolveVideoStream(videoId, forceFreshVisitor = false) {
  if (!forceFreshVisitor) {
    const cached = videoStreamCache.get(videoId);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached;
  }
  let visitor = await getVisionVisitor(forceFreshVisitor);
  let pl = await visionOsPost('player', { videoId, contentCheckOk: true, racyCheckOk: true }, visitor);
  const botCheck =
    pl?.playabilityStatus?.status === 'LOGIN_REQUIRED' &&
    String(pl?.playabilityStatus?.reason || '').toLowerCase().includes('bot');
  if (botCheck) {
    visitor = await getVisionVisitor(true);
    pl = await visionOsPost('player', { videoId, contentCheckOk: true, racyCheckOk: true }, visitor);
  }
  const pick = pickVideoFormat(pl?.streamingData?.adaptiveFormats) || pickVideoFormat(pl?.streamingData?.formats);
  if (pl?.playabilityStatus?.status !== 'OK' || !pick) {
    throw new Error('No playable MP4 video stream');
  }
  const resolved = {
    url: pick.url,
    mimeType: 'video/mp4',
    height: Number(pick.height || 0),
    bitrate: Number(pick.bitrate || 0),
    title: pl?.videoDetails?.title || '',
    durationSec: Number(pl?.videoDetails?.lengthSeconds || 0),
    contentLength: Number(pick.contentLength || 0),
    userAgent: VISIONOS_UA,
    expiresAt: Date.now() + 2 * 60 * 60 * 1000,
  };
  videoStreamCache.set(videoId, resolved);
  return resolved;
}

app.get('/api/video-match', async (req, res) => {
  try {
    const videoId = String(req.query.videoId || '');
    const title = String(req.query.title || '');
    const artist = String(req.query.artist || '');
    const durationSec = Number(req.query.duration || 0);
    if (!title && !videoId) return res.json({ video: null, rateLimited: false });
    const yt = await getYt();
    const authPost = loadAuth()?.cookie ? (ep, body) => ytmAuthPost(ep, body) : null;
    const { video, rateLimited } = await findMusicVideoForSong(
      yt,
      { videoId, title, artist, durationSec },
      { authPost, checkOwnVideo: (id) => resolveVideoStream(id) },
    );
    res.json({ video, rateLimited });
  } catch (err) {
    res.json({ video: null, rateLimited: false, error: err.message });
  }
});

app.get('/api/video/:videoId', async (req, res) => {
  const videoId = req.params.videoId;
  let closed = false;
  req.on('close', () => { closed = true; });
  try {
    let info = await resolveVideoStream(videoId);
    let total = info.contentLength || 0;

    const fetchChunk = async (startByte, endByte) => {
      const doReq = (targetInfo) =>
        fetch(targetInfo.url, {
          headers: {
            'User-Agent': targetInfo.userAgent,
            Accept: '*/*',
            'Accept-Encoding': 'identity',
            Range: `bytes=${startByte}-${endByte}`,
          },
        });
      let r = await doReq(info);
      if (r.status === 403 || r.status === 410) {
        videoStreamCache.delete(videoId);
        info = await resolveVideoStream(videoId, true);
        total = info.contentLength || total;
        r = await doReq(info);
      }
      return r;
    };

    const rangeHeader = req.headers.range;
    let start = 0;
    let reqEnd = total > 0 ? total - 1 : null;
    const isRangeReq = Boolean(rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader));
    if (isRangeReq) {
      const [sStr, eStr] = rangeHeader.replace('bytes=', '').split('-');
      start = sStr ? parseInt(sStr, 10) : 0;
      if (eStr) reqEnd = parseInt(eStr, 10);
    }

    // Return 1 MB bounded slice per request for instant seeking & smooth background buffering
    const sliceLimit = 1024 * 1024;
    const end = reqEnd !== null ? Math.min(reqEnd, start + sliceLimit - 1) : start + sliceLimit - 1;
    const upstream = await fetchChunk(start, end);
    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send('Video upstream error');
    }

    const cr = upstream.headers.get('content-range');
    if (cr) {
      const m = cr.match(/\/(\d+)$/);
      if (m) total = parseInt(m[1], 10);
    }
    const finalEnd = total > 0 ? Math.min(end, total - 1) : end;
    res.status(206);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');
    if (total > 0) res.setHeader('Content-Range', `bytes ${start}-${finalEnd}/${total}`);
    const cl = upstream.headers.get('content-length');
    if (cl) res.setHeader('Content-Length', cl);

    if (!upstream.body) return res.end();
    const reader = upstream.body.getReader();
    try {
      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!res.write(value)) {
          await new Promise((resolve) => {
            const doneWait = () => { res.off('close', doneWait); res.off('drain', doneWait); resolve(); };
            res.once('drain', doneWait);
            res.once('close', doneWait);
          });
        }
      }
    } finally {
      if (closed) reader.cancel().catch(() => {});
    }
    if (!closed) res.end();
  } catch (err) {
    console.error('[/api/video]', videoId, err.message);
    if (!res.headersSent) res.status(502).json({ error: err.message });
    else if (!closed) res.end();
  }
});

// ---------- API: ANIMATED COVER / CANVAS ----------
app.get('/api/canvas', async (req, res) => {
  try {
    const art = await findAnimatedCover({
      videoId: String(req.query.videoId || ''),
      title: String(req.query.title || ''),
      artist: String(req.query.artist || ''),
      album: String(req.query.album || ''),
    });
    res.json({ canvas: art });
  } catch {
    res.json({ canvas: null });
  }
});

// ---------- API: LYRICS ----------
async function getYtmPlainLyrics(videoId) {
  if (!videoId) return null;
  try {
    const yt = await getYt();
    const lyr = await yt.music.getLyrics(videoId);
    return lyr?.description?.text || null;
  } catch {
    return null;
  }
}

app.get('/api/lyrics', async (req, res) => {
  try {
    const meta = {
      title: String(req.query.title || ''),
      artist: String(req.query.artist || ''),
      album: String(req.query.album || ''),
      duration: Number(req.query.duration || 0),
    };
    const preferred = String(req.query.source || '');
    const videoId = String(req.query.videoId || '');
    const ytmLyrics = preferred === 'YouTube Music' || !preferred ? await getYtmPlainLyrics(videoId) : null;
    const lyrics = await fetchLyrics(meta, preferred, ytmLyrics);
    res.json({ lyrics });
  } catch (err) {
    res.json({ lyrics: null });
  }
});

app.get('/api/lyrics/all', async (req, res) => {
  try {
    const meta = {
      title: String(req.query.title || ''),
      artist: String(req.query.artist || ''),
      album: String(req.query.album || ''),
      duration: Number(req.query.duration || 0),
    };
    const videoId = String(req.query.videoId || '');
    const ytmLyrics = await getYtmPlainLyrics(videoId);
    const candidates = await fetchAllLyricsCandidates(meta, ytmLyrics);
    res.json({ candidates });
  } catch {
    res.json({ candidates: [] });
  }
});

// ---------- API: YOUTUBE MUSIC ACCOUNT AUTH & FULL SYNC ----------
app.get('/api/auth/status', (_req, res) => {
  res.json(publicAccountInfo());
});

app.post('/api/auth/browser/start', async (req, res) => {
  const status = await startBrowserLogin(req.body?.browser || '');
  res.json(status);
});

app.post('/api/auth/browser/cancel', (_req, res) => {
  stopBrowserLogin();
  res.json(getBrowserLoginStatus());
});

app.post('/api/auth/cookie', async (req, res) => {
  try {
    const { cookie, authUser = 0 } = req.body || {};
    const account = await connectWithCookie(cookie, authUser);
    homeCache.data = null;
    res.json({ ok: true, account });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Invalid YouTube Music cookie' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  stopBrowserLogin();
  clearAuth();
  homeCache.data = null;
  res.json({ ok: true });
});

app.post('/api/ytm/sync', async (_req, res) => {
  try {
    const synced = await syncFullYtmLibrary();
    // Save synced data into local store so it persists offline & feeds Home / Replay / Library
    updateStore((s) => {
      s.ytmPlaylists = synced.playlists;
      s.ytmHistorySections = synced.historySections;
      if (synced.likedSongs?.length) {
        const seen = new Set(synced.likedSongs.map((x) => x.id));
        const localOnly = (s.likedSongs || []).filter((x) => !seen.has(x.id));
        s.likedSongs = [...synced.likedSongs, ...localOnly];
      }
      if (synced.albums?.length) {
        const seenA = new Set(synced.albums.map((a) => a.id));
        s.savedAlbums = [...synced.albums, ...(s.savedAlbums || []).filter((a) => !seenA.has(a.id))];
      }
      if (synced.artists?.length) {
        const seenAr = new Set(synced.artists.map((a) => a.id));
        s.savedArtists = [...synced.artists, ...(s.savedArtists || []).filter((a) => !seenAr.has(a.id))];
      }
      if (synced.historySongs?.length) {
        const existingKeys = new Set((s.plays || []).map((p) => p.song?.id));
        const baseTs = Date.now();
        const freshPlays = synced.historySongs
          .filter((h) => h.song?.id && !existingKeys.has(h.song.id))
          .reverse()
          .map((h, i) => ({
            song: h.song,
            at: baseTs - (synced.historySongs.length - i) * 60_000,
            listenedMs: (h.song.durationSec || 180) * 1000,
            fromYtm: true,
            section: h.section,
          }));
        s.plays = [...(s.plays || []), ...freshPlays].slice(-1000);
      }
    });
    res.json({ ok: true, ...synced, store: loadStore() });
  } catch (err) {
    console.error('[/api/ytm/sync]', err.message);
    res.status(502).json({ error: err.message || 'Sync failed' });
  }
});

app.post('/api/ytm/like', async (req, res) => {
  try {
    const { videoId, like = true } = req.body || {};
    if (!videoId) return res.status(400).json({ error: 'videoId required' });
    const synced = await toggleYtmLike(videoId, Boolean(like));
    res.json({ ok: true, synced });
  } catch (err) {
    res.json({ ok: false, error: err.message });
  }
});

// ---------- API: LOCAL STORE ----------
app.get('/api/state', (_req, res) => {
  res.json(loadStore());
});

app.patch('/api/state', (req, res) => {
  const patch = req.body || {};
  const next = updateStore((s) => {
    for (const [k, v] of Object.entries(patch)) {
      if (k in s) s[k] = v;
    }
  });
  res.json({ ok: true, updatedAt: Date.now(), keys: Object.keys(patch) });
});

app.put('/api/state', (req, res) => {
  const next = replaceStore(req.body || {});
  res.json({ ok: true, state: next });
});

app.post('/api/state/reset', (req, res) => {
  const preserve = req.query.preserve === '1';
  const next = resetStore(preserve);
  res.json(next);
});

// ---------- STATIC PRODUCTION BUILD ----------
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  Shivam Music server running at http://localhost:${PORT}\n`);
  // Warm up Innertube in background
  getYt().then(() => console.log('  YouTube Music engine ready!')).catch((e) => console.warn('  Warm-up note:', e.message));
});
