import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_FILE = path.join(DATA_DIR, 'ytm-auth.json');
const LOGIN_PROFILE_DIR = path.join(DATA_DIR, 'ytm-browser-profile');

const ORIGIN = 'https://music.youtube.com';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DEFAULT_CLIENT_VERSION = '1.20260928.13.00';

let authState = null;
let activeBrowser = null;
let browserStatus = { state: 'idle', message: '' }; // idle | opening | waiting | success | error

function ensureDir(d) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

export function loadAuth() {
  if (authState !== null) return authState;
  ensureDir(DATA_DIR);
  try {
    if (fs.existsSync(AUTH_FILE)) {
      authState = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'));
      return authState;
    }
  } catch (err) {
    console.error('[ytmAuth] failed reading auth:', err.message);
  }
  if (process.env.YTM_COOKIE) {
    const cookie = normalizeCookieInput(process.env.YTM_COOKIE);
    if (hasAuthCookie(cookie)) {
      authState = {
        cookie,
        authUser: Number(process.env.YTM_AUTH_USER || 0),
        name: 'YouTube Music (ENV)',
        email: '',
        avatar: '',
        signedInAt: Date.now(),
        lastSyncAt: null,
      };
      return authState;
    }
  }
  authState = null;
  return null;
}

function saveAuth(data) {
  ensureDir(DATA_DIR);
  authState = data;
  const tmp = AUTH_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, AUTH_FILE);
}

export function clearAuth() {
  authState = null;
  try {
    if (fs.existsSync(AUTH_FILE)) fs.unlinkSync(AUTH_FILE);
  } catch {}
}

export function publicAccountInfo() {
  const a = loadAuth();
  const availableBrowsers = listInstalledBrowsers().map(({ id, name }) => ({ id, name }));
  if (!a?.cookie) {
    return { signedIn: false, browserStatus, availableBrowsers };
  }
  return {
    signedIn: true,
    name: a.name || 'YouTube Music',
    email: a.email || '',
    avatar: a.avatar || '',
    authUser: a.authUser ?? 0,
    lastSyncAt: a.lastSyncAt || null,
    browserStatus,
    availableBrowsers,
  };
}

export function getBrowserLoginStatus() {
  return browserStatus;
}

function buildDedupedCookieHeader(list = []) {
  // Prioritize YouTube Music > YouTube > Google domains when duplicate cookie names exist
  const scoreDomain = (d = '') => {
    const dom = String(d || '').toLowerCase();
    if (dom === 'music.youtube.com') return 4;
    if (dom === '.youtube.com' || dom.endsWith('.youtube.com')) return 3;
    if (dom === 'youtube.com') return 2;
    if (dom.includes('google.com')) return 1;
    return 0;
  };
  const best = new Map();
  for (const c of list) {
    if (!c?.name || typeof c.value === 'undefined') continue;
    const score = c.domain ? scoreDomain(c.domain) : 3;
    if (c.domain && score === 0) continue;
    const prev = best.get(c.name);
    if (!prev || score >= prev.score) {
      best.set(c.name, { value: String(c.value), score });
    }
  }
  return [...best.entries()].map(([k, v]) => `${k}=${v.value}`).join('; ');
}

