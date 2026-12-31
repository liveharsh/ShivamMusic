export interface ArtistRef {
  id?: string | null;
  name: string;
}

export interface AlbumRef {
  id?: string | null;
  title: string;
}

export interface Song {
  id: string;
  title: string;
  artists: ArtistRef[];
  artistText: string;
  album?: AlbumRef | null;
  thumbnail?: string | null;
  durationSec: number;
  explicit?: boolean;
  isLocal?: boolean;
  isEpisode?: boolean;
  isLive?: boolean;
  localUrl?: string;
  year?: string;
  views?: string;
  unavailable?: boolean;
}

export interface AlbumItem {
  type: 'album';
  id: string;
  title: string;
  subtitle?: string;
  thumbnail?: string | null;
  year?: string;
  artists?: ArtistRef[];
  explicit?: boolean;
}

export interface ArtistItem {
  type: 'artist';
  id: string;
  title: string;
  subtitle?: string;
  thumbnail?: string | null;
  subscribers?: string;
}

export interface PlaylistItem {
  type: 'playlist';
  id: string;
  title: string;
  subtitle?: string;
  thumbnail?: string | null;
  author?: string;
  songCount?: number;
  isOwn?: boolean;
  isYtm?: boolean;
  isSmart?: boolean;
  songs?: Song[];
}

export interface YtmHistorySection {
  title: string;
  songs: Song[];
}

export interface YtmAccountInfo {
  signedIn: boolean;
  name?: string;
  email?: string;
  avatar?: string;
  authUser?: number;
  lastSyncAt?: number | null;
  browserStatus?: {
    state: 'idle' | 'opening' | 'waiting' | 'success' | 'error';
    message: string;
  };
  availableBrowsers?: { id: string; name: string }[];
}

export interface SongItem {
  type: 'song';
  id: string;
  title: string;
  subtitle?: string;
  thumbnail?: string | null;
  song: Song;
}

export interface MoodItem {
  type: 'mood';
  id: string;
  title: string;
  params: string;
  color?: string;
  thumbnail?: string | null;
}

export type BrowseItem = SongItem | AlbumItem | ArtistItem | PlaylistItem | MoodItem;

export interface Shelf {
  title: string;
  subtitle?: string;
  items: BrowseItem[];
  layout?: 'cards' | 'rows' | 'moods';
}

export interface SearchSections {
  topResult?: BrowseItem | null;
  songs: Song[];
  albums: AlbumItem[];
  artists: ArtistItem[];
  playlists: PlaylistItem[];
}

export interface AlbumPage {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  year?: string;
  thumbnail?: string | null;
  artists: ArtistRef[];
  songs: Song[];
  durationText?: string;
  trackCountText?: string;
}

export interface ArtistPage {
  id: string;
  name: string;
  description?: string;
  bio?: string;
  thumbnail?: string | null;
  subscribers?: string;
  topSongs: Song[];
  albums: AlbumItem[];
  singles: AlbumItem[];
  related: ArtistItem[];
  playlists: PlaylistItem[];
}

export interface PlaylistPageData {
  id: string;
  title: string;
  description?: string;
  author?: string;
  thumbnail?: string | null;
  songs: Song[];
  isOwn?: boolean;
  isSmart?: boolean;
}

export interface LyricWord {
  startMs: number;
  endMs: number;
  text: string;
}

export interface LyricLine {
  timeMs: number;
  text: string;
  isGap?: boolean;
  words?: LyricWord[];
}

export interface LyricsData {
  source: string;
  synced: boolean;
  wordSynced?: boolean;
  lines: LyricLine[];
  plain: string;
  rawLrc?: string;
}

export interface CanvasArtwork {
  url: string;
  fallbackUrl?: string | null;
  kind: 'hls' | 'mp4';
  source: string;
  title?: string;
  artist?: string;
  album?: string;
}

export interface MusicVideoMatchInfo {
  videoId: string;
  title: string;
  channel?: string;
  durationSec?: number;
}

export type RepeatMode = 'OFF' | 'ALL' | 'ONE';
export type FullPlayerTab = 'UP_NEXT' | 'RELATED' | 'ABOUT';

