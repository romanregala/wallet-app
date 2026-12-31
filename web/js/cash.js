const paySync = () => F.scan ? F.scan() : formSync(); // F.scan: a scanned receipt being checked, which has the same choices
/* Paying from the bills wallet: part of it in coins, or a bigger bill whose change goes to the coins wallet.
   The expense stays one record for the full amount; a linked transfer between the two wallets keeps both balances right. */
const paysCash = f => { const c = cashOf(); return f.type === 'expense' && !f.from && !!c.bill && f.acct === c.bill && f.cur === (acct(c.bill).cur || 'PHP') && !(f.id && cashSet(T.get(f.id)).other) };
/* What was saved with a cash expense: the transfers between the two wallets, and the tip. `other` when they belong to a bigger
   record of the same set, such as for the tip itself. While editing, f.pay is 'was' until another way to pay is chosen. */
function cashSet(t) {
  const c = cashOf(), none = { moves: [], tips: [] }; if (!t?.g || !c.bill) return none;
  const l = [...T.values()].filter(x => x.g === t.g && x.id !== t.id), moves = l.filter(x => x.type === 'transfer' && (x.acct === c.bill && x.to === c.coin || x.acct === c.coin && x.to === c.bill));
  if (l.some(x => x.type === 'expense' && x.acct === c.bill && (x.amt > t.amt || x.amt === t.amt && t.note === 'Tip'))) return { ...none, other: moves.length > 0 };
  return { moves, tips: l.filter(x => x.type === 'expense' && x.note === 'Tip' && x.acct === c.bill) };
}
const cashWas = f => { const w = cashSet(T.get(f.id)), coin = cashOf().coin, sum = (l, k) => r2(l.filter(k).reduce((s, x) => s + x.amt, 0)); return { gave: sum(w.moves, x => x.acct === coin), got: sum(w.moves, x => x.to === coin), tip: sum(w.tips, () => true) } };
/* The most of an amount that notes of 20, 50, 100 and up can pay: any ten except 10 and 30 */
const inBills = n => { const t = Math.floor(n / 10) * 10; return t === 10 ? 0 : t === 30 ? 20 : t };
/* Bills someone might hand over for an amount, smallest first */
const handOver = n => [...new Set([20, 50, 100, 200, 500, 1000, ...[100, 500, 1000].map(x => Math.ceil(n / x) * x)])].filter(x => x > n).sort((a, b) => a - b).slice(0, 4);
/* Change under 50 is taken as coins; from there on, the fifties in it are taken as bills */
const coinPart = c => r2(c % 50);
/* A bill and some coins handed over together (1,000 + 6 for 436, so the change is a round 570): the coins in a typed sum */
const coinsGiven = v => { const x = r2(v % 50); return v < 50 ? 0 : r2(x - (x >= 40 ? 40 : x >= 20 ? 20 : 0)) };
/* Coins that would make the change rounder */
const roundUp = (n, bill) => [...new Set([5, 10, 50].map(x => r2(n % x)))].filter(x => x > 0 && x < 50 && bill > n).sort((a, b) => a - b);
const billOf = f => f.pay?.[0] === 'b' ? +f.pay.slice(1) : 0, plusOf = f => billOf(f) ? calc(f.plus || '') || 0 : 0;
/* What was left as a tip out of the change. It's saved as its own record, filed the way tips usually are. */
const tipOf = f => billOf(f) ? calc(f.tip || '') || 0 : 0, tipCat = f => { const c = noteIndex().ix.expense?.tip?.cat; return S.cats.expense.includes(c) ? c : S.cats.expense.includes('Gifts & giving') ? 'Gifts & giving' : f.cat };
const tipWays = c => [...new Set([r2(c % 10), r2(c % 50), 20, 50, c <= 100 ? c : 0])].filter(x => x > 0 && x <= c).sort((a, b) => a - b);
const inCoins = f => f.pay === 'coins' || f.pay === 'mix';
/* The coins someone paid with, tapped one by one; bills cover the rest */
const COINS = [20, 10, 5, 1, .25, .05], coinName = c => c < 1 ? Math.round(c * 100) + '¢' : '₱' + c;
function coinPick() {
  pull(); const f = F, n = calc(f.amt); if (!(n > 0)) return; const d = $('#cal'), had = f.pay === 'mix' ? { ...f.mix } : {};
  const sum = () => r2(COINS.reduce((s, c) => s + c * (had[c] || 0), 0));
  const draw = () => {
    const s = sum(), at = document.activeElement?.dataset?.c;
    d.innerHTML = `<div class="shh"><h2 id="calT">Coins you paid with</h2>${xBtn}</div><p class="small mut">Tap once for each coin. Bills cover the rest.</p>
      <div class="coins">${COINS.map(c => `<div><button type="button" class="coin${c < 1 ? ' ct' : c < 5 ? ' s1' : ''}" data-c="${c}" aria-label="Add a ${coinName(c)} coin"${r2(s + c) > n ? ' disabled' : ''}>${coinName(c)}</button><button type="button" class="b cm" data-m="${c}" aria-label="Take back one ${coinName(c)} coin"${had[c] ? '' : ' hidden'}>${had[c] || 0} × <span aria-hidden="true">−</span></button></div>`).join('')}</div>
      <div class="cosum" role="status"><span>Coins<b>${money(s)}</b></span><span>Bills<b>${money(r2(n - s))}</b></span></div>
      <div class="row"><button type="button" class="b" data-clr="1"${s ? '' : ' disabled'}>Clear</button><button type="button" class="b p" data-use="1"${s ? '' : ' disabled'}>Use ${money(s)}</button></div>`;
    if (at) (d.querySelector(`[data-c="${at}"]:not(:disabled)`) || d.querySelector('[data-use]')).focus({ preventScroll: true });
  };
  d.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); if (!b) return;
    if (b.dataset.c) had[b.dataset.c] = (had[b.dataset.c] || 0) + 1; else if (b.dataset.m) had[b.dataset.m]--; else if (b.dataset.clr) COINS.forEach(c => delete had[c]);
    else if (b.dataset.use) { d.close(); f.pay = 'mix'; f.mix = had; f.tip = ''; f.coins = String(sum()); f.chg = ''; $('#fCoin').value = f.coins; $('#fChg').value = ''; return paySync() }
    draw();
  };
  d.onclose = () => { d.onclose = d.onclick = null }; draw(); d.showModal(); d.scrollTop = 0;
}
/* A bigger bill was handed over: which one, and how the change came back. `coins` in a choice is what goes to the coins wallet. */
const chgWays = c => [...new Set([coinPart(c), r2(c - inBills(c)), c <= 100 ? c : -1])].filter(x => x >= 0).sort((a, b) => a - b);
function chgPick() {
  pull(); const f = F, n = calc(f.amt); if (!(n > 0)) return; const d = $('#cal'), l = handOver(n); let paid = billOf(f) || l.find(x => [100, 500, 1000].includes(x)) || l[0], plus = plusOf(f), tip = tipOf(f) || f.id && f.pay === 'was' && cashWas(f).tip || 0;
  const full = () => r2(paid + plus - n); if (tip > full()) tip = 0; const back = () => r2(full() - tip); let co = billOf(f) ? calc(f.chg || '') || 0 : coinPart(back());
  const twenty = c => c % 50 === 20, way = c => { const b = r2(back() - c); return b > 0 && c > 0 ? `${money(b)} in bills, ${money(c)} in coins` : c > 0 ? 'All in coins' : twenty(back()) && back() > 20 ? 'All in bills, the ₱20 too' : 'All in bills' };
  const plusL = () => [...new Set([0, ...roundUp(n, paid), plus])].sort((a, b) => a - b), plain = v => v % 1 ? money(v) : short(v);
  const draw = () => {
    d.innerHTML = `<div class="shh"><h2 id="calT">Got change?</h2>${xBtn}</div><span class="lb">You handed over</span><div class="gcb">${l.map(x => `<button type="button" class="chip" data-b="${x}">${short(x)}</button>`).join('')}</div>
      <div id="gcP"></div><label>Or type all you handed over<input id="gcO" inputmode="decimal" autocomplete="off" placeholder="${r2((l.find(x => x >= 100) || l[0]) + (roundUp(n, l[0])[0] || 0))}" value="${l.includes(paid) ? '' : r2(paid + plus) || ''}"></label><div id="gcW"></div>`;
    ways();
  };
  const ways = () => {
    const all = full(), c = back(), ok = all > 0, pl = plusL(), tl = [...new Set([0, ...tipWays(all), tip])].sort((a, b) => a - b); d.querySelectorAll('[data-b]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.b === paid));
    $('#gcP').innerHTML = pl.length > 1 ? `<span class="lb">Coins you gave with it</span><div class="gcb gcs" role="group">${pl.map(x => `<button type="button" class="chip" data-p="${x}" ${press(x === plus)}>${x ? '+ ' + plain(x) : 'None'}</button>`).join('')}</div>` : '';
    $('#gcW').innerHTML = ok ? `<p class="gcc" role="status"><span>Your change</span><b>${money(all)}</b></p><span class="lb">Left some of it as a tip?</span><div class="gcb gcs" role="group">${tl.map(x => `<button type="button" class="chip" data-tip="${x}" ${press(x === tip)}>${x ? (x === all ? 'All ' : '') + plain(x) : 'No'}</button>`).join('')}</div>${tip ? `<p class="small mut gct">Saved as its own record, “Tip”, under ${esc(tipCat(f) || 'the same category')}.</p>` : ''}${c > 0 ? `<span class="lb">${tip ? `How the other ${plain(c)} came back` : 'How it came back'}</span><div class="picks gcp" role="group">${[...new Set([...chgWays(c), co])].filter(x => x <= c).sort((a, b) => a - b).map(x => `<button type="button" data-w="${x}" ${press(x === co)}><i>${icon('check')}</i><span><b>${way(x)}</b></span></button>`).join('')}</div>` : ''}<button type="button" class="b p wide" data-use="1">Use this</button>` : `<p class="mut small">That has to be more than ${money(n)}.</p>`;
  };
  d.oninput = e => { if (e.target.id !== 'gcO') return; const v = calc(e.target.value) || 0; tip = 0; plus = v > n ? coinsGiven(v) : 0; paid = r2(v - plus); if (paid < n && !handOver(n).includes(paid)) { paid = v; plus = 0 } co = v > n ? coinPart(back()) : 0; ways() };
  d.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); if (!b) return;
    if (b.dataset.b) { tip = 0; paid = +b.dataset.b; if (!roundUp(n, paid).includes(plus)) plus = 0; co = coinPart(back()); draw(); d.querySelector(`[data-b="${paid}"]`)?.focus({ preventScroll: true }) }
    else if (b.dataset.tip) { tip = +b.dataset.tip; co = coinPart(back()); ways(); d.querySelector(`[data-tip="${tip}"]`)?.focus({ preventScroll: true }) }
    else if (b.dataset.p) { tip = 0; plus = +b.dataset.p; co = coinPart(back()); if ($('#gcO').value) $('#gcO').value = r2(paid + plus); ways(); d.querySelector(`[data-p="${plus}"]`)?.focus({ preventScroll: true }) }
    else if (b.dataset.w) { co = +b.dataset.w; ways() }
    else if (b.dataset.use) { d.close(); f.pay = 'b' + paid; f.plus = plus ? String(plus) : ''; f.tip = tip ? String(tip) : ''; f.coins = ''; f.chg = co ? String(co) : ''; f.payN = n + f.pay; $('#fCoin').value = ''; $('#fChg').value = f.chg; paySync() }
  };
  d.onclose = () => { d.onclose = d.onclick = d.oninput = null }; draw(); d.showModal(); d.scrollTop = 0;
}
/* The two bills someone most likely handed over, and the one that was picked if it's another */
const NOTES = { 20: '#b8551a', 50: '#b3261e', 100: '#6b4fa3', 200: '#2e7d4f', 500: '#a06f00', 1000: '#2b62c9' };
function twoBills(n, paid) {
  const l = [...new Set([...Object.keys(NOTES).map(Number).filter(x => x > n), ...handOver(n)])].slice(0, 2); if (!n) return [500, 1000];
  if (paid && !l.includes(paid)) l[1] = paid; return l.sort((a, b) => a - b);
}
function cashRow(f) {
  return `<div class="cash"><span class="lb">How did you pay?${hq('cash')}</span><div class="nts" id="cashC"></div><div class="ntl" id="cashL"></div></div><div class="g2 cashN"><label id="fCoinL" hidden>Paid in coins<input id="fCoin" inputmode="decimal" value="${esc(f.coins || '')}"></label><label id="fChgL" hidden>Change put in coins<input id="fChg" inputmode="decimal" value="${esc(f.chg || '')}"></label></div>`;
}
function cashSync(f) { // the choices follow the amount
  const box = $('#cashC'); if (!box) return; const n = calc(f.amt), on = n > 0, b = on ? inBills(n) : 0, co = on ? r2(n - b) : 0, big = r2(billOf(f) + plusOf(f));
  if (f.pay === 'coins' && !(co > 0) || f.pay?.[0] === 'b' && !(on && big > n) || f.pay === 'mix' && !on) f.pay = ''; if (!billOf(f)) f.plus = f.tip = ''; const mix = f.pay === 'mix', bill = billOf(f), plus = plusOf(f), paid = bill ? big : 0;
  if (f.pay !== 'was' && !mix && f.payN !== n + f.pay) { if (f.payN) f.tip = ''; f.payN = n + f.pay; f.coins = f.pay === 'coins' ? String(co) : ''; f.chg = paid ? String(coinPart(r2(paid - n - tipOf(f))) || '') : ''; $('#fCoin').value = f.coins; $('#fChg').value = f.chg }
  const l = [['', 'Exact', '#5b6370'], ...twoBills(on ? n : 0, bill).map(x => ['b' + x, short(x), NOTES[x] || '#5b6370']), [mix || !co ? 'mix' : 'coins', 'Coins', '#9a5b2c']];
  box.innerHTML = l.map(([k, t, c]) => { const p = k === (f.pay || ''); return `<button type="button" class="pbl" style="--c:${c}" data-a="cash" data-v="${k}" ${press(p)}${paid && p ? ' data-again="1"' : ''}${on ? '' : ' disabled'}>${t}</button>` }).join('');
  const plain = v => v % 1 ? money(v) : short(v), tp = tipOf(f), ch = calc(f.chg || '') || 0, back = paid ? r2(paid - n - tp - ch) : 0, cs = calc(f.coins || '') || 0, both = (a, x) => [a > 0 && `${plain(a)} in bills`, x > 0 && `${plain(x)} in coins`].filter(Boolean).join(', ');
  const w = f.id && cashWas(f), was = f.pay === 'was' && w;
  $('#cashL').innerHTML = was ? `<span>As saved: ${[was.gave && `${plain(was.gave)} from your coins`, was.got && `${plain(was.got)} change put in coins`, was.tip && `${plain(was.tip)} tip`].filter(Boolean).join(', ')}</span>${on ? `<button type="button" class="lnk" data-a="cash" data-v="${was.got || was.tip ? 'chg' : 'mix'}">Change it</button>` : ''}` : !on ? '<span>Enter the amount first</span>' : `<span>${paid ? `${plus ? `${plain(bill)} + ${plain(plus)} in coins. ` : ''}Change <b>${plain(r2(paid - n))}</b>: ${[tp && `${plain(tp)} left as a tip`, both(back, ch)].filter(Boolean).join(', ')}` : inCoins(f) ? both(r2(n - cs), cs) : 'No change, all in bills'}${w?.tip && !tp ? `. The saved ${plain(w.tip)} tip will be removed` : ''}</span><button type="button" class="lnk" data-a="cash" data-v="${inCoins(f) ? 'mix' : 'chg'}">${paid ? 'Edit or tip' : f.pay ? 'Change it' : 'Other bill'}</button>`;
  if (box.closest('.pg1')) $('#cashL').insertAdjacentHTML('beforeend', hq('cash'));
  $('#fCoinL').hidden = !inCoins(f); $('#fChgL').hidden = !paid || paid - n - tp <= 0;
}
function cashSay(f, brief) { // brief: one short line, for the phone
  if (!$('#cashC') || !f.pay || f.pay === 'was') return ''; const n = calc(f.amt), co = calc(f.coins || '') || 0, ch = calc(f.chg || '') || 0, c = cashOf();
  if (brief) return '';
  if (inCoins(f)) return `${money(r2(n - co))} from ${acct(c.bill).name}, ${money(co)} from ${acct(c.coin).name}.`;
  const pl = plusOf(f), tp = tipOf(f), back = r2(billOf(f) + pl - n - tp - ch), said = `${pl ? `${money(pl)} from ${acct(c.coin).name}. ` : ''}${tp ? `Tip: ${money(tp)}, its own record under ${tipCat(f)}. ` : ''}`; if (tp && !ch && !(back > 0)) return said.trim(); return `${said}Change: ${money(ch)} to ${acct(c.coin).name}${back > 0 ? `, ${money(back)} stays in ${acct(c.bill).name}` : ''}.`;
}
