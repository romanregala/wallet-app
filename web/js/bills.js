/* Split bills on the Debts page: each one stays together, with a tick for whoever has paid, a message with someone's share,
   and several bills with one person settled at once. How a bill is stored is told in split.js. */
const bills = () => cached('bills', () => { const by = {}, ds = {}; for (const t of txs()) if (t.bill) (by[t.bill] ||= []).push(t); for (const d of debts()) if (d.bill && d.recs.length) (ds[d.bill] ||= []).push(d);
  return S.bills.map(b => { const l = (ds[b.id] || []).sort((x, y) => b.who.indexOf(x.person) - b.who.indexOf(y.person)); const recs = by[b.id] || []; return { ...b, ds: l, recs, labels: recs.find(t => !t.rb)?.labels || [], left: r2(l.reduce((a, d) => a + d.left, 0)), all: r2(l.reduce((a, d) => a + d.total, 0)), open: l.some(d => d.open) } }).filter(b => b.ds.length).sort((a, b) => b.date.localeCompare(a.date)) });
const sayBill = b => !b.open ? 'All paid' : b.payer ? `${b.payer} paid` : Math.abs(b.all - b.left) > .5 ? `${money(b.left)} of ${money(b.all)} still to come` : `${nOf(b.ds.length, 'person', 'people')} still to pay`;
const billRow = b => `<button class="line" data-a="bill" data-id="${esc(b.id)}"><span class="pfs2">${b.ds.slice(0, 3).map(d => face(d.person)).join('')}</span><span><span class="t">${esc(b.name)}</span><span class="small mut">${esc(fdate(b.date))}, ${esc(sayBill(b))}</span></span><b class="num ${!b.open ? 'mut' : b.left > 0 ? 'in' : 'out'}">${money(b.open ? Math.abs(b.left) : b.all)}</b></button>`;
function splitBill(id) {
  const b = bills().find(x => x.id === id); if (!b) return closeSheet(); const at = `data-id="${esc(id)}"`, me = b.recs.find(t => t.type === 'expense'), owe = !!b.payer, open = b.ds.filter(d => d.open), day = d => fdate(d, { month: 'short', day: 'numeric' });
  const paidTxt = d => { const p = d.recs.find(t => t.rb || (t.dir === 'in') !== owe); return p ? `Paid ${day(p.date)}${acct(p.acct) ? `, ${owe ? 'from' : 'into'} ${acct(p.acct).name}` : ', balanced out'}` : 'Paid' };
  const row = d => `<div>${face(d.person)}<button type="button" class="spn" data-a="debt" data-id="${esc(d.id)}"><b>${esc(d.person)}</b><small>${esc(!d.open ? paidTxt(d) : d.paid > .5 ? `${money(d.paid)} of ${money(d.total)} paid` : owe ? 'Tick when you’ve paid' : 'Tick when paid')}</small></button><b class="num">${money(d.open ? Math.abs(d.left) : d.total)}</b><button type="button" class="tick" data-a="billTick" data-id="${esc(d.id)}" ${press(!d.open)} aria-label="${esc(owe ? `You paid ${d.person}` : `${d.person} paid you`)}">${d.open ? '' : icon('check')}</button></div>`;
  const items = b.items?.length ? `<details class="sec"><summary class="small mut">${nOf(b.items.length, 'item')}<span class="chev">${icon('chev')}</span></summary>${b.items.map(x => `<div class="spz"><span>${esc(x.n || 'Item')}<small>${esc(owe ? x.on ? x.by > 1 ? `Shared by ${x.by}` : 'Only you' : 'Not yours' : x.w.length > 1 ? x.w.map(w => w || 'You').join(', ') : (x.w[0] || 'You') + ' only')}</small></span><b class="num">${money(x.a, b.cur)}</b></div>`).join('')}</details>` : '';
  openSheet(b.name, `<div class="bil"><div class="panel net"><div class="mut">${!b.open ? 'All paid' : owe ? `You owe ${esc(b.payer)}` : 'Still to come'}</div><div class="big num">${money(b.open ? Math.abs(b.left) : b.all)}</div><div class="mut">${esc(fdate(b.date))}, bill of ${money(b.total, b.cur)}</div></div>
   <div class="spr"><div>${face('')}<span><b>Your share</b><small>${me ? esc(me.cat) : 'Nothing of this was yours'}</small></span><b class="num">${money(me?.php || 0)}</b></div>${b.ds.map(row).join('')}</div>
   ${!owe && open.length ? `<button class="b p splw sec" data-a="billSend" ${at}>${open.length === 1 ? `Send ${esc(open[0].person)} the share` : 'Send someone their share'}</button>` : ''}
   ${items}${me?.rc?.length ? `<div class="chips sec">${me.rc.map((r, i) => `<button type="button" class="chip" data-a="billRc" ${at} data-i="${i}">View receipt${me.rc.length > 1 ? ' ' + (i + 1) : ''}</button>`).join('')}</div><div id="rcView"></div>` : ''}
   <div class="pya" style="margin-top:20px"><button class="b" data-a="splEdit" ${at}>${icon('pen')}Edit</button><button class="b d" data-a="billDel" ${at}>${icon('bin')}Delete</button></div></div>`, 'bill:' + id, () => bills().some(x => x.id === id) ? splitBill(id) : closeSheet());
}
/* One question, with the same account boxes as everywhere */
function askAcct(title, go) { const s = document.createElement('select'); s.innerHTML = acctOpts(''); s.setAttribute('aria-label', title); s.selectedIndex = -1; s.onchange = () => go(s.value); openPick(s) }
const payLeg = (d, v, a, x = {}) => { const cur = acct(a)?.cur || 'PHP'; return { id: uid(), type: 'person', dir: d.left > 0 ? 'in' : 'out', person: d.person, amt: r2(v / rate(cur)), cur, php: r2(v), acct: a, date: today(), ts: Date.now(), note: debtWhat(d) + ', paid back', debt: d.id, ...(d.bill ? { bill: d.bill, g: d.bill, rb: 1 } : {}), ...x } };
/* Several debts with one person: what both sides owe cancels out, without moving any account, and only the difference is paid. */
function settleLegs(l, a) {
  const net = r2(l.reduce((s, d) => s + d.left, 0)), big = l.filter(d => net < 0 ? d.left < 0 : d.left > 0), small = l.filter(d => !big.includes(d)); let off = r2(small.reduce((s, d) => s + Math.abs(d.left), 0)); const even = { note: 'Balanced out' }, out = small.map(d => payLeg(d, Math.abs(d.left), '', even));
  for (const d of big) { const v = Math.abs(d.left), k = r2(Math.min(off, v)); off = r2(off - k); if (k > .004) out.push(payLeg(d, k, '', even)); if (v - k > .004) out.push(payLeg(d, r2(v - k), a)) }
  return out;
}
function settleBox(name) { // in someone's window, when there is more than one
  const l = debts().filter(d => d.open && d.person === name); if (l.length < 2) return ''; const net = r2(l.reduce((s, d) => s + d.left, 0));
  return `<div class="panel spc">${l.map(d => `<div><span>${esc(debtWhat(d))}<small>${esc(fdate(d.date))}${d.left < 0 ? `, you owe` : ', owes you'}</small></span><b class="num ${d.left > 0 ? 'in' : 'out'}">${d.left > 0 ? '+' : '−'}${money(Math.abs(d.left))}</b></div>`).join('')}<div class="big1"><span>${Math.abs(net) < .5 ? 'You’re even' : net > 0 ? `${esc(name)} owes you` : `You owe ${esc(name)}`}</span><b class="num">${money(Math.abs(net))}</b></div><button class="b p splw" data-a="settleAll" data-id="${esc(name)}">Settle all ${l.length}</button></div>`;
}
/* What someone had and owes, as plain text for a chat */
function shareText(b, who) {
  const m = n => exact(n, b.cur), d = b.ds.find(x => x.person === who), sum = r2(d.total / b.rate), l = [`${b.name}, ${fdate(b.date, { month: 'short', day: 'numeric' })}`]; let had = 0;
  if (b.how === 'item' && b.items) { for (const x of b.items) if (x.w.includes(who)) { const v = r2(x.a / x.w.length); had = r2(had + v); l.push(`${x.n || 'Item'}${x.w.length > 1 ? ` (1/${x.w.length})` : ''} ${m(v)}`) } const e = r2(sum - had); if (Math.abs(e) > .05) l.push(`${e > 0 ? 'Service charge or tax' : 'Discount'} ${m(e)}`) }
  else l.push(`Total ${m(b.total)}${b.how === 'even' ? `, shared by ${b.who.length}` : ''}`);
  l.push(`Your share: ${m(sum)}`); if (d.paid > .5) l.push(`Paid ${exact(d.paid)}, ${exact(d.left)} left`); return l.join('\n');
}
async function sendText(text) {
  const copy = async () => { await navigator.clipboard.writeText(text); toast('Copied. Paste it in your chat.') };
  try { if (window.Phone?.share) await Phone.share(text); else if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ text }); else await copy() } catch (e) { if (e?.name === 'AbortError') return; try { await copy() } catch (x) { toast('Hold the text to copy it') } }
}
function sendSheet(title, l) { // l: [name, text]; with more than one, the names come first
  const d = $('#cal'), show = i => { d.innerHTML = `<div class="shh"><h2 id="calT">${esc(title)}</h2>${xBtn}</div>${l.length > 1 ? `<div class="chips sec">${l.map(([n], k) => `<button type="button" class="chip" data-k="${k}" ${press(k === i)}>${esc(n)}</button>`).join('')}</div>` : ''}<p class="msg">${esc(l[i][1])}</p><p class="small mut" style="margin:0 0 14px">You choose where to send it. Nothing is sent by itself.</p><button type="button" class="b p splw" data-ok="${i}">${window.Phone?.native || navigator.share && matchMedia('(pointer:coarse)').matches ? 'Send' : 'Copy'}</button>` };
  show(0); d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); if (b?.dataset.k) return show(+b.dataset.k); if (b?.dataset.ok) { d.close(); sendText(l[+b.dataset.ok][1]) } }; d.onclose = () => { d.onclose = d.onclick = null }; d.showModal();
}
const billEdit0 = ACT.edit;
Object.assign(ACT, {
  edit: d => { const t = T.get(d.id); t?.bill && bills().some(b => b.id === t.bill) ? splitBill(t.bill) : billEdit0(d) }, bill: d => splitBill(d.id),
  billTick: d => {
    const x = debts().find(y => y.id === d.id), again = () => splitBill(x.bill); if (!x) return;
    if (x.open) return askAcct(x.left > 0 ? `Where did ${x.person}’s ${money(x.left)} go?` : `Where did you pay ${money(-x.left)} from?`, a => { const p = payLeg(x, Math.abs(x.left), a); putTx(p); again(); toast(x.left > 0 ? `${x.person} is paid` : `You paid ${x.person}`, () => { delTx(p.id); again() }) });
    const l = x.recs.filter(t => t.rb || (t.dir === 'in') === (x.side === 'lent')).map(clone); sure('Not paid after all?', `${l.length > 1 ? 'The payments' : 'The payment'} of ${money(x.paid)} will be taken off, and your balance changes back.`, 'Yes, take it off', () => { delTx(l.map(t => t.id)); again(); toast('Taken off', () => { putTx(l); again() }) });
  },
  billSend: d => { const b = bills().find(x => x.id === d.id), l = b.ds.filter(x => x.open); sendSheet(l.length > 1 ? 'Send someone their share' : `Send ${l[0].person} the share`, l.map(x => [x.person, shareText(b, x.person)])) },
  billRc: d => rcOpen(bills().find(x => x.id === d.id).recs.find(t => t.type === 'expense').rc[+d.i], +d.i),
  splEdit: d => {
    const b = bills().find(x => x.id === d.id), php = x => String(r2(x.total / b.rate)), has = Object.fromEntries(b.ds.filter(x => x.paid > .5).map(x => [x.person, true]));
    openSplit({ type: 'expense', amt: String(b.total), cur: b.cur, rate: b.cur === 'PHP' ? '' : b.rate, date: b.date, note: b.name === b.cat ? '' : b.name, cat: b.cat, acct: b.acct, labels: b.labels || [], split: b.payer ? [] : b.ds.map(x => ({ who: x.person, amt: php(x) })), bl: { how: b.how, items: b.items } },
      { id: b.id, debt: Object.fromEntries(b.ds.map(x => [x.person, x.id])), has, payer: b.payer || null, n: b.n || 2, ...(b.own ? { own: { '*': String(b.own) } } : {}), back: { title: b.name, again: () => splitBill(b.id) } });
  },
  billDel: d => { const b = bills().find(x => x.id === d.id); sure('Delete this bill?', `${b.name}, ${money(b.total, b.cur)}. Its ${nOf(b.recs.length, 'record')} will be deleted, payments included, and your balances change back. You can bring them back for 30 days.`, 'Yes, delete', () => { const l = txs().filter(t => t.bill === b.id || t.g === b.id).map(clone); delTx(l.map(t => t.id), true); closeSheet(); toast('Bill deleted', () => putTx(l)) }) },
  settleAll: d => {
    const l = debts().filter(x => x.open && x.person === d.id), net = r2(l.reduce((s, x) => s + x.left, 0)), go = a => { const p = settleLegs(l, a); putTx(p); personSheet(d.id); toast(`${l.length} settled with ${d.id}`, () => { delTx(p.map(t => t.id)); personSheet(d.id) }) };
    Math.abs(net) < .005 ? go('') : askAcct(net > 0 ? `Where did ${d.id}’s ${money(net)} go?` : `Where did you pay ${money(-net)} from?`, go);
  },
});
