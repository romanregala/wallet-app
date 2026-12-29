/* Splitting a bill (the sums are in shares.js): the window where it is split,
   and what is stored: the expense with only my share, one debt per person, and S.bills = [{ id, name, date, payer, total, cur, rate, how, who, items }]
   to keep them together. payer is '' when I paid. Every record of a bill carries its id as `bill` and `g`, so deleting one deletes the set. */
/* ---- what is stored ---- */
/* Turns a full expense, add[0], into my share plus one debt for each other person. f.bl holds what the window knew: items, who, already paid. */
function billAdd(add, t, rt, sp, leg, f) {
  const i = f.bl || {}, id = i.id || uid(), total = t.amt, name = t.note || t.cat || 'Bill', debts = [], fit = i.total === total; t.g = t.bill = id; let theirs = 0;
  for (const s of sp) {
    const v = calc(s.amt), who = s.who; theirs = r2(theirs + v); const d = i.debt?.[who] || uid(); debts.push({ id: d, person: who, side: 'lent', name, date: t.date, amt: 0, bill: id });
    add.push(leg({ type: 'person', dir: 'out', person: who, amt: v, php: r2(v * rt), acct: t.acct, note: 'Share: ' + name, debt: d, bill: id }));
    if (i.paid?.[who]) add.push(leg({ type: 'person', dir: 'in', person: who, amt: v, php: r2(v * rt), acct: i.paid[who], note: name + ', paid back', debt: d, bill: id, rb: 1 }));
  }
  t.amt = r2(total - theirs); t.php = r2(t.amt * rt); if (!t.amt) add.shift(); else t.total = total;
  return { bill: { id, name, date: t.date, payer: '', total, cur: t.cur, rate: rt, how: fit ? i.how : 'own', who: ['', ...sp.map(s => s.who)], ...(fit && i.how === 'item' ? { items: i.items } : {}), cat: t.cat || '', acct: t.acct, ...(t.labels ? { labels: t.labels } : {}), ...(t.rc ? { rc: t.rc } : {}) }, debts };
}
/* Someone else paid: my share is spending today, but no account moves until I pay them back. */
function billOwed(s, n) {
  const f = s.f, id = s.id || uid(), rt = f.cur === 'PHP' ? 1 : +f.rate, name = f.note.trim() || f.cat, d = s.debt?.[s.payer] || uid(), ts = f.date === today() ? Date.now() : Date.parse(f.date + 'T12:00'), labels = f.labels.length ? { labels: f.labels } : {}, base = { cur: f.cur, amt: n, php: r2(n * rt), acct: '', date: f.date, ts, g: id, bill: id, ...labels }, total = calc(f.amt) || n;
  const items = s.how === 'item' ? { items: s.items.filter(x => calc(x.a) > 0).map(x => ({ id: x.id, n: x.n, a: calc(x.a), on: !!x.on, by: x.by })) } : {};
  return { rt, n, add: [{ id: uid(), type: 'expense', cat: f.cat, note: f.note.trim(), ...base, ...(total > n ? { total } : {}) }, { id: uid(), type: 'person', dir: 'in', person: s.payer, debt: d, note: 'My share: ' + name, ...base }],
    bill: { id, name, date: f.date, payer: s.payer, total, cur: f.cur, rate: rt, how: s.how, who: [s.payer], n: s.n, ...items, ...(s.how === 'own' ? { own: n } : {}), cat: f.cat, acct: '', ...labels }, debts: [{ id: d, person: s.payer, side: 'owe', name, date: f.date, amt: 0, bill: id }] };
}
/* Puts a bill in the settings, in place of the one with the same id. Returns its undo. */
function billKeep({ bill, debts }) {
  const was = [S.bills.find(b => b.id === bill.id), S.debts.filter(d => d.bill === bill.id)], put = (b, l) => { S.bills = S.bills.filter(x => x.id !== bill.id); S.debts = S.debts.filter(x => x.bill !== bill.id); if (b) S.bills.push(b); S.debts.push(...l); saveS() };
  put(bill, debts); return () => put(...was);
}

