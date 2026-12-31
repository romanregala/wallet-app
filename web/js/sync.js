/* Changes made without a connection. Every save goes through a queue: the change shows at once, waits in this browser,
   and leaves the queue when the server has it. Unsent changes survive closing the app and are sent when it is back online.
   Keys: 's' for the settings, 't:<id>' for an entry (a null value deletes it). */
const pend = new Map(); // key -> {n, v, base?, stale?, bad?}
let pendKey = '', pendN = 0, kept = true, stored = false, sending = false, linkLost = false, tries = 0, lateSent = 0, sendT, fresh = false, lastS = null;
const isDown = () => !window.Phone && (linkLost || navigator.onLine === false); // the phone app keeps everything on the phone, so it is never cut off
const HOPELESS = ['invalid_argument', 'quota_exceeded', 'transform_error', 'too_big']; // trying again can't help

function keepPend() {
  if (!pendKey || (!pend.size && !stored)) return;
  kept = local.set(pendKey, [...pend].map(([k, p]) => ({ k, v: p.v, base: p.base }))); stored = pend.size > 0;
}
function loadPend(id) {
  pendKey = 'pl2-unsent-' + id;
  for (const x of local.get(pendKey) || []) { pend.set(x.k, { n: ++pendN, v: x.v, base: x.base, stale: true }); stored = true }
}
function queue(list) { // [[key, value]]
  if (PRACT) { PRACT.did = true; return }
  for (const [k, v] of list) { const was = pend.get(k), p = { n: ++pendN, v, stale: was?.stale || !fresh || isDown() }; if (k === 's') p.base = was ? was.base : lastS; pend.set(k, p) }
  keepPend(); sendPend();
}
/* unsent entries win over what the server sends */
function overlay() { for (const [k, p] of pend) if (k !== 's') { const id = k.slice(2); p.v ? real.over.set(id, p.v) : real.over.delete(id) } }

const within = (job, ms) => new Promise((ok, no) => { const t = setTimeout(() => no({ code: 'timeout' }), ms); job.then(ok, no).finally(() => clearTimeout(t)) });
async function sendOne(k) {
  if (k !== 's') { const v = pend.get(k).v, d = txCol.doc(k.slice(2)); return v ? d.set(clone(v)) : d.delete() }
  if (pend.get(k).stale) { // another device may have changed the settings meanwhile: put both sets of changes together
    const got = await settingsRef.get(); if (got.metadata?.fromCache) throw { code: 'unavailable' };
    const p = pend.get(k); if (got.exists) { real.S = adopt(real.S, upgrade(merge3(p.base, clone(real.S), clone(got.data())))); p.v = clone(real.S); p.base = clone(got.data()); rebuild(); changed() }
  }
  const v = clone(pend.get(k).v); await settingsRef.set(v); lastS = v;
}
async function sendPend() {
  if (sending || !txCol) return; clearTimeout(sendT); sending = true; const slow = setTimeout(tellSync, 900);
  for (let k; (k = [...pend.keys()].find(x => !pend.get(x).bad));) {
    const n = pend.get(k).n;
    try {
      await within(sendOne(k), 20000); linkLost = false; tries = 0; const p = pend.get(k);
      if (p.stale) lateSent++; if (p.n === n) { pend.delete(k); keepPend() } else p.stale = false;
    } catch (e) {
      const p = pend.get(k); console.warn('save failed', e?.code || e?.message);
      if (HOPELESS.includes(e?.code)) { p.bad = true; toast(k === 's' ? 'That change could not be saved.' : 'An entry could not be saved. Open it and save again.'); continue }
      linkLost = true; for (const x of pend.values()) x.stale = true;
      sendT = setTimeout(sendPend, Math.min(5000 * 2 ** tries++, 60000)); break;
    }
  }
  clearTimeout(slow); sending = false;
  if (!pend.size && lateSent) { toast(lateSent === 1 ? 'Back online. 1 change synced' : `Back online. ${lateSent} changes synced`); lateSent = 0; sendWaiting() }
  tellSync();
}
function tellSync() {
  if (window.Phone && ready) return setSync(...Phone.state()); if (mode !== 'db') return; const n = pend.size, bad = [...pend.values()].filter(p => p.bad).length;
  if (n && isDown()) setSync('warn', n + ' to sync'); else if (bad) setSync('warn', bad + ' not saved'); else if (n) setSync('', 'Saving…');
  else if (isDown()) setSync('warn', 'No signal'); else if (fresh) setSync('ok', 'Synced'); else if (ready) setSync('warn', 'Reconnecting…'); else setSync(syncState[0], syncState[1]);
}
/* the line above the page while there is no connection */
function netNote() {
  if (window.Phone) return Phone.note(); if (mode !== 'db' || !ready) return ''; const n = pend.size, what = n === 1 ? '1 change is' : n + ' changes are';
  if (n && isDown()) return kept ? `No signal. ${what} kept on this device and will sync when you’re back online.` : `No signal. ${what} waiting. Keep Wallet open until you’re back online, or ${n === 1 ? 'it' : 'they'} will be lost.`;
  if (isDown()) return 'No signal. You can keep adding records. Don’t close Wallet, as it may not open again until you’re back online.';
  return fresh ? '' : 'Showing the last data saved on this device while Wallet reconnects.';
}
addEventListener('online', () => { linkLost = false; tries = 0; tellSync(); sendPend() });
addEventListener('offline', tellSync);
document.addEventListener('visibilitychange', () => { if (!document.hidden && pend.size) sendPend() });

/* Three-way merge: what I changed since `base` is applied on top of `theirs`. Lists are matched by id or name. */
const steady = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(y => [y, v[y]])) : v);
function merge3(base, mine, theirs) {
  const same = (a, b) => steady(a) === steady(b), obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  if (same(mine, theirs) || same(mine, base)) return theirs; if (same(theirs, base)) return mine;
  if (obj(mine) && obj(theirs)) {
    const o = {}, b = obj(base) ? base : {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = merge3(b[k], mine[k], theirs[k]); if (v !== undefined) o[k] = v }
    return o;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const key = x => obj(x) ? x.id ?? x.name : x, map = l => new Map(l.map(x => [key(x), x])), b = map(Array.isArray(base) ? base : []), m = map(mine), t = map(theirs), out = new Map();
    const moved = !same([...m.keys()].filter(k => b.has(k)), [...b.keys()].filter(k => m.has(k)));
    for (const k of moved ? [...m.keys(), ...t.keys()] : [...t.keys(), ...m.keys()]) {
      if (out.has(k)) continue;
      if (m.has(k) && t.has(k)) out.set(k, merge3(b.get(k), m.get(k), t.get(k)));
      else { const v = m.has(k) ? m.get(k) : t.get(k); if (!b.has(k) || !same(v, b.get(k))) out.set(k, v) } // gone on one side: stays only if new or changed on the other
    }
    return [...out.values()];
  }
  return mine;
}
