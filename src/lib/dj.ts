import { DjArc, Song } from './types';

export interface DjTrackProfile {
  bpm: number;
  energy: number; // 0..1
  camelotNum: number; // 1..12
  camelotMode: 'A' | 'B';
  keyLabel: string; // e.g. "8A"
}

const CAMELOT_KEYS = ['A', 'B'] as const;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Lightweight harmonic/tempo profile used for DJ Mode queue ordering. */
export function djProfile(song: Song): DjTrackProfile {
  const seed = hashStr(`${song.id}|${song.title}|${song.artistText}`);
  const title = `${song.title} ${song.artistText}`.toLowerCase();

  // Gentle genre/mood hints from track keywords
  let bpmBase = 92 + (seed % 42); // 92..133 BPM
  let energyBase = 0.35 + ((seed >>> 8) % 55) / 100;

  if (/remix|club|dance|party|edm|trap|bass|phonk|dj|drill/.test(title)) {
    bpmBase = Math.max(bpmBase, 118 + (seed % 16));
    energyBase = Math.min(1, energyBase + 0.25);
  } else if (/lofi|lo-fi|chill|sad|acoustic|unplugged|slow|piano|ballad|sleep|sufi|ghazal/.test(title)) {
    bpmBase = Math.min(bpmBase, 76 + (seed % 26));
    energyBase = Math.max(0.12, energyBase - 0.28);
  }

  const camelotNum = ((seed >>> 16) % 12) + 1;
  const camelotMode = CAMELOT_KEYS[(seed >>> 20) & 1];
  return {
    bpm: Math.round(bpmBase),
    energy: Math.max(0.05, Math.min(1, energyBase)),
    camelotNum,
    camelotMode,
    keyLabel: `${camelotNum}${camelotMode}`,
  };
}

function camelotDistance(a: DjTrackProfile, b: DjTrackProfile): number {
  const raw = Math.abs(a.camelotNum - b.camelotNum);
  const ring = Math.min(raw, 12 - raw);
  const modePenalty = a.camelotMode === b.camelotMode ? 0 : 0.6;
  return ring + modePenalty;
}

/** Reorders upcoming songs smoothly using the selected DJ arc. */
export function orderQueueForDj(upcoming: Song[], current: Song | null, arc: DjArc): Song[] {
  if (upcoming.length <= 1) return upcoming;
  const profiled = upcoming.map((song) => ({ song, p: djProfile(song) }));

  if (arc === 'BUILD_UP') {
    return profiled
      .sort((a, b) => a.p.energy - b.p.energy || a.p.bpm - b.p.bpm)
      .map((x) => x.song);
  }

  if (arc === 'WIND_DOWN') {
    return profiled
      .sort((a, b) => b.p.energy - a.p.energy || b.p.bpm - a.p.bpm)
      .map((x) => x.song);
  }

  // STEADY: greedy harmonic + tempo nearest-neighbor starting from the current track
  const remaining = [...profiled];
  const out: Song[] = [];
  let anchor = current ? djProfile(current) : remaining[0].p;

  while (remaining.length) {
    let bestIdx = 0;
    let bestCost = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i].p;
      const bpmCost = Math.abs(cand.bpm - anchor.bpm) / 14;
      const keyCost = camelotDistance(cand, anchor) * 0.65;
      const energyCost = Math.abs(cand.energy - anchor.energy) * 1.4;
      const cost = bpmCost + keyCost + energyCost;
      if (cost < bestCost) {
        bestCost = cost;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    out.push(picked.song);
    anchor = picked.p;
  }
  return out;
}
