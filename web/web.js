/* What the computer version adds: one window at a time, the Google sign-in for a web page, installing, and updating itself.
   It is the phone version's code and its Drive files. The parts that need Android (lock, reminders, reading receipts) are left out. */

/* ---- signing in to Google. A web page gets an hour at a time and nothing to renew it with, so Google opens a small window
   when it's needed. Browsers only allow that right after a click. ---- */
(() => {
  const CLIENT = window.WALLET_CLIENT, SCOPE = 'https://www.googleapis.com/auth/drive.file', KEY = 'pl2-google', fail = (code, message) => Object.assign(new Error(message || code), { code });
  const have = () => { try { const t = JSON.parse(localStorage.getItem(KEY)); return t?.until > Date.now() ? t.token : '' } catch (e) { return '' } };
  let loading; const load = () => loading = loading || new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => { loading = null; s.remove(); no(fail('offline')) }; document.head.append(s);
  });
  const G = Phone.google = {
    async googleToken({ ask }) {
      const old = have(); if (old) return { token: old }; if (!ask) throw fail('sign-in'); await load(); const who = Phone.store.get('account')?.email;
      return new Promise((ok, no) => google.accounts.oauth2.initTokenClient({
        client_id: CLIENT, scope: SCOPE, include_granted_scopes: false, ...(who ? { login_hint: who } : {}),
        callback: r => {
          if (r.error) return no(r.error === 'access_denied' ? fail('cancelled') : fail('google', r.error_description || r.error));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return no(fail('google', 'Wallet needs the tick beside Google Drive to save your records there. Please sign in again.'));
          localStorage.setItem(KEY, JSON.stringify({ token: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 })); ok({ token: r.access_token });
        },
        error_callback: e => no(e.type === 'popup_closed' ? fail('cancelled') : fail('google', 'The browser blocked the Google window. Allow pop-ups for this page and try again.')),
      }).requestAccessToken({ prompt: who ? '' : 'select_account' }));
    },
    async googleDropToken() { localStorage.removeItem(KEY) },
    ready: () => { if (!have() && navigator.onLine) load().catch(() => {}) }, // fetched beforehand, as a click only counts for a moment
  };
  G.ready();
})();

/* ---- installing, and new versions ---- */
(() => {
  const W = Phone.web = { fresh: null, offer: null }, sw = navigator.serviceWorker; let going = false, seen = null;
  W.installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); W.offer = e; W.draw() });
  addEventListener('appinstalled', () => { W.offer = null; W.draw() });
  W.draw = () => { if (window.WALLET_UI && ready && tab === 'settings' && $('#sheet').hidden) render() };
  const found = r => { if (!r.waiting || !sw.controller) return; W.fresh = r.waiting; W.draw(); if (seen !== W.fresh) { seen = W.fresh; W.tell() } };
  W.tell = () => { if (!window.WALLET_UI || !ready || !$('#sheet').hidden) return setTimeout(W.tell, 1000); toast('A new version of Wallet is ready', W.go, 'Update') };
  W.go = () => { // typed things first: the page is loaded again
    const now = () => { going = true; W.fresh?.postMessage('now') };
    if (!$('#sheet').hidden && typedInForm()) sure('Update now?', 'What you typed isn’t saved yet.', 'Yes, update', now); else now();
  };
  W.check = async () => { const r = await sw?.getRegistration(); if (!r) return false; await r.update(); return !!(r.waiting || r.installing) };
  if (!sw) return;
  sw.addEventListener('controllerchange', () => { if (going) location.reload() });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => {
    found(r); r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => found(r)) });
    let at = Date.now(); const look = () => { if (!document.hidden && navigator.onLine && Date.now() - at > 36e5) { at = Date.now(); r.update().catch(() => {}) } }; document.addEventListener('visibilitychange', look); setInterval(look, 6e5);
  }).catch(e => console.warn('sw', e.message));
})();
