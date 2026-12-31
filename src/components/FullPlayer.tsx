import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  ArtistItem,
  CanvasArtwork,
  DjArc,
  FullPlayerTab,
  LyricsData,
  MusicVideoMatchInfo,
  RepeatMode,
  Song,
} from '../lib/types';
import { djProfile } from '../lib/dj';
import { coverBorderRadius, getSpectrumColors } from '../lib/theme';
import { api, formatTime } from '../lib/api';
import { ShivamAudioEngine } from '../lib/audioEngine';
import { PrismIcon } from '../lib/icons';
import { CoverArt, hiResArt } from './CoverArt';
import { AnimatedCover } from './AnimatedCover';

interface FullPlayerProps {
  song: Song | null;
  canvasArt: CanvasArtwork | null;
  queue: Song[];
  queueIndex: number;
  playing: boolean;
  buffering: boolean;
  positionSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  liked: boolean;
  qualityLabel: string;
  activeTab: FullPlayerTab;
  settings: AppSettings;
  artworkColor: string | null;
  coverPalette: string[];
  audioEngine: ShivamAudioEngine | null;
  sleepRemainingSec: number | null;
  onSelectTab: (tab: FullPlayerTab) => void;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleLike: () => void;
  onSkipTo: (index: number) => void;
  onRemoveAt: (index: number) => void;
  onMoveQueue: (from: number, to: number) => void;
  onToggleDj: (on: boolean) => void;
  onSelectDjArc: (arc: DjArc) => void;
  onStartRadio: () => void;
  onAddToPlaylist: () => void;
  onOpenAlbum: (id: string, title: string) => void;
  onOpenArtist: (id: string, name: string) => void;
  onOpenAmbient: () => void;
  onOpenSleepTimer: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onPlaySongs: (songs: Song[], idx: number) => void;
  onToast: (msg: string) => void;
  customLyricsRaw?: string;
}