// ---------- COOKIE PARSING (Raw Header, DevTools Headers/cURL, JSON export, or Netscape cookies.txt) ----------
export function normalizeCookieInput(raw = '') {
  const text = String(raw || '').trim();
  if (!text) return '';

  // 1. JSON array / object (from Cookie-Editor / EditThisCookie extensions in Brave/Chrome/Edge)
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.cookies || [];
      const header = buildDedupedCookieHeader(list);
      if (header) return header;
    } catch {}
  }

  // 2. Copy as cURL (Brave/Chrome/Edge DevTools)
  const curlCookie =
    text.match(/(?:^|\s)(?:-b|--cookie)\s+["']([^"']+)["']/i) ||
    text.match(/-H\s+["']cookie:\s*([^"']+)["']/i) ||
    text.match(/\^?"cookie:\s*([^\r\n"^]+)/i);
  if (curlCookie?.[1]) {
    return buildDedupedCookieHeader(
      curlCookie[1].split(';').map((p) => {
        const idx = p.indexOf('=');
        return idx > 0 ? { name: p.slice(0, idx).trim(), value: p.slice(idx + 1).trim() } : null;
      }),
    );
  }

  // 3. Copy Request Headers block (multi-line containing "cookie: ...")
  const headerLine = text.match(/^\s*cookie:\s*(.+)$/im);
  if (headerLine?.[1] && text.includes('\n')) {
    return buildDedupedCookieHeader(
      headerLine[1].split(';').map((p) => {
        const idx = p.indexOf('=');
        return idx > 0 ? { name: p.slice(0, idx).trim(), value: p.slice(idx + 1).trim() } : null;
      }),
    );
  }

  // 4. Netscape cookies.txt format (tab-separated)
  if (text.includes('\t') && (text.includes('youtube.com') || text.includes('google.com'))) {
    const list = [];
    for (const line of text.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const cols = t.split('\t');
      if (cols.length >= 7) list.push({ domain: cols[0], name: cols[5], value: cols[6] });
    }
    const header = buildDedupedCookieHeader(list);
    if (header) return header;
  }

  // 5. Raw Cookie header (strip optional "cookie:" prefix, surrounding quotes, & newlines)
  const cleaned = text
    .replace(/^cookie:\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .replace(/\r?\n+/g, '; ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return buildDedupedCookieHeader(
    cleaned.split(';').map((p) => {
      const idx = p.indexOf('=');
      return idx > 0 ? { name: p.slice(0, idx).trim(), value: p.slice(idx + 1).trim() } : null;
    }),
  );
}

export function cookieMap(cookieStr = '') {
  const map = {};
  for (const part of String(cookieStr).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

export function hasAuthCookie(cookieStr = '') {
  const m = cookieMap(cookieStr);
  return Boolean(m.SAPISID || m['__Secure-3PAPISID'] || m['__Secure-1PAPISID']);
}

function makeAuthorization(cookieStr) {
  const m = cookieMap(cookieStr);
  const sapisid = m.SAPISID || m['__Secure-3PAPISID'] || m['__Secure-1PAPISID'];
  if (!sapisid) return null;
  const ts = Math.floor(Date.now() / 1000);
  const hash = crypto.createHash('sha1').update(`${ts} ${sapisid} ${ORIGIN}`).digest('hex');
  return `SAPISIDHASH ${ts}_${hash}`;
}

// ---------- AUTHENTICATED INNERTUBE POST (Prism exact WEB_REMIX headers) ----------
export async function ytmAuthPost(endpoint, body = {}, override = null) {
  const a = override || loadAuth();
  if (!a?.cookie) throw new Error('Not signed in to YouTube Music');

  const authHeader = makeAuthorization(a.cookie);
  if (!authHeader) throw new Error('Cookie is missing SAPISID / __Secure-3PAPISID');

  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': USER_AGENT,
    Origin: ORIGIN,
    Referer: `${ORIGIN}/`,
    'X-Origin': ORIGIN,
    'X-YouTube-Client-Name': '67',
    'X-YouTube-Client-Version': DEFAULT_CLIENT_VERSION,
    Authorization: authHeader,
    'X-Goog-AuthUser': String(a.authUser ?? 0),
    Cookie: a.cookie,
  };
  if (a.pageId) headers['X-Goog-PageId'] = a.pageId;

  const payload = {
    context: {
      client: {
        clientName: 'WEB_REMIX',
        clientVersion: DEFAULT_CLIENT_VERSION,
        hl: 'en',
        gl: 'IN',
        utcOffsetMinutes: 330,
      },
    },
    ...body,
  };

  const url = `https://music.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`;
  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new Error(`YouTube Music ${endpoint} failed (HTTP ${resp.status})`);
  }
  return resp.json();
}

