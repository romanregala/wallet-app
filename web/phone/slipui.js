/* Checking a digital receipt: what is filled in from it, what Wallet remembers about it, and the pictures other apps share.
   S.slips = { as: { 'kind:name' and 'kind:name:last digits': { type, note, cat, to, person, dir, one } }, at: { 'app:last digits': account } }.
   It syncs with the settings. Only the last four digits of an account number are ever kept. */
const slipMem = () => ({ as: {}, at: {}, ...S.slips }), slipWho = s => shopKey(s.payee) || shopKey(s.to.app);
const slipKey = s => (s.kind === 'buy' ? 'bill' : s.kind) + ':' + slipWho(s); // some apps call the same bill a purchase
/* what I chose for this biller or person before. sure: also the same account number, or it never mattered */
function slipKnown(s) {
  const { as } = slipMem(), k = slipName(s); if (!k) return null; if (s.no && as[k + ':' + s.no]) return { ...as[k + ':' + s.no], sure: true };
  const m = as[k]; return m ? { ...m, sure: !m.one || !s.no || m.one === s.no || s.kind === 'send' } : null;
}
/* the name it is remembered by, also when a letter was misread this time */
function slipName(s) {
  const { as } = slipMem(), k = slipKey(s), who = slipWho(s), kind = k.split(':')[0]; if (who.length < 3) return ''; if (as[k]) return k;
  const b = Object.keys(as).map(x => x.split(':')).filter(x => x.length === 2 && x[0] === kind).map(x => [Receipt.alike(x[1], who), x.join(':')]).sort((a, b) => b[0] - a[0])[0]; return b && b[0] >= .88 ? b[1] : k;
}
function slipLearn(s, f) { // gives back a way to undo it
  const was = S.slips, m = slipMem(), k = slipName(s), old = slipKnown(s), pick = { type: f.type, note: f.note.trim() }; if (!k) return null;
  if (f.type === 'transfer') pick.to = f.to; else if (f.type === 'person') pick.person = f.person; else pick.cat = f.cat;
  const as = { ...m.as }, g = as[k], like = g && ['type', 'note', 'cat', 'to', 'person'].every(p => (g[p] || '') === (pick[p] || '')); as[k] = { ...pick, one: like && g.one !== s.no ? '' : g && !like && g.one !== s.no ? 'x' : s.no }; if (s.no) as[k + ':' + s.no] = pick;
  const at = { ...m.at }; if (s.from.app && f.acct) at[slipAt(s.from)] = f.acct; if (s.to.no && f.type === 'transfer') at[slipAt(s.to)] = f.to;
  S.slips = { as, at }; saveS(); return { said: !!f.note.trim() && (!old || old.note !== pick.note) && shopKey(pick.note) !== shopKey(s.payee), undo: () => { S.slips = was; saveS() } };
}
const slipAt = x => shopKey(x.app) + ':' + (/\bmy wallet\b/.test(x.all) ? '' : x.no);
/* my account at that bank: the one I chose before, or the only one with that name */
function slipAcct(x, card) {
  const id = x.app && slipMem().at[slipAt(x)]; if (acct(id) && !acct(id).archived) return { id, sure: true }; const n = shopKey(x.app); if (!n) return { id: '', sure: false };
  const l = live().filter(a => shopKey(a.name).includes(n) && (card === undefined || isCard(a) === card)), used = {}; for (const t of txs().slice(0, 1500)) used[t.acct] = (used[t.acct] || 0) + 1, t.to && (used[t.to] = (used[t.to] || 0) + 1);
  l.sort((a, b) => /saving/i.test(a.name) - /saving/i.test(b.name) || (used[b.id] || 0) - (used[a.id] || 0)); return { id: l[0]?.id || '', sure: l.length === 1 };
}
/* the record this bill most likely had last time: words in common, then the same amount and account */
const SLIP_STOP = new Set('the and inc corp company system systems short term payment payments bill bills online services service philippines wallet ewallets bank'.split(' '));
const slipWords = s => new Set(norm(s).replace(/[&/]/g, ' ').split(' ').map(w => w.replace(/s$/, w.length > 4 ? '' : 's')).filter(w => w.length > 2 && !SLIP_STOP.has(w)));
function slipPast(s, at) {
  const want = slipWords(s.payee), lim = dstr(new Date(Date.now() - 800 * 864e5)); if (!want.size) return null; let best = null; const seen = new Map();
  for (const t of txs()) {
    if (t.date < lim) break; if (t.type !== 'expense' && t.type !== 'transfer' || t.cat === 'Fees & charges' || !t.note) continue; const id = t.type + '|' + t.note + '|' + (t.cat || t.to); let c = seen.get(id);
    if (c === undefined) { const w = slipWords(t.note + (t.type === 'transfer' ? ' ' + (acct(t.to)?.name || '') : '')), hit = [...want].filter(x => w.has(x)).length; c = hit ? hit / want.size * 2 + hit / w.size : 0; seen.set(id, c) } if (c < 1.7) continue; // one common word out of two isn't enough
    const v = c + (Math.abs(t.amt - s.amt) < .011 ? 1 : 0) + (t.acct === at ? .3 : 0); if (!best || v > best.v + .001) best = { v, t, c };
  }
  return best && { ...best.t, sure: best.c >= 2.4 || best.v - best.c >= 1 };
}
const slipFeeNote = s => { const re = s.kind === 'send' ? /transfer|instapay|pesonet/i : /biller/i, t = txs().find(t => t.type === 'expense' && t.cat === 'Fees & charges' && re.test(t.note || '')); return t?.note || (s.kind === 'send' ? 'Transfer fee' : 'Biller fee') };

