import { AppSettings, CoverShape, FontChoice } from './types';

export const ACCENT_SWATCHES = [
  '#7C5CFF',
  '#FF3B5C',
  '#FF6B35',
  '#FFB627',
  '#2EC27E',
  '#00B4D8',
  '#3A86FF',
  '#E056FD',
  '#FF5D8F',
  '#9BE15D',
  '#B08968',
  '#FFFFFF',
];

export interface SpectrumPreset {
  key: string;
  label: string;
  colors: string[];
}

export const SPECTRUM_PRESETS: SpectrumPreset[] = [
  { key: 'PRISM', label: 'Shivam Prism', colors: ['#FF4D5E', '#FF9F43', '#FFD84D', '#3DDC97', '#36B8FF', '#7C5CFF'] },
  { key: 'SUNSET', label: 'Sunset', colors: ['#D4418E', '#FF5F6D', '#FF9966', '#FFC371'] },
  { key: 'OCEAN', label: 'Ocean', colors: ['#2B59FF', '#2FA8FF', '#2BD9E8', '#7CF5C8'] },
  { key: 'AURORA', label: 'Aurora', colors: ['#3DDC97', '#36E2D2', '#5A8BFF', '#B15CFF'] },
  { key: 'FOREST', label: 'Forest', colors: ['#B8E986', '#5FD38D', '#2BB673', '#1D9A8A'] },
  { key: 'EMBER', label: 'Ember', colors: ['#FF3D3D', '#FF6D00', '#FFAB00', '#FFD54F'] },
  { key: 'CANDY', label: 'Candy', colors: ['#FF7EB3', '#FFB86B', '#7CE0FF', '#B79CFF'] },
  { key: 'NEON', label: 'Neon', colors: ['#FF2E93', '#FFE600', '#00FFA3', '#00D1FF', '#B026FF'] },
  { key: 'ICE', label: 'Ice', colors: ['#E0F7FF', '#9BE3FF', '#5AB8FF', '#8C9EFF'] },
  { key: 'GOLD', label: 'Gold', colors: ['#FFE29F', '#FFC75F', '#E8A33D', '#FFD98E'] },
  { key: 'SILVER', label: 'Silver', colors: ['#F5F5F7', '#B8B8C0', '#8E8E96', '#D6D6DC'] },
  { key: 'CLEAR', label: 'Color-blind safe', colors: ['#F0E442', '#E69F00', '#D55E00', '#CC79A7', '#0072B2', '#56B4E9', '#009E73'] },
  { key: 'COVER', label: 'From the cover', colors: ['#FF4D5E', '#FFD84D', '#3DDC97', '#36B8FF', '#7C5CFF'] },
];

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
export const EQ_PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6, 5, 4, 2.5, 1, 0, 0, 0, 0, 0],
  'Bass Reducer': [-6, -5, -4, -2.5, -1, 0, 0, 0, 0, 0],
  'Treble Boost': [0, 0, 0, 0, 0, 1, 2.5, 4, 5, 6],
  Vocal: [-2, -2, -1, 1, 3, 4, 3.5, 2, 0, -1],
  Pop: [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2],
  Rock: [4.5, 3.5, 2, 0, -1, -1, 1, 2.5, 3.5, 4],
  'Hip-Hop': [5, 4.5, 2, 3, -1, -1, 1, -0.5, 1.5, 2.5],
  Electronic: [4, 3.5, 1, 0, -2, 2, 0.5, 1, 4, 4.5],
  Jazz: [3, 2, 1, 2, -1.5, -1.5, 0, 1, 2, 3],
  Classical: [4, 3, 2.5, 2, -1, -1, 0, 2, 3, 3.5],
  Acoustic: [4, 3.5, 2.5, 1, 2, 1.5, 3, 3.5, 3, 2],
  'Late Night': [-3, -2, -1, 0, 1, 2, 1, 0, -2, -4],
  Loudness: [5, 3, 0, 0, -2, 0, -1, -4, 4, 1],
};

