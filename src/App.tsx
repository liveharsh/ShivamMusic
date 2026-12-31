import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlbumItem,
  AppSettings,
  BrowseItem,
  CanvasArtwork,
  DjArc,
  FullPlayerTab,
  PlayedEntry,
  PlaylistItem,
  RepeatMode,
  Route,
  SavedLook,
  Song,
  StoreData,
  YtmAccountInfo,
  YtmHistorySection,
} from './lib/types';
import {
  DEFAULT_SETTINGS,
  buildThemeVars,
  extractArtworkColors,
} from './lib/theme';
import { api } from './lib/api';
import { orderQueueForDj } from './lib/dj';
import { ShivamAudioEngine } from './lib/audioEngine';
import { DesktopTitleBar, DesktopSidebar, BottomPlayerBar } from './components/WindowChrome';
import { FullPlayer } from './components/FullPlayer';
import { AmbientScreen, MiniFloatingPlayer, SleepTimerModal } from './components/Overlays';
import { AddToPlaylistModal, PlaylistNameModal, SongContextMenu } from './components/ContextMenus';
import { YtmSignInModal } from './components/YtmSignInModal';
import { HomeScreen } from './screens/HomeScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { SearchScreen } from './screens/SearchScreen';
import { AlbumScreen, ArtistScreen, MoodScreen, PlaylistScreen } from './screens/DetailScreens';
import { DownloadsScreen, LibraryScreen, LocalFilesScreen } from './screens/LibraryScreen';
import { AboutScreen, PodcastsScreen, ReplayScreen, TogetherScreen } from './screens/ExtraScreens';
import { SettingsScreen } from './screens/SettingsScreen';

