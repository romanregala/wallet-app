/* Holding an icon in the bottom bar, in More or in the computer's menu opens a guide to that page: a drawing, what the page is for
   and a few things to do there. A normal tap still opens the page. Holding another icon while a guide is open switches to that one.
   Help lists the guides too. The drawings are small pieces of the app with made-up amounts, so
   they follow the theme. Change a text here when its page changes. barguide.css has the looks. */
P.lockG = 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3';
const bgPic = (k, s = 26) => `<svg viewBox="0 0 32 32" width="${s}" height="${s}">${PIC[k]}</svg>`, bgIc = n => badge({ name: n, kind: /Bills|Coins/.test(n) ? 'Cash' : 'Bank' });
const bgBox = (n, v) => `<span class="gb">${bgIc(n)}<span><small>${n}</small><b>${v}</b></span></span>`, bgTx = (p, n, s, v, c = '') => `<span class="gt">${bgPic(p)}<span><b>${n}</b><small>${s}</small></span><i class="${c}">${v}</i></span>`;
const bgBar = (p, n, w, c) => `<span class="gm">${bgPic(p, 24)}<span><b>${n}</b><u><i style="width:${w}%;background:${c}"></i></u></span></span>`;
const BG_PIC = {
  home: () => `<span class="gc" style="left:8%;top:18px;width:47%"><small>Total balance</small><b class="gbig">₱37,184</b><span class="gsp"><i style="height:35%"></i><i style="height:55%"></i><i style="height:45%"></i><i style="height:75%"></i><i style="height:62%"></i><i style="height:95%"></i></span></span><span class="gs" style="right:7%;top:12px">${bgBox('BPI','₱18,400')}${bgBox('GCash','₱900')}${bgBox('Maya','₱2,150')}</span>`,
  records: () => `<span class="gs w" style="left:12%;right:12%;top:12px">${bgTx('food','Lunch','Today, GCash','−₱150')}${bgTx('bus','Jeep','Today, cash','−₱14')}${bgTx('work','Salary','Yesterday, BPI','+₱25,000','in')}</span>`,
  accounts: () => `<span class="gk" style="--k:#0f7a5a;transform:translate(-50%,0) rotate(-13deg) translate(-72px,6px)">${bgIc('Maya')}Maya</span><span class="gk" style="--k:#0b57d0;transform:translate(-50%,0) rotate(-1deg) translate(0,-4px)">${bgIc('GCash')}GCash</span><span class="gk" style="--k:#b3261e;transform:translate(-50%,0) rotate(12deg) translate(72px,6px)">${bgIc('BPI')}BPI<b>₱18,400</b></span><span class="ge" style="left:9%;bottom:10px">${bgIc('Wallet Bills')}</span><span class="ge" style="right:9%;bottom:10px">${bgIc('Wallet Coins')}</span>`,
  planned: () => `<span class="gc" style="left:9%;top:14px;width:47%"><b class="gh">December</b><span class="gcal">${[...Array(21)].map((_,i)=>`<i class="${i===9?'d':i===5||i===16?'o':i<4?'k':''}">${i+8}</i>`).join('')}</span></span><span class="gs" style="right:7%;top:24px"><span class="gt n">${bgPic('wifi',26)}<span><b>Internet</b><small>In 3 days</small></span></span><span class="gt n">${bgPic('bolt',26)}<span><b>Electricity</b><small class="ok">✓ Paid</small></span></span></span>`,
  more: () => `<span class="g4">${['budgets','people','reports','planner'].map(k=>{const t=TABS.find(x=>x[0]===k);return `<span style="--c:${t[3]}">${icon(t[2])}</span>`}).join('')}</span>`,
  budgets: () => `<svg class="gr" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" class="t"/><circle cx="50" cy="50" r="38" class="v" pathLength="100" stroke-dasharray="68 100"/><text x="50" y="49">68%</text><text x="50" y="64" class="s">used</text></svg><span class="gs" style="right:7%;top:20px;width:48%">${bgBar('food','Eating out',68,'var(--bluet)')}${bgBar('cart','Groceries',92,'var(--amber)')}</span>`,
  people: () => `<span class="gav" style="left:12%;--k:#0b57d0">You</span><span class="gav" style="right:12%;--k:#5a4fcf">Ben</span><span class="gar" style="top:34px"><b>You lent ₱2,000</b><svg viewBox="0 0 120 10"><path d="M2 5h112M108 1l7 4-7 4"/></svg></span><span class="gar bk" style="top:82px"><svg viewBox="0 0 120 10"><path d="M118 5H6M12 1L5 5l7 4"/></svg><b>₱500 paid back</b></span>`,
  reports: () => `<span class="gc" style="left:9%;top:16px;width:47%"><b class="gh">Spending</b><span class="gsp l"><i style="height:62%"></i><i style="height:80%"></i><i style="height:54%"></i><i style="height:70%"></i><i class="on" style="height:92%"></i></span></span><span class="gs" style="right:7%;top:30px;width:34%"><span class="gt n">${bgPic('food',26)}<span><b>Eating out</b><small class="up">₱800 more</small></span></span><span class="gt n">${bgPic('bus',26)}<span><b>Commute</b><small class="ok">₱300 less</small></span></span></span>`,
  planner: () => `<span class="gc" style="left:9%;top:18px;width:44%"><b class="gh">Salary</b><b class="gbig">₱30,000</b><span class="mpb"><i style="flex:13;--c:${MPC.bills}"></i><i style="flex:9;--c:${MPC.day}"></i><i style="flex:5;--c:${MPC.save}"></i><i style="flex:3;--c:${MPC.free}"></i></span></span><span class="gs" style="right:7%;top:24px;width:39%"><span class="gt n">${icon('cal')}<span><b>Bills</b><small>₱13,200</small></span></span><span class="gt n">${icon('flag')}<span><b>Savings</b><small>₱5,000</small></span></span></span>`,
  moving: () => `<svg class="gr" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" class="t"/><circle cx="50" cy="50" r="38" class="v" pathLength="100" stroke-dasharray="40 100"/><text x="50" y="49">40%</text><text x="50" y="64" class="s">ready</text></svg>`,
  insure: () => `<svg class="gr" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" class="t"/><circle cx="50" cy="50" r="38" class="v" pathLength="100" stroke-dasharray="62 100"/><text x="50" y="49">₱24k</text><text x="50" y="64" class="s">a year</text></svg><span class="gs" style="right:7%;top:24px;width:46%"><span class="gt n">${icon('umb')}<span><b>Life</b><small>₱1,000,000</small></span></span><span class="gt n">${icon('heartI')}<span><b>Illness</b><small>₱500,000</small></span></span></span>`,
  settings: () => `<span class="gc" style="left:7%;top:18px;width:37%"><b class="gh">Theme</b><span class="gsw">${['#0b57ff','#7b8794','#c79a2e','#14805a','#e0683c','#1487b8'].map(c=>`<i style="background:${c}"></i>`).join('')}</span></span><span class="gs" style="right:7%;top:24px;width:46%"><span class="gt n">${icon('lockG')}<span><b>${onPhone() ? 'Fingerprint' : 'PIN lock'}</b></span><em></em></span><span class="gt n">${bgPic('phone',26)}<span><b>Reminders</b></span><em></em></span></span>`
};
/* key: [what the page is for, [icon, thing, what it does]] */
const BG_TXT = {
  home: ['Your money at a glance', [['wallet', 'Total balance', 'Tap it to see net and gross'], ['bank', 'Your accounts', 'Tap one to see only its records'], ['cal', 'Pay soon', 'Bills due in the next 7 days']]],
  records: ['Everything you spent, earned and moved', [['list', 'Find anything', 'Search, or filter by date and account'], ['swap', 'Slide a record', 'Left deletes it, right makes a copy'], ['tagS', 'Hold a record', 'Select many and change them at once']]],
  accounts: ['Every place you keep money', [['bank', 'Grouped by kind', 'Cash, banks, e-wallets, cards, savings'], ['gear', 'Tap an account', 'See its details and change its options'], ['handI', 'Check balances', 'Compare Wallet with your bank apps']]],
  planned: ['What’s due, before it’s due', [['cal', 'List or calendar', 'See which weeks are heavy'], ['handI', 'Mark as paid', 'Adds the record and sets the next date'], ['spark', 'Subscriptions', 'What each one costs in a year']]],
  more: ['Six more pages live here', [['pie', 'Budgets', 'Spending limits and savings goals'], ['ppl', 'Debts', 'Who owes what'], ['chart', 'Reports', 'Where your money went'], ['target', 'Planner', 'How to divide your salary'], ['umb', 'Insurance', 'What covers you, and what it costs'], ['gear', 'Settings', 'Themes, security and backup']]],
  budgets: ['Limits for spending, goals for saving', [['pie', 'Budgets', 'A limit for a month, a year or a trip'], ['flag', 'Goals', 'How much to set aside each payday'], ['chart', 'Colors', 'Amber is close to the limit, red is over']]],
  people: ['Who owes what', [['swap', 'Lend and borrow', 'Each debt, and what’s been paid back'], ['ppl', 'Split a bill', 'Evenly, by item or typed amounts'], ['moneyIn', 'Paid back?', 'Tap the circle beside their name']]],
  reports: ['Where your money went', [['cal', 'Pick a month or year', 'See money in, out and left'], ['spark', 'What stands out', 'Only what’s different from usual'], ['trip', 'Trips and labels', 'The total, and who owes whom']]],
  planner: ['How to divide your salary', [['wallet', 'A plan until payday', 'Bills, daily spending, savings, free money'], ['tune', 'Change it', 'Set your own amounts for each part'], ['cal', 'Months ahead', 'Bigger payments to prepare for']]],
  moving: ['What moving abroad costs, and how far you are', [['moneyIn', 'Left to get ready', 'In pesos, after help from others'], ['check', 'Main steps', 'Tick each one when it’s done'], ['umb', 'Insurance abroad', 'What still pays when you live there']]],
  insure: ['What covers you, and what it costs', [['umb', 'If something happens', 'How much each policy gives, and what’s missing'], ['pie', 'What you pay', 'A year of all your policies together'], ['check', 'Worth doing', 'Tick off what’s left to do for them']]],
  settings: ['Make Wallet yours', [['gear', 'Themes', 'Six looks, light and dark'], ['lockG', 'Security', 'Lock Wallet and hide amounts'], ['helpI', 'Help', 'Every feature, step by step']]]
};
const guideOf = k => k === 'more' ? ['more', 'More', 'more', '#c02a6b'] : TABS.find(t => t[0] === k);
function guideShow(k, from) { // from: the icon that was held
  const [, name, , c] = guideOf(k), [what, l] = BG_TXT[k], d = $('#guideD'), r = from?.closest?.('#tabs,.tb2') ? from.getBoundingClientRect() : null, own = n => TABS.find(t => t[1] === n)[3];
  const card = `<div class="gA" style="--c:${c}"><div class="gsc" aria-hidden="true">${BG_PIC[k]()}</div><div class="gbd"><div class="row"><h2 id="gdT" tabindex="-1" autofocus>${name}</h2><span class="sp"></span><small class="mut">Example picture</small><button type="button" class="b x" data-x="shut" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><p>${what}</p>
    <ul>${l.map(([i, b, s]) => `<li${k === 'more' ? ` style="--c:${own(b)}"` : ''}><span class="gi">${icon(i)}</span><span><b>${b}</b><small>${s}</small></span></li>`).join('')}</ul>
    <div class="gbt"><button type="button" class="b" data-x="help">More help</button><button type="button" class="b p" data-x="go">Open ${name}</button></div></div></div>${r ? `<i class="gnub" style="left:${r.left + r.width / 2 - 9}px"></i>` : ''}`;
  if (d.open) { d.querySelectorAll('.gA,.gnub').forEach(e => e.remove()); d.insertAdjacentHTML('afterbegin', card) } else d.innerHTML = `${card}<div class="tb2">${tabBar()}</div>`; // the bar stays while a finger is on it, or letting go would go unnoticed
  for (const b of d.querySelectorAll('.tb2 button')) { const on = r && (b.dataset.go || 'more') === k; b.classList.toggle('gon', !!on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current') }
  d.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (!b && e.target.closest('.gA')) return; d.close(); const x = b?.dataset.x; if (!b || x === 'shut') return;
    const to = x === 'go' ? k : x ? '' : b.dataset.go || 'more'; if (to === 'more' && $('#moreM').open) return; // More is still there behind the guide; opening it again would flash
    $('#moreM').close();
    if (x === 'help') setHelp('help')(); else if (to === 'more') moreMenu(); else { clearV(); go(to) } setTimeout(() => leaveSteps());
  };
  local.set('pl2-guide', 1); if (d.open) d.querySelector('#gdT').focus({ preventScroll: true }); else d.showModal(); leaveSteps();
}
const guideAt = k => innerWidth <= 860 ? $(`#tabs [${k === 'more' ? 'data-a=more' : `data-go=${k}`}]`) : null; // its icon in the bar, if it has one
ACT.guide = d => guideShow(d.k, guideAt(d.k));
/* the guides at the top of Help */
const guideBox = () => `<div class="panel gbox"><h3>What each page is for</h3><p class="small mut">Tap one to see its guide. ${innerWidth <= 860 ? 'You can also hold an icon in the bottom bar, or in <b>More</b>, on any page.' : 'You can also hold a page’s name in the menu on the left.'}</p><div class="gbg">${pagesOn().map(([k, n, i, c]) => `<button type="button" data-a="guide" data-k="${k}" style="--c:${c}"><span class="moc">${icon(i)}</span>${n}</button>`).join('')}</div></div>`;
/* the hold itself; it works like holding an account on Home (multisel.js) */
const BG_AT = '#tabs button,#nav button,#moreM .tb2 button,#moreM .moi,#guideD .tb2 button'; let BGP = null;
const bgOff = () => { if (!BGP) return; clearTimeout(BGP.t); BGP.el.classList.remove('gprs'); if (BGP.done) noTap(); BGP = null };
document.addEventListener('pointerdown', e => {
  bgOff(); const el = e.target.closest?.(BG_AT); if (!el || !ready || !e.isPrimary || e.button) return;
  BGP = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => { BGP.done = true; try { navigator.vibrate?.(15) } catch (x) { } guideShow(el.dataset.go || 'more', el) }, HOLD_MS) }; el.classList.add('gprs');
});
document.addEventListener('pointermove', e => { if (BGP && !BGP.done && Math.hypot(e.clientX - BGP.x, e.clientY - BGP.y) > 10) bgOff() });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, bgOff);
document.addEventListener('contextmenu', e => { if (e.target.closest?.(BG_AT)) e.preventDefault() });
