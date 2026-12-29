// Multi-source synced lyrics fetcher (LRCLIB, NetEase, KuGou, Better Lyrics/LyricsPlus, YouTube Music fallback)

const UA = 'ShivamMusic/1.9.1 (https://github.com/Yigder/Prism)';

function norm(s = '') {
  return String(s)
    .toLowerCase()
    .replace(/\(.*?(official|video|audio|lyric|lyrics|visualizer|remaster|feat\.|ft\.|hd|4k).*?\)/gi, '')
    .replace(/\[.*?(official|video|audio|lyric|lyrics|visualizer|remaster|hd|4k).*?\]/gi, '')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseLrc(raw = '') {
  if (!raw || typeof raw !== 'string') return [];
  const lines = [];
  const timeTag = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const wordTag = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>\s*([^<]*)/g;

  for (const row of raw.split(/\r?\n/)) {
    const trimmed = row.trim();
    if (!trimmed) continue;
    if (/^\[(ti|ar|al|by|offset|length|re|ve):/i.test(trimmed)) continue;

    const times = [];
    let m;
    timeTag.lastIndex = 0;
    while ((m = timeTag.exec(trimmed)) !== null) {
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const fracStr = m[3] || '0';
      const ms = fracStr.length === 1 ? parseInt(fracStr, 10) * 100
        : fracStr.length === 2 ? parseInt(fracStr, 10) * 10
        : parseInt(fracStr.slice(0, 3), 10);
      times.push(min * 60000 + sec * 1000 + ms);
    }
    if (!times.length) continue;

    const afterTags = trimmed.replace(timeTag, '').trim();
    // Parse optional enhanced LRC word timestamps <mm:ss.xx>word
    const words = [];
    if (afterTags.includes('<')) {
      let wm;
      wordTag.lastIndex = 0;
      while ((wm = wordTag.exec(afterTags)) !== null) {
        const wText = wm[4];
        if (!wText) continue;
        const wMin = parseInt(wm[1], 10);
        const wSec = parseInt(wm[2], 10);
        const wFrac = wm[3] || '0';
        const wMs = wFrac.length === 1 ? parseInt(wFrac, 10) * 100
          : wFrac.length === 2 ? parseInt(wFrac, 10) * 10
          : parseInt(wFrac.slice(0, 3), 10);
        words.push({ startMs: wMin * 60000 + wSec * 1000 + wMs, text: wText });
      }
      for (let i = 0; i < words.length; i++) {
        words[i].endMs = i + 1 < words.length ? words[i + 1].startMs : words[i].startMs + 600;
      }
    }

    const plainText = afterTags.replace(/<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g, '').replace(/\s+/g, ' ').trim();
    for (const timeMs of times) {
      lines.push({
        timeMs,
        text: plainText,
        isGap: !plainText,
        words: words.length > 0 ? words : undefined,
      });
    }
  }
  lines.sort((a, b) => a.timeMs - b.timeMs);
  return lines;
}

export function plainToLines(raw = '') {
  return String(raw)
    .split(/\r?\n/)
    .map((text, idx) => ({ timeMs: idx * 3500, text: text.trim(), isGap: !text.trim() }));
}

async function fetchJson(url, opts = {}, timeoutMs = 6000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...opts,
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, ...(opts.headers || {}) },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function durationScore(candidateSec, targetSec) {
  if (!targetSec || !candidateSec) return 0;
  const diff = Math.abs(candidateSec - targetSec);
  if (diff <= 2) return 4;
  if (diff <= 5) return 2;
  if (diff <= 10) return 0;
  return -Math.min(10, Math.floor(diff / 5));
}

async function fromLrclib({ title, artist, album, duration }) {
  const cleanTitle = title.replace(/\s*\(.*?(official|video|audio|lyric|visualizer|remaster).*?\)/gi, '').trim();
  const cleanArtist = artist.split(/,|&|feat\.|ft\./i)[0].trim();

  // Direct get first
  const params = new URLSearchParams({ track_name: cleanTitle, artist_name: cleanArtist });
  if (album) params.set('album_name', album);
  if (duration > 0) params.set('duration', String(Math.round(duration)));
  const direct = await fetchJson(`https://lrclib.net/api/get?${params.toString()}`);
  if (direct && (direct.syncedLyrics || direct.plainLyrics)) {
    const synced = Boolean(direct.syncedLyrics);
    const lines = synced ? parseLrc(direct.syncedLyrics) : plainToLines(direct.plainLyrics);
    if (lines.length) {
      return {
        source: 'LRCLIB',
        synced,
        wordSynced: lines.some((l) => l.words && l.words.length > 0),
        lines,
        plain: direct.plainLyrics || lines.map((l) => l.text).join('\n'),
        rawLrc: direct.syncedLyrics || '',
      };
    }
  }

  // Fallback search
  const q = new URLSearchParams({ track_name: cleanTitle, artist_name: cleanArtist });
  const hits = await fetchJson(`https://lrclib.net/api/search?${q.toString()}`);
  if (!Array.isArray(hits) || !hits.length) return null;

  const targetT = norm(cleanTitle);
  const targetA = norm(cleanArtist);
  let best = null;
  let bestScore = -999;

  for (const h of hits) {
    if (!h.syncedLyrics && !h.plainLyrics) continue;
    let score = 0;
    const ht = norm(h.trackName);
    const ha = norm(h.artistName);
    if (ht === targetT) score += 6;
    else if (ht.includes(targetT) || targetT.includes(ht)) score += 3;
    if (ha === targetA) score += 5;
    else if (ha.includes(targetA) || targetA.includes(ha)) score += 2;
    if (h.syncedLyrics) score += 4;
    score += durationScore(h.duration, duration);
    if (score > bestScore) {
      bestScore = score;
      best = h;
    }
  }
  if (!best || bestScore < 4) return null;
  const synced = Boolean(best.syncedLyrics);
  const lines = synced ? parseLrc(best.syncedLyrics) : plainToLines(best.plainLyrics);
  if (!lines.length) return null;
  return {
    source: 'LRCLIB',
    synced,
    wordSynced: lines.some((l) => l.words && l.words.length > 0),
    lines,
    plain: best.plainLyrics || lines.map((l) => l.text).join('\n'),
    rawLrc: best.syncedLyrics || '',
  };
}

async function fromNetease({ title, artist, duration }) {
  const cleanTitle = title.replace(/\s*\(.*?(official|video|audio|lyric).*?\)/gi, '').trim();
  const cleanArtist = artist.split(/,|&|feat\.|ft\./i)[0].trim();
  const q = encodeURIComponent(`${cleanTitle} ${cleanArtist}`.trim());
  const data = await fetchJson(
    `https://music.163.com/api/search/get/web?s=${q}&type=1&limit=6`,
    { headers: { Referer: 'https://music.163.com/' } },
    5500,
  );
  const songs = data?.result?.songs || [];
  if (!songs.length) return null;

  const targetT = norm(cleanTitle);
  const targetA = norm(cleanArtist);
  let pick = null;
  let bestScore = -999;
  for (const s of songs) {
    let score = 0;
    const st = norm(s.name);
    const sa = norm((s.artists || []).map((a) => a.name).join(' '));
    if (st === targetT) score += 6;
    else if (st.includes(targetT) || targetT.includes(st)) score += 3;
    if (sa.includes(targetA) || targetA.includes(sa)) score += 4;
    score += durationScore((s.duration || 0) / 1000, duration);
    if (score > bestScore) {
      bestScore = score;
      pick = s;
    }
  }
  if (!pick || bestScore < 4) return null;

  const lrcData = await fetchJson(
    `https://music.163.com/api/song/lyric?id=${pick.id}&lv=1&kv=1&tv=-1`,
    { headers: { Referer: 'https://music.163.com/' } },
    5500,
  );
  const rawLrc = lrcData?.lrc?.lyric || '';
  if (!rawLrc) return null;
  const lines = parseLrc(rawLrc);
  if (!lines.length) return null;
  return {
    source: 'NetEase',
    synced: true,
    wordSynced: false,
    lines,
    plain: lines.map((l) => l.text).join('\n'),
    rawLrc,
  };
}

async function fromKugou({ title, artist, duration }) {
  const cleanTitle = title.replace(/\s*\(.*?(official|video|audio|lyric).*?\)/gi, '').trim();
  const cleanArtist = artist.split(/,|&|feat\.|ft\./i)[0].trim();
  const q = encodeURIComponent(`${cleanTitle} ${cleanArtist}`.trim());
  const durMs = duration > 0 ? Math.round(duration * 1000) : 0;
  const search = await fetchJson(
    `https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=${q}&duration=${durMs}&hash=`,
    {},
    5500,
  );
  const cand = search?.candidates?.[0];
  if (!cand?.id || !cand?.accesskey) return null;
  const dl = await fetchJson(
    `https://krcs.kugou.com/download?ver=1&client=pc&id=${cand.id}&accesskey=${cand.accesskey}&fmt=lrc&charset=utf8`,
    {},
    5500,
  );
  if (!dl?.content) return null;
  const rawLrc = Buffer.from(dl.content, 'base64').toString('utf-8');
  const lines = parseLrc(rawLrc);
  if (!lines.length) return null;
  return {
    source: 'KuGou',
    synced: true,
    wordSynced: false,
    lines,
    plain: lines.map((l) => l.text).join('\n'),
    rawLrc,
  };
}

async function fromBetterLyrics({ title, artist, album, duration }) {
  const params = new URLSearchParams({ s: title, a: artist });
  if (album) params.set('al', album);
  if (duration > 0) params.set('d', String(Math.round(duration)));
  const data = await fetchJson(`https://lyrics-api.boidu.dev/getLyrics?${params.toString()}`, {}, 5000);
  if (!data?.ttml && !data?.lyrics) return null;
  if (data.lyrics && Array.isArray(data.lyrics)) {
    const lines = data.lyrics.map((l) => ({
      timeMs: Number(l.startTimeMs || l.timeMs || 0),
      text: String(l.words || l.text || '').trim(),
      isGap: !String(l.words || l.text || '').trim(),
    }));
    if (lines.length) return { source: 'Better Lyrics', synced: true, wordSynced: false, lines, plain: lines.map((l) => l.text).join('\n'), rawLrc: '' };
  }
  return null;
}

export async function fetchAllLyricsCandidates(meta, ytmLyrics = null) {
  const tasks = [
    fromLrclib(meta).catch(() => null),
    fromNetease(meta).catch(() => null),
    fromKugou(meta).catch(() => null),
    fromBetterLyrics(meta).catch(() => null),
  ];
  const results = (await Promise.all(tasks)).filter(Boolean);
  if (ytmLyrics) {
    results.push({
      source: 'YouTube Music',
      synced: false,
      wordSynced: false,
      lines: plainToLines(ytmLyrics),
      plain: ytmLyrics,
      rawLrc: '',
    });
  }
  return results;
}

export async function fetchLyrics(meta, preferredSource = '', ytmLyrics = null) {
  if (preferredSource === 'YouTube Music' && ytmLyrics) {
    return { source: 'YouTube Music', synced: false, wordSynced: false, lines: plainToLines(ytmLyrics), plain: ytmLyrics, rawLrc: '' };
  }
  if (preferredSource === 'LRCLIB') {
    const r = await fromLrclib(meta);
    if (r) return r;
  } else if (preferredSource === 'NetEase') {
    const r = await fromNetease(meta);
    if (r) return r;
  } else if (preferredSource === 'KuGou') {
    const r = await fromKugou(meta);
    if (r) return r;
  } else if (preferredSource === 'Better Lyrics') {
    const r = await fromBetterLyrics(meta);
    if (r) return r;
  }

  // Parallel race with preference for synced lyrics
  const candidates = await fetchAllLyricsCandidates(meta, ytmLyrics);
  if (!candidates.length) return null;
  const wordSynced = candidates.find((c) => c.wordSynced);
  if (wordSynced) return wordSynced;
  const synced = candidates.find((c) => c.synced);
  if (synced) return synced;
  return candidates[0];
}
