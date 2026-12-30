/* A year in review: a few cards to swipe through, made from the records of one year. The year still running is compared
   with the same dates of the year before. Opened from Reports, where its line shows in December, January and any whole year. */
let YV = { y: '', i: 0 };
const YSKIP = /fee|charge|loan|support|insurance|tax(es)?$|rent|electric|water|subscri|debt/i; // bills and fees are not "little things"
const yearTx = (y, cut) => stat(spend()).filter(t => t.date.startsWith(y) && (!cut || t.date.slice(5) <= cut));
const yearOf = y => cached('yearof' + y, () => {
  const now = y === today().slice(0, 4), cut = now ? today().slice(5) : '', py = String(+y - 1), l = yearTx(y), b = yearTx(py, cut), out = l.filter(t => t.type === 'expense'), f = flow(l), pf = b.length > 20 ? flow(b) : null;
  const cat = sumBy(out, t => t.cat), pcat = sumBy(b.filter(t => t.type === 'expense'), t => t.cat), months = [...Array(12)].map((_, k) => `${y}-${pad(k + 1)}`).filter(m => m <= thisMonth()).map(m => ({ m, o: flow(monthTx(m)).o })), used = months.filter(x => x.o > 0 && x.m !== (now && +today().slice(8) < 25 ? thisMonth() : ''));
  const lab = {}; for (const t of out) for (const n of t.labels || []) lab[n] = (lab[n] || 0) + t.php;
  const often = {}; for (const t of out) { const k = (t.note || '').trim().toLowerCase(); if (!k || YSKIP.test(t.cat) || YSKIP.test(k)) continue; const o = often[k] = often[k] || { name: t.note.trim(), n: 0, v: 0, cat: t.cat }; o.n++; o.v += t.php }
  const w = woRows().filter(x => x.m >= `${py}-12` && x.m <= `${y}-12`), gain = x => gainRecs().filter(t => t.date.startsWith(x) && (!cut || t.date.slice(5) <= cut)).reduce((s, t) => s + t.php, 0);
  return { y, py, now, n: l.length, days: new Set(l.map(t => t.date)).size, f, pf, when: pf ? now ? `${py}, up to ${fdate(today(), { month: 'long', day: 'numeric' })}` : py : '', months, hi: used.reduce((a, x) => !a || x.o > a.o ? x : a, null), lo: used.reduce((a, x) => !a || x.o < a.o ? x : a, null),
    cats: Object.entries(cat).sort((a, b) => b[1] - a[1]), pcat, down: pf ? Object.entries(pcat).map(([k, v]) => [k, v - (cat[k] || 0)]).filter(x => x[1] >= 500).sort((a, b) => b[1] - a[1]).slice(0, 4) : [],
    trips: Object.entries(lab).sort((a, b) => b[1] - a[1]), often: Object.values(often).filter(o => o.n >= 6).sort((a, b) => b.n - a.n).slice(0, 5), big: [...out].filter(t => !YSKIP.test(t.cat)).sort((a, b) => b.php - a.php)[0],
    worth: w.length > 1 && w[0].m === `${py}-12` ? [w[0].all, w[w.length - 1].all] : null, ppl: r2(l.reduce((a, t) => a + (t.type === 'person' && acct(t.acct) ? (t.dir === 'in' ? 1 : -1) * t.php : 0), 0)), gain: gain(y), pgain: gain(py) };
});
const yearHas = y => yearOf(y).n >= 30;
const yearCmp = (a, b) => { const d = a - b; return Math.abs(d) < 1 ? 'Same as before' : `${roundly(Math.abs(d))} ${d > 0 ? 'more' : 'less'}` };
function yearCards(o) { // [color, words] for each card there is something to say on
  const c = [], row = (n, v, s, w) => `<div class="yvr"><span class="yvn">${n}</span><b class="num">${v}</b>${s ? `<small>${s}</small>` : ''}${w === undefined ? '' : `<i style="width:${Math.max(2, w * 100)}%"></i>`}</div>`, mon = m => mName(m, { month: 'long' });
  c.push(['a', `<span class="yvk">Your year in Wallet</span><b class="yvh">${o.y}</b><p>You kept <b>${o.n.toLocaleString()} records</b> on <b>${o.days} days</b>${o.now ? ' so far' : ''}.</p><p class="yvs">Swipe to see where it all went.</p>`]);
  c.push(['b', `<span class="yvk">In and out</span>${row('Came in', roundly(o.f.i), o.pf && `${yearCmp(o.f.i, o.pf.i)} than ${o.py}`)}${row('Went out', roundly(o.f.o), o.pf && `${yearCmp(o.f.o, o.pf.o)} than ${o.py}`)}<div class="yvt"><span>${o.f.net < 0 ? 'You spent more than came in, by' : 'You kept'}</span><b class="num">${roundly(Math.abs(o.f.net))}</b></div>${Math.abs(o.ppl) >= 1000 ? `<p class="yvs">${o.ppl > 0 ? 'Other people paid you' : 'You paid other people'} <b class="num">${roundly(Math.abs(o.ppl))}</b> more than ${o.ppl > 0 ? 'you paid them' : 'they paid you'}. Shared bills, loans and money you hold aren’t part of the numbers above.</p>` : ''}${o.when ? `<p class="yvs">Compared with ${o.when}</p>` : ''}`]);
  if (o.hi && o.lo !== o.hi) { const mx = Math.max(1, ...o.months.map(x => x.o)), top = Object.entries(sumBy(monthTx(o.hi.m).filter(t => t.type === 'expense'), t => t.cat)).sort((a, b) => b[1] - a[1])[0];
    c.push(['c', `<span class="yvk">Month by month</span><b class="yvm">${mon(o.hi.m)} was your biggest month</b><p><b class="num">${roundly(o.hi.o)}</b> went out, most of all on ${esc(top[0].toLowerCase())}.</p><div class="yvb" role="img" aria-label="Spending: ${o.months.map(x => `${mon(x.m)} ${roundly(x.o)}`).join(', ')}">${o.months.map(x => `<span${x === o.hi || x === o.lo ? ' class="on"' : ''}><b class="num">${x === o.hi ? woNum(Math.round(x.o / 1000) * 1000) : ''}</b><i style="height:${Math.max(3, x.o / mx * 130)}px"></i><small>${mon(x.m)[0]}</small></span>`).join('')}</div><p class="yvs">Your lightest was ${mon(o.lo.m)}, with ${roundly(o.lo.o)}</p>`]) }
  if (o.cats.length) c.push(['d', `<span class="yvk">Where it went</span><b class="yvm">${esc(o.cats[0][0])} came first</b>${o.cats.slice(0, 5).map(([k, v]) => row(esc(k), roundly(v), o.pf ? o.pcat[k] ? yearCmp(v, o.pcat[k]) + (Math.abs(v - o.pcat[k]) < 1 ? '' : ` than ${o.py}`) : `None in ${o.py}` : '', v / o.cats[0][1])).join('')}`]);
  if (o.trips.length) c.push(['e', `<span class="yvk">Trips and projects</span><b class="yvm">${o.trips.length === 1 ? esc(o.trips[0][0]) : `${esc(o.trips[0][0])} and ${o.trips.length - 1} more`}</b>${o.trips.slice(0, 5).map(([k, v]) => row(esc(k), roundly(v), '', v / o.trips[0][1])).join('')}<p class="yvs">Together, ${Math.round(o.trips.reduce((s, x) => s + x[1], 0) / o.f.o * 100)}% of what went out</p>`]);
  if (o.often.length > 1) c.push(['f', `<span class="yvk">Little things that add up</span><b class="yvm">${esc(o.often[0].name)}, ${o.often[0].n} times</b>${o.often.map(x => row(esc(x.name), roundly(x.v), `${x.n} times, about ${roundly(x.v / x.n)} each`)).join('')}${o.big ? `<p class="yvs">Your biggest single one: ${esc(o.big.note || o.big.cat)}, ${roundly(o.big.php)}</p>` : ''}`]);
  if (o.down.length || o.gain > o.pgain) c.push(['g', `<span class="yvk">${o.down.length ? 'Where you spent less' : 'Interest'}</span><b class="yvm">${o.down.length ? `${roundly(o.down[0][1])} less on ${esc(o.down[0][0].toLowerCase())}` : 'Your money earned more'}</b>${o.down.map(([k, v]) => row(esc(k), roundly(v) + ' less')).join('')}${o.gain >= 1 ? row('Interest earned', roundly(o.gain), o.pgain >= 1 ? `${yearCmp(o.gain, o.pgain)} than ${o.py}` : '') : ''}${o.when ? `<p class="yvs">Compared with ${o.when}</p>` : ''}`]);
  c.push(['a', `<span class="yvk">${o.y} at a glance</span>${o.worth ? `<div class="yvt first"><span>What you have, less card debt</span><b class="num">${roundly(o.worth[1])}</b><small>${roundly(Math.abs(o.worth[1] - o.worth[0]))} ${o.worth[1] < o.worth[0] ? 'less' : 'more'} than at the end of ${o.py}</small></div>` : ''}${row('Came in', roundly(o.f.i))}${row('Went out', roundly(o.f.o))}${o.cats[0] ? row('Most spent on', esc(o.cats[0][0])) : ''}${o.trips[0] ? row('Biggest trip or project', esc(o.trips[0][0])) : ''}<button type="button" class="b yvo" data-a="yearRep">See the full report</button>`]);
  return c;
}
function yearShow(way) { // draws one card; way: 1 came from the right, -1 from the left
  const c = yearCards(yearOf(YV.y)), n = c.length; YV.i = Math.max(0, Math.min(n - 1, YV.i)); const [k, h] = c[YV.i];
  $('#yvD').innerHTML = c.map((_, i) => `<i${i <= YV.i ? ' class="on"' : ''}></i>`).join(''); $('#yvC').innerHTML = `<div class="yvc y-${k}${way ? way > 0 ? ' fr' : ' fl' : ''}">${h}</div>`;
  $('#yvP').disabled = !YV.i; $('#yvN').textContent = YV.i === n - 1 ? 'Done' : 'Next'; $('#yvW').textContent = `Card ${YV.i + 1} of ${n}`;
}
function yearSheet() {
  openSheet(`${YV.y} in review`, `<div id="yvD" aria-hidden="true"></div><div id="yvC" aria-live="polite"></div><div class="row yvf"><button type="button" class="b" id="yvP" data-a="yearGo" data-n="-1">Back</button><span class="sp"></span><span class="small mut" id="yvW"></span><span class="sp"></span><button type="button" class="b p" id="yvN" data-a="yearGo" data-n="1">Next</button></div>`, 'year', yearSheet); yearShow(0);
}
const yearStep = n => { const last = yearCards(yearOf(YV.y)).length - 1; if (n > 0 && YV.i >= last || n < 0 && !YV.i) return false; YV.i += n; yearShow(n); return true };
function yearLine(sel) { // in Reports; the month views show it only around New Year
  const m = thisMonth(), y = sel.length === 4 ? sel : sel !== m ? '' : m.endsWith('-12') ? m.slice(0, 4) : m.endsWith('-01') ? String(+m.slice(0, 4) - 1) : ''; if (!y || !yearHas(y)) return '';
  return `<button type="button" class="panel wob yvl" data-a="year" data-y="${y}"><span class="gni">${icon('cal')}</span><span class="wo1"><b>Your ${y} in review</b><span class="small mut">Your year in a few cards</span></span><span class="chev">${icon('chev')}</span></button>`;
}
Object.assign(ACT, { year: d => { YV = { y: d.y || today().slice(0, 4), i: 0 }; yearSheet() }, yearGo: d => { if (!yearStep(+d.n) && +d.n > 0) closeSheet() }, yearRep: () => { const y = YV.y; closeSheet(); V.rep = y; go('reports') } });
{ let x0 = null, y0 = 0; // a swipe across the card
  document.addEventListener('pointerdown', e => { x0 = e.target.closest?.('#yvC') && !e.target.closest('button') ? e.clientX : null; y0 = e.clientY });
  document.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) yearStep(dx < 0 ? 1 : -1) });
  document.addEventListener('pointercancel', () => { x0 = null });
  document.addEventListener('keydown', e => { if ($('#yvC') && sheetOpen() && !openPop() && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); yearStep(e.key === 'ArrowRight' ? 1 : -1) } }) }