export const FONT_OPTIONS: { value: FontChoice; label: string; css: string }[] = [
  { value: 'PRISM', label: 'Outfit (Shivam)', css: "'Outfit', system-ui, sans-serif" },
  { value: 'CLEAN', label: 'Manrope', css: "'Manrope', system-ui, sans-serif" },
  { value: 'GEOMETRIC', label: 'Plus Jakarta Sans', css: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { value: 'AIRY', label: 'Urbanist', css: "'Urbanist', system-ui, sans-serif" },
  { value: 'ROUNDED', label: 'Nunito', css: "'Nunito', system-ui, sans-serif" },
  { value: 'SERIF', label: 'Fraunces (Serif)', css: "'Fraunces', Georgia, serif" },
  { value: 'MONO', label: 'Geist Mono', css: "'Geist Mono', monospace" },
  { value: 'LEGIBLE', label: 'Atkinson Hyperlegible', css: "'Atkinson Hyperlegible Next', sans-serif" },
  { value: 'DYSLEXIC', label: 'OpenDyslexic', css: "'OpenDyslexic', sans-serif" },
  { value: 'SYSTEM', label: 'System UI', css: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
];

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'DARK',
  pureBlack: false,
  colorSource: 'ARTWORK',
  accent: '#7C5CFF',
  accentExact: false,
  artworkSwatch: 'VIBRANT',
  lightStyle: 'SPECTRUM',
  spectrumPreset: 'PRISM',
  spectrumBands: false,
  contrast: 0,
  surfaceTint: 'AUTO',
  surfaceTintStrength: 1,
  surfaceColor: '#7C5CFF',
  backdropStyle: 'AURORA',
  backdropMotion: true,
  glassBlur: 22,
  frostStrength: 0.34,

  fontChoice: 'PRISM',
  titleFont: '',
  classicType: false,
  weightShift: 0,
  letterSpacing: 0,
  textScale: 1,
  titleSize: 'LARGE',
  cornerScale: 1,
  density: 1,
  songShape: 'ROUNDED',
  albumShape: 'ROUNDED',
  artistShape: 'CIRCLE',
  buttonShape: 'PILL',
  reduceMotion: false,

  navStyle: 'DOCKED',
  navLabels: 'ALWAYS',
  navSize: 'STANDARD',
  navMarkShown: true,
  miniJoined: false,
  miniPlayerStyle: 'CARD',
  miniProgress: 'LINE',
  miniProgressColor: 'SPECTRUM',
  miniCoverColor: false,
  miniLargeCover: false,
  miniPrevButton: true,
  miniSkipButtons: true,
  miniFillStrength: 0.22,

  playerLayout: 'DEFAULT',
  tonearm: true,
  fullBleedArtwork: false,
  animatedCovers: true,
  canvasFullWindow: false,
  canvasFallbackMotion: true,
  videoModeEnabled: true,
  scrubberStyle: 'LINE',
  scrubberColor: 'SPECTRUM',
  scrubberThumb: 'DOT',
  scrubberThickness: 1,
  transportStyle: 'BUTTON',
  playRing: true,
  visualizer: 'OFF',
  visualizerColor: 'SPECTRUM',
  showTrackLength: true,
  titleAlign: 'LEFT',
  titleScroll: false,
  playerButtons: ['LYRICS', 'QUEUE', 'LIKE', 'ADD_TO_PLAYLIST', 'SHARE', 'RADIO', 'SING'],
  buttonsPill: true,
  queueLengths: true,
  queueTidy: false,
  autoHideControls: false,

  lyricsColor: 'WHITE',
  lyricsSize: 1,
  lyricsBlur: true,
  lyricsAlign: 'LEFT',
  lyricsUppercase: false,
  lyricsOffsetMs: 0,
  lyricsSource: '',
  singVocalRemoval: 0.85,
  singOn: false,

  homeHeader: 'GREETING',
  greetingShowName: true,
  accountName: 'Shivam',
  continueLine: true,
  speedDialRows: 3,
  quickPicksRadio: false,
  homeShowTiles: true,
  homeShowQuickPicks: true,
  homeShowMadeForYou: true,
  homeShowRecent: true,
  homeShowLiked: true,
  homeShowSpeedDial: true,
  homeShowReplay: true,
  homeCustomizeButton: true,
  libraryView: 'GRID',
  libraryHiddenTabs: [],

  crossfadeSec: 0,
  djMode: false,
  djArc: 'STEADY',
  autoRadio: true,
  playbackSpeed: 1,
  explicitHide: false,
  pauseHistory: false,
  audioQuality: 'HIGH',
  volumeLeveling: false,
  spatial: false,
  spatialAmount: 0.5,
  eqEnabled: false,
  eqPreset: 'Flat',
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  eqPreamp: 0,
  bassBoost: 0,

  coverClickAction: 'PLAY_PAUSE',
  coverDoubleClickAction: 'LIKE',
};

export const BUILTIN_LOOKS: { id: string; name: string; desc: string; swatch: string[]; settings: Partial<AppSettings> }[] = [
  {
    id: 'look-shivam',
    name: 'Shivam Aura',
    desc: 'Prism spectrum light with dark glass & Outfit',
    swatch: ['#7C5CFF', '#FF4D5E', '#36B8FF'],
    settings: { themeMode: 'DARK', pureBlack: false, colorSource: 'ARTWORK', lightStyle: 'SPECTRUM', spectrumPreset: 'PRISM', fontChoice: 'PRISM', navStyle: 'DOCKED', miniPlayerStyle: 'CARD', playerLayout: 'DEFAULT', backdropStyle: 'AURORA', cornerScale: 1 },
  },
  {
    id: 'look-oled',
    name: 'Midnight OLED',
    desc: 'Pure black surfaces, crisp white light & floating pill bar',
    swatch: ['#000000', '#FFFFFF', '#7E7E86'],
    settings: { themeMode: 'DARK', pureBlack: true, colorSource: 'CUSTOM', accent: '#FFFFFF', lightStyle: 'WHITE', backdropStyle: 'DEFAULT', navStyle: 'FLOATING', miniPlayerStyle: 'PILL', miniJoined: false, playRing: false },
  },
  {
    id: 'look-vinyl',
    name: 'Retro Vinyl',
    desc: 'Warm gold serif vibe with spinning turntable & tonearm',
    swatch: ['#FFB627', '#E8A33D', '#2A2118'],
    settings: { themeMode: 'DARK', pureBlack: false, colorSource: 'CUSTOM', accent: '#FFB627', spectrumPreset: 'GOLD', fontChoice: 'SERIF', playerLayout: 'VINYL', tonearm: true, visualizer: 'GLOW', backdropStyle: 'AMBIENT' },
  },
  {
    id: 'look-sunset',
    name: 'Sunset Glass',
    desc: 'Coral & magenta gradients, floating sidebar & wave bars',
    swatch: ['#D4418E', '#FF5F6D', '#FFC371'],
    settings: { themeMode: 'DARK', pureBlack: false, colorSource: 'CUSTOM', accent: '#FF5F6D', spectrumPreset: 'SUNSET', navStyle: 'FLOATING', miniPlayerStyle: 'SLIM', scrubberStyle: 'WAVE', visualizer: 'WAVE', backdropStyle: 'MESH', cornerScale: 1.25 },
  },
  {
    id: 'look-paper',
    name: 'Frost Paper',
    desc: 'Airy daylight theme with crisp ink & subtle shadows',
    swatch: ['#F8F9FC', '#3A86FF', '#141418'],
    settings: { themeMode: 'LIGHT', pureBlack: false, colorSource: 'CUSTOM', accent: '#3A86FF', spectrumPreset: 'OCEAN', fontChoice: 'CLEAN', navStyle: 'DOCKED', miniJoined: true, miniPlayerStyle: 'CARD', backdropStyle: 'DEFAULT' },
  },
  {
    id: 'look-emerald',
    name: 'Emerald Aura',
    desc: 'Northern aurora glow with soft corners & pill controls',
    swatch: ['#3DDC97', '#36E2D2', '#5A8BFF'],
    settings: { themeMode: 'DARK', pureBlack: false, colorSource: 'CUSTOM', accent: '#3DDC97', spectrumPreset: 'AURORA', fontChoice: 'AIRY', navStyle: 'FLOATING', miniPlayerStyle: 'PILL', miniCoverColor: true, visualizer: 'RING', backdropStyle: 'AURORA' },
  },
  {
    id: 'look-arcade',
    name: 'Neon Cassette',
    desc: 'Synthwave neon spectrum & dual-reel cassette deck',
    swatch: ['#FF2E93', '#00FFA3', '#B026FF'],
    settings: { themeMode: 'DARK', pureBlack: true, colorSource: 'CUSTOM', accent: '#FF2E93', spectrumPreset: 'NEON', fontChoice: 'MONO', playerLayout: 'CASSETTE', scrubberStyle: 'RIBBONS', visualizer: 'BARS', cornerScale: 0.7 },
  },
];

// Color math ported from ColorMath.kt / Theme.kt / Spectrum.kt
function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#7C5CFF').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [((h * 60) + 360) % 360, Math.min(1, Math.max(0, s)), Math.min(1, Math.max(0, l))];
}

