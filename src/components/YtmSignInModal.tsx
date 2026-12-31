import React, { useEffect, useState } from 'react';
import { YtmAccountInfo } from '../lib/types';
import { api } from '../lib/api';
import { PrismIcon } from '../lib/icons';

interface YtmSignInModalProps {
  account: YtmAccountInfo;
  onClose: () => void;
  onSignedIn: (account: YtmAccountInfo) => void;
  onSyncNow: () => Promise<void>;
  onSignOut: () => Promise<void>;
  syncing: boolean;
  syncSummary?: string | null;
  onToast: (msg: string) => void;
}

export const YtmSignInModal: React.FC<YtmSignInModalProps> = ({
  account,
  onClose,
  onSignedIn,
  onSyncNow,
  onSignOut,
  syncing,
  syncSummary,
  onToast,
}) => {
  const [tab, setTab] = useState<'browser' | 'cookie'>('cookie');
  const [cookie, setCookie] = useState('');
  const [authUser, setAuthUser] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [browserMsg, setBrowserMsg] = useState<string>('');
  const [polling, setPolling] = useState(false);
  const availableBrowsers = account.availableBrowsers || [];
  const [selectedBrowser, setSelectedBrowser] = useState<string>(
    availableBrowsers.find((b) => b.id === 'brave')?.id || availableBrowsers[0]?.id || 'brave',
  );

  useEffect(() => {
    if (availableBrowsers.length && !availableBrowsers.some((b) => b.id === selectedBrowser)) {
      setSelectedBrowser(availableBrowsers.find((b) => b.id === 'brave')?.id || availableBrowsers[0].id);
    }
  }, [availableBrowsers.map((b) => b.id).join(',')]);

  // Poll backend while 1-click browser login window is open
  useEffect(() => {
    if (!polling) return;
    const t = setInterval(async () => {
      try {
        const st = await api.authStatus();
        if (st.browserStatus?.message) setBrowserMsg(st.browserStatus.message);
        if (st.signedIn) {
          setPolling(false);
          onSignedIn(st);
          onToast(`Signed in as ${st.name || 'YouTube Music'}!`);
          onSyncNow();
        } else if (st.browserStatus?.state === 'error' || st.browserStatus?.state === 'idle') {
          if (st.browserStatus?.state === 'error') setError(st.browserStatus.message);
          setPolling(false);
        }
      } catch {}
    }, 1800);
    return () => clearInterval(t);
  }, [polling, onSignedIn, onSyncNow, onToast]);

  const handleBrowserLogin = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await api.startBrowserLogin(selectedBrowser);
      setBrowserMsg(res.message || 'Login window khul rahi hai...');
      if (res.state === 'error') {
        setError(res.message);
      } else {
        setPolling(true);
      }
    } catch (e: any) {
      setError(e.message || 'Browser login start nahi ho paya');
    } finally {
      setBusy(false);
    }
  };

  const handleCookieSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cookie.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await api.connectCookie(cookie, authUser);
      setCookie('');
      onSignedIn(res.account);
      onToast(`Connected as ${res.account.name}! Syncing data...`);
      await onSyncNow();
    } catch (err: any) {
      setError(err.message || 'Cookie verify nahi hui');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PrismIcon name="Person" size={22} style={{ color: 'var(--primary)' }} />
            <h3 className="t-headline-sm" style={{ margin: 0 }}>YouTube Music Account</h3>
          </div>
          <button className="icon-btn" onClick={onClose}><PrismIcon name="Close" size={18} /></button>
        </div>

        {account.signedIn ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: 16,
                borderRadius: 16,
                background: 'var(--tile-surface)',
                border: '1px solid var(--sidebar-border)',
              }}
            >
              {account.avatar ? (
                <img
                  src={account.avatar}
                  alt={account.name}
                  referrerPolicy="no-referrer"
                  style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    background: 'var(--primary)',
                    color: 'var(--on-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <PrismIcon name="Person" size={26} />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="t-title-md ellipsis">{account.name}</div>
                {account.email && (
                  <div className="t-body-sm ellipsis" style={{ color: 'var(--on-surface-variant)' }}>
                    {account.email}
                  </div>
                )}
                <div className="t-label-sm" style={{ color: 'var(--primary)', marginTop: 4 }}>
                  {account.lastSyncAt
                    ? `Last synced: ${new Date(account.lastSyncAt).toLocaleString()}`
                    : 'Connected · Ready to sync'}
                </div>
              </div>
            </div>

            {syncSummary && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'color-mix(in srgb, var(--primary) 14%, transparent)',
                  color: 'var(--on-surface)',
                  fontSize: 13,
                }}
              >
                {syncSummary}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-primary" style={{ flex: 1 }} disabled={syncing} onClick={onSyncNow}>
                <PrismIcon name="Refresh" size={16} />
                {syncing ? 'Syncing all data...' : 'Sync Playlists & History Now'}
              </button>
              <button className="btn-secondary" onClick={onSignOut} style={{ color: '#FF5C72' }}>
                Sign out
              </button>
            </div>
            <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
              Aapki playlists, liked songs, saved albums, artists, aur YouTube Music listening history (<b>FEmusic_history</b>)
              seedha aapke local PC (<code style={{ fontSize: 11.5 }}>data/ytm-auth.json</code>) se sync hoti hain — koi external server nahi hai.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className={`pill-chip ${tab === 'cookie' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center', padding: '8px 12px' }}
                onClick={() => setTab('cookie')}
              >
                Same Browser (No popup)
              </button>
              <button
                className={`pill-chip ${tab === 'browser' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center', padding: '8px 12px' }}
                onClick={() => setTab('browser')}
              >
                Separate Window (Optional)
              </button>
            </div>

            {error && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(255, 77, 94, 0.16)',
                  border: '1px solid rgba(255, 77, 94, 0.35)',
                  color: '#FF8A96',
                  fontSize: 13,
                }}
              >
                {error}
              </div>
            )}

            {tab === 'browser' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ background: 'var(--tile-surface)', padding: 16, borderRadius: 14, fontSize: 13.5, lineHeight: 1.55 }}>
                  Click karke Google ka official <b>YouTube Music</b> login window khol sakte hain. Aapka password seedha Google par jaata hai, Shivam Music me nahi. Login complete hote hi aapki:
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                    <li>Saari <b>Playlists</b> (private + saved)</li>
                    <li>Saare <b>Liked Songs</b></li>
                    <li>Poori <b>Listening History</b> (jo bhi aapne suna hai)</li>
                    <li>Saved <b>Albums & Artists</b> aur personalized <b>Home feed</b></li>
                  </ul>
                  apne aap aa jayega!
                </div>

                {polling && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, background: 'color-mix(in srgb, var(--primary) 15%, transparent)', fontSize: 13 }}>
                    <div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
                    <span>{browserMsg || 'Waiting for login...'}</span>
                  </div>
                )}

                {availableBrowsers.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="t-label-sm" style={{ color: 'var(--on-surface-variant)' }}>Browser choose karein:</span>
                    {availableBrowsers.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        className={`pill-chip ${selectedBrowser === b.id ? 'active' : ''}`}
                        onClick={() => setSelectedBrowser(b.id)}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  {!polling ? (
                    <button className="btn-primary" style={{ flex: 1 }} disabled={busy} onClick={handleBrowserLogin}>
                      <PrismIcon name="Login" size={17} /> Open {availableBrowsers.find((b) => b.id === selectedBrowser)?.name || 'Browser'} YouTube Music Login
                    </button>
                  ) : (
                    <button className="btn-secondary" style={{ flex: 1 }} onClick={() => { api.cancelBrowserLogin(); setPolling(false); }}>
                      Cancel waiting
                    </button>
                  )}
                </div>
                <div className="t-body-sm" style={{ color: 'var(--on-surface-variant)' }}>
                  <b>Brave tip:</b> Agar Google login window block kare ya Brave Shields login roke, to address bar ke sher (Shields) icon par click karke Shields OFF karein — ya upar <b>Use Cookie</b> tab use karein (100% kaam karta hai).
                </div>
              </div>
            ) : (
              <form onSubmit={handleCookieSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ background: 'var(--tile-surface)', padding: 14, borderRadius: 14, fontSize: 12.8, lineHeight: 1.55, color: 'var(--on-surface-variant)' }}>
                  <b style={{ color: 'var(--on-surface)' }}>Isi browser me login (koi dusri window ya incognito nahi):</b>
                  <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    <li>
                      Isi browser me naye tab par{' '}
                      <a
                        href="https://music.youtube.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        music.youtube.com ↗
                      </a>{' '}
                      kholein (aapka normal signed-in account hi use hoga).
                    </li>
                    <li><b>F12</b> dabao → <b>Network</b> tab → kisi bhi <code>browse</code> request par click karo → <b>Request Headers</b> me <code>cookie</code> copy karo (<b>Copy Request Headers</b>, <b>Copy as cURL</b>, ya <b>Cookie-Editor JSON</b> sab chalega!).</li>
                    <li>Neeche paste karke <b>Connect & Sync</b> dabao.</li>
                  </ol>
                  <div style={{ marginTop: 8, fontSize: 11.5, opacity: 0.85 }}>
                    Browser security ki wajah se koi bhi web page dusre tab ki Google cookies ya Google login iframe apne aap read nahi kar sakta.
                  </div>
                </div>

                <textarea
                  rows={5}
                  value={cookie}
                  onChange={(e) => setCookie(e.target.value)}
                  placeholder="Paste Cookie header (SAPISID=...; __Secure-3PAPISID=...; ...) or JSON cookies"
                  style={{
                    width: '100%',
                    padding: 12,
                    borderRadius: 12,
                    border: '1px solid var(--chip-border)',
                    background: 'var(--search-field-bg)',
                    color: 'var(--on-surface)',
                    fontSize: 12.5,
                    fontFamily: 'Geist Mono, monospace',
                    resize: 'vertical',
                    outline: 'none',
                  }}
                />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <label className="t-body-sm" style={{ color: 'var(--on-surface-variant)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    Account index (agar multiple Google accounts hain):
                    <select
                      value={authUser}
                      onChange={(e) => setAuthUser(Number(e.target.value))}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 8,
                        background: 'var(--search-field-bg)',
                        border: '1px solid var(--chip-border)',
                        color: 'var(--on-surface)',
                      }}
                    >
                      {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <button type="submit" className="btn-primary" disabled={busy || !cookie.trim()}>
                    {busy ? 'Connecting...' : 'Connect & Sync'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
