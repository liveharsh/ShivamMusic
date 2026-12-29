import React, { useState } from 'react';
import {
  AppSettings,
  CanvasArtwork,
  PlaylistItem,
  RepeatMode,
  Route,
  Song,
  YtmAccountInfo,
} from '../lib/types';
import { ACCENT_SWATCHES, SPECTRUM_PRESETS, coverBorderRadius, encodeLookCode, decodeLookCode } from '../lib/theme';
import { formatTime } from '../lib/api';
import { PrismIcon, ShivamLogo } from '../lib/icons';
import { CoverArt } from './CoverArt';
import { AnimatedCover } from './AnimatedCover';

// ---------------- TITLE BAR ----------------
interface TitleBarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleMiniPlayer: () => void;
  onOpenAmbient: () => void;
  onGoHome: () => void;
  onToast: (msg: string) => void;
}

export const DesktopTitleBar: React.FC<TitleBarProps> = ({
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  settings,
  onUpdateSettings,
  onToggleMiniPlayer,
  onOpenAmbient,
  onGoHome,
  onToast,
}) => {
  const [themeOpen, setThemeOpen] = useState(false);
  const [lookInput, setLookInput] = useState('');
  const isDark = settings.themeMode !== 'LIGHT';

  return (
    <header className="title-bar">
      <button className="title-bar-brand" onClick={onGoHome} title="Shivam Music Home">
        <ShivamLogo size={17} />
        <span className="t-label-md" style={{ letterSpacing: '0.01em' }}>Shivam Music</span>
      </button>
      <span className="title-badge">WEB DESKTOP</span>

      <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginLeft: 8 }}>
        <button className="title-icon-btn" disabled={!canGoBack} onClick={onBack} title="Back">
          <PrismIcon name="ArrowBack" size={15} />
        </button>
        <button className="title-icon-btn" disabled={!canGoForward} onClick={onForward} title="Forward">
          <PrismIcon name="ArrowForward" size={15} />
        </button>
      </div>

      <div style={{ flex: 1 }} />

      <button className="title-icon-btn" onClick={onOpenAmbient} title="Ambient / Desk Screen (A)">
        <PrismIcon name="Sparkle" size={15} />
      </button>
      <button className="title-icon-btn" onClick={onToggleMiniPlayer} title="Mini Player">
        <PrismIcon name="PictureInPicture" size={15} />
      </button>

      <div style={{ position: 'relative' }}>
        <button
          className="title-icon-btn"
          onClick={() => setThemeOpen((v) => !v)}
          title="Quick Theme & Look"
        >
          <PrismIcon name={isDark ? 'Sun' : 'Moon'} size={15} />
        </button>
        {themeOpen && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 115 }} onClick={() => setThemeOpen(false)} />
            <div className="dropdown-menu" style={{ top: 34, right: 0, width: 272, padding: 12 }}>
              <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', marginBottom: 8, textTransform: 'uppercase' }}>
                Theme Mode
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 12 }}>
                {(['DARK', 'LIGHT', 'SYSTEM'] as const).map((m) => (
                  <button
                    key={m}
                    className={`pill-chip ${settings.themeMode === m ? 'active' : ''}`}
                    style={{ justifyContent: 'center', fontSize: 11.5, padding: '5px 8px' }}
                    onClick={() => onUpdateSettings({ themeMode: m })}
                  >
                    {m[0] + m.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>

              <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', marginBottom: 8, textTransform: 'uppercase' }}>
                Accent Color
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                <button
                  className={`pill-chip ${settings.colorSource === 'ARTWORK' ? 'active' : ''}`}
                  style={{ fontSize: 11, padding: '4px 9px' }}
                  onClick={() => onUpdateSettings({ colorSource: 'ARTWORK' })}
                >
                  Cover
                </button>
                {ACCENT_SWATCHES.slice(0, 10).map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdateSettings({ colorSource: 'CUSTOM', accent: hex })}
                    title={hex}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: hex,
                      border: settings.colorSource === 'CUSTOM' && settings.accent === hex ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                      boxShadow: settings.colorSource === 'CUSTOM' && settings.accent === hex ? '0 0 0 2px var(--primary)' : 'none',
                    }}
                  />
                ))}
              </div>

              <div className="t-label-sm" style={{ color: 'var(--on-surface-variant)', marginBottom: 6, textTransform: 'uppercase' }}>
                Spectrum Light
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
                {SPECTRUM_PRESETS.slice(0, 6).map((p) => (
                  <button
                    key={p.key}
                    className={`pill-chip ${settings.spectrumPreset === p.key && settings.lightStyle === 'SPECTRUM' ? 'active' : ''}`}
                    style={{ fontSize: 10.5, padding: '3px 8px' }}
                    onClick={() => onUpdateSettings({ lightStyle: 'SPECTRUM', spectrumPreset: p.key })}
                  >
                    {p.label.replace('Shivam ', '')}
                  </button>
                ))}
                <button
                  className={`pill-chip ${settings.lightStyle === 'WHITE' ? 'active' : ''}`}
                  style={{ fontSize: 10.5, padding: '3px 8px' }}
                  onClick={() => onUpdateSettings({ lightStyle: 'WHITE' })}
                >
                  White
                </button>
              </div>

              <div className="menu-sep" style={{ margin: '8px 0' }} />
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={lookInput}
                  onChange={(e) => setLookInput(e.target.value)}
                  placeholder="Paste Look code..."
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 8px',
                    borderRadius: 8,
                    border: '1px solid var(--chip-border)',
                    background: 'var(--search-field-bg)',
                    color: 'var(--on-surface)',
                    fontSize: 11.5,
                    outline: 'none',
                  }}
                />
                <button
                  className="btn-secondary"
                  style={{ padding: '5px 10px', fontSize: 11.5 }}
                  onClick={() => {
                    const parsed = decodeLookCode(lookInput);
                    if (parsed) {
                      onUpdateSettings(parsed);
                      setLookInput('');
                      onToast('Look applied!');
                    } else {
                      const code = encodeLookCode(settings);
                      navigator.clipboard?.writeText(code).catch(() => {});
                      onToast('Look code copied to clipboard!');
                    }
                  }}
                >
                  {lookInput.trim() ? 'Apply' : 'Copy'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
};

