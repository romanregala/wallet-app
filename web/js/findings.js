/* What stands out in a month, worked out from the records on this device: no request to Claude.
   `usual` is the middle value of the six months before, so one odd month doesn't change it. */
const middle = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return !n ? 0 : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 };
const total = l => l.reduce((a, t) => a + t.php, 0);
const spentIn = m => monthTx(m).filter(t => t.type === 'expense');
const roundly = n => money(Math.round(n)).replace(/\.00$/, '');
const isPay = t => t.type === 'income' && /salary/i.test(t.cat || '');
const BILLS = /housing|rent|loan|insurance|electric|water|internet|subscription|tax|home|health/i;

/* Paydays: the usual day in each half of the month, from the last six months of salary records */
const payDays = () => cached('payd', () => {
  const lim = addM(thisMonth(), -6), d = txs().filter(t => isPay(t) && t.date >= lim).map(t => +t.date.slice(8)), a = d.filter(x => x > 5 && x <= 20), b = d.filter(x => x > 20);
  return [a, b].filter(l => l.length >= 3).map(l => Math.round(middle(l)));
});
/* what one payday usually brings, from the last six salaries */
const usualPay = () => Math.round(middle(txs().filter(isPay).slice(0, 6).map(t => t.php)));
function nextPay() { // {date, guess}
  if (S.payday && S.payday >= today()) return { date: S.payday, guess: false };
  const days = payDays(); if (!days.length) return null; const last = txs().find(isPay)?.date || '';
  for (let k = 0; k < 3; k++) for (const d of days) { const x = onDay(addM(thisMonth(), k), d); if (x >= today() && (!last || dayGap(last, x) > 7)) return { date: x, guess: true } }
  return null;
}
/* money set aside for things not bought yet (the Shopping page, buy.js) */
const buyAside = () => r2((S.buyL || []).reduce((a, l) => a + l.items.reduce((b, x) => b + (x.on ? 0 : +x.set || 0), 0), 0));
/* Safe to spend: cash and banks that count in net, less card debt, money held for others, what is due before payday and what is set aside in Shopping */
const safe = () => cached('safe', () => {
  const pay = nextPay(); if (!pay) return null; const w = worth(), days = Math.max(1, dayGap(today(), pay.date)), ours = id => { const a = acct(id); return !!a && !a.archived && !noNet(a) };
  const bills = due(days).filter(p => p.date < pay.date || p.date <= today()).filter(p => p.php > 0 && !planIn(p) && ours(p.acct) && !(p.type === 'transfer' && (ours(p.to) && acct(p.to).kind !== 'Savings' || isCard(acct(p.to) || {}))));
  const sum = bills.reduce((a, p) => a + p.php, 0), later = r2(counted().filter(isCard).reduce((a, x) => a + (cardInfo(x).later || 0) * rate(x.cur), 0)), aside = buyAside(), left = r2(w.day + w.card + later - w.held.sum - sum - aside);
  return { ...pay, later, days, bills, sum, aside, left, day: Math.max(0, left / days), w };
});

