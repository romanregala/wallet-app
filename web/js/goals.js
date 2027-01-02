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
/* Goals in use. A goal put away has `arch`, the day, and `end`, what it had then. */
const goalsOn = () => S.goals.filter(x => !x.arch);
/* How the money in one account is divided between the goals that follow it. A goal alone has all of it. With more, each has its `part`, set by hand;
   one without a part is filled from what is left, in the order they were added. of: { goal id: pesos }, rest: for no goal yet, short: how much less there is than was divided */
const goalShare = id => cached('gshare:' + id, () => {
  const a = acct(id), l = goalsOn().filter(x => x.acct === id), bal = a ? r2(balPhp(a)) : 0, o = { l, bal, of: {}, rest: 0, short: 0, left: 0 }; if (l.length < 2) { if (l[0]) o.of[l[0].id] = bal; return o }
  let m = Math.max(0, bal); const give = (x, v) => { v = r2(Math.min(v, m)); o.of[x.id] = v; m = r2(m - v) }, set = l.filter(x => x.part != null);
  for (const x of set) give(x, +x.part); for (const x of l) if (x.part == null) give(x, +x.target || 0);
  o.rest = m; o.short = Math.max(0, r2(set.reduce((s, x) => s + +x.part, 0) - Math.max(0, bal))); o.left = l.reduce((s, x) => s + Math.max(0, x.target - o.of[x.id]), 0); return o;
});
/* Everything shown about one goal. each: what to set aside, per: 'payday' or 'month'; when: the month it would be reached at the usual pace */
function goalOf(x) {
  const a = acct(x.acct), sh = a && !x.arch ? goalShare(a.id) : null, v = x.arch ? +x.end || 0 : a ? sh.of[x.id] : +x.saved || 0, t = +x.target || 0, left = r2(t - v), done = t > 0 && left <= 0, p = t > 0 ? Math.min(100, Math.max(0, v / t * 100)) : 0, many = sh?.l.length > 1, pace = a ? goalPace(a.id) * (many ? sh.left ? Math.max(0, left) / sh.left : 0 : 1) : 0, o = { x, a, many, v, t, left, done, p: done ? 100 : Math.min(99, Math.floor(p)), pace };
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
const goalRow = x => { const g = goalOf(x), h = `<button class="line glr" data-a="goalSee" data-id="${esc(x.id)}">${goalRing(g)}<span><span class="t">${esc(x.name)}</span><span class="small mut num">${roundly(g.v)} of ${roundly(g.t)}</span><span class="small num glm">${goalSay(g)}</span></span>${g.done && !x.arch ? '' : `<span class="chev flat">${icon('chev')}</span>`}</button>`; return g.done && !x.arch ? `<div class="glw">${h}<button type="button" class="b s" data-a="goalArch" data-id="${esc(x.id)}" aria-label="Archive ${esc(x.name)}">Archive</button></div>` : h };
/* An account that several goals follow: who has how much of it */
const GOAL_COL = ['#1b7a4b', '#6a3fc0', '#b26a00', '#0b57d0', '#a3305f', '#00707a'];
function goalSplit(id) {
  const a = acct(id), s = goalShare(id), part = s.l.map((x, i) => [x.name, s.of[x.id], GOAL_COL[i % 6]]); if (s.rest > .5) part.push(['Not for a goal yet', s.rest, 'var(--mut)']);
  return `<div class="panel gsp" data-fold="bud-gs${esc(id)}"><div class="row">${acctIc(a)}<span><b>${esc(a.name)}</b><span class="small mut num">${money(s.bal)}</span></span></div><div class="gsb" aria-hidden="true">${part.map(([, v, c]) => v > 0 ? `<i style="flex:${v};background:${c}"></i>` : '').join('')}</div>${part.map(([n, v, c]) => `<div class="gsk"><i style="background:${c}"></i><span>${esc(n)}</span><b class="num">${money(v)}</b></div>`).join('')}${s.short > .5 ? `<p class="small out">The account has ${money(s.short)} less than you divided.</p>` : ''}<button type="button" class="b wide" data-a="goalDiv" data-id="${esc(id)}">Divide it</button></div>`;
}
const goalSplits = () => [...new Set(goalsOn().map(x => x.acct))].filter(id => acct(id) && goalShare(id).l.length > 1).map(goalSplit).join('');
function goalDiv(id) {
  const a = acct(id), s = goalShare(id); if (!a) return closeSheet();
  ask('Divide ' + a.name, [['', '', '', { html: `<p class="mut sec">${money(s.bal)} is in this account. Type how much of it is for each goal. No money moves.</p>` }], ...s.l.map(x => ['g_' + x.id, x.name, r2(s.of[x.id]) || '', { num: 1, ph: '0' }]), ['', '', '', { html: '<p class="mvs" id="gdS" role="status"></p>' }]], v => {
    const l = s.l.map(x => [x.id, calc(v['g_' + x.id] || '0')]); if (l.some(x => !(x[1] >= 0))) return toast('One of the amounts is not a number'); const over = r2(l.reduce((n, x) => n + x[1], 0) - Math.max(0, s.bal)); if (over > .005) return toast(`That is ${money(over)} more than the account has`);
    for (const [k, n] of l) { const x = byId('goals', k); if (x) x.part = r2(n) } saveS(); goBack(); toast('Divided');
  }); goalDivSay();
}
function goalDivSay() {
  const e = $('#gdS'); if (!e) return; const l = $$('#ask [data-f^=g_]'), id = byId('goals', l[0]?.dataset.f.slice(2))?.acct, n = r2(Math.max(0, goalShare(id).bal) - l.reduce((s, x) => s + (calc(x.value || '0') || 0), 0));
  e.textContent = n < 0 ? `${money(-n)} more than the account has` : n ? `${money(n)} not for a goal yet` : 'All of it has a goal'; e.classList.toggle('out', n < 0);
}
document.addEventListener('input', e => { if (e.target.dataset.f?.startsWith('g_') && $('#gdS')) goalDivSay() });
function goalArch(id) {
  const x = byId('goals', id); if (!x || x.arch) return; const end = r2(goalOf(x).v); Object.assign(x, { arch: today(), end }); saveS(); closeSheet();
  toast(`${x.name} is in the archive`, () => { const y = byId('goals', id); if (y) { delete y.arch; delete y.end; saveS() } });
}
function goalBack(id) {
  const x = byId('goals', id), was = x && { arch: x.arch, end: x.end }; if (!was?.arch) return; delete x.arch; delete x.end; V.bud = ''; saveS(); closeSheet();
  toast(`${x.name} is in use again`, () => { const y = byId('goals', id); if (y) { Object.assign(y, was); saveS() } });
}
const goalList = () => `<div class="row"><h2>Goals${hq('goal')}</h2><span class="sp"></span></div>${goalsOn().map(goalRow).join('') || '<p class="empty">No goals yet. Pick what you’re saving for, and it works out how much to set aside each payday.</p>'}`;
const GOAL_IN = [[3, '3 months'], [6, '6 months'], [12, '1 year'], [24, '2 years']];
function goalSheet(id) {
  const x = byId('goals', id); if (!x) return closeSheet(); const g = goalOf(x), at = `data-id="${esc(id)}"`, on = k => x.by === onDay(addM(thisMonth(), k), +today().slice(8));
  const plan = x.arch ? `<p class="gls">You put this away on ${esc(fdate(x.arch))}.</p>` : g.done ? `<p class="gls">You reached it${g.left < -.5 ? `, and you’re ${money(-g.left)} above it` : ''}. To keep going, set a higher target.</p>`
    : `${g.each ? `<div class="gle"><span class="small mut">Set aside each ${g.per}</span><b class="num">${money(g.each)}</b><span class="small mut">${g.n} ${g.per}${g.n === 1 ? '' : 's'} until ${esc(goalBy(x))}</span></div>` : ''}
      <h3>${g.late ? 'That date has passed. Reach it by' : 'Reach it by'}</h3><div class="chips gld">${GOAL_IN.map(([k, n]) => `<button type="button" class="chip" data-a="goalIn" ${at} data-v="${k}" ${press(on(k))}>${n}</button>`).join('')}<button type="button" class="chip" data-a="goalDate" ${at} ${press(!!x.by && !GOAL_IN.some(([k]) => on(k)))}>${icon('cal')}${x.by && !GOAL_IN.some(([k]) => on(k)) ? esc(goalBy(x)) : 'Pick a date'}</button></div>
      ${g.a ? `<p class="gls">${g.pace > 1 ? `${esc(g.a.name)} grew by about <b class="num">${roundly(g.pace)}</b> a month in the last six months${g.many ? ', as this goal’s share of it' : ''}. ${g.when ? `At that pace you’d get there around <b>${esc(goalMon(g.when))}</b>` : 'At that pace it would take more than ten years'}${g.each ? (g.ok ? ', in time.' : `, so the date needs about ${roundly(Math.max(0, g.need - g.pace))} more a month.`) : '.'}` : `${esc(g.a.name)} hasn’t grown in the last six months, so there’s no usual pace to go by.`}</p>` : ''}`;
  openSheet(x.name, `<div class="glt">${goalRing(g, true)}<span><b class="num">${money(g.v)}</b><span class="small mut num">of ${money(g.t)}${g.a ? '<br>in ' + esc(g.a.name) : ''}</span>${g.done || x.arch ? '' : `<span class="small num">${money(g.left)} to go</span>`}</span></div>${plan}${g.many ? `<button type="button" class="b wide mvb" data-a="goalDiv" data-id="${esc(g.a.id)}">${icon('swap')}<span>Divide ${esc(g.a.name)}</span></button>` : ''}<div class="pya sec">${x.arch ? `<button type="button" class="b" data-a="goalBack" ${at}>${icon('swap')}Use again</button><button type="button" class="b" data-a="goalDel" ${at}>${icon('bin')}Delete</button>` : `<button type="button" class="b" data-a="goal" ${at}>${icon('pen')}${g.done ? 'Set a higher target' : 'Edit'}</button><button type="button" class="b${g.done ? ' p' : ''}" data-a="goalArch" ${at}>${icon('arch')}Archive</button>`}</div>`, 'goal:' + id, () => goalSheet(id));
}
const goalSet = (id, by) => { const x = byId('goals', id); if (!x) return; x.by = by; saveS(); goalSheet(id) };
Object.assign(ACT, {
  goalSee: d => goalSheet(d.id), goalDiv: d => goalDiv(d.id), goalArch: d => goalArch(d.id), goalBack: d => goalBack(d.id), goalDel: d => drop('goals', d.id)(), goalIn: d => goalSet(d.id, onDay(addM(thisMonth(), +d.v), +today().slice(8))),
  goalDate: d => { const x = byId('goals', d.id); pickDate('Reach it by', x.name, x.by || onDay(addM(thisMonth(), 6), +today().slice(8)), v => v > today() ? goalSet(d.id, v) : toast('Pick a day after today')) },
});