// ---------------- SIDEBAR ----------------
interface SidebarProps {
  route: Route;
  searchQuery: string;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onNavigate: (r: Route) => void;
  playlists: PlaylistItem[];
  likedCount: number;
  settings: AppSettings;
  forceRail: boolean;
  onNewPlaylist: () => void;
  account: YtmAccountInfo;
  onOpenSignIn: () => void;
}

const NAV_ITEMS: { key: string; label: string; icon: string; route: Route }[] = [
  { key: 'home', label: 'Home', icon: 'Home', route: { name: 'home' } },
  { key: 'explore', label: 'Explore', icon: 'Compass', route: { name: 'explore' } },
  { key: 'library', label: 'Library', icon: 'Library', route: { name: 'library' } },
  { key: 'liked', label: 'Liked Songs', icon: 'Heart', route: { name: 'playlist', id: 'LM', title: 'Liked Songs' } },
  { key: 'replay', label: 'Replay', icon: 'Replay', route: { name: 'replay' } },
  { key: 'podcasts', label: 'Podcasts', icon: 'Podcasts', route: { name: 'podcasts' } },
  { key: 'local', label: 'Local Files', icon: 'Folder', route: { name: 'local' } },
  { key: 'downloads', label: 'Downloads', icon: 'Download', route: { name: 'downloads' } },
  { key: 'together', label: 'Listen Together', icon: 'Groups', route: { name: 'together' } },
];

