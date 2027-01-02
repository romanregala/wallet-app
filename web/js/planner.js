/* The money planner: how to divide a salary until the next payday, what the months ahead need, and what is worth doing next.
   Fixed rules on the records of this device; nothing is sent anywhere and no money is moved.
   S.planner = { now, pref, aside }
   now:   the plan in use { from: the salary's date, amt, until, per: daily spending a day, later: { key: amt }, goals: { id: amt }, cover }
   pref:  what was typed last time { per, goals }, the start of the next plan
   aside: { key: { from: amt } }, what earlier plans set aside for a payment that is still to come */
P.target = 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7.500a4.500 4.500 0 1 0 0 9a4.500 4.500 0 0 0 0-9M12 12h.01';
const MP_EVERY = 10, MP_AHEAD = 6; // daily spending is rounded to this; how many months ahead are looked at
const mpDay = (d, n) => dstr(new Date(+new Date(d + 'T12:00') + n * 864e5));
const mpS = () => { const s = S.planner || {}; return { now: s.now || null, pref: s.pref || {}, aside: s.aside || {} } };
/* The salary to divide: the one that came in, or before that the next one, by what usually comes */
const mpBase = () => cached('mpBase', () => {
  const last = txs().find(isPay), n = nextPay(), t = today(), after = d => { for (let k = 0; k < 3; k++) for (const x of payDays()) { const y = onDay(addM(ym(d), k), x); if (dayGap(d, y) > 7) return y } return mpDay(d, 15) };
  if (last && last.date <= t && dayGap(last.date, t) <= 20 && (!n || n.date > t)) return { recent: true, from: last.date, until: n && dayGap(last.date, n.date) > 3 ? n.date : after(last.date) > t ? after(last.date) : mpDay(t, 7), amt: r2(txs().filter(x => isPay(x) && x.date <= last.date && dayGap(x.date, last.date) <= 3).reduce((a, x) => a + x.php, 0)) };
  const u = usualPay(); if (!u) return null; const from = n?.date || t; return { recent: false, from, until: after(from), amt: u };
});
/* Everyday spending a day: the middle month of the last six, without bills, planned payments and trips */
const mpEveryday = t => t.type === 'expense' && !t.plan && !t.inst && !t.part && !t.labels?.length && !BILLS.test(t.cat || '');
const mpUsual = () => cached('mpUsual', () => { const l = [1, 2, 3, 4, 5, 6].map(k => addM(thisMonth(), -k)).filter(m => byMonth()[m]).map(m => total(stat(monthTx(m)).filter(mpEveryday))); return l.length ? Math.round(middle(l) / 30.4 / MP_EVERY) * MP_EVERY : 0 });
/* Planned payments that take money: not income, nor a move between one's own daily accounts, which only passes through */
const mpOut = p => p.php > 0 && !planIn(p) && !(p.type === 'transfer' && acct(p.to) && !isCard(acct(p.to)) && acct(p.to).kind !== 'Savings' && (!noNet(acct(p.to)) || S.plans.some(q => q.type === 'expense' && q.acct === p.to)));
const mpOdd = p => p.unit === 'y' || (+p.every || 1) > 1 || p.until === p.next, mpKey = p => p.id + '|' + p.date; // not one of the monthly ones
const mpAside = (key, but) => r2(Object.entries(mpS().aside[key] || {}).reduce((a, [f, v]) => a + (f === but ? 0 : v), 0));
const mpDues = () => cached('mpDues', () => due(31 * MP_AHEAD).filter(mpOut));
/* The bills of a period: what is still due, what was paid since the salary, and what accounts kept for a bill already hold */
function mpBills(b) {
  const l = mpDues().filter(p => p.date < b.until && (b.recent || p.date >= b.from)), paid = b.recent ? txs().filter(t => t.date >= b.from && t.date <= today() && (t.plan && (t.type === 'expense' || t.type === 'transfer' && mpOut(t) || t.type === 'person' && t.dir !== 'in') || !t.plan && t.type === 'transfer' && acct(t.to) && isCard(acct(t.to)))) : [];
  let has = 0; for (const id of new Set(l.map(p => p.acct))) { const a = acct(id); if (a && !a.archived && noNet(a)) has += Math.min(Math.max(0, balPhp(a)), l.filter(p => p.acct === id).reduce((s, p) => s + p.php, 0)) }
  for (const p of l) if (p.acct && !(acct(p.acct) && noNet(acct(p.acct)))) has += Math.min(p.php, mpAside(mpKey(p), b.from));
  const rest = l.reduce((s, p) => s + p.php, 0), done = paid.reduce((s, t) => s + t.php, 0); return { l, paid, has: r2(has), rest: r2(rest), done: r2(done), sum: r2(rest + done - has), n: l.length + paid.length };
}
/* Bigger payments after the next payday, spread over the salaries before them */
const mpLater = b => mpDues().filter(p => mpOdd(p) && p.date >= b.until && p.php >= 1000).map(p => { const n = Math.max(1, paysUntil(mpDay(p.date, -1)) + (b.recent ? 1 : 0)), left = Math.max(0, r2(p.php - mpAside(mpKey(p), b.from))); return { key: mpKey(p), name: p.name, date: p.date, php: p.php, left, n, want: Math.ceil(left / n / 10) * 10 } }).filter(x => x.left > 0).slice(0, 4);
const mpGoals = b => {
  const l = goalsOn().map(goalOf).filter(g => g.t > 0 && !g.done), open = l.filter(g => !g.each), share = Math.floor(b.amt * .1 / Math.max(1, open.length) / 100) * 100, pays = Math.max(1, payDays().length);
  return l.map(g => { const own = g.a ? mpDues().filter(p => p.type === 'transfer' && p.to === g.a.id && p.date < b.until && (b.recent || p.date >= b.from)).reduce((s, p) => s + p.php, 0) : 0, want = g.each ? g.per === 'month' ? g.each / pays : g.each : share; return { id: g.x.id, name: g.x.name, g, want: Math.min(g.left, Math.max(0, Math.ceil((want - own) / 10) * 10)) } });
};
/* The whole plan. `ed` is what is being changed by hand; without it the plan in use counts, and else a suggestion:
   bills first, then daily spending, then bigger payments later, then goals. What is left is free. */
