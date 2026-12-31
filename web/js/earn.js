/* Interest and changing values.
   Interest: how often an account pays, on which day and at what rate is read from its past interest records, and can be set by hand.
   When it is due, Wallet asks; nothing is recorded until the person says yes.
   Values: investments whose worth goes up and down are updated by typing what they are worth now, in pesos or dollars. The change is an
   adjustment, not income. a.earn = { k: 'int' | 'val' | 'off', every, unit, day, mon, from, rate, skip }; what is missing is worked out. */
const INTCAT = /^interest|dividend/i, VAL_DAYS = 30;
const intRecs = id => (cached('intrecs', () => { const g = {}; for (const t of txs()) if (t.type === 'income' && INTCAT.test(t.cat || '')) (g[t.acct] = g[t.acct] || []).push(t); return g })[id] || []); // newest first
const valRecs = id => (cached('valrecs', () => { const g = {}; for (const t of txs()) if (t.type === 'adjust' && t.val) (g[t.acct] = g[t.acct] || []).push(t); return g })[id] || []);
const earnGuess = a => {
  if (isCard(a) || a.kind === 'Cash' || a.archived) return { k: 'off' };
  const l = intRecs(a.id); if (/investment|insurance/i.test(a.kind) && !/\b(sss|pag-?ibig|mp2)\b/i.test(a.name) && ((a.cur || 'PHP') !== 'PHP' || l.length < 3)) return { k: 'val' };
  if (/\bmp2\b/i.test(a.name)) return { k: 'int', every: 1, unit: 'y', day: 31, mon: 4 };
  if (l.length < 3) return { k: 'off' };
  const gap = middle(l.slice(0, 8).slice(1).map((t, i) => dayGap(t.date, l[i].date))), n = gap <= 45 ? 1 : gap <= 135 ? 3 : gap <= 270 ? 6 : 12, days = l.slice(0, 6).map(t => +t.date.slice(8)), first = days.filter(d => d <= 3 || d >= 30).length >= days.length / 2;
  if (dayGap(l[0].date, today()) > n * 30.4 * 1.8) return { k: 'off' }; // it seems to have stopped
  return { k: 'int', every: n, unit: 'm', day: first || gap < 20 ? 1 : Math.min(28, Math.round(middle(days))) };
};
const earnOf = a => ({ ...earnGuess(a), ...a.earn });
const earnMonths = e => (+e.every || 1) * (e.unit === 'y' ? 12 : 1);
function earnNext(a) { // the next day interest is expected, counted from the last interest recorded or skipped
  const e = earnOf(a), last = [intRecs(a.id)[0]?.date || '', e.skip || ''].sort()[1], n = earnMonths(e);
  if (e.mon && n > 1) { // in set months: the first one that isn't already covered by the last interest, which can come a little early
    // a month chosen by hand counts from that day, so records dated by an older schedule don't push it a year away
    const lo = [last ? dayPlus(last, Math.round(n * (e.from ? 7.6 : 15.2))) : '', e.from || (last ? '' : today())].sort()[1]; let m = ym(lo); while ((+m.slice(5) - e.mon + 12) % n || onDay(m, e.day) < lo) m = addM(m, 1); return onDay(m, e.day);
  }
  if (!last) { let d = onDay(ym(e.from || today()), e.day); while (d < (e.from || dayPlus(today(), 1))) d = onDay(addM(ym(d), n), e.day); return d }
  const m = e.day <= 5 && +last.slice(8) >= 25 ? addM(ym(last), 1) : ym(last); // paid a day or two early still counts for that month
  return onDay(addM(m, n), e.day);
}
function earnPast(a) { // the last date already asked about, so one answer covers every date that was missed
  let d = earnNext(a), n; for (let i = 0; i < 600 && (n = earnNext({ ...a, earn: { ...a.earn, skip: d } })) <= today() && n > d; i++) d = n; return d;
}
function dayBal(id, from, to) { // the average balance from one day to another, in the account's own currency
  const a = acct(id), own = (v, c, php) => c === (a.cur || 'PHP') ? v : php / rate(a.cur); let b = balances()[id], end = today() > to ? to : today(), sum = 0;
  for (const t of txs()) {
    if (t.date < from) break; if (!touches(t, id)) continue;
    if (t.date < end) { sum += b * dayGap(t.date, end); end = t.date }
    if (t.acct === id) b -= (t.type === 'income' || ((t.type === 'person' || t.type === 'adjust') && t.dir === 'in') ? 1 : -1) * own(t.amt, t.cur || 'PHP', t.php); if (t.to === id) b -= own(t.amt2 ?? t.amt, t.cur2 || t.cur || 'PHP', t.php);
  }
  if (from < end) sum += b * dayGap(from, end); return sum / Math.max(1, dayGap(from, today() > to ? to : today()));
}
const earnRate = a => cached('earnrate' + a.id, () => { // percent a year after tax, or 0 when the records don't agree on one
  const l = intRecs(a.id), r = []; for (let i = 0; i < Math.min(4, l.length - 1); i++) { const d = dayGap(l[i + 1].date, l[i].date), b = d > 5 ? dayBal(a.id, l[i + 1].date, l[i].date) : 0; if (b > 100) r.push(l[i].amt / b / d * 36500) }
  const m = middle(r); return r.length > 1 && r.every(x => Math.abs(x - m) <= m * .25) ? Math.round(m * 100) / 100 : 0;
});
function earnAbout(a) { // how much is expected at the next date; 0 when it can't be told
  const e = earnOf(a), rt = +e.rate || earnRate(a), last = intRecs(a.id)[0]?.date, to = earnNext(a); if (!rt) return 0;
  const from = last || onDay(addM(ym(to), -earnMonths(e)), +to.slice(8)), gone = Math.max(0, dayGap(from, today() < to ? today() : to)), left = Math.max(0, dayGap(today(), to));
  return r2(((gone ? dayBal(a.id, from, today() < to ? today() : to) * gone : 0) + balances()[a.id] * left) * rt / 36500);
}
const earnList = () => cached('earnlist', () => live().map(a => ({ a, e: earnOf(a) })).filter(x => x.e.k === 'int').map(x => ({ ...x, next: earnNext(x.a) })).sort((x, y) => x.next.localeCompare(y.next)));
const earnDue = () => earnList().filter(x => x.next <= today()).sort((x, y) => !earnAbout(x.a) - !earnAbout(y.a)); // the ones that need one tap come first
const valList = () => live().filter(a => earnOf(a).k === 'val');
const valAge = a => { const l = valRecs(a.id)[0]?.date, s = a.earn?.seen; const d = [l || '', s || ''].sort()[1]; return d ? dayGap(d, today()) : null };
const valDue = () => valList().filter(a => (valAge(a) ?? 999) >= VAL_DAYS && Math.abs(balances()[a.id]) > .5);
const everyWord = e => ({ 1: 'monthly', 3: 'every 3 months', 6: 'every 6 months', 12: 'yearly' })[earnMonths(e)] || `every ${earnMonths(e)} months`;
const earnDay = d => esc(fdate(d, { month: 'short', day: 'numeric', ...(d.slice(0, 4) !== today().slice(0, 4) && Math.abs(dayGap(today(), d)) > 60 ? { year: 'numeric' } : {}) }).replace(/ /g, '\u00a0'));

