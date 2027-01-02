/* Paying a card: how much of what is owed, and the statement copied from the bank once a month (a.bill, see cardInfo in logic.js).
   Also what sits by the right thumb on a phone while an account is selected on Home. */
const cday = d => fdate(d, { month: 'short', day: 'numeric' });
const isVaryCard = p => { const a = p.type === 'transfer' && acct(p.to); return a && isCard(a) && !(+p.amt > 0) ? a : null }; // its amount follows the card

/* The choices when paying: what the statement asks, the minimum, or everything */
function cardWays(a) {
  const c = cardInfo(a), l = [], m = n => money(n, a.cur);
  if (c.dueDate && !c.ahead) {
    if (c.due > .5) l.push(['Statement', c.est ? 'Estimated from your records' : 'Avoids interest', c.due]);
    if (c.min > 0 && c.min < c.due) l.push(['Minimum', 'The bank adds interest to the rest', c.min]);
  }
  if (c.now > .5 && !l.some(x => Math.abs(x[2] - c.now) < .01)) l.push([c.later ? 'Everything so far' : 'Everything owed', c.later ? 'Without the installments still to come' : c.ahead ? `Next statement comes out ${cday(c.stmt)}` : c.due > .5 ? `Includes ${m(c.since)} since the statement` : c.dueDate ? 'The statement is already paid' : 'Enter the statement to see what’s due', c.now]);
  return l;
}
function cardPicks(a) {
  const c = cardInfo(a), l = cardWays(a);
  return `<span class="lb">How much will you pay?${hq('card')}</span>${l.length ? `<div class="picks cpk" role="group">${l.map(([n, x, v]) => `<button type="button" data-a="cardWay" data-v="${r2(v)}" ${press(Math.abs((calc(PY.amt) || 0) - v) < .01)}><i>${icon('check')}</i><span><b>${n}</b><span class="small mut">${x}</span></span><b class="num">${money(v, a.cur)}</b></button>`).join('')}</div>` : ''}
    <button type="button" class="lnk cpe" data-a="billEdit" data-id="${esc(a.id)}">${c.ahead ? 'What Planned counts' : c.bill ? 'Change the statement' : 'Enter the statement'}</button>`;
}
const cardWaySync = () => { for (const b of $$('.cpk button')) b.setAttribute('aria-pressed', Math.abs((calc(PY.amt) || 0) - +b.dataset.v) < .01) };

