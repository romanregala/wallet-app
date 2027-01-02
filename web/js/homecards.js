/* Two boxes on Home: this month's money in and out, and the budgets that need watching most. budRow is a budget's row everywhere. */
const daysLeft = () => { const m = thisMonth(), n = dayGap(today(), addM(m, 1) + '-01') - 1; return n < 1 ? 'Last day' : `${n} day${n > 1 ? 's' : ''} left` };
const cardHead = (t, pill, go, txt) => `<div class="row"><h2>${t}</h2>${pill ? `<span class="pil">${pill}</span>` : ''}<span class="sp"></span><button class="lnk" data-go="${go}">${txt}</button></div>`;
function monthCard(a) { // a: only this account (or these), when one is selected
  const m = thisMonth(), pm = addM(m, -1), of = k => a ? stat(byMonth()[k] || []).filter(t => a.ids ? a.ids.has(t.acct) : t.acct === a.id) : monthTx(k);
  const f = flow(of(m)), p = flow(of(pm).filter(t => t.date <= pm + today().slice(7))), top = Math.max(f.i, f.o), d = f.o - p.o, last = dstr(new Date(+m.slice(0, 4), m.slice(5) - 1, 0)), same = pm + today().slice(7), by = fdate(same > last ? last : same, { month: 'short', day: 'numeric' });
  const bar = (n, v, c) => `<div class="mcr"><span class="row"><span class="mut">${n}</span><span class="sp"></span><b class="num">${money(v)}</b></span><div class="mcb"><i style="width:${top > 0 ? Math.max(0, v / top * 100) : 0}%;background:var(${c})"></i></div></div>`;
  const cmp = p.o > .5 ? Math.abs(d) < .5 ? `You spent the same as by ${by}` : `You spent ${money(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than by ${by}` : '', bad = f.net < -.5;
  return `${cardHead(mName(m, { month: 'long' }) + (a ? ', ' + esc(a.name) : ''), a ? '' : daysLeft(), 'reports', 'Report')}${bar('Money in', f.i, '--green')}${bar('Money out', f.o, '--red')}
    ${a ? cmp ? `<p class="small mut num" style="margin:14px 0 0">${cmp}</p>` : '' : top > 0 || cmp ? `<div class="mcn${bad ? '' : ' good'}"><span class="shi">${icon(bad ? 'warn' : 'check')}</span><span><b class="num">${bad ? money(-f.net) + ' more out than in' : money(Math.max(f.net, 0)) + ' left so far'}</b>${cmp ? `<small class="num">${cmp}</small>` : ''}</span></div>` : ''}`;
}
const budPill = n => `<span class="pil">${n ? n + ' over' : 'All within limit'}</span>`;
function budRow(b, home) { // home: says when it resets; elsewhere: what was spent
  const o = b.left < 0, p = b.limit > 0 ? Math.max(0, b.spent / b.limit * 100) : o ? 999 : 0, at = o ? b.limit > 0 ? b.limit / b.spent * 100 : 0 : 100, sub = !home ? money(b.spent) + ' spent' : b.period === 'year' ? 'This year' : b.period === 'once' ? budEnd(b) ? `Until ${dShort(budEnd(b))}` : 'The whole trip' : 'This month';
  return `<button class="item bdc" data-a="budget" data-id="${esc(b.id)}">${b.cats?.length ? catIc(b.cats[0]) : `<span class="ic" style="--c:#a8481f">${icon('pie')}</span>`}<span class="bdt"><span class="row"><b>${esc(b.name)}</b><span class="sp"></span><b class="num${o ? ' out' : ''}">${o ? money(-b.left) + ' over' : money(b.left) + ' left'}</b></span><span class="row small mut"><span class="num">${esc(sub)}</span><span class="sp"></span><span class="num">${b.limit > 0 ? Math.round(p) + '% ' + (o ? 'of limit' : 'used') : ''}</span></span></span>
    <span class="bdb">${o ? `<i class="a" style="width:${at}%"></i><i class="o"></i>` : `<i class="a${p >= 80 ? ' near' : ''}" style="width:${p}%"></i>`}</span><span class="bdl num"><span style="${b.arch ? 'right:0' : at < 45 ? `left:${at}` : `right:${100 - at}`}%">Limit ${money(b.limit)}</span>${b.arch ? `<span style="left:0">${esc(budWhen(b))}</span>` : b.noTrips && !b.label ? `<span style="${at < 65 ? 'right' : 'left'}:0">Without trips</span>` : ''}</span></button>`;
}
function budCard() {
  const all = budOn().sort((x, y) => y.spent / y.limit - x.spent / x.limit), l = all.slice(0, 3), rest = all.slice(3), over = all.filter(b => b.left < 0).length, ro = rest.filter(b => b.left < 0).length, rk = rest.length - ro;
  if (!all.length) return '';
  return `${cardHead('Budgets', over ? `${over} over` : 'All within limit', 'budgets', 'See all')}${l.map(b => budRow(b, true)).join('')}${rest.length ? `<p class="bdf">${icon(ro ? 'warn' : 'check')}<b>${[ro && `${ro} more over`, rk && `${rk} other${rk > 1 ? 's' : ''} within ${rk > 1 ? 'their limits' : 'its limit'}`].filter(Boolean).join(', ')}</b></p>` : ''}`;
}