function hsl(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.min(1, Math.max(0, s));
  const ll = Math.min(1, Math.max(0, l));
  return `hsl(${hh.toFixed(1)}, ${(ss * 100).toFixed(1)}%, ${(ll * 100).toFixed(1)}%)`;
}

export function coverBorderRadius(shape: CoverShape, basePx: number, scale: number): string {
  if (shape === 'CIRCLE') return '50%';
  if (shape === 'SQUARE') return `${Math.max(2, basePx * 0.25)}px`;
  if (shape === 'SQUIRCLE') return `${Math.round(basePx * 1.45 * scale)}px`;
  return `${Math.round(basePx * scale)}px`;
}

export function fontFamilyCss(choice: FontChoice): string {
  return FONT_OPTIONS.find((f) => f.value === choice)?.css || FONT_OPTIONS[0].css;
}

export function getSpectrumColors(settings: AppSettings, coverColors: string[]): string[] {
  if (settings.lightStyle === 'WHITE') {
    return settings.themeMode === 'LIGHT' ? ['#141418', '#55555D', '#141418'] : ['#FFFFFF', '#E6E6EC', '#B8B8C2'];
  }
  if (settings.spectrumPreset === 'COVER' && coverColors.length >= 2) return coverColors;
  return SPECTRUM_PRESETS.find((p) => p.key === settings.spectrumPreset)?.colors || SPECTRUM_PRESETS[0].colors;
}

