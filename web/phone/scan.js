/* Scan receipts: up to five photos, or screenshots of digital receipts (slip.js, slipui.js), are read on this phone (WalletPlugin.readText, receipt.js), then each is checked by the
   person before it becomes a record. Nothing is saved without a tap. Leaving forgets the photos not yet saved. */
let SCAN = null; const SCAN_MAX = 5; // { shots: [{ big, small, w, h, read }], i, n, busy }
const scanPic = document.createElement('input'); Object.assign(scanPic, { type: 'file', accept: 'image/*', multiple: true, hidden: true, id: 'scanPic' }); document.body.append(scanPic);
Phone.scanBuy = d => { if (SCAN) SCAN.buy = d }; // what was bought leaves the shopping list with the first receipt saved
Phone.scanning = () => !!SCAN && !$('#sheet').hidden && !!$('.scn');

async function scanAdd(files) {
  const s = SCAN, room = SCAN_MAX - s.shots.length; if (files.length > room) toast(`Up to ${SCAN_MAX} receipts at a time`);
  const list = files.slice(0, room); for (const [i, f] of list.entries()) {
    let c; try { c = await photoCanvas(f) } catch (e) { toast('That photo could not be read. Try a JPG or PNG.'); continue }
    if (SCAN !== s) return; const paper = !isScreen(c); if (paper) { c = await cropPhoto(c, i + 1, list.length, true); if (SCAN !== s) return; if (!c) continue } // a screenshot needs no crop
    s.shots.push({ ...shotOf(c), day: dayIn(f.name), cut: paper }); if ($('.scn')) scanSheet();
  }
}
/* screenshots carry their day in the name: Screenshot_20261228-181712_App.jpg */
const dayIn = n => { const m = String(n || '').match(/(?<!\d)(20\d\d)[-_]?(\d\d)[-_]?(\d\d)(?=[-_ ]|$)/), d = m && `${m[1]}-${m[2]}-${m[3]}`; return d && dstr(new Date(d + 'T12:00')) === d && d <= today() && dayGap(d, today()) < 400 ? d : '' };
paperHelp = async c => { // the phone can read, so the text tells where the receipt is, and which way is up
  if (!PH.Wallet?.readText) return null; const k = Math.min(1, 1600 / Math.max(c.width, c.height)), t = document.createElement('canvas'); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  const { lines, turn } = Receipt.upright((await PH.Wallet.readText({ data: t.toDataURL('image/jpeg', .85).split(',')[1] })).lines, t.width, t.height); let up = t; for (let i = 0; i < turn; i++) up = turned(up); return { r: Paper.text(lines, up.width, up.height, Paper.find(...tinyOf(up))), turn };
};
/* two sizes: a sharp one to read the small print, dropped afterwards, and the one that is kept with the record */
const shotOf = c => ({ big: c.toDataURL('image/jpeg', .9).split(',')[1], small: cutOut(c, { x: 0, y: 0, w: 1, h: 1 }), w: c.width, h: c.height });
const jpg = b => 'data:image/jpeg;base64,' + b;

