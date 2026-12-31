/* The payment calendar in Planned: a month with what is due on each day, the paydays and the heaviest week. */
const calOn = () => local.get('pl2-plancal') === true;
/* Everything planned in one month, by day: {day: {out, in, l: payments, pay: a payday}}. Payments that are late show today. */
function calDays(m) {
  const last = onDay(m, 31), o = {}, at = d => o[d] ||= { out: 0, in: 0, l: [], pay: false };
  if (last >= today()) for (const p of due(dayGap(today(), last))) {
    const d = p.date < today() ? today() : p.date; if (ym(d) !== m) continue;
    const x = at(d); x.l.push(p); if (!p.mv) x[planIn(p) ? 'in' : 'out'] += p.php; // moving money is not spending it
  }
  const n = nextPay(); // paydays from the next one on, on the usual days
  if (n) { if (ym(n.date) === m) at(n.date).pay = true; for (const k of payDays()) { const d = onDay(m, k); if (d > n.date && dayGap(n.date, d) > 7) at(d).pay = true } }
  return o;
}
/* The seven days in a row, inside the month's own calendar rows, that cost the most */
function calHeavy(m, o) {
  const w = {}; for (const [d, x] of Object.entries(o)) if (x.out > 0) { const s = dayPlus(d, -new Date(d + 'T00:00').getDay()); w[s] = (w[s] || 0) + x.out }
  const l = Object.entries(w).sort((a, b) => b[1] - a[1]); if (l.length < 2) return null; const [s, v] = l[0], a = s < m ? m + '-01' : s, e = dayPlus(s, 6), b = e > onDay(m, 31) ? onDay(m, 31) : e; return { a, b, v };
}
const calShort = n => hidden() ? '••' : n >= 1e6 ? r2(n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.0', '') + 'k' : String(Math.round(n));
const calSpan = (a, b) => `${fdate(a, { month: 'short', day: 'numeric' })}${a === b ? '' : '–' + (ym(a) === ym(b) ? +b.slice(8) : fdate(b, { month: 'short', day: 'numeric' }))}`;
function calPart() {
  const m = V.pcm || thisMonth(), o = calDays(m), all = Object.values(o), out = all.reduce((a, x) => a + x.out, 0), inn = all.reduce((a, x) => a + x.in, 0), pays = all.filter(x => x.pay).length, mx = Math.max(1, ...all.map(x => x.out)), hv = calHeavy(m, o);
  const [y, k] = m.split('-').map(Number), n = new Date(y, k, 0).getDate(), first = new Date(y, k - 1, 1).getDay(), days = Object.keys(o).sort(), sel = ym(V.pcd || '') === m ? V.pcd : days.find(d => o[d].l.length) || (m === thisMonth() ? today() : m + '-01'), s = o[sel];
  const cell = i => {
    const d = m + '-' + pad(i + 1), x = o[d], heat = x?.out > 0 ? Math.round(8 + 26 * Math.sqrt(x.out / mx)) : 0;
    return `<button type="button" data-a="calDay" data-v="${d}" class="${d === today() ? 'now ' : ''}${d < today() ? 'gone ' : ''}${x?.pay ? 'pd' : ''}" style="--h:${heat}%" ${press(d === sel)} aria-label="${esc(fdate(d, { weekday: 'long', month: 'long', day: 'numeric' }))}${x?.out ? ', ' + money(x.out) + ' to pay' : ''}${x?.pay ? ', payday' : ''}"><b>${i + 1}</b><small>${x?.out > 0 ? calShort(x.out) : x?.l.length ? '•' : ''}</small></button>`;
  };
  return `<div class="pcw"><section class="panel pcal"><div class="calm"><button type="button" class="b x" data-a="calGo" data-v="-1" aria-label="Month before"${m <= thisMonth() ? ' disabled' : ''}>${icon('back')}</button><b>${esc(mName(m))}</b><button type="button" class="b x flip" data-a="calGo" data-v="1" aria-label="Next month"${m >= addM(thisMonth(), 12) ? ' disabled' : ''}>${icon('back')}</button></div>
    <div class="calg pcg">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(first)}${[...Array(n)].map((_, i) => cell(i)).join('')}</div>
    <p class="pck small mut"><span><i class="k1"></i>To pay, darker is more</span>${pays ? '<span><i class="k2"></i>Payday</span>' : ''}</p>
    <div class="three two"><span>${m === thisMonth() ? 'Still to pay' : 'To pay'}<b class="num out">${money(out)}</b></span>${hv ? `<span>Busiest: ${esc(calSpan(hv.a, hv.b))}<b class="num">${money(hv.v)}</b></span>` : inn ? `<span>Coming in<b class="num in">${money(inn)}</b></span>` : ''}</div></section>
    <section class="panel" id="calL"><div class="row"><h2>${esc(fdate(sel, { weekday: 'long', month: 'short', day: 'numeric' }))}</h2><span class="sp"></span>${s?.out > 0 ? `<b class="num">${money(s.out)}</b>` : ''}</div>${s?.pay ? `<p class="pcp"><span class="ic" style="--c:#1b7a4b">${icon('topup')}</span><span><b>Payday</b><span class="small mut">${usualPay() ? `Usually about ${roundly(usualPay())}. ` : ''}${nextPay()?.date === sel && !nextPay().guess ? 'Date set by you' : 'Date guessed from past salaries'}</span></span></p>` : ''}${s?.l.map(payRow).join('') || (s?.pay ? '' : '<p class="empty">Nothing planned on this day.</p>')}</section></div><button class="b" data-a="plan">Add planned payment</button>`;
}
const calSeg = () => `<div class="seg pcs" role="group" aria-label="Show planned payments as">${[['', 'list', 'List'], ['1', 'cal', 'Calendar']].map(([v, i, n]) => `<button type="button" data-a="calSee" data-v="${v}" ${press(calOn() === !!v)}>${icon(i)}${n}</button>`).join('')}</div>`;
Object.assign(ACT, {
  calSee: d => { local.set('pl2-plancal', !!d.v); V.pcm = V.pcd = ''; render() },
  calGo: d => { V.pcm = addM(V.pcm || thisMonth(), +d.v); V.pcd = ''; render(); $(`[data-a=calGo][data-v="${d.v}"]`)?.focus({ preventScroll: true }) },
  calDay: d => { V.pcm = ym(d.v); V.pcd = d.v; render(); $(`[data-a=calDay][data-v="${d.v}"]`)?.focus({ preventScroll: true }); $('#calL').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) },
});
