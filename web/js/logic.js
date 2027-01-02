/* Calculations. Everything here is worked out from S (settings) and T (entries); nothing is stored. */
const memo = {}, cached = (k, f) => { const m = memo[k]; if (m && m.v === ver) return m.x; const x = f(); memo[k] = { v: ver, x }; return x };
const SYM = { PHP: '₱', USD: 'US$', AUD: 'A$', JPY: '¥', VND: '₫', SGD: 'S$', HKD: 'HK$', TWD: 'NT$', THB: '฿', KRW: '₩', EUR: '€', GBP: '£' };
const CURS = Object.keys(SYM);
const sym = c => SYM[c] || c + ' ', hidden = () => typeof S !== 'undefined' && !!S?.hide; // hidden: the eye button is on
const money = (n, cur = 'PHP') => hidden() ? sym(cur) + '••••' : exact(n, cur); // for anything on screen
const exact = (n, cur = 'PHP') => (n < -0.004 ? '−' : '') + (SYM[cur] || cur + ' ') + Math.abs(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const short = n => hidden() ? '₱••••' : (n < -0.4 ? '−' : '') + '₱' + Math.abs(n).toLocaleString('en-PH', { maximumFractionDigits: 0 });
const rate = c => c === 'PHP' || !c ? 1 : +S.rates[c] || 1;
const ym = d => d.slice(0, 7), thisMonth = () => ym(today());
const addM = (m, k) => stepDate(m + '-01', k, 'm').slice(0, 7);
const mName = (m, o) => new Date(m + '-01T00:00').toLocaleDateString('en', o || { month: 'long', year: 'numeric' });
const fdate = (d, o) => new Date(d + 'T00:00').toLocaleDateString('en', o || { month: 'short', day: 'numeric', year: 'numeric' });
const dayGap = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);

const acct = id => S.accounts.find(a => a.id === id);
const isCard = a => a.kind === 'Credit card';
const live = () => S.accounts.filter(a => !a.archived);
const groupOf = a => isCard(a) ? 'card' : /investment|savings|insurance/i.test(a.kind) ? 'save' : 'daily';
const GROUPS = [['daily', 'Everyday money'], ['card', 'Credit cards'], ['save', 'Savings & investments']];
/* The trip whose label new records get: only between its dates, when it has them. */
const tripNow = () => { const l = S.trip && S.labels.find(x => x.name === S.trip); return l && !(l.from > today()) && !(l.to && l.to < today()) ? S.trip : '' };
const KINDS = [['Cash', 'Cash', 'coin'], ['Bank', 'Banks', 'bank'], ['E-wallet', 'E-wallets', 'phone'], ['Credit card', 'Credit cards', 'card'], ['Savings', 'Savings', 'pig'], ['Investment', 'Investments', 'chart'], ['Insurance', 'Insurance', 'shield']];
const kindList = () => { const o = S.kindOrder || [], at = k => o.includes(k) ? o.indexOf(k) : 99; return [...KINDS].sort((a, b) => at(a[0]) - at(b[0])) }; // in the person's own order
const acctGroup = a => KINDS.some(x => x[0] === a.kind) ? a.kind : 'Bank';
/* An account can be left out of statistics: it stays usable, but its balance and records count in no total, budget or report.
   An archived account is put away: not in the total and not offered on new records, while its past records still count in reports. */
const counted = () => S.accounts.filter(a => !a.archived && !a.excl);
const stat = l => { const x = cached('excl', () => new Set(S.accounts.filter(a => a.excl).map(a => a.id))); return x.size ? l.filter(t => !x.has(t.acct)) : l };