export type Route =
  | { name: 'home' }
  | { name: 'explore' }
  | { name: 'search'; query: string }
  | { name: 'library' }
  | { name: 'replay' }
  | { name: 'podcasts' }
  | { name: 'local' }
  | { name: 'downloads' }
  | { name: 'album'; id: string; title?: string }
  | { name: 'artist'; id: string; title?: string }
  | { name: 'playlist'; id: string; title?: string }
  | { name: 'mood'; params: string; title: string }
  | { name: 'mix'; id: string; title: string }
  | { name: 'settings'; page?: string }
  | { name: 'about' }
  | { name: 'together' };

export interface PlayedEntry {
  song: Song;
  at: number;
  listenedMs: number;
}

export interface SmartPlaylist {
  id: string;
  title: string;
  description: string;
  rules: {
    source: 'liked' | 'history' | 'all';
    query?: string;
    minDurationSec?: number;
    maxDurationSec?: number;
    limit: number;
    sort: 'recent' | 'plays' | 'title';
  };
  createdAt: number;
}

export interface SavedLook {
  id: string;
  name: string;
  settings: Partial<AppSettings>;
  createdAt: number;
}

export interface StoreData {
  likedSongs: Song[];
  playlists: PlaylistItem[];
  ytmPlaylists?: PlaylistItem[];
  ytmHistorySections?: YtmHistorySection[];
  smartPlaylists: SmartPlaylist[];
  savedAlbums: AlbumItem[];
  savedArtists: ArtistItem[];
  plays: PlayedEntry[];
  recentSearches: string[];
  tags: Record<string, string[]>;
  downloadsMeta: Song[];
  podcastProgress: Record<string, number>;
  customLyrics: Record<string, string>;
  customCovers: Record<string, string>;
  bestParts: Record<string, number>;
  looks: SavedLook[];
  settings: AppSettings | null;
  queue: {
    songs: Song[];
    index: number;
    positionMs: number;
    volume: number;
    shuffle: boolean;
    repeat: RepeatMode;
  };
  blends: { id: string; name: string; songs: Song[]; createdAt: number }[];
}

export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';
export type ColorSource = 'ARTWORK' | 'CUSTOM';
export type ArtworkSwatch = 'VIBRANT' | 'MUTED' | 'DOMINANT';
export type LightStyle = 'SPECTRUM' | 'WHITE';
export type SurfaceTint = 'AUTO' | 'NEUTRAL' | 'ACCENT' | 'CUSTOM';
export type FontChoice =
  | 'PRISM'
  | 'CLEAN'
  | 'GEOMETRIC'
  | 'AIRY'
  | 'ROUNDED'
  | 'SERIF'
  | 'MONO'
  | 'LEGIBLE'
  | 'DYSLEXIC'
  | 'SYSTEM';
export type CoverShape = 'ROUNDED' | 'SQUARE' | 'CIRCLE' | 'SQUIRCLE';
export type ButtonShape = 'PILL' | 'ROUNDED' | 'SQUARE';
export type NavBarStyle = 'FLOATING' | 'DOCKED' | 'MINIMAL';
export type NavLabels = 'ALWAYS' | 'SELECTED' | 'NEVER' | 'WORDS';
export type NavBarSize = 'COMPACT' | 'STANDARD' | 'TALL';
export type MiniPlayerStyle = 'CARD' | 'SLIM' | 'PILL';
export type MiniProgress = 'LINE' | 'FILL' | 'NONE';
export type ScrubberColor = 'SPECTRUM' | 'WHITE' | 'ACCENT' | 'COVER';
export type PlayerLayout = 'DEFAULT' | 'VINYL' | 'CASSETTE' | 'LYRICS' | 'MINIMAL';
export type ScrubberStyle = 'LINE' | 'WAVE' | 'RIBBONS';
export type ScrubberThumb = 'NONE' | 'DOT' | 'LINE' | 'RING';
export type TransportStyle = 'BUTTON' | 'GLYPHS' | 'RINGS';
export type VisualizerStyle = 'OFF' | 'BARS' | 'WAVE' | 'GLOW' | 'RING';
export type BackdropStyle = 'DEFAULT' | 'AURORA' | 'MESH' | 'AMBIENT';
export type LyricsColor = 'WHITE' | 'SPECTRUM' | 'ACCENT' | 'COVER';
export type HomeHeader = 'GREETING' | 'NONE' | 'NOW_PLAYING';