function mpPlan(ed) {
  const b0 = mpBase(); if (!b0) return null; const s = mpS(), now = s.now?.from === b0.from && b0.recent ? s.now : null, set = ed || now, b = { ...b0, amt: set?.amt ?? b0.amt };
  if (now && !ed && now.until > today()) b.until = now.until; const days = Math.max(1, dayGap(b.from, b.until)), bills = mpBills(b), later = mpLater(b), goals = mpGoals(b);
  const spent = b.recent ? r2(total(stat(txs().filter(t => t.date >= b.from && t.date <= today() && mpEveryday(t))))) : 0, cash = b.recent ? total(txs().filter(t => t.date >= b.from && t.date <= today() && mpEveryday(t) && acct(t.acct) && !isCard(acct(t.acct)))) : 0, w = worth();
  const had = b.recent ? Math.max(0, r2(w.day - w.held.sum + cash + bills.done - b0.amt)) : Math.max(0, r2(w.day - w.held.sum - mpDues().filter(p => p.date < b.from).reduce((a, p) => a + p.php, 0) - mpUsual() * Math.max(0, dayGap(today(), b.from))));
  const usual = s.pref.per ?? mpUsual(), o = { ...b, days, bills, had, usual, spent, used: !!now, edited: !!ed };
  const cap = (n, left) => Math.max(0, Math.min(n, Math.floor(left)));
  if (set) { o.per = set.per; o.day = r2(set.per * days); for (const x of later) x.amt = set.later[x.key] ?? 0; for (const x of goals) x.amt = set.goals[x.id] ?? 0; o.cover = ed || set.cover === undefined ? Math.min(had, Math.max(0, r2(bills.sum + o.day - b.amt))) : set.cover }
  else {
    o.cover = Math.min(had, Math.max(0, r2(bills.sum + usual * days - b.amt))); let left = r2(b.amt + o.cover - bills.sum); o.per = Math.max(0, Math.min(usual, Math.floor(left / days / MP_EVERY) * MP_EVERY)); o.day = r2(o.per * days); left = o.per < usual ? 0 : r2(left - o.day);
    // nothing is saved while everyday needs come up short
    for (const x of later) { x.amt = cap(x.want, left); left -= x.amt } for (const x of goals) { x.amt = cap(s.pref.goals?.[x.id] ?? x.want, left); left -= x.amt }
  }
  o.later = later; o.goals = goals; o.save = r2([...later, ...goals].reduce((a, x) => a + x.amt, 0)); o.free = r2(b.amt + o.cover - bills.sum - o.day - o.save); o.short = Math.max(0, r2(bills.sum - b.amt - had)); return o;
}
/* What went into the goals' accounts since the salary */
const mpMoved = o => r2(o.goals.filter(x => x.g.a && x.amt > 0).reduce((s, x) => s + txs().filter(t => t.type === 'transfer' && t.to === x.g.a.id && t.date >= o.from && t.date <= today()).reduce((a, t) => a + t.php, 0), 0));
/* The next three months. Card payments stay out, as they depend on what is bought until then. */
const mpMonths = () => [1, 2, 3].map(k => { const m = addM(thisMonth(), k), l = mpDues().filter(p => ym(p.date) === m && !(p.type === 'transfer' && acct(p.to) && isCard(acct(p.to)))), odd = l.filter(mpOdd).sort((a, b) => b.php - a.php), sum = x => r2(x.reduce((a, p) => a + p.php, 0)), inst = r2(insts().reduce((s, x) => s + x.parts.reduce((a, p) => a + (!p.off && ym(p.date) === m ? p.php : 0), 0), 0)); return { m, l, odd, inst, all: r2(sum(l) + inst), usual: r2(sum(l.filter(p => !mpOdd(p))) + inst) } });
/* At most three, the most pressing first. Each opens the place to do it. */
function mpTips(o) {
  const out = [], late = due(0).filter(p => p.date < today() && !planIn(p)), min = live().find(a => isCard(a) && a.pay === 'min' && cardOwed(a.id) > .5);
  if (late.length) out.push({ i: 'warn', c: '#b3261e', t: 'Pay what’s late first', x: late.length > 2 ? `${late[0].name}, ${late[1].name} and ${late.length - 2} more` : andList(late.map(x => x.name)), go: 'planned' });
  if (o && o.short > 0 && worth().card < -.5) out.push({ i: 'bank', c: '#b26a00', t: 'Cards before savings', x: `You owe ${roundly(-worth().card)} on cards. Paying that down first avoids interest.`, go: 'planned' });
  if (min) out.push({ i: 'bank', c: '#b26a00', t: 'Pay the full card statement', x: `${min.name} is set to the minimum. Paying only that adds interest.`, go: 'planned' });
  const f = goalsOn().map(goalOf).find(g => /emergency/i.test(g.x.name)), saved = f ? f.v : live().filter(a => a.kind === 'Savings').reduce((a, x) => a + Math.max(0, balPhp(x)), 0), ms = [1, 2, 3, 4, 5, 6].map(k => addM(thisMonth(), -k)).filter(m => byMonth()[m]), month = middle(ms.map(m => total(stat(spentIn(m))))), n = month > 0 ? saved / month : 9;
  if (n < 3) out.push({ i: 'flag', c: '#6a3fc0', t: 'Build your emergency fund', x: `${f ? 'It covers' : 'Your savings cover'} ${n < .1 ? 'less than a week' : `${n.toFixed(1)} month${n.toFixed(1) === '1.0' ? '' : 's'}`} of spending. Three months is a common first goal.`, go: 'budgets' });
  const loose = goalsOn().map(goalOf).filter(g => g.t > 0 && !g.done && !g.each); if (loose.length) out.push({ i: 'cal', c: '#1b7a4b', t: `Pick a date for ${loose[0].x.name}`, x: 'Then the planner knows how much it needs each payday.', goal: loose[0].x.id });
  else if (!goalsOn().length) out.push({ i: 'flag', c: '#1b7a4b', t: 'Add a savings goal', x: 'The planner then sets money aside for it each payday.', go: 'budgets' });
  return out.slice(0, 3);
}

