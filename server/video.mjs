// Exact port of Prism's MusicVideoMatch (never caches failed/rate-limited lookups, never hammers search)
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const MATCH_CACHE_FILE = path.join(DATA_DIR, 'video-match-cache.json');

const NEVER = [
  /\bkaraoke\b/i,
  /\binstrumental\b/i,
  /\breaction\b/i,
  /\btutorial\b/i,
  /\blesson\b/i,
  /\bguitar cover\b/i,
  /\bpiano cover\b/i,
  /\bdrum cover\b/i,
  /\bcover\b/i,
  /\bslowed\b/i,
  /\bsped up\b/i,
  /\bnightcore\b/i,
  /\breverb\b/i,
  /\bbass boosted\b/i,
  /\b8d\b/i,
  /\blyric(?:s)? video\b/i,
  /\blyrical\b/i,
  /\bstatus\b/i,
  /\bshorts\b/i,
  /\bremix\b/i,
  /\blive\b/i,
  /\bconcert\b/i,
  /\bacoustic\b/i,
  /\bteaser\b/i,
  /\btrailer\b/i,
  /\bmaking of\b/i,
  /\bbehind the scenes\b/i,
  /\binterview\b/i,
];

const LABEL_WORDS = /(?:records|recordings|music group|entertainment|label|vevo|t-series|sony music|zee music|yrf|saregama|tips|speed records|desi melodies)/i;

function norm(s = '') {
  return String(s)
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]|【.*?】/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function coreTitle(title = '', artistNames = []) {
  let t = String(title)
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]|【.*?】/g, ' ')
    .split(' | ')[0]
    .split(' // ')[0]
    .replace(/\s+(?:ft\.?|feat\.?|featuring)\s+.*$/i, ' ')
    .replace(/\b(?:official|music|video|videoclip|clip|hd|4k|hq|remastered|remaster|visualizer|mv|m\/v|full|song|audio)\b/gi, ' ');
  t = norm(t);
  const sorted = [...new Set(artistNames.map((n) => norm(n)).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  for (const n of sorted) {
    if (t !== n && t.includes(n)) t = t.replace(n, '');
  }
  return t;
}

function isOfficialChannel(channelName = '', artistNames = []) {
  const c = norm(channelName).replace(/(?:vevo|official|music|topic)$/i, '');
  if (!c) return false;
  return artistNames.some((a) => {
    const an = norm(a);
    return an && (c === an || c.includes(an) || an.includes(c));
  });
}

let matchCache = {};
let saveTimer = null;

function loadCache() {
  try {
    if (fs.existsSync(MATCH_CACHE_FILE)) {
      matchCache = JSON.parse(fs.readFileSync(MATCH_CACHE_FILE, 'utf-8')) || {};
    }
  } catch {
    matchCache = {};
  }
}
loadCache();

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = MATCH_CACHE_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(matchCache), 'utf-8');
      fs.renameSync(tmp, MATCH_CACHE_FILE);
    } catch {}
  }, 1200);
}

function parseDurSec(dur) {
  if (!dur) return 0;
  if (typeof dur === 'number') return dur;
  if (typeof dur.seconds === 'number') return dur.seconds;
  const txt = typeof dur === 'string' ? dur : dur.text || '';
  const m = String(txt).match(/(\d+:)?\d{1,2}:\d{2}/);
  if (!m) return 0;
  return m[0].split(':').map((n) => parseInt(n, 10)).reduce((a, b) => a * 60 + b, 0);
}

