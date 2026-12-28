/* The phone version keeps everything on the device first. This file stands in for the storage the app gets from Claude:
   the same documents, kept in this app's own IndexedDB. drive.js copies them to Google Drive.
   Each document: {d: data, or null when deleted, t: when it changed, s: the change Drive is known to have}. */
const Phone = window.Phone = { native: false, plug: {} };
(() => {
  const cap = window.capacitorExports;
  if (cap?.Capacitor?.isNativePlatform()) { Phone.native = true; for (const n of ['Wallet', 'App', 'Camera', 'LocalNotifications', 'Filesystem']) Phone.plug[n] = cap.registerPlugin(n) }
  const native = Phone.native, ROOT = 'data/users/me/settings', docs = new Map(), meta = new Map(), subs = new Set();
  const done = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) });
  /* On a computer Wallet could be open twice. Each window keeps its own copy in memory, so the older one would write over the newer.
     The first window therefore holds a lock; another one waits a moment (a page being loaded again still holds it), then offers to
     take over. A window that lost the lock leaves the page at once, before it can write anything. */
  const turn = () => native ? 0 : new Promise(ok => {
    if (!navigator.locks) return ok(); const other = () => location.replace(window.WALLET_CLIENT === undefined ? 'about:blank' : 'other.html');
    const mine = () => { ok(); return new Promise(() => {}) }, here = /[?&]here\b/.test(location.search); if (here) history.replaceState(null, '', location.pathname);
    if (here) return navigator.locks.request('wallet', { steal: true }, mine).catch(other);
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 1500);
    navigator.locks.request('wallet', { signal: stop.signal }, () => { clearTimeout(t); return mine() }).catch(other);
  });
  let db;
  const opened = (async () => {
    await turn();
    const r = indexedDB.open('wallet', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('meta') };
    db = await done(r); navigator.storage?.persist?.().catch(() => {});
    const tx = db.transaction(['docs', 'meta']);
    const all = async (name, into) => { const o = tx.objectStore(name), [k, v] = await Promise.all([done(o.getAllKeys()), done(o.getAll())]); k.forEach((x, i) => into.set(x, v[i])) };
    await Promise.all([all('docs', docs), all('meta', meta)]);
  })();
  /* everything given is written together, or none of it. The copy in memory changes at once, so nothing works from an old one. */
  const write = (list, more = []) => new Promise((ok, no) => {
    const was = [[docs, list], [meta, more]].flatMap(([m, l]) => l.map(([k, v]) => { const old = m.get(k); m.set(k, v); return () => { if (m.get(k) === v) old === undefined ? m.delete(k) : m.set(k, old) } }));
    const tx = db.transaction(['docs', 'meta'], 'readwrite', { durability: 'strict' });
    for (const [k, v] of list) tx.objectStore('docs').put(v, k); for (const [k, v] of more) tx.objectStore('meta').put(v, k);
    tx.oncomplete = () => ok();
    tx.onabort = () => { for (const undo of was) undo(); no(Object.assign(new Error('not saved'), { code: tx.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable' })) };
  });
  let last = 0; const stamp = was => last = Math.max(Date.now(), last + 1, (was || 0) + 1);
  const copy = x => x === undefined ? x : JSON.parse(JSON.stringify(x));
  const short = p => p === ROOT ? 's' : p.slice(ROOT.length + 1);
  const tell = keys => { for (const f of subs) f(keys) };
  async function put(k, d) { await opened; const was = docs.get(k), v = { d: copy(d), t: stamp(was?.t), s: was?.s || 0 }; await write([[k, v]]); tell([k]); Phone.changed?.() }
  const snapDoc = k => { const x = docs.get(k); return { id: k.split('/').pop(), exists: !!x?.d, data: () => copy(x?.d) ?? undefined, metadata: { fromCache: false } } };
  function listen(hit, make, next, fail) {
    let on = true, due = 0; const send = () => { due = 0; if (on) next(make()) };
    const f = keys => { if (!due && keys.some(hit)) due = setTimeout(send, 0) };
    opened.then(() => { subs.add(f); send() }, e => fail?.({ code: 'failed', message: String(e) })); return () => { on = false; subs.delete(f) };
  }
  const doc = p => { const k = short(p); return { get: async () => { await opened; return snapDoc(k) }, set: d => put(k, d), delete: () => put(k, null), collection: n => col(p + '/' + n), onSnapshot: (n, e) => listen(x => x === k, () => snapDoc(k), n, e) } };
  const col = p => { const pre = short(p) + '/'; return { doc: id => doc(p + '/' + id), onSnapshot: (n, e) => listen(x => x.startsWith(pre), () => ({ docs: [...docs.keys()].filter(k => k.startsWith(pre) && docs.get(k).d).map(snapDoc), metadata: { fromCache: false } }), n, e) } };
  Phone.store = { opened, docs, meta, write, tell, stamp, put, get: k => meta.get(k), keep: (k, v) => opened.then(() => write([], [[k, copy(v)]])) };
  const parts = { db: () => ({ doc }), user: () => ({ id: async () => 'me' }), downloads: () => ({ save: f => Phone.saveFile(f.filename, f.data) }), mcp: () => ({ callTool: (server, tool, input) => Phone.receipts(tool, input) }) };
  window.claude = { use: async n => parts[n] ? parts[n]() : null };
})();