let BILL = null; // the statement being entered: { id, on, due, pay }
const PAYS = [['', 'The statement', 'Suggested for every card'], ['min', 'The minimum', 'Needs the minimum from your bank app'], ['all', 'Everything owed', 'New purchases too']];
function billSheet(id) {
  const a = acct(id), c = cardInfo(a), b = c.bill, t = today(), late = dstr(new Date(Date.parse(t + 'T12:00') + 14 * 864e5));
  BILL = { id, on: c.ahead ? '' : c.stmt || t, due: c.dueDate || late, pay: a.pay || '' };
  const dt = (k, n) => `<div class="pyd"><span>${n}</span><button type="button" class="b" data-a="billDate" data-k="${k}">${icon('cal')}<span id="bl_${k}">${cday(BILL[k])}</span></button></div>`;
  openSheet(a.name + ' statement', `<form id="bill" autocomplete="off">${c.ahead ? `<p class="sec">This month’s payment is already marked as paid. You can enter the next statement when it comes out, around ${cday(c.stmt)}.</p>` : `<p class="sec">Copy these from your bank app when a new statement comes out.</p>
    <div class="g2"><label>Statement balance<input id="blA" inputmode="decimal" maxlength="20" placeholder="${c.stmt && c.due > 0 && !b ? esc(money(c.due, a.cur)) : '0.00'}" value="${esc(b?.amt ?? '')}"></label><label>Minimum due<input id="blM" inputmode="decimal" maxlength="20" placeholder="Optional" value="${esc(b?.min || '')}"></label></div>
    <div class="g2 blD">${dt('on', 'Statement date')}${dt('due', 'Pay by')}</div>`}
    <span class="lb">In Planned, count</span><div class="picks" role="group">${PAYS.map(([k, n, x]) => `<button type="button" data-a="billPay" data-v="${k}" ${press(BILL.pay === k)}><i>${icon('check')}</i><span><b>${n}</b><span class="small mut">${x}</span></span></button>`).join('')}</div>
    ${c.ahead ? '' : '<p class="small mut sec blN">Payments you record after the statement date come off by themselves. If you leave the balance empty, Wallet works it out from your records and marks it as estimated.</p>'}
    <div class="foot">${b ? '<button type="button" class="b" data-a="billOff">Use the estimate</button>' : ''}<button class="b p">Save</button></div></form>`, 'bill:' + id, () => acct(id) ? billSheet(id) : closeSheet());
}
/* The days follow the dates on the statement, unless the usual day already gives that date (the 31st in a short month) */
function billSave(off) {
  const a = acct(BILL.id), was = cardInfo(a), pay = v => { if (v) a.pay = v; else delete a.pay };
  if (was.ahead) { pay(BILL.pay); saveS(); return goBack() }
  const txt = off ? '' : $('#blA').value.trim(), n = txt ? calc(txt) : 0, mt = off ? '' : $('#blM').value.trim(), m = mt ? calc(mt) : 0, day = d => +d.slice(8);
  if (!(n >= 0) || !(m >= 0)) return toast('That is not a number'); if (mt && !txt) return toast('Enter the statement balance too'); if (m > n) return toast('The minimum can’t be more than the statement');
  if (BILL.on > today()) return toast('The statement date can’t be after today'); if (BILL.due <= BILL.on) return toast('The payment is due after the statement date');
  if (dayGap(BILL.on, BILL.due) > 45) return toast('Check the dates. They’re more than 45 days apart'); if (onDay(addM(ym(BILL.on), 1), day(BILL.on)) <= today()) return toast('That statement is over a month old. Enter the latest one');
  if (!a.stmt || onDay(ym(BILL.on), a.stmt) !== BILL.on) a.stmt = day(BILL.on); if (!a.due || onDay(ym(BILL.due), a.due) !== BILL.due) a.due = day(BILL.due); confirmed(a, 'stmt'); confirmed(a, 'due');
  if (txt) a.bill = { on: BILL.on, due: BILL.due, amt: r2(n), min: r2(m) }; else delete a.bill; pay(BILL.pay);
  const p = cardPlan(a.id); if (p) p.next = BILL.due; saveS(); goBack(); toast(txt ? 'Statement saved' : 'Using the estimate');
}
Object.assign(ACT, {
  cardWay: d => { PY.amt = String(+d.v); $('#pyV').value = PY.amt; pySync() }, billEdit: d => billSheet(d.id), billOff: () => billSave(true),
  billPay: (d, b) => { BILL.pay = d.v; for (const x of $$('#bill .picks button')) x.setAttribute('aria-pressed', x.dataset.v === d.v) },
  billDate: d => pickDate(d.k === 'on' ? 'When did the statement come out?' : 'When is the payment due?', 'As shown in your bank app.', BILL[d.k], x => { BILL[d.k] = x; $('#bl_' + d.k).textContent = cday(x) }),
});
document.addEventListener('submit', e => { if (e.target.id === 'bill') { e.preventDefault(); billSave() } });