const mpNames = l => esc(l.length > 2 ? `${l[0].name}, ${l[1].name} and ${l.length - 2} more` : andList(l.map(x => x.name)));
const MPC = { bills: 'light-dark(#b26a00,#c98500)', day: 'light-dark(#0a8a5a,#1fa36f)', save: 'light-dark(#6a3fc0,#a06ee0)', free: 'light-dark(#1d8fe0,#2ba3c9)' }, mpDate = d => fdate(d, { month: 'long', day: 'numeric' });
const mpRow = (k, i, t, x, v, a = '') => `<${a ? `button type="button" ${a}` : 'div'} class="mpr" style="--c:${MPC[k] || k}"><span class="mpi">${icon(i)}</span><span class="mpx"><b>${t}</b><small>${x}</small></span>${v === '' ? '' : `<b class="num${v < 0 ? ' out' : ''}">${roundly(v)}</b>`}${a ? `<span class="chev flat">${icon('chev')}</span>` : ''}</${a ? 'button' : 'div'}>`;
function mpCard(o) {
  const l = mpDay(o.until, 0), left = Math.max(0, dayGap(today(), l)), b = o.bills, w = [[b.sum, 'bills'], [o.day, 'day'], [o.save, 'save'], [o.free, 'free']], saves = [...o.later, ...o.goals].filter(x => x.amt > 0), moved = o.used ? mpMoved(o) : 0, perLeft = Math.max(0, (o.day - o.spent) / Math.max(1, left));
  const over = o.free < -.5;
  return `<section class="panel mpc"><div class="row"><h2>${o.recent ? 'Your' : 'Your next'} ${roundly(o.amt)} salary</h2>${hq('planner')}<span class="sp"></span>${o.used ? '<span class="tag netg">In use</span>' : ''}</div><p class="small mut">${o.recent ? `To last until ${mpDate(l)}, ${nOf(o.used ? left : o.days, 'day')}${o.used ? ' left' : ''}` : `Expected ${mpDate(o.from)}. A look ahead, until ${mpDate(l)}`}</p>
    <div class="mpb" aria-hidden="true">${w.filter(([n]) => n > .5).map(([n, k]) => `<i style="flex:${n};--c:${MPC[k]}"></i>`).join('')}</div>
    ${mpRow('bills', 'cal', 'Bills and cards', b.n ? `${o.recent && b.paid.length ? `${b.paid.length} of ${b.n} paid` : `${b.n} due before ${mpDate(l)}`}${b.has > .5 ? `, ${roundly(b.has)} already set aside` : ''}` : `Nothing planned before ${mpDate(l)}`, b.sum, 'data-a="mpBills"')}
    ${mpRow('day', 'wallet', 'Daily spending', o.used ? `${roundly(o.spent)} spent. ${o.spent > o.day ? 'Over by ' + roundly(o.spent - o.day) : `About ${roundly(perLeft)} a day left`}` : `About ${roundly(o.per)} a day${o.per === o.usual ? ', your usual' : o.per < o.usual ? `, less than your usual ${roundly(o.usual)}` : ''}`, o.day)}
    ${mpRow('save', 'flag', 'Savings', `${saves.length ? mpNames(saves) : o.goals.length || o.later.length ? 'Nothing left for it this time' : 'No goals yet'}${moved > .5 ? `, ${roundly(moved)} moved` : ''}`, o.save)}
    ${mpRow('free', 'spark', over ? 'Over the salary' : 'Free money', over ? 'Lower something to fit' : 'Yours to enjoy or keep', o.free)}
    ${o.short > .5 ? `<p class="mpw">${icon('warn')}<span>Bills and cards need ${roundly(o.short)} more than this salary and your daily accounts have. Look at which can wait, or use savings.</span></p>` : o.cover > .5 ? `<p class="mpw i">${icon('wallet')}<span>${roundly(o.cover)} of this comes from what you already had in your daily accounts.</span></p>` : ''}
    <div class="mpg">${o.recent ? `<button type="button" class="b${o.used ? ' p' : ''}" data-a="mpEdit">Change${o.used ? ' the plan' : ''}</button>${o.used ? '' : '<button type="button" class="b p" data-a="mpUse">Use this plan</button>'}` : '<p class="small mut">Add your salary when it arrives, and you can use the plan from here.</p>'}</div></section>`;
}
function mpAheadBox(o) {
  const l = mpMonths(), next = o.later[0];
  return `<section class="panel"><h2>Months ahead</h2>${l.map(x => `<div class="mpm"><span>${esc(mName(x.m, { month: 'short' }))}</span><span class="mpx"><b>${x.odd.length ? mpNames(x.odd) : x.l.length ? 'Your usual bills' : x.inst ? 'Card installments' : 'Nothing planned'}</b><small>${x.odd.length ? `${x.odd.length === 1 ? `${roundly(x.odd[0].php)} on ${mpDate(x.odd[0].date)}` : roundly(x.all - x.usual) + ' in all'}${x.usual ? `, on top of ${roundly(x.usual)} in usual bills` : ''}` : x.inst && !x.l.length ? '' : nOf(x.l.length, 'payment')}${x.inst ? `${x.l.length || x.odd.length ? ', ' : ''}${roundly(x.inst)} in installments` : ''}</small></span><b class="num">${roundly(x.all)}</b></div>`).join('')}
    ${next ? `<p class="mpw">${icon('cal')}<span>${esc(next.name)} needs ${roundly(next.left)} by ${mpDate(next.date)}. ${next.n > 1 ? `Setting aside ${roundly(next.want)} from ${o.recent ? 'this salary and ' : ''}${next.n - (o.recent ? 1 : 0) === 1 ? 'the next one' : `each of the next ${next.n - (o.recent ? 1 : 0)}`} covers it.` : 'This salary has to cover it.'}</span></p>` : ''}<p class="small mut">From Planned. Card payments aren’t included, as they depend on what you buy${l.some(x => x.inst) ? ', only your installments' : ''}.</p></section>`;
}
function mpPage() {
  const o = mpPlan(); if (!o) return `<section class="panel"><h2>Plan your salary</h2><p class="mut" style="margin:8px 0 14px">Record a salary as income, with a category that has “Salary” in its name. The planner then shows how to divide it until the next payday.</p><button type="button" class="b p" data-a="mpPay">Add a salary</button></section>`;
  const t = mpTips(o); return `<div class="pack">${mpCard(o)}${mpAheadBox(o)}${t.length ? `<section class="panel"><h2>Worth doing next</h2>${t.map(x => mpRow(x.c, x.i, esc(x.t), esc(x.x), '', x.goal ? `data-a="goalSee" data-id="${esc(x.goal)}"` : `data-go="${x.go}"`)).join('')}</section>` : ''}</div><p class="small mut mpn">Worked out from your own records with simple rules. Wallet doesn’t move money, and this isn’t investment advice.</p>`;
}
/* On Home, for a week after a salary comes in, until its plan is used */
const planBox = () => { const b = mpBase(); return !b?.recent || dayGap(b.from, today()) > 7 || mpS().now?.from === b.from || local.get('pl2-mpno') === b.from ? '' : `<div class="panel safe mph"><button type="button" class="nb" data-go="planner"><span class="mpi" style="--c:${MPC.save}">${icon('target')}</span><span class="sx"><b>Your salary is in</b><span class="small mut">See a plan for your ${roundly(b.amt)}</span></span></button><button type="button" class="b x" data-a="mpNo" aria-label="Hide this">${icon('x')}</button></div>` };

