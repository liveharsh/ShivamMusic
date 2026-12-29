// Exact port of Prism's CanvasRepository (Apple Music, Tidal, ViVi Community Index, Apple Page Fallback)
import fs from 'node:fs';
import path from 'node:path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const CACHE_FILE = path.join(DATA_DIR, 'canvas-cache.json');
const DAY = 86_400_000;

const TITLE_NOISE = /\((?:from|official|lyrical|video|audio|feat\.?|ft\.?)[^)]*\)|\[[^\]]*\]|\b(?:official (?:video|audio|music video)|lyrical|4k video)\b/gi;
const ARTIST_SEP = /(?:\s*,\s*|\s*&\s*|\s+×\s+|\s+x\s+|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b|\bwith\b)/i;

function normalizeForMatch(s = '') {
  return String(s)
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanTitle(s = '') {
  const c = String(s).replace(TITLE_NOISE, ' ').split(' | ')[0].replace(/\s+/g, ' ').trim();
  return c || s;
}

function splitArtists(raw = '') {
  return String(raw)
    .split(ARTIST_SEP)
    .map((a) => normalizeForMatch(a))
    .filter(Boolean);
}

function isCompilation(name = '') {
  const low = name.toLowerCase();
  return ['playlist', 'essentials', 'dj mix', 'mixed', 'apple music', "today's hits", 'set list'].some((w) => low.includes(w));
}

// Persistent lookup cache
let cache = {};
let saveTimer = null;

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8')) || {};
    }
  } catch {
    cache = {};
  }
}
loadCache();

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = CACHE_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(cache), 'utf-8');
      fs.renameSync(tmp, CACHE_FILE);
    } catch {}
  }, 1500);
}

async function fetchText(url, headers = {}, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, ...headers } });
    if (!r.ok) return { text: null, bad: r.status === 408 || r.status === 429 || r.status >= 500 };
    return { text: await r.text(), bad: false };
  } catch {
    return { text: null, bad: true };
  } finally {
    clearTimeout(t);
  }
}

async function fetchJson(url, headers = {}, timeoutMs = 6500) {
  const { text, bad } = await fetchText(url, headers, timeoutMs);
  if (!text) return { data: null, bad };
  try {
    return { data: JSON.parse(text), bad: false };
  } catch {
    return { data: null, bad: true };
  }
}

// ---------------- 1. Apple Music Token + Catalog API ----------------
let appleToken = null;
let appleTokenExp = 0;
let appleTokenRetryAfter = 0;

function decodeB64Url(part) {
  const norm = part.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(norm, 'base64').toString('utf-8');
}

function jwtExpiry(jwt) {
  try {
    const m = decodeB64Url(jwt.split('.')[1]).match(/"exp"\s*:\s*(\d+)/);
    return m ? Number(m[1]) * 1000 : 0;
  } catch {
    return 0;
  }
}

function isWebPlayerJwt(jwt) {
  try {
    const parts = jwt.split('.');
    return decodeB64Url(parts[0]).includes('WebPlayKid') || decodeB64Url(parts[1]).includes('AMPWebPlay');
  } catch {
    return false;
  }
}