/* ---- the window: what to confirm now, values, and what comes later ---- */
let EA = { open: '', as: 'int', v: '' };
function earnRow({ a, e, next }) {
  const id = esc(a.id), about = earnAbout(a), open = EA.open === a.id, n = EA.v.trim() ? calc(EA.v) : NaN, got = EA.as === 'bal' ? r2(n - balances()[a.id]) : n;
  return `<div class="ckr"><div class="ckt">${acctIc(a)}<button type="button" class="ckn" data-a="earnOpen" data-id="${id}" aria-expanded="${open}"><span class="t">${esc(a.name)}</span><span class="cka"><b class="num">${about ? 'About ' + money(about, a.cur) : 'Type the amount'}</b></span><span class="small mut">${next === today() ? 'Due today' : 'Due ' + earnDay(next)}</span></button>
    ${open ? '' : `<button type="button" class="ckb" data-a="earnOpen" data-id="${id}" aria-label="${esc(a.name)}: a different amount">${icon('edit')}</button>`}${about && !open ? `<button type="button" class="ckb eay" data-a="earnYes" data-id="${id}" aria-label="Yes, add ${money(about, a.cur)} for ${esc(a.name)}">${icon('check')}</button>` : ''}</div>
    ${open ? `<div class="cko"><div class="seg">${[['int', 'Interest'], ['bal', 'New balance']].map(([k, t]) => `<button type="button" data-a="earnAs" data-v="${k}" ${press(EA.as === k)}>${t}</button>`).join('')}</div>
     <label>${EA.as === 'bal' ? 'What the account shows now' : 'Interest you received'} (${esc(a.cur || 'PHP')})<input id="eaV" inputmode="decimal" autocomplete="off" maxlength="40" placeholder="${EA.as === 'bal' ? r2(balances()[a.id] + about) : about || '0.00'}" value="${esc(EA.v)}"></label><div id="eaW">${earnSay(a, got)}</div>
     <button type="button" class="lnk" data-a="earnSkip" data-id="${id}">Nothing this time</button><button type="button" class="lnk eaz" data-a="earnStop" data-id="${id}">Stop asking</button></div>` : ''}</div>`;
}
const earnSay = (a, got) => `<button type="button" class="b p wide" data-a="earnAdd" data-id="${esc(a.id)}"${got > 0 ? '' : ' disabled'}>${got > 0 ? `Add ${money(got, a.cur)} interest` : isNaN(got) ? 'Type the amount' : 'The balance didn’t go up'}</button>`;
const valTxt = a => { const php = (a.cur || 'PHP') === 'PHP', g = valAge(a); return { big: php ? money(balances()[a.id]) : money(balPhp(a)), sub: `${php ? '' : money(balances()[a.id], a.cur) + ', '}${g === null ? 'not updated yet' : g ? `updated ${g} day${g > 1 ? 's' : ''} ago` : 'updated today'}` } };
function earnSheet() {
  const due = earnDue(), later = earnList().filter(x => x.next > today()), vals = valList(), old = new Set(valDue().map(a => a.id));
  openSheet('Interest and values', `${gainLine()}${due.length ? `<h3>Did this interest arrive?</h3><div class="panel ckl">${due.map(earnRow).join('')}</div>` : '<p class="note">No interest to confirm now.</p>'}
   ${vals.length ? `<h3>What are these worth now?</h3><div class="panel ckl">${vals.map(a => { const t = valTxt(a); return `<div class="ckr"><div class="ckt">${acctIc(a)}<button type="button" class="ckn" data-a="valOpen" data-id="${esc(a.id)}"><span class="t">${esc(a.name)}</span><span class="cka"><b class="num">${t.big}</b></span><span class="small mut">${esc(t.sub)}</span></button><button type="button" class="b s${old.has(a.id) ? ' p' : ''}" data-a="valOpen" data-id="${esc(a.id)}">Update</button></div></div>` }).join('')}</div>` : ''}
   ${later.length ? `<h3>Coming up</h3><div class="panel ckl">${later.map(({ a, e, next }) => { const n = earnAbout(a); return `<button type="button" class="line" data-a="earnSet" data-id="${esc(a.id)}">${acctIc(a)}<span><span class="t">${esc(a.name)}</span><span class="small mut">${earnDay(next)}, ${everyWord(e)}</span></span><b class="num${n ? '' : ' mut'}">${n ? 'About ' + money(n, a.cur) : ''}</b></button>` }).join('')}</div>` : ''}
   <p class="small mut" style="margin-top:14px">Nothing is recorded until you confirm. To add another account, open it and tap “Interest”.</p>`, 'earn', earnSheet);
}
function earnPut(a, amt, on) { // interest as a record; returns the way back
  const cur = a.cur || 'PHP', cat = S.cats.income.find(c => INTCAT.test(c)) || S.cats.income[0], t = { id: uid(), type: 'income', amt: r2(amt), cur, php: r2(amt * rate(cur)), acct: a.id, cat, date: on, ts: on === today() ? Date.now() : Date.parse(on + 'T12:00'), note: 'Interest Earned' };
  putTx(t); EA = { open: '', as: 'int', v: '' }; earnAgain(); toast(`${money(t.amt, cur)} interest added to ${a.name}`, () => { delTx(t.id); earnAgain() });
}
const earnAgain = () => { if (sheetOpen() && TRAIL[TRAIL.length - 1]?.key === 'earn') earnSheet() };
const earnOn = a => { const d = earnNext(a); return d < today() ? d : today() };
const setEarn = (id, o) => { const a = acct(id); a.earn = { ...a.earn, ...o }; for (const k in a.earn) if (a.earn[k] === undefined || a.earn[k] === '') delete a.earn[k]; if (!Object.keys(a.earn).length) delete a.earn; ver++; saveS() };

