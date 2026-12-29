/* Trips and projects: everything that carries one label, added up in one place. A trip is a label, with dates if they are known. */

const dShort = d => fdate(d, { month: 'short', day: 'numeric', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });
const labelOf = n => S.labels.find(l => l.name === n);
const allTrips = () => cached('trips', () => {
  const m = {};
  for (const t of stat(txs())) if (t.type === 'expense') for (const n of t.labels || []) {
    const o = m[n] = m[n] || { name: n, total: 0, n: 0, first: t.date, last: t.date, cats: {}, months: {}, list: [] };
    o.total += t.php; o.n++; if (t.date < o.first) o.first = t.date; if (t.date > o.last) o.last = t.date;
    o.cats[t.cat] = (o.cats[t.cat] || 0) + t.php; o.months[ym(t.date)] = (o.months[ym(t.date)] || 0) + t.php; o.list.push(t);
  }
  return m;
});
/* With dates, spending on the trip is kept apart from what was paid before or after it, such as flights. */
function tripInfo(name) {
  const o = allTrips()[name] || { name, total: 0, n: 0, first: '', last: '', cats: {}, months: {}, list: [] }, l = labelOf(name) || {}, r = { ...o, from: l.from || '', to: l.to || '' };
  if (r.from) {
    const end = r.to && r.to < today() ? r.to : today(); r.days = r.from > today() ? 0 : dayGap(r.from, end) + 1;
    r.during = o.list.filter(t => t.date >= r.from && t.date <= (r.to || '9999')).reduce((a, t) => a + t.php, 0); r.around = o.total - r.during;
  }
  return r;
}
const tripWhen = t => t.from ? dShort(t.from) + (t.to ? ' to ' + dShort(t.to) : t.from > today() ? '' : ' until now') : !t.n ? 'No spending yet' : ym(t.first) === ym(t.last) ? mName(ym(t.first)) : `${mName(ym(t.first), { month: 'short', year: 'numeric' })} to ${mName(ym(t.last), { month: 'short', year: 'numeric' })}`;
const tripList = () => S.labels.map(l => tripInfo(l.name)).filter(t => t.n || t.from).sort((a, b) => (b.name === S.trip) - (a.name === S.trip) || (b.to || b.last || b.from).localeCompare(a.to || a.last || a.from));
const tripTile = t => `<button class="tile" style="--c:${esc(labColor(t.name))}" data-a="trip" data-v="${esc(t.name)}"><span class="tn"><i class="dot"></i><span>${esc(t.name)}</span></span><b class="num">${money(t.total)}</b><small>${t.name === tripNow() ? 'On now' : esc(tripWhen(t))}</small></button>`;

function tripPanel() { // in Reports
  const l = tripList();
  return `<div class="panel"><div class="row"><h2>Trips and projects${hq('trips')}</h2><span class="sp"></span><button class="b s p" data-a="tripNew">Start a trip</button></div><p class="small mut" style="margin:4px 0 12px">Everything with the same label, for all dates. Tap one to see where the money went.</p>
    ${l.length ? `<div class="tiles">${l.slice(0, 4).map(tripTile).join('')}</div>${l.length > 4 ? `<button class="lnk" style="margin-top:6px" data-a="tripAll">See all ${l.length}</button>` : ''}` : '<p class="empty">No trips yet. Start one, and new records get its label for you.</p>'}</div>`;
}
const tripAll = () => openSheet('Trips and projects', `<div class="tiles" style="margin-top:8px">${tripList().map(tripTile).join('')}</div>`, 'trips', tripAll);

