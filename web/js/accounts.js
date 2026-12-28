/* Accounts: correcting a balance, and dragging accounts into order. */

/* ---- the real balance, with or without a record ---- */
let BL = null; // { id, side, cat }
/* A card's balance is typed as what is owed, so nobody has to think about minus signs. */
function typedBal(a, s) {
  s = String(s).trim().replace(/^[−–]/, '-');
  const neg = s[0] === '-', n = calc(neg ? s.slice(1) : s);
  return isNaN(n) ? NaN : r2((neg ? -n : n) * (isCard(a) ? -1 : 1));
}
function balSheet(id) {
  const a = acct(id), b = balances()[id], card = isCard(a);
  BL = { id };
  const now = !card ? `The app says there is <b>${money(b, a.cur)}</b>.` : b > 0 ? `The app says you overpaid by <b>${money(b, a.cur)}</b>.` : `The app says you owe <b>${money(Math.abs(b), a.cur)}</b>.`;
  openSheet('Correct ' + a.name, `<p class="sec">${now}</p>
   <label>${card ? 'What you really owe now' : 'What is really there now'} (${esc(a.cur || 'PHP')})<input id="blV" autocomplete="off" inputmode="decimal" maxlength="40" placeholder="0.00"></label>
   <div id="blD"></div>
   <div class="blb"><button type="button" class="b p" data-a="balRec" disabled>Add a record for the difference</button><button type="button" class="b" data-a="balFix" disabled>Just change the balance</button></div>
   <p class="small mut">“Just change the balance” adds no record, so your spending and reports stay the same.</p>`);
  $('#blV').focus();
}
function balDiff() {
  const a = acct(BL.id), v = typedBal(a, $('#blV').value), d = isNaN(v) ? 0 : r2(v - balances()[a.id]), side = d < 0 ? 'expense' : 'income', was = $('#blC');
  if (was) BL.cat = was.value;
  if (BL.side !== side) { BL.side = side; BL.cat = side === 'expense' && S.cats.expense.includes('Other') ? 'Other' : '' }
  $$('.blb .b').forEach(b => { b.disabled = !d });
  let h = '';
  if ($('#blV').value.trim()) {
    if (isNaN(v)) h = '<p class="small warnt sec">Type a number.</p>';
    else if (!d) h = '<p class="note">That matches. Nothing to correct.</p>';
    else {
      const word = isCard(a) ? (d < 0 ? 'more owed' : 'less owed') : d < 0 ? 'less' : 'more';
      h = `<p class="note"><b class="num ${d < 0 ? 'out' : 'in'}">${money(Math.abs(d), a.cur)}</b> ${word} than the app says.</p>
       <label>If you add a record, count it as<select id="blC">${opts([['', d < 0 ? 'Not spending, only a correction' : 'Not income, only a correction'], ...S.cats[side]], BL.cat)}</select></label>`;
    }
  }
  $('#blD').innerHTML = h;
  return { a, d };
}
function balSave(record) {
  const { a, d } = balDiff(), cat = BL.cat, redo = () => { if (!$('#sheet').hidden && TRAIL[TRAIL.length - 1]?.key === 'acct:' + a.id && !$('#rec, #ask, #blV')) acctSheet(a.id) }; // the open window shows the undone balance
  if (!d) return;
  if (record) {
    const cur = a.cur || 'PHP', amt = Math.abs(d);
    const t = { id: uid(), type: cat ? BL.side : 'adjust', amt, cur, php: r2(amt * rate(cur)), acct: a.id, date: today(), ts: Date.now(), note: 'Untracked', labels: [] };
    if (cat) t.cat = cat; else t.dir = d > 0 ? 'in' : 'out';
    putTx(t); goBack(); toast(`${a.name} corrected with a record`, () => { delTx(t.id); redo() });
  } else {
    const add = x => { const n = acct(a.id); if (n) { n.opening = r2((+n.opening || 0) + x); saveS() } }; // looked up again: a sync may have replaced it
    add(d); goBack(); toast(`${a.name} corrected, no record added`, () => { add(-d); redo() });
  }
}

