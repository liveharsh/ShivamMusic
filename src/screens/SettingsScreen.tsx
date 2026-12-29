import React, { useState } from 'react';
import { AppSettings, SavedLook, StoreData } from '../lib/types';
import {
  ACCENT_SWATCHES,
  BUILTIN_LOOKS,
  DEFAULT_SETTINGS,
  FONT_OPTIONS,
  SPECTRUM_PRESETS,
  decodeLookCode,
  encodeLookCode,
} from '../lib/theme';
import { PrismIcon } from '../lib/icons';
import { EqualizerWidget } from '../components/EqualizerWidget';

interface SettingsScreenProps {
  initialPage?: string;
  settings: AppSettings;
  savedLooks: SavedLook[];
  storeSnapshot: StoreData;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onSaveLook: (name: string) => void;
  onDeleteLook: (id: string) => void;
  onImportBackup: (data: StoreData) => void;
  onResetAll: (preserveLibrary: boolean) => void;
  onToast: (msg: string) => void;
}

const PAGES = [
  { key: 'looks', label: 'Looks', icon: 'Palette', group: 'Make it yours' },
  { key: 'theme_colors', label: 'Theme & colors', icon: 'Sun', group: 'Make it yours' },
  { key: 'text_icons', label: 'Text & icons', icon: 'Signature', group: 'Make it yours' },
  { key: 'player', label: 'Player', icon: 'Play', group: 'Make it yours' },
  { key: 'lyrics_sing', label: 'Lyrics & Sing', icon: 'Lyrics', group: 'Make it yours' },
  { key: 'home_library', label: 'Home & library', icon: 'Home', group: 'Make it yours' },
  { key: 'tabs_mini_player', label: 'Sidebar & player bar', icon: 'Edit', group: 'Make it yours' },
  { key: 'playback', label: 'Playback', icon: 'PlaylistPlay', group: 'Listening' },
  { key: 'sound_quality', label: 'Sound & Equalizer', icon: 'Equalizer', group: 'Listening' },
  { key: 'keys_mouse', label: 'Keys & mouse', icon: 'Touch', group: 'Listening' },
  { key: 'backup_about', label: 'Data & backup', icon: 'Save', group: 'App' },
];

const SwitchRow: React.FC<{ title: string; desc?: string; checked: boolean; onToggle: () => void }> = ({ title, desc, checked, onToggle }) => (
  <div className="settings-row">
    <div style={{ minWidth: 0 }}>
      <div className="t-title-sm">{title}</div>
      {desc && <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)', marginTop: 2 }}>{desc}</div>}
    </div>
    <button className={`prism-switch ${checked ? 'on' : ''}`} onClick={onToggle} role="switch" aria-checked={checked} />
  </div>
);

const ChoiceRow: React.FC<{ title: string; desc?: string; options: { value: any; label: string }[]; value: any; onChange: (v: any) => void }> = ({ title, desc, options, value, onChange }) => (
  <div className="settings-row" style={{ flexWrap: 'wrap' }}>
    <div style={{ minWidth: 160, flex: 1 }}>
      <div className="t-title-sm">{title}</div>
      {desc && <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)', marginTop: 2 }}>{desc}</div>}
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          className={`pill-chip ${value === o.value ? 'active' : ''}`}
          style={{ padding: '5px 11px', fontSize: 12 }}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  </div>
);