// ---------- JSON TRAVERSAL HELPERS ----------
function findAll(root, targetKey, out = []) {
  if (!root || typeof root !== 'object') return out;
  if (Array.isArray(root)) {
    for (const item of root) findAll(item, targetKey, out);
    return out;
  }
  for (const [k, v] of Object.entries(root)) {
    if (k === targetKey && v != null) out.push(v);
    else findAll(v, targetKey, out);
  }
  return out;
}

function findFirst(root, targetKey) {
  if (!root || typeof root !== 'object') return null;
  if (Array.isArray(root)) {
    for (const item of root) {
      const found = findFirst(item, targetKey);
      if (found != null) return found;
    }
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(root, targetKey) && root[targetKey] != null) {
    return root[targetKey];
  }
  for (const v of Object.values(root)) {
    const found = findFirst(v, targetKey);
    if (found != null) return found;
  }
  return null;
}

function runsText(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (Array.isArray(obj.runs)) return obj.runs.map((r) => r.text || '').join('');
  return '';
}

function bestThumb(obj) {
  const list =
    obj?.thumbnails ||
    obj?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    obj?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    obj?.thumbnail?.croppedSquareThumbnailRenderer?.thumbnail?.thumbnails ||
    [];
  if (!Array.isArray(list) || !list.length) return null;
  const best = [...list].sort((a, b) => (b.width || 0) - (a.width || 0))[0];
  let url = best?.url || null;
  if (url && url.startsWith('//')) url = 'https:' + url;
  if (url && (url.includes('googleusercontent.com') || url.includes('ggpht.com'))) {
    url = url.replace(/=w\d+-h\d+[^&]*/i, '=w544-h544-l90-rj');
  }
  return url;
}

function parseDurSec(txt = '') {
  const m = String(txt).match(/(\d+:)?\d{1,2}:\d{2}/);
  if (!m) return 0;
  const parts = m[0].split(':').map((n) => parseInt(n, 10));
  return parts.reduce((a, b) => a * 60 + b, 0);
}

function parseContinuation(node) {
  const conts = findAll(node, 'nextContinuationData');
  for (const c of conts) {
    if (c?.continuation) return c.continuation;
  }
  const cmds = findAll(node, 'continuationCommand');
  for (const c of cmds) {
    if (c?.token) return c.token;
  }
  return null;
}

function parseResponsiveSong(item) {
  if (!item) return null;
  const videoId =
    item?.playlistItemData?.videoId ||
    item?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId ||
    item?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId ||
    item?.navigationEndpoint?.watchEndpoint?.videoId ||
    null;
  if (!videoId) return null;

  const col0Runs = item?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const col1Runs = item?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const col2Runs = item?.flexColumns?.[2]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const fixedText = runsText(item?.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text);

  const title = runsText({ runs: col0Runs }) || 'Untitled';
  const artists = [];
  let album = null;
  let durationSec = parseDurSec(fixedText);

  for (const r of [...col1Runs, ...col2Runs]) {
    const t = r?.text || '';
    if (!t || t.trim() === '•' || t.trim() === '·' || t.trim() === '&' || t.trim() === ',') continue;
    const bid = r?.navigationEndpoint?.browseEndpoint?.browseId || '';
    const pageType = r?.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
    if (pageType.includes('ARTIST') || bid.startsWith('UC')) {
      artists.push({ id: bid || null, name: t.trim() });
    } else if (pageType.includes('ALBUM') || bid.startsWith('MPREb')) {
      album = { id: bid, title: t.trim() };
    } else if (!durationSec && /^\d{1,2}:\d{2}(:\d{2})?$/.test(t.trim())) {
      durationSec = parseDurSec(t.trim());
    }
  }

  if (!artists.length) {
    const fallback = runsText({ runs: col1Runs }).split('•')[0].trim();
    if (fallback && !/^\d+:\d+$/.test(fallback)) artists.push({ id: null, name: fallback });
  }

  const badges = item?.badges || [];
  const explicit = badges.some((b) => JSON.stringify(b).toUpperCase().includes('EXPLICIT'));

  return {
    id: videoId,
    title,
    artists,
    artistText: artists.map((a) => a.name).join(', ') || 'Unknown artist',
    album,
    thumbnail: bestThumb(item.thumbnail),
    durationSec,
    explicit,
  };
}

