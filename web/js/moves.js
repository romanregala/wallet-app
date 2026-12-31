/* Regular transfers between one's own accounts, such as moving the rent to the account it is paid from. Each is a planned transfer
   with mv: 1. One that belongs to a bill has for (the bill's id), at (the due date it is for), before (how many days earlier), and
   own when its amount was typed instead of following the bill. `stop` is 'bill' when it ends together with the bill. */
const moveBills = () => plans().filter(p => !planIn(p) && !p.mv && !isCard(acct(p.acct) || {}));
const moveFor = id => plans().find(p => p.mv && p.for === id);
const moveAmt = b => Math.ceil(r2(planAmt(b))) || 0; // whole pesos, so the account is never a few centavos short
const BEFORE = [[0, 'On the same day'], [1, '1 day before'], [2, '2 days before'], [3, '3 days before'], [5, '5 days before'], [7, 'A week before']];
/* How many are still to come, counting the next one */
const moveLeft = p => { if (!p.until) return 0; let n = 0; const d = p.at || p.next; while (n < 600 && stepDate(d, n * (+p.every || 1), p.unit) <= p.until) n++; return n };
/* The next due date this can still be for, and the day to move the money. When that day has passed but the bill is still ahead, it's today. */
function moveStart(b, before, after = '') {
  let at = b.next, k = 0; while ((at < today() || at <= after) && k++ < 600) at = stepDate(b.next, k * (+b.every || 1), b.unit);
  const d = dayOff(at, -before); return { at, next: d < today() ? today() : d };
}
/* When a bill changes, its transfer follows: the date, how often, the end and, unless it was typed, the amount */
function moveSync(id, was) {
  const b = byId('plans', id); if (!b) return;
  for (const m of S.plans) if (m.mv && m.for === id) {
    if (was && was !== b.next) { m.at = m.at === was ? b.next : m.at > was ? stepDate(b.next, +b.every || 1, b.unit) : m.at; m.next = dayOff(m.at, -m.before) }
    m.every = b.every; m.unit = b.unit; if (!m.own) m.amt = moveAmt(b); if (m.stop === 'bill') m.until = b.until || '';
  }
}
const moveSub = p => { const b = p.for && byId('plans', p.for); return b ? `For ${b.name}, due ${fdate(p.date && p.date !== p.next ? dayOff(p.date, p.before) : p.at, { month: 'short', day: 'numeric' })}` : acct(p.to) ? 'To ' + acct(p.to).name : '' };