export type DjArc = 'STEADY' | 'BUILD_UP' | 'WIND_DOWN';

export interface AppSettings {
  themeMode: ThemeMode;
  pureBlack: boolean;
  colorSource: ColorSource;
  accent: string;
  accentExact: boolean;
  artworkSwatch: ArtworkSwatch;
  lightStyle: LightStyle;
  spectrumPreset: string;
  spectrumBands: boolean;
  contrast: 0 | 1 | 2;
  surfaceTint: SurfaceTint;
  surfaceTintStrength: number;
  surfaceColor: string;
  backdropStyle: BackdropStyle;
  backdropMotion: boolean;
  glassBlur: number;
  frostStrength: number;

  fontChoice: FontChoice;
  titleFont: FontChoice | '';
  classicType: boolean;
  weightShift: number;
  letterSpacing: number;
  textScale: number;
  titleSize: 'LARGE' | 'MEDIUM' | 'SMALL';
  cornerScale: number;
  density: number;
  songShape: CoverShape;
  albumShape: CoverShape;
  artistShape: CoverShape;
  buttonShape: ButtonShape;
  reduceMotion: boolean;

  navStyle: NavBarStyle;
  navLabels: NavLabels;
  navSize: NavBarSize;
  navMarkShown: boolean;
  miniJoined: boolean;
  miniPlayerStyle: MiniPlayerStyle;
  miniProgress: MiniProgress;
  miniProgressColor: ScrubberColor;
  miniCoverColor: boolean;
  miniLargeCover: boolean;
  miniPrevButton: boolean;
  miniSkipButtons: boolean;
  miniFillStrength: number;

  playerLayout: PlayerLayout;
  tonearm: boolean;
  fullBleedArtwork: boolean;
  animatedCovers: boolean;
  canvasFullWindow: boolean;
  canvasFallbackMotion: boolean;
  videoModeEnabled: boolean;
  scrubberStyle: ScrubberStyle;
  scrubberColor: ScrubberColor;
  scrubberThumb: ScrubberThumb;
  scrubberThickness: number;
  transportStyle: TransportStyle;
  playRing: boolean;
  visualizer: VisualizerStyle;
  visualizerColor: ScrubberColor;
  showTrackLength: boolean;
  titleAlign: 'LEFT' | 'CENTER';
  titleScroll: boolean;
  playerButtons: Array<'LYRICS' | 'QUEUE' | 'LIKE' | 'ADD_TO_PLAYLIST' | 'SHARE' | 'RADIO' | 'SING'>;
  buttonsPill: boolean;
  queueLengths: boolean;
  queueTidy: boolean;
  autoHideControls: boolean;

  lyricsColor: LyricsColor;
  lyricsSize: number;
  lyricsBlur: boolean;
  lyricsAlign: 'LEFT' | 'CENTER';
  lyricsUppercase: boolean;
  lyricsOffsetMs: number;
  lyricsSource: string;
  singVocalRemoval: number;
  singOn: boolean;

  homeHeader: HomeHeader;
  greetingShowName: boolean;
  accountName: string;
  continueLine: boolean;
  speedDialRows: 3 | 5 | 6;
  quickPicksRadio: boolean;
  homeShowTiles: boolean;
  homeShowQuickPicks: boolean;
  homeShowMadeForYou: boolean;
  homeShowRecent: boolean;
  homeShowLiked: boolean;
  homeShowSpeedDial: boolean;
  homeShowReplay: boolean;
  homeCustomizeButton: boolean;
  libraryView: 'GRID' | 'LIST';
  libraryHiddenTabs: string[];

  crossfadeSec: number;
  djMode?: boolean;
  djArc?: DjArc;
  autoRadio: boolean;
  playbackSpeed: number;
  explicitHide: boolean;
  pauseHistory: boolean;
  audioQuality: 'LOW' | 'MEDIUM' | 'HIGH';
  volumeLeveling: boolean;
  spatial: boolean;
  spatialAmount: number;
  eqEnabled: boolean;
  eqPreset: string;
  eqBands: number[];
  eqPreamp: number;
  bassBoost: number;

  coverClickAction: 'NONE' | 'PLAY_PAUSE' | 'LYRICS' | 'FULL_BLEED';
  coverDoubleClickAction: 'LIKE' | 'SEEK_10' | 'PLAY_PAUSE' | 'NONE';
}