/* the day above a text message: "Tuesday" is the last one before the day of the screenshot */
function smsDay(w, day) {
  if (!w) return ''; const [y, m, d] = (day || today()).split('-').map(Number), at = n => dstr(new Date(y, m - 1, d - n)); if (w.md) { const s = n => `${n}-${pad(w.md[0])}-${pad(w.md[1])}`; return s(y) > (day || today()) ? s(y - 1) : s(y) }
  return at(w.ago ?? ((new Date(y, m - 1, d).getDay() - w.wd + 7) % 7 || 7));
}
/* "Airbnb - Baguio" was written for one stay: for the next one, only the part that stays the same */
const slipStem = (s, note) => { const p = (note || '').split(' - '); return p.length > 1 && shopKey(p[0]) === shopKey(s.payee) ? p[0] : note };
function slipDraft(r, day) {
  const s = r.slip, mem = slipKnown(s), card = s.sms && slipAcct(s.from, s.from.all === 'credit card'), from = card?.id ? card : slipAcct(s.from, s.kind === 'card' ? false : undefined), told = s.date || smsDay(s.when, day), cur = acct(from.id)?.cur || 'PHP', NS = 'Not sure. Please check', ask = { amt: s.sure ? '' : NS, note: '', cat: '', date: '', acct: '', to: '', person: '' };
  const at = from.id || usualAcct('expense', ''), f = { type: 'expense', amt: s.amt.toFixed(2), cur, rate: cur === 'PHP' ? '' : rate(cur), date: told || day || today(), note: s.payee, cat: '', acct: at, to: '', person: '', labels: tripNow() ? [tripNow()] : [], split: [], dir: 'out', src: 'scan', pay: '', coins: '', chg: '', ref: s.ref, fee: s.fee ? s.fee.toFixed(2) : '', feeNote: slipFeeNote(s) };
  const own = s.kind === 'card' || s.mine ? slipAcct(s.to, s.kind === 'card') : null, has = (t, c) => S.cats[t].includes(c); let old = null;
  if (s.kind === 'in') Object.assign(f, { type: 'income', dir: 'in', fee: '' });
  if (mem && (mem.type !== 'transfer' || acct(mem.to)) && (!mem.cat || has(mem.type, mem.cat))) { Object.assign(f, { type: mem.type, note: slipStem(s, mem.note), cat: mem.cat || '', to: mem.to || '', person: mem.person || '' }); old = mem }
  else if (own?.id) { Object.assign(f, { type: 'transfer', to: own.id }); f.note = moveNote(at, own.id, '') || (s.kind === 'card' ? 'Card payment' : ''); if (!own.sure) ask.to = NS }
  else if (s.kind !== 'send' && s.kind !== 'in' && s.kind !== 'card') { const p = slipPast(s, at); if (p) { Object.assign(f, { type: p.type, note: slipStem(s, p.note), cat: p.cat || '', to: p.to || '' }); old = p } }
  if (f.type !== 'transfer' && f.type !== 'person' && !f.cat) { f.cat = guessCat(f.type, s.payee) || ''; ask.cat = f.cat ? NS : 'Please choose one' } if (old && !old.sure) ask.note = NS;
  if (f.type === 'transfer' && f.to === f.acct) f.to = ''; if (f.type === 'transfer' && !f.to) ask.to = 'Please choose one';
  ask.date = s.date || told && (day || !s.when.wd && s.when.wd !== 0) ? '' : told ? 'From the day above the message. Please check' : day ? 'Not on the receipt, so the day of the screenshot' : 'Not on the receipt, so today'; ask.acct = from.id ? from.sure ? '' : NS : s.from.app ? `Paid with ${s.from.app}. Choose the account` : NS;
  const x = { f, ask, as: null, old: !!old, plan: undefined }; return x;
}
/* the planned payment this one belongs to, if it's due around that day */
function slipPlan(f) {
  const n = norm(f.note); return plans().filter(p => p.type === f.type && (f.type === 'transfer' ? p.to === f.to : f.type === 'expense' && n && (norm(p.name) === n || pastNotes(p).includes(noteKey(f))))).map(p => ({ p, gap: dayGap(f.date, p.next) })).filter(x => x.gap <= Math.min(20, ({ d: 1, w: 7, m: 30, y: 365 }[x.p.unit] || 30) * (+x.p.every || 1) * .6) && x.gap >= -45).sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap))[0]?.p || null;
}
const slipSame = f => { const n = calc(f.amt), all = n + (calc(f.fee || '') || 0), l = txs(); if (f.ref) { const t = l.find(t => t.ref === f.ref); if (t) return [t, true] } const t = n > 0 && l.find(t => t.type !== 'adjust' && t.acct === f.acct && Math.abs(dayGap(t.date, f.date)) <= 2 && (Math.abs(t.amt - n) < .005 || Math.abs(t.amt - all) < .005)); return t ? [t, false] : null };