const SliderRow: React.FC<{ title: string; valueText: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }> = ({ title, valueText, min, max, step, value, onChange }) => (
  <div className="settings-row">
    <div style={{ minWidth: 140 }}>
      <div className="t-title-sm">{title}</div>
      <div className="t-label-sm tnum" style={{ color: 'var(--primary)', marginTop: 2 }}>{valueText}</div>
    </div>
    <input
      type="range"
      className="prism-range"
      style={{ width: 200 }}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  initialPage = 'looks',
  settings,
  savedLooks,
  storeSnapshot,
  onUpdate,
  onSaveLook,
  onDeleteLook,
  onImportBackup,
  onResetAll,
  onToast,
}) => {
  const [page, setPage] = useState(initialPage);
  const [lookName, setLookName] = useState('');
  const [codeInput, setCodeInput] = useState('');

  const groups = ['Make it yours', 'Listening', 'App'];

  return (
    <div className="page-pad" style={{ display: 'flex', gap: 28, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      {/* Settings Nav */}
      <div style={{ width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <h1 className="t-headline-md" style={{ margin: '0 0 12px 10px' }}>Settings</h1>
        {groups.map((g) => (
          <div key={g} style={{ marginBottom: 12 }}>
            <div className="t-label-sm" style={{ color: 'var(--keycap-text)', padding: '4px 10px 6px', textTransform: 'uppercase' }}>{g}</div>
            {PAGES.filter((p) => p.group === g).map((p) => (
              <button
                key={p.key}
                className={`nav-item ${page === p.key ? 'active lifted marked' : ''}`}
                onClick={() => setPage(p.key)}
                style={{ fontSize: 13.5, padding: '8px 12px' }}
              >
                <PrismIcon name={p.icon} size={16} />
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Settings Content */}
      <div style={{ flex: 1, minWidth: 300, maxWidth: 780 }}>
        {page === 'looks' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Looks</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12, marginBottom: 20 }}>
              {BUILTIN_LOOKS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => { onUpdate(l.settings); onToast(`Applied look: ${l.name}`); }}
                  style={{
                    background: 'var(--tile-surface)',
                    border: '1px solid var(--sidebar-border)',
                    borderRadius: 18,
                    padding: 16,
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                    {l.swatch.map((c) => (
                      <div key={c} style={{ width: 24, height: 24, borderRadius: '50%', background: c, border: '1px solid rgba(255,255,255,0.2)' }} />
                    ))}
                  </div>
                  <div className="t-title-sm">{l.name}</div>
                  <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)', marginTop: 4 }}>{l.desc}</div>
                </button>
              ))}
            </div>

            <div className="settings-group">
              <div className="settings-row" style={{ flexWrap: 'wrap' }}>
                <input
                  value={lookName}
                  onChange={(e) => setLookName(e.target.value)}
                  placeholder="Save current setup as a Look..."
                  style={{ flex: 1, minWidth: 180, padding: '9px 12px', borderRadius: 10, border: '1px solid var(--chip-border)', background: 'var(--search-field-bg)', color: 'var(--on-surface)', outline: 'none' }}
                />
                <button
                  className="btn-primary"
                  style={{ padding: '8px 16px', fontSize: 13 }}
                  disabled={!lookName.trim()}
                  onClick={() => { onSaveLook(lookName.trim()); setLookName(''); }}
                >
                  Save Look
                </button>
              </div>
              {savedLooks.map((l) => (
                <div key={l.id} className="settings-row">
                  <button style={{ flex: 1, textAlign: 'left' }} onClick={() => { onUpdate(l.settings); onToast(`Applied ${l.name}`); }}>
                    <div className="t-title-sm">{l.name}</div>
                  </button>
                  <button className="icon-btn" onClick={() => onDeleteLook(l.id)}><PrismIcon name="Delete" size={16} /></button>
                </div>
              ))}
            </div>

            <div className="settings-group">
              <div className="settings-row" style={{ flexWrap: 'wrap' }}>
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Paste SHIVAM-... look code"
                  style={{ flex: 1, minWidth: 180, padding: '9px 12px', borderRadius: 10, border: '1px solid var(--chip-border)', background: 'var(--search-field-bg)', color: 'var(--on-surface)', outline: 'none' }}
                />
                <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: 13 }} onClick={() => { navigator.clipboard?.writeText(encodeLookCode(settings)); onToast('Look code copied!'); }}>
                  Copy code
                </button>
                <button
                  className="btn-primary"
                  style={{ padding: '8px 14px', fontSize: 13 }}
                  disabled={!codeInput.trim()}
                  onClick={() => {
                    const p = decodeLookCode(codeInput);
                    if (p) { onUpdate(p); setCodeInput(''); onToast('Look code imported!'); }
                    else onToast('Invalid look code');
                  }}
                >
                  Import
                </button>
              </div>
            </div>
          </div>
        )}

        {page === 'theme_colors' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Theme & colors</h2>
            <div className="settings-group">
              <ChoiceRow title="Appearance" value={settings.themeMode} onChange={(v) => onUpdate({ themeMode: v })} options={[{ value: 'DARK', label: 'Dark' }, { value: 'LIGHT', label: 'Light' }, { value: 'SYSTEM', label: 'System' }]} />
              <SwitchRow title="Pure black (OLED)" desc="True #000000 backgrounds in dark mode" checked={settings.pureBlack} onToggle={() => onUpdate({ pureBlack: !settings.pureBlack })} />
              <ChoiceRow title="Color source" value={settings.colorSource} onChange={(v) => onUpdate({ colorSource: v })} options={[{ value: 'ARTWORK', label: 'Playing cover' }, { value: 'CUSTOM', label: 'Custom accent' }]} />
              <div className="settings-row" style={{ flexWrap: 'wrap' }}>
                <div className="t-title-sm">Accent swatches</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => onUpdate({ colorSource: 'CUSTOM', accent: hex })}
                      style={{
                        width: 26, height: 26, borderRadius: '50%', background: hex,
                        border: settings.accent === hex && settings.colorSource === 'CUSTOM' ? '2.5px solid #fff' : '1px solid rgba(255,255,255,0.22)',
                      }}
                    />
                  ))}
                </div>
              </div>
              <ChoiceRow title="Artwork swatch" value={settings.artworkSwatch} onChange={(v) => onUpdate({ artworkSwatch: v })} options={[{ value: 'VIBRANT', label: 'Vibrant' }, { value: 'MUTED', label: 'Muted' }, { value: 'DOMINANT', label: 'Dominant' }]} />
            </div>

            <div className="settings-group">
              <ChoiceRow title="Light style" value={settings.lightStyle} onChange={(v) => onUpdate({ lightStyle: v })} options={[{ value: 'SPECTRUM', label: 'Spectrum' }, { value: 'WHITE', label: 'White light' }]} />
              <ChoiceRow title="Spectrum preset" value={settings.spectrumPreset} onChange={(v) => onUpdate({ lightStyle: 'SPECTRUM', spectrumPreset: v })} options={SPECTRUM_PRESETS.map((p) => ({ value: p.key, label: p.label.replace('Shivam ', '') }))} />
              <SwitchRow title="Banded spectrum" desc="Sharp color steps instead of smooth gradient" checked={settings.spectrumBands} onToggle={() => onUpdate({ spectrumBands: !settings.spectrumBands })} />
              <ChoiceRow title="Contrast" value={settings.contrast} onChange={(v) => onUpdate({ contrast: v })} options={[{ value: 0, label: 'Standard' }, { value: 1, label: 'Medium' }, { value: 2, label: 'High' }]} />
            </div>

            <div className="settings-group">
              <ChoiceRow title="Page background" value={settings.backdropStyle} onChange={(v) => onUpdate({ backdropStyle: v })} options={[{ value: 'DEFAULT', label: 'Clean' }, { value: 'AURORA', label: 'Aurora' }, { value: 'MESH', label: 'Prism Mesh' }, { value: 'AMBIENT', label: 'Ambient Cover' }]} />
              <SwitchRow title="Animate backdrop" checked={settings.backdropMotion} onToggle={() => onUpdate({ backdropMotion: !settings.backdropMotion })} />
              <SliderRow title="Glass blur" valueText={`${settings.glassBlur}px`} min={0} max={42} step={2} value={settings.glassBlur} onChange={(v) => onUpdate({ glassBlur: v })} />
              <SliderRow title="Cover frost strength" valueText={`${Math.round(settings.frostStrength * 100)}%`} min={0.1} max={0.7} step={0.02} value={settings.frostStrength} onChange={(v) => onUpdate({ frostStrength: v })} />
            </div>
          </div>
        )}

        {page === 'text_icons' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Text & icons</h2>
            <div className="settings-group">
              <ChoiceRow title="App font" value={settings.fontChoice} onChange={(v) => onUpdate({ fontChoice: v })} options={FONT_OPTIONS.map((f) => ({ value: f.value, label: f.label.split(' ')[0] }))} />
              <SwitchRow title="Classic heavy typography" desc="Bold tight headings instead of Spectrum light" checked={settings.classicType} onToggle={() => onUpdate({ classicType: !settings.classicType })} />
              <ChoiceRow title="Page title size" value={settings.titleSize} onChange={(v) => onUpdate({ titleSize: v })} options={[{ value: 'SMALL', label: 'Small' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'LARGE', label: 'Large' }]} />
              <SliderRow title="Text scale" valueText={`${Math.round(settings.textScale * 100)}%`} min={0.85} max={1.2} step={0.05} value={settings.textScale} onChange={(v) => onUpdate({ textScale: v })} />
              <SliderRow title="Corner roundness" valueText={`${settings.cornerScale.toFixed(2)}x`} min={0} max={1.6} step={0.1} value={settings.cornerScale} onChange={(v) => onUpdate({ cornerScale: v })} />
              <ChoiceRow title="Song covers" value={settings.songShape} onChange={(v) => onUpdate({ songShape: v })} options={[{ value: 'ROUNDED', label: 'Rounded' }, { value: 'SQUARE', label: 'Square' }, { value: 'CIRCLE', label: 'Circle' }, { value: 'SQUIRCLE', label: 'Squircle' }]} />
              <ChoiceRow title="Album covers" value={settings.albumShape} onChange={(v) => onUpdate({ albumShape: v })} options={[{ value: 'ROUNDED', label: 'Rounded' }, { value: 'SQUARE', label: 'Square' }, { value: 'SQUIRCLE', label: 'Squircle' }]} />
              <ChoiceRow title="Artist pictures" value={settings.artistShape} onChange={(v) => onUpdate({ artistShape: v })} options={[{ value: 'CIRCLE', label: 'Circle' }, { value: 'ROUNDED', label: 'Rounded' }, { value: 'SQUARE', label: 'Square' }]} />
              <SwitchRow title="Reduce motion" checked={settings.reduceMotion} onToggle={() => onUpdate({ reduceMotion: !settings.reduceMotion })} />
            </div>
          </div>
        )}

        {page === 'player' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Full Player</h2>
            <div className="settings-group">
              <ChoiceRow title="Player layout" value={settings.playerLayout} onChange={(v) => onUpdate({ playerLayout: v })} options={[{ value: 'DEFAULT', label: 'Cover' }, { value: 'VINYL', label: 'Vinyl' }, { value: 'CASSETTE', label: 'Cassette' }, { value: 'MINIMAL', label: 'Minimal' }]} />
              <SwitchRow title="Music video background (Song / Video)" desc="Plays the exact matching official music video behind the player, synced to the song" checked={settings.videoModeEnabled !== false} onToggle={() => onUpdate({ videoModeEnabled: settings.videoModeEnabled === false })} />
              <SwitchRow title="Animated Covers (Motion Artwork)" desc="Fetches live looping covers from Apple Music, Tidal & ViVi Canvas" checked={settings.animatedCovers} onToggle={() => onUpdate({ animatedCovers: !settings.animatedCovers })} />
              <SwitchRow title="Full-window animated backdrop" desc="Show the looping animated artwork behind the whole player" checked={settings.canvasFullWindow} onToggle={() => onUpdate({ canvasFullWindow: !settings.canvasFullWindow })} />
              <SwitchRow title="Ambient cover motion fallback" desc="Gentle breathing zoom & light sheen when no official motion cover exists" checked={settings.canvasFallbackMotion} onToggle={() => onUpdate({ canvasFallbackMotion: !settings.canvasFallbackMotion })} />
              <SwitchRow title="Vinyl tonearm" checked={settings.tonearm} onToggle={() => onUpdate({ tonearm: !settings.tonearm })} />
              <SwitchRow title="Full-bleed backdrop" checked={settings.fullBleedArtwork} onToggle={() => onUpdate({ fullBleedArtwork: !settings.fullBleedArtwork })} />
              <ChoiceRow title="Visualizer" desc="Live Web Audio FFT animation" value={settings.visualizer} onChange={(v) => onUpdate({ visualizer: v })} options={[{ value: 'OFF', label: 'Off' }, { value: 'BARS', label: 'Bars' }, { value: 'WAVE', label: 'Wave' }, { value: 'GLOW', label: 'Glow' }, { value: 'RING', label: 'Ring' }]} />
              <ChoiceRow title="Progress color" value={settings.scrubberColor} onChange={(v) => onUpdate({ scrubberColor: v })} options={[{ value: 'SPECTRUM', label: 'Spectrum' }, { value: 'WHITE', label: 'White' }, { value: 'ACCENT', label: 'Accent' }, { value: 'COVER', label: 'Cover' }]} />
              <ChoiceRow title="Progress knob" value={settings.scrubberThumb} onChange={(v) => onUpdate({ scrubberThumb: v })} options={[{ value: 'DOT', label: 'Dot' }, { value: 'LINE', label: 'Line' }, { value: 'RING', label: 'Ring' }, { value: 'NONE', label: 'None' }]} />
              <ChoiceRow title="Play button style" value={settings.transportStyle} onChange={(v) => onUpdate({ transportStyle: v })} options={[{ value: 'BUTTON', label: 'Filled' }, { value: 'RINGS', label: 'Glass Ring' }, { value: 'GLYPHS', label: 'Minimal' }]} />
              <SwitchRow title="Spectrum play ring" checked={settings.playRing} onToggle={() => onUpdate({ playRing: !settings.playRing })} />
              <ChoiceRow title="Title alignment" value={settings.titleAlign} onChange={(v) => onUpdate({ titleAlign: v })} options={[{ value: 'LEFT', label: 'Left' }, { value: 'CENTER', label: 'Center' }]} />
              <SwitchRow title="Scroll long titles" checked={settings.titleScroll} onToggle={() => onUpdate({ titleScroll: !settings.titleScroll })} />
              <SwitchRow title="Buttons inside pill capsule" checked={settings.buttonsPill} onToggle={() => onUpdate({ buttonsPill: !settings.buttonsPill })} />
              <SwitchRow title="Show song lengths in queue" checked={settings.queueLengths} onToggle={() => onUpdate({ queueLengths: !settings.queueLengths })} />
            </div>
          </div>
        )}

        {page === 'lyrics_sing' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Lyrics & Sing</h2>
            <div className="settings-group">
              <ChoiceRow title="Active line color" value={settings.lyricsColor} onChange={(v) => onUpdate({ lyricsColor: v })} options={[{ value: 'WHITE', label: 'White' }, { value: 'SPECTRUM', label: 'Spectrum' }, { value: 'ACCENT', label: 'Accent' }, { value: 'COVER', label: 'Cover' }]} />
              <ChoiceRow title="Alignment" value={settings.lyricsAlign} onChange={(v) => onUpdate({ lyricsAlign: v })} options={[{ value: 'LEFT', label: 'Left' }, { value: 'CENTER', label: 'Center' }]} />
              <SliderRow title="Lyrics size" valueText={`${Math.round(settings.lyricsSize * 100)}%`} min={0.75} max={1.45} step={0.05} value={settings.lyricsSize} onChange={(v) => onUpdate({ lyricsSize: v })} />
              <SwitchRow title="Focus blur inactive lines" checked={settings.lyricsBlur} onToggle={() => onUpdate({ lyricsBlur: !settings.lyricsBlur })} />
              <SwitchRow title="Uppercase lyrics" checked={settings.lyricsUppercase} onToggle={() => onUpdate({ lyricsUppercase: !settings.lyricsUppercase })} />
              <SliderRow title="Timing offset" valueText={`${(settings.lyricsOffsetMs / 1000).toFixed(2)}s`} min={-3000} max={3000} step={100} value={settings.lyricsOffsetMs} onChange={(v) => onUpdate({ lyricsOffsetMs: v })} />
            </div>
            <div className="settings-group">
              <SwitchRow title="Sing mode (Karaoke vocal removal)" desc="Real-time Web Audio mid-channel vocal suppression" checked={settings.singOn} onToggle={() => onUpdate({ singOn: !settings.singOn })} />
              <SliderRow title="Vocal suppression strength" valueText={`${Math.round(settings.singVocalRemoval * 100)}%`} min={0.2} max={1} step={0.05} value={settings.singVocalRemoval} onChange={(v) => onUpdate({ singVocalRemoval: v })} />
            </div>
          </div>
        )}

        {page === 'home_library' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Home & library</h2>
            <div className="settings-group">
              <ChoiceRow title="Top header" value={settings.homeHeader} onChange={(v) => onUpdate({ homeHeader: v })} options={[{ value: 'GREETING', label: 'Greeting' }, { value: 'NOW_PLAYING', label: 'Now playing art' }, { value: 'NONE', label: 'Hidden' }]} />
              <div className="settings-row">
                <div className="t-title-sm">Your name</div>
                <input
                  value={settings.accountName}
                  onChange={(e) => onUpdate({ accountName: e.target.value })}
                  style={{ width: 180, padding: '7px 10px', borderRadius: 10, border: '1px solid var(--chip-border)', background: 'var(--search-field-bg)', color: 'var(--on-surface)', outline: 'none' }}
                />
              </div>
              <SwitchRow title="Show greeting name" checked={settings.greetingShowName} onToggle={() => onUpdate({ greetingShowName: !settings.greetingShowName })} />
              <SwitchRow title="Show Continue pill" checked={settings.continueLine} onToggle={() => onUpdate({ continueLine: !settings.continueLine })} />
              <SwitchRow title="Shortcut tiles" checked={settings.homeShowTiles} onToggle={() => onUpdate({ homeShowTiles: !settings.homeShowTiles })} />
              <SwitchRow title="Quick picks" checked={settings.homeShowQuickPicks} onToggle={() => onUpdate({ homeShowQuickPicks: !settings.homeShowQuickPicks })} />
              <SwitchRow title="Quick picks start radio" checked={settings.quickPicksRadio} onToggle={() => onUpdate({ quickPicksRadio: !settings.quickPicksRadio })} />
              <SwitchRow title="Recently played" checked={settings.homeShowRecent} onToggle={() => onUpdate({ homeShowRecent: !settings.homeShowRecent })} />
              <SwitchRow title="Speed dial mosaic" checked={settings.homeShowSpeedDial} onToggle={() => onUpdate({ homeShowSpeedDial: !settings.homeShowSpeedDial })} />
              <ChoiceRow title="Speed dial rows" value={settings.speedDialRows} onChange={(v) => onUpdate({ speedDialRows: v })} options={[{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 6, label: '6' }]} />
            </div>
          </div>
        )}

        {page === 'tabs_mini_player' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Sidebar & player bar</h2>
            <div className="settings-group">
              <ChoiceRow title="Sidebar style" value={settings.navStyle} onChange={(v) => onUpdate({ navStyle: v })} options={[{ value: 'DOCKED', label: 'Docked' }, { value: 'FLOATING', label: 'Floating' }, { value: 'MINIMAL', label: 'Minimal rail' }]} />
              <ChoiceRow title="Sidebar labels" value={settings.navLabels} onChange={(v) => onUpdate({ navLabels: v })} options={[{ value: 'ALWAYS', label: 'Always' }, { value: 'SELECTED', label: 'Selected' }, { value: 'NEVER', label: 'Icons only' }, { value: 'WORDS', label: 'Words only' }]} />
              <ChoiceRow title="Sidebar size" value={settings.navSize} onChange={(v) => onUpdate({ navSize: v })} options={[{ value: 'COMPACT', label: 'Compact' }, { value: 'STANDARD', label: 'Standard' }, { value: 'TALL', label: 'Tall' }]} />
              <SwitchRow title="Spectrum selection mark" checked={settings.navMarkShown} onToggle={() => onUpdate({ navMarkShown: !settings.navMarkShown })} />
              <SwitchRow title="Join sidebar & player bar" checked={settings.miniJoined} onToggle={() => onUpdate({ miniJoined: !settings.miniJoined })} />
            </div>
            <div className="settings-group">
              <ChoiceRow title="Player bar style" value={settings.miniPlayerStyle} onChange={(v) => onUpdate({ miniPlayerStyle: v })} options={[{ value: 'CARD', label: 'Card' }, { value: 'SLIM', label: 'Slim' }, { value: 'PILL', label: 'Pill' }]} />
              <ChoiceRow title="Progress display" value={settings.miniProgress} onChange={(v) => onUpdate({ miniProgress: v })} options={[{ value: 'LINE', label: 'Line' }, { value: 'FILL', label: 'Fill bar' }, { value: 'NONE', label: 'Hidden' }]} />
              <ChoiceRow title="Progress color" value={settings.miniProgressColor} onChange={(v) => onUpdate({ miniProgressColor: v })} options={[{ value: 'SPECTRUM', label: 'Spectrum' }, { value: 'WHITE', label: 'White' }, { value: 'ACCENT', label: 'Accent' }, { value: 'COVER', label: 'Cover' }]} />
              <SwitchRow title="Tint bar with cover color" checked={settings.miniCoverColor} onToggle={() => onUpdate({ miniCoverColor: !settings.miniCoverColor })} />
              <SwitchRow title="Large bar cover" checked={settings.miniLargeCover} onToggle={() => onUpdate({ miniLargeCover: !settings.miniLargeCover })} />
            </div>
          </div>
        )}

        {page === 'playback' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Playback</h2>
            <div className="settings-group">
              <SwitchRow title="Auto-radio when queue ends" desc="Continuously queue similar songs from YouTube Music" checked={settings.autoRadio} onToggle={() => onUpdate({ autoRadio: !settings.autoRadio })} />
              <SliderRow title="Playback speed" valueText={`${settings.playbackSpeed.toFixed(2)}x`} min={0.5} max={2} step={0.05} value={settings.playbackSpeed} onChange={(v) => onUpdate({ playbackSpeed: v })} />
              <SliderRow title="Crossfade duration" valueText={settings.crossfadeSec === 0 ? 'Off' : `${settings.crossfadeSec}s`} min={0} max={12} step={1} value={settings.crossfadeSec} onChange={(v) => onUpdate({ crossfadeSec: v })} />
              <SwitchRow title="Hide explicit songs" checked={settings.explicitHide} onToggle={() => onUpdate({ explicitHide: !settings.explicitHide })} />
              <SwitchRow title="Pause listening history" checked={settings.pauseHistory} onToggle={() => onUpdate({ pauseHistory: !settings.pauseHistory })} />
            </div>
          </div>
        )}

        {page === 'sound_quality' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Sound & Equalizer</h2>
            <div className="settings-group" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <div className="t-title-md">10-Band Web Audio Equalizer</div>
                  <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Drag across the curve to shape your sound live</div>
                </div>
                <button className={`prism-switch ${settings.eqEnabled ? 'on' : ''}`} onClick={() => onUpdate({ eqEnabled: !settings.eqEnabled })} />
              </div>
              <EqualizerWidget settings={settings} onChange={onUpdate} />
            </div>
            <div className="settings-group">
              <ChoiceRow title="Streaming quality" value={settings.audioQuality} onChange={(v) => onUpdate({ audioQuality: v })} options={[{ value: 'LOW', label: 'Low' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HIGH', label: 'High' }]} />
              <SliderRow title="Preamp gain" valueText={`${settings.eqPreamp >= 0 ? '+' : ''}${settings.eqPreamp} dB`} min={-6} max={6} step={0.5} value={settings.eqPreamp} onChange={(v) => onUpdate({ eqPreamp: v })} />
              <SliderRow title="Bass Boost" valueText={`+${settings.bassBoost} dB`} min={0} max={12} step={1} value={settings.bassBoost} onChange={(v) => onUpdate({ bassBoost: v })} />
              <SwitchRow title="Spatial audio enhancer" checked={settings.spatial} onToggle={() => onUpdate({ spatial: !settings.spatial })} />
              <SliderRow title="Spatial width" valueText={`${Math.round(settings.spatialAmount * 100)}%`} min={0} max={1} step={0.05} value={settings.spatialAmount} onChange={(v) => onUpdate({ spatialAmount: v })} />
            </div>
          </div>
        )}

        {page === 'keys_mouse' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Keys & mouse</h2>
            <div className="settings-group">
              <ChoiceRow title="Click full player cover" value={settings.coverClickAction} onChange={(v) => onUpdate({ coverClickAction: v })} options={[{ value: 'PLAY_PAUSE', label: 'Play / Pause' }, { value: 'LYRICS', label: 'Toggle lyrics' }, { value: 'FULL_BLEED', label: 'Full-bleed' }, { value: 'NONE', label: 'Nothing' }]} />
              <ChoiceRow title="Double-click cover" value={settings.coverDoubleClickAction} onChange={(v) => onUpdate({ coverDoubleClickAction: v })} options={[{ value: 'LIKE', label: 'Like' }, { value: 'SEEK_10', label: 'Seek +10s' }, { value: 'PLAY_PAUSE', label: 'Play / Pause' }, { value: 'NONE', label: 'Nothing' }]} />
            </div>
          </div>
        )}

        {page === 'backup_about' && (
          <div>
            <h2 className="t-display-sm" style={{ margin: '0 0 16px' }}>Data & backup</h2>
            <div className="settings-group">
              <div className="settings-row">
                <div>
                  <div className="t-title-sm">Export JSON backup</div>
                  <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Save likes, playlists, Replay history, Looks & settings</div>
                </div>
                <button
                  className="btn-primary"
                  style={{ padding: '7px 14px', fontSize: 13 }}
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(storeSnapshot, null, 2)], { type: 'application/json' });
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = `shivam-music-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    onToast('Backup downloaded!');
                  }}
                >
                  Export
                </button>
              </div>
              <div className="settings-row">
                <div>
                  <div className="t-title-sm">Import JSON backup</div>
                  <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Restore from a previous Shivam Music export</div>
                </div>
                <label className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13, cursor: 'pointer' }}>
                  Import
                  <input
                    type="file"
                    accept="application/json"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const parsed = JSON.parse(await f.text());
                        onImportBackup(parsed);
                        onToast('Backup restored!');
                      } catch {
                        onToast('Invalid backup file');
                      }
                    }}
                  />
                </label>
              </div>
              <div className="settings-row">
                <div>
                  <div className="t-title-sm">Reset appearance settings</div>
                  <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Keep library & playlists, reset look to defaults</div>
                </div>
                <button className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => { onUpdate(DEFAULT_SETTINGS); onToast('Settings reset to defaults'); }}>
                  Reset UI
                </button>
              </div>
              <div className="settings-row">
                <div>
                  <div className="t-title-sm" style={{ color: '#FF5C72' }}>Reset history & cache</div>
                  <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>Clears plays & searches while keeping your playlists</div>
                </div>
                <button className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13, color: '#FF5C72' }} onClick={() => onResetAll(true)}>
                  Clear history
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