function gradientStops(colors: string[], banded: boolean): string {
  if (!banded || colors.length < 2) return colors.join(', ');
  const step = 100 / colors.length;
  return colors.map((c, i) => `${c} ${(i * step).toFixed(1)}%, ${c} ${((i + 1) * step).toFixed(1)}%`).join(', ');
}

export function buildThemeVars(
  settings: AppSettings,
  systemDark: boolean,
  artworkColor: string | null,
  coverPalette: string[],
): Record<string, string> {
  const dark = settings.themeMode === 'DARK' || (settings.themeMode === 'SYSTEM' && systemDark);
  const pureBlack = dark && settings.pureBlack;
  const seedHex = settings.colorSource === 'ARTWORK' && artworkColor ? artworkColor : settings.accent;
  const [r, g, b] = hexToRgb(seedHex);
  const [rawH, rawS, rawL] = rgbToHsl(r, g, b);
  const isNeutral = rawS < 0.08 || rawL > 0.96 || rawL < 0.04;

  const tintHue =
    settings.surfaceTint === 'CUSTOM'
      ? rgbToHsl(...hexToRgb(settings.surfaceColor))[0]
      : settings.surfaceTint === 'NEUTRAL'
        ? 0
        : rawH;
  const tintK =
    settings.surfaceTint === 'NEUTRAL' || settings.lightStyle === 'WHITE'
      ? 0
      : settings.surfaceTint === 'AUTO'
        ? 1
        : settings.surfaceTintStrength;

  const n = 0.1 * tintK;
  const s = isNeutral ? 0 : Math.min(0.92, Math.max(0.3, rawS));
  const inkAlpha = settings.contrast === 2 ? 0.86 : settings.contrast === 1 ? 0.74 : 0.62;
  const lineAlpha = settings.contrast === 2 ? 0.2 : settings.contrast === 1 ? 0.13 : 0.09;

  const bg = dark ? (pureBlack ? '#000000' : hsl(tintHue, n * 1.4, 0.055)) : hsl(tintHue, 0.3 * tintK, 0.985);
  const surface = bg;
  const onBg = dark ? hsl(tintHue, Math.min(n, 0.08), 0.94) : hsl(tintHue, Math.min(n, 0.08), 0.1);
  const onSurfaceVariant = dark
    ? `hsla(${tintHue.toFixed(1)}, ${(Math.min(n, 0.08) * 100).toFixed(1)}%, 90%, ${inkAlpha})`
    : hsl(tintHue, Math.min(n, 0.08), 0.34);

  const primary = isNeutral
    ? dark ? '#FFFFFF' : '#1E1E22'
    : settings.accentExact && settings.colorSource === 'CUSTOM'
      ? seedHex
      : dark ? hsl(rawH, s, 0.74) : hsl(rawH, s, 0.42);
  const onPrimary = isNeutral ? (dark ? '#111114' : '#FFFFFF') : dark ? hsl(rawH, s, 0.12) : '#FFFFFF';
  const tertiary = isNeutral ? (dark ? '#B0B0BA' : '#55555D') : dark ? hsl(rawH + 45, s * 0.6, 0.76) : hsl(rawH + 45, s * 0.6, 0.4);

  const scLowest = dark ? (pureBlack ? '#000000' : hsl(tintHue, n * 1.4, 0.04)) : '#FFFFFF';
  const scLow = dark ? hsl(tintHue, n * 1.4, pureBlack ? 0.05 : 0.085) : hsl(tintHue, 0.3 * tintK, 0.965);
  const sc = dark ? hsl(tintHue, n * 1.4, pureBlack ? 0.07 : 0.105) : hsl(tintHue, 0.28 * tintK, 0.95);
  const scHigh = dark ? hsl(tintHue, n * 1.4, pureBlack ? 0.1 : 0.135) : hsl(tintHue, 0.25 * tintK, 0.93);
  const scHighest = dark ? hsl(tintHue, n * 1.4, pureBlack ? 0.13 : 0.165) : hsl(tintHue, 0.22 * tintK, 0.905);

  const fpBg = pureBlack ? '#000000' : hsl(rawH, isNeutral ? 0 : s * 0.35, 0.075);
  const fpWarm = hsl(rawH, isNeutral ? 0 : s * 0.85, 0.28);
  const fpCool = hsl(rawH + 40, isNeutral ? 0 : s * 0.6, 0.2);

  const specColors = getSpectrumColors(settings, coverPalette);
  const specDarkColors = settings.lightStyle === 'WHITE' ? ['#FFFFFF', '#E6E6EC'] : specColors;
  const stops = gradientStops(specColors, settings.spectrumBands);
  const stopsDark = gradientStops(specDarkColors, settings.spectrumBands);

  const bodyFont = fontFamilyCss(settings.fontChoice);
  const titleFont = settings.titleFont ? fontFamilyCss(settings.titleFont) : bodyFont;
  const btnRadius = settings.buttonShape === 'PILL' ? '999px' : settings.buttonShape === 'ROUNDED' ? `${Math.round(12 * settings.cornerScale)}px` : '4px';
  const pageTitleSize = settings.titleSize === 'SMALL' ? '22px' : settings.titleSize === 'MEDIUM' ? '28px' : '36px';

  return {
    '--bg': bg,
    '--surface': surface,
    '--on-bg': onBg,
    '--on-surface': onBg,
    '--on-surface-variant': onSurfaceVariant,
    '--primary': primary,
    '--on-primary': onPrimary,
    '--tertiary': tertiary,
    '--surface-container-lowest': scLowest,
    '--surface-container-low': scLow,
    '--surface-container': sc,
    '--surface-container-high': scHigh,
    '--surface-container-highest': scHighest,
    '--inverse-surface': dark ? hsl(tintHue, 0.06, 0.92) : hsl(tintHue, 0.06, 0.16),
    '--inverse-on-surface': dark ? hsl(tintHue, 0.06, 0.12) : hsl(tintHue, 0.06, 0.95),
    '--outline-variant': dark ? `rgba(255,255,255,${(lineAlpha * 1.6).toFixed(2)})` : `rgba(0,0,0,${(lineAlpha * 1.5).toFixed(2)})`,

    '--window-grad-start': dark ? sc : scHigh,
    '--window-grad-mid': bg,
    '--window-grad-end': pureBlack ? '#000000' : scLow,
    '--title-bar-text': onSurfaceVariant,
    '--sidebar-border': dark ? `rgba(255,255,255,${lineAlpha})` : `rgba(0,0,0,${(lineAlpha * 0.85).toFixed(3)})`,
    '--search-field-bg': dark ? scHigh : 'rgba(255,255,255,0.78)',
    '--search-placeholder': onSurfaceVariant,
    '--keycap-border': dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)',
    '--keycap-text': dark ? 'rgba(255,255,255,0.44)' : 'rgba(0,0,0,0.45)',
    '--nav-active-bg': dark ? scHighest : '#FFFFFF',
    '--nav-text': dark ? 'rgba(255,255,255,0.76)' : 'rgba(0,0,0,0.74)',
    '--nav-active-text': onBg,
    '--tile-surface': dark ? `color-mix(in srgb, ${scHigh} 82%, transparent)` : 'rgba(255,255,255,0.78)',
    '--player-bar-bg': dark ? `color-mix(in srgb, ${scLow} 88%, transparent)` : 'rgba(255,255,255,0.86)',
    '--player-bar-border': dark ? `rgba(255,255,255,${lineAlpha})` : `rgba(0,0,0,${(lineAlpha * 0.85).toFixed(3)})`,
    '--play-btn-bg': primary,
    '--play-btn-icon': onPrimary,
    '--track-unfilled': dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)',
    '--volume-filled': onSurfaceVariant,
    '--chip-border': dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.15)',
    '--chip-active-bg': onBg,
    '--chip-active-text': bg,
    '--like-active': dark ? '#FF5C72' : '#E0475B',

    '--spectrum-horiz': `linear-gradient(90deg, ${stops})`,
    '--spectrum-vert': `linear-gradient(180deg, ${stops})`,
    '--spectrum-horiz-dark': `linear-gradient(90deg, ${stopsDark})`,
    '--spectrum-0': specColors[0] || '#FF4D5E',
    '--spectrum-3': specColors[Math.min(3, specColors.length - 1)] || '#3DDC97',
    '--spectrum-4': specColors[Math.min(4, specColors.length - 1)] || '#36B8FF',
    '--spectrum-5': specColors[specColors.length - 1] || '#7C5CFF',
    '--spectrum-mid': specColors[Math.floor(specColors.length / 2)] || primary,

    '--fp-bg': fpBg,
    '--fp-glow-warm': fpWarm,
    '--fp-glow-cool': fpCool,

    '--font-body': bodyFont,
    '--font-title': titleFont,
    '--weight-shift': String(settings.weightShift),
    '--title-weight-base': settings.classicType ? '800' : '200',
    '--page-title-weight': settings.classicType ? '800' : '200',
    '--heading-weight-base': settings.classicType ? '700' : '300',
    '--page-title-size': pageTitleSize,
    '--tracking': `${settings.letterSpacing}em`,
    '--text-scale': String(settings.textScale),
    '--corner-scale': String(settings.cornerScale),
    '--density': String(settings.density),
    '--btn-radius': btnRadius,
    '--glass-blur': `${settings.glassBlur}px`,
    '--frost-opacity': String(settings.frostStrength),
    '--nav-pad': settings.navSize === 'COMPACT' ? '6px' : settings.navSize === 'TALL' ? '11.5px' : '8.5px',
  };
}

