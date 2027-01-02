/* Data: what is stored, where, and how it gets there.
   settings  data/users/<me>/settings              one document (accounts, categories, budgets, plans, …)
   entries   data/users/<me>/settings/txns/<id>    one document per entry added or edited in the app
   history   data/users/<me>/settings/hist/<month> imported entries, one document per month
   An edited history entry is saved in txns under the same id and wins; a deleted one is saved there as {id, del:true},
   with the record itself for 30 days when I deleted it myself (bin.js). */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const r2 = n => Math.round((+n || 0) * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const clone = x => JSON.parse(JSON.stringify(x));

const DEFAULTS = () => ({
  v: 2,
  accounts: [{ id: 'cash', name: 'Cash', kind: 'Cash', cur: 'PHP', opening: 0 }, { id: 'bank', name: 'Bank account', kind: 'Bank', cur: 'PHP', opening: 0 }],
  cats: clone(WalletImport.CATS), hiddenCats: { income: [], expense: [] }, alias: {}, labelAlias: {},
  labels: [], people: [], templates: [], budgets: [], goals: [], plans: [], debts: [], bills: [], insts: [], policies: [], insDo: [], opts: [], away: [], buyL: [], buyK: {}, rates: { USD: 58, AUD: 37 }, trip: '', tell: 'auto',
});
let S = DEFAULTS(), T = new Map(), ready = false, mode = 'local', syncState = ['', 'Connecting…'];
let hist = {}, over = new Map(), ver = 0;           // ver changes whenever entries or settings change; calculations cache on it
/* Practice ("Try it" in Help): while its window is open, everything works on copies. The real ones are kept here, nothing is
   stored or sent, and they come back when the window closes. What arrives from another device meanwhile goes to the real ones. */
let PRACT = null;
/* A stored copy of the settings takes over after every save and sync. Accounts, payments and the like stay the same objects, with
   the new contents, so an open window or an Undo that holds one doesn't change a copy nobody uses anymore. Lists are always new. */
function adopt(was, now) {
  if (!was || !now || was === now) return now; const id = x => x && typeof x === 'object' && !Array.isArray(x) ? x.id ?? x.name : undefined;
  for (const k in now) if (Array.isArray(now[k]) && Array.isArray(was[k]) && now[k] !== was[k]) {
    const m = new Map(was[k].map(x => [id(x), x])); m.delete(undefined);
    now[k] = now[k].map(x => { const o = id(x) !== undefined && m.get(id(x)); if (!o || o === x) return x; m.delete(id(x)); for (const f in o) if (!(f in x)) delete o[f]; return Object.assign(o, x) });
  }
  return now;
}
const real = { get S() { return PRACT ? PRACT.S : S }, set S(v) { PRACT ? PRACT.S = v : S = v }, get hist() { return PRACT ? PRACT.hist : hist }, set hist(v) { PRACT ? PRACT.hist = v : hist = v }, get over() { return PRACT ? PRACT.over : over }, set over(v) { PRACT ? PRACT.over = v : over = v } };
let settingsRef = null, txCol = null, histCol = null;

/* Settings saved by the first version of the app load into the new shape; nothing in them is dropped silently. */
function upgrade(x) {
  const d = DEFAULTS(); x = clone(x || {});
  if (x.v !== 2) {
    x.accounts = (x.accounts || d.accounts).map(a => ({ cur: 'PHP', ...a }));
    if (x.budgets && !Array.isArray(x.budgets)) x.budgets = Object.entries(x.budgets).filter(([, v]) => +v > 0).map(([c, v]) => ({ id: uid(), name: c, limit: +v, period: 'month', cats: [c] }));
    x.plans = (x.recurring || []).map(r => { const n = new Date(), k = today().slice(0, 7), dim = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate(); let next = k + '-' + pad(Math.min(+r.day || 1, dim)); if (r.last === k) next = stepDate(next, 1, 'm'); return { id: r.id, name: r.name, type: r.type, amt: +r.amt, acct: r.acct, to: r.to, cat: r.cat, every: 1, unit: 'm', next } });
    x.templates = (x.presets || []).map(p => ({ id: p.id, name: p.label || p.cat, type: p.type, acct: p.acct, cat: p.cat, amt: +p.amt, note: p.label || '' }));
    x.v = 2;
  }
  const o = Object.assign(d, x);
  for (const k of ['labels', 'people', 'templates', 'budgets', 'goals', 'plans', 'debts', 'bills', 'insts', 'policies', 'insDo', 'opts', 'away', 'buyL']) if (!Array.isArray(o[k])) o[k] = [];
  for (const l of o.buyL) if (!Array.isArray(l.items)) l.items = [];
  for (const k of ['alias', 'labelAlias', 'rates', 'buyK']) o[k] = o[k] || {};
  o.hiddenCats = o.hiddenCats || { income: [], expense: [] };
  return o;
}
function stepDate(d, n, unit) {   // n months or years later, same day where the month has one
  const [y, m, dd] = d.split('-').map(Number), t = new Date(y, m - 1 + (unit === 'y' ? 12 * n : n), 1);
  return dstr(new Date(t.getFullYear(), t.getMonth(), Math.min(dd, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate())));
}

const local = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch (e) { return false } } };
function setSync(k, txt) { syncState = [k, txt]; if (window.showSync) showSync() }

