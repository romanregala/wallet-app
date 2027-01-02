/* What the bell shows (what needs attention, and what is new in the app; its window is in bell.js) and the "Pay soon" box on Home. Both are worked out when the app is open. */

/* What changed in the app, newest first. Add a line here with every update worth knowing. */
const NEWS = [
  ['catchup', '2027-01-02', 'Older pages, brought up to date', 'Goals can share one account, debts can have a pay-back date, finished payments keep their history, and an account’s window shows how it’s going.'],
  ['budarch', '2027-01-02', 'An archive for finished budgets', 'Budgets: tap one to see what you spent, month by month. When it’s done, tap Archive.'],
  ['buy', '2027-01-02', 'Shopping lists', 'Shopping, under More: paste a list from your notes, add up the cart, and save the trip as one expense. Set money aside for bigger things.'],
  ['abroad', '2027-01-02', 'Your move at a glance', 'What moving abroad costs in pesos, what’s ready and the main steps. Open your newest insurance file to add it under More.'],
  ['need', '2027-01-02', 'Do you need more insurance?', 'In Insurance: what you have against what you’d need, other plans to compare, and what happens if you live abroad.'],
  ['family', '2027-01-01', 'A page for your family', 'In Insurance: who to call and what to do first. Save it as a page to print or give to someone you trust.'],
  ['insure', '2027-01-01', 'All your insurance in one place', 'Insurance, under More: what each policy covers, what you pay a year, and what’s left to do.'],
  ['bin', '2026-12-29', 'Bring back deleted records', 'They stay in Settings, Recently deleted, for 30 days.'],
  ['planner', '2026-12-29', 'Plan your salary', 'Planner, under More, divides it until the next payday. Change any part to fit you.'],
  ...(window.Phone ? [['text', '2026-12-29', 'Pick your font and text size', 'In Settings, Theme and text. The text size is for the phone only.']] : []),
  ['guide', '2026-12-29', 'A guide for every page', 'Hold a page’s icon in the menu, or see them all in Settings, Help.'],
  ['split', '2026-12-29', 'Split a bill', 'Evenly, by item or typed amounts, whoever paid. Debts shows who still has to pay.'],
  ['bill', '2026-12-29', 'Pay only a card’s statement', 'Planned shows what’s due, with the card’s total debt beside it. Enter the statement once a month for exact amounts.'],
  ['thumb', '2026-12-29', 'Account buttons by your thumb', 'On a phone, select an account on Home and its Details and Records appear above the + button.'],
  ['help', '2026-12-28', 'Help inside Wallet', 'Tap a small ? for steps and an example. All of it is in Settings, Help, with a search.'],
  ...(window.Phone?.native ? [['upd', '2026-12-28', 'Clearer updates', 'Settings, App updates lists everything that changed since your version.']] : []),
  ['plus', '2026-12-28', 'A tidier + button', 'Everything you can add is now in one panel, with the most used closest to your thumb.'],
  ...(window.Phone?.native ? [['scan', '2026-12-28', 'Scan receipts', 'Tap +, then Scan receipts. Wallet reads up to 5 photos and you check each one before it’s saved.']] : []),
  ['tidy', '2026-12-28', 'Clear your notifications', 'Clear one with its ×, a group, or all. Cleared ones stay in a list for 60 days.'],
  ['lists', '2026-12-28', 'Nicer lists', 'Kind, currency and other choices open in Wallet’s own popup, with pictures where they help.'],
  ['icon', '2026-12-28', 'Icons for your accounts', 'When you add or edit an account: upload an image as its icon. In the phone app, Wallet can also find the bank’s icon.'],
  ['goals', '2026-12-28', 'Savings goals with a plan', 'In Budgets: tap a goal, pick a date, and see how much to set aside each payday.'],
  ['pcal', '2026-12-28', 'Payment calendar', 'In Planned: switch from List to Calendar to see which days and weeks cost the most.'],
  ['setm', '2026-12-28', 'Shorter Settings', 'A short menu that opens one part at a time.'],
  ['cats', '2026-12-28', 'Categories open as pictures', 'In the Records filters and other forms: a popup with your most used first, instead of a long list.'],
  ['rep', '2026-12-28', 'New month picker in Reports', 'Pick a year, then a month, and see what each one cost. The arrows go one month at a time.'],
  ['year', '2026-12-28', 'Your year in review', 'In Reports: your year in a few cards you can swipe through.'],
  ['many', '2026-12-28', 'Add up accounts', 'On Home: tap an account, then hold another to see their total. Handy for e-wallets or credit cards.'],
  ['gains', '2026-12-28', 'Interest earned so far', 'In Reports: the total you’ve earned, and what your balances could earn in the next years.'],
  ['earn', '2026-12-28', 'Interest and values', 'In Accounts: confirm interest when it’s due, and type what an investment is worth in pesos or dollars.'],
  ['networth', '2026-12-28', 'Net worth over time', 'In Reports: everything you have less card debt, month by month, and what moved.'],
  ['subs', '2026-12-28', 'Subscriptions check', 'In Planned: what each one costs a year, price rises, yearly renewals, and what you’d save by stopping some.'],
  ['swipe', '2026-12-28', 'Slide a record', 'Left to delete, right to clone. Works in every list of records.'],
  ['per', '2026-12-28', 'New date filter in Records', 'Slide between last days, a month or year, and any dates. Pull it up for more filters.'],
  ['chk', '2026-12-28', 'Check balances', 'In Accounts: compare Wallet with your bank apps. When an amount is different, it looks for the likely cause.'],
  ['themes', '2026-12-28', 'Themes', 'In Settings: Classic, Metal, Gold, Emerald, Sunset and Ocean, each in light and dark.'],
  ['chg', '2026-12-28', 'Got change', 'For cash: tap the bill you handed over, and the change is split into bills and coins.'],
  ['bar', '2026-12-28', 'Floating bar on phones', 'The + now sits beside it, so it no longer covers amounts.'],
  ['topup', '2026-12-28', 'Top up accounts', 'In the + menu, or type “top up my accounts” in Tell. Works out what each account needs until payday.'],
  ['findings', '2026-12-28', 'Reports that say what stands out', 'Up to five findings for the month. Tap one to see its records.'],
  ['safe', '2026-12-28', 'Safe to spend', 'On Home: what is left after card debt and payments due before payday.'],
  ['offline', '2026-12-27', 'Records are kept when the signal drops', 'Keep adding while Wallet is open. Unsent changes sync when you’re back online.'],
  ['pad', '2026-12-27', 'Number pad for new records', 'On a phone: type the amount, tap how you paid, then Save. Swipe for the details.'],
  ['coins', '2026-12-27', 'Coins and change', 'For cash: tap “Coins” for the coins you used, or let the change go to your coins.'],
  ['bell', '2026-12-27', 'Bell and Pay soon', 'See what is due and what needs attention.'],
  ['order', '2026-12-27', 'Reorder accounts on Home', 'Tap Reorder accounts below the boxes, then drag.'],
  ['plus', '2026-12-27', 'One plus button', 'Expense, income, transfer and more, at the lower right.'],
  ['debts', '2026-12-27', 'Debts and payment history', 'Each debt on its own, and past payments under each planned one.'],
];

