import React, { useRef } from 'react';
import { AppSettings } from '../lib/types';
import { EQ_LABELS, EQ_PRESETS } from '../lib/theme';

interface EqualizerWidgetProps {
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
}

export const EqualizerWidget: React.FC<EqualizerWidgetProps> = ({ settings, onChange }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const bands = settings.eqBands?.length === 10 ? settings.eqBands : EQ_PRESETS.Flat;

  const width = 620;
  const height = 180;
  const padY = 20;
  const maxDb = 12;

  const xAt = (i: number) => ((i + 0.5) / 10) * width;
  const yAt = (db: number) => height / 2 - (db / maxDb) * (height / 2 - padY);

  const pathD = bands
    .map((db, i) => {
      const x = xAt(i);
      const y = yAt(db);
      if (i === 0) return `M ${x} ${y}`;
      const px = xAt(i - 1);
      const py = yAt(bands[i - 1]);
      return `C ${px + (x - px) / 2} ${py}, ${px + (x - px) / 2} ${y}, ${x} ${y}`;
    })
    .join(' ');

  const updateFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const band = Math.min(9, Math.max(0, Math.floor((x / rect.width) * 10)));
    const rawDb = ((rect.height / 2 - y) / (rect.height / 2 - 14)) * maxDb;
    const db = Math.round(Math.max(-maxDb, Math.min(maxDb, rawDb)) * 2) / 2;
    const next = [...bands];
    next[band] = db;
    onChange({ eqEnabled: true, eqPreset: 'Custom', eqBands: next });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          background: 'var(--surface-container-low)',
          border: '1px solid var(--sidebar-border)',
          borderRadius: 16,
          padding: 14,
          touchAction: 'none',
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 180, display: 'block', cursor: 'crosshair' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1) updateFromPointer(e.clientX, e.clientY);
          }}
        >
          <defs>
            <linearGradient id="eq-grad" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor="var(--spectrum-0)" />
              <stop offset="50%" stopColor="var(--spectrum-3)" />
              <stop offset="100%" stopColor="var(--spectrum-5)" />
            </linearGradient>
          </defs>
          {/* Grid lines */}
          {[-12, -6, 0, 6, 12].map((db) => (
            <line
              key={db}
              x1={0}
              x2={width}
              y1={yAt(db)}
              y2={yAt(db)}
              stroke={db === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)'}
              strokeDasharray={db === 0 ? '' : '4 4'}
            />
          ))}
          {bands.map((_, i) => (
            <line
              key={i}
              x1={xAt(i)}
              x2={xAt(i)}
              y1={padY}
              y2={height - padY}
              stroke="rgba(255,255,255,0.06)"
            />
          ))}
          {/* Curve */}
          <path d={pathD} fill="none" stroke="url(#eq-grad)" strokeWidth={3.5} strokeLinecap="round" opacity={settings.eqEnabled ? 1 : 0.35} />
          {/* Nodes */}
          {bands.map((db, i) => (
            <g key={i}>
              <circle cx={xAt(i)} cy={yAt(db)} r={7} fill={settings.eqEnabled ? 'var(--primary)' : 'var(--on-surface-variant)'} stroke="#fff" strokeWidth={2} />
            </g>
          ))}
        </svg>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', marginTop: 6, textAlign: 'center' }} className="t-label-sm tnum">
          {EQ_LABELS.map((label, i) => (
            <div key={label} style={{ color: 'var(--on-surface-variant)' }}>
              <div>{label}</div>
              <div style={{ fontSize: 10, color: settings.eqEnabled && bands[i] !== 0 ? 'var(--primary)' : 'var(--keycap-text)' }}>
                {bands[i] > 0 ? `+${bands[i]}` : bands[i]}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Presets */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {Object.entries(EQ_PRESETS).map(([name, vals]) => (
          <button
            key={name}
            className={`pill-chip ${settings.eqPreset === name ? 'active' : ''}`}
            style={{ fontSize: 12, padding: '5px 11px' }}
            onClick={() => onChange({ eqEnabled: name !== 'Flat', eqPreset: name, eqBands: [...vals] })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
};