function tripBanner() { // on Home, while a trip is set
  const n = S.trip, l = n && labelOf(n); if (!l) return '';
  const soon = l.from > today(), over = l.to && l.to < today();
  const say = soon ? `<b>${esc(n)}</b> starts ${esc(dShort(l.from))}. New records get its label from that day.` : over ? `<b>${esc(n)}</b> ended ${esc(dShort(l.to))}. New records no longer get its label.` : `On a trip: <b>${esc(n)}</b>, ${money(tripInfo(n).total)} so far. New records get this label.`;
  return `<div class="note row"><span style="flex:1 1 220px">${say}</span><button class="b s" data-a="trip" data-v="${esc(n)}">See trip</button>${!soon && matesOn(n) ? `<button class="b s" data-a="tripClose" data-v="${esc(n)}">${over ? 'Settle and close' : 'End trip'}</button>` : `<button class="b s" data-a="endTrip">${soon ? 'Cancel' : over ? 'Done' : 'End trip'}</button>`}</div>`;
}

function tripSheet(name) {
  if (!labelOf(name)) return closeSheet();
  const t = tripInfo(name), at = `data-v="${esc(name)}"`, cats = Object.entries(t.cats).sort((a, b) => b[1] - a[1]), ms = Object.entries(t.months).sort((a, b) => b[0].localeCompare(a[0])), bud = budgets().filter(b => b.label === name);
  const bar = (v, m) => `<div class="meter"><i style="width:${v / (m || 1) * 100}%;background:${esc(labColor(name))}"></i></div>`, mm = Math.max(...ms.map(m => m[1]), 1);
  const row = ([c, v]) => `<div class="item"><span class="row">${catIc(c)}<span style="flex:1"><span class="row"><b>${esc(c)}</b><span class="sp"></span><b class="num">${money(v)}</b></span>${bar(v, cats[0][1])}<span class="small mut">${Math.round(v / t.total * 100)}% of the total</span></span></span></div>`;
  openSheet(name, `<div class="pyh" style="--c:${esc(labColor(name))}"><div><b class="num">${money(t.total)}</b><span class="small mut">${esc(tripWhen(t))}, ${t.n.toLocaleString()} ${t.n === 1 ? 'expense' : 'expenses'}</span></div></div>
   ${matesPanel(name)}${t.from && t.days ? `<div class="panel"><div class="three two"><span>A day, over ${t.days} ${t.days === 1 ? 'day' : 'days'}<b class="num">${money(t.during / t.days)}</b></span><span>Paid before or after<b class="num">${money(t.around)}</b></span></div></div>` : t.from ? '' : '<p class="note">Add the trip’s dates to see the cost per day.</p>'}
   ${bud.length ? `<div class="panel"><h2>Budget</h2>${bud.map(budgetRow).join('')}</div>` : ''}
   <div class="pya sec"><button class="b" data-a="tripRecs" ${at}>${icon('list')}See records</button><button class="b" data-a="tripDates" ${at}>${icon('cal')}Dates and people</button>${bud.length ? `<button class="b" data-a="labEdit" ${at}>${icon('pen')}Edit label</button>` : `<button class="b" data-a="tripBud" ${at}>${icon('pie')}Set a budget</button>`}</div>
   ${cats.length ? `<div class="panel"><h2>Where it went</h2>${cats.slice(0, 6).map(row).join('')}${cats.length > 6 ? `<details class="why"><summary>${cats.length - 6} more<span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${cats.slice(6).map(row).join('')}</details>` : ''}</div>` : '<p class="empty">Nothing spent with this label yet.</p>'}
   ${ms.length > 1 ? `<div class="panel"><h2>By month</h2>${ms.map(([m, v]) => `<div class="item"><span class="row"><b>${esc(mName(m))}</b><span class="sp"></span><span class="num">${money(v)}</span></span>${bar(v, mm)}</div>`).join('')}</div>` : ''}`, 'trip:' + name, () => tripSheet(name));
}