const findings = m => cached('find' + m, () => {
  const now = m === thisMonth(), dd = now ? today().slice(8) : '31', upTo = l => l.filter(t => t.date.slice(8) <= dd), mine = spentIn(m), out = [];
  const back = [1, 2, 3, 4, 5, 6].map(k => addM(m, -k)).filter(x => byMonth()[x]), full = back.map(spentIn), part = full.map(upTo), when = now ? ' by this date' : '', name = mName(m, { month: 'long' });
  if (back.length < 3) return out;
  const cats = [...new Set([...mine, ...full.flat()].map(t => t.cat))], daily = new Set(cats.filter(c => middle(full.map(l => l.filter(t => t.cat === c).length)) >= 6));
  // a category far from usual
  const gap = cats.map(c => { const l = mine.filter(t => t.cat === c), v = total(l), u = middle(part.map(p => total(p.filter(t => t.cat === c)))); return { c, l, v, u, d: v - u } }).filter(x => x.u > 0);
  const up = gap.filter(x => x.d >= 1000 && x.d >= x.u * .25).sort((a, b) => b.d - a.d)[0], low = gap.filter(x => daily.has(x.c) && -x.d >= 1000 && -x.d >= x.u * .25).sort((a, b) => a.d - b.d)[0];
  const pair = x => ({ pair: [[now ? 'So far' : name, x.v], ['Usual', x.u]] });
  if (up) out.push({ k: 'up', tone: 'bad', cat: up.c, t: `${up.c} is ${roundly(up.d)} above usual`, x: `${roundly(up.v)} so far, and you usually spend ${roundly(up.u)}${when}.`.replace(' so far', now ? ' so far' : ''), l: up.l, ...pair(up), w: up.d });
  // new this month: large and rarely there before
  const fresh1 = cats.map(c => ({ c, l: mine.filter(t => t.cat === c), n: full.filter(l => l.some(t => t.cat === c)).length })).map(x => ({ ...x, v: total(x.l) })).filter(x => x.n <= 1 && x.v >= 3000 && x.c !== up?.c).sort((a, b) => b.v - a.v)[0];
  if (fresh1) out.push({ k: 'new', tone: 'info', cat: fresh1.c, t: `${fresh1.c} is new: ${roundly(fresh1.v)}`, x: `You ${fresh1.n ? 'rarely had' : 'had no'} ${fresh1.c.toLowerCase()} in the six months before.`, l: fresh1.l, w: fresh1.v * .6 });
  // a bill higher than it normally is
  const past = {}; for (const t of full.flat()) if (BILLS.test(t.cat) && t.note) (past[noteKey(t)] = past[noteKey(t)] || []).push(t);
  const steadyBill = l => { const u = middle(l.map(x => x.php)); return l.length >= 3 && l.filter(x => Math.abs(x.php - u) <= u * .3).length >= l.length * .6 };
  const odd = mine.filter(t => BILLS.test(t.cat) && !daily.has(t.cat) && t.note && steadyBill(past[noteKey(t)] || [])).map(t => ({ t, u: middle(past[noteKey(t)].map(x => x.php)) })).filter(x => x.t.php > x.u * 1.3 && x.t.php - x.u >= 150).sort((a, b) => b.t.php - b.u - a.t.php + a.u)[0];
  if (odd) out.push({ k: 'bill', tone: 'bad', cat: odd.t.cat, t: `${odd.t.note} was higher than normal`, x: `${roundly(odd.t.php)} this time. It’s usually about ${roundly(odd.u)}.`, l: [odd.t, ...past[noteKey(odd.t)]], pair: [['This time', odd.t.php], ['Usual', odd.u]], w: (odd.t.php - odd.u) * 2 });
  // the same record twice
  const seen = {}, dup = []; for (const t of mine) { const k = [t.date, t.php, t.cat, t.note, t.acct].join('|'); if (t.php >= 100 && seen[k]) dup.push(seen[k], t); seen[k] = t }
  if (dup.length) out.push({ k: 'dup', tone: 'warn', t: dup.length > 2 ? `${dup.length / 2} records may be entered twice` : `${dup[0].note || dup[0].cat} may be entered twice`, x: `Same day, amount and account${dup.length > 2 ? '' : `: ${roundly(dup[0].php)} on ${fdate(dup[0].date, { month: 'short', day: 'numeric' })}`}.`, l: [...new Set(dup)], w: 1e5 });
  // salary not recorded
  if (now) for (const d of payDays()) for (const x of [onDay(m, d), onDay(addM(m, -1), d)]) if (dayGap(x, today()) > 5 && dayGap(x, today()) < 35 && !txs().some(t => isPay(t) && Math.abs(dayGap(t.date, x)) <= 7) && !out.some(o => o.k === 'pay')) out.push({ k: 'pay', tone: 'warn', t: `No salary recorded around ${fdate(x, { month: 'long', day: 'numeric' })}`, x: `About ${roundly(usualPay())} usually comes ${payDays().length > 1 ? 'twice' : 'once'} a month. If it arrived, add it so your balances and reports are right.`, l: txs().filter(isPay).slice(0, 6), w: 2e5 });
  // patterns over three months
  const w3 = [m, addM(m, -1), addM(m, -2)].flatMap(spentIn).filter(t => daily.has(t.cat)), from = addM(m, -2) + '-01', to = now ? today() : onDay(m, 31), n = dayGap(from, to) + 1;
  const wd = Array(7).fill(0), wn = Array(7).fill(0); for (let i = 0; i < n; i++) wn[new Date(+new Date(from + 'T12:00') + i * 864e5).getDay()]++;
  const byDay = {}; for (const t of w3) byDay[t.date] = (byDay[t.date] || 0) + t.php; const cap = middle(Object.values(byDay)) * 6; for (const [d, v] of Object.entries(byDay)) wd[new Date(d + 'T12:00').getDay()] += Math.min(v, cap); // one party doesn't make a pattern
  const avg = wd.map((v, i) => v / wn[i]), hi = avg.indexOf(Math.max(...avg)), rest = avg.filter((_, i) => i !== hi).reduce((a, b) => a + b, 0) / 6, DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  if (w3.length > 40 && avg[hi] > rest * 1.35) out.push({ k: 'day', tone: 'info', t: `${DAY[hi]} is your costliest day`, x: `About ${roundly(avg[hi])} on everyday things, against ${roundly(rest)} on other days, over three months.`, l: w3.filter(t => new Date(t.date + 'T12:00').getDay() === hi), bars: [1, 2, 3, 4, 5, 6, 0].map(i => [DAY[i][0], avg[i], i === hi]), w: (avg[hi] - rest) * 4 });
  const pays = txs().filter(t => isPay(t) && t.date >= from && t.date <= to).map(t => t.date), soonAfter = d => pays.some(p => dayGap(p, d) >= 0 && dayGap(p, d) < 4);
  let a = 0, an = 0, b = 0, bn = 0; for (let i = 0; i < n; i++) { const d = dstr(new Date(+new Date(from + 'T12:00') + i * 864e5)), v = Math.min(byDay[d] || 0, cap); if (soonAfter(d)) { a += v; an++ } else { b += v; bn++ } }
  if (an >= 12 && a / an > b / bn * 1.3) out.push({ k: 'after', tone: 'info', t: 'You spend more right after payday', x: `About ${roundly(a / an)} a day in the first four days, then ${roundly(b / bn)}.`, l: w3.filter(t => soonAfter(t.date)), pair: [['After payday', a / an], ['Other days', b / bn]], w: (a / an - b / bn) * 8 });
  // slowly rising
  const six = [...back].slice(0, 6).reverse(), rise = [...daily].map(c => { const v = six.map(x => total(spentIn(x).filter(t => t.cat === c))), o = middle(v.slice(0, 3)), e = middle(v.slice(3)); return { c, v, o, e } }).filter(x => six.length === 6 && x.o > 500 && x.e > x.o * 1.25 && x.e - x.o > 500 && Math.min(...x.v.slice(3)) > x.o * 1.1).sort((p, q) => q.e - q.o - p.e + p.o)[0];
  if (rise && rise.c !== up?.c) out.push({ k: 'rise', tone: 'warn', cat: rise.c, t: `${rise.c} is creeping up`, x: `From about ${roundly(rise.o)} to ${roundly(rise.e)} a month since ${mName(six[0], { month: 'long' })}.`, l: six.flatMap(x => spentIn(x)).filter(t => t.cat === rise.c), bars: six.map((x, i) => [mName(x, { month: 'narrow' }), rise.v[i], i > 2]), w: rise.e - rise.o });
  const small = mine.filter(t => daily.has(t.cat) && t.php > 0 && t.php < 200); if (small.length >= 15 && total(small) >= 1000) out.push({ k: 'small', tone: 'info', t: `${small.length} small buys added up to ${roundly(total(small))}`, x: 'Everyday purchases under ₱200 each.', l: small, w: total(small) * .4 });
  if (low) out.push({ k: 'low', tone: 'good', cat: low.c, t: `${low.c} is ${roundly(-low.d)} below usual`, x: `${roundly(low.v)}${now ? ' so far' : ''}, and you usually spend ${roundly(low.u)}${when}.`, l: low.l, ...pair(low), w: -low.d * .7 });
  return out.sort((p, q) => q.w - p.w);
});