/* Changing the plan. MPE holds what is typed until it is saved. */
let MPE = null;
const mpOf = o => ({ amt: o.amt, per: o.per, later: Object.fromEntries(o.later.map(x => [x.key, x.amt])), goals: Object.fromEntries(o.goals.map(x => [x.id, x.amt])) });
const mpStep = (k, id, v, step, n) => `<span class="mps"><button type="button" data-a="mpStep" data-k="${k}" data-id="${esc(id)}" data-v="${-step}" aria-label="Less for ${esc(n)}">−</button><input data-mp="${k}" data-id="${esc(id)}" inputmode="decimal" autocomplete="off" maxlength="12" value="${esc(v)}" aria-label="${esc(n)}"><button type="button" data-a="mpStep" data-k="${k}" data-id="${esc(id)}" data-v="${step}" aria-label="More for ${esc(n)}">+</button></span>`;
function mpSheet(again) {
  if (!again || !MPE) MPE = mpOf(mpPlan()); const o = mpPlan(MPE), row = (t, x, r) => `<div class="mpe"><span class="mpx"><b>${t}</b><small>${x}</small></span>${r}</div>`;
  openSheet('Change the plan', `${row('Salary to divide', 'Type less to keep some out', `<span class="mps one"><input data-mp="amt" data-id="" inputmode="decimal" autocomplete="off" maxlength="12" value="${esc(o.amt)}" aria-label="Salary to divide"></span>`)}
   ${row('Bills and cards', 'From Planned and your cards', `<b class="num">${roundly(o.bills.sum)}</b>`)}
   ${row('Daily spending, a day', '<span id="mpDy"></span>', mpStep('per', '', o.per, 50, 'daily spending'))}
   ${o.later.map(x => row(esc(x.name), `${roundly(x.left)} by ${dayTxt(x.date)}`, mpStep('later', x.key, x.amt, 100, x.name))).join('')}
   ${o.goals.map(x => row(esc(x.name), `${roundly(x.g.v)} of ${roundly(x.g.t)}`, mpStep('goals', x.id, x.amt, 100, x.name))).join('')}
   ${o.goals.length ? '' : '<p class="small mut" style="margin:12px 0">Add a goal in Budgets, and it shows up here.</p>'}<p class="mpw i" id="mpFr"></p><p class="small mut" style="margin-bottom:12px">Wallet starts from this plan next payday.</p><div class="foot"><button type="button" class="b p" data-a="mpSave">Save the plan</button></div>`, 'mpedit', () => mpSheet(true)); mpSync();
}
function mpSync() {
  if (!$('#mpFr')) return; const o = mpPlan(MPE), over = o.free < -.5; $('#mpDy').textContent = `${roundly(o.day)} for ${nOf(o.days, 'day')}`; const e = $('#mpFr'); e.classList.toggle('i', !over);
  e.innerHTML = `<span>${over ? `That’s <b class="num">${roundly(-o.free)}</b> more than you have. Lower something to fit.` : `Free money left: <b class="num">${roundly(o.free)}</b>`}${o.cover > .5 ? `<small>${roundly(o.cover)} comes from what you already had</small>` : ''}</span>`;
}
const mpPut = (k, id, v) => { v = Math.max(0, r2(calc(v) || 0)); if (k === 'later' || k === 'goals') MPE[k][id] = v; else MPE[k] = v };
function mpKeep(ed) { // saves the plan as the one in use, and gives the way back
  const o = mpPlan(ed), was = S.planner ? clone(S.planner) : undefined, s = mpS(), v = mpOf(o), aside = clone(s.aside), old = mpDay(today(), -60);
  for (const k of Object.keys(aside)) { delete aside[k][o.from]; if (k.split('|')[1] < old || !Object.keys(aside[k]).length) delete aside[k] } for (const x of o.later) if (x.amt > 0) (aside[x.key] = aside[x.key] || {})[o.from] = x.amt;
  S.planner = { now: { from: o.from, until: o.until, cover: o.cover, ...v }, pref: ed ? { per: v.per, goals: v.goals } : s.pref, aside }; saveS(); toast(ed ? 'Plan saved' : 'Plan in use', () => { S.planner = was; if (!was) delete S.planner; saveS() });
}
Object.assign(ACT, {
  mpUse: () => mpKeep(), mpEdit: () => mpSheet(), mpSave: () => { const e = MPE; MPE = null; closeSheet(); mpKeep(e) }, mpNo: () => { local.set('pl2-mpno', mpBase().from); render() }, mpPay: () => openForm({ type: 'income', cat: S.cats.income.find(c => /salary/i.test(c)) }, true),
  mpStep: d => { const e = [...document.querySelectorAll('[data-mp]')].find(x => x.dataset.mp === d.k && x.dataset.id === d.id); e.value = Math.max(0, r2((calc(e.value) || 0) + +d.v)); mpPut(d.k, d.id, e.value); mpSync() },
  mpBills: () => { const o = mpPlan(), b = o.bills; openSheet('Bills and cards', `<p class="mut">${roundly(b.sum)} until ${mpDate(o.until)}${b.has > .5 ? `, after ${roundly(b.has)} that is already set aside for them` : ''}.</p>${b.l.length ? `<h3 style="margin-top:16px">Still to pay</h3>${b.l.map(payRow).join('')}` : ''}${b.paid.length ? `<h3 style="margin-top:16px">Paid since your salary</h3>${b.paid.map(t => txRow(t, true)).join('')}` : ''}${b.n ? '' : '<p class="empty">Nothing planned until then. Add your bills in Planned, and they show up here.</p>'}`, 'mpbills', ACT.mpBills) },
});
document.addEventListener('input', e => { const d = e.target.dataset; if (d?.mp && MPE) { mpPut(d.mp, d.id, e.target.value); mpSync() } });