const txs = () => cached('txs', () => [...T.values()].sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0)));
/* balances in each account's own currency */
const balances = () => cached('bal', () => {
  const b = {}, A = {}; for (const a of S.accounts) { b[a.id] = +a.opening || 0; A[a.id] = a }
  const own = (v, c, php, a) => c === (a.cur || 'PHP') ? v : php / rate(a.cur);
  for (const t of T.values()) {
    const a = A[t.acct], sign = t.type === 'income' || ((t.type === 'person' || t.type === 'adjust') && t.dir === 'in') ? 1 : -1;
    if (a) b[a.id] += sign * own(t.amt, t.cur || 'PHP', t.php, a);
    if (t.type === 'transfer' && A[t.to]) b[t.to] += own(t.amt2 ?? t.amt, t.cur2 || t.cur || 'PHP', t.php, A[t.to]);
  }
  for (const k in b) b[k] = r2(b[k]); return b;
});
const balPhp = a => balances()[a.id] * rate(a.cur);
const totals = () => cached('tot', () => { const o = { daily: 0, card: 0, save: 0 }; for (const a of counted()) o[groupOf(a)] += balPhp(a); o.net = o.daily + o.card + o.save; return o });

/* Money that can be used now: cash, banks, e-wallets and savings. Investments, insurance and long-term savings aren't, unless the account says otherwise. */
const isLiquid = a => a.liquid ?? !(/investment|insurance/i.test(a.kind) || /\b(mp2|sss|pag-?ibig|time deposit)\b/i.test(a.name));
/* Gross is everything there is. Net is what is left after card debt, money held for others, archived accounts and money that can't be used now. */
const worth = () => cached('worth', () => {
  const o = { gross: 0, net: 0, day: 0, save: 0, card: 0, debt: [], lock: [], out: [], held: [] }, r = (k, name, v) => o[k].push([name, v]);
  for (const a of S.accounts) {
    const v = balPhp(a); if (Math.abs(v) < .005) continue; const off = a.archived || a.excl; if (v < 0 && off) continue;
    if (v > 0) o.gross += v;
    if (a.archived) r('out', a.name, v); else if (v < 0) r('debt', a.name, -v); else if (a.excl || !isLiquid(a)) r('lock', a.name, v);
    if (!off && (v < 0 || isLiquid(a))) { o.net += v; o[isCard(a) ? 'card' : a.kind === 'Savings' ? 'save' : 'day'] += v }
  }
  for (const p of people()) if (p.rest < -.5) { r('held', p.name, -p.rest); o.net += p.rest } // cash held for others is in the accounts; debts are listed on their own page
  for (const k of ['debt', 'lock', 'out', 'held']) { o[k].sort((a, b) => b[1] - a[1]); o[k].sum = o[k].reduce((s, x) => s + x[1], 0) }
  return o;
});

const sumBy = (list, key) => { const o = {}; for (const t of list) { const k = key(t); if (k) o[k] = (o[k] || 0) + t.php } return o };
/* Card installments. The record keeps the full price, as the bank takes it from the card's limit at once, and t.inst = { m: months, from: the first statement
   it is on, fee: the interest, already in the amount }. S.insts holds those that began before Wallet: { id, acct, name, cat, amt, m, skip: parts already paid, from }.
   A payment with t.po = its id pays the rest off early. Spending counts one part a month; what the card asks for leaves out the parts still to come. */
