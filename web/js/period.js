/* The date filter of Records: three pages to slide between. On a phone it floats above the bottom bar; on a computer the three sit side by side.
   V.per is '' for all time, d7 d30 w12 m6 m12 for the last days, weeks or months, k2026-12-21 for the week from that Monday,
   2026-12 for a month, y2026 for a year, or r:from:to for any dates. */
const LASTS = [['d7', '7D', 'Last 7 days'], ['d30', '30D', 'Last 30 days'], ['w12', '12W', 'Last 12 weeks'], ['m6', '6M', 'Last 6 months'], ['m12', '1Y', 'Last 12 months']];
const dayPlus = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return dstr(x) };
const monday = d => dayPlus(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
function perRange(p) { // [first day, last day], or null for all time
  const t = today(), n = +p.slice(1); if (!p) return null;
  if (p[0] === 'r') { const [, a, b] = p.split(':'); return a <= b ? [a, b] : [b, a] }
  if (p[0] === 'k') return [p.slice(1), dayPlus(p.slice(1), 6)];
  if (p[0] === 'y') return [n + '-01-01', n + '-12-31'];
  if (p[0] === 'd' || p[0] === 'w') return [dayPlus(t, 1 - n * (p[0] === 'w' ? 7 : 1)), t];
  if (p[0] === 'm') return [dayPlus(onDay(addM(ym(t), -n), t.slice(8)), 1), t];
  return [p + '-01', onDay(p, 31)];
}
function perName(p) {
  const last = LASTS.find(x => x[0] === p), t = today(), md = (d, y) => fdate(d, { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}) }); if (!p) return 'All time'; if (last) return last[2];
  if (p[0] === 'k') { const w = p.slice(1), g = dayGap(w, monday(t)); return g === 0 ? 'This week' : g === 7 ? 'Last week' : `${md(w)} to ${md(dayPlus(w, 6), w.slice(0, 4) !== t.slice(0, 4))}` }
  if (p[0] === 'y') return p.slice(1) === t.slice(0, 4) ? 'This year' : p.slice(1);
  if (p[0] === 'r') { const [a, b] = perRange(p); return `${md(a, a.slice(0, 4) !== b.slice(0, 4))} to ${b === t ? 'today' : md(b, b.slice(0, 4) !== t.slice(0, 4))}` }
  return p === ym(t) ? 'This month' : mName(p);
}
const perStep = (p, n) => p[0] === 'k' ? 'k' + dayPlus(p.slice(1), 7 * n) : p[0] === 'y' ? 'y' + (+p.slice(1) + n) : /^\d/.test(p) ? addM(p, n) : n < 0 ? addM(thisMonth(), -1) : thisMonth(); // from all time or other dates, the arrows start at this month
const perPage = p => p[0] === 'r' ? 2 : LASTS.some(x => x[0] === p) ? 0 : 1;
const perMore = () => [V.type, V.acct, V.cat].filter(Boolean).length;
let perAt = null; // the page on view; null follows the filter
function perHtml() {
  const p = V.per, on = perPage(p), next = perStep(p, 1), late = on !== 1 || !p || perRange(next)[0] > today(), [a, b] = on === 2 ? perRange(p) : ['', ''], day = (d, w) => d ? d === today() ? 'Today' : esc(fdate(d, { month: 'short', day: 'numeric', year: 'numeric' })) : w;
  return `<div class="pdp" role="group" aria-label="Last days, weeks or months"><div class="pds">${LASTS.map(([k, n, t]) => `<button type="button" data-a="perSet" data-v="${k}" aria-label="${t}" ${press(p === k)}>${n}</button>`).join('')}</div></div>
   <div class="pdp" role="group" aria-label="Week, month or year"><div class="pds pdm${on === 1 && p ? ' on' : ''}"><button type="button" data-a="perGo" data-v="-1" aria-label="Earlier">${icon('back')}</button><button type="button" data-a="perPick" aria-haspopup="dialog">${esc(on === 1 ? perName(p) : 'Pick a month')}<span class="chev">${icon('chev')}</span></button><button type="button" class="flip" data-a="perGo" data-v="1" aria-label="Later"${late ? ' disabled' : ''}>${icon('back')}</button></div></div>
   <div class="pdp" role="group" aria-label="Any dates"><div class="pds pdr${on === 2 ? ' on' : ''}"><button type="button" data-a="perDay" data-v="0">${day(a, 'From')}</button><i>to</i><button type="button" data-a="perDay" data-v="1">${day(b, 'Until today')}</button></div></div>`;
}
const perDots = n => [0, 1, 2].map(i => `<button type="button" data-a="perTo" data-v="${i}" aria-label="${['Last days', 'Month or year', 'Any dates'][i]}" ${press(i === n)}><i></i></button>`).join('');
const perFoot = () => { const n = perMore(); return `${n ? `${n} more filter${n > 1 ? 's' : ''}` : 'More filters'}<span class="chev">${icon('chev')}</span>` };
function perPanel(more) { // more: the dropdowns for type, account and category
  return `<section id="perP" class="${V.fl ? 'open' : ''}" aria-label="Filter records"><button type="button" class="pdh" data-a="filt" aria-expanded="${V.fl}" aria-label="${V.fl ? 'Fewer' : 'More'} filters"><i></i></button>
    <div class="pdv" id="pdV">${perHtml()}</div><div class="pdf"><span class="pdd" id="pdD">${perDots(perAt ?? perPage(V.per))}</span><button type="button" class="pdt" id="pdF" data-a="filt" aria-expanded="${V.fl}">${perFoot()}</button></div><div class="pdo">${more}</div></section>`;
}
const perWide = () => { const v = $('#pdV'); return !v || v.scrollWidth <= v.clientWidth + 2 }; // all three fit
function perShow(n, smooth) { const v = $('#pdV'); if (!v || perWide()) return; perAt = n; v.scrollTo({ left: n * v.clientWidth, behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant' }); $('#pdD').innerHTML = perDots(n) }
function perDraw() { // the panel and the list; the page stays as it is
  const v = $('#pdV'); if (!v) return render(); const x = v.scrollLeft; v.innerHTML = perHtml(); v.scrollLeft = x; $('#pdF').innerHTML = perFoot(); $('#recs').innerHTML = VIEW.recs();
}
function perSet(p) { V.per = p; V.n = 80; perDraw(); if (!perWide() && p && perAt !== perPage(p)) perShow(perPage(p), true); if (scrollY > 200) scrollTo(0, 0) }
function perPick() { // a popup with the usual choices and the months of a year
  const d = $('#cal'), t = today(), mon = monday(t), has = byMonth(); let y = +(/^\d/.test(V.per) ? V.per.slice(0, 4) : V.per[0] === 'y' ? V.per.slice(1) : t.slice(0, 4));
  const draw = () => {
    const chip = (v, n) => `<button type="button" class="chip" data-v="${v}" ${press(V.per === v)}>${n}</button>`;
    d.innerHTML = `<div class="shh"><h2 id="calT">Show records from</h2><button type="button" class="b x" data-x="1" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
     <div class="chips sec">${chip('', 'All time')}${chip('k' + mon, 'This week')}${chip('k' + dayPlus(mon, -7), 'Last week')}${chip('d7', 'Last 7 days')}${chip('d30', 'Last 30 days')}<button type="button" class="chip" data-r="1" ${press(V.per[0] === 'r')}>Any dates</button></div>
     <div class="calm"><button type="button" class="b x" data-m="-1" aria-label="Year before">${icon('back')}</button><button type="button" class="chip" data-v="y${y}" ${press(V.per === 'y' + y)}>All of ${y}</button><button type="button" class="b x flip" data-m="1" aria-label="Next year"${y >= +t.slice(0, 4) ? ' disabled' : ''}>${icon('back')}</button></div>
     <div class="pdg">${[...Array(12)].map((_, i) => { const m = y + '-' + pad(i + 1); return `<button type="button" class="chip" data-v="${m}" ${press(V.per === m)}${has[m] ? '' : ' disabled'}>${mName(m, { month: 'short' })}</button>` }).join('')}</div>`;
  };
  draw(); d.onclick = e => { e.stopPropagation(); if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.x) return d.close(); if (b.dataset.m) { y += +b.dataset.m; return draw() } d.close(); if (b.dataset.r) return pickDate('From which day?', '', V.per ? perRange(V.per)[0] : today(), a => pickDate('Until which day?', '', a > today() ? a : today(), z => perSet(`r:${a <= z ? a : z}:${a <= z ? z : a}`))); perSet(b.dataset.v) };
  d.showModal(); d.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
}
Object.assign(ACT, {
  perSet: d => perSet(V.per === d.v ? '' : d.v), // tapping the chosen one again shows all time
  perGo: d => perSet(perStep(V.per, +d.v)), perPick, perTo: d => perShow(+d.v, true),
  perDay: d => { const [a, b] = V.per ? perRange(V.per) : ['', ''], end = d.v === '1'; pickDate(end ? 'Until which day?' : 'From which day?', '', (end ? b : a) || today(), x => perSet(end ? `r:${a && a <= x ? a : x}:${x}` : `r:${x}:${b && b >= x ? b : today() >= x ? today() : x}`)) },
});
document.addEventListener('scroll', e => { if (e.target.id !== 'pdV' || perWide()) return; const n = Math.round(e.target.scrollLeft / e.target.clientWidth); if (n !== perAt) { perAt = n; $('#pdD').innerHTML = perDots(n) } }, true);
/* Pulling the panel up shows the other filters, pulling it down hides them. */
let perY = null;
document.addEventListener('touchstart', e => { perY = e.target.closest?.('#perP') ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true });
document.addEventListener('touchend', e => { if (!perY) return; const x = e.changedTouches[0].clientX - perY[0], y = e.changedTouches[0].clientY - perY[1]; perY = null; if (Math.abs(y) > 28 && Math.abs(y) > 1.5 * Math.abs(x) && V.fl === y > 0) ACT.filt() }, { passive: true });

/* ---- the month or year Reports is about ---- */
const repFirst = () => Object.keys(byMonth()).sort()[0] || thisMonth();
const repStep = (v, n) => { const x = v.length === 4 ? String(+v + n) : addM(v, n), l = v.length; return x < repFirst().slice(0, l) || x > thisMonth().slice(0, l) ? '' : x }; // '' where the records end
function repBar(sel) {
  const go = (n, t) => { const v = repStep(sel, n); return `<button type="button" class="b x${n > 0 ? ' flip' : ''}" data-a="rep" data-v="${v}" aria-label="${t}"${v ? '' : ' disabled'}>${icon('back')}</button>` };
  return `<div class="rpb sec">${go(-1, 'Earlier')}<button type="button" class="b" id="rep" data-a="repPick" aria-haspopup="dialog">${icon('cal')}<b>${sel.length === 4 ? 'All of ' + sel : esc(mName(sel))}</b><span class="chev">${icon('chev')}</span></button>${go(1, 'Later')}</div>`;
}
function repPick() { // years in a row to slide, then the twelve months with what each one cost
  const d = $('#cal'), sel = V.rep || thisMonth(), has = byMonth(), ys = [...new Set([thisMonth(), ...Object.keys(has)].map(m => m.slice(0, 4)))].sort().reverse(); let y = sel.slice(0, 4);
  const draw = () => {
    const ms = [...Array(12)].map((_, i) => { const m = `${y}-${pad(i + 1)}`; return { m, o: has[m] ? flow(monthTx(m)).o : 0 } }), mx = Math.max(1, ...ms.map(x => x.o)), all = ms.reduce((s, x) => s + x.o, 0), x0 = d.querySelector('.rpy')?.scrollLeft;
    d.innerHTML = `<div class="shh"><h2 id="calT">Show report for</h2><button type="button" class="b x" data-x="1" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
     <div class="rpy" role="group" aria-label="Year">${ys.map(v => `<button type="button" class="chip" data-y="${v}" ${press(v === y)}>${v}</button>`).join('')}</div>
     <button type="button" class="rpw" data-v="${y}" ${press(sel === y)}><b>All of ${y}</b><span class="num">${woNum(Math.round(all / 1000) * 1000)} spent</span></button>
     <div class="rpm">${ms.map(({ m, o }) => `<button type="button" data-v="${m}" aria-label="${esc(mName(m))}, ${roundly(o)} spent" ${press(m === sel)}${has[m] || m === thisMonth() ? '' : ' disabled'}><b>${mName(m, { month: 'short' })}</b><span class="num">${has[m] ? woNum(o >= 1000 ? Math.round(o / 1000) * 1000 : Math.round(o)) : ''}</span><i><u style="width:${o / mx * 100}%"></u></i></button>`).join('')}</div>`;
    const r = d.querySelector('.rpy'); if (x0 !== undefined) r.scrollLeft = x0;
  };
  draw(); d.onclick = e => { e.stopPropagation(); if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.x) return d.close(); if (b.dataset.y) { y = b.dataset.y; draw(); return d.querySelector(`[data-y="${y}"]`).focus({ preventScroll: true }) } d.close(); ACT.rep({ v: b.dataset.v }) };
  d.showModal(); const r = d.querySelector('.rpy'), c = r.querySelector('[aria-pressed=true]'); r.scrollLeft = c.offsetLeft - r.offsetLeft - (r.clientWidth - c.offsetWidth) / 2; (d.querySelector('.rpm [aria-pressed=true],.rpw[aria-pressed=true]') || c).focus({ preventScroll: true });
}
ACT.repPick = repPick;
