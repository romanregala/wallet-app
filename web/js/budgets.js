/* The Budgets page: how the month is going, each budget's own window (what was spent, and earlier months), and the archive.
   An archived budget has `arch`, the day it was put away. It warns no more and leaves every total, and still shows what was spent. */
P.arch = 'M4 5h16v4H4zM6 9v10h12V9M10 13h4';
const budOne = id => budsAll().find(b => b.id === id);
const budEnd = b => b.until || labelOf(b.label)?.to || '';
/* Which days it is about, in words. t: a day in the period shown, for one that resets */
const budWhen = (b, t = b.arch || today()) => {
  if (b.period === 'year') return t.slice(0, 4); if (b.period === 'month') return mName(ym(t));
  const l = labelOf(b.label), a = b.from || l?.from, z = budEnd(b); return a && z ? `${dShort(a)} to ${dShort(z)}` : z ? `Until ${dShort(z)}` : a ? `Since ${dShort(a)}` : 'All dates';
};
const budBar = b => { const o = b.left < 0, p = b.limit > 0 ? Math.max(0, Math.min(100, b.spent / b.limit * 100)) : 0; return `<span class="bdb">${o ? `<i class="a" style="width:${b.limit / b.spent * 100}%"></i><i class="o"></i>` : `<i class="a${p >= 80 ? ' near' : ''}" style="width:${p}%"></i>`}</span>` };
/* Days still to go, today included, and what is left for each of them */
function budPace(b) {
  const z = b.period === 'month' ? onDay(thisMonth(), 31) : b.period === 'year' ? today().slice(0, 4) + '-12-31' : budEnd(b); if (b.arch || budDone(b) || !z || b.left <= 0) return '';
  const a = b.period === 'once' && (b.from || labelOf(b.label)?.from) || '', s = a > today() ? a : today(), n = dayGap(s, z) + 1; return n > 1 ? `About <b class="num">${roundly(b.left / n)}</b> a day for ${s > today() ? 'its' : 'the next'} ${n} days` : 'Today is the last day';
}

