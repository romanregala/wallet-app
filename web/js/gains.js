/* Interest and dividends earned so far, and what today's balances could still earn.
   So far: every income record in the interest category. Changes in market value are never part of it.
   Forecast: each account keeps its balance and its rate: the one typed in, the one its records agree on, or what the last 12 months came to.
   Investments count only with a typed rate or recorded dividends, because their price can't be foreseen. S.noGains hides it from Reports. */
let GN = { y: 1, add: 0 };
const gainRecs = () => cached('gainrecs', () => txs().filter(t => t.type === 'income' && INTCAT.test(t.cat || '')));
const gainSum = l => r2(l.reduce((s, t) => s + t.php, 0));
const gainTxt = n => money(Math.round(n)).replace(/\.00$/, '');
const gainMark = v => [500, 1e3, 2500, 5e3, 7500, 1e4, 15e3, 2e4, 25e3, 3e4, 35e3, 4e4, 45e3, 5e4, 6e4, 75e3, 1e5].find(x => x > v) || (Math.floor(v / 5e4) + 1) * 5e4;
const gainRate = a => cached('gainrate' + a.id, () => { // { r: percent a year, how }
  if (+a.earn?.rate) return { r: +a.earn.rate, how: 'you set it' }; const val = earnOf(a).k === 'val', m = val ? 0 : earnRate(a); if (m) return { r: m, how: 'from your records' };
  const from = onDay(addM(thisMonth(), -12), +today().slice(8)), l = gainRecs().filter(t => t.acct === a.id && t.date > from && (!val || /dividend/i.test(t.note || ''))); if (!l.length) return null;
  const b = val ? balances()[a.id] : dayBal(a.id, from, today()), r = b > 100 ? l.reduce((s, t) => s + t.amt, 0) / b * 100 : 0; return r > 0 && r < 15 ? { r: Math.round(r * 100) / 100, how: val ? 'dividends of the last 12 months' : 'last 12 months' } : null;
});
const gainAccts = () => live().filter(a => !isCard(a) && a.kind !== 'Cash' && balances()[a.id] > 0 && (earnOf(a).k !== 'off' || a.earn?.rate));
function gainPlan(years, add) { // interest from each account over the years, added to the balance every month; what is put in goes to the account that earns the most
  const l = gainAccts().map(a => ({ a, rate: gainRate(a), start: balPhp(a) })).filter(x => x.rate), to = [...l].filter(x => earnOf(x.a).k !== 'val').sort((x, y) => y.start * y.rate.r - x.start * x.rate.r)[0]; let put = 0;
  for (const x of l) { let b = x.start; x.got = 0; for (let m = 0; m < years * 12; m++) { const i = b * x.rate.r / 1200; x.got += i; b += i; if (x === to) { b += add; put += add } } x.got = r2(x.got) }
  return { l: l.sort((x, y) => y.got - x.got), to, put, got: r2(l.reduce((s, x) => s + x.got, 0)), start: r2(l.reduce((s, x) => s + x.start, 0)) };
}
function gainFun(v) { // the same money as something the person already pays for
  const p = plans().filter(p => p.type === 'expense' && p.cat === 'Subscriptions' && p.unit !== 'y' && (+p.every || 1) === 1 && p.php > 100 && v / p.php >= 2).sort((a, b) => b.php - a.php); if (!p.length) return '';
  const x = p[Math.floor(p.length / 2)], n = Math.floor(v / x.php); return `Enough for <b>${n} months</b> of ${esc(x.name)}.`;
}
function gainYears() {
  const o = sumBy(gainRecs(), t => t.date.slice(0, 4)), first = Math.max(+today().slice(0, 4) - 5, +Object.keys(o).sort()[0]), ys = []; for (let y = first; y <= +today().slice(0, 4); y++) ys.push([y, r2(o[y] || 0)]); const mx = Math.max(1, ...ys.map(x => x[1]));
  return ys.length < 2 ? '' : `<div class="gny" role="img" aria-label="Earned each year: ${ys.map(([y, v]) => `${y}, ${money(v)}`).join('; ')}">${ys.map(([y, v]) => `<span><b class="num">${woNum(v >= 1000 ? Math.round(v / 100) * 100 : Math.round(v))}</b><i style="height:${Math.max(3, v / mx * 84)}px"></i><small>${y}</small></span>`).join('')}</div>`;
}
const gainAhead = () => { const p = gainPlan(GN.y, GN.add); return !p.l.length ? '<p class="note">Set a percent for an account below to see this.</p>' : `<div class="gnf"><span class="small mut">In ${GN.y === 1 ? 'a year' : GN.y + ' years'}, you could earn about</span><b class="num">+${gainTxt(p.got)}</b><span class="small mut num">${gainTxt(p.start)}${p.put ? ` and ${gainTxt(p.put)} you add` : ''} would become ${gainTxt(p.start + p.put + p.got)}</span></div>
   ${p.to ? `<span class="lb">If you also add each month</span><div class="chips sec">${[0, 1000, 5000, 10000].map(n => `<button type="button" class="chip" data-a="gainSet" data-n="${n}" ${press(GN.add === n)}>${n ? '₱' + n.toLocaleString() : 'Nothing'}</button>`).join('')}</div>${GN.add ? `<p class="small mut">Added to ${esc(p.to.a.name)}, at the same rate.</p>` : ''}` : ''}
   <div class="panel gnl">${p.l.map(x => `<button type="button" class="line" data-a="earnSet" data-id="${esc(x.a.id)}">${acctIc(x.a)}<span><span class="t">${esc(x.a.name)}</span><span class="small mut">${x.rate.r}% a year, ${x.rate.how}</span></span><b class="num">+${gainTxt(x.got)}</b></button>`).join('')}</div>` };