// Extract dominant + vibrant palette from an image URL via our CORS-safe proxy
const colorCache = new Map<string, { primary: string; palette: string[] }>();

export async function extractArtworkColors(
  url: string,
  mode: 'VIBRANT' | 'MUTED' | 'DOMINANT' = 'VIBRANT',
): Promise<{ primary: string; palette: string[] } | null> {
  if (!url) return null;
  const key = `${url}::${mode}`;
  if (colorCache.has(key)) return colorCache.get(key)!;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const proxied = url.startsWith('/') || url.startsWith('blob:') || url.startsWith('data:')
      ? url
      : `/api/img?url=${encodeURIComponent(url)}`;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('img fail'));
      img.src = proxied;
    });
    const canvas = document.createElement('canvas');
    const size = 48;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    const buckets = new Map<string, { r: number; g: number; b: number; count: number; sat: number; lum: number }>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const br = Math.round(r / 24) * 24;
      const bg = Math.round(g / 24) * 24;
      const bb = Math.round(b / 24) * 24;
      const k = `${br},${bg},${bb}`;
      const [, sat, lum] = rgbToHsl(r, g, b);
      const existing = buckets.get(k);
      if (existing) {
        existing.count++;
        existing.r += r; existing.g += g; existing.b += b;
      } else {
        buckets.set(k, { r, g, b, count: 1, sat, lum });
      }
    }
    const list = Array.from(buckets.values()).map((b) => {
      const r = Math.round(b.r / b.count);
      const g = Math.round(b.g / b.count);
      const bl = Math.round(b.b / b.count);
      const [h, sat, lum] = rgbToHsl(r, g, bl);
      return {
        hex: `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`,
        h, sat, lum, count: b.count,
      };
    });
    if (!list.length) return null;

    const total = list.reduce((a, b) => a + b.count, 0);
    const eligible = list.filter((c) => c.count >= total * 0.015 && c.lum > 0.1 && c.lum < 0.9);
    const pool = eligible.length ? eligible : list;

    let best = pool[0];
    if (mode === 'VIBRANT') {
      best = [...pool].sort((a, b) => (b.sat * 1.8 + Math.sqrt(b.count / total)) - (a.sat * 1.8 + Math.sqrt(a.count / total)))[0];
    } else if (mode === 'MUTED') {
      best = [...pool].sort((a, b) => Math.abs(a.sat - 0.32) - Math.abs(b.sat - 0.32))[0];
    } else {
      best = [...pool].sort((a, b) => b.count - a.count)[0];
    }

    const palette: string[] = [];
    for (const c of [...pool].sort((a, b) => b.sat * b.count - a.sat * a.count)) {
      if (c.sat < 0.15) continue;
      if (palette.length >= 5) break;
      const distinct = palette.every((p) => {
        const [ph] = rgbToHsl(...hexToRgb(p));
        const dh = Math.abs(((ph - c.h + 540) % 360) - 180);
        return dh > 28;
      });
      if (distinct) palette.push(c.hex);
    }

    const result = { primary: best.hex, palette: palette.length >= 2 ? palette : [best.hex, '#7C5CFF'] };
    colorCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