/* ---- how an account earns ---- */
function earnSet(id) {
  const a = acct(id), e = earnOf(a), rt = earnRate(a), n = earnMonths(e), chip = (o, on, t) => `<button type="button" class="chip" data-a="earnPick" data-id="${esc(id)}" data-o='${JSON.stringify(o)}' ${press(on)}>${t}</button>`;
  openSheet(a.name + ' earnings', `<div class="seg">${[['int', 'Interest'], ['val', 'Value'], ['off', 'Neither']].map(([k, t]) => `<button type="button" data-a="earnPick" data-id="${esc(id)}" data-o='${JSON.stringify({ k })}' ${press(e.k === k)}>${t}</button>`).join('')}</div>
   ${e.k === 'int' ? `<span class="lb">Ask me</span><div class="chips sec">${[[1, 'Every month'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Every year']].map(([m, t]) => chip({ every: m, unit: 'm', mon: undefined }, n === m, t)).join('')}</div>
    ${n > 1 && 12 % n === 0 ? `<span class="lb">In</span><div class="chips sec mons">${[...Array(n)].map((_, i) => chip({ mon: i + 1 }, (+earnNext(a).slice(5, 7) - i - 1 + 12) % n === 0, [...Array(12 / n)].map((_, j) => fdate(`2026-${pad(i + 1 + j * n)}-01`, { month: 'short' })).join(', '))).join('')}</div>` : ''}
    <span class="lb">On the</span><div class="chips sec">${[...new Set([1, 15, 31, +e.day || 1])].sort((x, y) => x - y).map(d => chip({ day: d }, +e.day === d, d === 31 ? 'Last day' : d + (d === 1 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th'))).join('')}</div>
    <label>Percent a year, after tax<input id="eaR" data-id="${esc(id)}" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="${rt || 'For example 4'}" value="${esc(a.earn?.rate || '')}"></label>
    <p class="note" id="eaN">${earnNote(a)}</p>` : e.k === 'val' ? `<p class="note">You type what it’s worth now. Wallet records the gain or loss, and keeps it out of your income.</p><label>Dividends or rewards, percent a year (optional)<input id="eaR" data-id="${esc(id)}" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="For example 2" value="${esc(a.earn?.rate || '')}"></label><p class="small mut">Only used to estimate what you could earn.</p>` : '<p class="note">Wallet won’t ask about this account.</p>'}<button type="button" class="b p wide" style="margin-top:14px" data-a="earnDone">Done</button>`, 'earnset:' + id, () => earnSet(id));
}
const earnNote = a => { const n = earnAbout(a), rt = earnRate(a); return `Next: <b>${earnDay(earnNext(a))}</b>${n ? `, about <b class="num">${money(n, a.cur)}</b>` : ''}. ${a.earn?.rate ? '' : rt ? `Worked out from your records: ${rt}% a year.` : 'Your past interest varies too much to guess, so you’ll type it.'}` };

/* ---- what an investment is worth now ---- */
let VA = null; // { id, cur, v }
const valCurs = a => [...new Set([a.cur || 'PHP', 'PHP', 'USD'])].filter(c => c === 'PHP' || S.rates[c]);
const isCoin = a => /crypto|coin|btc|eth/i.test(a.name), hasDiv = a => a.kind === 'Investment' && !isCoin(a);
function valOpen(id, v = '') { const a = acct(id); VA = { id, cur: a.cur || 'PHP', v, div: '' }; valSheet() }
function valSheet() {
  const a = acct(VA.id), cur = a.cur || 'PHP', b = balances()[a.id], php = cur === 'PHP';
  openSheet('Update ' + a.name, `<div class="woh"><span class="small mut">Recorded value</span><b class="num">${money(balPhp(a))}</b>${php ? '' : `<span class="mut num">${money(b, cur)}</span>`}</div>
   ${valCurs(a).length > 1 ? `<div class="seg" role="group" aria-label="Currency">${valCurs(a).map(c => `<button type="button" data-a="valCur" data-v="${c}" ${press(VA.cur === c)}>${c === 'PHP' ? 'Pesos' : c === 'USD' ? 'Dollars' : c}</button>`).join('')}</div>` : ''}
   <label>What it’s worth now (${esc(VA.cur)})<input id="vaV" inputmode="decimal" autocomplete="off" maxlength="40" placeholder="0.00" value="${esc(VA.v)}"></label>${hasDiv(a) ? `<label>Dividends since the last update, after tax (${esc(VA.cur)})<input id="vaD" inputmode="text" autocomplete="off" maxlength="60" placeholder="None, or 6.29-1.57" value="${esc(VA.div)}"></label>` : ''}<div id="vaW">${valSay()}</div>
   <p class="small mut" style="margin-top:14px">${hasDiv(a) ? 'Dividends count as income. The rest changes only your net worth.' : 'Changes your net worth, not your income or spending.'}${valCurs(a).length > 1 ? ` ${money(rate('USD'))} per dollar${S.ratesAt ? `, from ${earnDay(S.ratesAt)}` : ''}. <button type="button" class="lnk" data-a="ratesGet">Update rate</button>` : ''}</p>`, 'val:' + VA.id, valSheet);
}
function valNew() { const a = acct(VA.id), v = VA.v.trim() ? calc(VA.v) : NaN, cur = a.cur || 'PHP'; const own = VA.cur === cur ? v : v * rate(VA.cur) / rate(cur); const x = VA.div.trim() ? calc(VA.div) : 0, dv = isNaN(x) ? NaN : r2(VA.cur === cur ? x : x * rate(VA.cur) / rate(cur)), d = r2(own - balances()[a.id]); return { a, cur, v, own: r2(own), d, dv, m: r2(d - dv) } } // d: the whole change, dv: dividends in it, m: what the market did
function valSay() {
  const { a, cur, v, own, d, dv, m } = valNew(), btn = (t, off) => `<button type="button" class="b p wide" data-a="valSave"${off ? ' disabled' : ''}>${t}</button>`; if (isNaN(v) || v < 0) return btn('Type the value', true); if (isNaN(dv) || dv < 0) return btn('Check the dividends', true);
  const conv = VA.cur !== 'PHP' ? `${money(v, VA.cur)} is <b class="num">${money(v * rate(VA.cur))}</b>` : cur !== 'PHP' ? `${money(v)} is <b class="num">${money(own, cur)}</b>` : '', p = r2(d * rate(cur)), b = balances()[a.id];
  return `${conv ? `<p class="vax">${conv}</p>` : ''}${Math.abs(d) < .005 ? '<p class="note">Same as before.</p>' : `<div class="vag ${d < 0 ? 'dn' : 'gu'}">${icon(d < 0 ? 'down' : 'up')}<span><b class="num">${d < 0 ? 'Down' : 'Up'} ${money(Math.abs(p))}</b><span class="small mut num">${cur === 'PHP' ? '' : money(Math.abs(d), cur) + (b > .5 ? ', ' : '')}${b > .5 ? (Math.abs(d) / b * 100).toFixed(1) + '%' : ''}</span></span></div>`}${dv ? `<div class="vad"><span>Dividends, as income</span><b class="num gt">+${money(dv, cur)}</b><span>Market ${m < 0 ? 'loss' : 'gain'}</span><b class="num">${m < 0 ? '−' : '+'}${money(Math.abs(m), cur)}</b></div>` : ''}${btn(Math.abs(d) < .005 && !dv ? 'Mark as checked' : 'Save new value')}`;
}
function valSave() {
  const { a, cur, v, d, dv, m } = valNew(), was = a.earn && clone(a.earn); if (!(v >= 0) || !(dv >= 0)) return;
  const at = { cur, acct: a.id, date: today() }, l = [];
  if (Math.abs(m) >= .005) l.push({ id: uid(), type: 'adjust', dir: m > 0 ? 'in' : 'out', val: 1, amt: Math.abs(m), php: r2(Math.abs(m) * rate(cur)), ts: Date.now(), note: m > 0 ? 'Market gain' : 'Market loss', ...at });
  if (dv) l.push({ id: uid(), type: 'income', amt: dv, php: r2(dv * rate(cur)), cat: S.cats.income.find(c => INTCAT.test(c)) || S.cats.income[0], ts: Date.now() + 1, note: 'Dividends', ...at });
  if (l.length) putTx(l); setEarn(a.id, { seen: today() }); goBack();
  toast(Math.abs(d) >= .005 ? `${a.name} ${d > 0 ? 'up' : 'down'} ${money(Math.abs(d) * rate(cur))}` : `${a.name} is up to date`, () => { const n = acct(a.id); if (was) n.earn = was; else delete n.earn; ver++; saveS(); if (l.length) delTx(l.map(t => t.id)); earnAgain() });
}

/* ---- where it shows ---- */
function earnBox() { // on Home, only while there is something to confirm
  const l = earnDue(); if (!l.length) return ''; const { a, next } = l[0], n = earnAbout(a);
  return `<section class="panel eab"><div class="row">${acctIc(a)}<span class="eat"><b>${esc(a.name)} interest</b><span class="small mut">${n ? `About ${money(n, a.cur)}, due ${earnDay(next)}. Did it arrive?` : `Due ${earnDay(next)}. How much was it?`}</span></span><button type="button" class="b x eax" data-a="earnSkip" data-id="${esc(a.id)}" aria-label="Nothing this time" title="Nothing this time">${icon('x')}</button></div>
   <div class="row eaq">${n ? `<button type="button" class="b s p" data-a="earnYes" data-id="${esc(a.id)}">Yes, add</button>` : ''}<button type="button" class="b s${n ? '' : ' p'}" data-a="earnGo" data-id="${esc(a.id)}">${n ? 'Other amount' : 'Type it'}</button>${l.length > 1 ? `<span class="sp"></span><button type="button" class="lnk" data-a="earn">${l.length - 1} more</button>` : ''}</div></section>`;
}
function earnLine() { const d = earnDue().length, v = valDue().length, n = earnList()[0]; return n || valList().length ? `<button type="button" data-a="earn" style="--c:#1d6fb8"${d || v ? ' class="due"' : ''}>${icon('chart')}<span>Interest and values<small>${d || v ? [d && `${d} to confirm`, v && `${v} to update`].filter(Boolean).join(', ') : n ? `Next on ${earnDay(n.next)}` : 'Up to date'}</small></span></button>` : '' }
const earnBtn = a => { const k = earnOf(a).k; return isCard(a) || a.kind === 'Cash' || a.archived ? '' : k === 'val' ? `<button class="b p" data-a="valOpen" data-id="${esc(a.id)}">Update value</button><button class="b" data-a="earnSet" data-id="${esc(a.id)}">Earnings</button>` : `<button class="b" data-a="earnSet" data-id="${esc(a.id)}">Interest</button>` };
const twoTxt = a => (a.cur || 'PHP') === 'PHP' ? null : { php: money(balPhp(a)), own: `${money(balances()[a.id], a.cur)}, at ${money(rate(a.cur))} each` }; // pesos first, the account's own money below
Object.assign(ACT, {
  earn: () => { EA = { open: '', as: 'int', v: '' }; earnSheet() }, earnGo: d => { EA = { open: d.id, as: 'int', v: '' }; earnSheet(); $('#eaV')?.focus() },
  earnOpen: d => { EA = { open: EA.open === d.id ? '' : d.id, as: 'int', v: '' }; earnSheet(); $('#eaV')?.focus() }, earnAs: d => { EA.as = d.v; EA.v = ''; earnSheet(); $('#eaV')?.focus() },
  earnYes: d => { const a = acct(d.id), n = earnAbout(a); if (n > 0) earnPut(a, n, earnOn(a)) }, earnAdd: d => { const a = acct(d.id), n = calc(EA.v), g = EA.as === 'bal' ? r2(n - balances()[a.id]) : n; if (g > 0) earnPut(a, g, earnOn(a)) },
  earnSkip: d => { const a = acct(d.id), was = a.earn?.skip; setEarn(a.id, { skip: earnPast(a) }); EA.open = ''; earnAgain(); toast(`Next asked on ${earnDay(earnNext(a))}`, () => { setEarn(a.id, { skip: was }); earnAgain() }) },
  earnStop: d => { const a = acct(d.id), was = a.earn?.k; setEarn(a.id, { k: 'off' }); EA.open = ''; earnAgain(); toast(`Won’t ask about ${a.name}`, () => { setEarn(a.id, { k: was }); earnAgain() }) },
  earnSet: d => earnSet(d.id), earnPick: d => { const o = JSON.parse(d.o); if ('every' in o) o.mon = o.from = undefined; if (o.mon) o.from = today(); const a = acct(d.id); if (o.k === 'int' && earnGuess(a).k !== 'int') Object.assign(o, { every: 1, unit: 'm', day: a.earn?.day || 1 }); const was = earnOf(a).k; setEarn(d.id, o); if (o.k === 'int' && was !== 'int' && earnNext(a) < today()) setEarn(d.id, { skip: earnPast(a) }); earnSet(d.id) }, // turned on now, so nothing older is asked
  earnDone: () => { goBack(); toast('Saved') },
  valOpen: d => { valOpen(d.id); $('#vaV')?.focus() }, valCur: d => { VA.cur = d.v; valSheet(); $('#vaV')?.focus() }, valSave,
});
document.addEventListener('input', e => {
  const i = e.target.id; if (i === 'eaV') { EA.v = e.target.value; const a = acct(EA.open), n = EA.v.trim() ? calc(EA.v) : NaN; $('#eaW').innerHTML = earnSay(a, EA.as === 'bal' ? r2(n - balances()[a.id]) : n) }
  else if (i === 'vaV' || i === 'vaD') { VA[i === 'vaV' ? 'v' : 'div'] = e.target.value; $('#vaW').innerHTML = valSay() } else if (i === 'eaR') { const v = calc(e.target.value); setEarn(e.target.dataset.id, { rate: v > 0 && v < 100 ? v : undefined }); if ($('#eaN')) $('#eaN').innerHTML = earnNote(acct(e.target.dataset.id)) }
});
