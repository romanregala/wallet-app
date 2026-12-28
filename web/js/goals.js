/* Savings goals: a ring for each, how much to set aside each payday, and when it would be reached. */
/* What an account grew by in a month, on average over the last six. Corrections of the balance aren't counted. */
const goalPace = id => cached('pace:' + id, () => {
  const a = acct(id), from = onDay(addM(thisMonth(), -6), +today().slice(8)); let sum = 0, first = '';
  for (const t of txs()) {
    if (!touches(t, id) || t.date > today()) continue; first = t.date; if (t.date < from) break;
    if (t.type === 'adjust' && !t.val) continue;
    if (t.acct === id) sum += (t.type === 'income' || ((t.type === 'person' || t.type === 'adjust') && t.dir === 'in') ? 1 : -1) * t.php;
    if (t.to === id) sum += t.cur2 && t.cur2 !== 'PHP' ? t.amt2 * rate(t.cur2) : t.amt2 ?? t.php;
  }
  const mons = first && first > from ? Math.max(1, dayGap(first, today()) / 30.4) : 6; return a ? sum / mons : 0;
});
/* The paydays after today, up to a date */
function paysUntil(by) {
  const n = nextPay(), days = payDays(); if (!n) return 0; if (!days.length) return n.date <= by ? 1 : 0; let c = n.date <= by ? 1 : 0;
  for (let m = ym(n.date); m <= ym(by); m = addM(m, 1)) for (const k of days) { const d = onDay(m, k); if (d > n.date && dayGap(n.date, d) > 7 && d <= by) c++ }
  return c;
}
/* Everything shown about one goal. each: what to set aside, per: 'payday' or 'month'; when: the month it would be reached at the usual pace */
function goalOf(x) {
  const a = acct(x.acct), v = a ? balPhp(a) : +x.saved || 0, t = +x.target || 0, left = r2(t - v), done = t > 0 && left <= 0, p = t > 0 ? Math.min(100, Math.max(0, v / t * 100)) : 0, pace = a ? goalPace(a.id) : 0, o = { x, a, v, t, left, done, p: done ? 100 : Math.min(99, Math.floor(p)), pace };
  if (done) return o; const mons = pace > 0 ? left / pace : 0; if (mons && mons <= 120) o.when = addM(thisMonth(), Math.ceil(mons));
  if (x.by) { o.late = x.by < today(); if (!o.late) { const n = paysUntil(x.by), m = Math.max(1, Math.round(dayGap(today(), x.by) / 30.4)); o.n = n || m; o.per = n ? 'payday' : 'month'; o.each = Math.ceil(left / o.n); o.need = left / Math.max(.5, dayGap(today(), x.by) / 30.4); o.ok = pace >= o.need * .97 } }
  return o;
}
const goalRing = (g, big) => `<span class="grg${big ? ' big' : ''}${g.done ? ' ok' : ''}" role="img" aria-label="${g.done ? 'Reached' : g.p + '% saved'}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.500"/><circle class="v" cx="18" cy="18" r="15.500" pathLength="100" stroke-dasharray="${g.p} 100"/></svg><b>${g.done ? icon('check') : g.p + '%'}</b></span>`;
const goalBy = x => fdate(x.by, { month: 'short', day: 'numeric', year: 'numeric' }), goalMon = m => mName(m);
function goalSay(g) { // one line under the amounts
  if (g.done) return `<span class="in">Reached</span>${g.left < -.5 ? `, ${roundly(-g.left)} above it` : ''}`;
  if (g.late) return '<span class="out">The date has passed.</span> Pick a new one';
  if (g.each) return `<b>${roundly(g.each)}</b> each ${g.per}, by ${esc(goalBy(g.x))}`;
  return g.when ? `About ${esc(goalMon(g.when))}, at your usual pace` : 'Pick a date to plan it';
}
const goalRow = x => { const g = goalOf(x); return `<button class="line glr" data-a="goalSee" data-id="${esc(x.id)}">${goalRing(g)}<span><span class="t">${esc(x.name)}</span><span class="small mut num">${roundly(g.v)} of ${roundly(g.t)}</span><span class="small num glm">${goalSay(g)}</span></span><span class="chev flat">${icon('chev')}</span></button>` };
const goalList = () => `<div class="row"><h2>Goals${hq('goal')}</h2><span class="sp"></span></div>${S.goals.map(goalRow).join('') || '<p class="empty">No goals yet. Pick what you’re saving for, and it works out how much to set aside each payday.</p>'}`;
const GOAL_IN = [[3, '3 months'], [6, '6 months'], [12, '1 year'], [24, '2 years']];
function goalSheet(id) {
  const x = byId('goals', id); if (!x) return closeSheet(); const g = goalOf(x), at = `data-id="${esc(id)}"`, on = k => x.by === onDay(addM(thisMonth(), k), +today().slice(8));
  const plan = g.done ? `<p class="gls">You reached it${g.left < -.5 ? `, and you’re ${money(-g.left)} above it` : ''}. To keep going, set a higher target.</p>`
    : `${g.each ? `<div class="gle"><span class="small mut">Set aside each ${g.per}</span><b class="num">${money(g.each)}</b><span class="small mut">${g.n} ${g.per}${g.n === 1 ? '' : 's'} until ${esc(goalBy(x))}</span></div>` : ''}
      <h3>${g.late ? 'That date has passed. Reach it by' : 'Reach it by'}</h3><div class="chips gld">${GOAL_IN.map(([k, n]) => `<button type="button" class="chip" data-a="goalIn" ${at} data-v="${k}" ${press(on(k))}>${n}</button>`).join('')}<button type="button" class="chip" data-a="goalDate" ${at} ${press(!!x.by && !GOAL_IN.some(([k]) => on(k)))}>${icon('cal')}${x.by && !GOAL_IN.some(([k]) => on(k)) ? esc(goalBy(x)) : 'Pick a date'}</button></div>
      ${g.a ? `<p class="gls">${g.pace > 1 ? `${esc(g.a.name)} grew by about <b class="num">${roundly(g.pace)}</b> a month in the last six months. ${g.when ? `At that pace you’d get there around <b>${esc(goalMon(g.when))}</b>` : 'At that pace it would take more than ten years'}${g.each ? (g.ok ? ', in time.' : `, so the date needs about ${roundly(Math.max(0, g.need - g.pace))} more a month.`) : '.'}` : `${esc(g.a.name)} hasn’t grown in the last six months, so there’s no usual pace to go by.`}</p>` : ''}`;
  openSheet(x.name, `<div class="glt">${goalRing(g, true)}<span><b class="num">${money(g.v)}</b><span class="small mut num">of ${money(g.t)}${g.a ? '<br>in ' + esc(g.a.name) : ''}</span>${g.done ? '' : `<span class="small num">${money(g.left)} to go</span>`}</span></div>${plan}<div class="foot"><button type="button" class="b${g.done ? ' p' : ''}" data-a="goal" ${at}>${g.done ? 'Set a higher target' : 'Edit goal'}</button></div>`, 'goal:' + id, () => goalSheet(id));
}
const goalSet = (id, by) => { const x = byId('goals', id); if (!x) return; x.by = by; saveS(); goalSheet(id) };
Object.assign(ACT, {
  goalSee: d => goalSheet(d.id), goalIn: d => goalSet(d.id, onDay(addM(thisMonth(), +d.v), +today().slice(8))),
  goalDate: d => { const x = byId('goals', d.id); pickDate('Reach it by', x.name, x.by || onDay(addM(thisMonth(), 6), +today().slice(8)), v => v > today() ? goalSet(d.id, v) : toast('Pick a day after today')) },
});
