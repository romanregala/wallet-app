/* Going somewhere with others: a trip's label can carry who's coming (`who`). Its bills are the split bills with that label,
   so everything here is read from them: what everyone spent, who owes whom, and closing the trip. */
const tripWho = n => labelOf(n)?.who || [];
const tripBills = n => bills().filter(b => b.labels?.includes(n));
/* one line per person: what is still open between us on this trip's bills (+ they owe me) */
function tripPeople(n) {
  const l = {}, add = w => l[w] ||= { who: w, ds: [], left: 0 }; tripWho(n).forEach(add);
  for (const b of tripBills(n)) for (const d of b.ds) { const x = add(d.person); x.ds.push(d); x.left = r2(x.left + (d.open ? d.left : 0)) }
  return Object.values(l).map(x => ({ ...x, open: x.ds.some(d => d.open) }));
}
const andNames = l => l.length > 3 ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} others` : andList(l);
const tripAllSpent = n => { const l = tripBills(n), own = tripInfo(n).list.filter(t => !t.bill).reduce((a, t) => a + t.php, 0); return r2(own + l.reduce((a, b) => a + b.total * b.rate, 0)) };
const matesOn = n => tripWho(n).length > 0 || tripBills(n).length > 0;
const mateSay = x => !x.ds.length ? 'No bills yet' : !x.open ? 'All settled' : Math.abs(x.left) < .5 ? 'You’re even' : x.left > 0 ? 'Owes you' : `You owe ${x.who}`;
function matesPanel(n) { // on the trip's page
  if (!matesOn(n)) return ''; const l = labelOf(n), t = tripInfo(n), k = tripBills(n).length, all = t.from && t.to ? dayGap(t.from, t.to) + 1 : 0, day = t.from && t.from <= today() && !(t.to && t.to < today()) ? `Day ${dayGap(t.from, today()) + 1}${all ? ` of ${all}` : ''}` : '', who = tripPeople(n).map(x => x.who);
  return `<div class="panel mtp"><p class="mut">${esc([day, 'with ' + andNames(who)].filter(Boolean).join(', ').replace(/^w/, 'W'))}</p><div class="sps"><div><span>Everyone’s spending</span><b class="num">${money(tripAllSpent(n))}</b></div><div><span>Your own share</span><b class="num">${money(t.total)}</b></div></div>
   <div class="spr">${tripPeople(n).map(x => `<div>${face(x.who)}<button type="button" class="spn" data-a="person" data-id="${esc(x.who)}"><b>${esc(x.who)}</b><small>${esc(mateSay(x))}</small></button><b class="num ${x.left > .5 ? 'in' : x.left < -.5 ? 'out' : 'mut'}">${x.open ? money(Math.abs(x.left)) : ''}</b></div>`).join('')}</div>
   ${l.off ? `<button type="button" class="b splw" data-a="tripOpen" data-v="${esc(n)}">Open the trip again</button>` : `<button type="button" class="b p splw" data-a="tripBill" data-v="${esc(n)}">Add a bill</button>`}
   <div class="row mtb">${k ? `<button type="button" class="b" data-a="tripBillsAll" data-v="${esc(n)}">See ${k === 1 ? 'the bill' : k === 2 ? 'both bills' : `all ${k} bills`}</button>` : ''}${l.off ? '' : `<button type="button" class="b" data-a="tripClose" data-v="${esc(n)}">Settle and close</button>`}</div></div>`;
}
const tripBillsAll = n => { const l = tripBills(n); openSheet(l.length === 1 ? 'The bill' : l.length === 2 ? 'Both bills' : `All ${l.length} bills`, `<div class="panel">${l.map(billRow).join('')}</div>`, 'tbills:' + n, () => tripBillsAll(n)) };
/* what was settled for a trip carries its name, so a tick can be taken off again */
const tripPaid = (x, n) => x.ds.flatMap(d => d.recs.filter(t => t.stl && (S.labelAlias[t.stl] || t.stl) === n));
function tripClose(n) {
  const l = labelOf(n); if (!l) return closeSheet(); const at = `data-v="${esc(n)}"`, ppl = tripPeople(n).filter(x => x.ds.length), over = l.to && l.to < today(), open = ppl.filter(x => x.open).length;
  const row = x => { const p = tripPaid(x, n), via = p.find(t => t.acct), v = x.open ? Math.abs(x.left) : r2(p.filter(t => t.acct).reduce((a, t) => a + t.php, 0)), say = x.open ? Math.abs(x.left) < .5 ? 'You’re even. Tick to settle' : x.left > 0 ? 'Tick when they’ve paid you' : 'Tick when you’ve paid' : via ? `${via.dir === 'in' ? 'Paid you, into' : 'You paid, from'} ${acct(via.acct)?.name || 'an old account'}` : 'All settled';
    return `<div>${face(x.who)}<span><b>${esc(x.who)}</b><small>${esc(say)}</small></span><b class="num ${!x.open ? 'mut' : x.left > 0 ? 'in' : 'out'}">${v > .004 ? money(v) : ''}</b><button type="button" class="tick" data-a="tripTick" ${at} data-id="${esc(x.who)}" ${press(!x.open)} aria-label="Settled with ${esc(x.who)}">${x.open ? '' : icon('check')}</button></div>` };
  openSheet(`Close ${n}?`, `<p class="mut" style="margin:0 0 10px">${over ? `The trip ended ${esc(dShort(l.to))}.` : 'New records stop getting its label.'}</p>${ppl.length ? `<div class="spr">${ppl.map(row).join('')}</div><button type="button" class="b splw" data-a="tripSend" ${at}>Send everyone the summary</button>` : ''}
   <button type="button" class="b p splw" style="margin-top:10px" data-a="tripShut" ${at}>Close trip</button><p class="small mut">Closed trips stay in Reports, and you can open them again.${open ? ' Anything unpaid stays in Debts.' : ''}</p>`, 'tclose:' + n, () => tripClose(n));
}
function tripText(n) { // for a chat; plain lines, and only what this Wallet knows
  const t = tripInfo(n), l = [...tripBills(n)].sort((a, b) => a.date.localeCompare(b.date)), out = [n + (t.from ? `, ${dShort(t.from)}${t.to ? ' to ' + dShort(t.to) : ''}` : ''), ''];
  for (const b of l) out.push(`${fdate(b.date, { month: 'short', day: 'numeric' })}  ${b.name}: ${exact(b.total, b.cur)}${b.payer ? `, paid by ${b.payer}` : ''}`); out.push('');
  for (const x of tripPeople(n)) if (x.ds.length) out.push(!x.open || Math.abs(x.left) < .5 ? `${x.who}: settled` : x.left > 0 ? `${x.who} pays me ${exact(x.left)}` : `I pay ${x.who} ${exact(-x.left)}`);
  return out.join('\n');
}
function tripShut(n) {
  const l = labelOf(n), was = { trip: S.trip, to: l.to, off: l.off }; if (S.trip === n) S.trip = ''; if (l.from && l.from <= today() && (!l.to || l.to > today())) l.to = today(); l.off = true; saveS(); closeSheet();
  toast(`${n} is closed`, () => { const x = labelOf(n); S.trip = was.trip; if (x) { x.to = was.to; x.off = was.off } saveS() });
}
/* ---- who's coming, while starting a trip or changing it ---- */
const matesBox = () => `<div id="tfW">${matesRow()}</div>`;
const matesRow = () => `<span class="lb">Who’s coming?</span><div class="spw"><span>${face('')}You</span>${TF.who.map(n => `<button type="button" data-a="tfDrop" data-v="${esc(n)}" aria-label="Take ${esc(n)} off">${face(n)}<b aria-hidden="true">×</b>${esc(n)}</button>`).join('')}<button type="button" data-a="tfAdd"><i class="pfa new">+</i>Add</button></div><p class="small mut" style="margin:-4px 0 14px">${TF.who.length ? 'New bills are split with them. You can change it on each bill.' : 'Going alone? Leave it.'}</p>`;
const matesDraw = () => { const e = $('#tfW'); if (e) e.innerHTML = matesRow() };
Object.assign(ACT, {
  tfAdd: () => namePick('Who’s coming?', TF.who, matesDraw), tfDrop: d => { TF.who = TF.who.filter(n => n !== d.v); matesDraw() },
  tripBill: d => openSplit({ labels: [d.v] }, { back: { title: d.v, again: () => tripSheet(d.v) }, done: (t, undo) => { closeSheet(); tripSheet(d.v); toast('Bill split and saved', undo) } }), tripBillsAll: d => tripBillsAll(d.v), tripClose: d => tripClose(d.v), tripShut: d => tripShut(d.v), tripSend: d => sendSheet('Send everyone the summary', [['Everyone', tripText(d.v)]]),
  tripOpen: d => { const l = labelOf(d.v), was = [S.trip, l.to, l.off], go = () => { S.trip = d.v; l.off = false; if (l.to && l.to < today()) l.to = ''; saveS(); tripSheet(d.v); toast(`${d.v} is open again. New records get its label`, () => { [S.trip, l.to, l.off] = was; saveS(); tripSheet(d.v) }) }; S.trip && S.trip !== d.v ? sure(`Open ${d.v} again?`, `It takes over from ${S.trip}, which stops labeling new records.`, 'Yes, open it', go, 'Not now') : go() },
  tripTick: d => {
    const n = d.v, x = tripPeople(n).find(p => p.who === d.id), again = () => tripClose(n); if (!x) return;
    if (!x.open) { const l = tripPaid(x, n).map(clone); if (!l.length) return toast(`Each bill with ${x.who} was ticked on its own. Open the bill to change it.`); return sure('Not settled after all?', `The payment with ${x.who} will be taken off, and your balance changes back.`, 'Yes, take it off', () => { delTx(l.map(t => t.id)); again(); toast('Taken off', () => { putTx(l); again() }) }) }
    const go = a => { const p = settleLegs(x.ds.filter(y => y.open), a).map(t => ({ ...t, stl: n })); putTx(p); again(); toast(`Settled with ${x.who}`, () => { delTx(p.map(t => t.id)); again() }) };
    Math.abs(x.left) < .005 ? go('') : askAcct(x.left > 0 ? `Where did ${x.who}’s ${money(x.left)} go?` : `Where did you pay ${money(-x.left)} from?`, go);
  },
});