const insts = () => cached('insts', () => {
  const l = [], off = {}; for (const t of txs()) { if (t.po && t.type === 'transfer') off[t.po] = t.date; if (t.inst && t.type === 'expense' && acct(t.acct) && isCard(acct(t.acct))) l.push({ id: t.id, acct: t.acct, name: t.note || t.cat, amt: t.cur === (acct(t.acct).cur || 'PHP') ? t.amt : r2(t.php / rate(acct(t.acct).cur)), php: t.php, m: t.inst.m, from: t.inst.from, skip: 0, t }) }
  for (const x of S.insts || []) if (acct(x.acct) && isCard(acct(x.acct))) l.push({ ...x, php: r2(x.amt * rate(acct(x.acct).cur)), skip: x.skip || 0 });
  for (const x of l) {
    x.off = off[x.id] || ''; x.each = r2(x.amt / x.m); x.parts = []; let left = 0, lp = 0; const ep = r2(x.php / x.m);
    for (let k = 1; k <= x.m; k++) { const last = k === x.m, p = { k, date: onDay(addM(ym(x.from), k - 1), x.from.slice(8)), amt: last ? r2(x.amt - x.each * (x.m - 1)) : x.each, php: last ? r2(x.php - ep * (x.m - 1)) : ep }; if (x.off && p.date > x.off) { left += p.amt; lp += p.php } else x.parts.push(p) }
    if (left) x.parts.push({ k: x.parts.length + 1, date: x.off, amt: r2(left), php: r2(lp), off: true });
  }
  return l;
});
const instSum = (id, after, to = '9999') => r2(insts().reduce((s, x) => x.acct === id ? s + x.parts.reduce((a, p) => a + (!p.off && p.date > after && p.date <= to ? p.amt : 0), 0) : s, 0));
/* The records as spending: an installment is its monthly parts so far instead of the full price */
const spend = () => cached('spend', () => {
  const l = insts(), t = today(); if (!l.length) return txs(); const own = new Set(l.filter(x => x.t).map(x => x.id)), out = txs().filter(x => !own.has(x.id));
  for (const x of l) for (const p of x.parts) if (p.date <= t && p.k > x.skip) { const { inst, ...b } = x.t || { id: x.id, type: 'expense', cat: x.cat, note: x.name, acct: x.acct }; out.push({ ...b, cur: acct(x.acct).cur || 'PHP', amt: p.amt, php: p.php, date: p.date, part: p.k, of: x.m }) }
  return out.sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
});
const byMonth = () => cached('bym', () => { const o = {}; for (const t of spend()) (o[ym(t.date)] = o[ym(t.date)] || []).push(t); return o });
const monthTx = m => stat(byMonth()[m] || []);
const flow = list => { let i = 0, o = 0; for (const t of list) t.type === 'income' ? i += t.php : t.type === 'expense' ? o += t.php : 0; return { i, o, net: i - o } };
const inRange = (a, b) => stat(spend()).filter(t => t.date >= a && t.date <= b);

/* Debts, worked out: what is left (+ they owe me, − I owe them), the total and what has been paid of it. */
const signed = t => (t.dir === 'out' ? 1 : -1) * t.php;
const debts = () => cached('debts', () => {
  const by = {}; for (const t of txs()) if (t.type === 'person' && t.debt) (by[t.debt] = by[t.debt] || []).push(t);
  return S.debts.map(d => {
    const s = d.side === 'lent' ? 1 : -1, recs = by[d.id] || [], sum = k => recs.reduce((a, t) => a + Math.max(k * signed(t), 0), 0), total = r2((+d.amt || 0) + sum(s)), paid = r2(sum(-s)), left = r2(s * (total - paid) - (+d.wo || 0));
    return { ...d, recs, total, paid, left, open: !d.done && Math.abs(left) > .5 };
  }).sort((a, b) => b.date.localeCompare(a.date));
});

/* People: + means they owe me, − means I am holding or owe their money.
   Imported history is not counted, because who still owes what can't be read from it; a starting amount can be set instead. */
const people = () => cached('ppl', () => {
  const o = {}, P = n => o[n] = o[n] || { name: n, bal: 0, hist: 0, n: 0, nw: 0, last: '' };
  for (const p of S.people) { const x = P(p.name); x.bal += +p.start || 0; x.kept = !p.off; x.off = !!p.off; x.gone = !!p.gone }
  for (const d of debts()) { const p = P(d.person); p.bal += d.left - r2(d.recs.reduce((a, t) => a + signed(t), 0)); p.tied = (p.tied || 0) + d.left; if (d.date > p.last) p.last = d.date }
  for (const t of txs()) if (t.type === 'person' && t.person) { const p = P(t.person), v = signed(t); if (t.old && !t.debt) p.hist += v; else { p.bal += v; p.nw++ } p.n++; if (!p.last) p.last = t.date }
  for (const p of Object.values(o)) { p.bal = r2(p.bal); p.hist = r2(p.hist); p.rest = r2(p.bal - (p.tied || 0)); if (debts().some(d => d.open && d.person === p.name)) { p.kept = true; p.off = p.gone = false } }
  return Object.values(o).sort((a, b) => (Math.abs(b.bal) > .5) - (Math.abs(a.bal) > .5) || Math.abs(b.bal) - Math.abs(a.bal) || b.last.localeCompare(a.last));
});

/* The People list holds only those added to it, used in a new record, or with an open debt, which also can't be hidden. Names from imported history are just suggestions, unless hidden. */
const circle = () => people().filter(p => !p.off && (p.kept || p.nw));
const names = () => people().filter(p => !p.off).sort((a, b) => !!(b.kept || b.nw) - !!(a.kept || a.nw)).map(p => p.name);

