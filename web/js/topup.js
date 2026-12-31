/* Topping up the accounts used every day: each gets back to the amount to keep in it, plus its bills until payday.
   The transfers are only recorded here; the money is moved in the bank apps.
   S.topup = { from, via, keep: { accountId: amount }, auto: [accountId] }. `via` is an account the money passes through on its way.
   `auto` accounts only exist to be charged by a bank: they need just enough for that, not an amount to keep. */
const KEEP = 1500, UPTO = 50; // the usual amount to keep, and what a suggestion is rounded up to
const canTop = a => !!a && !a.archived && !isCard(a) && a.kind !== 'Cash' && (a.cur || 'PHP') === 'PHP';
const most = l => Object.entries(l.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
/* accounts left out of net that a monthly payment is taken from */
const autoAccts = () => [...new Set(S.plans.filter(p => p.type === 'expense' && p.unit === 'm' && (+p.every || 1) === 1).map(p => p.acct))].filter(id => { const a = acct(id); return canTop(a) && a.kind === 'Bank' && noNet(a) });
/* Without settings yet: the accounts topped up at least twice in four months, and where that money came from */
function topSet() {
  if (S.topup) return { auto: [], ...S.topup, keep: Object.fromEntries(Object.entries(S.topup.keep).filter(([id]) => canTop(acct(id)))) };
  const lim = dstr(new Date(Date.now() - 120 * 864e5)), n = {};
  const l = txs().filter(t => t.type === 'transfer' && t.date >= lim && canTop(acct(t.to)) && canTop(acct(t.acct)) && !noNet(acct(t.to)));
  for (const t of l) if (/top.?up/i.test(t.note || '')) n[t.to] = (n[t.to] || 0) + 1;
  const ids = Object.keys(n).filter(id => n[id] >= 2), hub = most(l.filter(t => ids.includes(t.to)).map(t => t.acct).filter(id => ids.includes(id)));
  const from = most(l.filter(t => t.to === hub || (!hub && ids.includes(t.to))).map(t => t.acct).filter(id => id !== hub));
  return { from, via: hub, keep: Object.fromEntries(ids.filter(id => id !== from).map(id => [id, KEEP])), auto: autoAccts() };
}
/* The payday to last until: the next one, or the one after when it is only days away */
function payAhead() {
  const t = today(), p = nextPay(); if (p && !p.guess) return p.date;
  for (let k = 0; k < 2; k++) for (const d of payDays()) { const x = onDay(addM(thisMonth(), k), d); if (dayGap(t, x) > 3) return x }
  return dstr(new Date(Date.now() + 14 * 864e5));
}
/* What each account needs. `typed` are amounts entered by hand, `extra` what is added on top this time. */
function topPlan(cfg = topSet(), typed = {}, extra = {}) {
  const until = payAhead(), dues = due(dayGap(today(), until)).filter(p => p.date < until && !planIn(p)), moved = (l, id) => l.filter(p => p.mv && p.to === id).reduce((a, p) => a + p.php, 0), bills = id => r2(Math.max(0, dues.filter(p => p.acct === id).reduce((a, p) => a + p.php, 0) - moved(dues, id))); // a regular transfer already brings its part
  const one = (id, keep, more = 0) => {
    const has = r2(balPhp(acct(id))), b = bills(id), short = r2(keep + b + more - has), sug = short > 0 ? Math.ceil(short / UPTO) * UPTO : 0;
    return { id, keep, has, bills: b, more, sug, amt: Math.max(0, r2(id in typed ? calc(typed[id]) || 0 : sug + (extra[id] || 0))) };
  };
  const via = cfg.via && canTop(acct(cfg.via)) && cfg.via !== cfg.from ? cfg.via : '', rows = Object.entries(cfg.keep).filter(([id]) => id !== via && id !== cfg.from).map(([id, k]) => one(id, +k || 0));
  const late = dstr(new Date(+new Date(until + 'T12:00') + 3 * 864e5)); // a bank may take it just after payday, before the next top-up
  for (const id of cfg.auto || []) if (canTop(acct(id)) && id !== via && id !== cfg.from && !(id in cfg.keep)) {
    const all = due(dayGap(today(), late)), l = all.filter(p => p.acct === id && !planIn(p)), b = r2(Math.max(0, l.reduce((a, p) => a + p.php, 0) - moved(all, id))), has = r2(balPhp(acct(id))), sug = b > has ? Math.ceil(b - has) : 0;
    rows.push({ id, auto: true, keep: 0, has, bills: b, more: 0, sug, amt: Math.max(0, r2(id in typed ? calc(typed[id]) || 0 : sug)), next: l[0]?.date });
  }
  const sum = r2(rows.reduce((a, r) => a + r.amt, 0)); if (via) rows.unshift({ ...one(via, +cfg.keep[via] || 0, sum), hub: true });
  for (const r of rows) r.src = r.hub || !via ? cfg.from : via;
  const out = via ? rows[0].amt : sum, f = acct(cfg.from);
  return { until, rows, from: cfg.from, left: f ? r2(balPhp(f) - out) : 0, fromBills: f ? bills(cfg.from) : 0 };
}

/* For the bell: accounts well below what they need, once the settings have been looked at */
const lowTop = () => S.topup ? topPlan().rows.filter(r => !r.hub && (r.auto ? r.sug > 0 : r.sug >= Math.max(UPTO, r.keep / 4))) : [];
/* What Tell was asked to top up: { ids, from, keep }, with no ids for all of them. Null when the sentence is something else,
   such as a top-up with its own amount, which is an ordinary transfer. */
const TOPFILL = /^(all|my|the|every|everyday|daily|usual|accounts?|wallets?|banks?|balances?|please|pls|paki|pa|mag|i|want|need|have|to|how|much|should|do|for|on|payday|now|today|up|and|at|each|lahat|ng|mga|ko|them|everything|back)$/;
function topAsk(text) {
  const w = words(text), am = amounts(w); if (am.length > 1 || (am[0] && am[0].before !== 'to')) return null;
  const o = { ids: [], from: '', keep: am[0]?.v || 0 }; if (am[0]) w.splice(am[0].i - 1, am[0].len + 1);
  const l = readAccts(w), k = line(w).split(' ').filter(Boolean); if (!k.some(x => /^(topup|topups|refill)$/.test(x)) || k.some(x => !/^(topup|topups|refill)$/.test(x) && !TOPFILL.test(x))) return null;
  for (const a of l) { if (!canTop(acct(a.ids[0])) || a.ids.length > 1) return null; if (a.dir === 'from') o.from = a.id; else o.ids.push(a.id) }
  return o;
}
function topFrom(o) { // opens the window with only what was asked for; the usual settings stay as they are
  const c = topSet(), un = o.ids.length ? o.ids : Object.keys(c.keep), auto = c.auto.filter(id => !o.ids.length || o.ids.includes(id));
  const keep = Object.fromEntries(un.filter(id => !auto.includes(id)).map(id => [id, o.keep || c.keep[id] || KEEP])), from = o.from || c.from;
  TU = { cfg: { from, via: o.from === c.via || o.ids.every(id => id === c.via) && o.ids.length ? '' : c.via, keep, auto }, typed: {}, extra: {}, all: !!o.ids.length, once: true }; topSheet(true);
}

let TU = null; // { cfg, typed, extra, all, once }: the accounts, amounts typed or added by hand, whether those with enough are shown, and whether this is for one time only
const andList = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
const dayTxt = d => esc(fdate(d, { month: 'short', day: 'numeric' }));
function topSheet(again) {
  if (!again || !TU) TU = { cfg: topSet(), typed: {}, extra: {}, all: false };
  const { cfg } = TU, p = topPlan(cfg, TU.typed, TU.extra), show = p.rows.filter(r => TU.all || r.sug > 0 || r.id in TU.typed || TU.extra[r.id]), enough = p.rows.filter(r => !show.includes(r));
  const row = r => `<div class="tur">${acctIc(acct(r.id))}<label for="tu-${esc(r.id)}"><span class="t">${esc(acct(r.id).name)}</span><span class="small mut">From ${esc(acct(r.src)?.name || 'an account you choose')}. Has ${money(r.has)}${r.auto ? (r.bills ? `, auto-deduct of ${money(r.bills)} on ${dayTxt(r.next)}` : ', nothing to be deducted soon') : r.bills ? `, ${money(r.bills)} in bills` : ''}</span></label><span class="tui"><input id="tu-${esc(r.id)}" data-tu="${esc(r.id)}" inputmode="decimal" autocomplete="off" maxlength="20" value="${esc(r.id in TU.typed ? TU.typed[r.id] : r.amt || '')}" placeholder="0"><button type="button" class="chip" data-a="topMore" data-id="${esc(r.id)}" aria-label="Add ₱500 more to ${esc(acct(r.id).name)}">+ ₱500</button></span></div>`;
  openSheet('Top up accounts', !p.rows.length ? '<p class="empty">Choose the accounts you use every day and how much to keep in each.</p><button class="b p" data-a="topEdit">Choose accounts</button>' : `<p class="mut">Brings each account back to the amount you keep in it, plus its bills until ${dayTxt(p.until)}.</p>
   <label class="sec">Take the money from<select id="tuFrom">${acctOpts(cfg.from)}</select></label>
   <div class="panel tul">${show.map(row).join('')}${enough.length ? `<button type="button" class="tue" data-a="topAll">${icon('check')}<span>${esc(andList(enough.map(r => acct(r.id).name)))} ${enough.length > 1 ? 'have' : 'has'} enough</span><span class="chev">${icon('chev')}</span></button>` : ''}</div>
   <div id="tuS"></div><button type="button" class="b p wide" id="tuGo" data-a="topSave"></button>
   <p class="small mut tun">Wallet only records these. Move the money in your bank apps.</p>
   <button type="button" class="b" data-a="topEdit">Change accounts and amounts</button>`, 'topup', () => topSheet(true));
  topSync();
}
function topSync() { // totals follow what is typed, and so does the amount passing through
  if (!$('#tuGo')) return; const p = topPlan(TU.cfg, TU.typed, TU.extra), n = p.rows.filter(r => r.amt > 0).length, f = acct(p.from), hub = p.rows.find(r => r.hub);
  if (hub && !(hub.id in TU.typed)) { const e = $('#tu-' + hub.id); if (e) e.value = hub.amt || '' }
  const dry = hub && r2(hub.has + hub.amt - hub.more) < 0, warn = !f ? '' : p.left < 0 ? `${f.name} doesn’t have enough for this yet.` : dry ? `${acct(hub.id).name} won’t have enough to pass on.` : p.left < p.fromBills ? `That covers the top-ups, but not everything ${f.name} still has to pay. If your salary arrived, add it first.` : '';
  $('#tuS').innerHTML = f ? `<div class="wl top"><span><b>${esc(f.name)} after this</b>${p.fromBills ? `<span class="small mut">Still has ${money(p.fromBills)} to pay before ${dayTxt(p.until)}</span>` : ''}</span><b class="num${p.left < 0 ? ' out' : ''}">${money(p.left)}</b></div>${warn ? `<p class="tuw">${icon('warn')}<span>${esc(warn)}</span></p>` : ''}` : '';
  $('#tuGo').disabled = !n || !f; $('#tuGo').textContent = !f ? 'Choose where the money comes from' : n ? `Save ${n} transfer${n > 1 ? 's' : ''}` : 'Nothing to top up';
}
function topSave() {
  const p = topPlan(TU.cfg, TU.typed, TU.extra), now = Date.now();
  const l = p.rows.filter(r => r.amt > 0 && acct(r.src) && r.src !== r.id).map((r, i) => ({ id: uid() + i, type: 'transfer', amt: r.amt, cur: 'PHP', php: r.amt, acct: r.src, to: r.id, date: today(), ts: now + i, note: 'Top-up ' + acct(r.id).name }));
  if (!l.length) return; if (!TU.once && S.topup?.from !== TU.cfg.from) { S.topup = clone(TU.cfg); saveS() }
  putTx(l); TU = null; closeSheet(); toast(`${l.length} top-up${l.length > 1 ? 's' : ''} saved`, () => delTx(l.map(t => t.id)));
}
/* Which accounts, how much to keep in each, and whether the money passes through one of them */
function topEdit() {
  const c = TU && !TU.once ? TU.cfg : topSet(), au = (c.auto || []).filter(id => canTop(acct(id))), l = live().filter(a => canTop(a) && a.id !== c.from && !au.includes(a.id) && /bank|wallet/i.test(a.kind)).sort((a, b) => (b.id in c.keep) - (a.id in c.keep));
  openSheet('Accounts to top up', `<p class="mut">Turn on the accounts you use every day, and set how much to keep in each.</p>
   <div class="panel tul">${l.map(a => `<div class="tur">${acctIc(a)}<label class="ck"><span class="t">${esc(a.name)}</span><input type="checkbox" role="switch" data-tuk="${esc(a.id)}"${a.id in c.keep ? ' checked' : ''}></label><input data-tuv="${esc(a.id)}" inputmode="decimal" aria-label="Amount to keep in ${esc(a.name)}" value="${esc(c.keep[a.id] ?? KEEP)}"${a.id in c.keep ? '' : ' disabled'}></div>`).join('')}</div>
   ${au.length ? `<p class="small mut tun">${esc(andList(au.map(id => acct(id).name)))} only needs enough for its automatic payment, so Wallet works that out from Planned.</p>` : ''}
   <label class="sec">Send the money through<select id="tuVia"><option value="">No, straight to each account</option>${opts(l.map(a => [a.id, a.name]), c.via)}</select></label>
   <button type="button" class="b p wide" data-a="topKeep">Save</button>`, 'topedit', topEdit);
}
function topKeep() {
  const keep = {}; for (const e of document.querySelectorAll('[data-tuk]')) if (e.checked) keep[e.dataset.tuk] = calc($(`[data-tuv="${e.dataset.tuk}"]`).value) || 0;
  S.topup = { from: (TU && !TU.once ? TU.cfg : topSet()).from, via: $('#tuVia').value, keep, auto: topSet().auto || [] }; saveS(); TU = null; topSheet(); toast('Saved');
}
function topMore(d) { // a bit more this time, for an account that will be used a lot
  const id = d.id; if (id in TU.typed) TU.typed[id] = String(r2((calc(TU.typed[id]) || 0) + 500)); else TU.extra[id] = (TU.extra[id] || 0) + 500;
  const r = topPlan(TU.cfg, TU.typed, TU.extra).rows.find(x => x.id === id); $('#tu-' + id).value = r.amt; topSync();
}
Object.assign(ACT, { topMore, topup: () => topSheet(), topAll: () => { TU.all = true; topSheet(true) }, topSave, topEdit, topKeep });
document.addEventListener('input', e => { const id = e.target.dataset?.tu; if (id) { TU.typed[id] = e.target.value; topSync() } });
document.addEventListener('change', e => {
  if (e.target.id === 'tuFrom') { TU.cfg.from = e.target.value; topSheet(true) }
  if (e.target.dataset?.tuk) $(`[data-tuv="${e.target.dataset.tuk}"]`).disabled = !e.target.checked;
});
