import {
  AlbumPage,
  ArtistItem,
  ArtistPage,
  CanvasArtwork,
  LyricsData,
  MusicVideoMatchInfo,
  PlaylistPageData,
  SearchSections,
  Shelf,
  Song,
  StoreData,
  YtmAccountInfo,
  YtmHistorySection,
} from './types';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  home: (refresh = false) => getJson<{ shelves: Shelf[] }>(`/api/home${refresh ? '?refresh=1' : ''}`),
  explore: (country?: string) =>
    getJson<{ exploreShelves: Shelf[]; moodShelves: Shelf[]; charts: { shelves: Shelf[]; countries: { code: string; name: string }[] } }>(
      `/api/explore${country ? `?country=${encodeURIComponent(country)}` : ''}`,
    ),
  search: (q: string) => getJson<SearchSections>(`/api/search?q=${encodeURIComponent(q)}`),
  album: (id: string) => getJson<AlbumPage>(`/api/album/${encodeURIComponent(id)}`),
  artist: (id: string) => getJson<ArtistPage>(`/api/artist/${encodeURIComponent(id)}`),
  playlist: (id: string) => getJson<PlaylistPageData>(`/api/playlist/${encodeURIComponent(id)}`),
  mood: (params: string) => getJson<{ shelves: Shelf[] }>(`/api/mood?params=${encodeURIComponent(params)}`),
  next: (videoId: string) => getJson<{ songs: Song[]; relatedSongs: Song[]; relatedArtists: ArtistItem[] }>(`/api/next?videoId=${encodeURIComponent(videoId)}`),
  lyrics: (song: Song, preferredSource = '') => {
    const p = new URLSearchParams({
      title: song.title || '',
      artist: song.artistText || '',
      album: song.album?.title || '',
      duration: String(song.durationSec || 0),
      videoId: song.id || '',
    });
    if (preferredSource) p.set('source', preferredSource);
    return getJson<{ lyrics: LyricsData | null }>(`/api/lyrics?${p.toString()}`);
  },
  lyricsAll: (song: Song) => {
    const p = new URLSearchParams({
      title: song.title || '',
      artist: song.artistText || '',
      album: song.album?.title || '',
      duration: String(song.durationSec || 0),
      videoId: song.id || '',
    });
    return getJson<{ candidates: LyricsData[] }>(`/api/lyrics/all?${p.toString()}`);
  },
  streamInfo: (videoId: string) => getJson<{ bitrate?: number; codec?: string; qualityLabel?: string; durationSec?: number }>(`/api/stream-info/${encodeURIComponent(videoId)}`),
  streamUrl: (videoId: string, quality: string = 'HIGH') => `/api/stream/${encodeURIComponent(videoId)}?quality=${quality}`,
  loadStore: () => getJson<StoreData>('/api/state'),
  saveStore: (patch: Partial<StoreData>) =>
    fetch('/api/state', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then((r) => r.json()),
  replaceStore: (data: StoreData) =>
    fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then((r) => r.json()),
  resetStore: (preserveLibrary = false) =>
    fetch(`/api/state/reset?preserve=${preserveLibrary ? 1 : 0}`, { method: 'POST' }).then((r) => r.json()),
  podcasts: (q = 'music podcast') => getJson<{ items: any[] }>(`/api/podcasts?q=${encodeURIComponent(q)}`),
  canvas: (song: Song) => {
    const p = new URLSearchParams({
      videoId: song.id || '',
      title: song.title || '',
      artist: song.artistText || '',
      album: song.album?.title || '',
    });
    return getJson<{ canvas: CanvasArtwork | null }>(`/api/canvas?${p.toString()}`);
  },
  videoMatch: (song: Song) => {
    const p = new URLSearchParams({
      videoId: song.id || '',
      title: song.title || '',
      artist: song.artistText || '',
      duration: String(song.durationSec || 0),
    });
    return getJson<{ video: MusicVideoMatchInfo | null }>(`/api/video-match?${p.toString()}`);
  },
  videoUrl: (videoId: string) => `/api/video/${encodeURIComponent(videoId)}`,
  authStatus: () => getJson<YtmAccountInfo>('/api/auth/status'),
  startBrowserLogin: (browser?: string) =>
    fetch('/api/auth/browser/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(browser ? { browser } : {}),
    }).then((r) => r.json()),
  cancelBrowserLogin: () => fetch('/api/auth/browser/cancel', { method: 'POST' }).then((r) => r.json()),
  connectCookie: async (cookie: string, authUser = 0) => {
    const r = await fetch('/api/auth/cookie', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cookie, authUser }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || 'Failed to connect cookie');
    return body as { ok: boolean; account: YtmAccountInfo };
  },
  logoutYtm: () => fetch('/api/auth/logout', { method: 'POST' }).then((r) => r.json()),
  syncYtm: async () => {
    const r = await fetch('/api/ytm/sync', { method: 'POST' });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || 'Sync failed');
    return body as {
      ok: boolean;
      account: YtmAccountInfo;
      playlists: any[];
      albums: any[];
      artists: any[];
      likedSongs: Song[];
      historySections: YtmHistorySection[];
      historySongs: { song: Song; section: string }[];
      store: StoreData;
    };
  },
  ytmLike: (videoId: string, like: boolean) =>
    fetch('/api/ytm/like', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId, like }),
    }).catch(() => {}),
};

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatTimeMs(ms: number): string {
  return formatTime(ms / 1000);
}
