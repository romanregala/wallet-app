/* Google Drive: a "Wallet" folder in the owner's own Drive, with one small file per month of records, one per year of history
   and one for the settings. Every document carries the time it changed. Reading a file keeps the newer of the two; a document
   Drive has lost, or never had, is sent again. Two devices can therefore write in any order. */
(() => {
  const { store } = Phone, { docs, write } = store, API = 'https://www.googleapis.com/', FORMAT = 1;
  const st = Phone.drive = { on: false, busy: false, err: '', need: false, at: 0, who: '', quiet: false, every: 30 };
  const err = (code, message) => Object.assign(new Error(message || code), { code });

  /* ---- talking to Google ---- */
  Phone.token = async ask => { try { return (await (Phone.google || Phone.plug.Wallet).googleToken({ ask })).token } catch (e) { throw err(e.code === 'sign-in' ? 'sign-in' : e.code === 'cancelled' ? 'cancelled' : 'google', e.message) } };
  Phone.dropToken = t => (Phone.google || Phone.plug.Wallet).googleDropToken({ token: t });
  async function call(path, opt = {}, again = true) {
    if (navigator.onLine === false) throw err('offline');
    const token = await Phone.token(false); let r;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 60000);
    try { r = await fetch(API + path, { ...opt, signal: stop.signal, headers: { Authorization: 'Bearer ' + token, ...opt.headers } }) } catch (e) { throw err('offline') } finally { clearTimeout(timer) }
    if (r.status === 401 && again) { await Phone.dropToken(token); return call(path, opt, false) }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(err('drive', j.error?.message || 'Google Drive answered ' + r.status), { status: r.status }) }
    return r;
  }
  const json = async (path, opt) => (await call(path, opt)).json();
  const q = s => encodeURIComponent(s);
  async function find(query, fields) { const out = []; let page = ''; do { const r = await json(`drive/v3/files?q=${q(query + ' and trashed=false')}&spaces=drive&pageSize=1000&orderBy=createdTime&fields=${q(`nextPageToken,files(${fields})`)}${page && '&pageToken=' + q(page)}`); out.push(...r.files); page = r.nextPageToken } while (page); return out }
  const mark = (k, v) => `appProperties has { key='${k}' and value='${v}' }`;
  function send(info, type, body, id) { // the file and its details in one request
    const b = 'wallet' + Math.random().toString(36).slice(2), data = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(info)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, body, `\r\n--${b}--`]);
    return json(`upload/drive/v3/files${id ? '/' + id : ''}?uploadType=multipart&fields=id,md5Checksum,webViewLink`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: data });
  }
  const folders = {};
  function folder(name, parent) { // made once, found again by its mark even if it was renamed or moved
    return folders[name] = folders[name] || (async () => {
      const have = await find(mark('walletFolder', name), 'id'); if (have[0]) return have[0].id;
      const info = { name: name === 'main' ? 'Wallet' : 'Receipts', mimeType: 'application/vnd.google-apps.folder', appProperties: { walletFolder: name } }; if (parent) info.parents = [await folder(parent)];
      return (await json('drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(info) })).id;
    })().catch(e => { delete folders[name]; throw e });
  }

  /* ---- which file a document lives in: never changes for a document ---- */
  const fileOf = k => {
    if (k === 's') return 'settings'; const [kind, id] = k.split('/'); if (kind === 'hist') return 'history-' + id.slice(0, 4);
    const at = /^[0-9a-z]{13}$/.test(id) ? parseInt(id.slice(0, 8), 36) : 0; return at > 1.7e12 && at < 4e12 ? 'records-' + new Date(at).toISOString().slice(0, 7) : 'records-other';
  };
  const waiting = () => { let n = 0; for (const x of docs.values()) if (x.t !== x.s) n++; return n };
  Phone.unsynced = waiting;

  async function pull(files, seen) {
    const by = {}; for (const f of files) (by[f.name] = by[f.name] || []).push(f);
    const gone = new Set(Object.values(seen).map(x => x.name).filter(n => !by[n])), changed = new Set(); // files removed from Drive are sent again
    if (gone.size) { const l = [...docs].filter(([k]) => gone.has(fileOf(k))).map(([k, v]) => [k, { ...v, s: 0 }]); await write(l) }
    for (const n of gone) for (const id in seen) if (seen[id].name === n) delete seen[id];
    for (const [name, l] of Object.entries(by)) {
      if (l.every(f => seen[f.id]?.md5 === f.md5Checksum)) continue;
      const got = {}; // the same file may exist twice when two devices started together
      for (const f of l) {
        const o = await json(`drive/v3/files/${f.id}?alt=media`); if (o.wallet > FORMAT) throw err('old', 'Update Wallet to keep syncing. Another device has a newer version.');
        if (o.wallet !== FORMAT || typeof o.docs !== 'object') throw err('drive', `The file ${name} in Drive can’t be read`);
        for (const [k, v] of Object.entries(o.docs)) if (Array.isArray(v) && fileOf(k) === name && (!got[k] || v[0] > got[k][0])) got[k] = v;
      }
      const out = [], more = [];
      for (const [k, x] of docs) if (fileOf(k) === name && !got[k] && x.s) out.push([k, { ...x, s: 0 }]);
      for (const [k, [t, d]] of Object.entries(got)) {
        const x = docs.get(k);
        if (k === 's') {
          if (x && x.t === t) { if (x.s !== t) out.push([k, { ...x, s: t }]); more.push(['base', d]); continue }
          const mine = x && x.t !== x.s && x.d && d; // changed on both sides: put both sets of changes together
          if (mine && (store.get('base') || [...docs].some(([k, v]) => k !== 's' && v.d))) out.push([k, { d: merge3(store.get('base'), x.d, d), t: store.stamp(Math.max(x.t, t)), s: 0 }]); else out.push([k, { d, t, s: t }]);
          more.push(['base', d]); changed.add(k); continue;
        }
        if (!x || t > x.t) { out.push([k, { d, t, s: t }]); changed.add(k) } else if (t === x.t) { if (x.s !== t) out.push([k, { ...x, s: t }]) } else if (x.s) out.push([k, { ...x, s: 0 }]);
      }
      for (const f of l) seen[f.id] = { name, md5: f.md5Checksum };
      await write(out, [...more, ['seen', { ...seen }]]);
    }
    if (changed.size) { store.tell([...changed]); Phone.onChange?.() }
  }
  async function push(files, seen) {
    const by = {}; for (const [k, x] of docs) if (x.t !== x.s) by[fileOf(k)] = 1;
    for (const name of Object.keys(by)) {
      const f = files.find(x => x.name === name); // the oldest, when there are two
      if (f) { const now = await json(`drive/v3/files/${f.id}?fields=md5Checksum,trashed`).catch(e => { if (e.status === 404) return { trashed: true }; throw e }); if (now.trashed || now.md5Checksum !== seen[f.id]?.md5) { again = true; continue } } // another device just wrote it: read it first
      const all = [...docs].filter(([k]) => fileOf(k) === name), body = JSON.stringify({ wallet: FORMAT, docs: Object.fromEntries(all.map(([k, x]) => [k, [x.t, x.d]])) });
      const r = await send(f ? {} : { name: name, mimeType: 'application/json', parents: [await folder('main')], appProperties: { wallet: 'data' } }, 'application/json', body, f?.id);
      seen[r.id] = { name, md5: r.md5Checksum };
      const out = [], more = [['seen', { ...seen }]];
      for (const [k, was] of all) { const x = docs.get(k); if (x) out.push([k, { ...x, s: was.t }]); if (k === 's') more.push(['base', was.d]) }
      await write(out, more);
    }
  }
  let again = false, timer = 0, fails = 0, tried = 0;
  Phone.sync = async quiet => { // quiet: a look for changes that nobody asked for, so the screen doesn't mention it
    if (!st.on) return; if (st.busy) { if (quiet !== true) { again = true; st.quiet = false; Phone.show?.() } return } clearTimeout(timer); tried = Date.now(); st.busy = true; st.quiet = quiet === true && !waiting(); if (!st.quiet) { st.err = ''; Phone.show?.() }
    try {
      let n = 0; do {
        again = false; const seen = { ...(store.get('seen') || {}) }, files = (await find(mark('wallet', 'data'), 'id,name,md5Checksum'));
        await pull(files, seen); await push(files, seen);
      } while (again && ++n < 4);
      st.need = false; st.err = ''; fails = 0; st.at = Date.now(); await store.keep('syncedAt', st.at); st.busy = false; Phone.synced?.();
    } catch (e) {
      st.busy = false; st.need = e.code === 'sign-in'; st.err = e.code === 'offline' ? '' : e.message || 'Something went wrong'; console.warn('sync', e.code, e.message);
      if (!st.need && e.code !== 'old') timer = setTimeout(Phone.sync, Math.min(15000 * 2 ** fails++, 6e5));
    }
    if (again) Phone.changed(); Phone.show?.();
  };
  Phone.changed = () => { if (st.on) { clearTimeout(timer); timer = setTimeout(Phone.sync, 2500) } Phone.show?.(); Phone.onChange?.() };
  addEventListener('online', () => { fails = 0; Phone.sync() });
  /* looking for what another device added: every so often while Wallet is on the screen, and on coming back to it */
  setInterval(() => { if (st.on && st.every && !document.hidden && !fails && Date.now() - tried >= (st.need || st.err ? 3e5 : st.every * 1000)) Phone.sync(true) }, 5000);
  const back = () => { if (!Phone.native && !document.hidden && Date.now() - tried > 5000) Phone.sync(true) }; // the phone does this in ui.js
  addEventListener('focus', back); document.addEventListener('visibilitychange', () => { if (!document.hidden) back(); else if (st.on && !st.need && waiting()) Phone.sync() }); // leaving: send right away
  Phone.setEvery = v => { st.every = v; return store.keep('every', v) };

  /* ---- signing in and out ---- */
  Phone.signIn = async () => {
    await Phone.token(true); const u = (await json('drive/v3/about?fields=user(emailAddress,permissionId)')).user, was = store.get('account');
    if (was && was.id !== u.permissionId) { await write([...docs].map(([k, v]) => [k, { ...v, s: 0 }]), [['seen', {}], ['base', undefined]]) } // another Google account knows nothing yet
    for (const k in folders) delete folders[k];
    await store.keep('account', { id: u.permissionId, email: u.emailAddress }); await store.keep('driveOn', true); st.on = true; st.need = false; st.who = u.emailAddress;
    await Phone.sync(); if (st.err) throw err('drive', st.err);
  };
  Phone.signOut = async () => { st.on = false; st.need = false; st.err = ''; clearTimeout(timer); await Phone.google?.googleDropToken(); await store.keep('driveOn', false); Phone.show?.() };
  store.opened.then(() => { st.on = !!store.get('driveOn'); st.who = store.get('account')?.email || ''; st.at = store.get('syncedAt') || 0; st.every = store.get('every') ?? 30; Phone.sync() });

  /* ---- receipts: receipts.js asks for these three ---- */
  const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s) };
  Phone.receipts = async (tool, x) => {
    if (!st.on) throw err('server_not_connected');
    if (tool === 'search_files') return { payload: { id: await folder('receipts', 'main') } };
    if (tool === 'create_file') { if (!x.base64Content) return { payload: { id: await folder('receipts', 'main') } }; const r = await send({ name: x.title, parents: [await folder('receipts', 'main')], appProperties: { wallet: 'receipt' } }, x.contentMimeType, Uint8Array.from(atob(x.base64Content), c => c.charCodeAt(0))); return { payload: { id: r.id, webViewLink: r.webViewLink } } }
    if (tool === 'download_file_content') return { payload: { content: b64(await (await call(`drive/v3/files/${encodeURIComponent(x.fileId)}?alt=media`)).arrayBuffer()) } };
    throw err('unavailable');
  };
})();
