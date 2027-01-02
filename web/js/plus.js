/* The + button at the lower right, on every page, and the panel it opens. The most used are big and nearest to the thumb:
   less common things on top, quick ways to add in the middle, plain records at the bottom. */
const PLUS = [
  ['pls', [['person', 'For someone', 'ppl', '#5a4fcf'], ['topup', 'Top up', 'topup', '#00707a'], ['tpl', 'Template', 'star', '#b26a00'], ['trip', 'Start a trip', 'trip', '#0a6a8a']]],
  ['plq', [['tell', 'Tell', '', '#8a5a00'], ['scan', 'Scan receipts', 'camera', '#7a3fb0']]],
  ['plb', [['transfer', 'Transfer', 'swap', '#0b57d0'], ['income', 'Income', 'moneyIn', '#0a7a43'], ['expense', 'Expense', 'moneyOut', '#c5221f']]],
];
Object.assign(P, { trip: 'M12 21c-4-4-7-7.500-7-11a7 7 0 0 1 14 0c0 3.500-3 7-7 11zM12 7.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5', topup: 'M12 3v11M7 9l5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4', moneyOut: 'M7 17L17 7M9 7h8v8', moneyIn: 'M17 7L7 17M15 17H7V9' });
const tripSet = () => { const l = S.trip && labelOf(S.trip); return !!l && !(l.to && l.to < today()) }; // one is on, or about to start
function plusMenu() {
  const d = $('#plusM'), a = selAcct();
  const has = k => k === 'trip' ? !tripSet() : k === 'scan' ? ACT.scan : true;
  const tile = ([k, n, i, c]) => `<button type="button" class="pit" data-k="${k}" style="--c:${c}"><span class="pii">${k === 'tell' ? '✨' : icon(i)}</span><span>${n}</span>${k === 'tpl' && tplIdea() ? '<i class="tpnew"><span class="vh">New idea</span></i>' : ''}</button>`;
  d.innerHTML = `<div class="plp">${a ? `<span class="pfor">${badge(a)}For ${esc(a.name)}</span>` : ''}${PLUS.map(([g, l]) => `<div class="${g}">${l.filter(([k]) => has(k)).map(tile).join('')}</div>`).join('')}</div><button type="button" class="fab" data-k="" aria-label="Close">${icon('plus')}</button>`;
  d.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (!b && e.target !== d) return; d.close(); const k = b?.dataset.k; if (!k) return;
    if (k === 'tell') openTell(); else if (k === 'scan') ACT.scan(); else if (k === 'tpl') tplPick(); else if (k === 'topup') topSheet(); else if (k === 'trip') tripForm(); else openForm({ type: k, ...(a ? { acct: a.id } : {}) }, true);
  };
  d.showModal(); d.querySelector('[data-k=expense]').focus({ preventScroll: true });
}
ACT.plus = plusMenu;
/* It slides away while scrolling down, so it doesn't cover amounts, and comes back when scrolling up or at the end of the page. */
let fabY = 0;
const fabShow = () => { fabY = scrollY; $('#fab').classList.remove('away') };
addEventListener('scroll', () => {
  const y = scrollY, end = innerHeight + y >= document.documentElement.scrollHeight - 40;
  if (y < 40 || end) return fabShow();
  if (Math.abs(y - fabY) < 12) return; // a tiny wobble of the finger
  $('#fab').classList.toggle('away', y > fabY); fabY = y;
}, { passive: true });

/* More: the pages that aren't in the bottom bar, each with a line on how things stand. The bar stays in view, as this opens above it. */
const MORE = {
  budgets: () => { const l = budgets().filter(b => b.period !== 'once' || b.until >= today()), over = l.filter(b => b.left < 0).length, near = l.filter(b => b.left >= 0 && b.spent >= b.limit * .8).length, ok = l.length - over - near; return l.length ? andList([over && `${over} over`, near && `${near} almost used up`, ok && `${ok} on track`].filter(Boolean)) : 'Set a limit for your spending' },
  people: () => {
    const t = debtSums(), does = t.owe && t.hold ? 'You owe or hold' : t.hold ? 'You hold' : 'You owe';
    return [t.owed > .5 && `You’re owed ${money(t.owed)}`, t.out > .5 && `${does} ${money(t.out)}`].filter(Boolean).join('. ') || 'Nothing owed';
  },
  reports: () => { const o = flow(monthTx(thisMonth())).o; return o ? `Spent ${money(o)} this month` : 'Nothing spent yet this month' },
  planner: () => { const o = mpPlan(); return !o ? 'Divide your salary' : o.used ? `${roundly(Math.max(0, o.day - o.spent))} left for daily spending` : o.recent ? 'A plan for your salary' : `Next salary ${dayTxt(o.from)}` },
  buy: () => { const l = buyLists(), n = l.reduce((a, x) => a + x.items.filter(y => !y.on).length, 0), c = l.reduce((a, x) => a + x.items.filter(y => y.on).length, 0); return c ? `${c} in the cart, ${n} to get` : n ? `${nOf(n, 'thing')} to buy` : 'Groceries and things to buy' },
  insure: () => { const l = S.policies.filter(polOn), n = covDo().length; return !l.length ? 'What covers you, and what it costs' : n ? `${nOf(n, 'thing')} to do` : `${l.length} ${l.length > 1 ? 'policies' : 'policy'}` },
  moving: () => mvLine(),
  settings: () => window.Phone ? 'Themes, reminders, security' : 'Themes, categories, backup',
};
function moreMenu() {
  const d = $('#moreM'); if (d.open) return d.close();
  d.innerHTML = `<div class="mop"><h2 class="vh">More</h2>${pagesOn().filter(t => !BAR.includes(t[0])).map(([k, n, i, c]) => `<button type="button" class="moi" data-go="${k}" style="--c:${c}"${tab === k ? ' aria-current="page"' : ''}><span class="moc">${icon(i)}</span><span><b>${n}</b><small>${MORE[k]()}</small></span></button>`).join('')}${local.get('pl2-guide') ? '' : '<p class="moh">Hold an icon to see what its page is for</p>'}</div><div class="tb2">${tabBar(true)}</div>`; // the hint goes away once a guide has been opened
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b && e.target.closest('.mop')) return; d.close(); if (b?.dataset.go) go(b.dataset.go) };
  d.showModal(); d.querySelector('.moi').focus({ preventScroll: true });
}
ACT.more = moreMenu;