/* ---- an account selected on Home ---- */
/* What moved in and out of these accounts this month, in pesos. Moving money between them counts as neither. */
function acctFlow(ids) {
  const m = thisMonth(), o = { in: 0, out: 0 };
  for (const t of txs()) {
    if (t.date.slice(0, 7) > m) continue; if (t.date.slice(0, 7) < m) break; if (t.type === 'adjust') continue; const a = ids.has(t.acct), b = t.type === 'transfer' && ids.has(t.to); if (a === b) continue;
    if (b || t.type === 'income' || t.type === 'person' && t.dir === 'in') o.in += t.php; else o.out += t.php;
  }
  return o;
}
/* ---- an account's own window: this month, the last months as a line, and what is coming ---- */
const acctSeen = a => { const d = S.chk?.ok?.[a.id], n = d && dayGap(d, today()); return d ? `<span class="small mut" style="display:block">Checked ${n ? `${n} day${n > 1 ? 's' : ''} ago` : 'today'}, it matched</span>` : '' };
/* The balance at the start of each of the last six months and now, in the account's own money, worked back through its records */
function acctPast(a) {
  const l = txs().filter(t => touches(t, a.id)), own = (v, c, php) => c === (a.cur || 'PHP') ? v : php / rate(a.cur), out = [balances()[a.id]], from = ym(l[l.length - 1]?.date || today()); let b = out[0], i = 0;
  for (let k = 0, m = thisMonth(); k < 6 && m >= from; k++, m = addM(m, -1)) {
    for (; i < l.length && l[i].date >= m; i++) { const t = l[i]; if (t.acct === a.id) b -= (t.type === 'income' || (t.type === 'person' || t.type === 'adjust') && t.dir === 'in' ? 1 : -1) * own(t.amt, t.cur || 'PHP', t.php); if (t.type === 'transfer' && t.to === a.id) b -= own(t.amt2 ?? t.amt, t.cur2 || t.cur || 'PHP', t.php) }
    out.unshift(r2(b));
  }
  return out;
}
function acctGoing(a) {
  const v = acctPast(a), hi = Math.max(...v), lo = Math.min(...v), n = v.length, d = due(30).filter(p => touches(p, a.id)), out = d.filter(p => p.acct === a.id && !planIn(p)).reduce((s, p) => s + p.php, 0), m = addM(thisMonth(), 2 - n);
  const line = n > 2 && hi - lo > .5 && !hidden() ? `<svg class="acl" viewBox="0 0 300 70" preserveAspectRatio="none" role="img" aria-label="From ${esc(money(v[0], a.cur))} at the start of ${mName(m, { month: 'long' })} to ${esc(money(v[n - 1], a.cur))} now"><polyline points="${v.map((x, i) => `${r2(4 + i / (n - 1) * 292)},${r2(64 - (x - lo) / (hi - lo) * 58)}`).join(' ')}"/></svg><div class="row acx"><span>Start of ${mName(m, { month: 'short' })}</span><span class="sp"></span><span>Now</span></div>` : '';
  return `<div class="panel acg2">${flowBox([a])}${line}</div>${d.length ? `<div class="panel"><div class="row"><h2>Coming up</h2><span class="sp"></span>${out > 0 ? `<b class="num">${money(out)} out</b>` : ''}</div>${d.slice(0, 3).map(payRow).join('')}<p class="small mut">${d.length > 3 ? `And ${d.length - 3} more in the next 30 days` : 'In the next 30 days'}</p></div>` : ''}`;
}
const flowBox = l => { const f = acctFlow(new Set(l.map(a => a.id))), card = l.every(isCard), one = l.length === 1 && l[0].cur && l[0].cur !== 'PHP' ? l[0].cur : '', m = v => one ? money(v / rate(one), one) : money(v); return `<div class="selx"><span>${card ? 'Paid' : 'In'} this month<b class="num">${m(f.in)}</b></span><span>${card ? 'Spent' : 'Out'} this month<b class="num">${m(f.out)}</b></span></div>` };
/* On a phone, the buttons of the selected account float above the + instead of sitting in the top box */
function selBar() {
  const e = $('#selBar'), many = tab === 'home' && !V.ord && selMany(), a = tab === 'home' && !V.ord && !many && selAcct(); e.hidden = !many && !a;
  const h = many ? `${manyMore(many)}<button class="b p" data-a="pickAcct">Clear</button>` : a ? `<button class="b" data-a="acct" data-id="${esc(a.id)}">${icon('bank')}Details</button><button class="b p" data-a="acctRecs" data-id="${esc(a.id)}">${icon('list')}Records</button>` : '';
  if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h }
}
