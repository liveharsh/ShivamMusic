import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { CanvasArtwork } from '../lib/types';
import { CoverArt } from './CoverArt';

interface AnimatedCoverProps {
  src?: string | null;
  seed?: string;
  canvas: CanvasArtwork | null;
  playing: boolean;
  radius?: string;
  size?: number | string;
  fallbackMotion?: boolean;
  reduceMotion?: boolean;
  showBadge?: boolean;
  hiRes?: number;
  isBackdrop?: boolean;
  style?: React.CSSProperties;
}

export const AnimatedCover: React.FC<AnimatedCoverProps> = ({
  src,
  seed = 'shivam',
  canvas,
  playing,
  radius = '18px',
  size = '100%',
  fallbackMotion = true,
  reduceMotion = false,
  showBadge = true,
  hiRes = 900,
  isBackdrop = false,
  style,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);

  // Attach HLS or MP4 video stream
  useEffect(() => {
    setVideoReady(false);
    const video = videoRef.current;
    if (!video || !canvas?.url || reduceMotion) return;

    let hls: Hls | null = null;
    const url = canvas.url;
    const isHls = canvas.kind === 'hls' || url.includes('.m3u8');

    if (isHls && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 10,
      });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (playing) video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal && canvas.fallbackUrl && hls) {
          hls.loadSource(canvas.fallbackUrl);
        }
      });
    } else if (isHls && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      if (playing) video.play().catch(() => {});
    } else {
      video.src = url;
      if (playing) video.play().catch(() => {});
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
      if (video) {
        video.removeAttribute('src');
        video.load();
      }
    };
  }, [canvas?.url, canvas?.kind, reduceMotion]);

  // Keep video play/pause synced with music playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !canvas?.url || reduceMotion) return;
    if (playing) video.play().catch(() => {});
    else video.pause();
  }, [playing, canvas?.url, reduceMotion]);

  const useFallbackAnim = !canvas && fallbackMotion && !reduceMotion && !isBackdrop;

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: radius,
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* Still cover layer underneath (always visible until motion frame decodes) */}
      <div
        className={useFallbackAnim ? `cover-ambient-motion ${playing ? 'playing' : ''}` : undefined}
        style={{ width: '100%', height: '100%' }}
      >
        <CoverArt src={src} seed={seed} size="100%" radius={radius} hiRes={hiRes} />
      </div>

      {/* Subtle prism sheen over fallback motion cover */}
      {useFallbackAnim && playing && <div className="cover-sheen-sweep" />}

      {/* Real Apple Music / Tidal / ViVi Canvas looping motion video */}
      {canvas?.url && !reduceMotion && (
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          autoPlay={playing}
          onCanPlay={() => setVideoReady(true)}
          onLoadedData={() => setVideoReady(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: videoReady ? 1 : 0,
            transition: 'opacity 0.65s ease',
            pointerEvents: 'none',
            borderRadius: radius,
          }}
        />
      )}

      {/* Subtle badge when live official motion artwork is playing */}
      {showBadge && !isBackdrop && canvas && videoReady && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            padding: '3px 9px',
            borderRadius: 999,
            background: 'rgba(0,0,0,0.48)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.2)',
            color: 'rgba(255,255,255,0.9)',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: '#3DDC97',
              boxShadow: '0 0 8px #3DDC97',
            }}
          />
          {canvas.source} Motion
        </div>
      )}
    </div>
  );
};