// Look Code export / import (just like Prism!)
export function encodeLookCode(settings: AppSettings): string {
  const subset = {
    themeMode: settings.themeMode,
    pureBlack: settings.pureBlack,
    colorSource: settings.colorSource,
    accent: settings.accent,
    accentExact: settings.accentExact,
    lightStyle: settings.lightStyle,
    spectrumPreset: settings.spectrumPreset,
    spectrumBands: settings.spectrumBands,
    surfaceTint: settings.surfaceTint,
    backdropStyle: settings.backdropStyle,
    fontChoice: settings.fontChoice,
    classicType: settings.classicType,
    cornerScale: settings.cornerScale,
    songShape: settings.songShape,
    albumShape: settings.albumShape,
    artistShape: settings.artistShape,
    buttonShape: settings.buttonShape,
    navStyle: settings.navStyle,
    miniPlayerStyle: settings.miniPlayerStyle,
    miniJoined: settings.miniJoined,
    miniProgress: settings.miniProgress,
    playerLayout: settings.playerLayout,
    tonearm: settings.tonearm,
    scrubberStyle: settings.scrubberStyle,
    visualizer: settings.visualizer,
    lyricsColor: settings.lyricsColor,
  };
  return 'SHIVAM-' + btoa(unescape(encodeURIComponent(JSON.stringify(subset))));
}

export function decodeLookCode(code: string): Partial<AppSettings> | null {
  try {
    const clean = code.trim().replace(/^SHIVAM-|^PRISM-/i, '');
    const parsed = JSON.parse(decodeURIComponent(escape(atob(clean))));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}