function scanSheet() {
  const l = SCAN.shots, full = l.length >= SCAN_MAX;
  openSheet('Scan receipts', `<div class="scn"><p class="small mut">Up to ${SCAN_MAX} at a time, one photo or screenshot for each receipt. A photo is cropped for you to confirm.</p>
    ${l.length ? `<div class="scg">${l.map((x, i) => `<div><img alt="Receipt ${i + 1}" src="${jpg(x.small)}"><button type="button" class="sce" data-a="scanCrop" data-i="${i}" aria-label="Crop or rotate receipt ${i + 1}">${icon('cropI')}<span>${sizeOf(x.small)}</span></button><button type="button" data-a="scanDrop" data-i="${i}" class="scd" aria-label="Remove receipt ${i + 1}">${icon('x') || '×'}</button></div>`).join('')}${full ? '' : `<span class="scm">${SCAN_MAX - l.length} more</span>`}</div>` : ''}
    <div class="scb"><button type="button" class="b ib" data-a="scanShot"${full ? ' disabled' : ''}>${icon('camera')}Take photo</button><button type="button" class="b ib" data-a="scanPick"${full ? ' disabled' : ''}>${icon('photo')}Choose photos</button></div>
    <p class="small mut">They’re read on this phone, also without signal. The size shown is what’s kept, already made smaller.</p>
    <div class="foot"><button type="button" class="b p" data-a="scanRead"${l.length ? '' : ' disabled'}>${l.length ? `Read ${nOf(l.length, 'receipt')}` : 'Add a photo first'}</button></div></div>`);
}
async function scanCrop(i) {
  const s = SCAN, x = s.shots[i]; let c; try { c = await b64Canvas(x.big) } catch (e) { return toast('That photo could not be opened') }
  if (SCAN !== s) return; const o = await cropPhoto(c, 1, 1, true, !x.cut && !isScreen(c)); if (!o || SCAN !== s) return; x.cut = true; Object.assign(x, shotOf(o)); if (!x.read) return scanSheet();
  /* already being checked: read the new cut, and fill it in only where nothing was changed by hand */
  scanPull(); toast('Reading it again…'); let r; try { r = await readShot(x) } catch (e) { r = null } if (SCAN !== s || s.shots[s.i] !== x || !$('#scF')) return; scanPull();
  if (r?.total && !x.mine) { x.read = r; Object.assign(x, r.slip ? slipDraft(r, x.day) : draftOf(r)); toast('Read again') } else { x.read = { ...x.read, box: r?.box && r.total === calc(x.f.amt) ? r.box : null, parts: r?.total === calc(x.f.amt) ? r.parts : null, w: r?.w || x.w, h: r?.h || x.h }; toast('The photo was changed') } scanDraw();
}
async function readShot(x) {
  const go = async s => Receipt.read((await PH.Wallet.readText({ data: s.big })).lines, today(), s.w, s.h), turnBy = async (s, k) => { let c = await b64Canvas(s.big); while (k-- > 0) c = turned(c); return shotOf(c) };
  const lines = (await PH.Wallet.readText({ data: x.big })).lines, slipOf = l => Receipt.slip(l, today(), x.w, x.h); let slip = slipOf(lines);
  if (slip && !slip.sure) { const k = Math.min(1.8, 3200 / Math.max(x.w, x.h)), c = await b64Canvas(x.big), o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height); const l = (await PH.Wallet.readText({ data: o.toDataURL('image/jpeg', .95).split(',')[1] })).lines.map(q => ({ t: q.t, p: q.p.map(v => v / k) })), again = slipOf(l); if (again?.sure) slip = again } // the amounts don't add up: a second look, enlarged
  if (slip) return { ...Receipt.read(lines, today(), x.w, x.h), total: slip.amt, box: slip.box, parts: null, rest: [], turn: 0, slip, w: x.w, h: x.h }; // a bank or wallet app's screen
  let s = x, r = Receipt.read(lines, today(), x.w, x.h); if (r.turn) s = await turnBy(x, r.turn); // the photo is kept the way it reads
  if (!r.total && r.found < 4) for (let k = 1; k < 4 && !r.total; k++) { const s2 = await turnBy(x, k), r2 = await go(s2); if (r2.total) { r = r2; s = r2.turn ? await turnBy(s2, r2.turn) : s2 } } // lying so that nothing could be read
  Object.assign(x, { big: s.big, small: s.small, w: s.w, h: s.h }); return { ...r, w: s.w, h: s.h };
}
async function scanRead() {
  const s = SCAN; if (s.busy) return; s.busy = true; const b = $('[data-a=scanRead]'); $$('.scn button').forEach(e => e.disabled = true);
  for (const [i, x] of s.shots.entries()) {
    if (b?.isConnected) b.textContent = `Reading ${i + 1} of ${s.shots.length}…`;
    try { x.read = await readShot(x) } catch (e) { console.warn('scan', e.message); x.read = { ...Receipt.read([], today()), failed: true } }
    if (SCAN !== s) return;
  }
  s.busy = false; s.i = 0; s.n = 0; scanNext();
}

/* A shop recorded before keeps the name and category it got then */
function knownShop(r) {
  const ix = noteIndex().ix.expense, full = norm(r.shop); if (full && ix[full]) return ix[full];
  const first = full.split(' ').slice(0, 2).join(' ');
  return Object.entries(ix).filter(([k]) => k.length > 4 && (full.startsWith(k + ' ') || first.length > 4 && k.startsWith(first + ' ') || r.head.some(h => h === k))).sort((a, b) => b[1].n - a[1].n)[0]?.[1];
}
/* What I call a shop, learned when I change the printed name while checking: S.shopAs = { 'printed name': { note, cat, as } }.
   It syncs with the settings. A letter or two misread still finds it. */