const budgetRange = (b, t = b.arch || today()) => { return b.period === 'year' ? [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'] : b.period === 'once' ? [b.from || '2000-01-01', b.until || '2999-12-31'] : [ym(t) + '-01', ym(t) + '-31'] };
const inBudget = (b, at) => { const [x, y] = budgetRange(b, at); return t => t.type === 'expense' && t.date >= x && t.date <= y && (!b.cats?.length || b.cats.includes(t.cat)) && (b.label ? (t.labels || []).includes(b.label) : !b.noTrips || !t.labels?.length) }; // noTrips: labels are only for trips and projects
const budTx = (b, at) => stat(b.label ? txs() : spend()).filter(inBudget(b, at)); // at: a day in the month or year to look at
const budSum = (b, at) => { const spent = r2(budTx(b, at).reduce((a, t) => a + t.php, 0)); return { spent, left: r2(b.limit - spent) } };
const budsAll = () => cached('bud', () => S.budgets.map(b => ({ ...b, ...budSum(b) }))); // archived ones too
const budgets = () => budsAll().filter(b => !b.arch);
/* One between two dates, or for a trip, is done when the last day has passed or the trip was ended */
const budDone = b => { if (b.period !== 'once') return false; if (b.until) return b.until < today(); const l = S.labels.find(l => l.name === b.label); return !l || !!l.off || !!l.to && l.to < today() };
const budOn = () => budgets().filter(b => !budDone(b));

const cardOwed = id => Math.max(-(balances()[id] || 0), 0);
/* Credit cards. With a statement day and a due day set, what must be paid by the due date is what was on the last statement, less payments since.
   a.bill = { on, due, amt, min } is the statement copied from the bank, and counts until the next statement day. Without it, the statement is worked out
   from the records (est). Installment parts still to come (later) are owed but not asked for: now is owed without them. a.pay says what Planned counts for the card: the statement (nothing stored), 'min' or 'all'. Amounts are in the card's currency. */
const onDay = (m, d) => { const [y, k] = m.split('-').map(Number); return m + '-' + pad(Math.min(+d, new Date(y, k, 0).getDate())) };
const cardPlan = id => S.plans.find(p => p.type === 'transfer' && p.to === id && p.unit === 'm' && (+p.every || 1) === 1 && !(+p.amt > 0));
const cardInfo = a => {
  const owed = cardOwed(a.id), o = { owed, limit: +a.limit || 0 }; if (o.limit) { o.free = r2(o.limit - owed); o.used = owed / o.limit * 100 }
  const wait = d => { o.later = Math.min(owed, instSum(a.id, d)); o.now = r2(owed - o.later) }; wait(today()); if (!a.stmt || !a.due) return o;
  const t = today(); let m = ym(t); if (onDay(m, a.stmt) > t) m = addM(m, -1); o.stmt = onDay(m, a.stmt);
  o.dueDate = onDay(m, a.due); if (o.dueDate <= o.stmt) o.dueDate = onDay(addM(m, 1), a.due);
  // once this cycle's payment is ticked off in Planned, the card looks ahead to the next one: everything owed so far
  const p = cardPlan(a.id); if (p && p.next > o.dueDate) { o.ahead = true; o.dueDate = p.next; o.stmt = onDay(ym(o.dueDate), a.stmt); if (o.stmt >= o.dueDate) o.stmt = onDay(addM(ym(o.dueDate), -1), a.stmt); wait(o.stmt); o.due = o.ask = o.now; o.since = 0; o.min = 0; o.left = dayGap(t, o.dueDate); return o }
  wait(o.stmt); let since = 0, paid = 0; const I = new Map(insts().map(x => [x.id, x])); // spent and paid after the statement
  for (const x of I.values()) if (x.acct === a.id && x.off > o.stmt) since += x.parts.find(p => p.off)?.amt || 0;
  for (const x of txs()) {
    if (x.date <= o.stmt) break; const v = x.php / rate(a.cur), into = x.type === 'income' || (x.type === 'person' || x.type === 'adjust') && x.dir === 'in';
    if (x.io || I.get(x.id)?.t) continue; if (x.type === 'transfer' && x.to === a.id && I.has(x.po)) { since -= v; continue } // the rest of an installment, paid off apart from the statement
    if (x.type === 'transfer' && x.to === a.id) paid += x.cur2 === (a.cur || 'PHP') && x.amt2 ? x.amt2 : v; else if (x.acct === a.id) { if (!into) since += v; else if (x.type !== 'adjust') paid += v }
  }
  const b = a.bill?.on === o.stmt ? a.bill : null; o.est = !b;
  if (b) { o.bill = b; o.dueDate = b.due || o.dueDate; o.due = r2(Math.max(0, b.amt - paid)); o.min = b.min > 0 ? r2(Math.min(o.due, Math.max(0, b.min - paid))) : 0 } else { o.due = r2(Math.max(0, o.now - since)); o.min = 0 }
  o.since = r2(Math.max(0, o.now - o.due)); o.ask = a.pay === 'all' ? Math.max(o.now, o.due) : a.pay === 'min' && b?.min > 0 ? o.min : o.due; o.left = dayGap(t, o.dueDate); return o;
};
const cardAsk = a => { const c = cardInfo(a); return c.dueDate ? c.ask : c.now };
const planAmt = p => { const a = p.type === 'transfer' && acct(p.to); return a && isCard(a) && !(+p.amt > 0) ? cardAsk(a) : +p.amt || 0 };
const dayOff = (d, n) => dstr(new Date(Date.parse(d + 'T12:00') + n * 864e5));
/* A regular transfer for a bill (moves.js) goes with that bill's due dates, `before` days earlier, and is gone when the bill is */
const planLive = p => { const b = p.for && S.plans.find(q => q.id === p.for), at = p.at || p.next; return (!p.for || !!b && (!b.until || at <= b.until)) && (!p.until || at <= p.until) };
/* Ended, by its own date or together with its bill. They leave Planned, and keep their history */
const planEnds = p => [p.until, p.for && S.plans.find(q => q.id === p.for)?.until].filter(Boolean).sort()[0] || '';
const plansEnded = () => S.plans.filter(p => !planLive(p) && planEnds(p)).sort((a, b) => planEnds(b).localeCompare(planEnds(a)));
const planOn = (p, k) => p.for ? dayOff(stepDate(p.at, k * (+p.every || 1), p.unit), -p.before) : stepDate(p.next, k * (+p.every || 1), p.unit);
const planStep = p => { const next = planOn(p, 1); if (p.for) p.at = stepDate(p.at, +p.every || 1, p.unit); p.next = next }; // on to the next time
const plans = () => S.plans.filter(planLive).map(p => ({ ...p, php: planAmt(p) * rate(p.cur), days: dayGap(today(), p.next) })).sort((a, b) => a.next.localeCompare(b.next));
/* Planned payments are shown in these groups, worked out from what each one is */
const PLAN_GROUPS = [['card', 'Credit cards'], ['bill', 'Bills & loans'], ['sub', 'Subscriptions'], ['ins', 'Insurance & health'], ['save', 'Savings & contributions'], ['tax', 'Taxes & fees'], ['move', 'Between my accounts'], ['ppl', 'People & income']];
const planGroup = p => p.mv ? 'move' : p.type === 'transfer' ? (acct(p.to) && isCard(acct(p.to)) ? 'card' : 'save') : p.type === 'person' || p.type === 'income' ? 'ppl' : p.cat === 'Subscriptions' ? 'sub' : /^(Insurance|Health)$/.test(p.cat) ? 'ins' : /^(Taxes|Fees & charges)$/.test(p.cat) ? 'tax' : 'bill';
const everyTxt = p => { const n = +p.every || 1; return (p.unit === 'y' ? (n > 1 ? `Every ${n} years` : 'Every year') : n > 1 ? `Every ${n} months` : 'Every month') + (p.until ? ', until ' + fdate(p.until, { month: 'short', year: 'numeric' }) : '') };
/* A card's later payments: the first takes what this one leaves out, and each has that month's installments */
const cardNext = (a, p, k, was, d) => { const c = cardInfo(a), r = rate(a.cur); return r2((k === 2 && c.dueDate ? Math.max(0, c.now * r - p.php) : 0) + instSum(a.id, k === 2 ? c.stmt || today() : stmtFor(a, was), stmtFor(a, d)) * r) };
const stmtFor = (a, d) => { if (!a.stmt || !a.due) return d; const s = onDay(ym(d), a.stmt); return s < d ? s : onDay(addM(ym(d), -1), a.stmt) }; // the statement a payment on this day is for
function due(win) { // each planned payment inside the next `win` days, repeats included
  const end = dstr(new Date(Date.now() + win * 864e5)), out = [];
  for (const p of plans()) { const stop = p.for ? [p.until, S.plans.find(q => q.id === p.for).until].filter(Boolean).sort()[0] : p.until; let d = p.next, k = 0, was = ''; while (d <= end && (!stop || (p.for ? stepDate(p.at, k * (+p.every || 1), p.unit) : d) <= stop) && k++ < 40) { const to = p.type === 'transfer' && acct(p.to), card = to && isCard(to) && to; out.push({ ...p, date: d, php: card && k > 1 && !(+p.amt > 0) ? cardNext(card, p, k, was, d) : p.php }); was = d; d = planOn(p, k) } }
  return out.sort((a, b) => a.date.localeCompare(b.date) || !!b.mv - !!a.mv); // money is moved before the bill it is for
}

/* What was typed before, to suggest it again */
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9ñ&/\s]/g, ' ').replace(/\s+/g, ' ').trim();
const noteIndex = () => cached('notes', () => {
  const ix = { expense: {}, income: {} }, tok = { expense: {}, income: {} }, lim = dstr(new Date(Date.now() - 400 * 864e5));
  for (const t of txs()) { const x = ix[t.type]; if (!x || !t.note || !t.cat) continue; const k = norm(t.note); if (!k) continue; const e = x[k] = x[k] || { note: t.note, cat: t.cat, amt: t.amt, cur: t.cur, acct: t.acct, w: t.w, n: 0, last: t.date }; if (t.date >= lim) e.n++;
    const way = t.note.match(/^(.+?)\s+-\s+.+\sto\s/i); // of a ride, only its first word says what it is
    for (const w of new Set((way ? norm(way[1]) : k).split(' '))) if (w.length > 2) { const c = tok[t.type][w] = tok[t.type][w] || {}; c[t.cat] = (c[t.cat] || 0) + 1 } }
  return { ix, tok };
});
const WORDS = { expense: [[/\b(jeep|fx|bus|tricycle|trike|p2p|mrt|lrt|beep|uv|van)\b/, 'Commute'], [/\b(grab|indrive|move ?it|angkas|joyride|taxi|lalamove)\b/, 'Grab & taxi'], [/\b(palengke|isda|gulay|karne|prutas)\b/, 'Palengke'], [/\b(supermarket|grocery|groceries|puregold|savemore|tindahan|7\/11|bigas|rice|eggs?|itlog|gatas|milk(?! ?tea)|detergent|shampoo|toothpaste|tissue|sm market|landers|s&r)\b/, 'Groceries'], [/\b(jollibee|mcdo|kfc|starbucks|coffee|kape|lunch|dinner|breakfast|merienda|karinderya|resto|food|milktea|milk tea|ice cream|icecream|halo halo|snacks?|burger|pizza|siomai|siopao|shawarma|fries|donuts?|cake|bread|pandesal|juice|softdrinks?|soda|coke|beer|inumin|ulam|almusal|tanghalian|hapunan|meryenda|barbecue|bbq|isaw|lugaw|pares|lomi|mami|sisig|samgyup|ramen|sushi|buffet|chowking|greenwich|mang inasal|bonchon|popeyes|wendys|dunkin|krispy kreme|tea|chips|candy|chocolates?)\b/, 'Eating out'], [/\b(load|e load|globe|smart|data)\b/, 'Load & data'], [/\b(meralco|kuryente|water|tubig)\b/, 'Electricity & water'], [/\b(converge|pldt|wifi|internet)\b/, 'Internet'], [/\b(netflix|spotify|subscription|premium)\b/, 'Subscriptions'], [/\b(medicine|gamot|mercury|watsons|dentist|doctor|clinic|vitamins?|checkup|hospital|laboratory|pharmacy|southstar|paracetamol|biogesic)\b/, 'Health'], [/\b(shopee|lazada|uniqlo|tiktok shop|shirt|shoes|sapatos|damit|pants|bag|slippers|tsinelas)\b/, 'Shopping'], [/\b(allowance|padala)\b/, 'Family support'], [/\b(gifts?|regalo|pasalubong)\b/, 'Gifts & giving'], [/\b(parking|toll|gasolina|gasoline|diesel)\b/, 'Commute'], [/\b(haircut|gupit|salon|barber|laundry)\b/, 'Personal care'], [/\b(movie|cinema|concert|videoke|karaoke)\b/, 'Leisure'], [/\b(fee|charge)\b/, 'Fees & charges'], [/\b(hotel|airbnb|flight|cebupac|airasia)\b/, 'Travel']], income: [[/\b(salary|sweldo|payroll|backpay)\b/, 'Salary'], [/\binterest\b/, 'Interest & dividends'], [/\bcashback\b/, 'Cashback & rewards'], [/\brefund\b/, 'Refunds'], [/\ballowance\b/, 'Money from family']] };
function guessCat(type, note) {
  const k = norm(note); if (k.length < 2 || !S.cats[type]) return null; const ok = c => S.cats[type].includes(c), { ix, tok } = noteIndex();
  if (ix[type][k] && ok(ix[type][k].cat)) return ix[type][k].cat;
  const v = {}; for (const w of k.split(' ')) { const c = tok[type][w]; if (!c) continue; const s = Object.values(c).reduce((a, x) => a + x, 0); for (const n in c) v[n] = (v[n] || 0) + c[n] / s * Math.min(s, 5) }
  const b = Object.entries(v).sort((a, x) => x[1] - a[1])[0]; if (b && b[1] >= 1.5 && ok(b[0])) return b[0];
  for (const [re, c] of WORDS[type]) if (re.test(k) && ok(c)) return c;
  return b && ok(b[0]) ? b[0] : null;
}
/* Does a record match what is typed? Every word must be found, in any order: in its note, category, person, labels, accounts, type or month. A number also matches the amount. */
const hay = () => cached('hay', () => { const o = new Map(), mon = {}; for (const t of txs()) { const m = ym(t.date); mon[m] = mon[m] || mName(m); o.set(t.id, norm([t.note, t.cat, t.person, (t.labels || []).join(' '), acct(t.acct)?.name, acct(t.to)?.name, t.type === 'person' ? '' : t.type, t.rc?.length ? 'receipt' : '', mon[m]].join(' ')) + ' ' + t.date) } return o });
function matcher(q) {
  const l = String(q).trim().split(/\s+/).map(w => { const c = w.replace(/^[₱$]/, '').replace(/,/g, ''); return { d: /^\d{4}-\d\d(-\d\d)?$/.test(w) && w, n: /^\d+(\.\d+)?$/.test(c) ? +c : NaN, whole: !c.includes('.'), w: norm(w).split(' ').filter(Boolean) } }).filter(x => x.d || x.w.length || x.n >= 0), h = hay();
  return t => { const s = h.get(t.id) || ''; return l.every(x => x.d ? s.includes(x.d) : (x.n >= 0 && [t.amt, t.php, t.total || 0].some(a => x.whole ? Math.floor(a) === x.n : Math.abs(a - x.n) < .005)) || (x.w.length && x.w.every(w => x.n >= 0 ? (' ' + s.slice(0, -11) + ' ').includes(' ' + w + ' ') : s.includes(w)))) };
}
const topCats = type => cached('top' + type, () => { const lim = dstr(new Date(Date.now() - 180 * 864e5)), n = {}; for (const t of txs()) { if (t.date < lim) break; if (t.type === type) n[t.cat] = (n[t.cat] || 0) + 1 } return [...S.cats[type]].sort((a, b) => (n[b] || 0) - (n[a] || 0)) });
const usualMoves = () => cached('moves', () => { const n = {}, lim = dstr(new Date(Date.now() - 180 * 864e5)); for (const t of txs()) { if (t.date < lim) break; if (t.type === 'transfer' && acct(t.acct) && acct(t.to) && !acct(t.acct).archived && !acct(t.to).archived) { const k = t.acct + '|' + t.to; n[k] = (n[k] || 0) + 1 } } return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k.split('|')) });
const usualAcct = (type, cat) => { const n = {}; let k = 0; for (const t of txs()) { if (t.type === type && (!cat || t.cat === cat) && acct(t.acct) && !acct(t.acct).archived) { n[t.acct] = (n[t.acct] || 0) + 1; if (++k > 30) break } } return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || live()[0]?.id };
/* A record with everything that is deleted along with it. A payment on a split bill goes alone, and only that share opens again. */
const setOf = t => [t, ...(t.g && !t.rb ? [...T.values()].filter(x => x.g === t.g && x.id !== t.id) : [])];
/* "120+35*2" -> 190; only digits and + − × ÷ */
function calc(s) { s = String(s).replace(/,/g, '').replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s/g, '').replace(/[-+*/.]+$/, ''); if (!/^\d*\.?\d+([-+*/]\d*\.?\d+)*$/.test(s)) return NaN;
  const n = s.split(/[-+*/]/).map(Number), o = s.match(/[-+*/]/g) || []; for (let i = 0; i < o.length;) if (o[i] === '*' || o[i] === '/') { n.splice(i, 2, o[i] === '*' ? n[i] * n[i + 1] : n[i] / n[i + 1]); o.splice(i, 1) } else i++; return r2(o.reduce((a, x, i) => x === '+' ? a + n[i + 1] : a - n[i + 1], n[0])) }