function rebuild() {
  T = new Map();
  const fix = t => { const c = t.cat && S.alias[t.cat]; let l = t.labels; if (l && l.some(x => x in S.labelAlias)) l = [...new Set(l.map(x => x in S.labelAlias ? S.labelAlias[x] : x).filter(Boolean))]; return c || l !== t.labels ? { ...t, cat: c || t.cat, labels: l } : t };
  for (const m of Object.values(hist)) for (const t of m) T.set(t.id, fix(t));
  for (const t of over.values()) t.del ? T.delete(t.id) : T.set(t.id, fix(t));
  ver++;
}
let draws = 0;
function changed() { ver++; if (draws) return; draws = 1; setTimeout(() => { draws = 0; render() }, 0) }

async function saveS() {
  changed();
  if (PRACT) { PRACT.did = true; return }
  if (mode === 'local') { local.set('pl2-settings', S); return }
  queue([['s', clone(S)]]);
}
const localTx = () => PRACT ? PRACT.did = true : local.set('pl2-txns', [...over.values()]);
async function putTx(list) {
  list = [].concat(list);
  for (const t of list) { over.set(t.id, t); T.set(t.id, t) }
  changed();
  if (mode === 'local') return localTx();
  queue(list.map(t => ['t:' + t.id, clone(t)]));
}
const inHist = id => { const t = T.get(id); return !!t && !!t.old };
async function delTx(ids, keep) { // keep: it can be brought back for 30 days (bin.js)
  const out = [], at = Date.now();
  for (const id of [].concat(ids)) {
    const old = inHist(id), v = keep && T.has(id) ? { id, del: true, at, was: clone(T.get(id)) } : old ? { id, del: true } : null; T.delete(id);
    v ? over.set(id, v) : over.delete(id); out.push(['t:' + id, v && clone(v)]);
  }
  mode === 'local' ? localTx() : queue(out);
  changed();
}
/* Adds imported entries to the monthly history. Entries already there (or edited, or deleted) are left alone. */
async function addHistory(list, onStep) {
  if (PRACT) return { added: 0, bad: list.length };
  const have = new Set(over.keys()); for (const m of Object.values(hist)) for (const t of m) have.add(t.id);
  if (mode !== 'local' && (!fresh || isDown())) return { added: 0, bad: list.length };
  const by = {}; let n = 0; for (const t of list) if (!have.has(t.id)) { (by[t.date.slice(0, 7)] = by[t.date.slice(0, 7)] || []).push(t); n++ }
  let k = 0, bad = 0; const months = Object.keys(by).sort();
  for (const m of months) {
    const items = [...(hist[m] || []), ...by[m]].sort((a, b) => a.ts - b.ts);
    if (mode !== 'local') try { await histCol.doc(m).set(clone({ m, items })) } catch (e) { bad += by[m].length; continue }
    hist[m] = items; if (onStep) onStep(++k, months.length);
  }
  if (mode === 'local') local.set('pl2-hist', hist);
  rebuild(); changed(); return { added: n - bad, bad };
}
async function replaceAll(settings, txns, history) {
  if (PRACT) return 1;
  if (mode !== 'local' && (!fresh || isDown() || pend.size)) return 1; // needs a connection, and nothing waiting
  const months = new Set([...Object.keys(hist), ...Object.keys(history)]), ids = new Set([...over.keys(), ...txns.map(t => t.id)]), next = new Map(txns.map(t => [t.id, t])); let bad = 0;
  if (mode !== 'local') {
    for (const m of months) try { history[m] ? await histCol.doc(m).set(clone({ m, items: history[m] })) : await histCol.doc(m).delete() } catch (e) { bad++ }
    for (const id of ids) try { next.has(id) ? await txCol.doc(id).set(clone(next.get(id))) : await txCol.doc(id).delete() } catch (e) { bad++ }
  }
  S = upgrade(settings); hist = history; over = next; rebuild(); await saveS();
  if (mode === 'local') { localTx(); local.set('pl2-hist', hist) }
  return bad;
}
const backup = () => JSON.stringify({ app: 'peso-line', version: 2, exported: new Date().toISOString(), settings: real.S, txns: [...real.over.values()], hist: real.hist });
function readBackup(text) {
  let o; try { o = JSON.parse(text) } catch (e) { return null }
  if (!o || o.app !== 'peso-line' || !o.settings || typeof o.settings !== 'object' || !Array.isArray(o.txns)) return null;
  const ok = t => t && typeof t.id === 'string' && (t.del || (/^\d{4}-\d\d-\d\d$/.test(t.date) && /^(income|expense|transfer|person|adjust)$/.test(t.type)));
  const h = {}; for (const [m, l] of Object.entries(o.hist || {})) if (/^\d{4}-\d\d$/.test(m) && Array.isArray(l)) h[m] = l.filter(ok);
  return { settings: o.settings, txns: o.txns.filter(ok), hist: h, exported: o.exported };
}