export const App: React.FC = () => {
  // Persisted state
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const cached = localStorage.getItem('shivam_settings');
      if (cached) return { ...DEFAULT_SETTINGS, ...JSON.parse(cached) };
    } catch {}
    return DEFAULT_SETTINGS;
  });
  const [likedSongs, setLikedSongs] = useState<Song[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [ytmPlaylists, setYtmPlaylists] = useState<PlaylistItem[]>([]);
  const [ytmHistorySections, setYtmHistorySections] = useState<YtmHistorySection[]>([]);
  const [ytmAccount, setYtmAccount] = useState<YtmAccountInfo>({ signedIn: false });
  const [signInOpen, setSignInOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncSummary, setSyncSummary] = useState<string | null>(null);
  const [savedAlbums, setSavedAlbums] = useState<AlbumItem[]>([]);
  const [savedArtists, setSavedArtists] = useState<any[]>([]);
  const [plays, setPlays] = useState<PlayedEntry[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [downloads, setDownloads] = useState<Song[]>([]);
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [localSongs, setLocalSongs] = useState<Song[]>([]);
  const [storeReady, setStoreReady] = useState(false);

  // Navigation history stack (using functional ref to avoid stale closures)
  const [navState, setNavState] = useState<{ history: Route[]; idx: number }>({
    history: [{ name: 'home' }],
    idx: 0,
  });
  const history = navState.history;
  const histIdx = navState.idx;
  const route = history[histIdx] || { name: 'home' };

  const setHistory = useCallback((updater: (prev: Route[]) => Route[]) => {
    setNavState((s) => ({ ...s, history: updater(s.history) }));
  }, []);
  const setHistIdx = useCallback((updater: (prev: number) => number) => {
    setNavState((s) => ({
      ...s,
      idx: Math.max(0, Math.min(s.history.length - 1, updater(s.idx))),
    }));
  }, []);

  const navigate = useCallback((next: Route) => {
    setNavState((s) => {
      const sliced = s.history.slice(0, s.idx + 1);
      const last = sliced[sliced.length - 1];
      if (last && JSON.stringify(last) === JSON.stringify(next)) return s;
      const updated = [...sliced, next];
      return { history: updated, idx: updated.length - 1 };
    });
    setFullPlayerOpen(false);
  }, []);

  const canGoBack = histIdx > 0;
  const canGoForward = histIdx < history.length - 1;

  // Search & UI overlays
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [fullPlayerTab, setFullPlayerTab] = useState<FullPlayerTab>('UP_NEXT');
  const [ambientOpen, setAmbientOpen] = useState(false);
  const [miniOpen, setMiniOpen] = useState(false);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);

  // Context menu & playlist modals
  const [songMenu, setSongMenu] = useState<{ song: Song; x: number; y: number } | null>(null);
  const [addToPlSong, setAddToPlSong] = useState<Song | null>(null);
  const [newPlOpen, setNewPlOpen] = useState(false);
  const [newPlFirstSong, setNewPlFirstSong] = useState<Song | null>(null);
  const [renamePl, setRenamePl] = useState<{ id: string; title: string } | null>(null);

  // Dynamic cover colors & live animated cover (shared across bar, full player, mini, ambient)
  const [artworkColor, setArtworkColor] = useState<string | null>(null);
  const [coverPalette, setCoverPalette] = useState<string[]>([]);
  const [canvasArt, setCanvasArt] = useState<CanvasArtwork | null>(null);

  // Player state
  const [queue, setQueue] = useState<Song[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('OFF');
  const [qualityLabel, setQualityLabel] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const engineRef = useRef<ShivamAudioEngine | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const recordedSongRef = useRef<string | null>(null);

  const currentSong = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;
  const likedIds = useMemo(() => new Set(likedSongs.map((s) => s.id)), [likedSongs]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  // Init Audio Engine once
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || engineRef.current) return;
    engineRef.current = new ShivamAudioEngine(audio);
    engineRef.current.setVolume(muted ? 0 : volume);
  }, []);

  // Apply settings to Web Audio Engine
  useEffect(() => {
    engineRef.current?.applySettings(settings);
    try {
      localStorage.setItem('shivam_settings', JSON.stringify(settings));
    } catch {}
  }, [settings]);

  // Apply volume
  useEffect(() => {
    engineRef.current?.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  // Load persisted store & YouTube Music account status from local server
  useEffect(() => {
    api.authStatus().then((acc) => setYtmAccount(acc)).catch(() => {});
    api
      .loadStore()
      .then((data) => {
        if (data.likedSongs) setLikedSongs(data.likedSongs);
        if (data.playlists) setPlaylists(data.playlists);
        if (data.ytmPlaylists) setYtmPlaylists(data.ytmPlaylists);
        if (data.ytmHistorySections) setYtmHistorySections(data.ytmHistorySections);
        if (data.savedAlbums) setSavedAlbums(data.savedAlbums);
        if (data.savedArtists) setSavedArtists(data.savedArtists);
        if (data.plays) setPlays(data.plays);
        if (data.recentSearches) setRecentSearches(data.recentSearches);
        if (data.downloadsMeta) setDownloads(data.downloadsMeta);
        if (data.looks) setLooks(data.looks);
        if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
        if (data.queue?.songs?.length && !window.location.hash.includes('#party=')) {
          setQueue(data.queue.songs);
          setQueueIndex(Math.min(data.queue.index ?? 0, data.queue.songs.length - 1));
          setVolume(data.queue.volume ?? 0.85);
          setShuffle(Boolean(data.queue.shuffle));
          setRepeat(data.queue.repeat || 'OFF');
        }
      })
      .catch(() => {})
      .finally(() => setStoreReady(true));
  }, []);

  // Persist store changes back to server (debounced)
  useEffect(() => {
    if (!storeReady) return;
    const t = setTimeout(() => {
        api.saveStore({
        likedSongs,
        playlists,
        ytmPlaylists,
        ytmHistorySections,
        savedAlbums,
        savedArtists,
        plays: plays.slice(-1000),
        recentSearches,
        downloadsMeta: downloads,
        looks,
        settings,
        queue: { songs: queue.slice(0, 60), index: queueIndex, positionMs: Math.floor(positionSec * 1000), volume, shuffle, repeat },
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [storeReady, likedSongs, playlists, ytmPlaylists, ytmHistorySections, savedAlbums, savedArtists, plays, recentSearches, downloads, looks, settings, queue, queueIndex, volume, shuffle, repeat]);

  // Auto-join party link if opened with #party=
  useEffect(() => {
    const m = window.location.hash.match(/#party=([^&\s]+)/);
    if (!m) return;
    try {
      const decoded = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      if (Array.isArray(decoded?.songs) && decoded.songs.length) {
        setQueue(decoded.songs);
        setQueueIndex(decoded.index || 0);
        pendingSeekRef.current = decoded.positionSec || 0;
        showToast('Joined Party playlist!');
      }
    } catch {}
  }, []);

  // Responsive width & system dark listener
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMq = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq?.addEventListener('change', onMq);
    return () => {
      window.removeEventListener('resize', onResize);
      mq?.removeEventListener('change', onMq);
    };
  }, []);

  // Extract artwork palette when current song changes
  useEffect(() => {
    if (!currentSong?.thumbnail) {
      setArtworkColor(null);
      setCoverPalette([]);
      return;
    }
    let cancelled = false;
    extractArtworkColors(currentSong.thumbnail, settings.artworkSwatch).then((res) => {
      if (!cancelled && res) {
        setArtworkColor(res.primary);
        setCoverPalette(res.palette);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentSong?.thumbnail, settings.artworkSwatch]);

  // Fetch official Animated Cover / Motion Artwork once per song for ALL players (bar, full, mini, ambient)
  useEffect(() => {
    if (!currentSong || currentSong.isLocal || !settings.animatedCovers) {
      setCanvasArt(null);
      return;
    }
    let cancelled = false;
    setCanvasArt(null);
    api
      .canvas(currentSong)
      .then((res) => {
        if (!cancelled) setCanvasArt(res.canvas || null);
      })
      .catch(() => {
        if (!cancelled) setCanvasArt(null);
      });
    return () => {
      cancelled = true;
    };
  }, [currentSong?.id, settings.animatedCovers]);

  // Inject CSS variables onto documentElement so portals/modals inherit theme cleanly
  useEffect(() => {
    const vars = buildThemeVars(settings, systemDark, artworkColor, coverPalette);
    const root = document.documentElement;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  }, [settings, systemDark, artworkColor, coverPalette]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    const t = setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioRef.current?.pause();
          setPlaying(false);
          showToast('Sleep timer paused playback');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [sleepRemainingSec, showToast]);

  // Load & play song whenever currentSong changes
  const playTrack = useCallback(async (song: Song, seekSec = 0) => {
    const audio = audioRef.current;
    if (!audio) return;
    engineRef.current?.ensureGraph();
    setBuffering(true);
    setPositionSec(seekSec);
    setDurationSec(song.durationSec || 0);
    setQualityLabel(song.isLocal ? 'Local Audio' : '');
    recordedSongRef.current = null;

    const src = song.isLocal && song.localUrl ? song.localUrl : api.streamUrl(song.id, settings.audioQuality);
    audio.src = src;
    audio.load();
    if (seekSec > 0) pendingSeekRef.current = seekSec;

    try {
      await audio.play();
      setPlaying(true);
      const fadeMs = settings.djMode ? 1800 : settings.crossfadeSec > 0 ? Math.min(2000, settings.crossfadeSec * 250) : 0;
      if (fadeMs > 0) engineRef.current?.fadeIn(fadeMs);
      else engineRef.current?.setVolume(muted ? 0 : volume);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.warn('[playTrack]', err?.message);
        setPlaying(false);
      }
    }

    if (!song.isLocal) {
      api.streamInfo(song.id).then((info) => {
        if (info.qualityLabel) setQualityLabel(info.qualityLabel);
        if (info.durationSec && info.durationSec > 0) setDurationSec(info.durationSec);
      }).catch((err: any) => {
        setBuffering(false);
        setPlaying(false);
        if (err?.message) showToast(err.message);
      });
    }
  }, [settings.audioQuality, settings.crossfadeSec, settings.djMode, muted, volume]);

  const lastPlayedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentSong) return;
    const key = `${currentSong.id}@${queueIndex}`;
    if (lastPlayedIdRef.current === key) return;
    lastPlayedIdRef.current = key;
    const seek = pendingSeekRef.current ?? 0;
    pendingSeekRef.current = null;
    playTrack(currentSong, seek);
  }, [currentSong, queueIndex, playTrack]);

  // Record listening history after 10 seconds (or 40% of song)
  useEffect(() => {
    if (!currentSong || !playing || settings.pauseHistory) return;
    if (recordedSongRef.current === currentSong.id) return;
    if (positionSec >= Math.min(10, Math.max(3, (durationSec || 30) * 0.35))) {
      recordedSongRef.current = currentSong.id;
      setPlays((prev) => [...prev, { song: currentSong, at: Date.now(), listenedMs: (durationSec || currentSong.durationSec || 180) * 1000 }]);
    }
  }, [positionSec, playing, currentSong, durationSec, settings.pauseHistory]);

  // Core playback controls
  const playSongs = useCallback((songs: Song[], idx: number, seekSec?: number) => {
    if (!songs.length) return;
    const safeIdx = Math.max(0, Math.min(songs.length - 1, idx));
    pendingSeekRef.current = seekSec ?? 0;
    lastPlayedIdRef.current = null;
    setQueue(songs);
    setQueueIndex(safeIdx);
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;
    engineRef.current?.ensureGraph();
    if (audio.paused) {
      if (!audio.src || audio.error || audio.readyState === 0) {
        playTrack(currentSong, positionSec);
      } else {
        audio.play().then(() => setPlaying(true)).catch(() => {
          playTrack(currentSong, positionSec);
        });
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  }, [currentSong, positionSec, playTrack]);

  const handleNext = useCallback(async () => {
    if (!queue.length) return;
    if (repeat === 'ONE') {
      const a = audioRef.current;
      if (a) { a.currentTime = 0; a.play().catch(() => {}); }
      return;
    }
    if (shuffle && queue.length > 1) {
      let nextIdx = queueIndex;
      while (nextIdx === queueIndex) nextIdx = Math.floor(Math.random() * queue.length);
      lastPlayedIdRef.current = null;
      setQueueIndex(nextIdx);
      return;
    }
    if (queueIndex + 1 < queue.length) {
      lastPlayedIdRef.current = null;
      setQueueIndex(queueIndex + 1);
    } else if (repeat === 'ALL') {
      lastPlayedIdRef.current = null;
      setQueueIndex(0);
    } else if (settings.autoRadio && currentSong && !currentSong.isLocal) {
      showToast('Loading radio...');
      const res = await api.next(currentSong.id).catch(() => ({ songs: [] }));
      if (res.songs?.length) {
        const existing = new Set(queue.map((s) => s.id));
        const fresh = res.songs.filter((s) => !existing.has(s.id));
        if (fresh.length) {
          lastPlayedIdRef.current = null;
          setQueue((prev) => [...prev, ...fresh]);
          setQueueIndex(queue.length);
          return;
        }
      }
      setPlaying(false);
    } else {
      setPlaying(false);
    }
  }, [queue, queueIndex, repeat, shuffle, settings.autoRadio, currentSong, showToast]);

  const handlePrevious = useCallback(() => {
    const a = audioRef.current;
    if (a && a.currentTime > 3) {
      a.currentTime = 0;
      setPositionSec(0);
      return;
    }
    if (queueIndex > 0) {
      lastPlayedIdRef.current = null;
      setQueueIndex(queueIndex - 1);
    } else if (a) {
      a.currentTime = 0;
    }
  }, [queueIndex]);

  const handleSeek = useCallback((sec: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(durationSec || sec, sec));
    setPositionSec(a.currentTime);
  }, [durationSec]);

  const djFadedOutRef = useRef<string | null>(null);
  useEffect(() => {
    if (!settings.djMode || !playing || !currentSong || durationSec < 12) return;
    const rem = durationSec - positionSec;
    if (rem <= 3.2 && rem > 0.2 && djFadedOutRef.current !== currentSong.id) {
      djFadedOutRef.current = currentSong.id;
      engineRef.current?.fadeOut(2800);
    } else if (rem > 5 && djFadedOutRef.current === currentSong.id) {
      djFadedOutRef.current = null;
      engineRef.current?.setVolume(muted ? 0 : volume);
    }
  }, [settings.djMode, playing, currentSong, durationSec, positionSec]);

  const applyDjQueueOrder = useCallback((arc: DjArc) => {
    setQueue((prev) => {
      if (prev.length <= queueIndex + 2) return prev;
      const head = prev.slice(0, queueIndex + 1);
      const cur = prev[queueIndex] || null;
      const upcoming = prev.slice(queueIndex + 1);
      return [...head, ...orderQueueForDj(upcoming, cur, arc)];
    });
  }, [queueIndex]);

  const handleToggleDj = useCallback((on: boolean) => {
    const arc: DjArc = settings.djArc || 'STEADY';
    setSettings((prev) => ({ ...prev, djMode: on }));
    if (on) {
      applyDjQueueOrder(arc);
      showToast(`DJ Mode ON · ${arc === 'BUILD_UP' ? 'Build up' : arc === 'WIND_DOWN' ? 'Wind down' : 'Steady'} (smooth transitions)`);
    } else {
      engineRef.current?.setVolume(muted ? 0 : volume);
      showToast('DJ Mode OFF');
    }
  }, [settings.djArc, applyDjQueueOrder, showToast, muted, volume]);

  const handleSelectDjArc = useCallback((arc: DjArc) => {
    setSettings((prev) => ({ ...prev, djMode: true, djArc: arc }));
    applyDjQueueOrder(arc);
    showToast(`DJ Mode · ${arc === 'BUILD_UP' ? 'Build up' : arc === 'WIND_DOWN' ? 'Wind down' : 'Steady'}`);
  }, [applyDjQueueOrder, showToast]);

  const startRadio = useCallback(async (seed: Song) => {
    showToast(`Starting radio for ${seed.title}...`);
    const res = await api.next(seed.id).catch(() => ({ songs: [] }));
    const list = [seed, ...(res.songs || []).filter((s) => s.id !== seed.id)];
    playSongs(list, 0);
  }, [playSongs, showToast]);

  const playBrowseItem = useCallback(async (item: BrowseItem) => {
    if (item.type === 'song') return playSongs([item.song], 0);
    if (item.type === 'album') {
      const al = await api.album(item.id).catch(() => null);
      if (al?.songs?.length) playSongs(al.songs, 0);
    } else if (item.type === 'playlist') {
      const pl = await api.playlist(item.id).catch(() => null);
      if (pl?.songs?.length) playSongs(pl.songs, 0);
    }
  }, [playSongs]);

  // Library helpers
  const toggleLike = useCallback((song: Song) => {
    setLikedSongs((prev) => {
      const exists = prev.some((s) => s.id === song.id);
      if (ytmAccount.signedIn && !song.isLocal) {
        api.ytmLike(song.id, !exists);
      }
      if (exists) {
        showToast('Removed from Liked Songs');
        return prev.filter((s) => s.id !== song.id);
      }
      showToast('Saved to Liked Songs');
      return [song, ...prev];
    });
  }, [showToast, ytmAccount.signedIn]);

  const handleSyncYtm = useCallback(async () => {
    setSyncing(true);
    setSyncSummary(null);
    try {
      const res = await api.syncYtm();
      setYtmAccount(res.account);
      setYtmPlaylists(res.playlists || []);
      setYtmHistorySections(res.historySections || []);
      if (res.store?.likedSongs) setLikedSongs(res.store.likedSongs);
      if (res.store?.savedAlbums) setSavedAlbums(res.store.savedAlbums);
      if (res.store?.savedArtists) setSavedArtists(res.store.savedArtists);
      if (res.store?.plays) setPlays(res.store.plays);
      const summary = `Synced ${res.playlists?.length || 0} playlists · ${res.likedSongs?.length || 0} liked songs · ${res.historySongs?.length || 0} history tracks · ${res.albums?.length || 0} albums · ${res.artists?.length || 0} artists`;
      setSyncSummary(summary);
      showToast('YouTube Music data synced!');
    } catch (err: any) {
      showToast(err.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }, [showToast]);

  const handleSignOutYtm = useCallback(async () => {
    await api.logoutYtm();
    setYtmAccount({ signedIn: false });
    setSyncSummary(null);
    showToast('Signed out of YouTube Music');
  }, [showToast]);

  const toggleSaveAlbum = useCallback((album: AlbumItem) => {
    setSavedAlbums((prev) => {
      const exists = prev.some((a) => a.id === album.id);
      showToast(exists ? 'Removed saved album' : 'Album saved to Library');
      return exists ? prev.filter((a) => a.id !== album.id) : [album, ...prev];
    });
  }, [showToast]);

  const createPlaylist = useCallback((name: string, firstSong?: Song | null) => {
    const pl: PlaylistItem = {
      type: 'playlist',
      id: `local_${Date.now()}`,
      title: name,
      author: settings.accountName || 'You',
      isOwn: true,
      songs: firstSong ? [firstSong] : [],
      thumbnail: firstSong?.thumbnail || null,
    };
    setPlaylists((prev) => [pl, ...prev]);
    showToast(`Created playlist "${name}"`);
  }, [settings.accountName, showToast]);

  const addSongToPlaylist = useCallback((playlistId: string, song: Song) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if ((pl.songs || []).some((s) => s.id === song.id)) {
          showToast('Song already in playlist');
          return pl;
        }
        showToast(`Added to ${pl.title}`);
        return { ...pl, songs: [...(pl.songs || []), song], thumbnail: pl.thumbnail || song.thumbnail };
      }),
    );
  }, [showToast]);

  const handleAddLocalFiles = useCallback((files: FileList) => {
    const added: Song[] = [];
    for (const f of Array.from(files)) {
      const url = URL.createObjectURL(f);
      added.push({
        id: `localfile_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: f.name.replace(/\.[^.]+$/, ''),
        artists: [{ name: 'Local File' }],
        artistText: 'Local File',
        durationSec: 0,
        isLocal: true,
        localUrl: url,
      });
    }
    setLocalSongs((prev) => [...prev, ...added]);
    showToast(`Added ${added.length} local file(s)`);
  }, [showToast]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // MediaSession API integration (Windows media keys & lock screen)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentSong.title,
      artist: currentSong.artistText,
      album: currentSong.album?.title || 'Shivam Music',
      artwork: currentSong.thumbnail ? [{ src: currentSong.thumbnail, sizes: '544x544', type: 'image/jpeg' }] : [],
    });
    navigator.mediaSession.setActionHandler('play', togglePlay);
    navigator.mediaSession.setActionHandler('pause', togglePlay);
    navigator.mediaSession.setActionHandler('previoustrack', handlePrevious);
    navigator.mediaSession.setActionHandler('nexttrack', handleNext);
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') handleSeek(details.seekTime);
    });
  }, [currentSong, togglePlay, handlePrevious, handleNext, handleSeek]);

  // Global keyboard shortcuts matching Prism Desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        if (route.name !== 'search') navigate({ name: 'search', query: searchQuery });
        return;
      }

      if (e.key === 'Escape') {
        if (ambientOpen) setAmbientOpen(false);
        else if (fullPlayerOpen) setFullPlayerOpen(false);
        else if (songMenu) setSongMenu(null);
        else if (sleepModalOpen) setSleepModalOpen(false);
        return;
      }

      if (typing) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'f') {
        setFullPlayerOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'a') {
        setAmbientOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((v) => !v);
      } else if (e.key.toLowerCase() === 'n') {
        handleNext();
      } else if (e.key.toLowerCase() === 'p') {
        handlePrevious();
      } else if (e.key.toLowerCase() === 's') {
        setShuffle((v) => !v);
      } else if (e.key.toLowerCase() === 'r') {
        setRepeat((r) => (r === 'OFF' ? 'ALL' : r === 'ALL' ? 'ONE' : 'OFF'));
      } else if (e.key.toLowerCase() === 'l' && currentSong) {
        toggleLike(currentSong);
      } else if (e.key === 'ArrowRight') {
        handleSeek(positionSec + 5);
      } else if (e.key === 'ArrowLeft') {
        handleSeek(positionSec - 5);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setVolume((v) => Math.min(1, v + 0.05));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, v - 0.05));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ambientOpen, fullPlayerOpen, songMenu, sleepModalOpen, togglePlay, handleNext, handlePrevious, handleSeek, positionSec, currentSong, toggleLike, route.name, navigate, searchQuery]);

  const storeSnapshot: StoreData = {
    likedSongs,
    playlists,
    smartPlaylists: [],
    savedAlbums,
    savedArtists,
    plays,
    recentSearches,
    tags: {},
    downloadsMeta: downloads,
    podcastProgress: {},
    customLyrics: {},
    customCovers: {},
    bestParts: {},
    looks,
    settings,
    queue: { songs: queue, index: queueIndex, positionMs: Math.floor(positionSec * 1000), volume, shuffle, repeat },
    blends: [],
  };

  const forceRail = windowWidth < 880;

  return (
    <div className={`app-shell ${settings.reduceMotion ? 'reduce-motion' : ''}`}>
      {/* Hidden native audio element wired to Web Audio API graph */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setPositionSec(e.currentTarget.currentTime)}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDurationSec(d);
        }}
        onLoadedMetadata={(e) => {
          setBuffering(false);
          if (pendingSeekRef.current && pendingSeekRef.current > 0) {
            e.currentTarget.currentTime = pendingSeekRef.current;
            pendingSeekRef.current = null;
          }
        }}
        onCanPlay={() => setBuffering(false)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => { setBuffering(false); setPlaying(true); }}
        onPause={() => setPlaying(false)}
        onEnded={handleNext}
        onError={async () => {
          setBuffering(false);
          setPlaying(false);
          if (currentSong && !currentSong.isLocal) {
            try {
              const r = await fetch(`/api/stream-info/${encodeURIComponent(currentSong.id)}`);
              const body = await r.json().catch(() => ({}));
              if (!r.ok && body?.error) {
                showToast(body.error);
                return;
              }
            } catch {}
          }
          showToast('Stream failed to load — server log / connection check karein');
        }}
      />

      {/* Global Page Backdrop */}
      {settings.backdropStyle !== 'DEFAULT' && (
        <div
          className={`backdrop-layer ${
            settings.backdropStyle === 'AURORA'
              ? `backdrop-aurora ${settings.backdropMotion && !settings.reduceMotion ? 'animate' : ''}`
              : settings.backdropStyle === 'MESH'
                ? 'backdrop-mesh'
                : 'backdrop-ambient-frost'
          }`}
          style={
            settings.backdropStyle === 'AMBIENT' && currentSong?.thumbnail
              ? { backgroundImage: `url(${currentSong.thumbnail})` }
              : undefined
          }
        />
      )}

      {/* Custom Title Bar */}
      <DesktopTitleBar
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onBack={() => setHistIdx((i) => Math.max(0, i - 1))}
        onForward={() => setHistIdx((i) => Math.min(history.length - 1, i + 1))}
        settings={settings}
        onUpdateSettings={updateSettings}
        onToggleMiniPlayer={() => setMiniOpen((v) => !v)}
        onOpenAmbient={() => setAmbientOpen(true)}
        onGoHome={() => navigate({ name: 'home' })}
        onToast={showToast}
      />

      {/* Workspace Body */}
      <div className="shell-body">
        <DesktopSidebar
          route={route}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (route.name === 'search') {
              setHistory((prev) => {
                const copy = [...prev];
                copy[histIdx] = { name: 'search', query: q };
                return copy;
              });
            }
          }}
          onSearchSubmit={(q) => {
            if (q.trim() && !settings.pauseHistory) {
              setRecentSearches((prev) => [q.trim(), ...prev.filter((x) => x !== q.trim())].slice(0, 12));
            }
            navigate({ name: 'search', query: q });
          }}
          onNavigate={navigate}
          playlists={[...playlists, ...ytmPlaylists]}
          likedCount={likedSongs.length}
          settings={settings}
          forceRail={forceRail}
          onNewPlaylist={() => { setNewPlFirstSong(null); setNewPlOpen(true); }}
          account={ytmAccount}
          onOpenSignIn={() => setSignInOpen(true)}
        />

        <main className={`main-content ${settings.miniJoined && settings.miniPlayerStyle === 'CARD' ? 'joined' : ''}`}>
          {route.name === 'home' && (
            <HomeScreen
              key={ytmAccount.signedIn ? `ytm-in-${ytmAccount.lastSyncAt || 0}` : 'ytm-out'}
              settings={settings}
              plays={plays}
              likedSongs={likedSongs}
              currentSong={currentSong}
              onPlaySongs={playSongs}
              onStartRadio={startRadio}
              onNavigate={navigate}
              onPlayItem={playBrowseItem}
            />
          )}

          {route.name === 'explore' && (
            <ExploreScreen
              settings={settings}
              onPlaySongs={playSongs}
              onNavigate={navigate}
              onPlayItem={playBrowseItem}
            />
          )}

          {route.name === 'search' && (
            <SearchScreen
              query={route.query}
              recentSearches={recentSearches}
              settings={settings}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              onSearchFor={(q) => {
                setSearchQuery(q);
                navigate({ name: 'search', query: q });
              }}
              onAddRecent={(q) => {
                if (!settings.pauseHistory) {
                  setRecentSearches((prev) => [q, ...prev.filter((x) => x !== q)].slice(0, 12));
                }
              }}
              onClearRecent={() => setRecentSearches([])}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
              onNavigate={navigate}
              onPlayItem={playBrowseItem}
            />
          )}

          {route.name === 'library' && (
            <LibraryScreen
              settings={settings}
              likedSongs={likedSongs}
              playlists={playlists}
              savedAlbums={savedAlbums}
              savedArtists={savedArtists}
              plays={plays}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
              onNewPlaylist={() => { setNewPlFirstSong(null); setNewPlOpen(true); }}
              onNavigate={navigate}
              onUpdateSettings={updateSettings}
              ytmAccount={ytmAccount}
              ytmPlaylists={ytmPlaylists}
              ytmHistorySections={ytmHistorySections}
              syncing={syncing}
              onOpenSignIn={() => setSignInOpen(true)}
              onSyncYtm={handleSyncYtm}
            />
          )}

          {route.name === 'album' && (
            <AlbumScreen
              id={route.id}
              settings={settings}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              isSaved={savedAlbums.some((a) => a.id === route.id)}
              onToggleSave={toggleSaveAlbum}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
              onNavigate={navigate}
            />
          )}

          {route.name === 'artist' && (
            <ArtistScreen
              id={route.id}
              settings={settings}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
              onNavigate={navigate}
            />
          )}

          {route.name === 'playlist' && (
            <PlaylistScreen
              id={route.id}
              likedSongs={likedSongs}
              ownPlaylists={playlists}
              settings={settings}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
              onRenamePlaylist={(id, title) => setRenamePl({ id, title })}
              onDeletePlaylist={(id) => {
                setPlaylists((prev) => prev.filter((p) => p.id !== id));
                showToast('Playlist deleted');
                navigate({ name: 'library' });
              }}
              onRemoveSongFromPlaylist={(pid, sid) => {
                setPlaylists((prev) => prev.map((p) => (p.id === pid ? { ...p, songs: (p.songs || []).filter((s) => s.id !== sid) } : p)));
              }}
              onNavigate={navigate}
            />
          )}

          {route.name === 'mood' && (
            <MoodScreen
              params={route.params}
              title={route.title}
              settings={settings}
              onPlaySongs={playSongs}
              onNavigate={navigate}
            />
          )}

          {route.name === 'replay' && <ReplayScreen plays={plays} settings={settings} onPlaySongs={playSongs} />}
          {route.name === 'podcasts' && <PodcastsScreen onPlaySongs={playSongs} />}
          {route.name === 'local' && (
            <LocalFilesScreen
              settings={settings}
              localSongs={localSongs}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              onAddFiles={handleAddLocalFiles}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
            />
          )}
          {route.name === 'downloads' && (
            <DownloadsScreen
              settings={settings}
              downloads={downloads}
              currentSongId={currentSong?.id}
              playing={playing}
              likedIds={likedIds}
              onPlaySongs={playSongs}
              onToggleLike={toggleLike}
              onOpenSongMenu={(song, e) => setSongMenu({ song, x: e.clientX, y: e.clientY })}
              onRemoveDownload={(id) => {
                setDownloads((prev) => prev.filter((s) => s.id !== id));
                showToast('Removed from downloads');
              }}
            />
          )}
          {route.name === 'together' && (
            <TogetherScreen
              queue={queue}
              queueIndex={queueIndex}
              positionSec={positionSec}
              onPlaySongs={playSongs}
              onToast={showToast}
            />
          )}
          {route.name === 'about' && <AboutScreen />}
          {route.name === 'settings' && (
            <SettingsScreen
              initialPage={route.page || 'looks'}
              settings={settings}
              savedLooks={looks}
              storeSnapshot={storeSnapshot}
              onUpdate={updateSettings}
              onSaveLook={(name) => {
                setLooks((prev) => [{ id: `look_${Date.now()}`, name, settings: { ...settings }, createdAt: Date.now() }, ...prev]);
                showToast(`Saved look "${name}"`);
              }}
              onDeleteLook={(id) => setLooks((prev) => prev.filter((l) => l.id !== id))}
              onImportBackup={(data) => {
                api.replaceStore(data).then(() => {
                  if (data.likedSongs) setLikedSongs(data.likedSongs);
                  if (data.playlists) setPlaylists(data.playlists);
                  if (data.savedAlbums) setSavedAlbums(data.savedAlbums);
                  if (data.plays) setPlays(data.plays);
                  if (data.looks) setLooks(data.looks);
                  if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
                });
              }}
              onResetAll={(preserve) => {
                api.resetStore(preserve).then(() => {
                  setPlays([]);
                  setRecentSearches([]);
                  showToast('History cleared');
                });
              }}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Bottom Player Bar */}
      <BottomPlayerBar
        current={currentSong}
        canvasArt={canvasArt}
        playing={playing}
        buffering={buffering}
        positionSec={positionSec}
        durationSec={durationSec}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        liked={currentSong ? likedIds.has(currentSong.id) : false}
        lyricsActive={fullPlayerOpen && fullPlayerTab !== 'UP_NEXT'}
        queueActive={fullPlayerOpen && fullPlayerTab === 'UP_NEXT'}
        settings={settings}
        artworkColor={artworkColor}
        onTogglePlay={togglePlay}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onToggleShuffle={() => setShuffle((v) => !v)}
        onCycleRepeat={() => setRepeat((r) => (r === 'OFF' ? 'ALL' : r === 'ALL' ? 'ONE' : 'OFF'))}
        onSeek={handleSeek}
        onVolumeChange={(v) => { setMuted(false); setVolume(v); }}
        onToggleMute={() => setMuted((v) => !v)}
        onToggleLike={() => currentSong && toggleLike(currentSong)}
        onOpenLyrics={() => { setFullPlayerTab('UP_NEXT'); setFullPlayerOpen(true); }}
        onOpenQueue={() => { setFullPlayerTab('UP_NEXT'); setFullPlayerOpen(true); }}
        onOpenFullPlayer={() => setFullPlayerOpen(true)}
        onOpenSleepTimer={() => setSleepModalOpen(true)}
        onOpenEq={() => navigate({ name: 'settings', page: 'sound_quality' })}
        onToggleSing={() => { updateSettings({ singOn: !settings.singOn }); showToast(settings.singOn ? 'Sing mode off' : 'Sing (vocal removal) ON'); }}
        sleepRemainingSec={sleepRemainingSec}
      />

      {/* Full-Window Player */}
      {fullPlayerOpen && (
        <FullPlayer
          song={currentSong}
          canvasArt={canvasArt}
          queue={queue}
          queueIndex={queueIndex}
          playing={playing}
          buffering={buffering}
          positionSec={positionSec}
          durationSec={durationSec}
          volume={volume}
          muted={muted}
          shuffle={shuffle}
          repeat={repeat}
          liked={currentSong ? likedIds.has(currentSong.id) : false}
          qualityLabel={qualityLabel}
          activeTab={fullPlayerTab}
          settings={settings}
          artworkColor={artworkColor}
          coverPalette={coverPalette}
          audioEngine={engineRef.current}
          sleepRemainingSec={sleepRemainingSec}
          onSelectTab={setFullPlayerTab}
          onClose={() => setFullPlayerOpen(false)}
          onTogglePlay={togglePlay}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onToggleShuffle={() => setShuffle((v) => !v)}
          onCycleRepeat={() => setRepeat((r) => (r === 'OFF' ? 'ALL' : r === 'ALL' ? 'ONE' : 'OFF'))}
          onSeek={handleSeek}
          onVolumeChange={(v) => { setMuted(false); setVolume(v); }}
          onToggleMute={() => setMuted((v) => !v)}
          onToggleLike={() => currentSong && toggleLike(currentSong)}
          onSkipTo={(idx) => { lastPlayedIdRef.current = null; setQueueIndex(idx); }}
          onRemoveAt={(idx) => {
            setQueue((prev) => prev.filter((_, i) => i !== idx));
            if (idx < queueIndex) setQueueIndex((i) => i - 1);
          }}
          onMoveQueue={(from, to) => {
            setQueue((prev) => {
              const copy = [...prev];
              const [item] = copy.splice(from, 1);
              copy.splice(to, 0, item);
              return copy;
            });
          }}
          onToggleDj={handleToggleDj}
          onSelectDjArc={handleSelectDjArc}
          onStartRadio={() => currentSong && startRadio(currentSong)}
          onAddToPlaylist={() => currentSong && setAddToPlSong(currentSong)}
          onOpenAlbum={(id, title) => navigate({ name: 'album', id, title })}
          onOpenArtist={(id, name) => navigate({ name: 'artist', id, title: name })}
          onOpenAmbient={() => setAmbientOpen(true)}
          onOpenSleepTimer={() => setSleepModalOpen(true)}
          onUpdateSettings={updateSettings}
          onPlaySongs={playSongs}
          onToast={showToast}
        />
      )}

      {/* Ambient / Desk Screen */}
      {ambientOpen && (
        <AmbientScreen
          song={currentSong}
          canvasArt={settings.animatedCovers ? canvasArt : null}
          playing={playing}
          positionSec={positionSec}
          durationSec={durationSec}
          reduceMotion={settings.reduceMotion}
          onExit={() => setAmbientOpen(false)}
        />
      )}

      {/* Mini Floating Player */}
      {miniOpen && (
        <MiniFloatingPlayer
          song={currentSong}
          canvasArt={settings.animatedCovers ? canvasArt : null}
          playing={playing}
          positionSec={positionSec}
          durationSec={durationSec}
          fallbackMotion={settings.canvasFallbackMotion && settings.animatedCovers}
          reduceMotion={settings.reduceMotion}
          onTogglePlay={togglePlay}
          onPrevious={handlePrevious}
          onNext={handleNext}
          onExpand={() => { setMiniOpen(false); setFullPlayerOpen(true); }}
          onClose={() => setMiniOpen(false)}
        />
      )}

      {/* Context Menu */}
      {songMenu && (
        <SongContextMenu
          song={songMenu.song}
          x={songMenu.x}
          y={songMenu.y}
          isLiked={likedIds.has(songMenu.song.id)}
          onClose={() => setSongMenu(null)}
          onPlayNow={() => playSongs([songMenu.song], 0)}
          onPlayNext={() => {
            setQueue((prev) => {
              if (!prev.length) { setQueueIndex(0); return [songMenu.song]; }
              const copy = [...prev];
              copy.splice(queueIndex + 1, 0, songMenu.song);
              return copy;
            });
            showToast('Will play next');
          }}
          onAddToQueue={() => {
            setQueue((prev) => {
              if (!prev.length) setQueueIndex(0);
              return [...prev, songMenu.song];
            });
            showToast('Added to queue');
          }}
          onStartRadio={() => startRadio(songMenu.song)}
          onToggleLike={() => toggleLike(songMenu.song)}
          onAddToPlaylist={() => setAddToPlSong(songMenu.song)}
          onOpenAlbum={songMenu.song.album?.id ? () => navigate({ name: 'album', id: songMenu.song.album!.id!, title: songMenu.song.album!.title }) : undefined}
          onOpenArtist={songMenu.song.artists?.[0]?.id ? () => navigate({ name: 'artist', id: songMenu.song.artists[0].id!, title: songMenu.song.artists[0].name }) : undefined}
          onSaveOffline={() => {
            setDownloads((prev) => (prev.some((s) => s.id === songMenu.song.id) ? prev : [songMenu.song, ...prev]));
            showToast('Saved to Downloads');
          }}
          onCopyLink={() => {
            navigator.clipboard?.writeText(`https://music.youtube.com/watch?v=${songMenu.song.id}`).catch(() => {});
            showToast('Song link copied!');
          }}
        />
      )}

      {/* Playlist Modals */}
      {addToPlSong && (
        <AddToPlaylistModal
          song={addToPlSong}
          playlists={playlists}
          onClose={() => setAddToPlSong(null)}
          onAdd={(pid) => addSongToPlaylist(pid, addToPlSong)}
          onCreateNew={() => { setNewPlFirstSong(addToPlSong); setAddToPlSong(null); setNewPlOpen(true); }}
        />
      )}
      {newPlOpen && (
        <PlaylistNameModal
          title="New playlist"
          confirmLabel="Create"
          onClose={() => setNewPlOpen(false)}
          onConfirm={(name) => createPlaylist(name, newPlFirstSong)}
        />
      )}
      {renamePl && (
        <PlaylistNameModal
          title="Rename playlist"
          initial={renamePl.title}
          confirmLabel="Save"
          onClose={() => setRenamePl(null)}
          onConfirm={(name) => {
            setPlaylists((prev) => prev.map((p) => (p.id === renamePl.id ? { ...p, title: name } : p)));
            showToast('Playlist renamed');
          }}
        />
      )}

      {sleepModalOpen && (
        <SleepTimerModal
          remainingSec={sleepRemainingSec}
          onSetMinutes={(m) => setSleepRemainingSec(m === null ? null : m * 60)}
          onClose={() => setSleepModalOpen(false)}
        />
      )}

      {signInOpen && (
        <YtmSignInModal
          account={ytmAccount}
          onClose={() => setSignInOpen(false)}
          onSignedIn={(acc) => setYtmAccount(acc)}
          onSyncNow={handleSyncYtm}
          onSignOut={handleSignOutYtm}
          syncing={syncing}
          syncSummary={syncSummary}
          onToast={showToast}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