function parseTwoRowItem(item) {
  if (!item) return null;
  const title = runsText(item.title);
  const subtitle = runsText(item.subtitle);
  const thumb = bestThumb(item.thumbnailRenderer);
  const nav = item.navigationEndpoint;
  const browseId = nav?.browseEndpoint?.browseId || '';
  const pageType = nav?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
  const videoId = nav?.watchEndpoint?.videoId || '';

  if (videoId && !browseId) {
    return {
      type: 'song',
      id: videoId,
      title,
      subtitle,
      thumbnail: thumb,
      song: {
        id: videoId,
        title,
        artists: [{ id: null, name: subtitle.split('•')[0].trim() || 'Unknown' }],
        artistText: subtitle.split('•')[0].trim() || 'Unknown',
        thumbnail: thumb,
        durationSec: 0,
      },
    };
  }
  if (!browseId) return null;

  if (pageType.includes('ARTIST') || browseId.startsWith('UC')) {
    return { type: 'artist', id: browseId, title, subtitle: subtitle || 'Artist', thumbnail: thumb };
  }
  if (pageType.includes('ALBUM') || browseId.startsWith('MPREb')) {
    return { type: 'album', id: browseId, title, subtitle: subtitle || 'Album', thumbnail: thumb };
  }
  if (pageType.includes('PLAYLIST') || browseId.startsWith('VL') || browseId.startsWith('PL') || browseId.startsWith('RDCLAK') || browseId === 'VLLM' || browseId === 'SE') {
    const cleanId = browseId.startsWith('VL') ? browseId.slice(2) : browseId;
    return { type: 'playlist', id: cleanId, title, subtitle: subtitle || 'Playlist', thumbnail: thumb, isYtm: true };
  }
  return null;
}

// ---------- ACCOUNT INFO ----------
export async function fetchAccountInfo(override = null) {
  const res = await ytmAuthPost('account/account_menu', {}, override);
  const h = findFirst(res, 'activeAccountHeaderRenderer');
  if (!h) {
    throw new Error('Could not verify YouTube Music sign-in. Cookie may be expired or incomplete.');
  }
  return {
    name: runsText(h.accountName) || 'YouTube Music',
    email: runsText(h.email) || runsText(h.channelHandle) || '',
    avatar: bestThumb(h.accountPhoto) || '',
  };
}

export async function connectWithCookie(rawCookie, authUser = 0) {
  const cookie = normalizeCookieInput(rawCookie);
  if (!hasAuthCookie(cookie)) {
    throw new Error('Cookie me SAPISID ya __Secure-3PAPISID nahi mila. Please music.youtube.com se poora Cookie header copy karein.');
  }
  const info = await fetchAccountInfo({ cookie, authUser });
  const saved = {
    cookie,
    authUser: Number(authUser) || 0,
    name: info.name,
    email: info.email,
    avatar: info.avatar,
    signedInAt: Date.now(),
    lastSyncAt: null,
  };
  saveAuth(saved);
  return publicAccountInfo();
}

