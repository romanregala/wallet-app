/* Card installments on screen: the switch on a new expense, the list on a card's page, and the ones that began before Wallet. How they count is in logic.js. */
const IN_MONTHS = [3, 6, 12, 24];
const inFirst = (a, date) => { let d = onDay(addM(ym(date), a?.stmt ? 0 : 1), a?.stmt || +date.slice(8)); return d <= date ? onDay(addM(ym(d), 1), a.stmt) : d }; // the next statement
const inDay = d => fdate(d, { month: 'short', day: 'numeric', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });
const inFits = f => f.type === 'expense' && !f.from && !f.split?.length && !!acct(f.acct) && isCard(acct(f.acct));
const inOn = f => !!f.ins?.on && inFits(f);
/* The first statement follows the card and the date until it is picked by hand */
const inFrom = f => f.ins.from || inFirst(acct(f.acct), f.date || today());
const inOf = t => t.inst ? { on: true, m: t.inst.m, fee: t.inst.pct || t.inst.fee || '', unit: t.inst.pct ? t.inst.per : '', from: t.inst.from } : null;
/* The interest in pesos. It can be typed as pesos, as a percentage for each month (how banks put it: on the full price, every month) or as one for the whole time. */
const IN_UNIT = [['', c => `${SYM[c] || c} in all`], ['mo', () => '% a month'], ['all', () => '% in all']];
const inFee = (i, n) => { const v = calc(i.fee || '0') || 0; return i.unit ? r2(n * v / 100 * (i.unit === 'mo' ? +i.m || 0 : 1)) : v };
function inCheck(m, from, date) {
  if (!(m >= 2 && m <= 60 && m % 1 === 0)) return 'Type 2 to 60 months'; if (from < date) return 'The first statement can’t be before you bought it'; return '';
}
/* On the record form. Drawn once and kept up to date by inSync, so typing never loses its place. */
function inForm(f) {
  const i = f.ins || {}, own = i.m && !IN_MONTHS.includes(+i.m);
  return `<div class="inb" id="inB" hidden><label class="ck sw"><input type="checkbox" role="switch" id="inOn"${i.on ? ' checked' : ''}><span>Pay in installments<br><span class="small mut">The card takes it in monthly parts</span></span></label>${hq('inst')}
    <div id="inX"${i.on ? '' : ' hidden'}><span class="lb">Months</span><div class="inm">${IN_MONTHS.map(m => `<button type="button" data-a="inM" data-v="${m}" ${press(+i.m === m)}>${m}</button>`).join('')}<input id="inM" inputmode="numeric" maxlength="2" placeholder="Other" aria-label="Another number of months" value="${own ? esc(i.m) : ''}"></div>
    <span class="lb">Interest or fee, if any</span><div class="inm inu" role="group" aria-label="How the interest is given">${IN_UNIT.map(([k, n]) => `<button type="button" data-a="inU" data-v="${k}" ${press((i.unit || '') === k)}>${esc(n(f.cur))}</button>`).join('')}</div>
    <input id="inF" inputmode="decimal" maxlength="14" aria-label="Interest or fee" placeholder="${i.unit ? '0' : '0.00'}" value="${esc(i.fee || '')}"><p class="small mut inh" id="inH"></p>
    <div class="inr"><span>First on statement</span><button type="button" class="b s" data-a="inFrom">${icon('cal')}<span id="inD"></span></button></div><div class="inr" id="inTr" hidden><span id="inTn"></span><b class="num" id="inT"></b></div><div class="inr"><span>Each month</span><b class="num" id="inE"></b></div></div></div>`;
}
function inSync(f) {
  const b = $('#inB'); if (!b) return; b.hidden = !inFits(f); const sp = $('#rec [data-a=split]')?.closest('.sec'); if (sp) sp.hidden = inOn(f); if (b.hidden || !f.ins?.on) return;
  const m = +f.ins.m, n = calc(f.amt), fee = inFee(f.ins, n || 0), ok = n > 0 && m >= 2 && m <= 60; $('#inD').textContent = inDay(inFrom(f));
  $('#inE').textContent = ok ? money((n + fee) / m, f.cur) : '–'; 
  $('#inTr').hidden = !(ok && fee > 0); if (ok && fee > 0) { $('#inTn').textContent = `Total due, with ${money(fee, f.cur)} interest`; $('#inT').textContent = money(n + fee, f.cur) }
  const h = $('#inH'), u = f.ins.unit; $('.inu button').textContent = IN_UNIT[0][1](f.cur); h.hidden = !u; if (u) h.textContent = !(n > 0) ? 'Type the amount first, then Wallet works out the rest' : u === 'mo' ? 'Of the full price, for each month. Banks often call this the add-on rate' : 'Of the full price, for all the months together';
}
/* Adds the installments to a record being saved. The interest becomes part of its amount. */
function inBuild(f, t, rt, old, no) {
  if (!inOn(f)) return; const m = +f.ins.m, from = inFrom(f), v = f.ins.fee ? calc(f.ins.fee) : 0, fee = inFee(f.ins, t.amt), w = !m ? 'Choose how many months' : inCheck(m, from, t.date); if (w) return no(w); if (!(v >= 0)) return no('The interest is not a number'); if (f.ins.unit && v > 100) return no('The interest can’t be more than 100%');
  if (fee) { t.amt = r2(t.amt + fee); t.php = old && old.amt === t.amt && old.cur === t.cur && !f.rateEd ? old.php : r2(t.amt * rt) } t.inst = { m, from, ...(fee ? { fee, ...(f.ins.unit ? { pct: v, per: f.ins.unit } : {}) } : {}) };
}

