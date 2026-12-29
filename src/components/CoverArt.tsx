import React, { useState } from 'react';
import { PrismIcon } from '../lib/icons';

const PLACEHOLDER_GRADIENTS = [
  ['#C0392B', '#F39C12'],
  ['#355C7D', '#6C5B7B'],
  ['#F8B195', '#F67280'],
  ['#2A9D8F', '#E9C46A'],
  ['#264653', '#2A9D8F'],
  ['#1E3C72', '#2A5298'],
  ['#6A3093', '#A044FF'],
  ['#0F2027', '#2C5364'],
  ['#C94B4B', '#4B134F'],
  ['#134E5E', '#71B280'],
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function hiResArt(url?: string | null, size = 544): string | null {
  if (!url) return null;
  if (url.includes('googleusercontent.com') || url.includes('ggpht.com')) {
    return url.replace(/=w\d+-h\d+[^&]*/i, `=w${size}-h${size}-l90-rj`).replace(/=s\d+[^&]*/i, `=s${size}`);
  }
  return url;
}

interface CoverArtProps {
  src?: string | null;
  seed?: string;
  size?: number | string;
  radius?: string;
  spectrum?: boolean;
  icon?: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  hiRes?: number;
}

export const CoverArt: React.FC<CoverArtProps> = ({
  src,
  seed = 'shivam',
  size = 48,
  radius = '10px',
  spectrum = false,
  icon,
  alt = '',
  className,
  style,
  hiRes = 544,
}) => {
  const [failed, setFailed] = useState(false);
  const resolved = !failed && src ? hiResArt(src, hiRes) : null;
  const pair = PLACEHOLDER_GRADIENTS[hashString(seed) % PLACEHOLDER_GRADIENTS.length];
  const numericSize = typeof size === 'number' ? size : 48;

  const baseStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: radius,
    flexShrink: 0,
    overflow: 'hidden',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: spectrum
      ? 'conic-gradient(from 0deg, #FF4D5E, #FF9F43, #FFD84D, #3DDC97, #36B8FF, #7C5CFF, #FF4D5E)'
      : `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`,
    ...style,
  };

  if (resolved && !spectrum) {
    return (
      <div className={className} style={baseStyle}>
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    );
  }

  return (
    <div className={className} style={baseStyle}>
      {spectrum && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at 30% 30%, rgba(255,255,255,0.28), rgba(0,0,0,0.35))',
          }}
        />
      )}
      <PrismIcon
        name={icon || (spectrum ? 'Heart' : 'MusicNote')}
        size={Math.max(14, Math.min(48, Math.round(numericSize * 0.42)))}
        filled={spectrum}
        style={{ color: 'rgba(255,255,255,0.92)', position: 'relative', zIndex: 1 }}
      />
    </div>
  );
};
