/* The weekly balance check: each account in use is compared with what the bank app shows, and a difference comes with its likely cause.
   S.chk = { at, off: [accountId] }: when it was last finished, and the accounts left out of it.
   What was ticked or typed today is kept on the device until the check is finished. */
if (!P.edit) P.edit = 'M4 20l1-4L16 5l3 3L8 19l-4 1M14 7l3 3';
const CHK_DAYS = 7;
let CK = null; // { date, same: [accountId], real: { accountId: typed }, open }
const chkKeep = () => local.set('pl2-chk', { ...CK, open: '' });
const chkState = () => { const was = CK || local.get('pl2-chk'); return CK = was?.date === today() ? was : { date: today(), same: [], real: {}, open: '' } };
const chkAge = () => S.chk?.at ? dayGap(S.chk.at, today()) : 999;
const chkList = () => cached('chk', () => {
  const used = new Set(recent(45).flatMap(t => [t.acct, t.to])), off = S.chk?.off || [];
  return ordered().filter(a => !off.includes(a.id) && !/investment|insurance/i.test(a.kind) && (used.has(a.id) || (!noNet(a) && Math.abs(balances()[a.id]) > .5)));
});
/* The other accounts can be checked too, but don't count as unfinished. Those updated by their value have their own button. */
const chkRest = () => { const on = new Set(chkList()), off = S.chk?.off || []; return ordered().filter(a => !on.has(a) && !off.includes(a.id)) };
const chkVal = a => { const t = valTxt(a), id = esc(a.id); return `<div class="ckr"><div class="ckt">${acctIc(a)}<button type="button" class="ckn" data-a="valOpen" data-id="${id}"><span class="t">${esc(a.name)}</span><span class="cka"><b class="num">${t.big}</b></span><span class="small mut">${esc(t.sub)}</span></button><button type="button" class="b s" data-a="valOpen" data-id="${id}">Update</button></div></div>` };
const chkGap = a => { const v = typedBal(a, CK.real[a.id] ?? ''); return isNaN(v) ? null : r2(v - balances()[a.id]) }; // real minus recorded; null when nothing is typed
const chkDone = a => CK.same.includes(a.id) || chkGap(a) === 0;