/* ---- the window ---- */
let SPL = null; // { f, step, payer, who, how, items, own, n, paid, id, debt, back, done, use }
const PCOL = ['#8a1f7d', '#0a6f6a', '#a8481f', '#4a52c9', '#7a5236', '#3f7d20', '#c2185b', '#0a6a8a'];
const pcol = n => PCOL[[...String(n)].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7) % PCOL.length];
const face = (n, cls = '') => `<i class="pfa ${n ? '' : 'me'} ${cls}"${n ? ` style="--c:${pcol(n)}"` : ''}>${n ? esc(initials(n)) : 'You'}</i>`;
const newItem = (n = '', a = '') => ({ id: uid(), n, a, w: ['', ...(SPL?.who || [])], on: false, by: 1 });
const lastWho = () => [...S.bills].reverse().find(b => !b.payer && b.who.length > 1)?.who.filter(Boolean) || [];
/* f: the fields of the record form. o: items read from a receipt, `back` = the window it came from, `done` = what follows saving,
   `use` = only hands the split back, for a card of Tell */
function openSplit(f, o = {}) {
  const sp = (f.split || []).filter(x => x.who?.trim()), i = f.bl || {}; const trip = !o.id && (f.labels || []).find(n => tripWho(n).length), mates = trip ? tripWho(trip) : [], lastCur = trip && !f.cur && tripBills(trip)[0]?.cur;
  SPL = { step: 1, payer: null, who: sp.length ? sp.map(x => x.who.trim()) : [...mates], mates, how: i.how || (sp.length ? 'own' : 'even'), items: [], own: Object.fromEntries(sp.map(x => [x.who.trim(), String(x.amt)])), n: Math.max(2, mates.length + 1), paid: { ...i.paid }, ...o, f: { labels: [], date: today(), cur: lastCur || 'PHP', rate: lastCur && lastCur !== 'PHP' ? rate(lastCur) : '', note: '', cat: '', acct: '', ...clone({ ...f, newRc: undefined }), newRc: f.newRc, amt: String(f.amt || '') } };
  SPL.items = (i.items || o.items || []).map(x => x.id ? { ...x, a: String(x.a) } : newItem(x.n, x.a.toFixed(2))); if (!i.how && o.items?.length) SPL.how = 'item';
  TRAIL = o.back ? [...TRAIL.filter(x => x.key !== 'from'), { key: 'from', ...o.back }] : []; splDraw();
}
const splTotal = () => { const n = calc(SPL.f.amt); return n > 0 ? n : 0 };
const splAll = () => Shares.all({ total: splTotal(), how: SPL.how, who: ['', ...SPL.who], items: SPL.items.map(x => ({ ...x, a: calc(x.a) || 0 })), own: Object.fromEntries(SPL.who.map(w => [w, calc(SPL.own[w] || '') || 0])) });
const splMine = () => Shares.mine({ total: splTotal(), how: SPL.how, n: SPL.n, items: SPL.items.map(x => ({ ...x, a: calc(x.a) || 0 })), own: calc(SPL.own['*'] || '') || 0 });
function splDraw() {
  const s = SPL, f = s.f, y = $('#spF') ? $('#box').scrollTop : 0, m = n => exact(n, f.cur), theirs = s.payer !== null, step = s.step;
  const seg = (k, l, v) => `<div class="seg">${l.map(([x, n]) => `<button type="button" data-a="${k}" data-v="${x}" ${press(x === v)}>${n}</button>`).join('')}</div>`;
  const recent = [...new Set([...s.mates, ...names()])].filter(n => n !== s.payer).slice(0, 5), last = lastWho();
  const facts = `<div class="g2"><label>Category<select id="spC">${f.cat ? '' : '<option value="">Choose a category</option>'}${opts(S.cats.expense, f.cat)}</select></label><label>Date<input type="date" id="spD" value="${esc(f.date)}"></label></div>`;
  let h = '';
  if (step === 1) {
    if (!s.use) h += `<span class="lb">Who paid the bill?</span>${seg('splPayer', [['me', 'I paid'], ['else', theirs && s.payer ? esc(s.payer) + ' paid' : 'Someone else']], theirs ? 'else' : 'me')}`;
    if (theirs) h += `<label>Who paid?<input id="spP" list="ppl" maxlength="40" autocomplete="off" placeholder="Name" value="${esc(s.payer)}"></label>${recent.length && !s.payer ? `<div class="chips sec">${recent.map(n => `<button type="button" class="chip" data-a="splBy" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}`;
    h += `<div class="g2 spt"><label>What for<input id="spN" maxlength="80" value="${esc(f.note)}" placeholder="Dinner"></label><label>Total${f.cur === 'PHP' ? '' : ' in ' + esc(f.cur)}<input id="spT" inputmode="decimal" value="${esc(f.amt)}" placeholder="0.00"></label></div>${s.fx || f.cur !== 'PHP' ? `<div class="g2"><label>Currency<select id="spU">${opts(CURS, f.cur)}</select></label>${f.cur === 'PHP' ? '' : `<label>Pesos for 1 ${esc(f.cur)}<input id="spR" inputmode="decimal" value="${esc(f.rate || '')}" placeholder="0.00"></label>`}</div>` : '<button type="button" class="lnk" style="margin:-6px 0 10px" data-a="splFx">Paid in another currency?</button>'}`;
    if (!theirs) h += `<span class="lb">Who shares it?</span>${last.length && !s.who.length ? `<div class="spl"><span class="small mut">Same people as last time?</span><button type="button" class="chip" data-a="splSame">${esc(last.join(', '))}</button></div>` : ''}<div class="spw"><span>${face('')}You</span>${s.who.map(n => `<button type="button" data-a="splDrop" data-v="${esc(n)}" aria-label="Take ${esc(n)} off this bill">${face(n)}<b aria-hidden="true">×</b>${esc(n)}</button>`).join('')}<button type="button" data-a="splAdd"><i class="pfa new">+</i>Add</button></div>`;
    h += seg('splHow', [['even', 'Evenly'], ['item', 'By item'], ['own', 'Type it']], s.how);
    if (s.how === 'item') h += `<div class="spi">${s.items.map((x, i) => `<div class="spx${theirs ? ' his' : ''}">${theirs ? `<button type="button" class="tick" data-a="splTick" data-i="${i}" ${press(x.on)} aria-label="${esc(x.n || 'This item')} is mine">${x.on ? icon('check') : ''}</button>` : ''}<input data-it="${i}" data-k="n" maxlength="60" aria-label="Item" placeholder="Item" value="${esc(x.n)}"><input data-it="${i}" data-k="a" inputmode="decimal" aria-label="Price of ${esc(x.n || 'this item')}" placeholder="0.00" value="${esc(x.a)}"><button type="button" class="spd" data-a="splItemX" data-i="${i}" aria-label="Remove ${esc(x.n || 'this item')}">×</button>${theirs ? (x.on ? `<div class="spb"><select data-by="${i}" aria-label="Shared by">${opts([[1, 'Only me'], ...Array.from({ length: 11 }, (_, k) => [k + 2, `Shared by ${k + 2}`])], x.by)}</select></div>` : '') : `<div class="spb">${['', ...s.who].map(w => `<button type="button" class="md" data-a="splWho" data-i="${i}" data-v="${esc(w)}" ${press(x.w.includes(w))} aria-label="${esc(w || 'You')}">${face(w)}</button>`).join('')}<small data-each="${i}"></small></div>`}</div>`).join('') || '<p class="small mut" style="margin:4px 0 10px">Add each item and its price. The rest of the total, such as service charge, is shared by size of order.</p>'}<button type="button" class="b s" data-a="splItem">Add item</button></div>`;
    else if (s.how === 'own') h += theirs ? `<label>Your share<input data-own="*" inputmode="decimal" placeholder="0.00" value="${esc(s.own['*'] || '')}"></label>` : s.who.map(n => `<label class="spo">${face(n)}<span>${esc(n)}</span><input data-own="${esc(n)}" inputmode="decimal" placeholder="0.00" aria-label="Share of ${esc(n)}" value="${esc(s.own[n] || '')}"></label>`).join('');
    else if (theirs) h += `<label>How many people shared it, with you?<select id="spH">${opts(Array.from({ length: 19 }, (_, k) => [k + 2, `${k + 2} people`]), s.n)}</select></label>`;
    h += `<div class="sps" id="spS"></div>${theirs ? facts : ''}<p class="note" id="spE" hidden></p><div class="foot"><button class="b p" type="submit">${theirs ? 'Save to Debts' : s.use ? 'Use this split' : 'See each share'}</button></div>`;
  } else {
    const { sh } = splAll(), mine = sh[''] || 0;
    h += `<div class="spr"><div>${face('')}<span><b>Your share</b><small>${mine ? 'Counts as your spending' : 'Nothing of this is yours'}</small></span><b class="num">${m(mine)}</b></div>${s.who.map(n => `<div>${face(n)}<span><b>${esc(n)}</b><small>${s.has?.[n] ? 'Already paid you' : s.paid[n] ? 'Already paid you, into' : 'Goes to Debts'}</small></span><b class="num">${m(sh[n])}</b>${s.has?.[n] ? '' : `<input type="checkbox" role="switch" data-paid="${esc(n)}" aria-label="${esc(n)} already paid you"${s.paid[n] ? ' checked' : ''}>`}${s.paid[n] ? `<div class="spa"><select data-into="${esc(n)}" aria-label="Paid into">${acctOpts(s.paid[n])}</select></div>` : ''}</div>`).join('')}</div>
     <label>Paid from<select id="spA">${acctOpts(f.acct)}</select></label>${facts}
     <p class="note">${m(splTotal())} leaves your account. Only ${m(mine)} counts as spending.</p><div class="foot"><button class="b p" type="submit">Save</button></div>`;
  }
  const again = k => () => { SPL = s; s.step = k; splDraw() };
  if (step === 1) TRAIL = TRAIL.filter(x => !/^split/.test(x.key));
  openSheet(step === 1 ? 'Split this bill' : 'Who paid you back?', `<form id="spF" autocomplete="off">${h}<datalist id="ppl">${names().map(n => `<option>${esc(n)}</option>`).join('')}</datalist></form>`, 'split' + step, again(step)); $('#box').scrollTop = y; if (step === 1) splSync();
}
function splPull() {
  if (!$('#spF') || !SPL) return; const s = SPL, f = s.f, v = id => $('#' + id)?.value, set = (k, id) => { const x = v(id); if (x !== undefined) f[k] = x.trim() };
  set('note', 'spN'); set('amt', 'spT'); set('cat', 'spC'); set('date', 'spD'); set('acct', 'spA'); set('rate', 'spR'); const u = v('spU'); if (u && u !== f.cur) { f.cur = u; f.rate = u === 'PHP' ? '' : S.rates[u] || '' } if ($('#spP')) s.payer = v('spP').trim(); if ($('#spH')) s.n = +v('spH');
  $$('[data-it]').forEach(e => { s.items[+e.dataset.it][e.dataset.k] = e.value }); $$('[data-own]').forEach(e => { s.own[e.dataset.own] = e.value }); $$('[data-by]').forEach(e => { s.items[+e.dataset.by].by = +e.value }); $$('[data-into]').forEach(e => { s.paid[e.dataset.into] = e.value });
}
/* The sums under the items, worked out again while typing */
function splSync() {
  const s = SPL, box = $('#spS'); if (!box) return; const m = n => exact(n, s.f.cur), T = splTotal(), row = (a, b, big) => `<div${big ? ' class="big1"' : ''}><span>${a}</span><b class="num">${b}</b></div>`;
  if (s.payer !== null) { const r = splMine(); box.innerHTML = (s.how === 'item' && r.items ? row('Your items', m(r.items)) + (Math.abs(r.extra) > .004 ? row(r.extra > 0 ? 'Your part of the service charge or tax' : 'Your part of the discount', m(r.extra)) : '') + (r.rest > .004 ? `<p class="small mut">${m(r.rest)} of the total isn’t in the items, so it’s taken as what others had.</p>` : '') : '') + row(`You owe ${esc(s.payer || 'them')}`, m(r.n), 1); return }
  const r = splAll(); if (s.how === 'item') { for (const e of $$('[data-each]')) { const x = s.items[+e.dataset.each], n = x.w.filter(w => !w || s.who.includes(w)), a = calc(x.a) || 0; e.textContent = !n.length ? 'Tap who had it' : n.length === 1 ? (n[0] || 'You') + ' only' : a ? m(r2(a / n.length)) + ' each' : ''; e.classList.toggle('warnt', !n.length) }
    const far = T && s.items.length && Math.abs(r.extra) > T * .25; box.innerHTML = (T && s.items.some(x => calc(x.a) > 0) && Math.abs(r.extra) > .004 ? row(r.extra > 0 ? 'Service charge or tax, shared by size of order' : 'Discount, shared by size of order', m(r.extra)) : '') + (far ? `<p class="small warnt">${r.extra > 0 ? 'The items add up to much less than the total. Is one missing?' : 'The items add up to much more than the total. Please check the prices.'}</p>` : '') + row('Total', m(T), 1) }
  else box.innerHTML = s.how === 'even' ? (T && s.who.length ? row(`${nOf(s.who.length + 1, 'person', 'people')}, each`, m(r.sh[s.who[0]]), 1) : '') : r.bad === 'over' ? '<p class="small warnt">The shares add up to more than the total.</p>' : row('Your share', m(r.sh[''] || 0), 1);
}
const splNo = t => { const e = $('#spE'); e.textContent = t; e.hidden = !t; if (t) e.scrollIntoView({ block: 'nearest' }) };
const SPL_BAD = { total: 'Enter the total of the bill', over: 'The shares add up to more than the total', own: 'Type each person’s share', free: 'Tap who had each item', items: 'Add at least one item and its price' };
function splNext() {
  splPull(); const s = SPL, f = s.f; if (s.step === 1 && f.cur !== 'PHP' && !(+f.rate > 0)) return splNo(`Enter how many pesos 1 ${f.cur} is`);
  if (s.payer !== null) {
    if (!s.payer) return splNo('Who paid the bill?'); s.payer = people().find(p => norm(p.name) === norm(s.payer))?.name || s.payer; const r = splMine(); if (r.bad) return splNo(r.bad === 'own' ? 'Type your share' : r.bad === 'items' ? 'Tick the items that are yours' : SPL_BAD[r.bad]);
    if (!f.cat) return splNo('Choose a category'); if (!f.date) return splNo('Pick a date'); if (f.cur !== 'PHP' && !(+f.rate > 0)) f.rate = rate(f.cur); return splSave(billOwed(s, r.n));
  }
  if (s.step === 1) { if (!s.who.length) return splNo('Add who shares it with you'); const r = splAll(); if (r.bad) return splNo(SPL_BAD[r.bad]); if (s.who.some(n => !(r.sh[n] > 0))) return splNo(`${s.who.find(n => !(r.sh[n] > 0))} has nothing on this bill. Tap an item, or take the name off.`);
    if (s.use) { const l = splInto(r); SPL = null; return s.use(l) } f.acct ||= usualAcct('expense', f.cat) || live()[0]?.id || ''; if (!f.cat && f.note) f.cat = guessCat('expense', f.note) || ''; s.step = 2; return splDraw() }
  if (!f.cat) { toast('Choose a category'); return openPick($('#spC')) }
  Object.assign(f, splInto(splAll())); const rec = { type: 'expense', dir: 'in', pay: '', coins: '', chg: '', ...f, id: null, from: '', rate: f.rate || rate(f.cur) }; if (!paysCash(rec)) rec.pay = rec.chg = rec.coins = '';
  let b; try { b = build(rec, null) } catch (e) { return toast(e.message) } splSave(b, rec);
}
const splInto = r => ({ split: SPL.who.map(n => ({ who: n, amt: String(r.sh[n]) })), bl: { id: SPL.id, debt: SPL.debt, total: splTotal(), how: SPL.how, paid: { ...SPL.paid }, items: SPL.items.filter(x => calc(x.a) > 0).map(x => ({ id: x.id, n: x.n.trim(), a: calc(x.a), w: x.w.filter(w => !w || SPL.who.includes(w)) })) } });
function splSave(b, rec) {
  const s = SPL, f = s.f, raw = s.id ? txs().filter(t => t.bill === s.id && !t.rb).map(clone) : []; let gone;
  if (s.id) { const left = debts().find(d => d.bill === s.id && d.paid > .5 && !b.debts.some(x => x.id === d.id && x.side === d.side)); if (left) return toast(`${left.person} already has a payment on this bill. Take that off first.`); const rc = raw.find(t => t.rc)?.rc; if (rc && b.add[0]) b.add[0].rc = rc; delTx(raw.map(t => t.id)); gone = true }
  const t = b.add[0], back = commit(rec || { ...f, id: null }, null, b), undo = () => { back(); if (gone) putTx(raw) };
  if (f.newRc?.length) { waiting[t.id] = f.newRc.map(b64 => ({ name: rcName(t), b64 })); keepWaiting(); setTimeout(() => sendReceipts(t.id), 1500) }
  const all = [...S.bills].find(x => x.id === b.bill.id); SPL = null; if (s.done) return s.done(t, undo, b); closeSheet(); if (s.id) splitBill(s.id);
  toast(s.id ? 'Bill changed' : all.payer ? `Saved. You owe ${all.payer} ${money(b.n, f.cur)}` : 'Bill split and saved', undo);
}
/* who else: names used before, or a new one. They are added to the list that is given. */
function namePick(title, who, then) {
  const d = $('#cal'), l = names().filter(n => !who.includes(n)).slice(0, 14);
  d.innerHTML = `<div class="shh"><h2 id="calT">${title}</h2>${xBtn}</div><form class="row newl"><input id="spNw" maxlength="40" autocomplete="off" placeholder="Name" aria-label="Name"><button class="b p">Add</button></form>${l.length ? `<div class="chips sec">${l.map(n => `<button type="button" class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}<button type="button" class="b" style="width:100%" data-ok="1">Done</button>`;
  const add = n => { n = n.trim(); if (!n) return; n = names().find(x => norm(x) === norm(n)) || n; if (!who.some(x => norm(x) === norm(n))) who.push(n) };
  d.querySelector('form').onsubmit = e => { e.preventDefault(); e.stopPropagation(); add($('#spNw').value); d.close() };
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); if (b?.dataset.ok) { add($('#spNw').value); return d.close() } if (b?.dataset.n) { add(b.dataset.n); b.disabled = true; b.setAttribute('aria-pressed', 'true') } };
  d.onclose = () => { d.onclose = d.onclick = null; then() }; d.showModal();
}
function splPeople() { splPull(); const s = SPL, had = [...s.who]; namePick('Who shares it?', s.who, () => { for (const n of s.who) if (!had.includes(n)) for (const x of s.items) x.w.push(n); if (SPL === s && $('#spF')) splDraw() }) }
const splTap = go => d => { splPull(); go(d, SPL); splDraw() };
Object.assign(ACT, {
  split: () => { pull(); const f = F, tell = BACK?.leave && BACK; if (tell) { const kept = [...TRAIL]; return openSplit(f, { back: { title: 'New record', again: () => { TRAIL = kept; openForm(f, true) } }, use: x => { TRAIL = kept; openForm({ ...f, ...x }, true) } }) } openSplit(f, { back: { title: 'New record', again: () => openForm(f, true) } }) },
  billNew: () => openSplit({ labels: tripNow() ? [tripNow()] : [] }),
  splFx: splTap((d, s) => { s.fx = 1 }), splPayer: splTap((d, s) => { s.payer = d.v === 'me' ? null : s.payer || '' }), splBy: splTap((d, s) => { s.payer = d.v }), splHow: splTap((d, s) => { s.how = d.v; if (d.v === 'item' && !s.items.length) s.items.push(newItem()) }),
  splSame: splTap((d, s) => { for (const n of lastWho()) if (!s.who.includes(n)) { s.who.push(n); for (const x of s.items) x.w.push(n) } }), splDrop: splTap((d, s) => { s.who = s.who.filter(n => n !== d.v); for (const x of s.items) x.w = x.w.filter(n => n !== d.v); delete s.paid[d.v]; delete s.own[d.v] }), splAdd: splPeople,
  splItem: () => { splPull(); SPL.items.push(newItem()); splDraw(); $$('[data-k=n]').pop()?.focus() }, splItemX: splTap((d, s) => { s.items.splice(+d.i, 1) }), splTick: splTap((d, s) => { const x = s.items[+d.i]; x.on = !x.on }), splWho: splTap((d, s) => { const x = s.items[+d.i]; x.w = x.w.includes(d.v) ? x.w.filter(w => w !== d.v) : [...x.w, d.v] }),
});
$('#sheet').addEventListener('input', e => { if (!e.target.closest('#spF')) return; splPull(); if ($('#spE')) splNo(''); splSync() });
$('#sheet').addEventListener('change', e => { if (!SPL || !e.target.closest('#spF')) return; splPull(); if (e.target.id === 'spU') return splDraw(); const n = e.target.dataset.paid; if (n !== undefined) { if (e.target.checked) SPL.paid[n] = Object.values(SPL.paid)[0] || usualPaid() || SPL.f.acct; else delete SPL.paid[n]; splDraw() } });
$('#sheet').addEventListener('submit', e => { if (e.target.id !== 'spF') return; e.preventDefault(); e.stopImmediatePropagation(); splNext() }, true);
/* where people usually pay me back */
const usualPaid = () => { const t = txs().find(t => t.type === 'person' && t.dir === 'in' && t.debt && live().some(a => a.id === t.acct)); return t?.acct || '' };