/* ---- the page ---- */
const budSeg = n => `<div class="seg pcs" role="group" aria-label="Which budgets">${[['', 'pie', 'In use'], ['old', 'arch', `Archive${n ? ` (${n})` : ''}`]].map(([v, i, t]) => `<button type="button" data-a="budTab" data-v="${v}" ${press((V.bud || '') === v)}>${icon(i)}${t}</button>`).join('')}</div>`;
/* What this month's spending adds up to in no budget at all: [category, amount], largest first */
function budLoose() {
  const on = budOn().map(b => inBudget(b)), o = {};
  for (const t of monthTx(thisMonth())) if (t.type === 'expense' && !on.some(f => f(t))) o[t.cat] = (o[t.cat] || 0) + t.php;
  return Object.entries(o).filter(x => x[1] > .5).sort((a, b) => b[1] - a[1]);
}
function budMonth() { // all monthly budgets together; not shown when two cover the same records, as the sum would count those twice
  const l = budOn().filter(b => b.period === 'month'), sum = k => r2(l.reduce((a, b) => a + b[k], 0)), once = !l.some((b, i) => l.some((c, j) => j > i && budMeet(b, c)));
  const loose = budLoose(), out = loose.reduce((a, x) => a + x[1], 0), b = { period: 'month', limit: sum('limit'), spent: sum('spent'), left: sum('left') }; if (!l.length) return '';
  const ls = out > .5 ? `<button type="button" class="line bdo" data-a="budLoose"><span><span class="t">Not in any budget</span><span class="small mut">${esc(loose.slice(0, 3).map(x => x[0]).join(', '))}${loose.length > 3 ? ` and ${loose.length - 3} more` : ''}</span></span><b class="num">${money(out)}</b><span class="chev flat">${icon('chev')}</span></button>` : '';
  if (!once && !ls) return '';
  return `<div class="panel bdm"><div class="row"><h2>${mName(thisMonth(), { month: 'long' })}</h2><span class="sp"></span><span class="pil">${daysLeft()}</span></div>${once ? `<div class="bdh"><b class="num${b.left < 0 ? ' out' : ''}">${money(Math.abs(b.left))}</b><span class="mut">${b.left < 0 ? 'over' : 'left'} in your monthly budgets</span></div>${budBar(b)}<p class="small">${money(b.spent)} of ${money(b.limit)} spent</p>${budPace(b) ? `<p class="small mut">${budPace(b)}</p>` : ''}` : ''}${ls}</div>`;
}
/* Could one record count in both? A label can sit on any category. */
const budMeet = (b, c) => !(b.label && c.noTrips || c.label && b.noTrips) && !(b.label && c.label && b.label !== c.label) && (!b.cats?.length || !c.cats?.length || b.cats.some(x => c.cats.includes(x)));
function budDoneBox() {
  const l = budgets().filter(budDone); if (!l.length) return '';
  return `<div class="panel bdd" data-fold="bud-done"><div class="row"><h2>Finished</h2><span class="sp"></span>${l.length > 1 ? '<button type="button" class="b s" data-a="budArchAll">Archive all</button>' : `<button type="button" class="b s" data-a="budArch" data-id="${esc(l[0].id)}">Archive</button>`}</div><p class="small mut">${l.length > 1 ? 'These have' : 'This has'} ended. Archive ${l.length > 1 ? 'them' : 'it'} to tidy this page. You can still see what you spent.</p>${l.map(b => budRow(b)).join('')}</div>`;
}
function budPage() {
  const old = budsAll().filter(b => b.arch).sort((a, b) => b.arch.localeCompare(a.arch)), goals = S.goals.filter(x => x.arch).sort((a, b) => b.arch.localeCompare(a.arch)), all = old.length + goals.length, g = [['month', 'This month'], ['year', 'This year'], ['once', 'One-time']];
  if (V.bud === 'old') {
    const ys = [...new Set(old.map(b => b.arch.slice(0, 4)))];
    return `${budSeg(all)}${all ? `<div class="pack">${ys.map(y => `<div class="panel" data-fold="bud-old${y}"><div class="row"><h2>Archived in ${y}</h2></div>${old.filter(b => b.arch.startsWith(y)).map(b => budRow(b)).join('')}</div>`).join('')}${goals.length ? `<div class="panel" data-fold="bud-oldg"><div class="row"><h2>Goals</h2></div>${goals.map(goalRow).join('')}</div>` : ''}</div><p class="small mut">Tap one to see it, or to use it again.</p>` : `<div class="panel"><p class="empty">Nothing here yet. When a trip, budget or goal is done, open it and tap <b>Archive</b>. It moves here with its amounts.</p></div>`}`;
  }
  return `${budSeg(all)}${budMonth()}<div class="row sec"><button class="b p" data-a="budget">Add budget</button><button class="b" data-a="goal">Add goal</button>${hq('budget')}</div><div class="pack">${g.map(([k, n]) => { const l = budOn().filter(b => b.period === k); return l.length ? `<div class="panel" data-fold="bud-${k}"><div class="row"><h2>${n}</h2>${budPill(l.filter(b => b.left < 0).length)}</div>${l.map(b => budRow(b)).join('')}</div>` : '' }).join('') || `<p class="empty" data-fold="bud-none">${S.budgets.length ? 'No budgets in use now.' : 'No budgets yet. A budget can cover several categories, a label, or a trip.'}</p>`}
    ${budDoneBox()}${goalSplits()}<div class="panel" data-fold="bud-goals">${goalList()}</div></div>`;
}
const budLooseSheet = () => { const l = budLoose(); openSheet('Not in any budget', `<p class="mut sec">What you spent in ${esc(mName(thisMonth()))} that no budget counts. Tap one to give it a budget.</p>${l.map(([c, v]) => `<button type="button" class="line" data-a="budget" data-c="${esc(c)}">${catIc(c)}<span><span class="t">${esc(c)}</span></span><b class="num">${money(v)}</b></button>`).join('') || '<p class="empty">Everything is in a budget.</p>'}`, 'budloose', budLooseSheet) };