let TF = null; // the trip being started, or the one whose dates change: { name, old, from, to }
function tripForm(name) {
  const l = name && labelOf(name); TF = { who: [...(l?.who || [])], old: l ? name : '', from: l?.from || (l ? '' : today()), to: l?.to || '' };
  const d = (k, n) => `<div class="pyd"><span>${n}</span><button type="button" class="b" data-a="tripPick" data-k="${k}">${icon('cal')}<span id="tf-${k}"></span></button></div>`;
  openSheet(l ? 'Dates and people' : 'Start a trip', `${l ? '' : '<label>Name, with the year<input id="tfN" maxlength="40" autocomplete="off" placeholder="Japan 2027"></label>'}
   <div class="g2">${d('from', 'First day')}${d('to', 'Last day')}</div><p class="small mut" style="margin:10px 0 16px">${l ? 'The cost per day uses these dates. No records change.' : 'New records get this label from the first day to the last. If you don’t know the last day yet, leave it and tap “End trip” on Home when you’re back.'}</p>
   ${matesBox()}
   ${l ? '' : `<label>Trip budget in pesos, if you want one<input id="tfB" inputmode="decimal" autocomplete="off" maxlength="40" placeholder="0.00"></label>${S.trip ? `<p class="note">This takes over from ${esc(S.trip)}, which stops labeling new records.</p>` : ''}`}
   <button type="button" class="b p" style="width:100%" data-a="tripSave">${l ? 'Save' : 'Start trip'}</button>`);
  tripShow(); $('#tfN')?.focus();
}
function tripShow() { $('#tf-from').textContent = TF.from ? dShort(TF.from) : 'Pick a day'; $('#tf-to').textContent = TF.to ? dShort(TF.to) : TF.old ? 'Pick a day' : 'Not sure yet' }
function tripSave() {
  if (!TF.from && !TF.old) return toast('Pick the first day'); if (TF.to && TF.to < TF.from) return toast('The last day is before the first day');
  if (TF.old) { const l = labelOf(TF.old); if (l) { l.from = TF.from; l.to = TF.to; if (TF.who.length) l.who = TF.who; else delete l.who; saveS() } return goBack() }
  const n = $('#tfN').value.trim(), b = $('#tfB').value.trim(), v = b ? calc(b) : 0;
  if (!n) return toast('Give the trip a name'); if (b && !(v > 0)) return toast('The budget is not a number');
  if (S.labels.some(l => norm(l.name) === norm(n))) return toast(`You already have ${n}. Add the year, such as ${n.replace(/\s*\d{4}$/, '')} ${+TF.from.slice(0, 4) + (/\d{4}$/.test(n) ? 1 : 0)}`);
  delete S.labelAlias[n]; S.labels.push({ name: n, color: freshColor(), from: TF.from, to: TF.to, ...(TF.who.length ? { who: TF.who } : {}) }); S.trip = n;
  if (v > 0) S.budgets.push(tripBudget(n, v));
  rebuild(); saveS(); closeSheet(); toast(TF.from > today() ? `${n} is set. It starts ${dShort(TF.from)}` : `${n} started. New records get its label`);
}
const tripBudget = (n, v) => ({ id: uid(), name: n, limit: r2(v), period: 'once', cats: [], label: n, from: '', until: '' }); // no dates, so flights paid earlier count too
const tripBud = n => ask('Budget for ' + n, [['v', 'Limit in pesos', '', { num: 1 }]], f => { const v = calc(f.v); if (!(v > 0)) return toast('Type an amount'); S.budgets.push(tripBudget(n, v)); saveS(); goBack() });
function endTrip() {
  const n = S.trip, l = labelOf(n), was = l && { to: l.to, off: l.off }; S.trip = '';
  if (l?.from && l.from <= today()) { if (!l.to || l.to > today()) l.to = today(); l.off = true }
  saveS(); toast(`New records no longer get the label ${n}`, () => { S.trip = n; const x = labelOf(n); if (x) Object.assign(x, was); saveS() });
}
Object.assign(ACT, {
  trip: d => tripSheet(d.v), tripAll, tripNew: () => tripForm(), tripDates: d => tripForm(d.v), tripSave, tripBud: d => tripBud(d.v), endTrip,
  tripPick: d => pickDate(d.k === 'from' ? 'First day' : 'Last day', '', TF[d.k] || TF.from || today(), x => { TF[d.k] = x; tripShow() }),
  tripRecs: d => { const from = tab; closeSheet(); clearV(); V.cat = '#' + d.v; go('records'); V.back = { tab: from, trip: d.v, name: d.v }; render() },
});