function gainSheet() {
  const l = gainRecs(), v = gainSum(l), nx = gainMark(v), pv = [0, ...[500, 1e3, 2500, 5e3, 7500, 1e4, 15e3, 2e4, 25e3, 3e4, 35e3, 4e4, 45e3, 5e4, 6e4, 75e3, 1e5].filter(x => x <= v)].pop(), fun = gainFun(v), by = Object.entries(sumBy(l, t => t.acct)).sort((a, b) => b[1] - a[1]), none = gainAccts().filter(a => !gainRate(a));
  openSheet('Interest earned', `<div class="gnh"><span>Earned so far</span><b class="num">${money(v)}</b>${l.length ? `<span class="small">since ${mName(l[l.length - 1].date.slice(0, 7))}</span><div class="gnm"><i style="width:${Math.max(4, (v - pv) / (nx - pv) * 100)}%"></i></div><span class="small">${hidden() ? '' : `<b class="num">${money(r2(nx - v))}</b> to go until ${gainTxt(nx)}`}</span>` : '<span class="small">Your first interest will show up here.</span>'}</div>
   ${fun && !hidden() ? `<p class="gnj">${icon('star')}<span>${fun}</span></p>` : ''}${gainYears()}
   <h3>What it could earn next</h3><div class="seg" role="group" aria-label="How far ahead">${[1, 3, 5, 10].map(y => `<button type="button" data-a="gainSet" data-y="${y}" ${press(GN.y === y)}>${y} year${y > 1 ? 's' : ''}</button>`).join('')}</div><div id="gnA">${gainAhead()}</div>
   ${none.length ? `<p class="small mut">Not counted, no steady rate yet: ${none.map(a => `<button type="button" class="lnk" data-a="earnSet" data-id="${esc(a.id)}">${esc(a.name)}</button>`).join(' ')}</p>` : ''}
   <details class="wl gnd"><summary><span><b>Earned so far, by account</b></span><span class="chev">${icon('chev')}</span></summary>${by.map(([id, n]) => `<div class="row"><span>${esc(acct(id)?.name || 'Other')}</span><span class="sp"></span><span class="num">${money(n)}</span></div>`).join('')}</details>
   <label class="ck sw"><input type="checkbox" role="switch" id="gnS"${S.noGains ? '' : ' checked'}><span>Show in Reports<br><span class="small mut">When off, open it from Interest and values in Accounts</span></span></label>
   <p class="small mut" style="margin-top:14px">An estimate, not a promise: it assumes today’s balances stay put and the rates don’t change. Market ups and downs aren’t counted.</p>`, 'gains', gainSheet);
}
function gainBox() { // the line in Reports
  const l = gainRecs(); if (S.noGains || !l.length) return ''; const v = gainSum(l), p = gainPlan(1, 0).got;
  return `<button type="button" class="panel wob gnb" data-a="gains"><span class="gni">${icon('star')}</span><span class="wo1"><b>Interest earned so far</b><span class="big num">${money(v)}</span>${p ? `<span class="small mut">About <b class="num in">${gainTxt(p)}</b> more in the next year</span>` : ''}</span><span class="chev">${icon('chev')}</span></button>`;
}
const gainLine = () => gainRecs().length ? `<button type="button" class="line gnk" data-a="gains"><span class="ic" style="--c:#007a44">${icon('star')}</span><span><span class="t">Earned so far</span><span class="small mut">See what it could earn next</span></span><b class="num in">${money(gainSum(gainRecs()))}</b></button>` : '';
Object.assign(ACT, { gains: () => { GN = { y: 1, add: 0 }; gainSheet() }, gainSet: d => { if (d.y) GN.y = +d.y; if (d.n) GN.add = +d.n; const y = $('#box').scrollTop; gainSheet(); $('#box').scrollTop = y } });
document.addEventListener('change', e => { if (e.target.id === 'gnS') { if (e.target.checked) delete S.noGains; else S.noGains = 1; ver++; saveS(); if (tab === 'reports') render() } });