export const FullPlayer: React.FC<FullPlayerProps> = ({
  song,
  canvasArt,
  queue,
  queueIndex,
  playing,
  buffering,
  positionSec,
  durationSec,
  volume,
  muted,
  shuffle,
  repeat,
  liked,
  qualityLabel,
  activeTab,
  settings,
  artworkColor,
  coverPalette,
  audioEngine,
  sleepRemainingSec,
  onSelectTab,
  onClose,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onSkipTo,
  onRemoveAt,
  onMoveQueue,
  onToggleDj,
  onSelectDjArc,
  onStartRadio,
  onAddToPlaylist,
  onOpenAlbum,
  onOpenArtist,
  onOpenAmbient,
  onOpenSleepTimer,
  onUpdateSettings,
  onPlaySongs,
  onToast,
  customLyricsRaw,
}) => {
  const [lyricsOpen, setLyricsOpen] = useState(true);
  const [panelHidden, setPanelHidden] = useState(false);
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [candidates, setCandidates] = useState<LyricsData[]>([]);
  const [matchedVideo, setMatchedVideo] = useState<MusicVideoMatchInfo | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [relatedSongs, setRelatedSongs] = useState<Song[]>([]);
  const [relatedArtists, setRelatedArtists] = useState<ArtistItem[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledIdx = useRef<number>(-1);

  const specColors = useMemo(() => getSpectrumColors(settings, coverPalette), [settings, coverPalette]);

  // Fetch lyrics on song change
  useEffect(() => {
    if (!song) {
      setLyrics(null);
      return;
    }
    if (customLyricsRaw) {
      const lines = customLyricsRaw
        .split(/\r?\n/)
        .map((text, i) => ({ timeMs: i * 3500, text: text.trim(), isGap: !text.trim() }));
      setLyrics({ source: 'Custom', synced: false, lines, plain: customLyricsRaw });
      return;
    }
    let cancelled = false;
    setLyricsLoading(true);
    setLyrics(null);
    lastScrolledIdx.current = -1;
    api
      .lyrics(song, settings.lyricsSource)
      .then((res) => {
        if (!cancelled) setLyrics(res.lyrics);
      })
      .catch(() => {
        if (!cancelled) setLyrics(null);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [song?.id, settings.lyricsSource, customLyricsRaw]);

  // Match exact official Music Video for the currently playing song (Prism's MusicVideoMatch)
  const videoBgOn = settings.videoModeEnabled !== false;
  useEffect(() => {
    setVideoReady(false);
    if (!song || song.isLocal || !videoBgOn) {
      setMatchedVideo(null);
      setVideoLoading(false);
      return;
    }
    let cancelled = false;
    setMatchedVideo(null);
    setVideoLoading(true);
    api
      .videoMatch(song)
      .then((res) => {
        if (!cancelled) setMatchedVideo(res.video || null);
      })
      .catch(() => {
        if (!cancelled) setMatchedVideo(null);
      })
      .finally(() => {
        if (!cancelled) setVideoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [song?.id, videoBgOn]);

  // Keep background music video tightly synced with audio play/pause, speed, and position
  useEffect(() => {
    const vid = bgVideoRef.current;
    if (!vid || !matchedVideo || !videoBgOn) return;
    try {
      vid.playbackRate = Math.max(0.5, Math.min(2.0, settings.playbackSpeed || 1));
    } catch {}
    if (playing) vid.play().catch(() => {});
    else vid.pause();
  }, [playing, matchedVideo?.videoId, videoBgOn, settings.playbackSpeed]);

  useEffect(() => {
    const vid = bgVideoRef.current;
    if (!vid || !matchedVideo || !videoBgOn || !videoReady) return;
    const diff = Math.abs((vid.currentTime || 0) - positionSec);
    if (diff > 0.65 && Number.isFinite(positionSec)) {
      try {
        const dur = vid.duration;
        if (!dur || positionSec < dur - 0.2) vid.currentTime = positionSec;
      } catch {}
    }
  }, [positionSec, matchedVideo?.videoId, videoBgOn, videoReady]);

  // Fetch related when Related tab opens
  useEffect(() => {
    if (activeTab !== 'RELATED' || !song || song.isLocal) return;
    let cancelled = false;
    setRelatedLoading(true);
    api
      .next(song.id)
      .then((res) => {
        if (!cancelled) {
          setRelatedSongs(res.relatedSongs || []);
          setRelatedArtists(res.relatedArtists || []);
        }
      })
      .finally(() => {
        if (!cancelled) setRelatedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, song?.id]);

  // Active lyric line index
  const posMs = positionSec * 1000 + (settings.lyricsOffsetMs || 0);
  const activeIdx = useMemo(() => {
    if (!lyrics?.synced || !lyrics.lines.length) return -1;
    let idx = -1;
    for (let i = 0; i < lyrics.lines.length; i++) {
      if (lyrics.lines[i].timeMs <= posMs) idx = i;
      else break;
    }
    return idx;
  }, [lyrics, posMs]);

  // Auto-scroll active lyric line smoothly
  useEffect(() => {
    if (activeIdx >= 0 && activeIdx !== lastScrolledIdx.current) {
      lastScrolledIdx.current = activeIdx;
      activeLineRef.current?.scrollIntoView({ behavior: settings.reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }
  }, [activeIdx, settings.reduceMotion]);

  // Real-time Web Audio API Visualizer loop
  useEffect(() => {
    if (settings.visualizer === 'OFF' || settings.reduceMotion || !audioEngine) return;
    let raf = 0;
    const draw = () => {
      const { bands, level } = audioEngine.getVisualizerBands(36);
      const canvas = canvasRef.current;
      if (canvas && (settings.visualizer === 'BARS' || settings.visualizer === 'WAVE' || settings.visualizer === 'GLOW')) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = (canvas.width = canvas.clientWidth * window.devicePixelRatio);
          const h = (canvas.height = canvas.clientHeight * window.devicePixelRatio);
          ctx.clearRect(0, 0, w, h);

          const grad = ctx.createLinearGradient(0, 0, w, 0);
          specColors.forEach((c, idx) => grad.addColorStop(idx / Math.max(1, specColors.length - 1), c));

          if (settings.visualizer === 'BARS') {
            const n = bands.length;
            const slot = w / n;
            const barW = slot * 0.68;
            ctx.fillStyle = grad;
            for (let i = 0; i < n; i++) {
              const bh = Math.max(4, h * (0.04 + 0.9 * bands[i]));
              ctx.globalAlpha = 0.16 + 0.28 * bands[i];
              const x = i * slot + (slot - barW) / 2;
              const y = h - bh;
              ctx.beginPath();
              ctx.roundRect(x, y, barW, bh, barW / 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          } else if (settings.visualizer === 'WAVE') {
            const mid = h / 2;
            const step = w / (bands.length - 1);
            ctx.beginPath();
            ctx.moveTo(0, mid);
            for (let i = 0; i < bands.length; i++) {
              const x = i * step;
              const y = mid - mid * 0.85 * bands[i];
              if (i === 0) ctx.lineTo(x, y);
              else {
                const px = (i - 1) * step;
                const py = mid - mid * 0.85 * bands[i - 1];
                ctx.bezierCurveTo(px + step / 2, py, x - step / 2, y, x, y);
              }
            }
            for (let i = bands.length - 1; i >= 0; i--) {
              const x = i * step;
              const y = mid + mid * 0.85 * bands[i];
              ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.globalAlpha = 0.22;
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (settings.visualizer === 'GLOW') {
            const r = Math.max(w, h) * (0.35 + level * 0.35);
            const rg = ctx.createRadialGradient(w * 0.32, h * 0.45, 0, w * 0.32, h * 0.45, r);
            rg.addColorStop(0, specColors[0] + '44');
            rg.addColorStop(0.5, (specColors[Math.floor(specColors.length / 2)] || '#7C5CFF') + '22');
            rg.addColorStop(1, 'transparent');
            ctx.fillStyle = rg;
            ctx.fillRect(0, 0, w, h);
          }
        }
      }

      const ring = ringCanvasRef.current;
      if (ring && settings.visualizer === 'RING') {
        const ctx = ring.getContext('2d');
        if (ctx) {
          const s = (ring.width = ring.height = ring.clientWidth * window.devicePixelRatio);
          ctx.clearRect(0, 0, s, s);
          const cx = s / 2;
          const cy = s / 2;
          const baseR = s * 0.37;
          const n = bands.length;
          const grad = ctx.createLinearGradient(0, 0, s, s);
          specColors.forEach((c, idx) => grad.addColorStop(idx / Math.max(1, specColors.length - 1), c));
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(2, s * 0.008);
          ctx.lineCap = 'round';
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 - Math.PI / 2;
            const len = s * 0.02 + bands[i] * s * 0.11;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * baseR, cy + Math.sin(a) * baseR);
            ctx.lineTo(cx + Math.cos(a) * (baseR + len), cy + Math.sin(a) * (baseR + len));
            ctx.stroke();
          }
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [settings.visualizer, settings.reduceMotion, audioEngine, specColors]);

  const openSourcePicker = async () => {
    setSourceModalOpen(true);
    if (!song) return;
    const res = await api.lyricsAll(song).catch(() => ({ candidates: [] }));
    setCandidates(res.candidates || []);
  };

  const shareLyricCard = () => {
    if (!song) return;
    const line = activeIdx >= 0 ? lyrics?.lines[activeIdx]?.text : lyrics?.lines.find((l) => l.text)?.text || song.title;
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, artworkColor || '#2B1B5A');
    grad.addColorStop(1, '#09090D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(72, 120, 936, 840, 48);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 58px Outfit, sans-serif';
    const words = (line || '').split(' ');
    let row = '';
    let y = 380;
    for (const w of words) {
      const test = row ? `${row} ${w}` : w;
      if (ctx.measureText(test).width > 780) {
        ctx.fillText(row, 130, y);
        row = w;
        y += 74;
      } else row = test;
    }
    if (row) ctx.fillText(row, 130, y);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '500 32px Outfit, sans-serif';
    ctx.fillText(`${song.title} — ${song.artistText}`, 130, 820);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '500 24px Outfit, sans-serif';
    ctx.fillText('SHIVAM MUSIC', 130, 880);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${song.title.replace(/[^\w-]+/g, '_')}_card.png`;
    a.click();
    onToast('Lyric share card downloaded!');
  };

  const pct = durationSec > 0 ? Math.min(100, Math.max(0, (positionSec / durationSec) * 100)) : 0;
  const scrubFill =
    settings.scrubberColor === 'SPECTRUM'
      ? 'var(--spectrum-horiz-dark)'
      : settings.scrubberColor === 'WHITE'
        ? '#FFFFFF'
        : settings.scrubberColor === 'COVER' && artworkColor
          ? artworkColor
          : 'var(--primary)';

  const artUrl = hiResArt(song?.thumbnail, 900);
  const coverRadius = coverBorderRadius(settings.albumShape, 18, settings.cornerScale);

  const handleCoverClick = () => {
    if (settings.coverClickAction === 'PLAY_PAUSE') onTogglePlay();
    else if (settings.coverClickAction === 'LYRICS') setLyricsOpen((v) => !v);
    else if (settings.coverClickAction === 'FULL_BLEED') onUpdateSettings({ fullBleedArtwork: !settings.fullBleedArtwork });
  };

  const handleCoverDblClick = () => {
    if (settings.coverDoubleClickAction === 'LIKE') onToggleLike();
    else if (settings.coverDoubleClickAction === 'SEEK_10') onSeek(Math.min(durationSec, positionSec + 10));
    else if (settings.coverDoubleClickAction === 'PLAY_PAUSE') onTogglePlay();
  };

  const playedIdx = queueIndex >= 0 ? queue.slice(0, queueIndex) : [];
  const upcoming = queueIndex >= 0 ? queue.slice(queueIndex + 1) : queue;

  return (
    <div className="full-player">
      {/* Backdrop: Exact synced Music Video behind entire player (matches Prism Desktop Video mode!) */}
      <div className="fp-backdrop">
        {artUrl && (
          <img
            src={artUrl}
            alt=""
            className="fp-backdrop-img"
            referrerPolicy="no-referrer"
            style={{ opacity: videoBgOn && matchedVideo && videoReady ? 0.25 : settings.fullBleedArtwork ? 0.55 : 0.78 }}
          />
        )}
        {videoBgOn && matchedVideo && (
          <video
            key={matchedVideo.videoId}
            ref={bgVideoRef}
            src={api.videoUrl(matchedVideo.videoId)}
            muted
            playsInline
            autoPlay={playing}
            loop
            preload="auto"
            onLoadedData={(e) => {
              setVideoReady(true);
              if (positionSec > 0.5) {
                try { e.currentTarget.currentTime = positionSec; } catch {}
              }
              if (playing) e.currentTarget.play().catch(() => {});
            }}
            onCanPlay={() => setVideoReady(true)}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: videoReady ? 0.82 : 0,
              transition: 'opacity 0.65s ease',
              filter: 'brightness(0.72) contrast(1.04)',
              pointerEvents: 'none',
            }}
          />
        )}
        {canvasArt && videoBgOn && !(matchedVideo && videoReady) && (
          <AnimatedCover
            src={song?.thumbnail}
            seed={song?.title}
            canvas={canvasArt}
            playing={playing}
            radius="0"
            isBackdrop
            showBadge={false}
            reduceMotion={settings.reduceMotion}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.72 }}
          />
        )}
        {settings.animatedCovers && settings.canvasFullWindow && canvasArt && !(videoBgOn && matchedVideo && videoReady) && !videoBgOn && (
          <AnimatedCover
            src={song?.thumbnail}
            seed={song?.title}
            canvas={canvasArt}
            playing={playing}
            radius="0"
            isBackdrop
            showBadge={false}
            reduceMotion={settings.reduceMotion}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.62 }}
          />
        )}
        <div
          className="fp-backdrop-glow"
          style={
            videoBgOn && matchedVideo && videoReady
              ? {
                  background:
                    'radial-gradient(ellipse 80% 80% at 50% 50%, rgba(0,0,0,0.22), rgba(0,0,0,0.68)), linear-gradient(180deg, rgba(6,6,12,0.42) 0%, rgba(6,6,12,0.28) 50%, rgba(6,6,12,0.58) 100%)',
                }
              : undefined
          }
        />
      </div>

      {/* Live Visualizer canvas */}
      {settings.visualizer !== 'OFF' && settings.visualizer !== 'RING' && (
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            left: 0,
            right: panelHidden ? 0 : 320,
            bottom: 0,
            height: settings.visualizer === 'GLOW' ? '100%' : '22%',
            width: panelHidden ? '100%' : 'calc(100% - 320px)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />
      )}

      {/* Top-left Esc close pill */}
      <button
        onClick={onClose}
        style={{
          position: 'absolute',
          top: 16,
          left: 22,
          zIndex: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          padding: '6px 13px',
          borderRadius: 999,
          border: '1px solid rgba(255,255,255,0.22)',
          background: 'rgba(0,0,0,0.28)',
          backdropFilter: 'blur(12px)',
          fontSize: 12,
          color: 'rgba(255,255,255,0.82)',
        }}
      >
        <PrismIcon name="Down" size={14} /> Esc
      </button>

      {/* Top-center Song | Video switch (exact Prism Desktop look!) */}
      <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', zIndex: 25, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: 3,
            borderRadius: 999,
            background: 'rgba(20, 20, 28, 0.52)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255,255,255,0.16)',
          }}
        >
          <button
            onClick={() => onUpdateSettings({ videoModeEnabled: false })}
            style={{
              padding: '5px 15px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 500,
              background: !videoBgOn ? 'rgba(255,255,255,0.22)' : 'transparent',
              color: !videoBgOn ? '#FFFFFF' : 'rgba(255,255,255,0.68)',
              transition: 'background 0.16s ease, color 0.16s ease',
            }}
          >
            Song
          </button>
          <button
            onClick={() => onUpdateSettings({ videoModeEnabled: true })}
            style={{
              padding: '5px 15px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 500,
              background: videoBgOn ? 'rgba(255,255,255,0.22)' : 'transparent',
              color: videoBgOn ? '#FFFFFF' : 'rgba(255,255,255,0.68)',
              transition: 'background 0.16s ease, color 0.16s ease',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            Video
            {videoBgOn && videoLoading && (
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#FFD84D', display: 'inline-block' }} />
            )}
            {videoBgOn && matchedVideo && videoReady && (
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3DDC97', boxShadow: '0 0 8px #3DDC97', display: 'inline-block' }} />
            )}
          </button>
        </div>

        {settings.singOn && (
          <button
            onClick={() => onUpdateSettings({ singOn: false })}
            style={{
              padding: '5px 12px',
              borderRadius: 999,
              background: 'var(--spectrum-horiz-dark)',
              color: '#0b0b0e',
              fontSize: 11.5,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <PrismIcon name="Mic" size={13} /> Sing ON
          </button>
        )}
        {sleepRemainingSec !== null && (
          <button
            onClick={onOpenSleepTimer}
            style={{
              padding: '5px 12px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.22)',
              background: 'rgba(0,0,0,0.35)',
              fontSize: 11.5,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <PrismIcon name="Timer" size={13} /> {formatTime(sleepRemainingSec)}
          </button>
        )}
      </div>

      {/* Top-right side panel toggle */}
      <button
        onClick={() => setPanelHidden((v) => !v)}
        title={panelHidden ? 'Show side panel' : 'Hide side panel'}
        style={{
          position: 'absolute',
          top: 14,
          right: 18,
          zIndex: 20,
          width: 32,
          height: 32,
          borderRadius: 999,
          border: '1px solid rgba(255,255,255,0.22)',
          background: 'rgba(0,0,0,0.26)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'rgba(255,255,255,0.8)',
        }}
      >
        <PrismIcon name="Queue" size={16} />
      </button>

      {/* Main 3-column body */}
      <div className="fp-body">
        {/* LEFT COLUMN: Cover + Title + Deck */}
        <div
          className="fp-left"
          style={{
            margin: !lyricsOpen && panelHidden ? '0 auto' : undefined,
            width: !lyricsOpen ? 480 : undefined,
          }}
        >
          {song?.album?.title && (
            <button
              onClick={() => song.album?.id && onOpenAlbum(song.album.id, song.album.title)}
              className="t-label-md ellipsis"
              style={{
                color: 'rgba(255,255,255,0.6)',
                marginBottom: 12,
                textAlign: settings.titleAlign === 'CENTER' ? 'center' : 'left',
                cursor: song.album.id ? 'pointer' : 'default',
              }}
            >
              From the album {song.album.title}
            </button>
          )}

          {/* Cover / Vinyl / Cassette */}
          {settings.playerLayout !== 'MINIMAL' && (
            <div
              onClick={handleCoverClick}
              onDoubleClick={handleCoverDblClick}
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: lyricsOpen ? 330 : 380,
                margin: settings.titleAlign === 'CENTER' ? '0 auto 24px' : '0 0 24px',
                cursor: 'pointer',
              }}
            >
              {settings.visualizer === 'RING' && (
                <canvas
                  ref={ringCanvasRef}
                  style={{
                    position: 'absolute',
                    inset: -38,
                    width: 'calc(100% + 76px)',
                    height: 'calc(100% + 76px)',
                    pointerEvents: 'none',
                  }}
                />
              )}

              {settings.playerLayout === 'VINYL' ? (
                <div style={{ position: 'relative', aspectRatio: '1 / 1', width: '100%' }}>
                  <div className={`vinyl-disc ${playing ? 'playing' : ''}`} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="vinyl-sheen" />
                    <CoverArt src={song?.thumbnail} seed={song?.title} size="44%" radius="50%" hiRes={544} />
                    <div style={{ position: 'absolute', width: 16, height: 16, borderRadius: '50%', background: '#111114', border: '2px solid rgba(255,255,255,0.35)' }} />
                  </div>
                  {settings.tonearm && (
                    <svg className={`vinyl-tonearm ${playing ? 'playing' : ''}`} viewBox="0 0 110 170" fill="none">
                      <circle cx="86" cy="22" r="14" fill="#2c2c34" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
                      <circle cx="86" cy="22" r="5" fill="#d0d0da" />
                      <path d="M86 22 L76 112 L50 144" stroke="#d8d8e2" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                      <rect x="37" y="138" width="16" height="22" rx="3" transform="rotate(38 45 149)" fill="#202026" stroke="rgba(255,255,255,0.35)" />
                    </svg>
                  )}
                </div>
              ) : settings.playerLayout === 'CASSETTE' ? (
                <div
                  style={{
                    width: '100%',
                    aspectRatio: '1.58 / 1',
                    borderRadius: 16,
                    background: 'linear-gradient(180deg, #2A2A32, #15151A)',
                    padding: 14,
                    boxShadow: '0 22px 54px rgba(0,0,0,0.65)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ position: 'relative', flex: 1, borderRadius: 10, overflow: 'hidden', background: '#1e1e24' }}>
                    {artUrl && <img src={artUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.78 }} />}
                    <div
                      style={{
                        position: 'absolute',
                        left: '14%',
                        right: '14%',
                        top: '30%',
                        height: '44%',
                        borderRadius: 999,
                        background: 'rgba(12,12,16,0.88)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0 14px',
                      }}
                    >
                      {[0, 1].map((i) => (
                        <div
                          key={i}
                          className={`cassette-reel ${playing ? 'playing' : ''}`}
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: '50%',
                            border: '4px solid #e6e6ee',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <div style={{ width: 22, height: 3, background: '#e6e6ee' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center', fontSize: 10, letterSpacing: '0.2em', color: 'rgba(255,255,255,0.5)', marginTop: 8 }}>
                    SHIVAM · TYPE II CHROME · C-90
                  </div>
                </div>
              ) : (
                <div style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.55)', borderRadius: coverRadius, overflow: 'hidden', aspectRatio: '1 / 1' }}>
                  <AnimatedCover
                    src={song?.thumbnail}
                    seed={song?.title || 'shivam'}
                    canvas={settings.animatedCovers && !settings.canvasFullWindow ? canvasArt : null}
                    playing={playing}
                    size="100%"
                    radius={coverRadius}
                    fallbackMotion={settings.canvasFallbackMotion && settings.animatedCovers}
                    reduceMotion={settings.reduceMotion}
                    hiRes={900}
                  />
                </div>
              )}
            </div>
          )}

          {/* Title + Like + Menu */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ flex: 1, minWidth: 0, textAlign: settings.titleAlign === 'CENTER' ? 'center' : 'left', overflow: 'hidden' }}>
              <h1
                className={`t-headline-md ${settings.titleScroll && playing ? 'marquee-active' : 'ellipsis'}`}
                style={{ margin: 0, color: '#fff', fontSize: 24 }}
              >
                {song?.title || 'Nothing playing'}
              </h1>
              <div className="t-body-md ellipsis" style={{ color: 'rgba(255,255,255,0.68)', marginTop: 3 }}>
                {song?.artistText || 'Shivam Music'}
              </div>
            </div>
            {song && (
              <button
                className="icon-btn"
                onClick={onToggleLike}
                style={{ color: liked ? '#FF5C72' : 'rgba(255,255,255,0.75)' }}
                title={liked ? 'Unlike (L)' : 'Like (L)'}
              >
                <PrismIcon name="Heart" size={20} filled={liked} />
              </button>
            )}
            <div style={{ position: 'relative' }}>
              <button className="icon-btn" style={{ color: 'rgba(255,255,255,0.75)' }} onClick={() => setMenuOpen((v) => !v)}>
                <PrismIcon name="More" size={20} />
              </button>
              {menuOpen && (
                <>
                  <div style={{ position: 'fixed', inset: 0, zIndex: 115 }} onClick={() => setMenuOpen(false)} />
                  <div className="dropdown-menu" style={{ bottom: 40, right: 0 }}>
                    <button className="menu-item" onClick={() => { onAddToPlaylist(); setMenuOpen(false); }}>
                      <PrismIcon name="PlaylistAdd" size={16} /> Add to playlist
                    </button>
                    <button className="menu-item" onClick={() => { onStartRadio(); setMenuOpen(false); }}>
                      <PrismIcon name="Radio" size={16} /> Start radio
                    </button>
                    <button className="menu-item" onClick={() => { onOpenAmbient(); setMenuOpen(false); }}>
                      <PrismIcon name="Sparkle" size={16} /> Ambient / Desk screen
                    </button>
                    <button className="menu-item" onClick={() => { openSourcePicker(); setMenuOpen(false); }}>
                      <PrismIcon name="Lyrics" size={16} /> Switch lyrics source
                    </button>
                    <button className="menu-item" onClick={() => { shareLyricCard(); setMenuOpen(false); }}>
                      <PrismIcon name="Share" size={16} /> Download lyric card
                    </button>
                    <button className="menu-item" onClick={() => { onOpenSleepTimer(); setMenuOpen(false); }}>
                      <PrismIcon name="Timer" size={16} /> Sleep timer
                    </button>
                    <div className="menu-sep" />
                    <button className="menu-item" onClick={() => { onUpdateSettings({ playerLayout: settings.playerLayout === 'VINYL' ? 'DEFAULT' : 'VINYL' }); setMenuOpen(false); }}>
                      <PrismIcon name="Turntable" size={16} /> {settings.playerLayout === 'VINYL' ? 'Standard cover' : 'Vinyl turntable'}
                    </button>
                    <button className="menu-item" onClick={() => { onUpdateSettings({ playerLayout: settings.playerLayout === 'CASSETTE' ? 'DEFAULT' : 'CASSETTE' }); setMenuOpen(false); }}>
                      <PrismIcon name="Song" size={16} /> {settings.playerLayout === 'CASSETTE' ? 'Standard cover' : 'Cassette deck'}
                    </button>
                    <button className="menu-item" onClick={() => { onUpdateSettings({ animatedCovers: !settings.animatedCovers }); setMenuOpen(false); }}>
                      <PrismIcon name="AnimatedCover" size={16} /> {settings.animatedCovers ? 'Turn off Animated Cover' : 'Turn on Animated Cover'}
                    </button>
                    <button className="menu-item" onClick={() => { onUpdateSettings({ canvasFullWindow: !settings.canvasFullWindow }); setMenuOpen(false); }}>
                      <PrismIcon name="Fullscreen" size={16} /> {settings.canvasFullWindow ? 'Cover-only motion' : 'Full-window canvas'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Progress Scrubber */}
          <div style={{ marginBottom: 14 }}>
            <div
              className="bar-track"
              style={{ height: 22 }}
              onClick={(e) => {
                if (durationSec <= 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                onSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) * durationSec);
              }}
            >
              <div
                className="bar-rail"
                style={{
                  height: Math.round(5 * settings.scrubberThickness),
                  background: 'rgba(255,255,255,0.2)',
                }}
              >
                <div className="bar-fill" style={{ width: `${pct}%`, background: scrubFill }} />
                {settings.scrubberThumb !== 'NONE' && (
                  <div
                    className="bar-thumb"
                    style={{
                      left: `${pct}%`,
                      transform: 'translate(-50%, -50%) scale(1)',
                      background: settings.scrubberThumb === 'RING' ? '#000' : '#fff',
                      border: settings.scrubberThumb === 'RING' ? '2px solid #fff' : 'none',
                      width: settings.scrubberThumb === 'LINE' ? 3.5 : 13,
                      height: settings.scrubberThumb === 'LINE' ? 16 : 13,
                      borderRadius: settings.scrubberThumb === 'LINE' ? 2 : '50%',
                    }}
                  />
                )}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'rgba(255,255,255,0.62)' }} className="tnum">
              <span>{formatTime(positionSec)}</span>
              {qualityLabel && <span style={{ fontSize: 11, opacity: 0.72 }}>{qualityLabel}</span>}
              <button
                onClick={() => onUpdateSettings({ showTrackLength: !settings.showTrackLength })}
                style={{ color: 'rgba(255,255,255,0.62)', fontSize: 12 }}
              >
                {settings.showTrackLength ? formatTime(durationSec) : `-${formatTime(Math.max(0, durationSec - positionSec))}`}
              </button>
            </div>
          </div>

          {/* Transport Controls */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, marginBottom: 16 }}>
            <button
              className="icon-btn"
              onClick={onToggleShuffle}
              style={{ color: shuffle ? '#fff' : 'rgba(255,255,255,0.46)', position: 'relative' }}
            >
              <PrismIcon name="Shuffle" size={20} />
              {shuffle && <span style={{ position: 'absolute', bottom: 2, width: 4, height: 4, borderRadius: '50%', background: '#fff' }} />}
            </button>
            <button className="icon-btn" style={{ color: '#fff', width: 42, height: 42 }} onClick={onPrevious}>
              <PrismIcon name="Previous" size={28} />
            </button>
            <button
              onClick={onTogglePlay}
              style={{
                width: 62,
                height: 62,
                borderRadius: '50%',
                background:
                  settings.transportStyle === 'GLYPHS'
                    ? 'transparent'
                    : settings.transportStyle === 'RINGS'
                      ? 'rgba(255,255,255,0.12)'
                      : '#FFFFFF',
                color: settings.transportStyle === 'BUTTON' ? '#121216' : '#FFFFFF',
                border: settings.playRing ? '2.5px solid transparent' : 'none',
                backgroundImage:
                  settings.playRing && settings.transportStyle === 'BUTTON'
                    ? 'linear-gradient(#fff, #fff), var(--spectrum-horiz-dark)'
                    : settings.playRing
                      ? 'linear-gradient(rgba(18,18,22,0.5), rgba(18,18,22,0.5)), var(--spectrum-horiz-dark)'
                      : undefined,
                backgroundOrigin: 'border-box',
                backgroundClip: 'padding-box, border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 28px rgba(0,0,0,0.4)',
              }}
            >
              {buffering ? (
                <div className="spinner" style={{ width: 22, height: 22, borderTopColor: 'currentColor' }} />
              ) : (
                <PrismIcon name={playing ? 'Pause' : 'Play'} size={settings.transportStyle === 'GLYPHS' ? 38 : 26} filled />
              )}
            </button>
            <button className="icon-btn" style={{ color: '#fff', width: 42, height: 42 }} onClick={onNext}>
              <PrismIcon name="Next" size={28} />
            </button>
            <button
              className="icon-btn"
              onClick={onCycleRepeat}
              style={{ color: repeat !== 'OFF' ? '#fff' : 'rgba(255,255,255,0.46)', position: 'relative' }}
            >
              <PrismIcon name="Repeat" size={20} />
              {repeat === 'ONE' && <span style={{ position: 'absolute', top: 3, right: 4, fontSize: 9, fontWeight: 700 }}>1</span>}
              {repeat !== 'OFF' && <span style={{ position: 'absolute', bottom: 2, width: 4, height: 4, borderRadius: '50%', background: '#fff' }} />}
            </button>
          </div>

          {/* Volume row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <button onClick={onToggleMute} style={{ color: 'rgba(255,255,255,0.65)', display: 'flex' }}>
              <PrismIcon name={muted || volume <= 0.001 ? 'VolumeOff' : 'VolumeDown'} size={17} />
            </button>
            <div
              className="bar-track"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                onVolumeChange(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
              }}
            >
              <div className="bar-rail" style={{ background: 'rgba(255,255,255,0.18)' }}>
                <div className="bar-fill" style={{ width: `${(muted ? 0 : volume) * 100}%`, background: 'rgba(255,255,255,0.88)' }} />
              </div>
            </div>
            <PrismIcon name="VolumeUp" size={17} style={{ color: 'rgba(255,255,255,0.65)' }} />
          </div>

          {/* Bottom capsule buttons row */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: 4,
                borderRadius: 999,
                background: settings.buttonsPill ? 'rgba(255,255,255,0.10)' : 'transparent',
                border: settings.buttonsPill ? '1px solid rgba(255,255,255,0.16)' : 'none',
              }}
            >
              {[
                { key: 'lyrics', icon: 'Lyrics', label: 'Lyrics', active: lyricsOpen, onClick: () => setLyricsOpen((v) => !v) },
                { key: 'queue', icon: 'Queue', label: 'Queue', active: !panelHidden && activeTab === 'UP_NEXT', onClick: () => { setPanelHidden(false); onSelectTab('UP_NEXT'); } },
                { key: 'dj', icon: 'Turntable', label: 'DJ Mode', active: Boolean(settings.djMode), onClick: () => onToggleDj(!settings.djMode) },
                { key: 'sing', icon: 'Mic', label: 'Sing / Karaoke', active: settings.singOn, onClick: () => onUpdateSettings({ singOn: !settings.singOn }) },
                { key: 'add', icon: 'PlaylistAdd', label: 'Add to playlist', active: false, onClick: onAddToPlaylist },
                { key: 'radio', icon: 'Radio', label: 'Start radio', active: false, onClick: onStartRadio },
                { key: 'share', icon: 'Share', label: 'Download lyric card', active: false, onClick: shareLyricCard },
              ].map((b) => (
                <button
                  key={b.key}
                  title={b.label}
                  onClick={b.onClick}
                  style={{
                    width: 44,
                    height: 38,
                    borderRadius: 999,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    background: b.active ? 'rgba(255,255,255,0.16)' : 'transparent',
                    color: b.active ? '#fff' : 'rgba(255,255,255,0.72)',
                  }}
                >
                  <PrismIcon name={b.icon} size={19} />
                  {b.active && (
                    <span style={{ position: 'absolute', bottom: 4, width: 14, height: 2, borderRadius: 99, background: 'var(--spectrum-horiz-dark)' }} />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: Live Synced Lyrics */}
        {lyricsOpen && (
          <div className="fp-center">
            {lyricsLoading ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'rgba(255,255,255,0.65)' }}>
                <div className="spinner" style={{ borderTopColor: '#fff' }} />
                <span className="t-body-md">Searching synced lyrics...</span>
              </div>
            ) : !lyrics || !lyrics.lines.some((l) => l.text.trim()) ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'rgba(255,255,255,0.58)' }}>
                <PrismIcon name="Lyrics" size={38} />
                <div className="t-title-md">No lyrics found for this song</div>
                <button className="pill-chip" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }} onClick={openSourcePicker}>
                  Search all sources
                </button>
              </div>
            ) : (
              <>
                <div style={{ flex: 1, overflowY: 'auto', padding: '20vh 8px 34vh' }} className="no-scrollbar">
                  {lyrics.lines.map((line, i) => {
                    if (!line.text.trim()) return <div key={i} style={{ height: 18 }} />;
                    const isActive = lyrics.synced && i === activeIdx;
                    const dist = lyrics.synced && activeIdx >= 0 ? Math.abs(i - activeIdx) : 0;
                    const opacity = !lyrics.synced ? 0.85 : isActive ? 1 : Math.max(0.24, 0.72 - dist * 0.14);
                    const blur = lyrics.synced && settings.lyricsBlur && !isActive && dist > 1 ? Math.min(3.2, (dist - 1) * 0.9) : 0;
                    const isSpectrumActive = isActive && settings.lyricsColor === 'SPECTRUM';
                    const activeColor =
                      settings.lyricsColor === 'ACCENT'
                        ? 'var(--primary)'
                        : settings.lyricsColor === 'COVER' && artworkColor
                          ? artworkColor
                          : '#FFFFFF';

                    return (
                      <div
                        key={i}
                        ref={isActive ? activeLineRef : undefined}
                        className={`lyrics-line ${isActive ? 'active' : ''} ${settings.lyricsAlign === 'CENTER' ? 'center' : ''}`}
                        onClick={() => lyrics.synced && onSeek(line.timeMs / 1000)}
                        style={{
                          textAlign: settings.lyricsAlign === 'CENTER' ? 'center' : 'left',
                          fontSize: `${Math.round((isActive ? 31 : 25) * settings.lyricsSize)}px`,
                          fontWeight: isActive ? 600 : 400,
                          lineHeight: 1.32,
                          letterSpacing: '-0.012em',
                          opacity,
                          filter: blur > 0 ? `blur(${blur}px)` : undefined,
                          textTransform: settings.lyricsUppercase ? 'uppercase' : 'none',
                          color: isActive ? activeColor : '#fff',
                          textShadow: videoBgOn && matchedVideo && videoReady ? '0 2px 16px rgba(0,0,0,0.75)' : undefined,
                          position: 'relative',
                        }}
                      >
                        <span className={isSpectrumActive ? 'lyrics-spectrum-text' : undefined}>
                          {line.words?.length && isActive
                            ? line.words.map((w, wi) => {
                                const sung = posMs >= w.startMs;
                                return (
                                  <span
                                    key={wi}
                                    style={{
                                      opacity: sung ? 1 : 0.45,
                                      transition: 'opacity 0.12s linear',
                                    }}
                                  >
                                    {w.text}{' '}
                                  </span>
                                );
                              })
                            : line.text}
                        </span>
                        {isActive && lyrics.synced && (
                          <span
                            style={{
                              display: 'block',
                              height: 2.5,
                              width: '38%',
                              maxWidth: 180,
                              marginTop: 5,
                              marginLeft: settings.lyricsAlign === 'CENTER' ? 'auto' : 0,
                              marginRight: settings.lyricsAlign === 'CENTER' ? 'auto' : 0,
                              borderRadius: 99,
                              background: 'var(--spectrum-horiz-dark)',
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      onClick={openSourcePicker}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 12px',
                        borderRadius: 999,
                        background: 'rgba(255,255,255,0.1)',
                        fontSize: 12,
                        color: 'rgba(255,255,255,0.8)',
                      }}
                    >
                      <PrismIcon name="Lyrics" size={14} /> {lyrics.source} · {lyrics.synced ? 'Synced' : 'Plain'}
                    </button>
                    <button
                      onClick={() => onUpdateSettings({ singOn: !settings.singOn })}
                      title="Sing / Remove Vocals"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: settings.singOn ? 'var(--primary)' : 'rgba(255,255,255,0.12)',
                        color: settings.singOn ? 'var(--on-primary)' : '#fff',
                      }}
                    >
                      <PrismIcon name="Mic" size={15} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'rgba(255,255,255,0.62)' }}>
                    <button onClick={() => onUpdateSettings({ lyricsOffsetMs: settings.lyricsOffsetMs - 250 })} style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(255,255,255,0.1)' }}>−0.25s</button>
                    <span className="tnum">{(settings.lyricsOffsetMs / 1000).toFixed(2)}s</span>
                    <button onClick={() => onUpdateSettings({ lyricsOffsetMs: settings.lyricsOffsetMs + 250 })} style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(255,255,255,0.1)' }}>+0.25s</button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* RIGHT COLUMN: Glass Side Panel */}
        {!panelHidden && (
          <div className="fp-right">
            <div className="fp-panel">
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                {(['UP_NEXT', 'RELATED', 'ABOUT'] as FullPlayerTab[]).map((tab) => {
                  const sel = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => onSelectTab(tab)}
                      style={{
                        padding: '5px 12px',
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 500,
                        background: sel ? '#FFFFFF' : 'transparent',
                        color: sel ? '#111114' : 'rgba(255,255,255,0.82)',
                        border: sel ? 'none' : '1px solid rgba(255,255,255,0.22)',
                      }}
                    >
                      {tab === 'UP_NEXT' ? 'Up next' : tab === 'RELATED' ? 'Related' : 'About'}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'UP_NEXT' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="t-label-sm" style={{ color: 'rgba(255,255,255,0.65)', letterSpacing: '0.04em' }}>
                      UP NEXT · {queue.length}
                    </span>
                    <button onClick={onStartRadio} style={{ fontSize: 12, fontWeight: 500, color: '#fff' }}>
                      Start radio
                    </button>
                  </div>

                  {/* DJ Mode toggle & arc chips (exact Prism Desktop look!) */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      marginBottom: 12,
                      paddingBottom: 12,
                      borderBottom: '1px solid rgba(255,255,255,0.1)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 500, color: 'rgba(255,255,255,0.92)' }}>
                        DJ mode: in key order, beat-matched
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(settings.djMode)}
                        aria-label="Toggle DJ mode"
                        onClick={() => onToggleDj(!settings.djMode)}
                        style={{
                          width: 44,
                          height: 24,
                          borderRadius: 999,
                          padding: 2,
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: settings.djMode ? 'flex-end' : 'flex-start',
                          background: settings.djMode ? 'var(--spectrum-horiz-dark)' : 'rgba(255,255,255,0.18)',
                          border: settings.djMode ? 'none' : '1px solid rgba(255,255,255,0.2)',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <span
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            background: '#fff',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
                          }}
                        />
                      </button>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {([
                        { id: 'STEADY' as DjArc, label: 'Steady' },
                        { id: 'BUILD_UP' as DjArc, label: 'Build up' },
                        { id: 'WIND_DOWN' as DjArc, label: 'Wind down' },
                      ]).map((chip) => {
                        const activeArc = (settings.djArc || 'STEADY') === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => onSelectDjArc(chip.id)}
                            style={{
                              padding: '5px 11px',
                              borderRadius: 999,
                              fontSize: 12,
                              fontWeight: 500,
                              background: activeArc ? '#FFFFFF' : 'rgba(255,255,255,0.08)',
                              color: activeArc ? '#111114' : 'rgba(255,255,255,0.82)',
                              border: activeArc ? 'none' : '1px solid rgba(255,255,255,0.14)',
                              opacity: settings.djMode || activeArc ? 1 : 0.72,
                              transition: 'all 0.16s ease',
                            }}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {playedIdx.length > 0 && (
                      <div className="t-label-sm" style={{ color: 'rgba(255,255,255,0.45)', padding: '6px 4px 2px' }}>Played</div>
                    )}
                    {playedIdx.map((s, i) => (
                      <QueueRow key={`${s.id}-p-${i}`} song={s} active={false} played onClick={() => onSkipTo(i)} onRemove={() => onRemoveAt(i)} showLen={settings.queueLengths} />
                    ))}
                    {song && (
                      <>
                        <div className="t-label-sm" style={{ color: 'rgba(255,255,255,0.55)', padding: '8px 4px 2px' }}>Now playing</div>
                        <QueueRow song={song} active played={false} onClick={() => {}} showLen={settings.queueLengths} />
                      </>
                    )}
                    {upcoming.length > 0 && (
                      <div className="t-label-sm" style={{ color: 'rgba(255,255,255,0.55)', padding: '8px 4px 2px' }}>Next in queue</div>
                    )}
                    {upcoming.map((s, idx) => {
                      const realIdx = queueIndex + 1 + idx;
                      return (
                        <QueueRow
                          key={`${s.id}-u-${realIdx}`}
                          song={s}
                          active={false}
                          played={false}
                          showLen={settings.queueLengths}
                          djTag={settings.djMode ? (() => { const p = djProfile(s); return `${p.bpm} · ${p.keyLabel}`; })() : undefined}
                          onClick={() => onSkipTo(realIdx)}
                          onRemove={() => onRemoveAt(realIdx)}
                          onMoveUp={idx > 0 ? () => onMoveQueue(realIdx, realIdx - 1) : undefined}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'RELATED' && (
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {relatedLoading ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 28 }}>
                      <div className="spinner" style={{ borderTopColor: '#fff' }} />
                    </div>
                  ) : relatedSongs.length === 0 ? (
                    <div className="t-body-sm" style={{ color: 'rgba(255,255,255,0.55)', textAlign: 'center', padding: 24 }}>
                      No related songs yet.
                    </div>
                  ) : (
                    relatedSongs.map((s, i) => (
                      <QueueRow
                        key={`${s.id}-r-${i}`}
                        song={s}
                        active={false}
                        played={false}
                        showLen
                        onClick={() => onPlaySongs(relatedSongs, i)}
                      />
                    ))
                  )}
                </div>
              )}

              {activeTab === 'ABOUT' && song && (
                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 14 }}>
                    <div className="t-label-sm" style={{ color: 'rgba(255,255,255,0.5)', marginBottom: 6 }}>TRACK DETAILS</div>
                    <div className="t-title-md">{song.title}</div>
                    <div className="t-body-sm" style={{ color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>{song.artistText}</div>
                    {song.album?.title && <div className="t-body-sm" style={{ color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>Album: {song.album.title}</div>}
                    <div className="t-body-sm" style={{ color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>Duration: {formatTime(durationSec || song.durationSec)}</div>
                    {qualityLabel && <div className="t-body-sm" style={{ color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>Stream: {qualityLabel}</div>}
                    <div className="t-body-sm" style={{ color: 'rgba(255,255,255,0.6)', marginTop: 4 }}>ID: {song.id}</div>
                  </div>
                  <button className="btn-secondary" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }} onClick={() => song.artists?.[0]?.id && onOpenArtist(song.artists[0].id, song.artists[0].name)}>
                    <PrismIcon name="Account" size={16} /> View Artist
                  </button>
                  <button className="btn-secondary" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }} onClick={() => onUpdateSettings({ singOn: !settings.singOn })}>
                    <PrismIcon name="Mic" size={16} /> {settings.singOn ? 'Turn off Sing (Karaoke)' : 'Enable Sing (Vocal Remover)'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lyrics source picker modal */}
      {sourceModalOpen && (
        <div className="overlay-backdrop" onClick={() => setSourceModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="t-headline-sm" style={{ margin: 0 }}>Lyrics sources</h3>
              <button className="icon-btn" onClick={() => setSourceModalOpen(false)}><PrismIcon name="Close" size={18} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                className="menu-item"
                style={{ background: !settings.lyricsSource ? 'color-mix(in srgb, var(--primary) 18%, transparent)' : 'var(--tile-surface)', padding: '10px 14px' }}
                onClick={() => { onUpdateSettings({ lyricsSource: '' }); setSourceModalOpen(false); }}
              >
                <PrismIcon name="Sparkle" size={16} /> Auto (Best synced)
              </button>
              {candidates.map((c, idx) => (
                <button
                  key={`${c.source}-${idx}`}
                  className="menu-item"
                  style={{ background: 'var(--tile-surface)', padding: '10px 14px', justifyContent: 'space-between' }}
                  onClick={() => { setLyrics(c); onUpdateSettings({ lyricsSource: c.source }); setSourceModalOpen(false); }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <PrismIcon name="Lyrics" size={16} /> {c.source}
                  </span>
                  <span className="title-badge">{c.wordSynced ? 'WORD SYNC' : c.synced ? 'SYNCED' : 'PLAIN'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const QueueRow: React.FC<{
  song: Song;
  active: boolean;
  played: boolean;
  showLen: boolean;
  djTag?: string;
  onClick: () => void;
  onRemove?: () => void;
  onMoveUp?: () => void;
}> = ({ song, active, played, showLen, djTag, onClick, onRemove, onMoveUp }) => (
  <div
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '6px 8px',
      borderRadius: 10,
      background: active ? 'rgba(255,255,255,0.12)' : 'transparent',
      opacity: played ? 0.52 : 1,
      cursor: 'pointer',
    }}
  >
    <CoverArt src={song.thumbnail} seed={song.title} size={38} radius="8px" hiRes={120} />
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="t-title-sm ellipsis" style={{ color: '#fff', fontSize: 13 }}>{song.title}</div>
      <div className="t-body-sm ellipsis" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11.5 }}>{song.artistText}</div>
    </div>
    {djTag && (
      <span
        className="tnum"
        style={{
          fontSize: 10,
          fontWeight: 600,
          padding: '2px 6px',
          borderRadius: 99,
          background: 'rgba(255,255,255,0.12)',
          color: 'rgba(255,255,255,0.85)',
          whiteSpace: 'nowrap',
        }}
      >
        {djTag}
      </span>
    )}
    {showLen && song.durationSec > 0 && (
      <span className="t-label-sm tnum" style={{ color: 'rgba(255,255,255,0.5)' }}>{formatTime(song.durationSec)}</span>
    )}
    {onMoveUp && (
      <button onClick={(e) => { e.stopPropagation(); onMoveUp(); }} title="Move up" style={{ color: 'rgba(255,255,255,0.5)', display: 'flex', padding: 3 }}>
        <PrismIcon name="TrendingUp" size={13} />
      </button>
    )}
    {onRemove && (
      <button onClick={(e) => { e.stopPropagation(); onRemove(); }} title="Remove" style={{ color: 'rgba(255,255,255,0.5)', display: 'flex', padding: 3 }}>
        <PrismIcon name="Close" size={13} />
      </button>
    )}
  </div>
);
