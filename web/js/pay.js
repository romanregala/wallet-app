/* The popup for one planned payment: check the amount, account and date, then mark it paid. */

const planTx = p => ({ type: p.type, amt: planAmt(p) || '', cur: p.cur || 'PHP', acct: p.acct, to: p.to, cat: p.cat, person: p.person, dir: p.dir, note: p.name, plan: p.id, planDate: p.next });
const planIn = p => p.type === 'income' || (p.type === 'person' && p.dir === 'in');
const dueTxt = n => n < 0 ? `${-n} day${n < -1 ? 's' : ''} late` : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`;

let PY = null; // what is being checked: { id, amt, acct, date, keep }
function planSheet(id) {
  const p = plans().find(x => x.id === id); if (!p) return plansEnded().some(x => x.id === id) ? endedSheet(id) : closeSheet();
  PY = { id, amt: planAmt(p) ? String(r2(planAmt(p))) : '', acct: acct(p.acct) ? p.acct : '', date: today(), keep: false };
  const cc = isVaryCard(p), ci = cc && cardInfo(cc), inn = planIn(p), at = `data-id="${esc(id)}"`, to = p.type === 'transfer' && acct(p.to), cur = p.cur || 'PHP';
  const pct = to ? acctIc(to) : p.cat ? catIc(p.cat) : `<span class="ic" style="--c:#5a4fcf">${icon('ppl')}</span>`;
  const what = p.mv && p.for ? `To ${to?.name || 'a removed account'}. ${moveSub(p)}` : to ? 'To ' + to.name : p.cat || (p.person ? (inn ? 'From ' : 'For ') + p.person : '');
  openSheet(p.name, `<div class="pyh">${pct}<div><b class="num${p.days < 0 && !inn ? ' out' : ''}">${p.php > 0 ? money(planAmt(p), cur) : cc ? ci.owed > .5 ? 'Statement paid' : 'Nothing owed' : 'Amount varies'}</b><span class="small"><span class="${p.days < 0 ? 'out' : 'mut'}">${dueTxt(p.days)}</span><span class="mut">, ${esc(fdate(p.next, { weekday: 'short', month: 'short', day: 'numeric' }))}. ${esc(everyTxt(p))}.</span></span>${what ? `<span class="small mut">${esc(what)}</span>` : ''}${cc && ci.owed > planAmt(p) + .5 ? `<span class="small mut">Total debt on this card: <b>${money(ci.owed, cc.cur)}</b></span>` : ''}</div></div>
   <div class="panel pyb">${cc ? cardPicks(cc) : ''}
    <label>${inn ? 'Receive it in' : p.mv ? 'From' : 'Pay from'}<select id="pyA">${PY.acct ? '' : '<option value="">Choose an account</option>'}${acctOpts(PY.acct)}</select></label>
    <label class="ck" id="pyK" hidden><input type="checkbox" role="switch" id="pyKeep"> Use this account every time</label>
    <div class="g2"><label>Amount (${esc(cur)})<input id="pyV" inputmode="decimal" autocomplete="off" maxlength="40" placeholder="0.00" value="${esc(PY.amt)}"></label>
    <div class="pyd"><span>${inn ? 'Date received' : p.mv ? 'Date moved' : 'Date paid'}</span><button type="button" class="b" data-a="pyDate">${icon('cal')}<span id="pyD"></span></button></div></div>
    <button type="button" class="b p" id="pyGo" data-a="payNow"></button>
    <button type="button" class="lnk" data-a="payEdit">Add a note, receipt or other details</button>
   </div>
   <div class="pya"><button class="b" data-a="skipNow" ${at}>${icon('skip')}Skip this one</button><button class="b" data-a="planDate" ${at}>${icon('cal')}Change ${p.mv ? '' : 'due '}date</button><button class="b" data-a="plan" ${at}>${icon('pen')}Edit plan</button></div>${moveLine(p)}${pastHtml(p)}`, 'plan:' + id, () => byId('plans', id) ? planSheet(id) : closeSheet());
  pySync();
}
/* One that has ended: what was paid in all, its history, and a way to start it again */
const endedWhen = p => fdate(planEnds(p), { month: 'short', year: 'numeric' });
const endedRow = p => `<button type="button" class="line" data-a="planSheet" data-id="${esc(p.id)}"><span class="ic" style="--c:#1b7a4b">${icon('check')}</span><span><span class="t">${esc(p.name)}</span><span class="small mut">Finished ${esc(endedWhen(p))}</span></span><b class="num mut">${money(total(planPast(p)))}</b></button>`;
const endedBox = () => { const l = plansEnded(), fold = local.get('pl2-fold') || {}; return l.length ? `<details class="panel acg" data-fold="plan-ended"${fold['plan-ended'] ? ' open' : ''}><summary><h2>Finished</h2><span class="mut small">${l.length}</span><span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${l.map(endedRow).join('')}</details>` : '' };
function endedSheet(id) {
  const p = byId('plans', id), l = planPast(p), to = p.type === 'transfer' && acct(p.to), at = `data-id="${esc(id)}"`;
  openSheet(p.name, `<div class="pyh">${to ? acctIc(to) : p.cat ? catIc(p.cat) : `<span class="ic" style="--c:#5a4fcf">${icon('ppl')}</span>`}<div><b class="num">${money(total(l))}</b><span class="small mut">${planIn(p) ? 'Received' : p.mv ? 'Moved' : 'Paid'} in all, ${nOf(l.length, planIn(p) || p.mv ? 'time' : 'payment')}</span><span class="pil fin">Finished ${esc(endedWhen(p))}</span></div></div>
   <div class="pya sec"><button type="button" class="b" data-a="planAgain" ${at}>${icon('swap')}Use again</button><button type="button" class="b" data-a="planDel" ${at}>${icon('bin')}Delete</button></div>${pastHtml(p)}`, 'plan:' + id, () => byId('plans', id) ? planSheet(id) : closeSheet());
}
/* What was paid before, newest first, with a total for each year. */
let pastAll = '';
function pastHtml(p) {
  const l = planPast(p), at = `data-id="${esc(p.id)}"`, w = planIn(p) ? 'Received' : p.mv ? 'Moved' : 'Paid', head = `<div class="row pyt"><h2>${planIn(p) ? 'Received before' : p.mv ? 'Moved before' : 'Payment history'}</h2><span class="sp"></span><button class="b s" data-a="pastPick" ${at}>Change</button></div>`;
  if (!l.length) return `${head}<p class="empty">No past payments found. Tap Change to choose which records belong here.</p>`;
  const show = pastAll === p.id ? l : l.slice(0, 5), ys = sumBy(l, t => t.date.slice(0, 4)), cnt = {}; for (const t of l) { const y = t.date.slice(0, 4); cnt[y] = (cnt[y] || 0) + 1 } let y = '';
  return `${head}<div class="panel pyl">${show.map(t => { const k = t.date.slice(0, 4), h = k === y ? '' : `<div class="day"><span>${k}, ${cnt[k]} payment${cnt[k] > 1 ? 's' : ''}</span><span class="num">${money(ys[k])}</span></div>`; y = k; return `${h}<button class="line" data-a="edit" data-id="${esc(t.id)}"><span class="done">${icon('check')}</span><span><span class="t">${esc(fdate(t.date, { month: 'short', day: 'numeric' }))}</span><span class="small mut">${w} ${planIn(p) ? 'in' : 'from'} ${esc(acct(t.acct)?.name || 'a removed account')}</span></span><b class="num">${money(t.amt, t.cur)}</b></button>` }).join('')}</div>${show.length < l.length ? `<button class="b" style="width:100%" data-a="pastAll" ${at}>Show all ${l.length}</button>` : ''}`;
}
/* The popup to choose which past records belong to a planned payment, by their note. */
function pastPick(id) {
  const p = byId('plans', id), d = $('#cal'), on = new Set(pastNotes(p)), g = {}; for (const t of txs()) if (t.note && t.type === p.type) { const x = g[noteKey(t)] = g[noteKey(t)] || { k: noteKey(t), n: 0, t }; x.n++ }
  const row = x => `<button type="button" class="line" data-k="${esc(x.k)}" ${press(on.has(x.k))}><span><span class="t">${esc(x.t.note)}</span><span class="small mut">${x.n} record${x.n > 1 ? 's' : ''}, last ${money(x.t.amt, x.t.cur)} on ${esc(fdate(x.t.date))}</span></span><span class="done">${icon('check')}</span></button>`;
  const list = q => { const f = Object.values(g).filter(x => on.has(x.k) || (q ? x.k.includes(norm(q)) : p.type === 'transfer' ? x.t.to === p.to : p.type === 'person' ? x.t.person === p.person : x.t.cat === p.cat)); return f.sort((a, b) => on.has(b.k) - on.has(a.k) || b.n - a.n).slice(0, 30).map(row).join('') || '<p class="empty">Nothing found.</p>' };
  d.innerHTML = `<div class="shh"><h2 id="calT">Which records are these payments?</h2><button type="button" class="b x" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><p class="small mut sec">Tick the notes you used for ${esc(p.name)}. Your records don’t change.</p><input id="ppQ" type="search" placeholder="Search your notes" aria-label="Search your notes" autocomplete="off"><div id="ppL" class="ppl">${list('')}</div><div class="foot"><button type="button" class="b p" data-ok="1">Done</button></div>`;
  $('#ppQ').oninput = e => { $('#ppL').innerHTML = list(e.target.value.trim()) };
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'), k = b?.dataset.k; if (e.target === d || b?.dataset.a) return d.close(); if (k) { on.has(k) ? on.delete(k) : on.add(k); b.setAttribute('aria-pressed', on.has(k)) } if (b?.dataset.ok) { d.close(); p.past = [...on]; saveS(); planSheet(id) } }; d.showModal();
}
function pySync() { // the button says what will happen
  cardWaySync(); const p = byId('plans', PY.id), v = calc(PY.amt), b = $('#pyGo'), same = p.type === 'transfer' && PY.acct === p.to; if (!b) return;
  $('#pyD').textContent = PY.date === today() ? 'Today' : fdate(PY.date, { month: 'short', day: 'numeric' });
  $('#pyK').hidden = !PY.acct || PY.acct === p.acct || same; if ($('#pyK').hidden) PY.keep = $('#pyKeep').checked = false;
  b.disabled = !(v > 0) || !acct(PY.acct) || same;
  b.textContent = same ? 'Choose a different account' : !(v > 0) ? 'Enter the amount' : !acct(PY.acct) ? 'Choose an account' : `Mark ${money(v, p.cur || 'PHP')} as ${planIn(p) ? 'received' : p.mv ? 'moved' : 'paid'}`;
}
/* makes the record of a planned payment and moves the plan to its next date. Gives back a way to undo both */
function planLog(p, v, a, date, keep) {
  const was = { next: p.next, acct: p.acct, ...(p.at ? { at: p.at } : {}) }, cur = p.cur || 'PHP', x = { id: uid(), type: p.type, amt: r2(v), cur, php: r2(v * rate(cur)), acct: a.id, date, ts: Date.now(), note: p.name, plan: p.id };
  if (p.type === 'transfer') { x.to = p.to; const c = acct(p.to).cur || 'PHP'; if (c !== cur) { x.amt2 = r2(x.php / rate(c)); x.cur2 = c } } else if (p.type === 'person') { x.person = p.person; x.dir = p.dir } else x.cat = p.cat;
  planStep(p); if (keep) p.acct = a.id;
  putTx(x); saveS(); return { x, undo: () => { const q = byId('plans', x.plan); if (q) { Object.assign(q, was); saveS() } delTx(x.id) } };
}
function payNow() {
  const p = byId('plans', PY.id), v = calc(PY.amt), a = acct(PY.acct); if (!p || !(v > 0) || !a || (p.type === 'transfer' && !acct(p.to))) return;
  const { x, undo } = planLog(p, v, a, PY.date, PY.keep); closeSheet();
  toast(`${p.name} logged, ${money(x.amt, x.cur)} ${planIn(p) ? 'to' : 'from'} ${a.name}`, undo);
}
function payEdit() { const p = byId('plans', PY.id); openForm({ ...planTx(p), amt: calc(PY.amt) > 0 ? calc(PY.amt) : '', acct: PY.acct || p.acct, date: PY.date, labels: [] }, true) }

document.addEventListener('input', e => { if (e.target.id === 'pyV') { PY.amt = e.target.value; pySync() } });
document.addEventListener('change', e => { const i = e.target.id; if (i === 'pyA') { PY.acct = e.target.value; pySync() } else if (i === 'pyKeep') PY.keep = e.target.checked });
Object.assign(ACT, {
  pastAll: d => { pastAll = d.id; const y = $('#box').scrollTop; planSheet(d.id); $('#box').scrollTop = y }, pastPick: d => pastPick(d.id), planSheet: d => planSheet(d.id), payNow, payEdit,
  pyDate: () => pickDate(planIn(byId('plans', PY.id)) ? 'When did you receive it?' : 'When did you pay it?', '', PY.date, x => { PY.date = x; pySync() }),
});