/* How many parts are paid: those on a statement so far, less the one on a statement that still waits for its payment */
function inPaid(x) {
  if (x.off) return x.m; const t = today(), n = x.parts.filter(p => p.date <= t).length, c = cardInfo(acct(x.acct)), d = n && x.parts[n - 1].date;
  return Math.max(x.skip, n && !c.ahead && c.stmt && c.due > .5 && d <= c.stmt && d > stmtFor(acct(x.acct), c.stmt) ? n - 1 : n);
}
const inOwe = x => r2(x.parts.slice(inPaid(x)).reduce((a, p) => a + p.amt, 0)), inLater = x => r2(x.parts.filter(p => !p.off && p.date > today()).reduce((a, p) => a + p.amt, 0));
const inList = id => insts().filter(x => x.acct === id && inPaid(x) < x.m);
function instBox(a) {
  const l = inList(a.id), t = today(), nx = l.reduce((s, x) => { const p = x.parts.find(p => p.date > t); return p && p.date <= stepDate(t, 1, 'm') ? s + p.amt : s }, 0), old = insts().filter(x => x.acct === a.id).length - l.length;
  const row = x => { const n = inPaid(x), left = x.m - n, e = x.parts[x.m - 1].date; return `<button type="button" class="inl" data-a="inOpen" data-id="${esc(x.id)}"><span class="row"><b>${esc(x.name)}</b><span class="sp"></span><b class="num">${money(x.each, a.cur)} <small>a month</small></b></span><span class="indots" aria-hidden="true">${x.parts.map((_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span><span class="small mut num">${n} of ${x.m} paid, ${money(inOwe(x), a.cur)} left, ${left === 1 ? 'last one in' : 'until'} ${esc(mName(ym(e), { month: 'long', ...(e.slice(0, 4) !== t.slice(0, 4) ? { year: 'numeric' } : {}) }))}</span></button>` };
  return `<div class="panel inp"><div class="row"><h2>Installments</h2>${hq('inst')}</div>${l.map(row).join('') || `<p class="small mut">${old ? 'All paid.' : 'None yet.'} For a new one, turn on <b>Pay in installments</b> when you add the expense.</p>`}
    ${l.length ? `<div class="inr"><span>On your next statement</span><b class="num">${money(nx, a.cur)}</b></div><div class="inr"><span>Left in all</span><b class="num">${money(l.reduce((s, x) => s + inOwe(x), 0), a.cur)}</b></div>` : ''}
    <div class="inf">${l.some(x => inLater(x) > 0) ? `<button type="button" class="b" data-a="inOff" data-id="${esc(a.id)}">Pay one off early</button>` : ''}<button type="button" class="b" data-a="inAdd" data-id="${esc(a.id)}">Add one you’re already paying</button></div></div>`;
}
/* One that began before Wallet */
let INE = null;
function instSheet(acctId, id) {
  const x = (S.insts || []).find(i => i.id === id), a = acct(x?.acct || acctId); if (!a) return; if (!INE || INE.id !== (id || '') || INE.acct !== a.id) INE = { id: id || '', acct: a.id, cat: x?.cat || '', next: x ? onDay(addM(ym(x.from), x.skip || 0), x.from.slice(8)) : inFirst(a, today()), has: true };
  const cats = topCats('expense');
  openSheet(x ? 'Edit installment' : 'Already paying', `<form id="insF" autocomplete="off"><p class="sec small mut">On ${esc(a.name)}. Parts you already paid are left as they are in your records.</p><label>What did you buy?<input id="ixN" maxlength="60" value="${esc(x?.name || '')}" placeholder="Washing machine"></label>
    <label>Total, with any interest<input id="ixA" inputmode="decimal" maxlength="14" placeholder="0.00" value="${esc(x?.amt || '')}"></label>
    <div class="g2"><label>Months in all<input id="ixM" inputmode="numeric" maxlength="2" placeholder="12" value="${esc(x?.m || '')}"></label><label>Already paid<input id="ixS" inputmode="numeric" maxlength="2" placeholder="0" value="${esc(x?.skip || '')}"></label></div>
    <div class="inr"><span>Next on statement</span><button type="button" class="b s" data-a="ixNext">${icon('cal')}<span id="ixD">${inDay(INE.next)}</span></button></div>
    <label>Category<select id="ixC"><option value="">Choose…</option>${opts(cats, INE.cat)}</select></label>
    ${x ? '' : `<span class="lb">Is what’s left already in this card’s balance?</span><div class="picks" role="group">${[[1, 'Yes, it’s counted', `Wallet says you owe ${money(cardOwed(a.id), a.cur)} now`], [0, 'No, add it', 'What you owe on this card goes up by what’s left']].map(([v, n, s]) => `<button type="button" data-a="ixHas" data-v="${v}" ${press(INE.has === !!v)}><i>${icon('check')}</i><span><b>${n}</b><span class="small mut">${s}</span></span></button>`).join('')}</div>`}
    <div class="foot"><button class="b p">Save</button>${x ? '<button type="button" class="b d" data-a="ixDel">Delete</button>' : ''}</div></form>`, 'inst:' + (id || a.id));
}
function instSave() {
  const v = k => $('#ix' + k).value.trim(), amt = calc(v('A')), m = +v('M'), skip = +(v('S') || 0), a = acct(INE.acct), old = S.insts.find(i => i.id === INE.id);
  if (!v('N')) return toast('What did you buy?'); if (!(amt > 0)) return toast('Enter the total'); if (!(m >= 2 && m <= 60 && m % 1 === 0)) return toast('Type 2 to 60 months'); if (!(skip >= 0 && skip < m && skip % 1 === 0)) return toast('Already paid must be less than the months in all'); if (!v('C')) return toast('Pick a category');
  const x = { id: old?.id || uid(), acct: a.id, name: v('N'), cat: v('C'), amt: r2(amt), m, skip, from: onDay(addM(ym(INE.next), -skip), INE.next.slice(8)) }, was = clone(S.insts); let rec = null;
  if (old) Object.assign(old, x); else S.insts.push(x);
  if (!old && !INE.has) { const left = r2(amt - r2(amt / m) * skip); rec = { id: uid(), type: 'adjust', dir: 'out', io: x.id, amt: left, cur: a.cur || 'PHP', php: r2(left * rate(a.cur)), acct: a.id, date: today(), note: x.name + ', installments left', ts: Date.now() } }
  INE = null; saveS(); if (rec) putTx([rec]); goBack(); toast('Installment saved', () => { S.insts = was; saveS(); if (rec) delTx([rec.id]) });
}
function instDel() {
  const x = S.insts.find(i => i.id === INE.id), rec = txs().filter(t => t.io === x.id).map(t => t.id);
  sure('Delete this installment?', `${x.name} stops counting from now on, also in past months.${rec.length ? ' What it added to the card’s balance goes too.' : ' The card’s balance stays the same.'}`, 'Yes, delete', () => { S.insts = S.insts.filter(i => i.id !== x.id); INE = null; saveS(); if (rec.length) delTx(rec, true); goBack(); toast('Deleted') });
}
function inPayOff(x) { const a = acct(x.acct); openForm({ type: 'transfer', to: x.acct, acct: usualAcct('income'), amt: inLater(x), cur: a.cur || 'PHP', note: x.name + ', paid off early', po: x.id }, true) }
Object.assign(ACT, {
  inM: d => { pull(); F.ins = { ...F.ins, on: true, m: +d.v }; $('#inM').value = ''; for (const b of $$('.inm:not(.inu) button')) b.setAttribute('aria-pressed', b.dataset.v === d.v); inSync(F) },
  inU: d => { pull(); const was = F.ins.unit || ''; if (was === d.v) return; F.ins.unit = d.v; if (!was || !d.v) { F.ins.fee = ''; $('#inF').value = '' } $('#inF').placeholder = d.v ? '0' : '0.00'; for (const b of $$('.inu button')) b.setAttribute('aria-pressed', b.dataset.v === d.v); inSync(F); $('#inF').focus() },
  inFrom: () => { pull(); const f = F; pickDate('First on which statement?', 'The date of the first statement with a part of this.', inFrom(f), x => { if (F !== f) return; f.ins.from = x; inSync(f) }) },
  inOpen: d => T.has(d.id) ? ACT.edit(d) : (INE = null, instSheet('', d.id)), inAdd: d => { INE = null; instSheet(d.id) },
  inOff: d => { const l = inList(d.id).filter(x => inLater(x) > 0), a = acct(d.id); if (l.length === 1) return inPayOff(l[0]); topMenu('Pay off which one?', l.map(x => ['inOff1', 'card', '#5a4fcf', esc(x.name), `${money(inLater(x), a.cur)} still to come`, esc(x.id)])) },
  inOff1: d => inPayOff(insts().find(x => x.id === d.v)),
  ixNext: () => pickDate('Next on which statement?', 'The date of the next statement with a part of this.', INE.next, x => { INE.next = x; $('#ixD').textContent = inDay(x) }),
  ixHas: d => { INE.has = d.v === '1'; for (const b of $$('#insF .picks button')) b.setAttribute('aria-pressed', b.dataset.v === d.v) }, ixDel: instDel,
});
document.addEventListener('submit', e => { if (e.target.id === 'insF') { e.preventDefault(); instSave() } });
document.addEventListener('change', e => { if (e.target.id !== 'inOn' || !F) return; pull(); F.ins = { m: '', ...F.ins, on: e.target.checked }; $('#inX').hidden = !e.target.checked; inSync(F); if (e.target.checked) $('#inX').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) });
document.addEventListener('input', e => { if (!F || !/^in[MF]$/.test(e.target.id)) return; if (e.target.id === 'inM') for (const b of $$('.inm:not(.inu) button')) b.setAttribute('aria-pressed', b.dataset.v === e.target.value); pull(); inSync(F) });
