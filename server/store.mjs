import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'shivam-store.json');

const DEFAULT_STORE = {
  likedSongs: [],
  playlists: [],
  ytmPlaylists: [],
  ytmHistorySections: [],
  smartPlaylists: [
    {
      id: 'smart:recent_favorites',
      title: 'Recent Favorites',
      description: 'Songs you liked or played recently',
      rules: { source: 'liked', limit: 50, sort: 'recent' },
      createdAt: Date.now(),
    },
    {
      id: 'smart:most_played',
      title: 'Most Played',
      description: 'Your top tracks by play count',
      rules: { source: 'history', limit: 50, sort: 'plays' },
      createdAt: Date.now(),
    },
  ],
  savedAlbums: [],
  savedArtists: [],
  plays: [],
  recentSearches: [],
  tags: {},
  downloadsMeta: [],
  podcastProgress: {},
  customLyrics: {},
  customCovers: {},
  bestParts: {},
  looks: [],
  settings: null,
  queue: {
    songs: [],
    index: -1,
    positionMs: 0,
    volume: 0.85,
    shuffle: false,
    repeat: 'OFF',
  },
  blends: [],
};

let cache = null;
let saveTimer = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function loadStore() {
  if (cache) return cache;
  ensureDir();
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      cache = { ...structuredClone(DEFAULT_STORE), ...raw };
      return cache;
    }
  } catch (err) {
    console.error('[store] failed to read store:', err.message);
  }
  cache = structuredClone(DEFAULT_STORE);
  return cache;
}

export function saveStoreSoon() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveStoreNow();
  }, 150);
}

export function saveStoreNow() {
  if (!cache) return;
  ensureDir();
  try {
    const tmp = STORE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cache, null, 2), 'utf-8');
    fs.renameSync(tmp, STORE_FILE);
  } catch (err) {
    console.error('[store] failed to write store:', err.message);
  }
}

export function updateStore(mutator) {
  const s = loadStore();
  mutator(s);
  saveStoreSoon();
  return s;
}

export function replaceStore(next) {
  cache = { ...structuredClone(DEFAULT_STORE), ...next };
  saveStoreNow();
  return cache;
}

export function resetStore(preserveLibrary = false) {
  const current = loadStore();
  if (preserveLibrary) {
    cache = { ...structuredClone(DEFAULT_STORE), likedSongs: current.likedSongs, playlists: current.playlists, savedAlbums: current.savedAlbums, savedArtists: current.savedArtists };
  } else {
    cache = structuredClone(DEFAULT_STORE);
  }
  saveStoreNow();
  return cache;
}