let MV = null; // the regular transfer being made or changed
function moveForm(p, pre = {}) {
  const n = p || { every: 1, unit: 'm', before: 3, next: today(), ...pre }, l = moveBills(), b0 = n.for && l.find(b => b.id === n.for), left = p && p.stop !== 'bill' ? moveLeft(p) : 0; MV = { p, after: pre.after || '' };
  const sel = v => '<option value="">Choose…</option>' + acctOpts(v);
  ask(p ? 'Edit regular transfer' : 'Regular transfer', [
    ['for', 'What is it for?', '', { opts: 1, raw: opts([['', 'No bill, just a transfer'], ...l.map(b => [b.id, `${b.name}, ${b.php > 0 ? money(planAmt(b), b.cur) : 'varies'}`])], n.for || '') }],
    ['acct', 'From', '', { opts: 1, raw: sel(n.acct) }], ['to', 'To', '', { opts: 1, raw: sel(n.to) }],
    ['amt', 'Amount', (!p || p.own || !p.for) && n.amt || '', { num: 1, ph: '0.00' }],
    ['before', 'Remind me to move it', n.before ?? 3, { opts: BEFORE }],
    ['next', 'First one on', n.next, { type: 'date' }], ['every', 'Repeats', (n.every || 1) + n.unit, { opts: [['1m', 'Every month'], ['2m', 'Every 2 months'], ['3m', 'Every 3 months'], ['6m', 'Every 6 months'], ['1y', 'Every year']] }],
    ['stop', 'Stops', left ? 'n' : p && p.for && p.stop !== 'bill' ? 'no' : p?.for || !p && b0 ? 'bill' : 'no', { opts: [['bill', 'When the bill ends'], ['no', 'Only when I remove it'], ['n', 'After a number of times']] }],
    ['times', 'How many times', left || '', { num: 1, ph: '12' }],
    ['name', 'Note on the record', p ? n.name : n.name || '', { ph: '' }], ['', '', '', { html: '<p class="mvs" id="mvS" role="status"></p>' }],
  ], moveSave, p && drop('plans', p.id));
  moveShow();
}
const moveFld = k => $(`#ask [data-f="${k}"]`);
function moveShow() { // what the form shows follows the bill and the way it stops
  if (!$('#mvS')) return; const v = askVals(), b = byId('plans', v.for), box = k => moveFld(k).closest('label'), vary = b && !(moveAmt(b) > 0);
  box('before').hidden = !b; box('next').hidden = box('every').hidden = !!b; box('times').hidden = v.stop !== 'n';
  const s = moveFld('stop'), o = s.querySelector('[value=bill]'); o.hidden = o.disabled = !b; if (!b && s.value === 'bill') { s.value = v.stop = 'no'; s.dispatchEvent(new Event('change', { bubbles: true })); return }
  moveFld('amt').placeholder = b ? vary ? 'Type it each time' : `Same as the bill, ${money(moveAmt(b))}` : '0.00';
  moveFld('name').placeholder = moveName(v);
  const x = moveMake(v), say = $('#mvS'); say.hidden = typeof x === 'string'; if (say.hidden) return;
  const day = d => fdate(d, { weekday: 'short', month: 'short', day: 'numeric' }), pays = b && acct(v.to) && b.type === 'expense' && b.acct !== v.to;
  say.textContent = `${MV.p ? 'Next' : 'First'} one: ${day(x.next)}${b ? `, for ${b.name} due ${day(x.at)}` : ''}. ${x.until ? `The last one is in ${fdate(x.until, { month: 'long', year: 'numeric' })}, then it’s gone from Planned.` : 'It repeats until you remove it.'}${pays ? ` ${b.name} will be paid from ${acct(v.to).name}.` : ''}`;
}
const moveName = v => acct(v.acct) && acct(v.to) && v.acct !== v.to ? moveNote(v.acct, v.to, '') || 'Top-up ' + acct(v.to).name : 'Filled in for you';
/* The planned transfer these answers make, or what is still missing */
function moveMake(v) {
  const b = v.for && byId('plans', v.for), p = MV.p, amt = v.amt ? calc(v.amt) : 0, times = v.stop === 'n' ? Math.floor(calc(v.times) || 0) : 0;
  if (!acct(v.acct) || !acct(v.to)) return 'Choose both accounts'; if (v.acct === v.to) return 'Choose two different accounts';
  if (v.amt && !(amt > 0)) return 'The amount is not a number'; if (!b && !(amt > 0)) return 'Type the amount'; if (!b && !v.next) return 'Pick the first date'; if (v.stop === 'n' && !(times > 0 && times < 600)) return 'Type how many times';
  const before = +v.before || 0, same = b && p && p.for === b.id, d = b ? same ? { at: p.at, next: before === p.before ? p.next : dayOff(p.at, -before) } : moveStart(b, before, MV.after) : { next: v.next }, every = b ? +b.every || 1 : parseInt(v.every), unit = b ? b.unit : v.every.slice(-1);
  const x = { id: p?.id || uid(), mv: 1, name: v.name || moveName(v), type: 'transfer', amt: amt || moveAmt(b), acct: v.acct, to: v.to, every, unit, ...d, until: times ? stepDate(d.at || d.next, (times - 1) * every, unit) : v.stop === 'bill' && b ? b.until || '' : '', ...(p?.past ? { past: p.past } : {}) };
  if (b) Object.assign(x, { for: b.id, before, ...(amt > 0 ? { own: 1 } : {}), ...(v.stop === 'bill' ? { stop: 'bill' } : {}) }); return x;
}
function moveSave(v) {
  const x = moveMake(v); if (typeof x === 'string') return toast(x);
  const b = x.for && byId('plans', x.for); if (b && b.type === 'expense') b.acct = x.to; // the bill is paid from where the money goes
  const isNew = !MV.p; MV = null; put('plans', x); toast(isNew ? `Set. First one on ${fdate(x.next, { month: 'short', day: 'numeric' })}` : 'Saved');
}
document.addEventListener('input', e => { if (e.target.closest?.('#ask') && $('#mvS')) moveShow() });
document.addEventListener('change', e => {
  if (!e.target.closest?.('#ask') || !$('#mvS')) return; const k = e.target.dataset.f, b = byId('plans', moveFld('for').value);
  if (k === 'for') { const s = moveFld('stop'), t = b ? 'bill' : 'no'; if (s.value !== 'n' && s.value !== t) { s.querySelector('[value=bill]').disabled = false; s.value = t; s.dispatchEvent(new Event('change', { bubbles: true })) } }
  moveShow();
});

/* ---- on a new transfer: repeat it from the next time on ---- */
const repSave = f => f.type !== 'transfer' || f.plan || isCard(acct(f.to) || {}) ? '' : `<div class="tps" id="reps"><label class="ck"><span class="ic" style="--c:#00707a">${icon('cal')}</span><span><b>Repeat this transfer</b><span class="small mut">Every month, or before a bill is due</span></span><input type="checkbox" role="switch" id="fRep"${f.rep ? ' checked' : ''}></label></div>`;
/* After saving: the same transfer, filled in for the next time. A bill of the same amount, or one paid from that account, is its likely reason. */
function repOpen(t) {
  const l = moveBills().filter(b => !moveFor(b.id) && planAmt(b) > 0), near = b => Math.abs(planAmt(b) - t.amt) < 1.5, b = l.find(b => near(b) && b.acct === t.to) || l.find(near), cover = b && b.next >= t.date && dayGap(t.date, b.next) <= 20 ? b.next : '';
  moveForm(null, { acct: t.acct, to: t.to, name: t.note || '', next: stepDate(t.date, 1, 'm'), ...(b ? { for: b.id, after: cover, amt: '' } : { amt: t.amt }) });
}
Object.assign(ACT, { moveNew: d => { const a = d.id && acct(byId('plans', d.id)?.acct); moveForm(null, d.id ? { for: d.id, ...(a ? { [noNet(a) ? 'to' : 'acct']: a.id } : {}) } : {}) } }); // an account kept out of net is where bills are paid from
/* On a bill: its transfer, or the way to set one */
const moveLine = p => {
  const m = moveFor(p.id), src = acct(p.acct); if (m) return `<button type="button" class="b wide mvb" data-a="planSheet" data-id="${esc(m.id)}">${icon('swap')}<span>${esc(m.next <= today() ? 'Move the money now' : `Move the money on ${fdate(m.next, { month: 'short', day: 'numeric' })}`)}</span></button>`;
  return p.mv || planIn(p) || src && isCard(src) ? '' : `<button type="button" class="b wide mvb" data-a="moveNew" data-id="${esc(p.id)}">${icon('swap')}<span>Move the money first</span></button>`;
};