const shopKey = s => norm(s).replace(/ /g, '');
function myName(r) {
  const k = r.shop && shopKey(r.shop), all = S.shopAs || {}; if (!k || k.length < 4) return null; if (all[k]) return { k, ...all[k] };
  const b = Object.keys(all).map(x => [Receipt.alike(x, k), x]).sort((a, c) => c[0] - a[0])[0]; return b && b[0] >= .85 ? { k: b[1], ...all[b[1]] } : null;
}
function learnShop(r, f) { // gives back a way to undo it, or nothing when there was nothing to learn
  const was = S.shopAs, k = r.shop && shopKey(r.shop), note = f.note.trim(), old = myName(r); if (!k || k.length < 4) return null; const next = { ...was };
  if (!note) return null; if (shopKey(note) === k) { if (!old) return null; delete next[old.k] } else { if (old && old.note === note && old.cat === f.cat) return null; delete next[old?.k]; next[old?.k || k] = { note, cat: f.cat, as: old?.as || r.shop } }
  S.shopAs = next; saveS(); return { said: shopKey(note) !== k && old?.note !== note, undo: () => { S.shopAs = was; saveS() } };
}
/* An item's category: what I chose for it before (S.itemAs), what the words say, or a note of mine that is just this item */
const itemKey = n => norm(n).replace(/\S*\d\S*/g, '').replace(/\s+/g, ' ').trim();
const itemCatOf = n => { const k = itemKey(n), has = c => S.cats.expense.includes(c), mine = S.itemAs?.[k]; if (mine && has(mine)) return mine; const c = Receipt.itemCat(n), note = k.length > 3 && noteIndex().ix.expense[k]?.cat; return c && (c === 'any' || has(c)) ? c === 'any' && note && has(note) ? note : c : note && has(note) ? note : '' };
function learnItems(x, f) { // another category than the items suggested: next time these items go there
  const c = x.byItems; if (!c || !f.cat || f.cat === c) return null; const was = S.itemAs, l = x.read.items.filter(i => itemCatOf(i.n) === c).map(i => itemKey(i.n)).filter(k => k.length > 2); if (!l.length) return null;
  const next = { ...was }; for (const k of l) { delete next[k]; next[k] = f.cat } S.itemAs = Object.fromEntries(Object.entries(next).slice(-300)); saveS(); return () => { S.itemAs = was; saveS() };
}
/* notes I use most in a category, to tap instead of typing */
const usualNotes = cat => { const lim = dstr(new Date(Date.now() - 365 * 864e5)), n = {}; if (!cat) return []; for (const t of txs()) { if (t.date < lim) break; if (t.type !== 'expense' || t.cat !== cat || !t.note || t.note.length > 28) continue; const k = norm(t.note), x = n[k] ||= { note: t.note, n: 0 }; x.n++ } return Object.values(n).filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5).map(x => x.note) };
function scanNames() {
  if (SCAN.shots[SCAN.i].read.slip) return slipNames(); const e = $('#scNm'); if (!e) return; const x = SCAN.shots[SCAN.i], f = x.f, mine = x.as; if (mine && f.note === mine.note) { e.innerHTML = `<p class="small mut">Printed as ${esc(mine.as)}. <button type="button" class="lnk" data-a="scanForget">Use that instead</button></p>`; return }
  const l = x.read.shop && f.note === x.read.shop && !x.old && !x.read.paper ? usualNotes(f.cat) : []; e.innerHTML = l.length ? `<span class="small mut">Do you call it something else? Wallet remembers it</span><div class="chips scrollx">${l.map(n => `<button type="button" class="chip" data-a="scanName" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
}
/* Rides, the way I write them: "Grab - Office to Trinoma". S.places keeps the names I give to places; places in my earlier notes count too. */
const RIDE_NOTE = /^(.+?)\s+-\s+(.+?)\s+to\s+(.+)$/i;
const ridePast = () => cached('rides', () => { const p = {}, apps = {}; for (const t of txs()) { if (t.type !== 'expense' || !t.note) continue; const m = t.note.trim().match(RIDE_NOTE), a = shopKey(m ? m[1] : t.note); if (m) for (const n of [m[2], m[3]]) { const k = shopKey(n); if (k.length > 2) { const x = p[k] ||= { n: n.trim(), c: 0 }; x.c++ } } if (m || a.length < 9) { const x = apps[a] ||= { name: {}, cat: {}, acct: {} }, add = (o, v) => v && (o[v] = (o[v] || 0) + 1); add(x.name, (m ? m[1] : t.note).trim()); add(x.cat, t.cat); if (acct(t.acct) && !acct(t.acct).archived && (acct(t.acct).cur || 'PHP') === 'PHP') add(x.acct, t.acct) } } return { p, apps } });
const mostOf = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
function placeName(n) { // { n, known }
  const k = shopKey(n), mine = S.places?.[k]; if (mine) return { n: mine, known: true }; const { p } = ridePast(); if (p[k]) return { n: p[k].n, known: true };
  const b = Object.entries(p).filter(([x]) => x.length > 4 && k.startsWith(x)).sort((a, c) => c[0].length - a[0].length || c[1].c - a[1].c)[0]; return b ? { n: b[1].n, known: true } : { n, known: false };
}
function rideDraft(rd) {
  const past = ridePast().apps[shopKey(rd.app)], name = mostOf(past?.name) || rd.app, a = rd.from && placeName(rd.from), b = rd.to && placeName(rd.to);
  return { note: a && b ? `${name} - ${a.n} to ${b.n}` : name, cat: mostOf(past?.cat), acct: (rd.by === 'grabpay' && live().find(x => /grab ?pay/i.test(x.name))?.id) || mostOf(past?.acct), sure: !!(a?.known && b?.known) };
}
function learnRide(x, f) { // the names I gave to the two places
  const rd = x.read.ride, m = f.note.trim().match(RIDE_NOTE); if (!m || !rd.from) return null; const was = S.places, next = { ...was }; let said = false;
  for (const [app, me] of [[rd.from, m[2].trim()], [rd.to, m[3].trim()]]) { const k = shopKey(app); if (k.length > 2 && placeName(app).n !== me) { delete next[k]; next[k] = me; said = true } } if (!said) return null;
  S.places = Object.fromEntries(Object.entries(next).slice(-300)); saveS(); return { said: false, undo: () => { S.places = was; saveS() } };
}
/* the bank printed near the payment, when one of my accounts carries its name */
const bankOn = (r, a) => { const w = norm(a.name).split(' ')[0]; return r.paidBy === 'card' && ['Bank', 'Credit card'].includes(a.kind) && w.length > 2 && (r.pay || []).some(t => t.split(' ').includes(w)) && !((r.pay || []).some(t => /\bdebit\b/.test(t)) && a.kind === 'Credit card') };
function draftOf(r) {
  const rd = r.ride && rideDraft(r.ride), paper = rd ? { note: rd.note, cat: rd.cat } : r.paper && Object.entries(noteIndex().ix.expense).filter(([k]) => k.split(' ').includes(r.paper)).sort((a, b) => b[1].n - a[1].n)[0]?.[1]; // how I wrote such a top-up or ticket before
  const as = rd ? null : myName(r), old = as || paper || !r.paper && r.shop && knownShop(r), has = c => S.cats.expense.includes(c), base = old && has(old.cat) ? old.cat : has(r.cat) && (r.shopSure || r.catOwn) ? r.cat : (r.shop && guessCat('expense', r.shop)) || (has(r.cat) ? r.cat : '');
  /* a shop that sells many things: what was bought says more than its name. A name I gave it myself wins. */
  const it = !r.paper && !as?.cat && Receipt.bought(r.items || [], itemCatOf), byItems = it && has(it.cat) && (!base || ['Groceries', 'Shopping'].includes(base) || !old && !r.shopSure && !r.catOwn) ? it : null, cat = byItems ? it.cat : base;
  const l = live(), bill = cashOf().bill || l.find(a => a.kind === 'Cash')?.id, named = r.paidBy && l.find(a => r.paidBy === 'gcash' ? /g-?cash/i.test(a.name) : r.paidBy === 'maya' ? /maya/i.test(a.name) : bankOn(r, a))?.id, usual = usualAcct('expense', cat);
  const at = rd?.acct ? rd.acct : r.paidBy === 'cash' && bill ? bill : named || usual, cur = acct(at)?.cur || 'PHP';
  const f = { type: 'expense', amt: r.total ? r.total.toFixed(2) : '', cur, rate: cur === 'PHP' ? '' : rate(cur), date: r.date || today(), note: old ? old.note : r.shop, cat, acct: at, labels: tripNow() ? [tripNow()] : [], split: [], dir: 'in', src: 'scan', pay: '', coins: '', chg: '' };
  f.gave = r.gave || 0; if (r.cash) paidWith(f, r.total)
  const ask = { amt: !r.total ? 'Couldn’t find it. Please type it' : r.totalSure ? '' : 'Not sure. Please check', note: rd ? (!r.ride.from ? 'Couldn’t find the route' : rd.sure ? '' : 'The route as the app names it. Please check') : r.shop || old ? (old || r.shopSure ? '' : 'Not sure. Please check') : 'Couldn’t find it', cat: !cat ? 'Please choose one' : byItems && !(old && base === cat) ? (S.itemAs?.[itemKey(it.of)] === cat && it.sure ? '' : `From the items, like ${it.of}. Please check`) : old || r.shopSure ? '' : 'Not sure. Please check', date: !r.date ? 'Not found, so today' : r.dateSure || r.date === today() ? '' : 'Not sure. Please check', acct: named && r.paidBy === 'card' ? 'Its bank is on the receipt. Please check' : r.paidBy === 'card' && acct(at)?.kind !== 'Credit card' ? 'It looks paid by card' : '' };
  return { f, ask, as, old: !!old, byItems: byItems ? cat : '' };
}
/* a guess that is right needs one tap on its small check */
const okBtn = (k, a) => /\. Please check$/.test(a || '') ? `<button type="button" class="sok" data-a="scanOk" data-v="${k}" aria-label="This is right"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Correct</span></button>` : '';
/* the bill handed over, and its change */
const paidWith = (f, n) => { const on = f.gave > n, pl = on ? coinsGiven(f.gave) : 0; f.pay = on ? 'b' + r2(f.gave - pl) : ''; f.plus = pl ? String(pl) : ''; f.chg = on ? String(coinPart(r2(f.gave - n)) || '') : ''; f.coins = f.tip = '' };
function scanNext() {
  const s = SCAN, x = s.shots[s.i]; if (!x) { const n = s.n; SCAN = null; closeSheet(); if (!n) toast('No receipts saved'); else if (n > 1) toast(nOf(n, 'record') + ' saved', s.undo); return }
  Object.assign(x, x.read.slip ? slipDraft(x.read, x.day) : draftOf(x.read)); x.keep = true; scanDraw();
}
const markOf = (r, b = r.box) => b ? { l: b[0] / r.w * 100, t: b[1] / r.h * 100, w: (b[2] - b[0]) / r.w * 100, h: (b[3] - b[1]) / r.h * 100 } : null;
const markHtml = r => (r.parts?.map(p => p.box) || [r.box]).map(b => markOf(r, b)).map(m => m ? `<i style="left:${m.l - 1}%;top:${m.t - .5}%;width:${m.w + 2}%;height:${m.h + 1}%"></i>` : '').join('');
const samePay = f => { const n = calc(f.amt); return n > 0 && txs().find(t => t.type === 'expense' && t.date === f.date && t.acct === f.acct && Math.abs((t.total || t.amt) - n) < .005) };
function scanDraw() {
  if (SCAN.shots[SCAN.i].read.slip) return slipDraw(); const s = SCAN, x = s.shots[s.i], { f, ask, read: r } = x, last = s.i === s.shots.length - 1, many = s.shots.length > 1; F = f; f.scan = () => { scanPull(); scanTell() };
  const row = (k, label, ctl) => `<div class="scr${ask[k] ? ' q' : ''}" data-r="${k}"><span class="k">${label}</span><div>${ctl}${ask[k] ? `<small>${esc(ask[k])}${okBtn(k, ask[k])}</small>` : ''}</div></div>`;
  openSheet(many ? `Receipt ${s.i + 1} of ${s.shots.length}` : 'Check your receipt', `<form class="scn" id="scF" autocomplete="off">${many ? `<div class="scp" aria-hidden="true">${s.shots.map((_, i) => `<i${i <= s.i ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}
    ${r.failed || !r.found ? '<p class="note">Wallet couldn’t read this photo. You can still fill it in here.</p>' : ''}
    <div class="sct"><button type="button" class="scv" data-a="scanBig" aria-label="Show the photo bigger"><span><img alt="" src="${jpg(x.small)}">${markHtml(r)}</span></button>
      <label class="${ask.amt ? 'q' : ''}" data-r="amt">Total<span class="sca"><b>${esc(SYM[f.cur] || f.cur)}</b><input id="scAmt" inputmode="decimal" placeholder="0.00" value="${esc(f.amt)}"></span><small>${ask.amt ? ask.amt + okBtn('amt', ask.amt) : 'Tap the photo to compare'}</small></label></div>
    ${r.ride?.toll ? `<div class="sco"><p class="scq"><b>${exact(r.ride.toll, f.cur)} toll included</b><span>It’s part of this total</span></p></div>` : ''}
    ${r.rest?.length ? `<div class="sco">${r.parts ? `<p class="scq"><b>${nOf(r.parts.length, 'ticket')} added up</b><span>${r.parts.map(p => exact(p.n, f.cur)).join(' + ')}</span></p>` : ''}<span class="small mut">${r.parts ? 'Only one of them is yours? Tap it' : r.rest.some(o => o.parts) ? 'More than one ticket? Tap their sum' : ask.amt ? 'Is it one of these?' : 'Wrong total? Tap the right one'}</span><div class="chips">${r.rest.map((o, i) => `<button type="button" class="chip" data-a="scanAmt" data-i="${i}">${exact(o.n, f.cur)}</button>`).join('')}</div></div>` : ''}
    <div class="scf">${row('note', r.ride ? 'Ride' : 'Shop', `<input id="scNote" maxlength="80" aria-label="Shop" placeholder="Name of the shop" value="${esc(f.note)}" autocomplete="off" ${noteAria}>${noteList}<div id="scNm"></div>`)}
      ${row('cat', 'Category', `<select id="scCat" aria-label="Category">${f.cat ? '' : '<option value="">Choose a category</option>'}${opts(S.cats.expense, f.cat)}</select>`)}
      ${row('date', 'Date', `<input type="date" id="scDate" aria-label="Date" max="${today()}" value="${esc(f.date)}">`)}
      ${row('acct', 'Paid from', `<select id="scAcct" aria-label="Paid from">${acctOpts(f.acct)}</select>`)}
</div>
    <div id="scPay"></div>
    <div class="sec"><button type="button" class="b s" data-a="scanSplit">Split this bill</button>${hq('split')}</div>
    <p class="note" id="scSame" hidden></p>
    <label class="ck scx"><input type="checkbox" role="switch" id="scKeep"${x.keep ? ' checked' : ''}> Keep the photo with the record</label>
    <div class="foot scgo"><button type="button" class="b" data-a="scanSkip">${many ? 'Skip' : 'Cancel'}</button><button class="b p" type="submit">${last ? 'Save' : 'Save and next'}</button></div></form>`);
  scanCentre(); scanTell(); scanNames();
}
function scanCentre() { // the small photo shows the part with the total
  const v = $('.scv'), img = v.querySelector('img'), m = markOf(SCAN.shots[SCAN.i].read), put = () => { const h = v.firstElementChild.offsetHeight, y = m ? (m.t + m.h / 2) / 100 * h - v.clientHeight * .6 : 0; v.firstElementChild.style.top = -Math.max(0, Math.min(y, h - v.clientHeight)) + 'px' };
  if (img.complete) put(); else img.onload = put;
}
function scanPull() {
  if (!$('#scF')) return; const x = SCAN.shots[SCAN.i], f = x.f, v = id => $('#' + id).value; Object.assign(f, { amt: v('scAmt').trim(), note: v('scNote'), date: v('scDate') }); if ($('#scCat')) f.cat = v('scCat'); if ($('#scTo')) f.to = v('scTo'); if ($('#scFee')) f.fee = v('scFee').trim(); if ($('#scPl') && !$('#scPlL').hidden) x.plan = $('#scPl').checked; x.keep = $('#scKeep').checked; if ($('#fChg')) Object.assign(f, { chg: v('fChg'), coins: v('fCoin') });
  if (f.acct !== v('scAcct')) { f.acct = v('scAcct'); const c = acct(f.acct)?.cur || 'PHP'; if (c !== f.cur) { f.cur = c; f.rate = c === 'PHP' ? '' : rate(c); $('.sca b').textContent = SYM[c] || c } }
}
/* how it was paid follows the total and the account, and so does the hint about a record that looks the same */
function scanTell() {
  if (SCAN.shots[SCAN.i].read.slip) return slipTell();
  const f = SCAN.shots[SCAN.i].f, e = $('#scPay'), c = cashOf(), bill = acct(c.bill);
  if (paysCash(f)) { if (!$('#cashC')) e.innerHTML = `${cashRow(f)}<p class="small mut" id="scSay"></p>`; cashSync(f); $('#scSay').textContent = cashSay(f) }
  else e.innerHTML = bill && f.cur === (bill.cur || 'PHP') ? `<div class="cash"><span class="lb">How did you pay?</span><div class="chips"><button type="button" class="chip" data-a="scanCash">With cash, from ${esc(bill.name)}</button></div></div>` : '';
  const t = samePay(f), w = $('#scSame'); w.hidden = !t; if (t) w.textContent = `You already have ${money(t.total || t.amt, t.cur)} on this day from this account${t.note ? `: ${t.note}` : ''}. Skip this one if it’s the same.`;
}
const seenRow = k => { const x = SCAN.shots[SCAN.i], e = $(`#scF [data-r=${k}]`); if (!x.ask[k] || !e) return; x.ask[k] = ''; e.classList.remove('q'); const s = e.querySelector('small'); if (k === 'amt') s.textContent = 'Tap the photo to compare'; else s?.remove() };
$('#sheet').addEventListener('input', e => { if (!e.target.closest('#scF')) return; const k = { scAmt: 'amt', scNote: 'note', scCat: 'cat', scDate: 'date', scAcct: 'acct', scTo: 'to' }[e.target.id], slip = SCAN.shots[SCAN.i].read.slip; scanPull(); if (k === 'acct' && !slip && !SCAN.shots[SCAN.i].f.pay) paidWith(SCAN.shots[SCAN.i].f, calc(SCAN.shots[SCAN.i].f.amt) || 0); if (k) { SCAN.shots[SCAN.i].mine = true; seenRow(k) } if (k === 'note') catFits(); scanTell(); scanNames() });
/* choosing the same category or date again also says it's right, and so does a note that always had this category */
const catFits = () => { const f = SCAN.shots[SCAN.i].f, n = norm(f.note), l = n ? txs().filter(t => t.type === 'expense' && norm(t.note || '') === n) : []; if (l.length && l.filter(t => t.cat === f.cat).length > l.length / 2) seenRow('cat') };
$('#sheet').addEventListener('same', e => { if (e.target.closest('#scF')) seenRow({ scCat: 'cat', scAcct: 'acct', scTo: 'to' }[e.target.id]) });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'scDate') seenRow('date') });
$('#sheet').addEventListener('submit', e => { if (e.target.id !== 'scF') return; e.preventDefault(); e.stopImmediatePropagation(); scanSave() }, true);
function scanSave() {
  if (SCAN.shots[SCAN.i].read.slip) return slipSave();
  scanPull(); const s = SCAN, x = s.shots[s.i], f = x.f; let b;
  if (!(calc(f.amt) > 0)) { toast('Enter the total'); return $('#scAmt').focus() } if (!f.cat) { toast('Choose a category'); return openPick($('#scCat')) }
  const { scan, gave, src, ...rec } = f; if (!paysCash(rec)) rec.pay = rec.chg = rec.coins = rec.plus = rec.tip = '';
  try { b = build(rec, null) } catch (e) { return toast(e.message) }
  scanDone(b.add[0], commit(rec, null, b), b, f);
}
function scanDone(t, back, b, f) { // saved, here or as a split bill: the photo, the shop's name, and the next one
  const s = SCAN, x = s.shots[s.i], unbuy = s.buy && buyDone(s.buy, t), sl = x.read.slip, taught = sl ? slipLearn(sl, f) : x.read.ride ? learnRide(x, f) : learnShop(x.read, f), items = sl || x.read.ride ? null : learnItems(x, f), undo = back && (() => { back(); unbuy?.(); items?.(); taught?.undo() }), before = s.undo; s.buy = null; s.n++; s.undo = () => { undo(); delete waiting[t.id]; keepWaiting(); before?.() };
  if (x.keep) { waiting[t.id] = [{ name: rcName(t), b64: x.small }]; keepWaiting(); setTimeout(() => sendReceipts(t.id), 1500) }
  toast(taught?.said ? `Saved. Next time, ${sl ? sl.payee : x.read.shop} is “${f.note.trim()}”` : b.bill ? 'Bill split and saved' : `${t.cat || t.person || 'Transfer'} ${money(b.n, f.cur)} saved${sl && b.add.length > 1 ? ', and the fee' : ''}`, s.undo && (() => { undo(); delete waiting[t.id]; keepWaiting() })); x.small = x.big = ''; s.i++; scanNext();
}
/* the photo at full width; a tap on it makes it twice as wide */
function scanBig() {
  scanPull(); const x = SCAN.shots[SCAN.i], d = $('#cal'); d.innerHTML = `<div class="shh"><h2 id="calT">Receipt</h2>${xBtn}</div><div class="scz"><span><img alt="The receipt" src="${jpg(x.small)}">${markHtml(x.read)}</span></div><div class="scn2"><p class="small mut">Tap the photo to make it bigger or smaller. It’s kept as ${sizeOf(x.small)}.</p><button type="button" class="b s ib" data-crop="1">${icon('cropI')}Crop or rotate</button></div>`;
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b) { d.close(); if (b?.dataset.crop) scanCrop(SCAN.i); return } const z = e.target.closest('.scz'); if (z) { const s = z.firstElementChild, b = s.getBoundingClientRect(), fx = (e.clientX - b.left) / b.width, on = s.classList.toggle('zoom'); if (on) { z.scrollLeft = fx * s.offsetWidth - z.clientWidth / 2 } } };
  d.onclose = () => { d.onclose = d.onclick = null; d.innerHTML = '' }; d.showModal(); d.querySelector('.scz i')?.scrollIntoView({ block: 'center' });
}
scanPic.onchange = () => { const l = [...scanPic.files]; scanPic.value = ''; if (SCAN) scanAdd(l) };

