/* Debts: money lent or borrowed, one entry per reason, each with its own records.
   { id, person, side: 'lent' | 'owe', name, amt, date, wo, done }: amt is the starting amount that has no record of its own,
   wo what was let go when the debt was closed by hand. A record joins a debt through its `debt` field. The sums are in logic.js. */
const debtWhat = d => d.name || (d.side === 'lent' ? 'Lent' : 'Borrowed');
const debtRow = d => `<button class="line dbt" data-a="debt" data-id="${esc(d.id)}"><span class="av">${esc(initials(d.person))}</span><span><span class="t">${esc(d.person)}</span><span class="small mut">${esc(debtWhat(d))}, ${esc(fdate(d.date))}</span>${d.paid > .5 && d.open ? `<span class="meter"><i class="blue" style="width:${Math.min(100, d.paid / d.total * 100)}%"></i></span><span class="small mut">${money(d.paid)} of ${money(d.total)} paid</span>` : ''}</span><b class="num ${!d.open ? 'mut' : d.left > 0 ? 'in' : 'out'}">${money(d.open ? Math.abs(d.left) : d.total)}</b></button>`;
const restRow = p => `<button class="line" data-a="person" data-id="${esc(p.name)}"><span class="av">${esc(initials(p.name))}</span><span><span class="t">${esc(p.name)}</span><span class="small mut">${p.rest > 0 ? 'Shared bills and other money' : 'Their money that you’re holding'}</span></span><b class="num ${p.rest > 0 ? 'in' : 'out'}">${money(Math.abs(p.rest))}</b></button>`;
function debtRows() { // everything open, in the three groups of the page
  const l = debts().filter(d => d.open && !d.bill), r = people().filter(p => !p.off && Math.abs(p.rest) > .5);
  return { lent: [...l.filter(d => d.left > 0).map(debtRow), ...r.filter(p => p.rest > 0).map(restRow)], owe: l.filter(d => d.left < 0).map(debtRow), hold: r.filter(p => p.rest < 0).map(restRow) };
}
/* What people owe me, and what I owe or hold, each person counted once. The Debts page and More both show these. */
const debtSums = () => { const l = people().filter(p => !p.off), minus = l.filter(p => p.bal < 0); return { owed: r2(l.reduce((x, p) => x + Math.max(p.bal, 0), 0)), out: r2(minus.reduce((x, p) => x - p.bal, 0)), owe: minus.some(p => (p.tied || 0) < -.5), hold: minus.some(p => p.rest < -.5) } };
function debtsPage() {
  const g = debtRows(), off = V.debts === 'closed', done = debts().filter(d => !d.open && !d.bill), bl = bills().filter(b => b.open === !off).map(billRow), { owed: a, out: b } = debtSums();
  const seg = `<div class="seg sec">${[['', 'Active'], ['closed', 'Closed']].map(([k, n]) => `<button type="button" data-a="debtTab" data-v="${k}" ${press((V.debts || '') === k)}>${n}</button>`).join('')}</div>`, box = (n, l, k) => l.length ? `<div class="panel"><h2>${n}${k ? hq(k) : ''}</h2>${l.join('')}</div>` : '';
  if (off) return seg + (done.length + bl.length ? `${box('Split bills', bl)}${done.length ? `<div class="panel">${bl.length ? '<h2>Debts</h2>' : ''}${done.map(debtRow).join('')}</div>` : ''}` : '<p class="empty">No closed debts yet. A debt moves here once it’s fully paid.</p>');
  const quiet = circle().filter(p => Math.abs(p.bal) < .5 && !debts().some(d => d.open && d.person === p.name)), hid = people().filter(p => p.off && !p.gone);
  return `${seg}<div class="panel"><div class="three two"><span>Owed to you<b class="num in">${money(a)}</b></span><span>You owe or hold<b class="num out">${money(b)}</b></span></div><div class="row" style="margin-top:16px"><button class="b p" data-a="billNew">Split a bill</button><button class="b" data-a="debtNew">Add debt</button><button class="b" data-a="forIn">Hold money</button>${hq('hold')}</div><button type="button" class="lnk" data-a="addPerson">Already holding some? Set the amount</button></div>
   ${box('Split bills', bl, 'split')}${box('I lent', g.lent, 'debt')}${box('I borrowed', g.owe, 'debt')}${box('Holding for others', g.hold, 'hold')}${bl.length + g.lent.length + g.owe.length + g.hold.length ? '' : '<p class="empty">Nothing open. Add a debt when you lend or borrow money.</p>'}
   ${quiet.length + hid.length ? `<details class="panel" data-fold="ppl-rest"><summary><h2>Settled and hidden people</h2><span class="mut small">${quiet.length + hid.length}</span><span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${[...quiet, ...hid].map(personRow).join('')}</details>` : ''}`;
}
function debtSheet(id) {
  const d = debts().find(x => x.id === id); if (!d) return closeSheet(); const at = `data-id="${esc(id)}"`, me = d.left > 0;
  const first = d.amt > 0 ? `<div class="line"><span class="ic" style="--c:#5b6370">${icon('ppl')}</span><span><span class="t">${d.side === 'lent' ? 'You lent' : 'You borrowed'}</span><span class="small mut">${esc(fdate(d.date))}, starting amount</span></span><b class="num">${money(d.amt)}</b></div>` : '';
  openSheet(d.person, `<div class="panel net"><div class="mut">${!d.open ? (d.wo ? 'Closed, with some let go' : 'Fully paid') : me ? esc(d.person) + ' owes you' : 'You owe ' + esc(d.person)}</div><div class="big num">${money(d.open ? Math.abs(d.left) : d.total)}</div><div class="mut">${esc(debtWhat(d))}, ${esc(fdate(d.date))}</div>${d.paid > .5 && d.open ? `<div class="meter"><i class="blue" style="width:${Math.min(100, d.paid / d.total * 100)}%"></i></div><div class="small mut">${money(d.paid)} of ${money(d.total)} paid</div>` : ''}</div>
   ${d.open ? `<button class="b p sec" style="width:100%" data-a="debtAdd" ${at}>Add record</button>` : ''}
   <h2 class="sec">History</h2>${dayList(d.recs)}${first}
   <div class="pya" style="margin-top:20px">${d.bill ? `<button class="b" data-a="bill" data-id="${esc(d.bill)}">${icon('list')}The bill</button>` : `<button class="b" data-a="debtEdit" ${at}>${icon('pen')}Edit</button>`}<button class="b" data-a="${d.done ? 'debtOpen' : 'debtDone'}" ${at}${d.open || d.done ? '' : ' disabled'}>${icon('check')}${d.done ? 'Open again' : 'Close debt'}</button><button class="b" data-a="person" data-id="${esc(d.person)}">${icon('ppl')}All with ${esc(d.person)}</button></div>`, 'debt:' + id, () => byId('debts', id) ? debtSheet(id) : closeSheet());
}
function debtForm(d) {
  const accts = `<option value="">Just note it, no account changes</option>${acctOpts('')}`;
  ask(d ? 'Edit debt' : 'Add debt', [['side', 'Which is it?', d?.side || 'lent', { opts: [['lent', 'I lent money'], ['owe', 'I borrowed money']] }], ['person', 'Who', d?.person || '', { list: 'ppl', ph: 'Name' }], ['name', 'What for', d?.name || '', { ph: 'Plane ticket' }], ['amt', d && !d.amt ? 'Extra amount without a record' : 'Amount', d?.amt || '', { num: 1 }], ['date', 'Date', d?.date || today(), { type: 'date' }], ...(d ? [] : [['acct', 'Account the money moved through', '', { opts: [], raw: accts }]]), ['', '', '', { html: `<datalist id="ppl">${names().map(n => `<option>${esc(n)}</option>`).join('')}</datalist>` }]], v => {
    const n = calc(v.amt || '0'); if (!v.person) return toast('Who is it?'); if (!(n > 0) && !(d && !d.amt)) return toast('Enter the amount'); if (!v.date) return toast('Pick a date');
    const person = people().find(p => norm(p.name) === norm(v.person))?.name || v.person, x = { ...(d || { id: uid() }), side: v.side, person, name: v.name, date: v.date, amt: r2(n || 0) }, a = v.acct && acct(v.acct);
    if (d && d.person !== person) { const l = txs().filter(t => t.debt === d.id).map(t => ({ ...clone(t), person })); if (l.length) putTx(l) }
    if (a) { x.amt = 0; const cur = a.cur || 'PHP'; putTx({ id: uid(), type: 'person', dir: v.side === 'lent' ? 'out' : 'in', person, amt: r2(n / rate(cur)), cur, php: r2(n), acct: a.id, date: v.date, ts: v.date === today() ? Date.now() : Date.parse(v.date + 'T12:00'), note: v.name || (v.side === 'lent' ? 'Lent' : 'Borrowed'), debt: x.id }) }
    const p = S.people.find(p => p.name === person); if (p) { delete p.off; delete p.gone } put('debts', x);
  }, d && (() => sure('Delete this debt?', `${d.person}, ${debtWhat(d)}. Its records stay, but are no longer tied to it.`, 'Yes, delete', () => { const l = txs().filter(t => t.debt === d.id).map(clone), was = clone(S.debts); S.debts = S.debts.filter(x => x.id !== d.id); if (l.length) putTx(l.map(({ debt, ...t }) => t)); saveS(); closeSheet(); toast('Deleted', () => { S.debts = was; if (l.length) putTx(l); saveS() }) })));
}
/* The popup behind Add record: a new one, or one that is already there. */
function debtAdd(id) {
  const d = debts().find(x => x.id === id), b = $('#cal'), me = d.left > 0, head = t => `<div class="shh"><h2 id="calT">${t}</h2><button type="button" class="b x" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  const opt = (k, ic, t, s) => `<button type="button" class="line" data-k="${k}"><span class="ic" style="--c:#5a4fcf">${icon(ic)}</span><span><span class="t">${t}</span><span class="small mut">${s}</span></span></button>`;
  const start = () => { b.innerHTML = head('Add record') + opt('back', 'check', me ? 'They paid me back' : 'I paid them back', 'New record that lowers this debt') + (d.bill ? '' : opt('more', 'plus', me ? 'I lent more' : 'I borrowed more', 'New record that adds to this debt')) + opt('old', 'list', 'Choose an existing record', 'Tie a record you already have to this debt') };
  const cand = q => { const f = matcher(q || ''); return txs().filter(t => !t.debt && (t.type === 'person' ? t.person === d.person : q && !t.g && /^(income|expense)$/.test(t.type)) && f(t)).slice(0, 30) };
  const list = q => cand(q).map(t => `<button type="button" class="line" data-t="${esc(t.id)}"><span><span class="t">${esc(t.note || t.cat || t.person)}</span><span class="small mut">${esc(fdate(t.date))}, ${esc(acct(t.acct)?.name || '')}</span></span><b class="num ${t.type === 'income' || t.dir === 'in' ? 'in' : 'out'}">${money(t.amt, t.cur)}</b></button>`).join('') || '<p class="empty">Nothing found.</p>';
  const old = () => { b.innerHTML = head('Choose a record') + `<p class="small mut sec">Its amount will change what’s left on this debt, so skip records you’ve already taken into account.</p><input id="dbQ" type="search" placeholder="Search all records" aria-label="Search all records" autocomplete="off"><div id="dbL">${list('')}</div>`; $('#dbQ').oninput = e => { $('#dbL').innerHTML = list(e.target.value.trim()) } };
  const tie = t => { const was = clone(t), go = () => { b.close(); const n = { ...clone(t), type: 'person', dir: t.type === 'income' ? 'in' : t.type === 'expense' ? 'out' : t.dir, person: d.person, debt: id }; delete n.cat; delete n.w; putTx(n); debtSheet(id); toast('Added to this debt', () => { putTx(was); debtSheet(id) }) }; t.type === 'person' ? go() : sure('Move this record to the debt?', `${t.note || t.cat}, ${money(t.amt, t.cur)}. It will no longer count as your ${t.type === 'income' ? 'income' : 'spending'}.`, 'Yes, move it', go, 'Not now') };
  start(); b.onclick = e => {
    e.stopPropagation(); const x = e.target.closest('button'), k = x?.dataset.k; if (e.target === b || x?.dataset.a) return b.close(); if (x?.dataset.t) return tie(T.get(x.dataset.t)); if (k === 'old') return old(); if (!k) return;
    b.close(); const dir = (k === 'back') === me ? 'in' : 'out'; openForm({ type: 'person', dir, person: d.person, debt: id, amt: '', note: k === 'back' ? debtWhat(d) + ', paid back' : debtWhat(d) }, true);
  }; b.showModal();
}
/* In the form for someone: which debt the record belongs to. A payment for the only debt goes there by itself. */
function debtPick(f) {
  const box = $('#dbtL'); if (!box) return; const l = debts().filter(d => norm(d.person) === norm(f.person || '') && (d.open || d.id === f.debt));
  if (f.debt === undefined && !f.id) { const pay = l.filter(d => d.left > 0 === (f.dir === 'in')); if (l.length === 1 && pay.length) f.debt = l[0].id; else if (!l.length) return void (box.hidden = true) }
  if (f.debt && !l.some(d => d.id === f.debt)) f.debt = undefined;
  box.hidden = !l.length; const h = `<option value="">Not part of a debt</option>${opts(l.map(d => [d.id, `${debtWhat(d)}, ${money(Math.abs(d.left))} left`]), f.debt || '')}`, s = $('#fDebt'); if (s.dataset.h !== h) { s.innerHTML = h; s.dataset.h = h }
}
Object.assign(ACT, {
  debt: d => debtSheet(d.id), debtTab: d => { V.debts = d.v; render() }, debtNew: () => debtForm(), debtEdit: d => debtForm(byId('debts', d.id)), debtAdd: d => debtAdd(d.id),
  debtDone: d => { const x = debts().find(y => y.id === d.id); sure('Close this debt?', `${money(Math.abs(x.left))} is still open. It will be let go, and no account changes.`, 'Yes, close it', () => { Object.assign(byId('debts', d.id), { done: today(), wo: x.left }); saveS(); debtSheet(d.id) }, 'Not yet') },
  debtOpen: d => { const x = byId('debts', d.id); delete x.done; delete x.wo; saveS(); debtSheet(d.id) },
});
