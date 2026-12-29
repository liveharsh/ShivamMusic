import React from 'react';
import { ICON_SVGS } from './iconData';

const ALIASES: Record<string, string> = {
  Back: 'ArrowBack',
  Forward: 'ChevronRight',
  SkipPrevious: 'Previous',
  SkipNext: 'Next',
  HeartOutline: 'Heart',
  HeartFilled: 'Heart',
  Explore: 'Category',
  Compass: 'Category',
  Sparkle: 'AnimatedCover',
  MiniWindow: 'PictureInPicture',
  ThemeSun: 'Sun',
  ThemeMoon: 'Moon',
  Down: 'ChevronDown',
  Up: 'ChevronUp',
  Queue: 'QueueMusic',
  SidePanel: 'Queue',
  Person: 'Person',
  Account: 'Person',
  MusicNote: 'Song',
  Add: 'PlaylistAdd',
  Expand: 'Fullscreen',
  Save: 'DownloadCircle',
  Grid: 'Carousel',
};

interface PrismIconProps {
  name: string;
  size?: number;
  filled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  strokeWidth?: number;
}

export const PrismIcon: React.FC<PrismIconProps> = ({
  name,
  size = 18,
  filled = false,
  className,
  style,
}) => {
  const key = ICON_SVGS[name] ? name : ICON_SVGS[ALIASES[name] || ''] ? ALIASES[name] : 'Song';
  const raw = ICON_SVGS[key] || '';

  // Clean width/height attributes to control cleanly via props
  let processed = raw
    .replace(/width="[^"]*"/i, `width="${size}"`)
    .replace(/height="[^"]*"/i, `height="${size}"`);

  // Handle Prism SVG's built-in outline/filled classes
  if (filled) {
    processed = processed.replace(
      /<style>.*?<\/style>/i,
      '<style>.f{fill:currentColor;stroke:none}.o{fill:currentColor;fill-opacity:0.92;stroke:currentColor}</style>',
    );
  } else {
    processed = processed.replace(
      /<style>.*?<\/style>/i,
      '<style>.f{fill:currentColor;stroke:none}.o{fill:none;stroke:currentColor}</style>',
    );
  }

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        lineHeight: 0,
        ...style,
      }}
      dangerouslySetInnerHTML={{ __html: processed }}
      aria-hidden="true"
    />
  );
};

export const ShivamLogo: React.FC<{ size?: number; style?: React.CSSProperties }> = ({ size = 18, style }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="18 16 72 72"
    width={size}
    height={size}
    style={{ flexShrink: 0, display: 'block', ...style }}
    aria-label="Shivam Music"
  >
    <defs>
      <radialGradient id="sm-nav-bg" gradientUnits="userSpaceOnUse" cx="54" cy="40" r="84">
        <stop offset="0" stopColor="#1A1A22" />
        <stop offset="1" stopColor="#060609" />
      </radialGradient>
    </defs>
    <rect x="19" y="17" width="70" height="70" rx="16" fill="url(#sm-nav-bg)" />
    <g transform="translate(0,-2.5)" fill="none" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M49.67,37.5 A5,5 0 0 1 58.33,37.5 L75.07,66.5 A5,5 0 0 1 70.74,74 L37.26,74 A5,5 0 0 1 32.93,66.5 Z" stroke="#FFFFFF" />
      <path d="M41.4,59.5 L41.4,62.5" stroke="#FF4D5E" />
      <path d="M45.6,57 L45.6,65" stroke="#FF9F43" />
      <path d="M49.8,54 L49.8,68" stroke="#FFD84D" />
      <path d="M54,51 L54,71" stroke="#3DDC97" />
      <path d="M58.2,54 L58.2,68" stroke="#36B8FF" />
      <path d="M62.4,57 L62.4,65" stroke="#5A8BFF" />
      <path d="M66.6,59.5 L66.6,62.5" stroke="#7C5CFF" />
    </g>
  </svg>
);