/* What could explain a gap, most telling first. Each has a line and a button. */
function chkWhy(a, d) {
  const out = [], near = (x, y, by = .01) => Math.abs(x - y) <= Math.max(.01, y * by), v = Math.abs(d), php = r2(v * rate(a.cur || 'PHP')), day = x => esc(fdate(x, { month: 'short', day: 'numeric' }));
  const other = [...chkList(), ...chkRest()].find(b => b.id !== a.id && (b.cur || 'PHP') === (a.cur || 'PHP') && !CK.same.includes(b.id) && chkGap(b) && Math.abs(chkGap(b) + d) < .01);
  if (other) out.push({ t: `${esc(other.name)} is off by the same amount the other way. A transfer between them may be missing.`, b: 'Add the transfer', f: { type: 'transfer', acct: d < 0 ? a.id : other.id, to: d < 0 ? other.id : a.id, amt: v } });
  const pay = usualPay(); if (d > 0 && pay && near(php, pay, .15)) out.push({ t: 'This is close to your usual salary. It may not be recorded yet.', b: 'Add the salary', f: { type: 'income', acct: a.id, amt: v, cur: a.cur || 'PHP', cat: txs().find(isPay)?.cat, note: txs().find(isPay)?.note || 'Salary' } });
  for (const p of due(3).filter(p => p.php > 0 && near(php, p.php, .02) && (p.type === 'transfer' ? (d < 0 ? p.acct : p.to) === a.id : p.acct === a.id && planIn(p) === d > 0)).slice(0, 1)) out.push({ t: `${esc(p.name)}, ${money(p.php)}, was due ${day(p.date)} and isn’t marked as paid.`, b: 'Open it', plan: p.id });
  const l = recent(14).filter(t => t.acct === a.id && ['expense', 'income'].includes(t.type)), dup = l.find((t, i) => near(t.amt, v) && (t.type === 'expense') === d > 0 && l.some((u, k) => k > i && u.type === t.type && u.date === t.date && u.amt === t.amt && norm(u.note) === norm(t.note)));
  if (dup) out.push({ t: `${esc(dup.note || dup.cat)} is recorded twice on ${day(dup.date)}.`, b: 'Open one of them', rec: dup.id });
  return out;
}
/* A card: an amount far below what's owed is probably one purchase, typed in the wrong place */
const chkOne = (a, d) => { const owed = -balances()[a.id], v = r2(owed - d); return isCard(a) && v > 0 && v < owed * .6 ? v : 0 };
function chkSay(a) {
  const b = balances()[a.id], d = CK.same.includes(a.id) ? 0 : chkGap(a), owe = isCard(a);
  return chkDone(a) ? `<span class="cka"><b class="num">${money(owe ? Math.abs(b) : b, a.cur)}</b> <span class="small ckm">Matches</span></span>` : d ? `<span class="small ckd">${money(Math.abs(d), a.cur)} ${owe ? (d < 0 ? 'more owed' : 'less owed') : d < 0 ? 'missing' : 'extra'}</span>` : `<span class="cka"><b class="num">${money(owe ? Math.abs(b) : b, a.cur)}</b>${owe ? ` <span class="small mut">${b > 0 ? 'overpaid' : 'owed'}</span>` : ''}</span>`;
}
function chkRow(a) {
  const id = esc(a.id), ok = chkDone(a), open = CK.open === a.id, owe = isCard(a);
  return `<div class="ckr${ok ? ' ckok' : ''}"><div class="ckt">${acctIc(a)}<button type="button" class="ckn" data-a="chkOpen" data-id="${id}" aria-expanded="${open}"><span class="t">${esc(a.name)}</span>${chkSay(a)}</button>${ok || open ? '' : `<button type="button" class="ckb" data-a="chkOpen" data-id="${id}" aria-label="${esc(a.name)} is different">${icon('edit')}</button>`}<button type="button" class="ckb" data-a="chkSame" data-id="${id}" ${press(ok)} aria-label="${esc(a.name)} matches">${icon('check')}</button></div>
    ${open ? `<div class="cko"><label>${owe ? 'Everything you owe on this card (outstanding balance)' : a.kind === 'Cash' ? 'What you counted' : 'What the bank app shows'}<input id="ckV" data-id="${id}" inputmode="decimal" autocomplete="off" maxlength="40" placeholder="0.00" value="${esc(CK.real[a.id] || '')}"></label><div id="ckW">${chkFix(a)}</div></div>` : ''}</div>`;
}
function chkFix(a) {
  const d = CK.same.includes(a.id) ? null : chkGap(a), id = esc(a.id), off = `<button type="button" class="lnk" data-a="chkOff" data-id="${id}">Don’t ask about this account</button>`; if (d === null) return off;
  if (!d) return '<p class="ckm small">That matches.</p>';
  const cur = a.cur || 'PHP', why = chkWhy(a, d), one = chkOne(a, d);
  return `<p class="ckg"><b class="num ${d < 0 ? 'out' : 'in'}">${money(Math.abs(d), cur)}</b> ${isCard(a) ? (d < 0 ? 'more owed than recorded' : 'less owed than recorded') : d < 0 ? 'less than recorded' : 'more than recorded'}</p>
    ${one ? `<div class="ckw">${icon('spark')}<span>If ${money(one, cur)} is a single purchase, add it here. The box above is for everything you owe.<button type="button" class="b s p" data-a="chkBuy" data-id="${id}">Add the purchase</button></span></div>` : ''}
    ${why.map((w, i) => `<div class="ckw">${icon('spark')}<span>${w.t}<button type="button" class="b s p" data-a="chkDo" data-id="${id}" data-i="${i}">${w.b}</button></span></div>`).join('')}
    <div class="ckx"><button type="button" class="b" data-a="chkAdd" data-id="${id}">Add what’s missing</button><button type="button" class="b" data-a="chkFix" data-id="${id}">Just change the balance</button></div>`;
}
function chkSheet() {
  chkState(); const l = chkList(), n = l.filter(chkDone).length, rest = chkRest(), gaps = [...l, ...rest].filter(a => !chkDone(a) && chkGap(a));
  openSheet('Check balances', `<p class="mut">Compare with your bank apps. Tap the check if it’s the same, or the pencil if it’s different.</p>
   <div class="ckp" role="status"><span>${n} of ${l.length} checked${gaps.length ? `, ${gaps.length} to fix` : ''}</span><span class="meter"><i style="width:${l.length ? n / l.length * 100 : 0}%"></i></span></div>
   <div class="panel ckl">${l.map(chkRow).join('') || '<p class="empty">No accounts to check.</p>'}</div>
   ${rest.length ? `<h3>Other accounts</h3><p class="small mut" style="margin:4px 0 10px">Set aside or not used lately. Check them when you like.</p><div class="panel ckl">${rest.map(a => earnOf(a).k === 'val' ? chkVal(a) : chkRow(a)).join('')}</div>` : ''}
   ${S.chk?.off?.length ? `<button type="button" class="lnk" data-a="chkAll">Show the ${S.chk.off.length} account${S.chk.off.length > 1 ? 's' : ''} you left out</button>` : ''}
   <button type="button" class="b p wide" data-a="chkEnd">${n === l.length ? 'Finish, everything matches' : 'Finish for now'}</button>
   <p class="small mut tun">Only what you record changes. Nothing is read from your banks.</p>`, 'check', chkSheet);
}
const chkLine = () => `<button type="button" data-a="check" style="--c:#007a44">${icon('check')}<span>Check balances<small>${!S.chk?.at ? 'Not checked yet' : chkAge() ? `Last checked ${chkAge()} day${chkAge() > 1 ? 's' : ''} ago` : 'Checked today'}</small></span></button>`;
const chkAt = d => { chkState(); return acct(d.id) };
Object.assign(ACT, {
  check: () => { chkState().open = ''; chkSheet() },
  chkOpen: d => { chkAt(d); CK.open = CK.open === d.id ? '' : d.id; CK.same = CK.same.filter(x => x !== d.id); chkSheet(); $('#ckV')?.focus() },
  chkSame: d => { const a = chkAt(d), g = !CK.same.includes(a.id) && chkGap(a); if (g) { CK.open = a.id; chkSheet(); return toast(`${money(Math.abs(g), a.cur)} apart. Add what’s missing, or just change the balance`) } delete CK.real[d.id]; CK.same = CK.same.includes(d.id) ? CK.same.filter(x => x !== d.id) : [...CK.same, d.id]; if (CK.open === d.id) CK.open = ''; chkKeep(); chkSheet() },
  chkOff: d => { chkState(); S.chk = { ...S.chk, off: [...(S.chk?.off || []), d.id] }; CK.open = ''; ver++; saveS(); chkSheet() },
  chkAll: () => { S.chk = { ...S.chk, off: [] }; ver++; saveS(); chkSheet() },
  chkDo: d => { const a = chkAt(d), w = chkWhy(a, chkGap(a))[d.i]; if (!w) return; if (w.f) openForm({ ...w.f, chk: true }, true); else if (w.plan) planSheet(w.plan); else openForm(T.get(w.rec)) },
  chkAdd: d => { const a = chkAt(d), g = chkGap(a); openForm({ type: g < 0 ? 'expense' : 'income', acct: a.id, amt: Math.abs(g), cur: a.cur || 'PHP', chk: true }, true) },
  chkBuy: d => { const a = chkAt(d), v = chkOne(a, chkGap(a) || 0); if (!v) return; delete CK.real[a.id]; CK.open = ''; chkKeep(); openForm({ type: 'expense', acct: a.id, amt: v, cur: a.cur || 'PHP', chk: true }, true) },
  chkFix: d => { const a = chkAt(d), g = chkGap(a), add = x => { const n = acct(a.id); if (n) { n.opening = r2((+n.opening || 0) + x); saveS() } }; if (!g) return; add(g); CK.open = ''; chkKeep(); chkSheet(); toast(`${a.name} corrected, no record added`, () => { add(-g); if (!$('#sheet').hidden && $('.ckl')) chkSheet() }) },
  chkEnd: () => { const l = chkList(), n = l.filter(chkDone).length, m = chkRest().filter(chkDone).length; const ok = Object.fromEntries([...l, ...chkRest()].filter(chkDone).map(a => [a.id, today()])); if (n || m) { S.chk = { ...S.chk, ...(n ? { at: today() } : {}), ok: { ...S.chk?.ok, ...ok } }; saveS() } closeSheet(); toast(!n ? m ? `${m} other account${m > 1 ? 's' : ''} checked` : 'Nothing was checked' : n === l.length ? 'All balances match' : `${n} of ${l.length} balances checked`) },
});
document.addEventListener('input', e => { if (e.target.id !== 'ckV') return; CK.real[e.target.dataset.id] = e.target.value; chkKeep(); const a = acct(e.target.dataset.id), r = e.target.closest('.ckr'); $('#ckW').innerHTML = chkFix(a); r.querySelector('.ckn').lastElementChild.outerHTML = chkSay(a); r.querySelector('.ckb').setAttribute('aria-pressed', chkDone(a)) });
document.addEventListener('keydown', e => { if (e.target.id === 'ckV' && e.key === 'Enter') { e.preventDefault(); CK.open = chkGap(acct(e.target.dataset.id)) ? CK.open : ''; chkSheet() } });