/* ---- one budget. at: a day in an earlier month or year, when that one is being looked at ---- */
const BUD_SHOW = 8;
function budSheet(id, at, all) {
  const b0 = budOne(id); if (!b0) return closeSheet(); const now = b0.arch || today(), t = at || now, b = at ? { ...b0, ...budSum(b0, t) } : b0, l = budTx(b0, t), once = b.period === 'once', key = d => b.period === 'year' ? d.slice(0, 4) : ym(d), A = `data-id="${esc(id)}"`;
  const back = once ? [] : [5, 4, 3, 2, 1, 0].map(k => b.period === 'year' ? `${now.slice(0, 4) - k}-06-15` : addM(ym(now), -k) + '-15').map(d => ({ d, ...budSum(b0, d) })), from = back.findIndex(x => x.spent > .5), ps = from < 0 ? [] : back.slice(from), top = Math.max(b.limit, ...ps.map(x => x.spent), 1);
  const cats = {}; for (const x of l) cats[x.cat] = (cats[x.cat] || 0) + x.php; const cs = Object.entries(cats).sort((x, y) => y[1] - x[1]), pace = at ? '' : budPace(b), trip = b.label && labelOf(b.label), ended = !b.arch && budDone(b);
  const what = [b.label ? `Everything labeled ${b.label}` : '', b.cats?.length ? b.cats.join(', ') : b.label ? '' : 'All categories', b.noTrips && !b.label ? 'without trips' : ''].filter(Boolean).join(', ');
  openSheet(b.name, `<div class="bds"><span class="small mut">${esc(budWhen(b0, t))}${b.arch ? ` <span class="pil">Archived ${esc(dShort(b.arch))}</span>` : ended ? ' <span class="pil">Finished</span>' : ''}</span>
    <div class="bdh"><b class="num${b.left < 0 ? ' out' : ''}">${money(Math.abs(b.left))}</b><span class="mut">${b.left < 0 ? 'over the limit' : 'left'}</span></div>${budBar(b)}<p class="small"><b class="num">${money(b.spent)}</b> spent of ${money(b.limit)}</p>${pace ? `<p class="small mut">${pace}</p>` : ''}<p class="small mut">${esc(what)}</p></div>
   <div class="pya sec">${b.arch ? `<button type="button" class="b" data-a="budBack" ${A}>${icon('swap')}Use again</button>` : `<button type="button" class="b" data-a="budEdit" ${A}>${icon('pen')}Edit</button><button type="button" class="b${ended ? ' p' : ''}" data-a="budArch" ${A}>${icon('arch')}Archive</button>`}${trip ? `<button type="button" class="b" data-a="trip" data-v="${esc(b.label)}">${icon('trip')}See trip</button>` : ''}${b.arch ? `<button type="button" class="b" data-a="budDel" ${A}>${icon('bin')}Delete</button>` : ''}</div>
   ${ps.length > 1 ? `<div class="panel"><h2>${b.period === 'year' ? 'Year by year' : 'Month by month'}</h2><div class="bdy" style="--l:${b.limit / top * 100}%">${ps.map(x => `<button type="button" data-a="budAt" ${A} data-v="${x.d}" ${press(key(x.d) === key(t))} aria-label="${esc(budWhen(b0, x.d))}, ${money(x.spent)}"><span><i class="${x.left < 0 ? 'o' : ''}" style="height:${Math.max(0, x.spent) / top * 100}%"></i></span>${b.period === 'year' ? x.d.slice(0, 4) : mName(ym(x.d), { month: 'short' })}</button>`).join('')}</div><p class="small mut">Tap one to see it. The line is the limit you have set now.</p></div>` : ''}
   ${cs.length > 1 ? `<div class="panel"><h2>Where it went</h2>${cs.slice(0, 6).map(([c, v]) => `<div class="item"><span class="row">${catIc(c)}<span style="flex:1"><span class="row"><b>${esc(c)}</b><span class="sp"></span><b class="num">${money(v)}</b></span><div class="meter"><i class="blue" style="width:${Math.max(0, v / cs[0][1] * 100)}%"></i></div></span></span></div>`).join('')}${cs.length > 6 ? `<p class="small mut">And ${nOf(cs.length - 6, 'smaller category', 'smaller categories')}, ${money(cs.slice(6).reduce((a, x) => a + x[1], 0))}.</p>` : ''}</div>` : ''}
   ${l.length ? `<h3>${nOf(l.length, 'record')}</h3>${(all ? l : l.slice(0, BUD_SHOW)).map(x => txRow(x, true)).join('')}${!all && l.length > BUD_SHOW ? `<button type="button" class="b" style="width:100%;margin-top:14px" data-a="budAll" ${A} data-v="${esc(at || '')}">Show all ${l.length}</button>` : ''}` : '<p class="empty">Nothing spent here yet.</p>'}`, 'bud:' + id, () => budSheet(id, at, all));
}
/* ids put away together; each is looked up again for Undo, as a sync may have replaced the settings meanwhile */
function budArch(ids) {
  const l = ids.map(i => byId('budgets', i)).filter(b => b && !b.arch); if (!l.length) return; for (const b of l) b.arch = today(); saveS(); closeSheet();
  toast(l.length > 1 ? `${l.length} budgets archived` : `${l[0].name} is in the archive`, () => { for (const i of ids) { const b = byId('budgets', i); if (b) delete b.arch } saveS() });
}
function budBack(id) {
  const b = byId('budgets', id), was = b?.arch; if (!was) return; delete b.arch; V.bud = ''; saveS(); closeSheet();
  toast(`${b.name} is in use again`, () => { const x = byId('budgets', id); if (x) x.arch = was; saveS() });
}
Object.assign(ACT, {
  budget: d => d.id ? budSheet(d.id) : budgetForm(null, d.c), budEdit: d => budgetForm(byId('budgets', d.id)), budTab: d => { V.bud = d.v; render() }, budLoose: budLooseSheet,
  budAt: d => budSheet(d.id, d.v), budAll: d => budSheet(d.id, d.v || undefined, true), budArch: d => budArch([d.id]), budArchAll: () => budArch(budgets().filter(budDone).map(b => b.id)), budBack: d => budBack(d.id), budDel: d => drop('budgets', d.id)(),
});