Object.assign(P, { bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4', warn: 'M12 4L2.500 20h19zM12 10v4.500M12 17.200v.300' });
const outgoing = p => !planIn(p) && p.php > 0;
const soonPays = () => cached('soon', () => [...due(7).filter(outgoing), ...debtPays(7)].sort((a, b) => a.date.localeCompare(b.date)));
/* Accounts whose balance does not cover what is due from them this week, in the order it falls due */
const shortOf = () => cached('short', () => {
  const left = {}, low = {};
  for (const p of due(7)) {
    const add = (id, v) => { const a = acct(id); if (!a || isCard(a) || !v) return; left[id] = r2((left[id] ?? balPhp(a)) + v); if (v < 0 && left[id] < -.5 && left[id] < (low[id]?.v ?? 0)) low[id] = { id, v: left[id], date: low[id]?.date || p.date } };
    add(p.acct, planIn(p) ? p.php : -p.php); if (p.type === 'transfer') add(p.to, p.php);
  }
  return Object.values(low);
});
const shortTxt = s => `${acct(s.id).name} is ${money(-s.v)} short for ${fdate(s.date, { month: 'short', day: 'numeric' }).replace(' ', '\u00a0')}`;

const shortBox = () => { const l = shortOf(); return l.length ? `<div class="short"><b class="shq"><span class="shi">${icon('warn')}</span>Not enough money in</b><ul>${l.map(s => `<li><button data-a="acct" data-id="${esc(s.id)}">${badge(acct(s.id))}<span class="shn">${esc(acct(s.id).name)}<small>Needed by ${esc(fdate(s.date, { month: 'short', day: 'numeric' }).replace(' ', '\u00a0'))}</small></span><span class="sha"><b class="num">${money(-s.v)}</b><small>short</small></span></button></li>`).join('')}</ul></div>` : '' };
function soonBox() { // what is late or due today, then the largest; the others only as a total, so the box stays short
  const l = soonPays(), now = p => p.date <= today(), top = [...l].sort((a, b) => now(b) - now(a) || b.php - a.php).slice(0, 4).sort((a, b) => a.date.localeCompare(b.date)), rest = l.filter(p => !top.includes(p)), sum = x => x.reduce((a, p) => a + (p.mv ? 0 : p.php), 0);
  if (!l.length) return `<section class="panel soon">${head('Pay soon', 'planned')}<p class="mut">Nothing to pay in the next 7 days.</p></section>`;
  return `<section class="panel soon">${head('Pay soon', 'planned')}<p class="sum7"><b class="num">${money(sum(l))}</b> <span class="mut">in the next 7 days</span></p>
   ${shortBox()}
   ${top.map(payRow).join('')}${rest.length ? `<button class="lnk more7" data-go="planned">${rest.length} smaller ${rest.length > 1 ? 'ones' : 'one'}, ${money(sum(rest))}</button>` : ''}</section>`;
}

/* Every notice has a key. A payment gets a new key when it becomes due today, and again when it is late, so the bell counts it again. */
function notices() {
  const pay = soonPays().map(p => { const g = dayGap(today(), p.date); return { k: `pay:${p.id}:${p.date}:${g < 0 ? 'late' : g ? 'soon' : 'today'}`, g, p } });
  const heads = shortOf().map(s => ({ k: `short:${s.id}:${s.date}`, i: 'warn', c: '#b26a00', t: shortTxt(s), x: 'Not enough for the payments planned from it', at: `data-a="acct" data-id="${esc(s.id)}"` }));
  const tu = lowTop(); if (tu.length) heads.push({ k: 'topup:' + tu.map(r => r.id).join(), i: 'topup', c: '#00707a', t: `${andList(tu.map(r => acct(r.id).name))} ${tu.length > 1 ? 'need' : 'needs'} a top-up`, x: 'Tap to see how much for each', at: 'data-a="topup"' });
  for (const p of sbSoon(14)) heads.push({ k: `renew:${p.id}:${p.next}`, i: 'cal', c: '#5a4fcf', t: `${p.name} renews ${p.days ? `in ${p.days} day${p.days > 1 ? 's' : ''}` : 'today'}`, x: `${money(p.php)} for a year. Still using it?`, at: 'data-a="subs"' });
  for (const x of sbUps()) heads.push({ k: `price:${x.a.id}`, i: 'up', c: '#c5221f', t: `${x.p.name} went up by ${money(x.up)}`, x: `${roundly(x.y)} more a year`, at: 'data-a="subs"' });
  for (const d of debts()) if (d.open && !d.bill && d.left > 0 && d.by && d.by <= today()) heads.push({ k: `debt:${d.id}:${d.by}`, i: 'ppl', c: '#5a4fcf', t: `${d.person} still owes you ${money(d.left)}`, x: `${debtWhat(d)}, to pay back by ${byDay(d)}`, at: `data-a="debt" data-id="${esc(d.id)}"` });
  heads.push(...covBell());
  const ed = earnDue(); if (ed.length) heads.push({ k: 'int:' + ed.map(x => x.a.id + x.next).join(), i: 'chart', c: '#1d6fb8', t: `Did ${ed.length > 1 ? `interest arrive in ${andList(ed.map(x => x.a.name))}` : `your ${ed[0].a.name} interest arrive`}?`, x: 'Tap to confirm', at: 'data-a="earn"' });
  const vd = valDue(); if (vd.length) heads.push({ k: 'val:' + ym(today()) + vd.map(a => a.id).join(), i: 'chart', c: '#5a4fcf', t: `Update what ${andList(vd.map(a => a.name))} ${vd.length > 1 ? 'are' : 'is'} worth`, x: 'Type the value now, in pesos or dollars', at: 'data-a="earn"' });
  if (chkAge() >= CHK_DAYS) heads.push({ k: 'chk:' + (S.chk?.at || 'first'), i: 'check', c: '#007a44', t: 'Time to check your balances', x: S.chk?.at ? `Last checked ${chkAge()} days ago` : 'Compare Wallet with your bank apps once a week', at: 'data-a="check"' });
  for (const b of budOn()) if (b.limit > 0 && b.spent >= b.limit * .9) { const over = b.left < 0; heads.push({ k: `bud:${b.id}:${budgetRange(b)[0]}:${over ? 'over' : 'near'}`, i: 'warn', c: over ? '#c5221f' : '#b26a00', t: over ? `${b.name} is ${money(-b.left)} over budget` : `${b.name} has ${money(b.left)} left`, x: `${money(b.spent)} of ${money(b.limit)}`, at: `data-a="budget" data-id="${esc(b.id)}"` }) }
  return { pay, heads, news: NEWS.map(([id, d, t, x]) => ({ k: 'news:' + id, d, t, x })) };
}
const allNotices = n => [...n.pay, ...n.heads, ...n.news];
const seenOf = () => new Set(S.seen || []);