// ---------- AUTHENTICATED BROWSE & FULL PAGINATION ----------
async function fetchAllLibraryItems(browseId, maxPages = 15) {
  const items = [];
  const seenIds = new Set();
  const seenTokens = new Set();

  let page = await ytmAuthPost('browse', { browseId });
  for (let p = 0; p < maxPages; p++) {
    for (const two of findAll(page, 'musicTwoRowItemRenderer')) {
      const it = parseTwoRowItem(two);
      if (it && !seenIds.has(`${it.type}:${it.id}`)) {
        seenIds.add(`${it.type}:${it.id}`);
        items.push(it);
      }
    }
    for (const row of findAll(page, 'musicResponsiveListItemRenderer')) {
      // Handle artists or albums returned as responsive rows
      const bid = row?.navigationEndpoint?.browseEndpoint?.browseId || '';
      const col0 = runsText(row?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
      const col1 = runsText(row?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
      if (bid.startsWith('UC') && col0 && !seenIds.has(`artist:${bid}`)) {
        seenIds.add(`artist:${bid}`);
        items.push({ type: 'artist', id: bid, title: col0, subtitle: col1 || 'Artist', thumbnail: bestThumb(row.thumbnail) });
      } else if (bid.startsWith('MPREb') && col0 && !seenIds.has(`album:${bid}`)) {
        seenIds.add(`album:${bid}`);
        items.push({ type: 'album', id: bid, title: col0, subtitle: col1 || 'Album', thumbnail: bestThumb(row.thumbnail) });
      }
    }
    const token = parseContinuation(page);
    if (!token || seenTokens.has(token)) break;
    seenTokens.add(token);
    page = await ytmAuthPost('browse', { continuation: token });
  }
  return items;
}

export async function fetchAuthHome() {
  const res = await ytmAuthPost('browse', { browseId: 'FEmusic_home' });
  const shelves = [];
  for (const car of findAll(res, 'musicCarouselShelfRenderer')) {
    const title = runsText(car?.header?.musicCarouselShelfBasicHeaderRenderer?.title) || 'Recommended';
    const items = [];
    for (const c of car?.contents || []) {
      if (c.musicTwoRowItemRenderer) {
        const it = parseTwoRowItem(c.musicTwoRowItemRenderer);
        if (it) items.push(it);
      } else if (c.musicResponsiveListItemRenderer) {
        const s = parseResponsiveSong(c.musicResponsiveListItemRenderer);
        if (s) items.push({ type: 'song', id: s.id, title: s.title, subtitle: s.artistText, thumbnail: s.thumbnail, song: s });
      }
    }
    if (items.length) shelves.push({ title, items, layout: 'cards' });
  }
  return shelves;
}

export async function fetchAuthPlaylist(id, maxPages = 20) {
  const browseId = id === 'LM' ? 'VLLM' : id.startsWith('VL') || id === 'SE' ? id : `VL${id}`;
  let page = await ytmAuthPost('browse', { browseId });
  const header =
    findFirst(page, 'musicEditablePlaylistDetailHeaderRenderer')?.header?.musicResponsiveHeaderRenderer ||
    findFirst(page, 'musicResponsiveHeaderRenderer') ||
    findFirst(page, 'musicDetailHeaderRenderer') ||
    {};

  const songs = [];
  const seenTokens = new Set();
  for (let p = 0; p < maxPages; p++) {
    for (const r of findAll(page, 'musicResponsiveListItemRenderer')) {
      const s = parseResponsiveSong(r);
      if (s) songs.push(s);
    }
    const token = parseContinuation(page);
    if (!token || seenTokens.has(token)) break;
    seenTokens.add(token);
    page = await ytmAuthPost('browse', { continuation: token });
  }

  return {
    id,
    title: runsText(header.title) || (id === 'LM' ? 'Liked Songs' : 'Playlist'),
    description: runsText(header.description),
    author: runsText(header.straplineTextOne || header.subtitle),
    thumbnail: bestThumb(header.thumbnail) || songs[0]?.thumbnail || null,
    songs,
    isYtm: true,
  };
}

export async function fetchAuthHistory(maxPages = 8) {
  const sections = [];
  const allSongs = [];
  const seenTokens = new Set();

  let page = await ytmAuthPost('browse', { browseId: 'FEmusic_history' });
  for (let p = 0; p < maxPages; p++) {
    const shelves = findAll(page, 'musicShelfRenderer');
    if (shelves.length) {
      for (const sh of shelves) {
        const label = runsText(sh.title) || 'History';
        const songs = [];
        for (const c of sh.contents || []) {
          const s = parseResponsiveSong(c.musicResponsiveListItemRenderer);
          if (s) {
            songs.push(s);
            allSongs.push({ song: s, section: label });
          }
        }
        if (songs.length) {
          const existing = sections.find((x) => x.title === label);
          if (existing) existing.songs.push(...songs);
          else sections.push({ title: label, songs });
        }
      }
    } else {
      for (const r of findAll(page, 'musicResponsiveListItemRenderer')) {
        const s = parseResponsiveSong(r);
        if (s) allSongs.push({ song: s, section: 'History' });
      }
    }
    const token = parseContinuation(page);
    if (!token || seenTokens.has(token)) break;
    seenTokens.add(token);
    page = await ytmAuthPost('browse', { continuation: token });
  }
  return { sections, songs: allSongs };
}

export async function syncFullYtmLibrary() {
  const a = loadAuth();
  if (!a?.cookie) throw new Error('Not signed in');

  const [account, playlistsRaw, albumsRaw, artistsTrackRaw, artistsSubRaw, likedData, historyData] =
    await Promise.all([
      fetchAccountInfo().catch(() => ({ name: a.name, email: a.email, avatar: a.avatar })),
      fetchAllLibraryItems('FEmusic_liked_playlists', 12).catch(() => []),
      fetchAllLibraryItems('FEmusic_liked_albums', 8).catch(() => []),
      fetchAllLibraryItems('FEmusic_library_corpus_track_artists', 6).catch(() => []),
      fetchAllLibraryItems('FEmusic_library_corpus_artists', 6).catch(() => []),
      fetchAuthPlaylist('LM', 15).catch(() => ({ songs: [] })),
      fetchAuthHistory(8).catch(() => ({ sections: [], songs: [] })),
    ]);

  const playlists = playlistsRaw.filter((x) => x.type === 'playlist' && x.id !== 'LM');
  const albums = albumsRaw.filter((x) => x.type === 'album');
  const artistMap = new Map();
  for (const ar of [...artistsTrackRaw, ...artistsSubRaw]) {
    if (ar.type === 'artist' && !artistMap.has(ar.id)) artistMap.set(ar.id, ar);
  }
  const artists = [...artistMap.values()];

  saveAuth({
    ...a,
    name: account.name || a.name,
    email: account.email || a.email,
    avatar: account.avatar || a.avatar,
    lastSyncAt: Date.now(),
  });

  return {
    account: publicAccountInfo(),
    playlists,
    albums,
    artists,
    likedSongs: likedData.songs || [],
    historySections: historyData.sections || [],
    historySongs: historyData.songs || [],
  };
}

export async function toggleYtmLike(videoId, like = true) {
  if (!loadAuth()?.cookie) return false;
  await ytmAuthPost(like ? 'like/like' : 'like/removelike', { target: { videoId } });
  return true;
}

// ---------- 1-CLICK WINDOWS BROWSER SIGN-IN (Brave / Chrome / Edge + local CDP cookie grab) ----------
export function listInstalledBrowsers() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const specs = [
    {
      id: 'brave',
      name: 'Brave',
      paths: [
        path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
        'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
        'C:\\Program Files (x86)\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
      ],
    },
    {
      id: 'chrome',
      name: 'Chrome',
      paths: [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ],
    },
    {
      id: 'edge',
      name: 'Edge',
      paths: [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ],
    },
  ];
  const found = [];
  for (const spec of specs) {
    const exe = spec.paths.find((p) => p && fs.existsSync(p));
    if (exe) found.push({ id: spec.id, name: spec.name, exe });
  }
  return found;
}

export function stopBrowserLogin() {
  if (activeBrowser) {
    try { activeBrowser.kill(); } catch {}
    activeBrowser = null;
  }
  if (browserStatus.state === 'opening' || browserStatus.state === 'waiting') {
    browserStatus = { state: 'idle', message: 'Cancelled' };
  }
}

async function grabCookiesOverCdp(wsUrl) {
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => { try { ws.close(); } catch {} resolve([]); }, 3500);
      ws.onopen = () => {
        ws.send(JSON.stringify({ id: 1, method, params }));
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.id === 1) {
            clearTimeout(timer);
            ws.close();
            resolve(msg.result?.cookies || []);
          }
        } catch {}
      };
      ws.onerror = () => { clearTimeout(timer); resolve([]); };
    });

  let cookies = await send('Network.getAllCookies');
  if (!cookies.length) cookies = await send('Storage.getCookies');
  return cookies;
}

