/* The Insurance page: what each policy gives, what all of them cost in a year, what would be paid if something happens, and what is
   left to do. Policies are typed in by hand or read from a small file; Wallet never asks an insurer anything.
   S.policies: { id, name, co, kind, st: on | paid | end, plan, acct, find, year, no, start, pay, until, who, tel, gives: [{ k, amt, t, opt, fund }], yes: [], no2: [], claim: [], tip }
     plan: the planned payment it follows; find: words in the notes of its payments, when it has no plan; year: a yearly cost, when it has no plan;
     pay: last payment; until: covered until; gives.opt: only in some cases, so it is never added up; gives.fund: the value of a fund comes on top
   S.insDo: what is left to do, [{ id, t, x, by, p: policy id, done }] */
const COV_KIND = { life: ['Life', 'umb', '#257de0', '#338ced'], ci: ['Critical illness', 'heartI', '#f47230', '#e76624'], hosp: ['Health', 'plusH', '#00b894', '#00a888'], mem: ['Memorial', 'candleI', '#f2a600', '#d28e05'], home: ['Home', 'home', '#ee7fac', '#e24d8b'], other: ['Other', 'spark', '#008a17', '#0aac23'] }; // name, icon, chart color in light and dark
const COV_K = [['death', 'If you die', 'ppl'], ['acc', 'If it’s an accident', 'warn'], ['ci', 'Serious illness', 'heartI'], ['dis', 'You can’t work again', 'bandI'], ['hosp', 'Hospital stay', 'plusH'], ['fun', 'Funeral', 'candleI']]; // what can happen
Object.assign(P, { cross: 'M6.500 6.500l11 11M17.500 6.500l-11 11', heartI: 'M12 20S4 15.200 4 9.300A4.300 4.300 0 0 1 12 7.200 4.300 4.300 0 0 1 20 9.300C20 15.200 12 20 12 20z', plusH: 'M5 4.500h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM12 8.500v7M8.500 12h7', candleI: 'M9 11.500h6V21H9zM6.500 21h11M12 8.800V11.500M12 8.800c-1.500 0-2.300-1-2.300-2.300C9.700 5 12 3 12 3s2.300 2 2.300 3.500c0 1.300-.800 2.300-2.300 2.300z', bandI: 'M5.800 18.200a4 4 0 0 1 0-5.700l6.700-6.700a4 4 0 0 1 5.700 5.700l-6.700 6.700a4 4 0 0 1-5.700 0zM9 9.300l5.700 5.700M12 12v.010' });
const covC = k => `--c:light-dark(${COV_KIND[k][2]},${COV_KIND[k][3]})`;
const polOn = p => p.st !== 'end' && !(p.until && p.until < today());
const polPlan = p => p.plan && plans().find(x => x.id === p.plan);
const polYear = p => { if (!polOn(p) || p.st === 'paid') return 0; const x = polPlan(p); return x ? sbYear(x) : p.plan && !p.year ? 0 : +p.year || 0 };
const polPast = p => { const x = polPlan(p), f = norm(p.find || ''); return x ? planPast(x) : f ? txs().filter(t => (t.type === 'expense' || t.type === 'transfer') && norm(t.note || '').includes(f)) : [] };
const pDate = d => fdate(d, { month: 'short', day: 'numeric', year: 'numeric' }).replace(/ /g, '\u00a0');
function polLine(p) { // one line on where it stands
  const x = polPlan(p); if (p.st === 'end' || p.until && p.until < today()) return p.until ? (p.until < today() ? 'Ended ' : 'Ends ') + pDate(p.until) : 'Not renewing'; if (p.st === 'paid') return 'Fully paid';
  return x ? `${money(planAmt(x), x.cur || 'PHP')} ${x.days < 0 ? `was due ${sbDay(x.next)}` : `due ${sbDay(x.next)}`}` : p.plan ? 'Its planned payment is gone' : +p.year ? `${roundly(+p.year)} a year` : 'No payment planned';
}
/* what every policy together gives for one thing that can happen; an accident comes on top of what is given for any death */
function covFor(k) {
  const l = S.policies.filter(polOn).flatMap(p => (p.gives || []).filter(g => g.k === k).map(g => ({ p, g })));
  const own = l.filter(x => !x.g.opt), sum = own.reduce((a, x) => a + (+x.g.amt || 0), 0); return { l, sum: k === 'acc' && sum ? sum + covFor('death').sum : sum, fund: l.some(x => x.g.fund), n: new Set(l.map(x => x.p.id)).size };
}
const covDo = () => S.insDo.filter(x => !x.done).sort((a, b) => (a.by || '9').localeCompare(b.by || '9'));
function covPie(l, all) {
  let at = 0; const gap = l.length > 1 ? 1.2 : 0;
  return `<svg class="ido" viewBox="0 0 120 120" role="img" aria-label="${esc(l.map(x => `${COV_KIND[x.k][0]} ${Math.round(x.v / all * 100)}%`).join(', '))}"><g transform="rotate(-90 60 60)">${l.map(x => { const w = x.v / all * 100, h = `<circle cx="60" cy="60" r="48" pathLength="100" style="${covC(x.k)}" stroke-dasharray="${Math.max(.6, w - gap)} 100" stroke-dashoffset="${-at - gap / 2}"><title>${COV_KIND[x.k][0]}: ${esc(roundly(x.v))} a year</title></circle>`; at += w; return h }).join('')}</g><text x="60" y="60">${esc(roundly(all))}</text><text x="60" y="76" class="s">a year</text></svg>`;
}
function covCost() {
  const l = Object.keys(COV_KIND).map(k => ({ k, v: S.policies.filter(p => p.kind === k).reduce((a, p) => a + polYear(p), 0) })).filter(x => x.v > .5), all = l.reduce((a, x) => a + x.v, 0);
  if (!l.length) return ''; const inc = flow(txs().filter(t => t.date > stepDate(today(), -1, 'y'))).i, pc = inc > all ? all / inc * 100 : 0;
  return `<section class="panel"><div class="row"><h2>What you pay</h2>${hq('insure')}</div><div class="idw">${covPie(l, all)}<div class="idl">${l.map(x => `<div><i style="${covC(x.k)}"></i><span>${COV_KIND[x.k][0]}<small>${Math.round(x.v / all * 100)}%</small></span><b class="num">${roundly(x.v)}</b></div>`).join('')}</div></div><p class="small mut idn">About ${roundly(all / 12)} a month${pc && !hidden() ? `, or ${pc < 1 ? 'less than 1' : Math.round(pc)}% of what came in over the past year` : ''}.</p></section>`;
}
const covWho = l => { const n = [...new Set([...l].sort((a, b) => (+b.g.amt || 0) - (+a.g.amt || 0)).map(x => x.p.name))]; return n.length > 3 ? `${n.slice(0, 2).join(', ')} and ${n.length - 2} more` : andList(n) };
function covHap() {
  return `<section class="panel"><h2>If something happens</h2>${COV_K.map(([k, n, i]) => { const o = covFor(k); return `<button type="button" class="mpr" data-a="covHap" data-k="${k}"><span class="mpi" style="--c:${o.n && (o.sum || k !== 'hosp') ? '#1d6fb8' : '#b26a00'}">${icon(i)}</span><span class="mpx"><b>${n}</b><small>${!o.n ? 'Nothing here covers it' : esc(covWho(o.l))}</small></span>${o.sum ? `<b class="num">${roundly(o.sum)}${o.fund ? '<small class="ifn">plus the fund</small>' : ''}</b>` : ''}<span class="chev flip">${icon('chev')}</span></button>` }).join('')}</section>`;
}
const covDoRow = x => `<label class="ck ind${x.done ? ' off' : ''}"><input type="checkbox" data-ind="${esc(x.id)}"${x.done ? ' checked' : ''}><span><b>${esc(x.t)}</b>${x.by && !x.done ? `<small class="${x.by < today() ? 'out' : ''}">By ${pDate(x.by)}</small>` : ''}${x.x ? `<small>${esc(x.x)}</small>` : ''}</span></label>`;
function covTodo() {
  const l = covDo(), done = S.insDo.filter(x => x.done); if (!S.insDo.length) return '';
  return `<section class="panel"><h2>Worth doing</h2>${l.slice(0, 4).map(covDoRow).join('') || '<p class="mut">All done.</p>'}${l.length > 4 || done.length ? `<details class="why"><summary>${l.length > 4 ? `${l.length - 4} more${done.length ? `, ${done.length} done` : ''}` : `${done.length} done`}<span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${[...l.slice(4), ...done].map(covDoRow).join('')}</details>` : ''}</section>`;
}
const polRow = p => `<button type="button" class="mpr${polOn(p) ? '' : ' ipo'}" data-a="pol" data-id="${esc(p.id)}"><span class="mpi" style="${covC(p.kind)}">${icon(COV_KIND[p.kind][1])}</span><span class="mpx"><b>${esc(p.name)}</b><small>${esc([p.co, polLine(p)].filter(Boolean).join('. '))}</small></span><span class="chev flip">${icon('chev')}</span></button>`;
VIEW.insure = () => {
  const l = S.policies, ord = Object.keys(COV_KIND), by = [...l].sort((a, b) => polOn(b) - polOn(a) || ord.indexOf(a.kind) - ord.indexOf(b.kind)), add = `<div class="mpg"><button type="button" class="b" data-a="import">From a file</button><button type="button" class="b p" data-a="polNew">Add a policy</button></div>`;
  if (!l.length) return `<section class="panel"><div class="row"><h2>All your insurance in one place</h2>${hq('insure')}</div><p class="mut" style="margin:8px 0 14px">Life, critical illness, health and memorial plans: what each one gives, what it costs, and when to pay.</p>${add}</section>`;
  return `<div class="pack">${covHap()}${covCost()}${covTodo()}<section class="panel famp">${famLine()}</section><section class="panel"><h2>Your policies</h2>${by.map(polRow).join('')}${add}</section></div><p class="small mut ina">These are your own notes, not the policy itself. What the insurer pays follows the contract.</p>`;
};
/* one thing that can happen: who pays what */
function hapSheet(k) {
  const [, n] = COV_K.find(x => x[0] === k), o = covFor(k), none = { death: 'Nothing for your family if you die. Term life insurance is usually the cheapest way to cover this.', acc: 'Nothing extra for an accident. Some life policies can add it.', ci: 'Nothing for a serious illness such as cancer, a heart attack or a stroke.', dis: 'Nothing if you can’t work again.', hosp: 'Nothing here pays hospital bills. PhilHealth pays part of them if your contributions are up to date.', fun: 'No memorial plan. Money from life insurance can also pay for a funeral, but takes time to arrive.' }[k];
  openSheet(n, `${o.sum ? `<div class="iph"><b class="num">${money(o.sum)}</b><span class="small mut">${k === 'acc' ? 'With what’s given for any death' : 'All of them together'}${o.fund ? ', plus the value of the fund' : ''}</span></div>` : ''}
   ${o.l.length ? `<div class="panel smp">${o.l.map(({ p, g }) => `<button type="button" class="mpr" data-a="pol" data-id="${esc(p.id)}"><span class="mpi" style="${covC(p.kind)}">${icon(COV_KIND[p.kind][1])}</span><span class="mpx"><b>${esc(p.name)}</b><small>${g.opt ? 'Only in some cases. ' : ''}${esc(g.t || '')}</small></span>${+g.amt ? `<b class="num">${g.opt ? 'up to ' : ''}${roundly(+g.amt)}</b>` : ''}</button>`).join('')}</div>` : `<p class="mpw">${icon('warn')}<span>${none}</span></p>`}`, 'hap:' + k, () => hapSheet(k));
}
const covList = (t, l, i, c) => l?.length ? `<h3>${t}</h3><ul class="inl2 ${c}">${l.map(x => `<li>${icon(i)}<span>${esc(x)}</span></li>`).join('')}</ul>` : '';
function polSheet(id) {
  const p = byId('policies', id); if (!p) return closeSheet(); const x = polPlan(p), l = polPast(p), at = `data-id="${esc(id)}"`, todo = S.insDo.filter(d => d.p === id && !d.done), a = p.acct && acct(p.acct), sum = l.reduce((s, t) => s + (+t.php || 0), 0), g = p.gives || [];
  const fact = (t, v) => v ? `<div><span>${t}</span><b>${v}</b></div>` : '';
  openSheet(p.name, `<div class="iph"><span class="mpi" style="${covC(p.kind)}">${icon(COV_KIND[p.kind][1])}</span><div><b>${esc(p.co || COV_KIND[p.kind][0])}</b><span class="small mut">${esc(COV_KIND[p.kind][0])}. ${esc(polLine(p))}</span></div></div>
   ${p.tip ? `<p class="mpw i">${icon('spark')}<span>${esc(p.tip)}</span></p>` : ''}
   ${g.length ? `<h3>What it gives</h3><div class="panel smp">${g.map(y => `<div class="mpr"><span class="mpx"><b>${COV_K.find(e => e[0] === y.k)[1]}</b><small>${y.opt ? 'Only in some cases. ' : ''}${esc(y.t || '')}</small></span>${+y.amt ? `<b class="num">${y.k === 'acc' ? '+' : ''}${roundly(+y.amt)}</b>` : ''}</div>`).join('')}</div>` : ''}
   ${covList('Good to know', p.yes, 'check', 'y')}${covList('Not covered', p.no2, 'cross', 'n')}${covList('How to claim', p.claim, 'chev', 'c')}
   ${todo.length ? `<h3>To do</h3><div class="panel smp">${todo.map(covDoRow).join('')}</div>` : ''}
   <h3>Details</h3><div class="panel pof">${fact('Started', p.start && pDate(p.start))}${fact('Last payment', p.pay && pDate(p.pay))}${fact('Covered until', p.until && pDate(p.until))}${fact('Policy number', p.no && esc(hidden() ? '••••' : p.no))}${fact('Contact', p.who && esc(p.who))}${fact('Call', p.tel && esc(p.tel))}${fact('Costs a year', polYear(p) ? roundly(polYear(p)) : '')}${a ? fact('Value in Wallet', balTxt(a)) : ''}${fact('Paid in your records', l.length ? `${money(sum)} in ${nOf(l.length, 'payment')}` : '')}</div>
   ${l.length ? `<details class="why"><summary>Payments<span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${l.slice(0, 12).map(t => `<button type="button" class="line" data-a="edit" data-id="${esc(t.id)}"><span class="done">${icon('check')}</span><span><span class="t">${esc(fdate(t.date))}</span></span><b class="num">${money(t.amt, t.cur)}</b></button>`).join('')}${l.length > 12 ? `<p class="small mut">${l.length - 12} older</p>` : ''}</details>` : ''}
   <div class="foot">${x ? `<button type="button" class="b" data-a="planSheet" data-id="${esc(x.id)}">Its payment</button>` : ''}<button type="button" class="b p" data-a="polEdit" ${at}>Edit</button></div>`, 'pol:' + id, () => polSheet(id));
}
/* typing one in, or changing it. Each line of a long box is one point. */
function polForm(p) {
  const n = p || { kind: 'life', st: 'on' }, big = (k, l, v, ph) => [k, '', '', { html: `<label>${l}<textarea data-f="${k}" rows="3" maxlength="2000" placeholder="${esc(ph)}">${esc((v || []).join('\n'))}</textarea></label>` }], main = k => n.gives?.find(g => g.k === k && !g.opt);
  const pl = S.plans.filter(x => x.type === 'expense' || x.type === 'transfer').sort((a, b) => (planGroup(b) === 'ins') - (planGroup(a) === 'ins') || a.name.localeCompare(b.name)), head = t => ['', '', '', { html: `<h3 class="inh">${t}</h3>` }];
  ask(p ? 'Edit policy' : 'Add a policy', [['name', 'Name', n.name, { ph: 'Life insurance' }], ['co', 'Company', n.co], ['kind', 'Kind', n.kind, { opts: Object.entries(COV_KIND).map(([k, v]) => [k, v[0]]) }], ['st', 'Status', n.st, { opts: [['on', 'Paying'], ['paid', 'Fully paid, still covered'], ['end', 'Ended or not renewing']] }], ['plan', 'Its planned payment', n.plan, { opts: [['', 'None'], ...pl.map(x => [x.id, x.name])] }], ['year', 'Cost a year, if it isn’t planned', n.year || '', { num: 1 }], ['find', 'Words in the notes of its payments, if it isn’t planned', n.find],
    head('What it gives, in pesos. Leave out what it doesn’t.'), ...COV_K.map(([k, l]) => ['g_' + k, l, main(k)?.amt || '', { num: 1 }]), head('Notes, one on each line'), big('yes', 'Good to know', n.yes, 'Pays once'), big('no2', 'Not covered', n.no2, 'Illness you already had'), big('claim', 'How to claim', n.claim, 'Call within 30 days'),
    head('Details'), ['no', 'Policy number', n.no], ['who', 'Contact person', n.who], ['tel', 'Phone or email', n.tel], ['start', 'Started', n.start, { type: 'date' }], ['pay', 'Last payment', n.pay, { type: 'date' }], ['until', 'Covered until', n.until, { type: 'date' }]],
    v => {
      if (!v.name) return toast('Give it a name'); const rows = s => s.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 20), gives = [...(n.gives || [])].map(g => ({ ...g })), bad = COV_K.find(([k]) => v['g_' + k] && !(calc(v['g_' + k]) >= 0)); if (bad) return toast(`Check the amount for “${bad[1]}”`);
      for (const [k] of COV_K) { const amt = calc(v['g_' + k]) || 0, i = gives.findIndex(g => g.k === k && !g.opt); if (i < 0) amt && gives.push({ k, amt }); else if (amt) gives[i].amt = amt; else if (gives[i].amt) gives.splice(i, 1) } // one that never had an amount keeps its words
      const o = { ...n, id: p?.id || uid(), name: v.name, co: v.co, kind: v.kind, st: v.st, plan: v.plan, year: calc(v.year) || 0, find: v.find, gives, yes: rows(v.yes), no2: rows(v.no2), claim: rows(v.claim), no: v.no, who: v.who, tel: v.tel, start: v.start, pay: v.pay, until: v.until }, i = S.policies.findIndex(x => x.id === o.id);
      S.policies = i < 0 ? [...S.policies, o] : S.policies.map(x => x.id === o.id ? o : x); saveS(); render(); BACK ? goBack() : closeSheet(); toast('Saved');
    }, p && (() => sure('Delete this policy?', `${p.name}. Only your notes here go. The policy itself, your records and planned payments stay.`, 'Yes, delete', () => { const was = [S.policies, S.insDo]; S.policies = S.policies.filter(x => x.id !== p.id); S.insDo = S.insDo.filter(x => x.p !== p.id); saveS(); closeSheet(); render(); toast('Deleted', () => { [S.policies, S.insDo] = was; saveS(); render() }) })));
}
/* ---- a file of policies: only known fields are read, and every text is cut and cleaned ---- */
function covRead(text) {
  let o; try { o = JSON.parse(text) } catch (e) { return null } if (o?.wallet !== 'insurance') return null;
  const str = (s, n = 90) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '', num = x => Number.isFinite(+x) && +x > 0 ? r2(+x) : 0, day = s => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(new Date(s)) ? s : '', arr = (x, n = 20) => Array.isArray(x) ? x.slice(0, n) : [], lines = x => arr(x).map(s => str(s, 260)).filter(Boolean), id = s => /^[\w-]{1,40}$/.test(s) ? s : '';
  const policies = arr(o.policies, 40).map(x => ({ id: id(x?.id), name: str(x?.name, 60), co: str(x?.co, 60), kind: Object.hasOwn(COV_KIND, x?.kind) ? x.kind : 'other', st: ['on', 'paid', 'end'].includes(x?.st) ? x.st : 'on', plan: byId('plans', x?.plan)?.id || '', acct: acct(x?.acct)?.id || '', find: str(x?.find, 40), year: num(x?.year), no: str(x?.no, 40), who: str(x?.who), tel: str(x?.tel), start: day(x?.start), pay: day(x?.pay), until: day(x?.until), tip: str(x?.tip, 400), yes: lines(x?.yes), no2: lines(x?.no2), claim: lines(x?.claim), gives: arr(x?.gives).filter(g => COV_K.some(e => e[0] === g?.k)).map(g => ({ k: g.k, amt: num(g.amt), t: str(g.t, 200), ...(g.opt ? { opt: true } : {}), ...(g.fund ? { fund: true } : {}) })) })).filter(x => x.id && x.name);
  return { policies, todo: arr(o.todo, 40).map(x => ({ id: id(x?.id), t: str(x?.t, 120), x: str(x?.x, 400), by: day(x?.by), p: id(x?.p) })).filter(x => x.id && x.t), family: o.family && typeof o.family === 'object' ? { where: lines(o.family.where).filter(x => !famSecret(x)), first: lines(o.family.first).filter(x => !famSecret(x)) } : null };
}
let COVF = null;
function covAsk(g) {
  if (!g.policies.length) return toast('No policies in that file'); COVF = g; const had = g.policies.filter(p => byId('policies', p.id)).length;
  openSheet('Add these to Insurance?', `<div class="panel smp">${g.policies.map(p => `<div class="mpr"><span class="mpi" style="${covC(p.kind)}">${icon(COV_KIND[p.kind][1])}</span><span class="mpx"><b>${esc(p.name)}</b><small>${esc(p.co || COV_KIND[p.kind][0])}</small></span></div>`).join('')}</div><p class="small mut" style="margin:12px 4px">${had ? `${had === g.policies.length ? 'You already have these, so they’ll' : `${had} you already have will`} be replaced by what’s in the file. ` : ''}Your records, accounts and planned payments stay as they are.</p><div class="foot"><button type="button" class="b" data-a="close">Not now</button><button type="button" class="b p" data-a="covYes">Add ${nOf(g.policies.length, 'policy').replace(/policys$/, 'policies')}</button></div>`);
}
function covAdd(g) {
  const was = [S.policies, S.insDo, S.family], ids = new Set(g.policies.map(p => p.id)), tid = new Set(g.todo.map(x => x.id)), done = new Set(S.insDo.filter(x => x.done).map(x => x.id));
  S.policies = [...S.policies.filter(p => !ids.has(p.id)), ...g.policies]; S.insDo = [...S.insDo.filter(x => !tid.has(x.id)), ...g.todo.map(x => done.has(x.id) ? { ...x, done: true } : x)];
  if (g.family) S.family = { ...famOf(), ...(famOf().where.length || !g.family.where.length ? {} : { where: g.family.where }), ...(!S.family?.first && g.family.first.length ? { first: g.family.first } : {}) }; // what I wrote myself stays
  saveS(); return () => { [S.policies, S.insDo, S.family] = was; saveS(); render() };
}
const insFile = readFile; readFile = async f => { const text = await f.text(), g = text.length < 3e5 && covRead(text); return g ? covAsk(g) : insFile({ text: async () => text }) };
/* for the bell: something to do within two weeks, or a cover that ends within 45 days */
const covBell = () => [...covDo().filter(x => x.by && dayGap(today(), x.by) <= 14).map(x => ({ k: `ind:${x.id}:${x.by}`, i: 'umb', c: '#1d6fb8', t: x.t, x: dayGap(today(), x.by) < 0 ? 'This was due ' + pDate(x.by) : 'By ' + pDate(x.by), at: 'data-go="insure"' })), ...S.policies.filter(p => p.until && p.until >= today() && dayGap(today(), p.until) <= 45).map(p => ({ k: `inu:${p.id}:${p.until}`, i: 'umb', c: '#b26a00', t: `${p.name} ends ${pDate(p.until)}`, x: 'See what else covers you', at: `data-a="pol" data-id="${esc(p.id)}"` }))];
Object.assign(ACT, { covHap: d => hapSheet(d.k), pol: d => polSheet(d.id), polNew: () => polForm(), polEdit: d => polForm(byId('policies', d.id)), covYes: () => { const g = COVF; if (!g) return; COVF = null; const undo = covAdd(g); closeSheet(); go('insure'); toast('Added to Insurance', undo) } });
document.addEventListener('change', e => { const id = e.target.dataset?.ind; if (!id) return; const d = S.insDo.find(x => x.id === id); if (!d) return; const on = e.target.checked; S.insDo = S.insDo.map(x => x.id === id ? { ...x, done: on } : x); saveS(); render(); if (on) toast('Done', () => { S.insDo = S.insDo.map(x => x.id === id ? { ...x, done: false } : x); saveS(); render() }) });
