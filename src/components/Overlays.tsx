import React, { useEffect, useState } from 'react';
import { CanvasArtwork, Song } from '../lib/types';
import { formatTime } from '../lib/api';
import { PrismIcon } from '../lib/icons';
import { hiResArt } from './CoverArt';
import { AnimatedCover } from './AnimatedCover';

// ---------------- AMBIENT / DESK SCREEN ----------------
export const AmbientScreen: React.FC<{
  song: Song | null;
  canvasArt: CanvasArtwork | null;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  reduceMotion?: boolean;
  onExit: () => void;
}> = ({ song, canvasArt, playing, positionSec, durationSec, reduceMotion = false, onExit }) => {
  const [clock, setClock] = useState(() => new Date());
  const [hover, setHover] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setHover(false), 3000);
    return () => clearTimeout(timer);
  }, [hover]);

  const timeStr = clock.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const pct = durationSec > 0 ? (positionSec / durationSec) * 100 : 0;

  return (
    <div className="ambient-screen" onMouseMove={() => setHover(true)} onClick={onExit}>
      {song?.thumbnail && (
        <img
          src={hiResArt(song.thumbnail, 800) || ''}
          alt=""
          style={{
            position: 'absolute',
            inset: '-15%',
            width: '130%',
            height: '130%',
            objectFit: 'cover',
            filter: 'blur(90px) brightness(0.32) saturate(1.4)',
            pointerEvents: 'none',
          }}
        />
      )}
      <div className="ambient-drift" style={{ position: 'relative', zIndex: 2 }}>
        <div className="t-display-lg tnum" style={{ fontSize: 64, fontWeight: 200, opacity: 0.9, marginBottom: 24 }}>
          {timeStr}
        </div>
        <div style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.65)', borderRadius: 24, overflow: 'hidden', marginBottom: 24 }}>
          <AnimatedCover
            src={song?.thumbnail}
            seed={song?.title}
            canvas={canvasArt}
            playing={playing}
            size={260}
            radius="24px"
            fallbackMotion
            reduceMotion={reduceMotion}
            hiRes={544}
          />
        </div>
        <div className="t-headline-md" style={{ color: '#fff', marginBottom: 6 }}>
          {song?.title || 'Shivam Music'}
        </div>
        <div className="t-body-md" style={{ color: 'rgba(255,255,255,0.65)', marginBottom: 18 }}>
          {song?.artistText || (playing ? 'Playing' : 'Paused')}
        </div>
        <div style={{ width: 280, height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: 'var(--spectrum-horiz-dark)' }} />
        </div>
      </div>

      {hover && (
        <button
          onClick={onExit}
          style={{
            position: 'fixed',
            top: 20,
            right: 24,
            zIndex: 10,
            padding: '7px 14px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.12)',
            border: '1px solid rgba(255,255,255,0.2)',
            color: '#fff',
            fontSize: 12,
          }}
        >
          Click or press Esc to exit
        </button>
      )}
    </div>
  );
};

// ---------------- MINI FLOATING PLAYER ----------------
export const MiniFloatingPlayer: React.FC<{
  song: Song | null;
  canvasArt: CanvasArtwork | null;
  playing: boolean;
  positionSec: number;
  durationSec: number;
  fallbackMotion?: boolean;
  reduceMotion?: boolean;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onExpand: () => void;
  onClose: () => void;
}> = ({ song, canvasArt, playing, positionSec, durationSec, fallbackMotion = true, reduceMotion = false, onTogglePlay, onPrevious, onNext, onExpand, onClose }) => {
  const pct = durationSec > 0 ? Math.min(100, (positionSec / durationSec) * 100) : 0;
  return (
    <div className="mini-window">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <AnimatedCover
          src={song?.thumbnail}
          seed={song?.title}
          canvas={canvasArt}
          playing={playing}
          size={48}
          radius="10px"
          fallbackMotion={fallbackMotion}
          reduceMotion={reduceMotion}
          showBadge={false}
          hiRes={220}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="t-title-sm ellipsis">{song?.title || 'Nothing playing'}</div>
          <div className="t-body-sm ellipsis" style={{ opacity: 0.72 }}>{song?.artistText || 'Shivam Music'}</div>
        </div>
        <button onClick={onExpand} title="Expand" style={{ opacity: 0.8, display: 'flex' }}><PrismIcon name="Expand" size={16} /></button>
        <button onClick={onClose} title="Close" style={{ opacity: 0.8, display: 'flex' }}><PrismIcon name="Close" size={16} /></button>
      </div>
      <div style={{ height: 3, borderRadius: 99, background: 'rgba(255,255,255,0.2)', overflow: 'hidden', marginBottom: 10 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--spectrum-horiz-dark)' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="t-label-sm tnum" style={{ opacity: 0.7 }}>{formatTime(positionSec)}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={onPrevious}><PrismIcon name="Previous" size={18} /></button>
          <button
            onClick={onTogglePlay}
            style={{ width: 34, height: 34, borderRadius: '50%', background: '#fff', color: '#111114', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <PrismIcon name={playing ? 'Pause' : 'Play'} size={16} filled />
          </button>
          <button onClick={onNext}><PrismIcon name="Next" size={18} /></button>
        </div>
        <span className="t-label-sm tnum" style={{ opacity: 0.7 }}>{formatTime(durationSec)}</span>
      </div>
    </div>
  );
};

// ---------------- SLEEP TIMER MODAL ----------------
export const SleepTimerModal: React.FC<{
  remainingSec: number | null;
  onSetMinutes: (min: number | null) => void;
  onClose: () => void;
}> = ({ remainingSec, onSetMinutes, onClose }) => (
  <div className="overlay-backdrop" onClick={onClose}>
    <div className="modal-card" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h3 className="t-headline-sm" style={{ margin: 0 }}>Sleep Timer</h3>
        <button className="icon-btn" onClick={onClose}><PrismIcon name="Close" size={18} /></button>
      </div>
      {remainingSec !== null && (
        <div className="t-body-md tnum" style={{ marginBottom: 14, color: 'var(--primary)' }}>
          Stopping playback in {formatTime(remainingSec)}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
        {[5, 10, 15, 30, 45, 60].map((m) => (
          <button key={m} className="btn-secondary" style={{ padding: '10px 8px' }} onClick={() => { onSetMinutes(m); onClose(); }}>
            {m} min
          </button>
        ))}
      </div>
      {remainingSec !== null && (
        <button className="btn-primary" style={{ width: '100%' }} onClick={() => { onSetMinutes(null); onClose(); }}>
          Turn off timer
        </button>
      )}
    </div>
  </div>
);
