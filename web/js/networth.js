/* Net worth over time: the balances at the end of every month, worked back from today's balances through the records.
   "Everything" is all accounts less what is owed on cards; "Can use now" leaves out what Net leaves out: savings set aside,
   investments and archived accounts. Investments only move when a record or a corrected balance says so. */
const WOR = [['6', '6M'], ['12', '1Y'], ['24', '2Y'], ['0', 'All']];
const WOG = { daily: 'Everyday money', save: 'Savings and investments', card: 'Credit cards' };
let WO = { k: 'all', n: '12', i: null }; // which money, how many months, the month being pointed at
const woRows = () => cached('worows', () => { // oldest first: { m, all, use, daily, save, card }
  const A = {}, use = new Set(), left = { ...balances() }, l = txs(), out = []; for (const a of S.accounts) { A[a.id] = a; if (!a.archived && !a.excl && (isCard(a) || isLiquid(a))) use.add(a.id) }
  if (!l.length) return out; const per = {}; for (const t of l) per[ym(t.date)] = (per[ym(t.date)] || 0) + 1;
  const own = (v, c, php, a) => c === (a.cur || 'PHP') ? v : php / rate(a.cur), ms = Object.keys(per).sort(), first = ms.find(m => per[m] > 9) || ms[0]; // a few stray old records don't make a history

  for (let m = thisMonth(), i = 0; m >= first; m = addM(m, -1)) {
    const o = { m, all: 0, use: 0, daily: 0, save: 0, card: 0 };
    for (const id in A) { const v = left[id] * rate(A[id].cur); o.all += v; o[groupOf(A[id])] += v; if (use.has(id)) o.use += v }
    for (const k in o) if (k !== 'm') o[k] = r2(o[k]); out.push(o);
    for (; i < l.length && l[i].date >= m; i++) { // take this month's records back out
      const t = l[i], a = A[t.acct], sign = t.type === 'income' || ((t.type === 'person' || t.type === 'adjust') && t.dir === 'in') ? 1 : -1;
      if (a) left[a.id] -= sign * own(t.amt, t.cur || 'PHP', t.php, a);
      if (t.type === 'transfer' && A[t.to]) left[t.to] -= own(t.amt2 ?? t.amt, t.cur2 || t.cur || 'PHP', t.php, A[t.to]);
    }
  }
  return out.reverse();
});
const woCut = () => { const l = woRows(), n = +WO.n; return n ? l.slice(-n - 1) : l };
function woTicks(lo, hi) { // about four round numbers that take in both ends
  const raw = (hi - lo || Math.abs(hi) || 1) / 3, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw), out = []; for (let v = Math.floor(lo / step) * step; v < hi + step * .999; v += step) out.push(r2(v)); return out;
}
const woNum = v => hidden() ? '••' : (v < 0 ? '−' : '') + '₱' + (Math.abs(v) >= 1e6 ? r2(Math.abs(v) / 1e6) + 'M' : Math.abs(v) >= 1e3 ? +(Math.abs(v) / 1e3).toFixed(1) + 'K' : Math.abs(v));
function woSvg(l, w, h) { // the picture; WO.i marks the month being pointed at
  const vs = l.map(x => x[WO.k]), tk = woTicks(Math.min(...vs), Math.max(...vs)), lo = tk[0], hi = tk[tk.length - 1], L = 52, R = 10, T = 10, B = 26, X = i => L + (l.length > 1 ? i / (l.length - 1) : .5) * (w - L - R), Y = v => T + (hi - v) / (hi - lo || 1) * (h - T - B), at = WO.i ?? l.length - 1, every = Math.max(1, Math.ceil((l.length - 1) / Math.max(2, Math.floor((w - L) / 78))));
  const lab = l.map((x, i) => (l.length - 1 - i) % every ? '' : `<text x="${X(i)}" y="${h - 6}" text-anchor="${i === l.length - 1 ? 'end' : i ? 'middle' : 'start'}">${mName(x.m, { month: 'short' })} ’${x.m.slice(2, 4)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${tk.map(v => `<line class="${v === 0 && lo < 0 ? 'woz' : 'wog'}" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${woNum(v)}</text>`).join('')}${lab}
   ${WO.i === null ? '' : `<line class="wox" x1="${X(at)}" x2="${X(at)}" y1="${T}" y2="${h - B}"/>`}<polyline class="wol" points="${vs.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/><circle class="wod" cx="${X(at)}" cy="${Y(vs[at])}" r="5"/></svg>`;
}
function woHead(l) {
  const x = l[WO.i ?? l.length - 1], a = l[0], d = r2(x[WO.k] - a[WO.k]), same = x === a;
  return `<span class="small mut">${WO.i === null || x.m === thisMonth() ? 'Now' : 'End of ' + mName(x.m)}</span><b class="num">${money(x[WO.k])}</b><span class="small">${same ? '<span class="mut">Where this chart starts</span>' : `<b class="num ${d < 0 ? 'out' : 'in'}">${roundly(Math.abs(d))} ${d < 0 ? 'less' : 'more'}</b> <span class="mut">than in ${mName(a.m)}</span>`}</span>`;
}
function woSay(l) {
  const k = WO.k, z = l[l.length - 1], top = l.reduce((a, x) => x[k] > a[k] ? x : a), low = l.reduce((a, x) => x[k] < a[k] ? x : a), li = x => `<li>${x}</li>`, out = [];
  if (l.length < 3) return ''; out.push(top === z ? 'You’re at the highest point of this period.' : `Highest: <b class="num">${money(top[k])}</b> in ${mName(top.m)}.`); if (low !== z) out.push(`Lowest: <b class="num">${money(low[k])}</b> in ${mName(low.m)}.`); else out.push('You’re at the lowest point of this period.');
  const b = l[l.length - 4]; if (b && l.length > 5) { const d = z[k] - b[k]; if (Math.abs(d) > Math.abs(b[k]) * .02) out.push(`${d < 0 ? 'Down' : 'Up'} <b class="num">${roundly(Math.abs(d))}</b> since the end of ${mName(b.m, { month: 'long' })}.`) }
  return `<ul class="wou">${out.map(li).join('')}</ul>`;
}
const woParts = l => { const a = l[0], z = l[l.length - 1]; return `<h3>What moved since ${mName(a.m)}</h3><div class="panel woc">${Object.entries(WOG).map(([k, n]) => { const d = r2(z[k] - a[k]); return `<div class="row"><span>${n}<span class="small mut num">${k === 'card' && z[k] < 0 ? 'You owe ' + money(-z[k]) : money(z[k])} now</span></span><span class="sp"></span><b class="num ${d < -.5 ? 'out' : d > .5 ? 'in' : ''}">${Math.abs(d) < .5 ? 'No change' : (d < 0 ? '−' : '+') + roundly(Math.abs(d))}</b></div>` }).join('')}</div>` };
function woSheet() {
  WO.i = null; const l = woCut(); if (l.length < 2) return openSheet('Net worth', '<p class="empty">This shows up after a month of records.</p>', 'networth', woSheet);
  openSheet('Net worth', `<div class="seg" role="group" aria-label="Which money">${[['all', 'Everything'], ['use', 'Can use now']].map(([k, n]) => `<button type="button" data-a="woSet" data-k="${k}" ${press(WO.k === k)}>${n}</button>`).join('')}</div>
   <div class="woh" id="woH" aria-live="polite">${woHead(l)}</div>
   <div class="woch" id="woC" tabindex="0" role="img" aria-label="Net worth by month, from ${mName(l[0].m)} to today. Use the left and right arrow keys to read each month."></div>
   <div class="pds">${WOR.map(([n, t]) => `<button type="button" data-a="woSet" data-n="${n}" ${press(WO.n === n)}>${t}</button>`).join('')}</div>
   ${woSay(l)}${WO.k === 'all' ? woParts(l) : ''}
   <details class="wl wot"><summary><span><b>Month by month</b></span><span class="chev">${icon('chev')}</span></summary>${[...l].reverse().map((x, i, r) => { const b = r[i + 1], d = b && x[WO.k] - b[WO.k]; return `<div class="row"><span>${x.m === thisMonth() ? 'Today' : mName(x.m)}</span><span class="sp"></span>${b ? `<span class="small num ${d < 0 ? 'out' : 'in'}">${d < 0 ? '−' : '+'}${roundly(Math.abs(d))}</span>` : ''}<span class="num">${money(x[WO.k])}</span></div>` }).join('')}</details>
   <p class="small mut" style="margin-top:14px">${WO.k === 'all' ? 'All your accounts, less what you owe on cards. Loans that aren’t an account here, such as a home loan, aren’t taken off. Investments move only when you record or correct them.' + (WO.n === '0' ? ' The oldest months are less exact: they count the starting balance of every account, even one you opened later.' : '') : 'Cash, banks and e-wallets, less what you owe on cards.' + (worth().held.sum ? ' Money you hold for others is still in here.' : '')}</p>`, 'networth', woSheet);
  woDraw();
}
function woDraw() { const c = $('#woC'); if (c?.clientWidth) c.innerHTML = woSvg(woCut(), c.clientWidth, c.clientWidth > 520 ? 260 : 210) }
function woPoint(i) { const l = woCut(); WO.i = i === null ? null : Math.max(0, Math.min(l.length - 1, i)); woDraw(); $('#woH').innerHTML = woHead(l) }
function woAt(e) { const c = $('#woC'), b = c.getBoundingClientRect(), n = woCut().length; woPoint(Math.round((e.clientX - b.left - 52) / (b.width - 62) * (n - 1))) }
function woBox() { // the panel in Reports
  const l = woRows().slice(-13), z = l[l.length - 1]; if (l.length < 3) return ''; const vs = l.map(x => x.all), lo = Math.min(...vs), hi = Math.max(...vs), d = z.all - l[0].all, y = v => 34 - (v - lo) / (hi - lo || 1) * 30;
  return `<button type="button" class="panel wob" data-a="networth"><span class="wo1"><b>Net worth</b><span class="big num">${money(z.all)}</span><span class="small mut"><b class="num ${d < 0 ? 'out' : 'in'}">${roundly(Math.abs(d))} ${d < 0 ? 'less' : 'more'}</b> than in ${mName(l[0].m)}</span></span><svg viewBox="0 0 120 38" preserveAspectRatio="none" aria-hidden="true"><polyline class="wol" points="${vs.map((v, i) => `${(i / (vs.length - 1) * 118 + 1).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/></svg><span class="chev">${icon('chev')}</span></button>`;
}
Object.assign(ACT, { networth: () => { WO = { k: 'all', n: '12', i: null }; woSheet() }, woSet: d => { if (d.k) WO.k = d.k; if (d.n) WO.n = d.n; const y = $('#box').scrollTop; woSheet(); $('#box').scrollTop = y } });
document.addEventListener('pointermove', e => { if (e.target.closest?.('#woC')) woAt(e) });
document.addEventListener('pointerdown', e => { if (e.target.closest?.('#woC')) woAt(e) });
document.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && e.target.closest?.('#woC') && !e.relatedTarget?.closest?.('#woC')) woPoint(null) });
document.addEventListener('keydown', e => { if (e.target.id !== 'woC' || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); woPoint((WO.i ?? woCut().length - 1) + (e.key === 'ArrowLeft' ? -1 : 1)) });
addEventListener('resize', woDraw);