export const DesktopSidebar: React.FC<SidebarProps> = ({
  route,
  searchQuery,
  searchInputRef,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
  playlists,
  settings,
  forceRail,
  onNewPlaylist,
  account,
  onOpenSignIn,
}) => {
  const isRail = forceRail || settings.navStyle === 'MINIMAL' || settings.navLabels === 'NEVER' || settings.navLabels === 'SELECTED';
  const isFloating = settings.navStyle !== 'DOCKED' && !settings.miniJoined;
  const isMinimal = settings.navStyle === 'MINIMAL';
  const docked = settings.navStyle === 'DOCKED';

  const fullWidth = settings.navSize === 'COMPACT' ? 204 : settings.navSize === 'TALL' ? 260 : 232;
  const railWidth = settings.navSize === 'COMPACT' ? 64 : settings.navSize === 'TALL' ? 84 : 72;
  const width = isRail ? railWidth + (isFloating ? 16 : 0) : fullWidth + (isFloating ? 16 : 0);

  const isSelected = (key: string) => {
    if (key === 'home') return route.name === 'home';
    if (key === 'explore') return route.name === 'explore' || route.name === 'search' || route.name === 'mood';
    if (key === 'library') return route.name === 'library';
    if (key === 'liked') return route.name === 'playlist' && route.id === 'LM';
    return route.name === key;
  };

  return (
    <aside className={`sidebar-outer ${isFloating ? 'floating' : ''}`} style={{ width }}>
      <div
        className={`sidebar-panel ${isMinimal ? 'minimal' : isFloating ? 'floating' : 'docked'} ${settings.miniJoined ? 'joined' : ''}`}
        style={{
          background: settings.miniJoined
            ? 'var(--player-bar-bg)'
            : isFloating
              ? 'color-mix(in srgb, var(--surface-container-high) 76%, transparent)'
              : 'color-mix(in srgb, var(--surface-container-low) 55%, transparent)',
        }}
      >
        <div className={`sidebar-scroll ${isRail ? 'rail' : ''}`}>
          {/* Search box */}
          {isRail ? (
            <button
              className="nav-item rail"
              title="Search (Ctrl+K)"
              onClick={() => onNavigate({ name: 'search', query: searchQuery })}
              style={{
                background: 'var(--search-field-bg)',
                border: '1px solid var(--sidebar-border)',
                borderRadius: 999,
                width: 42,
                height: 42,
                padding: 0,
                marginBottom: 8,
              }}
            >
              <PrismIcon name="Search" size={17} />
            </button>
          ) : (
            <form
              className="sidebar-search"
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit(searchQuery);
              }}
            >
              <PrismIcon name="Search" size={16} style={{ color: 'var(--search-placeholder)' }} />
              <input
                ref={searchInputRef}
                value={searchQuery}
                placeholder="Search"
                onChange={(e) => {
                  const val = e.target.value;
                  onSearchChange(val);
                  if (val.trim() && route.name !== 'search') {
                    onNavigate({ name: 'search', query: val });
                  }
                }}
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    searchInputRef.current?.focus();
                  }}
                  style={{ color: 'var(--search-placeholder)', display: 'flex' }}
                >
                  <PrismIcon name="Close" size={14} />
                </button>
              ) : (
                <span className="keycap">Ctrl K</span>
              )}
            </form>
          )}

          {/* Nav items */}
          {NAV_ITEMS.map((item) => {
            const active = isSelected(item.key);
            const showLabel = isRail
              ? settings.navLabels === 'SELECTED' && active && !isMinimal
              : true;
            const showIcon = isRail ? true : settings.navLabels !== 'WORDS';
            return (
              <button
                key={item.key}
                title={item.label}
                onClick={() => onNavigate(item.route)}
                className={[
                  'nav-item',
                  isMinimal ? 'minimal-pill' : isRail ? 'rail' : '',
                  active ? 'active' : '',
                  active && !isMinimal ? (docked ? 'flat' : 'lifted') : '',
                  active && settings.navMarkShown && !isMinimal ? 'marked' : '',
                ].join(' ')}
              >
                {showIcon && <PrismIcon name={item.icon} size={18} filled={active && item.key !== 'explore'} />}
                {showLabel && (
                  <span
                    className="ellipsis"
                    style={isRail ? { fontSize: 10, fontWeight: 600 } : undefined}
                  >
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}

          {/* Playlists section */}
          {!isRail ? (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 10px 6px',
                }}
              >
                <span className="t-label-sm" style={{ color: 'var(--keycap-text)', textTransform: 'uppercase' }}>
                  Playlists
                </span>
                <button
                  onClick={onNewPlaylist}
                  title="New playlist"
                  style={{ color: 'var(--on-surface-variant)', display: 'flex', padding: 2, borderRadius: 6 }}
                >
                  <PrismIcon name="Add" size={15} />
                </button>
              </div>
              {playlists.map((pl) => {
                const active = route.name === 'playlist' && route.id === pl.id;
                return (
                  <button
                    key={pl.id}
                    className={`sidebar-playlist-row ${active ? 'active' : ''}`}
                    onClick={() => onNavigate({ name: 'playlist', id: pl.id, title: pl.title })}
                  >
                    <CoverArt
                      src={pl.thumbnail || pl.songs?.[0]?.thumbnail}
                      seed={pl.id}
                      size={30}
                      radius={coverBorderRadius(settings.albumShape, 7, settings.cornerScale)}
                      icon="QueueMusic"
                      hiRes={120}
                    />
                    <span className="t-body-md ellipsis">{pl.title}</span>
                  </button>
                );
              })}
            </>
          ) : (
            playlists.slice(0, 6).map((pl) => (
              <button
                key={pl.id}
                title={pl.title}
                onClick={() => onNavigate({ name: 'playlist', id: pl.id, title: pl.title })}
                style={{ marginTop: 4, borderRadius: 10, padding: 3 }}
              >
                <CoverArt
                  src={pl.thumbnail || pl.songs?.[0]?.thumbnail}
                  seed={pl.id}
                  size={34}
                  radius={coverBorderRadius(settings.albumShape, 8, settings.cornerScale)}
                  icon="QueueMusic"
                  hiRes={120}
                />
              </button>
            ))
          )}
        </div>

        {/* Footer: Account, Settings, About */}
        <div className={`sidebar-foot ${isRail ? 'rail' : ''}`}>
          <button
            className={`nav-item ${isMinimal ? 'minimal-pill' : isRail ? 'rail' : ''}`}
            title={account.signedIn ? `${account.name} (YouTube Music)` : 'Sign in to YouTube Music'}
            onClick={onOpenSignIn}
          >
            {account.signedIn && account.avatar ? (
              <img
                src={account.avatar}
                alt={account.name}
                referrerPolicy="no-referrer"
                style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
              />
            ) : (
              <PrismIcon name="Person" size={18} style={account.signedIn ? { color: 'var(--primary)' } : undefined} />
            )}
            {!isRail && (
              <span className="ellipsis">
                {account.signedIn ? account.name || 'YouTube Music' : 'Sign in'}
              </span>
            )}
          </button>
          <button
            className={`nav-item ${isMinimal ? 'minimal-pill' : isRail ? 'rail' : ''} ${route.name === 'settings' ? 'active ' + (docked ? 'flat' : 'lifted') + (settings.navMarkShown ? ' marked' : '') : ''}`}
            title="Settings"
            onClick={() => onNavigate({ name: 'settings', page: 'looks' })}
          >
            <PrismIcon name="Settings" size={18} filled={route.name === 'settings'} />
            {!isRail && <span>Settings</span>}
          </button>
          <button
            className={`nav-item ${isMinimal ? 'minimal-pill' : isRail ? 'rail' : ''} ${route.name === 'about' ? 'active ' + (docked ? 'flat' : 'lifted') + (settings.navMarkShown ? ' marked' : '') : ''}`}
            title="About Shivam Music"
            onClick={() => onNavigate({ name: 'about' })}
          >
            <PrismIcon name="Info" size={18} filled={route.name === 'about'} />
            {!isRail && <span>About</span>}
          </button>
        </div>
      </div>
    </aside>
  );
};

// ---------------- BOTTOM PLAYER BAR ----------------
interface BottomPlayerBarProps {
  current: Song | null;
  canvasArt: CanvasArtwork | null;
  playing: boolean;
  buffering: boolean;
  positionSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  liked: boolean;
  lyricsActive: boolean;
  queueActive: boolean;
  settings: AppSettings;
  artworkColor: string | null;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleLike: () => void;
  onOpenLyrics: () => void;
  onOpenQueue: () => void;
  onOpenFullPlayer: () => void;
  onOpenSleepTimer: () => void;
  onOpenEq: () => void;
  onToggleSing: () => void;
  sleepRemainingSec: number | null;
}

export const BottomPlayerBar: React.FC<BottomPlayerBarProps> = ({
  current,
  canvasArt,
  playing,
  buffering,
  positionSec,
  durationSec,
  volume,
  muted,
  shuffle,
  repeat,
  liked,
  lyricsActive,
  queueActive,
  settings,
  artworkColor,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onOpenLyrics,
  onOpenQueue,
  onOpenFullPlayer,
  onOpenSleepTimer,
  onOpenEq,
  onToggleSing,
  sleepRemainingSec,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const style = settings.miniPlayerStyle.toLowerCase() as 'card' | 'slim' | 'pill';
  const isCard = style === 'card';
  const isPill = style === 'pill';
  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (positionSec / durationSec) * 100)) : 0;

  const progressBg =
    settings.miniProgressColor === 'SPECTRUM'
      ? 'var(--spectrum-horiz)'
      : settings.miniProgressColor === 'WHITE'
        ? 'var(--on-bg)'
        : settings.miniProgressColor === 'COVER' && artworkColor
          ? artworkColor
          : 'var(--primary)';

  const coverSize = isCard ? (settings.miniLargeCover ? 64 : 52) : isPill ? 44 : 40;
  const coverRadius = isPill ? '50%' : coverBorderRadius(settings.songShape, isCard ? 10 : 8, settings.cornerScale);

  const handleBarSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (durationSec <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(frac * durationSec);
  };

  return (
    <div className={`player-bar-wrap ${!isCard ? 'floating' : ''}`}>
      <div className={`player-bar ${style} ${settings.miniJoined && isCard ? 'joined' : ''}`}>
        {/* Cover color tint wash */}
        {settings.miniCoverColor && artworkColor && (
          <div
            className="player-bar-fill-layer"
            style={{ background: artworkColor, opacity: settings.miniFillStrength }}
          />
        )}

        {/* Fill progress layer */}
        {settings.miniProgress === 'FILL' && (
          <div
            className="player-bar-fill-layer"
            style={{
              width: `${pct}%`,
              background: progressBg,
              opacity: settings.miniFillStrength,
            }}
          />
        )}

        <div className="player-bar-content">
          {/* Left: Song info */}
          <div className="player-bar-left">
            <button onClick={onOpenFullPlayer} style={{ display: 'flex', borderRadius: coverRadius, flexShrink: 0 }} title="Open Full Player (F)">
              <AnimatedCover
                src={current?.thumbnail}
                seed={current?.title || 'shivam'}
                canvas={settings.animatedCovers ? canvasArt : null}
                playing={playing}
                size={coverSize}
                radius={coverRadius}
                fallbackMotion={settings.canvasFallbackMotion && settings.animatedCovers}
                reduceMotion={settings.reduceMotion}
                showBadge={false}
                hiRes={260}
              />
            </button>
            <div
              onClick={onOpenFullPlayer}
              style={{ minWidth: 0, flex: 1, cursor: 'pointer' }}
            >
              <div className="t-title-sm ellipsis" style={{ color: 'var(--on-surface)' }}>
                {current?.title || 'Nothing playing'}
              </div>
              <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)' }}>
                {current?.artistText || 'Pick a song to play'}
              </div>
            </div>
            {current && (
              <button
                className="icon-btn"
                title={liked ? 'Remove from Liked' : 'Like song'}
                onClick={onToggleLike}
                style={{ color: liked ? 'var(--like-active)' : 'var(--on-surface-variant)' }}
              >
                <PrismIcon name="Heart" size={18} filled={liked} />
              </button>
            )}
          </div>

          {/* Center: Transport & progress */}
          <div className={`player-bar-center ${!isCard ? 'inline' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: isCard ? 16 : 10 }}>
              <button
                className="icon-btn"
                title="Shuffle (S)"
                onClick={onToggleShuffle}
                style={{ color: shuffle ? 'var(--primary)' : 'var(--nav-text)' }}
              >
                <PrismIcon name="Shuffle" size={17} />
              </button>
              {settings.miniPrevButton && (
                <button className="icon-btn" title="Previous (P)" onClick={onPrevious}>
                  <PrismIcon name="Previous" size={18} />
                </button>
              )}
              <button
                className={`play-btn-bar ${style}`}
                title={playing ? 'Pause (Space)' : 'Play (Space)'}
                onClick={onTogglePlay}
              >
                {buffering ? (
                  <div className="spinner" style={{ width: 18, height: 18, borderWidth: 2, borderTopColor: 'currentColor' }} />
                ) : (
                  <PrismIcon name={playing ? 'Pause' : 'Play'} size={style === 'slim' ? 23 : 19} filled />
                )}
              </button>
              {settings.miniSkipButtons && (
                <button className="icon-btn" title="Next (N)" onClick={onNext}>
                  <PrismIcon name="Next" size={18} />
                </button>
              )}
              <button
                className="icon-btn"
                title={`Repeat: ${repeat} (R)`}
                onClick={onCycleRepeat}
                style={{ color: repeat !== 'OFF' ? 'var(--primary)' : 'var(--nav-text)', position: 'relative' }}
              >
                <PrismIcon name="Repeat" size={17} />
                {repeat === 'ONE' && (
                  <span style={{ position: 'absolute', fontSize: 8.5, fontWeight: 700, top: 3, right: 4 }}>1</span>
                )}
              </button>
            </div>

            {settings.miniProgress !== 'NONE' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  width: isCard ? '100%' : undefined,
                  flex: !isCard ? 1 : undefined,
                  maxWidth: 480,
                }}
              >
                <span className="t-label-sm tnum" style={{ color: 'var(--search-placeholder)', minWidth: 32, textAlign: 'right' }}>
                  {formatTime(positionSec)}
                </span>
                {settings.miniProgress === 'LINE' ? (
                  <div className="bar-track" onClick={handleBarSeek}>
                    <div className="bar-rail">
                      <div className="bar-fill" style={{ width: `${pct}%`, background: progressBg }} />
                      <div className="bar-thumb" style={{ left: `${pct}%` }} />
                    </div>
                  </div>
                ) : (
                  <span className="t-label-sm" style={{ color: 'var(--search-placeholder)' }}>/</span>
                )}
                <span className="t-label-sm tnum" style={{ color: 'var(--search-placeholder)', minWidth: 32 }}>
                  {formatTime(durationSec)}
                </span>
              </div>
            )}
          </div>

          {/* Right: Chips, volume, more */}
          <div className="player-bar-right">
            <button
              className={`pill-chip ${lyricsActive ? 'active' : ''}`}
              style={{ padding: '5px 12px', fontSize: 12 }}
              onClick={onOpenLyrics}
            >
              Lyrics
            </button>
            <button
              className={`pill-chip ${queueActive ? 'active' : ''}`}
              style={{ padding: '5px 12px', fontSize: 12 }}
              onClick={onOpenQueue}
            >
              Queue
            </button>

            <button
              className="icon-btn"
              title={muted || volume <= 0.001 ? 'Unmute (M)' : 'Mute (M)'}
              onClick={onToggleMute}
            >
              <PrismIcon name={muted || volume <= 0.001 ? 'VolumeOff' : 'VolumeUp'} size={17} />
            </button>
            <div
              className="bar-track player-bar-vol-slider"
              style={{ width: 82, flex: 'none' }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                onVolumeChange(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
              }}
            >
              <div className="bar-rail">
                <div
                  className="bar-fill"
                  style={{ width: `${(muted ? 0 : volume) * 100}%`, background: 'var(--volume-filled)' }}
                />
                <div className="bar-thumb" style={{ left: `${(muted ? 0 : volume) * 100}%` }} />
              </div>
            </div>

            <div style={{ position: 'relative' }}>
              <button className="icon-btn" title="More controls" onClick={() => setMenuOpen((v) => !v)}>
                <PrismIcon name="More" size={17} />
              </button>
              {menuOpen && (
                <>
                  <div style={{ position: 'fixed', inset: 0, zIndex: 115 }} onClick={() => setMenuOpen(false)} />
                  <div className="dropdown-menu" style={{ bottom: 42, right: 0 }}>
                    <button className="menu-item" onClick={() => { onOpenFullPlayer(); setMenuOpen(false); }}>
                      <PrismIcon name="Expand" size={16} /> Open Full Player
                    </button>
                    <button className="menu-item" onClick={() => { onToggleSing(); setMenuOpen(false); }}>
                      <PrismIcon name="Mic" size={16} /> {settings.singOn ? 'Turn off Sing (Karaoke)' : 'Sing / Remove Vocals'}
                    </button>
                    <button className="menu-item" onClick={() => { onOpenEq(); setMenuOpen(false); }}>
                      <PrismIcon name="Equalizer" size={16} /> Equalizer & Sound
                    </button>
                    <button className="menu-item" onClick={() => { onOpenSleepTimer(); setMenuOpen(false); }}>
                      <PrismIcon name="Timer" size={16} />
                      {sleepRemainingSec !== null ? `Sleep Timer (${formatTime(sleepRemainingSec)})` : 'Sleep Timer'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