const shut = ACT.close, stopScan = () => { SCAN = null; closeSheet() };
Object.assign(ACT, {
  scan: () => { SCAN = { shots: [], i: 0, n: 0 }; scanSheet() },
  scanShot: async () => { const s = SCAN; Phone.trip(true); let r; try { r = await PH.Camera.takePhoto({ quality: 95, correctOrientation: true, saveToGallery: false }) } catch (e) { if (!/cancel/i.test(e.message || '')) toast('The camera couldn’t open. ' + (e.message || '')); return } finally { Phone.tripOver() } const b = await (await fetch(r.webPath || capacitorExports.Capacitor.convertFileSrc(r.uri))).blob(); if (SCAN !== s) return; let c; try { c = await photoCanvas(b) } catch (e) { return toast('That photo could not be read. Please take it again') }
    const o = await cropPhoto(c, 1, 1, true); if (!o || SCAN !== s || s.shots.length >= SCAN_MAX) return; s.shots.push({ ...shotOf(o), cut: true }); if ($('.scn')) scanSheet() },
  scanPick: () => scanPic.click(), scanDrop: d => { SCAN.shots.splice(+d.i, 1); scanSheet() }, scanRead, scanBig, scanCrop: d => scanCrop(+d.i),
  scanAmt: d => { scanPull(); const x = SCAN.shots[SCAN.i], r = x.read, o = r.rest[+d.i], was = calc(x.f.amt); x.read = { ...r, box: o.box, parts: o.parts || null, rest: [...(was > 0 ? [{ n: was, box: r.box, parts: r.parts }] : []), ...r.rest.filter(y => y !== o)].slice(0, 3) }; x.f.amt = o.n.toFixed(2); x.ask.amt = ''; x.mine = true; paidWith(x.f, o.n); scanDraw() },
  scanName: d => { scanPull(); const x = SCAN.shots[SCAN.i]; x.f.note = $('#scNote').value = d.v; x.mine = true; seenRow('note'); catFits(); scanNames() },
  scanNote: e => { const x = SCAN.shots[SCAN.i], c = $('#scCat'); x.f.note = $('#scNote').value = e.note; x.mine = true; if (c && S.cats[x.f.type]?.includes(e.cat) && c.value !== e.cat) { c.value = e.cat; for (const k of ['input', 'change']) c.dispatchEvent(new Event(k, { bubbles: true })) } scanPull(); seenRow('note'); if (e.cat) seenRow('cat'); scanTell(); x.read.slip ? slipNames() : scanNames() },
  scanOk: d => { scanPull(); seenRow(d.v); scanTell() },
  scanForget: () => { scanPull(); const x = SCAN.shots[SCAN.i]; x.f.note = $('#scNote').value = x.as.as; x.mine = true; scanNames() },
  scanSkip: () => { const s = SCAN; if (s.shots.length === 1) return stopScan(); s.i++; scanNext() },
  scanCash: () => { scanPull(); const x = SCAN.shots[SCAN.i]; x.f.acct = cashOf().bill; x.ask.acct = ''; paidWith(x.f, calc(x.f.amt) || 0); scanDraw() },
  scanSplit: () => { scanPull(); const s = SCAN, x = s.shots[s.i], { scan, gave, src, ...f } = x.f; openSplit(f, { items: x.read.items || [], back: { title: 'Check your receipt', again: () => { SCAN = s; scanDraw() } }, done: (t, undo, b) => { SCAN = s; Object.assign(x.f, { note: b.bill.name === b.bill.cat ? '' : b.bill.name, cat: b.bill.cat, date: b.bill.date }); scanDone(t, undo, b, x.f) } }) },
  close: (...x) => { if (SCAN && $('#spF')) return goBack(); if (!Phone.scanning() || !SCAN.shots.length) { SCAN = null; return shut(...x) } const left = SCAN.shots.length - SCAN.i; sure('Stop scanning?', SCAN.n ? `The ${nOf(SCAN.n, 'record')} you saved ${SCAN.n > 1 ? 'stay' : 'stays'}. ${nOf(left, 'receipt')} won’t be added.` : `${nOf(left, 'receipt')} won’t be added.`, 'Yes, stop', stopScan) },
});
