const paySync = () => F.scan ? F.scan() : formSync(); // F.scan: a scanned receipt being checked, which has the same choices
/* Paying from the bills wallet: part of it in coins, or a bigger bill whose change goes to the coins wallet.
   The expense stays one record for the full amount; a linked transfer between the two wallets keeps both balances right. */
const paysCash = f => { const c = cashOf(); return !f.id && f.type === 'expense' && !f.from && !!c.bill && f.acct === c.bill && f.cur === (acct(c.bill).cur || 'PHP') };
/* The most of an amount that notes of 20, 50, 100 and up can pay: any ten except 10 and 30 */
const inBills = n => { const t = Math.floor(n / 10) * 10; return t === 10 ? 0 : t === 30 ? 20 : t };
/* Bills someone might hand over for an amount, smallest first */
const handOver = n => [...new Set([20, 50, 100, 200, 500, 1000, ...[100, 500, 1000].map(x => Math.ceil(n / x) * x)])].filter(x => x > n).sort((a, b) => a - b).slice(0, 4);
/* Change under 50 is taken as coins; from there on, the fifties in it are taken as bills */
const coinPart = c => r2(c % 50);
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
    else if (b.dataset.use) { d.close(); f.pay = 'mix'; f.mix = had; f.coins = String(sum()); f.chg = ''; $('#fCoin').value = f.coins; $('#fChg').value = ''; return paySync() }
    draw();
  };
  d.onclose = () => { d.onclose = d.onclick = null }; draw(); d.showModal(); d.scrollTop = 0;
}
/* A bigger bill was handed over: which one, and how the change came back. `coins` in a choice is what goes to the coins wallet. */
const chgWays = c => [...new Set([coinPart(c), r2(c - inBills(c)), c <= 100 ? c : -1])].filter(x => x >= 0).sort((a, b) => a - b);
function chgPick() {
  pull(); const f = F, n = calc(f.amt); if (!(n > 0)) return; const d = $('#cal'), l = handOver(n); let paid = f.pay[0] === 'b' ? +f.pay.slice(1) : l.find(x => [100, 500, 1000].includes(x)) || l[0], co = f.pay[0] === 'b' ? calc(f.chg || '') || 0 : coinPart(paid - n);
  const way = c => { const b = r2(paid - n - c); return b > 0 && c > 0 ? `${money(b)} in bills, ${money(c)} in coins` : c > 0 ? 'All in coins' : 'All in bills' };
  const draw = () => {
    const c = r2(paid - n), ok = c > 0;
    d.innerHTML = `<div class="shh"><h2 id="calT">Got change?</h2>${xBtn}</div><span class="lb">You handed over</span><div class="gcb">${l.map(x => `<button type="button" class="chip" data-b="${x}" ${press(x === paid)}>${short(x)}</button>`).join('')}</div>
      <label>Another amount<input id="gcO" inputmode="decimal" autocomplete="off" placeholder="0" value="${l.includes(paid) ? '' : paid || ''}"></label><div id="gcW"></div>`;
    ways();
  };
  const ways = () => {
    const c = r2(paid - n), ok = c > 0;
    $('#gcW').innerHTML = ok ? `<p class="gcc" role="status"><span>Your change</span><b>${money(c)}</b></p><span class="lb">How it came back</span><div class="picks gcp" role="group">${[...new Set([...chgWays(c), co])].sort((a, b) => a - b).map(x => `<button type="button" data-w="${x}" ${press(x === co)}><i>${icon('check')}</i><span><b>${way(x)}</b></span></button>`).join('')}</div><button type="button" class="b p wide" data-use="1">Use this</button>` : `<p class="mut small">That has to be more than ${money(n)}.</p>`;
  };
  d.oninput = e => { if (e.target.id !== 'gcO') return; paid = calc(e.target.value) || 0; co = paid > n ? coinPart(paid - n) : 0; d.querySelectorAll('[data-b]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.b === paid)); ways() };
  d.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); if (!b) return;
    if (b.dataset.b) { paid = +b.dataset.b; co = coinPart(paid - n); draw() } else if (b.dataset.w) { co = +b.dataset.w; ways() }
    else if (b.dataset.use) { d.close(); f.pay = 'b' + paid; f.coins = ''; f.chg = co ? String(co) : ''; f.payN = n + f.pay; $('#fCoin').value = ''; $('#fChg').value = f.chg; paySync() }
  };
  d.onclose = () => { d.onclose = d.onclick = d.oninput = null }; draw(); d.showModal(); d.scrollTop = 0;
}
function cashRow(f) {
  return `<div class="cash"><span class="lb">How did you pay?${hq('cash')}</span><div class="chips scrollx" id="cashC"></div></div><div class="g2 cashN"><label id="fCoinL" hidden>Paid in coins<input id="fCoin" inputmode="decimal" value="${esc(f.coins || '')}"></label><label id="fChgL" hidden>Change put in coins<input id="fChg" inputmode="decimal" value="${esc(f.chg || '')}"></label></div>`;
}
function cashSync(f) { // the choices follow the amount
  const box = $('#cashC'); if (!box) return; const n = calc(f.amt), b = n > 0 ? inBills(n) : 0, co = n > 0 ? r2(n - b) : 0, mix = f.pay === 'mix', paid = f.pay?.[0] === 'b' && +f.pay.slice(1) > n ? +f.pay.slice(1) : 0, l = [['', 'Bills only']];
  if (n > 0) l.push([paid ? f.pay : 'chg', paid ? 'Paid ' + short(paid) : 'Got change'], ['mix', mix ? `${money(calc(f.coins || '') || 0)} in coins` : 'With coins']);
  if (co > 0 && !mix) l.push(['coins', b ? `${money(co)} in coins` : 'All in coins']); if (n > 0) handOver(n).filter(x => x !== paid).forEach(x => l.push(['b' + x, 'Paid ' + short(x)]));
  if (!l.some(x => x[0] === f.pay)) f.pay = '';
  if (!mix && f.payN !== n + f.pay) { f.payN = n + f.pay; f.coins = f.pay === 'coins' ? String(co) : ''; f.chg = f.pay[0] === 'b' ? String(coinPart(+f.pay.slice(1) - n) || '') : ''; $('#fCoin').value = f.coins; $('#fChg').value = f.chg }
  box.innerHTML = l.map(([k, t]) => `<button type="button" class="chip" data-a="cash" data-v="${k}" ${press(k === f.pay)}${paid && k === f.pay ? ' data-again="1"' : ''}${n > 0 ? '' : ' disabled'}>${t}</button>`).join('');
  $('#fCoinL').hidden = !inCoins(f); $('#fChgL').hidden = f.pay[0] !== 'b';
}
function cashSay(f, brief) { // brief: one short line, for the phone
  if (!$('#cashC') || !f.pay) return ''; const n = calc(f.amt), co = calc(f.coins || '') || 0, ch = calc(f.chg || '') || 0, c = cashOf();
  if (brief) return inCoins(f) ? `${money(co)} from coins` : `${money(ch)} to coins${r2(+f.pay.slice(1) - n - ch) > 0 ? `, ${short(r2(+f.pay.slice(1) - n - ch))} stays in bills` : ''}`;
  if (inCoins(f)) return `${money(r2(n - co))} from ${acct(c.bill).name}, ${money(co)} from ${acct(c.coin).name}.`;
  const back = r2(+f.pay.slice(1) - n - ch); return `Change: ${money(ch)} to ${acct(c.coin).name}${back > 0 ? `, ${money(back)} stays in ${acct(c.bill).name}` : ''}.`;
}