/* A small picture beside the words: two bars to compare, or a row of columns with one that stands out */
const findPic = f => f.pair ? `<span class="fpair">${f.pair.map(([n, v], i) => `<span class="fl">${esc(n)}</span><span class="fbar"><i class="${i ? '' : 'on'}" style="width:${Math.max(2, v / Math.max(...f.pair.map(x => x[1]), 1) * 100)}%"></i></span><span class="num">${short(v)}</span>`).join('')}</span>`
  : f.bars ? `<span class="fcols">${f.bars.map(([n, v, on]) => `<span><i class="${on ? 'on' : ''}" style="height:${Math.max(3, v / Math.max(...f.bars.map(x => x[1]), 1) * 34)}px"></i>${esc(n)}</span>`).join('')}</span>` : '';
const TONES = { bad: ['up', 'var(--redt)'], warn: ['warn', 'var(--ambert)'], good: ['down', 'var(--greent)'], info: ['spark', 'var(--bluet)'] };
const findCard = (f, i, m) => `<button class="find1" data-a="finding" data-m="${m}" data-i="${i}"><span class="fic" style="--c:${TONES[f.tone][1]}">${icon(TONES[f.tone][0])}</span><span class="fx"><b>${esc(f.t)}</b><span class="small mut">${esc(f.x)}</span>${findPic(f)}</span><span class="chev">${icon('chev')}</span></button>`;
function findSheet(m, i) {
  const f = findings(m)[i]; if (!f) return; const l = [...f.l].sort((a, b) => b.php - a.php), top = l.slice(0, 40);
  openSheet(f.t, `<p class="mut">${esc(f.x)}</p>${findPic(f)}${f.k === 'day' || f.k === 'after' ? '<p class="small mut" style="margin-top:10px">Very large days are toned down here, so one trip or party doesn’t make a pattern.</p>' : ''}${l.length ? `<h3 style="margin-top:16px">${f.k === 'pay' ? 'Salaries you recorded' : `${l.length} record${l.length > 1 ? 's' : ''} behind this`}</h3>${(f.k === 'pay' ? f.l : top).map(t => txRow(t, true)).join('')}${l.length > 40 ? '<p class="small mut">The 40 largest are shown.</p>' : ''}` : ''}`, 'find', () => findSheet(m, i));
}
function findBox(m) {
  const l = findings(m).slice(0, 5); return `<section><h2 class="fh">What stands out${hq('findings')}</h2><div class="finds">${l.map((f, i) => findCard(f, i, m)).join('') || '<p class="empty">Nothing unusual here. More shows up once there are a few months of records.</p>'}</div></section>`;
}
const payTxt = (s, o = { month: 'short', day: 'numeric' }) => esc(fdate(s.date, o));
function safeBox() {
  const s = safe(); if (!s) return ''; const now = s.date === today(), low = s.left < 0;
  return `<button class="panel safe" data-a="safe"><span class="sx"><b>Safe to spend</b><span class="small mut">${now ? 'Payday is expected today' : `until payday ${payTxt(s).replace(" ", "\u00a0")}`}</span></span><span class="sd"><b class="num${low ? ' out' : ''}">${low ? money(-s.left) + ' short' : money(s.left)}</b>${now || low ? '' : `<span class="small mut num">about ${roundly(s.day)} a day</span>`}</span><span class="chev">${icon('chev')}</span></button>`;
}
function safeSheet() {
  const s = safe(); if (!s) return; const w = s.w, row = (n, v, c = '') => `<div class="wl top"><span><b>${n}</b></span><b class="num ${c}">${money(v)}</b></div>`;
  openSheet('Safe to spend', `<div class="panel net"><span class="big num${s.left < 0 ? ' out' : ''}">${money(s.left)}</span><span class="gross">${s.date === today() ? 'Payday is expected today' : `${s.days} day${s.days > 1 ? 's' : ''} until payday, about ${roundly(s.day)} a day`}</span></div>
   ${row('Cash and banks in net', w.day)}${w.card < 0 ? row(s.later ? 'Card debt, without later installments' : 'Card debt', r2(w.card + s.later), 'out') : ''}${w.held.sum ? row('Held for others', -w.held.sum, 'out') : ''}${row(`Due before payday (${s.bills.length})`, -s.sum, s.sum ? 'out' : '')}${s.aside ? row('Set aside for things to buy', -s.aside, 'out') : ''}
   <p class="small mut" style="margin:10px 0 14px">Savings and accounts left out of net aren’t counted. Card payments aren’t taken off twice.</p>
   <div class="wl top"><span><b>Next payday</b><span class="small mut">${usualPay() ? `Usually ${roundly(usualPay())}. ` : ''}${s.guess ? 'Date guessed from past salaries' : 'Date set by you'}</span></span><button type="button" class="b ib" data-a="payday">${icon('cal')}${payTxt(s, { weekday: 'short', month: 'short', day: 'numeric' })}</button></div>
   ${s.bills.length ? `<h3 style="margin-top:16px">Due before payday</h3>${s.bills.map(payRow).join('')}` : ''}`, 'safe', safeSheet);
}
/* "More details" stays open or closed as it was left, also after changing the month or coming back from a record */
addEventListener('toggle', e => { const d = e.target; if (d.matches?.('.more1') && (V.rep || '').length !== 4 && !!local.get('pl2-repmore') !== d.open) local.set('pl2-repmore', d.open) }, true);