function pickBestCandidate(song, candidates) {
  const songTitleRaw = String(song.title || '').toLowerCase();
  const wantCore = coreTitle(song.title, []);
  const artists = String(song.artist || '')
    .split(/,|&|feat\.|ft\./i)
    .map((a) => a.trim())
    .filter(Boolean);
  const songDur = Number(song.durationSec || 0);
  if (!wantCore || !artists.length) return null;

  const scored = [];
  for (const v of candidates) {
    if (!v?.id || !v?.title) continue;
    const vtLow = v.title.toLowerCase();
    const chLow = String(v.channel || '').toLowerCase();

    if (NEVER.some((rx) => rx.test(vtLow) && !rx.test(songTitleRaw))) continue;

    const gotCore = coreTitle(v.title, [...artists, v.channel || '']);
    const titleExact = gotCore === wantCore;
    const titleClose = gotCore && wantCore && (gotCore.includes(wantCore) || wantCore.includes(gotCore));
    if (!titleExact && !titleClose) continue;

    const vDur = Number(v.durationSec || 0);
    if (songDur > 0 && vDur > 0 && Math.abs(vDur - songDur) > 70) continue;

    let score = titleExact ? 10 : 4;
    if (v.id === song.videoId) score += 2;
    const byArtist = isOfficialChannel(v.channel, artists);
    const byLabel = LABEL_WORDS.test(chLow);
    const saysOfficial = /\bofficial\b|\bmusic video\b|\bmv\b/i.test(vtLow);
    const mentionsArtist = artists.some((a) => norm(v.title).includes(norm(a)));

    if (byArtist) score += 9;
    else if (byLabel && (mentionsArtist || titleExact)) score += 8;
    else if (mentionsArtist && saysOfficial) score += 6;
    else if (!mentionsArtist) continue;

    if (saysOfficial) score += 5;
    if (/\bofficial (?:music )?video\b/i.test(vtLow)) score += 4;
    if (songDur > 0 && vDur > 0) {
      const diff = Math.abs(vDur - songDur);
      if (diff <= 5) score += 5;
      else if (diff <= 15) score += 3;
    }
    if (v.isYtmVideo) score += 3;

    scored.push({ ...v, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored[0] || null;
}

function findAll(root, key, out = []) {
  if (!root || typeof root !== 'object') return out;
  if (Array.isArray(root)) {
    for (const x of root) findAll(x, key, out);
    return out;
  }
  for (const [k, v] of Object.entries(root)) {
    if (k === key && v != null) out.push(v);
    else findAll(v, key, out);
  }
  return out;
}

function runsText(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  if (Array.isArray(obj.runs)) return obj.runs.map((r) => r.text || '').join('');
  return '';
}

export async function findMusicVideoForSong(yt, song, { authPost = null, checkOwnVideo = null } = {}) {
  const key = song.videoId || `${norm(song.artist)}::${norm(song.title)}`;
  const cached = matchCache[key];
  if (cached && cached.video && Date.now() - cached.at < 30 * 86_400_000) {
    return { video: cached.video, rateLimited: false };
  }

  // 1. Check if the currently playing videoId itself ALREADY has a real moving music video (not static cover art!)
  // Real MV 720p MP4 bitrate is ~400kbps-1.5Mbps, whereas a static album art track is ~40-80kbps.
  if (song.videoId && checkOwnVideo) {
    try {
      const own = await checkOwnVideo(song.videoId);
      if (own && own.bitrate >= 250_000) {
        const res = {
          videoId: song.videoId,
          title: own.title || song.title,
          channel: song.artist || '',
          durationSec: own.durationSec || song.durationSec || 0,
        };
        matchCache[key] = { video: res, at: Date.now() };
        scheduleSave();
        return { video: res, rateLimited: false };
      }
    } catch {}
  }

  // 2. Search YouTube Music videos (using authenticated session if logged in, otherwise single clean yt.music.search call)
  const primaryArtist = String(song.artist || '').split(',')[0].trim();
  const cleanSong = String(song.title || '').replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const q = `${cleanSong} ${primaryArtist}`.trim();
  const candidates = [];
  const seen = new Set();
  let rateLimited = false;

  if (authPost) {
    try {
      // YouTube Music video filter params ("EgWKAQIQAWoKEAkQChADEAUQBA%3D%3D" = Videos)
      const data = await authPost('search', { query: q, params: 'EgWKAQIQAWoKEAkQChADEAUQBA==' });
      for (const row of findAll(data, 'musicResponsiveListItemRenderer')) {
        const id =
          row?.playlistItemData?.videoId ||
          row?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const title = runsText(row?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
        const meta = runsText(row?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
        candidates.push({
          id,
          title,
          channel: meta.split('•')[0]?.trim() || '',
          durationSec: parseDurSec(meta),
          isYtmVideo: true,
        });
      }
    } catch (e) {
      if (String(e.message).includes('403') || String(e.message).includes('429')) rateLimited = true;
    }
  }

  if (!candidates.length && !rateLimited) {
    try {
      const ym = await yt.music.search(q, { type: 'video' });
      for (const sec of ym?.contents || []) {
        for (const item of sec?.contents || []) {
          const id = item?.id || item?.video_id;
          if (!id || seen.has(id)) continue;
          seen.add(id);
          candidates.push({
            id,
            title: typeof item.title === 'string' ? item.title : item.title?.text || '',
            channel: (item.artists || item.authors || []).map((a) => a.name || a).join(', '),
            durationSec: parseDurSec(item.duration),
            isYtmVideo: true,
          });
        }
      }
    } catch (e) {
      // Do NOT retry or hammer on 403/429 anti-bot response
      if (String(e.message).includes('403') || String(e.message).includes('429')) rateLimited = true;
    }
  }

  const best = pickBestCandidate(song, candidates);
  const result = best ? { videoId: best.id, title: best.title, channel: best.channel, durationSec: best.durationSec } : null;
  if (result) {
    matchCache[key] = { video: result, at: Date.now() };
    scheduleSave();
  }
  return { video: result, rateLimited };
}