const slipTypes = f => [['expense', 'Spending'], ['transfer', 'My own account'], ['person', 'For someone'], ...(f.type === 'income' || SCAN.shots[SCAN.i].read.slip.kind === 'in' ? [['income', 'Money in']] : [])];
function slipDraw() {
  const s = SCAN, x = s.shots[s.i], { f, ask, read: r } = x, sl = r.slip, last = s.i === s.shots.length - 1, many = s.shots.length > 1, inn = f.type === 'income', NAME = { bill: 'Bill payment', buy: 'Payment', send: 'Transfer', card: 'Card payment', in: 'Money received' }; F = f; f.scan = () => { scanPull(); slipTell() };
  const row = (k, label, ctl, more = '') => `<div class="scr${ask[k] ? ' q' : ''}" data-r="${k}"><span class="k">${label}</span><div>${ctl}${ask[k] ? `<small>${ask[k]}${okBtn(k, ask[k])}</small>` : more}</div></div>`;
  openSheet(many ? `Receipt ${s.i + 1} of ${s.shots.length}` : 'Check your receipt', `<form class="scn slp" id="scF" autocomplete="off">${many ? `<div class="scp" aria-hidden="true">${s.shots.map((_, i) => `<i${i <= s.i ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}
    <div class="sct"><button type="button" class="scv" data-a="scanBig" aria-label="Show the photo bigger"><span><img alt="" src="${jpg(x.small)}">${markHtml(r)}</span></button>
      <label class="${ask.amt ? 'q' : ''}" data-r="amt">${sl.fee ? 'Amount, without the fee' : 'Amount'}<span class="sca"><b>${esc(SYM[f.cur] || f.cur)}</b><input id="scAmt" inputmode="decimal" placeholder="0.00" value="${esc(f.amt)}"></span><small>${ask.amt ? ask.amt + okBtn('amt', ask.amt) : 'Tap the photo to compare'}</small></label></div>
    ${ask.amt && sl.maybe.length ? `<div class="sco"><span class="small mut">Is it one of these?</span><div class="chips">${sl.maybe.map(n => `<button type="button" class="chip" data-a="slipAmt" data-v="${n.toFixed(2)}">${exact(n, f.cur)}</button>`).join('')}</div></div>` : ''}
    <p class="slh"><b>${sl.sms ? 'Card purchase' : NAME[sl.kind]}${sl.app ? ` from ${esc(sl.app)}` : ''}</b>${sl.sms ? `<span>${esc(sl.payee)}${sl.from.no ? `, card ending ${esc(sl.from.no)}` : ''}</span>${sl.more ? `<span>The newest of ${sl.more + 1} on this screen</span>` : ''}` : sl.payee ? `<span>${esc(sl.payee)}${sl.no ? `, ending ${esc(sl.no)}` : ''}</span>` : ''}${sl.wait ? '<span class="warnt">Still processing when you took this</span>' : ''}</p>
    <div class="seg slt">${slipTypes(f).map(([k, n]) => `<button type="button" data-a="slipType" data-v="${k}" ${press(f.type === k)}>${n}</button>`).join('')}</div>
    <div class="scf">${f.type === 'transfer' ? row('to', 'Into', `<select id="scTo" aria-label="Into"><option value="">Choose an account</option>${acctOpts(f.to)}</select>`) : f.type === 'person' ? row('person', 'Who', `<button type="button" class="slw" data-a="slipWho">${f.person ? esc(f.person) : 'Choose someone'}</button>`, '<small class="mut">Goes to Debts, as money you gave or paid for them</small>') : row('cat', 'Category', `<select id="scCat" aria-label="Category">${f.cat ? '' : '<option value="">Choose a category</option>'}${opts(S.cats[f.type], f.cat)}</select>`)}
      ${row('note', 'Note', `<input id="scNote" maxlength="80" aria-label="Note" placeholder="What was it for?" value="${esc(f.note)}" autocomplete="off" ${noteAria}>${noteList}<div id="scNm"></div>`)}
      ${row('acct', inn ? 'Into' : 'Paid from', `<select id="scAcct" aria-label="${inn ? 'Into' : 'Paid from'}"><option value="" hidden>Choose an account</option>${acctOpts(f.acct)}</select>`)}
      ${row('date', 'Date', `<input type="date" id="scDate" aria-label="Date" max="${today()}" value="${esc(f.date)}">`)}
      ${inn ? '' : row('fee', 'Fee', `<input id="scFee" inputmode="decimal" aria-label="Fee" placeholder="None" value="${esc(f.fee)}">`, '<small class="mut" id="scFeeT"></small>')}</div>
    <label class="ck scx" id="scPlL" hidden><input type="checkbox" role="switch" id="scPl"> <span id="scPlT"></span></label>
    ${f.type === 'expense' ? `<div class="sec"><button type="button" class="b s" data-a="scanSplit">Split this bill</button>${hq('split')}</div>` : ''}
    <p class="note" id="scSame" hidden></p>
    <label class="ck scx"><input type="checkbox" role="switch" id="scKeep"${x.keep ? ' checked' : ''}> Keep the picture with the record</label>
    <div class="foot scgo"><button type="button" class="b" data-a="scanSkip">${many ? 'Skip' : 'Cancel'}</button><button class="b p" type="submit">${last ? 'Save' : 'Save and next'}</button></div></form>`);
  scanCentre(); slipTell(); slipNames();
}
/* notes to tap: the name on the receipt, and what I usually write for this */
function slipNames() {
  const x = SCAN.shots[SCAN.i], f = x.f, e = $('#scNm'); if (!e) return; const l = [...new Set([x.read.slip.kind === 'card' ? '' : x.read.slip.payee, ...(f.type === 'transfer' && f.to ? [moveNote(f.acct, f.to, '')] : f.type === 'person' && f.person ? [whoNote(f.person, 'out')] : []), ...(f.type === 'expense' && f.cat ? usualNotes(f.cat).slice(0, 3) : [])])].filter(n => n && n !== f.note);
  e.innerHTML = l.length ? `<div class="chips scrollx">${l.map(n => `<button type="button" class="chip" data-a="scanName" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
}
function slipTell() { // the fee, the planned payment and a record that looks the same follow what is filled in
  const x = SCAN.shots[SCAN.i], f = x.f, fee = calc(f.fee || '') || 0, n = calc(f.amt) || 0, t = $('#scFeeT'); if (t) t.textContent = fee > 0 ? `Its own record, “${f.feeNote}”. ${money(r2(n + fee), f.cur)} in all` : ''; if (t) t.hidden = !(fee > 0);
  const p = slipPlan(f), l = $('#scPlL'); l.hidden = !p; if (p) { $('#scPl').checked = x.plan !== false; $('#scPlT').textContent = `Mark “${p.name}” as paid, due ${fdate(p.next, { month: 'short', day: 'numeric' })}` } x.pl = p;
  const s = slipSame(f), w = $('#scSame'); w.hidden = !s; if (s) { const [o, ref] = s; w.textContent = ref ? `This receipt is already saved: ${money(o.amt, o.cur)}${o.note ? `, ${o.note}` : ''}, ${fdate(o.date, { month: 'short', day: 'numeric' })}. You can skip it.` : `You already have ${money(o.amt, o.cur)} from this account on ${fdate(o.date, { month: 'short', day: 'numeric' })}${o.note ? `: ${o.note}` : ''}. Skip this one if it’s the same.` }
}
function slipSave() {
  scanPull(); const x = SCAN.shots[SCAN.i], f = x.f; let b; if (!(calc(f.amt) > 0)) { toast('Enter the amount'); return $('#scAmt').focus() }
  if (f.type === 'transfer' && !acct(f.to)) { toast('Choose where the money went'); return openPick($('#scTo')) } if (f.type === 'person' && !f.person) return ACT.slipWho(); if ((f.type === 'expense' || f.type === 'income') && !f.cat) { toast('Choose a category'); return openPick($('#scCat')) } if (!acct(f.acct)) { toast('Choose an account'); return openPick($('#scAcct')) }
  if (f.fee.trim() && !(calc(f.fee) >= 0)) { toast('The fee isn’t a number'); return $('#scFee').focus() }
  const { scan, gave, src, ...rec } = f; if (x.pl && x.plan !== false) { rec.plan = x.pl.id; rec.planDate = x.pl.next } if (f.type !== 'person') rec.person = ''; rec.pay = rec.chg = rec.coins = rec.plus = rec.tip = '';
  try { b = build(rec, null) } catch (e) { return toast(e.message) } scanDone(b.add[0], commit(rec, null, b), b, f);
}
Object.assign(ACT, {
  slipType: d => { scanPull(); const x = SCAN.shots[SCAN.i], f = x.f, s = x.read.slip; if (f.type === d.v) return; f.type = d.v; f.dir = d.v === 'income' ? 'in' : 'out'; x.mine = true; x.ask.cat = x.ask.to = x.ask.note = ''; if (d.v !== 'transfer') f.to = ''; if ((d.v === 'expense' || d.v === 'income') && !S.cats[d.v].includes(f.cat)) f.cat = guessCat(d.v, f.note) || '';
    if (d.v === 'transfer' && !f.to) { const o = slipAcct(s.to); if (o.id && o.id !== f.acct) { f.to = o.id; if (!o.sure) x.ask.to = 'Not sure. Please check' } } slipDraw() },
  slipAmt: d => { scanPull(); const x = SCAN.shots[SCAN.i]; x.f.amt = d.v; x.ask.amt = ''; x.mine = true; slipDraw() },
  slipWho: () => { scanPull(); const s = SCAN, f = s.shots[s.i].f, l = f.person ? [f.person] : []; namePick('Who was it for?', l, () => { if (SCAN !== s || !$('#scF')) return; if (l[0]) f.person = l[0]; slipDraw() }, true) },
});

/* ---- pictures shared from other apps ("Share", then Wallet) ---- */
let shareWait = 0;
async function sharedIn() { // waits until Wallet is open and unlocked; the pictures stay with the phone part until then
  clearTimeout(shareWait); if (!ready || LK.on() || document.documentElement.dataset.locked !== undefined || document.hidden) { shareWait = setTimeout(sharedIn, 300); return }
  const { photos = [], missed, text } = await PH.Wallet.sharedPhotos?.() || {}; if (text) { const g = passRead(text), open = !$('#sheet').hidden && ($('#rec') || $('#spF') || $('#scF') || SCAN?.busy); if (!g) return toast('To bring in that file, use Settings, Your data'); return open ? sure('Open the shared file now?', 'What’s open in Wallet closes, and anything not saved there is lost.', 'Yes, open it', () => { SCAN = null; practEnd(); passAsk(g) }) : (practEnd(), passAsk(g)) } if (missed) toast('Some files couldn’t be opened'); if (!photos.length) return;
  const go = async () => {
    const files = await Promise.all(photos.map(async p => new File([await (await fetch('data:application/octet-stream;base64,' + p.data)).blob()], p.name || 'shared')));
    if (!PRACT && Phone.scanning() && !$('#scF') && !SCAN.busy) return scanAdd(files); if ($('#cal').open) $('#cal').close(); SCAN = null; practEnd(); ACT.scan(); const s = SCAN; await scanAdd(files); if (SCAN === s && s.shots.length) scanRead();
  };
  const typing = !$('#sheet').hidden && ($('#rec') || $('#spF') || $('#scF') || SCAN?.busy) && !(Phone.scanning() && !$('#scF') && !SCAN.busy); if (typing) sure('Read the shared picture now?', 'What’s open in Wallet closes, and anything not saved there is lost.', 'Yes, read it', go); else go();
}
if (Phone.native) PH.Wallet?.addListener('shared', () => { clearTimeout(shareWait); shareWait = setTimeout(sharedIn, 600) });
