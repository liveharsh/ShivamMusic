# Shivam Music

Browser-based desktop YouTube Music client inspired by **Prism Desktop** (React 19 + TypeScript + Vite + Node.js/Express + `youtubei.js`).

> **Note:** GitHub Pages sirf static HTML/JS host karta hai. Shivam Music ka streaming, lyrics, animated cover, video backdrop, aur YouTube Music sync ek **Node.js backend (`server/index.mjs`)** par chalta hai — isliye GitHub repo ko **Render** ya **Railway** (free/easy Node hosting) se connect karke live karein.

---

## Features
- Prism Desktop exact dark glass UI, fonts, and 127 SVG icons
- Full audio playback via YouTube (`VISIONOS` resolver + HTTP 206 streaming)
- Synced lyrics (LRCLIB, NetEase, KuGou, Better Lyrics, YouTube Music)
- Animated Covers / Motion Artwork (Apple Music HLS, Tidal MP4, ViVi Canvas)
- Full-window Music Video background (`Song | Video` toggle, synced MP4)
- YouTube Music account login (cookie import / local browser login) & library sync
- Equalizer, Sing/Karaoke mode, Vinyl/Cassette views, Ambient mode, Queue, Playlists

---

## 1. Local Chalana
```bash
npm install
npm run build
npm start
```
Phir browser mein kholein: `http://localhost:3000`

Windows par direct `Start-Shivam-Music.bat` bhi chala sakte hain.

---

## 2. GitHub Par Push Karna (PowerShell)
> `.gitignore` automatically `node_modules/`, `dist/`, aur private `data/` folder (cookies, browser profile, history) ko GitHub par upload hone se rokta hai.

```powershell
cd d:\ShivamMusic
git init
git branch -M main
git add .
git commit -m "Initial commit: Shivam Music"
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

---

## 3. GitHub Se Live Karna

### Option A: Render (Sabse Aasan — `render.yaml` ready hai)
1. [render.com](https://render.com) par sign in karein aur **New → Blueprint** select karein.
2. Apna GitHub repo (`<REPO_NAME>`) connect karein.
3. Render automatically `render.yaml` padh kar `npm ci && npm run build` aur `npm start` chala dega.
4. Deploy finish hote hi aapko live `https://shivam-music-xxxx.onrender.com` URL mil jayega.

### Option B: Railway (`Dockerfile` & `railway.json` ready hain)
1. [railway.app](https://railway.app) par **New Project → Deploy from GitHub repo** select karein.
2. Apna repo chunein — Railway `Dockerfile` se auto build & deploy kar dega.
3. Settings → Networking mein **Generate Domain** click karein.

---

## Important Cloud Notes
- **Login:** Cloud server par desktop browser window open nahi hoti, isliye live site par YouTube Music login ke liye **"Use Cookie (Always works)"** tab use karein.
- **Persistent storage:** Free tier containers restart hone par `data/` reset ho sakta hai (Render Disk / Railway Volume mount kar sakte hain `/app/data` par).
- **YouTube IP limits:** Kuch cloud datacenter IPs par YouTube temporary rate-limit (`403`) laga sakta hai; cookie login ya local PC run sabse reliable rehta hai.
- **Security:** Kisi bhi public GitHub repo mein apna `data/ytm-auth.json`, `data/ytm-browser-profile/`, ya cookies kabhi commit na karein.