function startLocal(why) {
  mode = 'local'; S = upgrade(local.get('pl2-settings')); hist = local.get('pl2-hist') || {}; over = new Map((local.get('pl2-txns') || []).map(t => [t.id, t]));
  rebuild(); ready = true; setSync('warn', why || 'Saved on this device only'); render();
}
async function boot() {
  if (!window.claude || !claude.use) return startLocal();
  let db = null, user = null; try { [db, user] = await Promise.all([claude.use('db'), claude.use('user')]) } catch (e) { }
  const id = user ? await user.id().catch(() => null) : null;
  if (!db || !id) return startLocal('Sign in to sync');
  mode = 'db'; settingsRef = db.doc('data/users/' + id + '/settings'); txCol = settingsRef.collection('txns'); histCol = settingsRef.collection('hist');
  loadPend(id); const mine = pend.get('s'); if (mine) S = upgrade(mine.v);
  const got = {}, seen = {}; let late = navigator.onLine === false;
  const step = (k, snap, some) => {
    if (some) seen[k] = 1; if (!snap.metadata || !snap.metadata.fromCache) got[k] = 1;
    if (!fresh && got.s && got.t && got.h) { clearTimeout(timer); ready = fresh = true; linkLost = false; pend.size ? sendPend() : tellSync() }
    else if (!ready && late && seen.s && seen.h) { ready = true; tellSync() } // no connection: the copy from an earlier visit
    if (ready) { overlay(); rebuild(); changed() }
  };
  const timer = setTimeout(() => { late = true; setSync('warn', 'Can’t reach your data yet…'); step('', { metadata: { fromCache: true } }) }, 10000);
  const listen = (ref, next) => ref.onSnapshot(next, e => { // a dropped listener is started again; any other end is final
    if (e?.code === 'unavailable') { setTimeout(() => listen(ref, next), 15000); return }
    clearTimeout(timer); setSync('warn', 'Sync stopped. Reload to retry');
  });
  listen(settingsRef, s => { if (!pend.has('s') && s.exists) { real.S = adopt(real.S, upgrade(clone(s.data()))); lastS = clone(s.data()) } step('s', s, s.exists) });
  listen(txCol, s => { real.over = new Map(s.docs.map(d => [d.id, d.data()])); step('t', s, true) });
  listen(histCol, s => { real.hist = {}; for (const d of s.docs) real.hist[d.id] = d.data().items || []; step('h', s, s.docs.length > 0) });
}