function csv(list) {
  const q = v => { v = String(v ?? ''); if (/^[=+@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
  const rows = [['Date', 'Type', 'Category', 'Account', 'To account', 'Person', 'Amount', 'Currency', 'Amount PHP', 'Note', 'With', 'Labels']];
  for (const t of [...list].reverse()) rows.push([t.date, t.type === 'person' || t.type === 'adjust' ? t.type + ' ' + t.dir : t.type, t.cat, acct(t.acct)?.name, acct(t.to)?.name, t.person, t.amt, t.cur || 'PHP', t.php, t.note, t.w, (t.labels || []).join(' | ')]);
  return '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n');
}

/* Past payments of a planned payment: those logged from it, plus older records that match it. Which older records match is chosen by hand (p.past, a list
   of notes), or guessed: for a card, transfers to it; otherwise records of the same kind and category whose note or usual amount is the same. */
const noteKey = t => norm(t.note);
const WEAK = /^(cc|li|the|payment|monthly|contributions?)$/, nameWords = s => norm(s).split(' ').filter(w => w.length > 1 && !WEAK.test(w));
const pastNotes = p => {
  if (p.past) return p.past; const to = p.type === 'transfer' && acct(p.to), g = {}, want = nameWords(p.name), amt = +p.amt || 0;
  for (const t of txs()) if (t.note && t.type === p.type && (p.type === 'transfer' ? t.to === p.to : p.type === 'person' ? t.person === p.person : t.cat === p.cat)) (g[noteKey(t)] = g[noteKey(t)] || []).push(t);
  if (to && isCard(to)) return Object.keys(g);
  const l = Object.entries(g).map(([k, x]) => { const same = amt ? x.filter(t => Math.abs(t.amt - amt) <= amt * .01 + .5).length : 0, hit = want.length ? want.filter(w => k.split(' ').includes(w)).length / want.length : 0; return { k, same, hit, v: hit * 2 + same / x.length + x.filter(t => t.acct === p.acct).length / x.length } })
    .filter(x => x.hit >= .5 && (p.type !== 'person' || x.same) || x.same > 1 && x.v >= .8).sort((a, b) => b.v - a.v);
  return l.filter((x, i) => !i || x.hit === 1 && l[0].hit === 1).map(x => x.k);
};
const planPast = p => cached('past:' + p.id, () => { const k = new Set(pastNotes(p)); return txs().filter(t => t.plan === p.id || t.note && k.has(noteKey(t)) && t.type === p.type && (p.type === 'transfer' ? t.to === p.to : p.type === 'person' ? t.person === p.person : t.type !== 'expense' || p.past || t.cat === p.cat)) });