export async function startBrowserLogin(preferredBrowser = '') {
  const browsers = listInstalledBrowsers();
  const chosen =
    browsers.find((b) => b.id === String(preferredBrowser || '').toLowerCase()) ||
    browsers[0] ||
    null;

  if (!chosen) {
    browserStatus = {
      state: 'error',
      message: 'Brave, Chrome ya Edge nahi mila (cloud server par browser window nahi khulti). Please "Use Cookie" tab use karein.',
    };
    return browserStatus;
  }

  stopBrowserLogin();
  const profileDir = path.join(DATA_DIR, `ytm-browser-profile-${chosen.id}`);
  ensureDir(profileDir);

  const port = 9335;
  browserStatus = { state: 'opening', message: `${chosen.name} me Google / YouTube Music login window khul rahi hai...` };

  const child = spawn(
    chosen.exe,
    [
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=1040,780',
      'https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fmusic.youtube.com%2F',
    ],
    { detached: false, stdio: 'ignore' },
  );
  activeBrowser = child;

  child.on('exit', () => {
    activeBrowser = null;
    if (browserStatus.state === 'opening' || browserStatus.state === 'waiting') {
      browserStatus = { state: 'idle', message: `${chosen.name} login window band ho gayi.` };
    }
  });

  // Poll CDP cookies asynchronously
  (async () => {
    const deadline = Date.now() + 5 * 60 * 1000;
    browserStatus = {
      state: 'waiting',
      message: `${chosen.name} window me login karein — login hote hi cookies apne aap sync ho jayengi! (Agar Brave me login issue aaye to Shields OFF karein.)`,
    };

    let lastErrMsg = '';
    while (Date.now() < deadline && activeBrowser) {
      await new Promise((r) => setTimeout(r, 2000));
      if (!activeBrowser) break;
      try {
        const tabs = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
        const target =
          tabs.find((t) => t.webSocketDebuggerUrl && /music\.youtube\.com/i.test(t.url || '')) ||
          tabs.find((t) => t.webSocketDebuggerUrl && /youtube\.com|google\.com/i.test(t.url || '')) ||
          tabs.find((t) => t.webSocketDebuggerUrl);
        if (!target) continue;

        const cookies = await grabCookiesOverCdp(target.webSocketDebuggerUrl);
        const header = buildDedupedCookieHeader(cookies);
        if (hasAuthCookie(header)) {
          const onYtm = tabs.some((t) => /music\.youtube\.com/i.test(t.url || ''));
          if (!onYtm) continue;

          browserStatus = { state: 'waiting', message: `${chosen.name} se cookies mil gayi — account verify ho raha hai...` };
          let verified = null;
          for (const authUser of [0, 1]) {
            try {
              const info = await fetchAccountInfo({ cookie: header, authUser });
              verified = { info, authUser };
              break;
            } catch (e) {
              lastErrMsg = e.message || String(e);
            }
          }
          if (verified) {
            saveAuth({
              cookie: header,
              authUser: verified.authUser,
              name: verified.info.name,
              email: verified.info.email,
              avatar: verified.info.avatar,
              signedInAt: Date.now(),
              lastSyncAt: null,
            });
            browserStatus = { state: 'success', message: `Signed in as ${verified.info.name}!` };
            stopBrowserLogin();
            return;
          }
          if (lastErrMsg) {
            console.warn('[ytmAuth] CDP verify retry:', lastErrMsg);
            browserStatus = {
              state: 'waiting',
              message: `${chosen.name} login mila par verify retry ho raha hai (${lastErrMsg}). Agar ruka rahe to "Use Cookie" tab use karein.`,
            };
          }
        }
      } catch {
        // Browser still booting CDP port
      }
    }
  })();

  return browserStatus;
}
