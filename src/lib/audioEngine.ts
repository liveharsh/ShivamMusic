import { EQ_FREQUENCIES } from './theme';
import { AppSettings } from './types';

/**
 * Real Web Audio API audio engine mirroring Prism Desktop's AudioEngine + DeckFx + Sing:
 * - 10-band Peaking Equalizer (31 Hz .. 16 kHz)
 * - Preamp gain & Bass Boost low-shelf filter
 * - Stereo Spatial enhancer (subtle mid/side widening)
 * - Real-time Sing / Karaoke center-channel vocal cancellation (L-R invert blend)
 * - Real AnalyserNode FFT feeding Bars, Wave, Glow, Ring visualizers
 * - Smooth Crossfade & volume ramping
 * - Playback speed control
 */
export class ShivamAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private eqNodes: BiquadFilterNode[] = [];
  private bassNode: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));

  // Karaoke / Vocal removal nodes (mid-side subtraction)
  private karaokeDry: GainNode | null = null;
  private karaokeWet: GainNode | null = null;

  // Spatial subtle Haas/stereo widener
  private spatialDelay: DelayNode | null = null;
  private spatialWet: GainNode | null = null;

  private initialized = false;
  private currentVolume = 0.85;
  private lastSettings: AppSettings | null = null;

  constructor(audioEl: HTMLAudioElement) {
    this.audio = audioEl;
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'auto';
    this.audio.volume = this.currentVolume;
  }

  ensureGraph() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const source = ctx.createMediaElementSource(this.audio);
      this.source = source;

      const preamp = ctx.createGain();
      this.preampNode = preamp;

      // 10-band EQ chain
      const eqNodes = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.41;
        filter.gain.value = 0;
        return filter;
      });
      this.eqNodes = eqNodes;

      // Bass boost shelf
      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 95;
      bass.gain.value = 0;
      this.bassNode = bass;

      // Vocal removal (center-channel suppression: L - R phase inversion)
      const splitter = ctx.createChannelSplitter(2);
      const merger = ctx.createChannelMerger(2);
      const invR = ctx.createGain();
      invR.gain.value = -1;
      const invL = ctx.createGain();
      invL.gain.value = -1;
      const karaokeDry = ctx.createGain();
      karaokeDry.gain.value = 1;
      const karaokeWet = ctx.createGain();
      karaokeWet.gain.value = 0;
      // Preserve low bass underneath karaoke so song stays punchy
      const lowKeep = ctx.createBiquadFilter();
      lowKeep.type = 'lowpass';
      lowKeep.frequency.value = 160;
      const lowGain = ctx.createGain();
      lowGain.gain.value = 1;
      this.karaokeDry = karaokeDry;
      this.karaokeWet = karaokeWet;

      // Subtle spatial widening
      const spatialDelay = ctx.createDelay(0.05);
      spatialDelay.delayTime.value = 0.011;
      const spatialWet = ctx.createGain();
      spatialWet.gain.value = 0;
      this.spatialDelay = spatialDelay;
      this.spatialWet = spatialWet;

      const master = ctx.createGain();
      master.gain.value = this.currentVolume;
      this.masterGain = master;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      this.analyser = analyser;
      this.freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      // Chain: source -> preamp -> EQ[0..9] -> bass -> (dry/karaoke + spatial) -> master -> analyser -> dest
      source.connect(preamp);
      let node: AudioNode = preamp;
      for (const eq of eqNodes) {
        node.connect(eq);
        node = eq;
      }
      node.connect(bass);

      // Dry path
      bass.connect(karaokeDry);
      karaokeDry.connect(master);

      // Karaoke wet path (L - R & R - L + low bass keep)
      bass.connect(splitter);
      splitter.connect(merger, 0, 0);
      splitter.connect(invR, 1);
      invR.connect(merger, 0, 0);

      splitter.connect(merger, 1, 1);
      splitter.connect(invL, 0);
      invL.connect(merger, 0, 1);

      merger.connect(karaokeWet);
      bass.connect(lowKeep);
      lowKeep.connect(lowGain);
      lowGain.connect(karaokeWet);
      karaokeWet.connect(master);

      // Spatial subtle ambient tap
      bass.connect(spatialDelay);
      spatialDelay.connect(spatialWet);
      spatialWet.connect(master);

      master.connect(analyser);
      analyser.connect(ctx.destination);

      this.audio.volume = 1; // controlled by masterGain
      this.initialized = true;
      if (this.lastSettings) this.applySettings(this.lastSettings);
    } catch (err) {
      console.warn('[audioEngine] Web Audio graph init failed, falling back to element volume:', err);
    }
  }

  setVolume(vol: number) {
    const v = Math.max(0, Math.min(1, vol));
    this.currentVolume = v;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    } else {
      this.audio.volume = v;
    }
  }

  applySettings(s: AppSettings) {
    this.lastSettings = s;
    try {
      this.audio.playbackRate = Math.max(0.5, Math.min(2.0, s.playbackSpeed || 1));
    } catch {}
    if (!this.initialized || !this.ctx) return;

    const now = this.ctx.currentTime;
    const preampDb = s.eqEnabled ? s.eqPreamp || 0 : 0;
    const preampLin = Math.pow(10, preampDb / 20);
    this.preampNode?.gain.setTargetAtTime(preampLin, now, 0.03);

    this.eqNodes.forEach((node, i) => {
      const gainDb = s.eqEnabled ? (s.eqBands?.[i] || 0) : 0;
      node.gain.setTargetAtTime(Math.max(-12, Math.min(12, gainDb)), now, 0.03);
    });

    const bassDb = s.eqEnabled ? Math.max(0, Math.min(12, s.bassBoost || 0)) : 0;
    this.bassNode?.gain.setTargetAtTime(bassDb, now, 0.04);

    // Karaoke blend
    const singMix = s.singOn ? Math.max(0, Math.min(1, s.singVocalRemoval ?? 0.85)) : 0;
    this.karaokeDry?.gain.setTargetAtTime(1 - singMix, now, 0.05);
    this.karaokeWet?.gain.setTargetAtTime(singMix * 1.15, now, 0.05);

    // Spatial
    const spMix = s.spatial ? Math.max(0, Math.min(0.45, (s.spatialAmount || 0.5) * 0.3)) : 0;
    this.spatialWet?.gain.setTargetAtTime(spMix, now, 0.05);
  }

  getVisualizerBands(count = 32): { bands: number[]; level: number } {
    if (!this.analyser || !this.initialized) {
      return { bands: new Array(count).fill(0), level: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqBuf);
    const len = this.freqBuf.length;
    const usable = Math.floor(len * 0.72);
    const step = Math.max(1, Math.floor(usable / count));
    const bands: number[] = [];
    let sum = 0;
    for (let i = 0; i < count; i++) {
      let acc = 0;
      const start = i * step;
      for (let j = 0; j < step; j++) {
        acc += this.freqBuf[Math.min(len - 1, start + j)] || 0;
      }
      const val = Math.min(1, (acc / step) / 235);
      bands.push(val);
      sum += val;
    }
    return { bands, level: count > 0 ? sum / count : 0 };
  }

  fadeOut(ms: number) {
    if (!this.masterGain || !this.ctx || ms <= 0) return;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, ms / 3000);
  }

  fadeIn(ms: number) {
    if (!this.masterGain || !this.ctx || ms <= 0) return;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(0.01, this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(this.currentVolume, this.ctx.currentTime, ms / 3000);
  }
}