/* ---- order ---- */
let DR = null; // the row being dragged; the page is not redrawn meanwhile
function saveOrder(ids) { // the group's accounts trade places among themselves; other groups stay where they are
  if (ids[0]?.startsWith('kind:')) {
    const q = ids.map(x => x.slice(5)), now = kindList().map(k => k[0]), next = now.map(k => ids.includes('kind:' + k) ? q.shift() : k);
    if (next.join() === now.join()) return render();
    S.kindOrder = next; packSide = {}; packHold = ''; return saveS();
  }
  if (ids[0]?.startsWith('home:')) { // the window stays as it is, so the list doesn't jump
    const l = ids.map(x => x.slice(5)), at = id => $(`[data-row="${id}"]`); at(ids[0]).parentElement.append(...ids.map(at)); if (l.join() === homeOrder().join()) return; S.home = { off: [], ...S.home, order: l }; saveS(); return render();
  }
  if (ids[0]?.startsWith('tpl:')) { S.templates.sort((a, b) => ids.indexOf('tpl:' + a.id) - ids.indexOf('tpl:' + b.id)); saveS(); return tplList() }
  if (ids.some(id => !acct(id))) return render();
  const set = new Set(ids), q = ids.map(acct), next = S.accounts.map(a => set.has(a.id) ? q.shift() : a);
  if (next.every((a, i) => a === S.accounts[i])) return render();
  S.accounts = next; saveS();
}
const idsOf = g => [...g.querySelectorAll('.line')].map(r => r.dataset.row);
const midOf = e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 };
function dragMove() {
  const { row, y } = DR, g = row.parentElement;
  for (;;) {
    const p = row.previousElementSibling, n = row.nextElementSibling;
    if (p?.dataset.row && y < midOf(p)) g.insertBefore(row, p);
    else if (n?.dataset.row && y > midOf(n)) g.insertBefore(n, row);
    else break;
  }
  row.style.transform = '';
  row.style.transform = `translateY(${y - DR.grab - row.getBoundingClientRect().top}px)`;
}
function dragScroll() { // near the top or bottom of the screen, the page scrolls along
  if (!DR) return;
  const m = 90, s = DR.y < m ? DR.y - m : DR.y > innerHeight - m ? DR.y - innerHeight + m : 0;
  if (s) { (DR.row.closest('#box') || window).scrollBy(0, s / 6); dragMove() }
  requestAnimationFrame(dragScroll);
}
document.addEventListener('pointerdown', e => {
  const h = e.target.closest?.('.grip');
  if (!h || DR || e.button) return;
  e.preventDefault();
  const row = h.closest('.line');
  DR = { row, pid: e.pointerId, y: e.clientY, grab: e.clientY - row.getBoundingClientRect().top };
  row.classList.add('drag'); dragScroll();
});
document.addEventListener('pointermove', e => { if (DR && e.pointerId === DR.pid) { DR.y = e.clientY; dragMove() } });
function dragEnd(e) {
  if (!DR || e.pointerId !== DR.pid) return;
  const { row } = DR; DR = null;
  row.classList.remove('drag'); row.style.transform = ''; saveOrder(idsOf(row.parentElement));
}
document.addEventListener('pointerup', dragEnd);
document.addEventListener('pointercancel', dragEnd);
document.addEventListener('keydown', e => { // the handle also works with the arrow keys
  const h = e.target.closest?.('.grip'), d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
  if (!h || !d) return;
  e.preventDefault();
  const row = h.closest('.line'), l = idsOf(row.parentElement), i = l.indexOf(row.dataset.row);
  if (i + d < 0 || i + d >= l.length) return;
  [l[i], l[i + d]] = [l[i + d], l[i]]; saveOrder(l);
  setTimeout(() => $(`[data-row="${CSS.escape(row.dataset.row)}"] .grip`)?.focus(), 20);
});
document.addEventListener('input', e => { if (e.target.id === 'blV') balDiff() });

Object.assign(ACT, { acctBal: d => balSheet(d.id), balRec: () => balSave(true), balFix: () => balSave(false), reorder: () => { V.ord = !V.ord; render(); if (tab === 'home') scrollTo(0, 0) } });