async function getAppleToken() {
  const now = Date.now();
  if (appleToken && now < appleTokenExp - 60_000) return appleToken;
  if (now < appleTokenRetryAfter) return null;

  const { text: html } = await fetchText('https://music.apple.com/us/browse', {}, 8000);
  if (html) {
    const scripts = [...new Set(html.match(/\/assets\/index(?:-legacy)?[~-][A-Za-z0-9_-]+\.js/g) || [])];
    for (const sc of scripts) {
      const { text: js } = await fetchText(`https://music.apple.com${sc}`, {}, 8000);
      if (!js) continue;
      const jwts = [...new Set(js.match(/ey[A-Za-z0-9_-]+\.ey[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) || [])]
        .map((j) => ({ j, exp: jwtExpiry(j) }))
        .filter((x) => x.exp > now);
      const pick = jwts.find((x) => isWebPlayerJwt(x.j)) || jwts[0];
      if (pick) {
        appleToken = pick.j;
        appleTokenExp = pick.exp;
        return appleToken;
      }
    }
  }
  appleTokenRetryAfter = now + 15 * 60_000;
  return null;
}

function extractMotionUrls(videoObj) {
  if (!videoObj) return null;
  const link = (key) => {
    const o = videoObj[key];
    return o?.video || o?.videoUrl || o?.hlsUrl || o?.url || null;
  };
  const square = link('motionDetailSquare') || link('motionSquareVideo1x1');
  const tall = link('motionDetailTall') || link('motionTallVideo3x4');
  const url = square || tall;
  if (!url) return null;
  return { url, fallbackUrl: square && tall ? tall : null, kind: url.includes('.m3u8') ? 'hls' : 'mp4' };
}

async function fromAppleCatalog(title, artist, album) {
  const bearer = await getAppleToken();
  if (!bearer) return { art: null, bad: true };
  const headers = {
    Authorization: `Bearer ${bearer}`,
    Origin: 'https://music.apple.com',
    Referer: 'https://music.apple.com/',
  };

  const term = `${artist} ${title}${album && !title.toLowerCase().includes(album.toLowerCase()) ? ' ' + album : ''}`;
  for (const sf of ['in', 'us']) {
    const u = new URL(`https://amp-api.music.apple.com/v1/catalog/${sf}/search`);
    u.searchParams.set('term', term);
    u.searchParams.set('types', 'songs');
    u.searchParams.set('limit', '10');
    u.searchParams.set('extend', 'editorialVideo');
    u.searchParams.set('include', 'albums');

    const { data, bad } = await fetchJson(u.toString(), headers);
    const hits = data?.results?.songs?.data || [];
    const wantTitle = normalizeForMatch(title);
    const wanted = splitArtists(artist);

    for (const hit of hits) {
      const a = hit?.attributes;
      if (!a?.name) continue;
      if (isCompilation(a.albumName || '')) continue;
      const hitArtists = splitArtists(a.artistName || '');
      if (!wanted.length || !wanted.some((w) => hitArtists.some((ha) => ha === w || ha.includes(w) || w.includes(ha)))) continue;
      const n = normalizeForMatch(a.name);
      if (n !== wantTitle && !n.startsWith(`${wantTitle} `) && !wantTitle.startsWith(`${n} `)) continue;

      const direct = extractMotionUrls(a.editorialVideo);
      if (direct) return { art: { ...direct, source: 'Apple Music', title: a.name, artist: a.artistName, album: a.albumName }, bad: false };

      const albumId =
        hit?.relationships?.albums?.data?.[0]?.id ||
        (a.url || '').match(/\/album\/[^/]+\/(\d+)/)?.[1];
      if (albumId) {
        const albUrl = `https://amp-api.music.apple.com/v1/catalog/${sf}/albums/${albumId}?extend=editorialVideo`;
        const { data: ad } = await fetchJson(albUrl, headers);
        const motion = extractMotionUrls(ad?.data?.[0]?.attributes?.editorialVideo);
        if (motion) return { art: { ...motion, source: 'Apple Music', title: a.name, artist: a.artistName, album: a.albumName }, bad: false };
      }
    }
    if (bad) return { art: null, bad: true };
  }
  return { art: null, bad: false };
}

// ---------------- 2. Apple Public Album Page Fallback ----------------
async function fromApplePage(artist, albumOrTitle) {
  const u = new URL('https://itunes.apple.com/search');
  u.searchParams.set('term', `${artist} ${albumOrTitle}`);
  u.searchParams.set('media', 'music');
  u.searchParams.set('entity', 'album');
  u.searchParams.set('limit', '5');
  const { data, bad } = await fetchJson(u.toString());
  const results = data?.results || [];
  const wanted = splitArtists(artist);
  const wantAlb = normalizeForMatch(albumOrTitle);
  const hit = results.find((r) => {
    const credited = splitArtists(r.artistName || '');
    const name = normalizeForMatch(r.collectionName || '');
    return wanted.some((w) => credited.some((c) => c === w || c.includes(w))) && (name === wantAlb || name.startsWith(wantAlb) || wantAlb.startsWith(name));
  });
  if (!hit?.collectionViewUrl) return { art: null, bad };

  const pageUrl = hit.collectionViewUrl.split('?')[0];
  const { text: html, bad: bad2 } = await fetchText(pageUrl);
  if (!html) return { art: null, bad: bad2 };
  const clean = html.replace(/\\u002F/g, '/').replace(/\\\//g, '/');
  const grab = (key) => clean.match(new RegExp(`"${key}"\\s*:\\s*\\{[^}]*?"video"\\s*:\\s*"(https://[^"]+\\.m3u8)"`))?.[1] || null;
  const square = grab('motionDetailSquare') || grab('motionSquareVideo1x1');
  if (!square) return { art: null, bad: false };
  return {
    art: {
      url: square,
      fallbackUrl: grab('motionDetailTall'),
      kind: 'hls',
      source: 'Apple Music',
      album: hit.collectionName,
      artist: hit.artistName,
    },
    bad: false,
  };
}

// ---------------- 3. Tidal Video Covers ----------------
async function fromTidal(title, artist, album) {
  const q = album ? `${album} ${artist} ${title}` : `${artist} ${title}`;
  const u = new URL('https://api.tidal.com/v1/search');
  u.searchParams.set('query', q);
  u.searchParams.set('limit', '10');
  u.searchParams.set('types', 'TRACKS');
  u.searchParams.set('countryCode', 'IN');
  const { data, bad } = await fetchJson(u.toString(), { 'X-Tidal-Token': 'vNVdglQOjFJJGG2U' });
  const items = data?.tracks?.items || [];
  const wantTitle = normalizeForMatch(title);
  const wanted = splitArtists(artist);

  for (const track of items) {
    const tName = normalizeForMatch(track.title || '');
    if (tName !== wantTitle && !tName.startsWith(`${wantTitle} `) && !wantTitle.startsWith(`${tName} `)) continue;
    const credited = (track.artists || []).map((a) => normalizeForMatch(a.name || ''));
    if (!wanted.length || !wanted.some((w) => credited.some((c) => c === w || c.includes(w)))) continue;
    const cover = track.album?.videoCover;
    if (!cover) continue;
    const parts = cover.split('-');
    if (parts.length !== 5) continue;
    return {
      art: {
        url: `https://resources.tidal.com/videos/${parts.join('/')}/1280x1280.mp4`,
        kind: 'mp4',
        source: 'Tidal',
        title: track.title,
        artist: track.artists?.map((a) => a.name).join(', '),
        album: track.album?.title,
      },
      bad: false,
    };
  }
  return { art: null, bad };
}

// ---------------- 4. ViVi Music Community Canvas Index ----------------
let manifest = [];
let manifestAt = 0;

async function fromCommunity(title, artist, album) {
  const now = Date.now();
  if (!manifest.length || now - manifestAt > 30 * 60_000) {
    manifestAt = now;
    const { data } = await fetchJson('https://vivimusicanvas.mkmdevilmi.workers.dev/canvas.json', {}, 5000);
    if (Array.isArray(data?.items) && data.items.length) {
      manifest = data.items
        .filter((i) => i?.url && i?.song && i?.artist)
        .map((i) => ({
          art: {
            url: i.url,
            kind: i.url.includes('.m3u8') ? 'hls' : 'mp4',
            source: 'Canvas',
            title: i.song,
            artist: i.artist,
            album: i.album,
          },
          t: normalizeForMatch(i.song),
          artists: splitArtists(i.artist),
          alb: normalizeForMatch(i.album || ''),
        }));
    }
  }
  if (!manifest.length) return { art: null, bad: true };

  const t = normalizeForMatch(title);
  const wanted = splitArtists(artist);
  const alb = normalizeForMatch(album || '');
  const found = manifest.find(
    (e) =>
      e.t &&
      (e.t === t || t.startsWith(`${e.t} `) || e.t.startsWith(`${t} `)) &&
      wanted.some((w) => e.artists.some((a) => a === w || a.includes(w))) &&
      (!e.alb || !alb || e.alb === alb),
  );
  return { art: found?.art || null, bad: false };
}

// ---------------- PUBLIC LOOKUP ----------------
const inFlight = new Map();

export async function findAnimatedCover({ videoId = '', title = '', artist = '', album = '' }) {
  const key = videoId || `${normalizeForMatch(title)}::${normalizeForMatch(artist)}`;
  const now = Date.now();
  const cached = cache[key];
  if (cached && now - cached.at < (cached.art ? 30 * DAY : 3 * DAY)) {
    return cached.art;
  }
  if (inFlight.has(key)) return inFlight.get(key);

  const task = (async () => {
    const t = cleanTitle(title);
    const a = cleanTitle(artist.split(',')[0] || artist);
    if (!t || !a) return null;

    let anyBad = false;
    const steps = [
      () => fromAppleCatalog(t, a, album),
      () => fromTidal(t, a, album),
      () => fromCommunity(t, a, album),
      () => fromApplePage(a, album || t),
    ];

    for (const fn of steps) {
      try {
        const res = await fn();
        if (res.bad) anyBad = true;
        if (res.art) {
          cache[key] = { art: res.art, at: now };
          scheduleSave();
          return res.art;
        }
      } catch {
        anyBad = true;
      }
    }

    if (!anyBad) {
      cache[key] = { art: null, at: now };
      scheduleSave();
    }
    return null;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}
