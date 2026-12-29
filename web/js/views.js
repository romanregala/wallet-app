/* What each screen shows. Only the open screen is drawn. */
const TABS = [['home', 'Home', 'home', '#0b57d0'], ['records', 'Records', 'list', '#0a7a6c'], ['accounts', 'Accounts', 'bank', '#6a3fc0'], ['budgets', 'Budgets', 'pie', '#a8481f'], ['planned', 'Planned', 'cal', '#b26a00'], ['people', 'Debts', 'ppl', '#5a4fcf'], ['reports', 'Reports', 'chart', '#0a7a43'], ['planner', 'Planner', 'target', '#1d6fb8'], ['settings', 'Settings', 'gear', '#4a5a70']]; // key, name, icon, color
let tab = 'home', V = { q: '', per: '', type: '', acct: '', cat: '', label: '', person: '', n: 80, rep: '', fl: false }; // V: filters and how much is shown
const onColor = c => { const m = /^#(..)(..)(..)$/.exec(c || ''); if (!m) return '#fff'; const [r, g, b] = m.slice(1).map(x => { x = parseInt(x, 16) / 255; return x <= .04 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b > .32 ? '#0d0f12' : '#fff' };
const COLORS = { Cash: '#0b57a4', 'E-wallet': '#0f7a5a', Bank: '#b3261e', 'Credit card': '#1f2733', Savings: '#8a5f00', Investment: '#5b6370', Insurance: '#33691e' };
const colorOf = a => a.color || COLORS[a.kind] || '#5b6370';

const noNet = a => !a.archived && !isCard(a) && (a.excl || !isLiquid(a)); // its icon is grey
const acctIc = a => `<span class="ic lg${a.archived ? ' gone' : noNet(a) ? ' nonet' : ''}"${noNet(a) ? ' title="Not counted in net"' : ''}>${badge(a)}</span>`;
/* A credit card shows what is owed as a plain amount, with words saying so, instead of a minus */
const balTxt = a => money(isCard(a) ? Math.abs(balances()[a.id]) : balances()[a.id], a.cur);
const cardTxt = a => { const c = cardInfo(a); return balances()[a.id] > .5 ? 'Paid ahead' : c.owed < .5 ? 'Nothing owed' : c.due > .5 ? `Due ${fdate(c.dueDate, { month: 'short', day: 'numeric' })}${c.left < 0 ? ', late' : ''}` : c.dueDate ? 'Statement paid' : 'You owe' };
const acctRow = a => V.ord ? `<div class="line" data-row="${esc(a.id)}">${acctIc(a)}<span><span class="t">${esc(a.name)}</span></span><button type="button" class="grip" aria-label="Move ${esc(a.name)}. Drag, or use the up and down arrow keys">${icon('grip')}</button></div>` : `<button class="line" data-a="acct" data-id="${esc(a.id)}">${acctIc(a)}<span><span class="t">${esc(a.name)}</span>${a.excl ? '<span class="small mut">Not in statistics</span>' : ''}${isCard(a) && !a.archived ? `<span class="small mut">${esc(cardTxt(a))}</span>` : ''}</span><b class="num${a.archived || a.excl ? ' mut' : isCard(a) && balances()[a.id] < -.5 ? ' out' : ''}">${balTxt(a)}</b></button>`;
const acctTile = a => `<button class="tile${a.archived ? ' gone' : noNet(a) ? ' nonet' : ''}"${noNet(a) ? ' title="Not counted in net"' : ''} style="--c:${esc(colorOf(a))}" data-a="acct" data-id="${esc(a.id)}"><span class="tn">${badge(a)}<span>${esc(a.name)}</span></span><b class="num">${balTxt(a)}</b>${isCard(a) && !a.archived ? `<small>${esc(cardTxt(a))}</small>` : a.excl ? '<small>Not in statistics</small>' : ''}</button>`;
const HOME = { accounts: 'Accounts', tell: '✨ Tell', month: 'This month', due: 'Pay soon', budgets: 'Budgets', people: 'Debts', recent: 'Latest records' };
/* Home shows every account in use. Tapping one selects it: the top box, the lists below and the + button then follow that account. */
let homeSel = '';
const selAcct = () => { const a = tab === 'home' && !S.home?.off?.includes('accounts') && homeSel && acct(homeSel); return a && !a.archived ? a : null };
const touches = (t, id) => t.acct === id || t.to === id;
const ordered = () => byHome(kindList().flatMap(([k]) => live().filter(a => acctGroup(a) === k))); // Home's own order, or as on the Accounts page
const inSel = (sel, a) => !!sel && (sel.ids ? sel.ids.has(a.id) : sel === a);
const homeTile = (a, sel) => acctBox(a, sel ? inSel(sel, a) : !noNet(a), inSel(sel, a), `data-a="pickAcct" data-id="${esc(a.id)}"`);
const acctBox = (a, on, sel, at) => `<button type="button" class="mt${on ? '' : ' dim'}${sel ? ' sel' : ''}" style="--c:${esc(colorOf(a))}" ${at} ${press(sel)}><span class="mn" title="${esc(a.name)}">${badge(a)}<span>${esc(a.name.replace(/ - /g, ' '))}</span></span><b class="num${isCard(a) && balances()[a.id] < -.5 ? ' out' : ''}">${balTxt(a)}</b></button>`;
const homeGrid = sel => `<div class="mts">${ordered().map(a => homeTile(a, sel)).join('')}<button class="mt add" data-a="acctEdit"><span class="plusc">${icon('plus')}</span>Add account</button></div><div class="hsbr"><button class="lnk hsb" data-a="reorder">Reorder accounts</button>${hq('multi')}</div>`;
const selBox = a => { const l = due(30).filter(p => touches(p, a.id)), n = l.length, v = balances()[a.id];
  return `<div class="panel net selb" style="--c:${esc(colorOf(a))}"><div class="row">${badge(a)}<b>${esc(a.name)}</b>${v < -.5 ? '<span class="tag">You owe</span>' : ''}</div><span class="big num">${twoTxt(a)?.php || balTxt(a)}</span><span class="gross">${twoTxt(a) ? twoTxt(a).own : manyTip() ? manyTip() : n ? `${n} planned payment${n > 1 ? 's' : ''} in the next 30 days` : 'Nothing planned in the next 30 days'}</span><div class="selr"><button class="b s" data-a="acctRecs" data-id="${esc(a.id)}">Records</button><button class="b s" data-a="acct" data-id="${esc(a.id)}">Details</button><button class="b s" data-a="pickAcct">Select all</button></div>${flowBox([a])}</div>` };
/* the month or year in one sentence */
const ch0 = (f, pf, yr, sel, pk, cut) => { const d = f.o - pf.o, n = yr ? sel : mName(sel, { month: 'long' }); return !f.o ? `No spending in ${n} yet.` : `You spent <b class="num">${roundly(f.o)}</b> in ${n}${pf.o ? `, <b class="${d > 0 ? 'out' : 'in'}">${roundly(Math.abs(d))} ${d > 0 ? 'more' : 'less'}</b> than ${yr ? pk : mName(pk, { month: 'long' })}${cut.endsWith('31') ? '' : ' by the same date'}` : ''}.` };
const homeOrder = () => { const s = (S.home?.order || []).filter((k, i, l) => HOME[k] && l.indexOf(k) === i), top = ['accounts', 'due', 'tell'], o = s.includes('tell') ? s : [...top, ...s.filter(k => !top.includes(k))]; return [...o, ...Object.keys(HOME).filter(k => !o.includes(k))] }; // an order saved before 1.25 has no Tell, and those three were always on top
const head = (t, go, txt = 'See all') => `<div class="row"><h2>${t}</h2><span class="sp"></span>${go ? `<button class="lnk" data-go="${go}">${txt}</button>` : ''}</div>`;

function txRow(t, dated) { // dated: also says when, for lists that aren't split by day
  const a = acct(t.acct), b = acct(t.to), an = a ? a.name : t.acct ? 'Deleted account' : t.type === 'expense' ? `Paid by ${S.bills.find(b => b.id === t.bill)?.payer || 'someone else'}` : t.rb ? 'No account changed' : 'Not paid yet', cls = t.type === 'transfer' ? 'mv' : t.type === 'income' || t.dir === 'in' ? 'in' : 'out';
  const ic = t.type === 'transfer' ? `<span class="ic" style="--c:#0a5cff">${icon('swap')}</span>` : t.type === 'person' ? `<span class="ic" style="--c:#5a4fcf">${icon('ppl')}</span>` : t.type === 'adjust' ? `<span class="ic" style="--c:#5b6370">${icon('tool')}</span>` : catIc(t.cat);
  const title = t.type === 'person' ? (t.dir === 'in' ? 'From ' : 'For ') + t.person : t.type === 'transfer' ? an + ' to ' + (b ? b.name : 'deleted account') : t.note || t.cat;
  const sub = t.type === 'person' ? [t.note, an] : t.type === 'transfer' ? [t.note || 'Transfer'] : t.type === 'adjust' ? [t.val ? 'Value change' : 'Adjustment', an] : [t.note ? t.cat : '', an];
  const w = t.w && WITHS.find(x => x[0] === t.w);
  return `<button class="tx" data-a="edit" data-id="${esc(t.id)}">${ic}<span><span class="t">${esc(title)}</span><span class="s">${[...sub, dated && fdate(t.date, { month: 'short', day: 'numeric', ...(t.date.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) })].filter(Boolean).map(esc).join(' · ')}${w && t.w !== 'solo' ? ` <span class="tag">${w[1]}</span>` : ''}${(t.labels || []).map(l => ` <span class="tag lab" ${labCss(l)}>${esc(l)}</span>`).join('')}${t.rc?.length ? ' <span class="tag">Receipt</span>' : waiting[t.id] ? ' <span class="tag warnt">Receipt not uploaded</span>' : ''}${t.total ? ` <span class="tag">share of ${esc(money(t.total, t.cur))}</span>` : ''}</span></span><span class="a num ${cls}">${cls === 'mv' ? '' : cls === 'in' ? '+' : '−'}${money(t.amt, t.cur)}${t.cur && t.cur !== 'PHP' ? `<small>${money(t.php)}</small>` : ''}</span></button>`;
}
function dayList(l) {
  let h = '', d = ''; const sum = {}; for (const t of l) if (t.type === 'expense' && !acct(t.acct)?.excl) sum[t.date] = (sum[t.date] || 0) + t.php;
  for (const t of l) { if (t.date !== d) { d = t.date; const g = dayGap(d, today()); h += `<div class="day"><span>${g === 0 ? 'Today' : g === 1 ? 'Yesterday' : esc(fdate(d, { weekday: 'long', month: 'long', day: 'numeric', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) }))}</span>${sum[d] ? `<span class="num">${money(sum[d])} out</span>` : ''}</div>` } h += txRow(t) }
  return h;
}
const meter = (v, lim) => { const p = lim > 0 ? v / lim * 100 : 0; return `<div class="meter"><i class="${p > 100 ? 'over' : p >= 80 ? 'warn' : ''}" style="width:${Math.max(0, Math.min(p, 100))}%"></i></div>` };
const budgetRow = b => budRow(b);
function payRow(p) {
  const cc = p.date === p.next && isVaryCard(p), co = cc && cardInfo(cc).owed, d = new Date(p.date + 'T00:00'), g = dayGap(today(), p.date), inn = p.type === 'income' || (p.type === 'person' && p.dir === 'in'), yr = p.date.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {};
  return `<div class="pay"><button class="line" data-a="planSheet" data-id="${esc(p.id)}"><span class="date ${g < 0 ? 'late' : ''}">${d.toLocaleDateString('en', { month: 'short' })}<b>${d.getDate()}</b></span><span><span class="t">${esc(p.name)}</span><span class="small mut">${g < 0 ? `<span class="out">${-g} day${g < -1 ? 's' : ''} late</span>` : g === 0 ? 'Today' : g === 1 ? 'Tomorrow' : g > 30 ? esc(fdate(p.date, { month: 'long', day: 'numeric', ...yr })) : `In ${g} days`}${co > .5 && co * rate(cc.cur) > p.php + .5 && p.php > 0 ? `<span class="cowe">${money(co, cc.cur)} owed in all</span>` : ''}</span></span><b class="num ${inn ? 'in' : g < 0 ? 'out' : ''}">${p.php > 0 ? (inn ? '+' : '') + money(p.php) : `<span class="mut">${planGroup(p) === 'card' ? co > .5 ? 'Paid' : 'Nothing owed' : 'Varies'}</span>`}</b></button></div>`;
}
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const personRow = p => `<button class="line" data-a="person" data-id="${esc(p.name)}"><span class="av">${esc(initials(p.name))}</span><span><span class="t">${esc(p.name)}</span><span class="small mut">${Math.abs(p.bal) < .5 ? 'Settled' : p.bal > 0 ? 'Owes you' : 'You’re holding'}</span></span>${Math.abs(p.bal) < .5 ? '' : `<b class="num ${p.bal > 0 ? 'in' : 'out'}">${money(Math.abs(p.bal))}</b>`}</button>`;

/* What shows on Home, in my own order. Accounts, Pay soon and Tell are full width; the boxes between them flow in columns. */
const tellBox = () => `<form class="tell" id="tell"><input id="tellIn" maxlength="600" autocomplete="off" aria-label="Tell what happened" placeholder="Add a record, e.g. lunch 150"><button class="b p">✨ Tell</button></form>`;
function homeParts(shown, a, part) {
  let h = '', run = ''; const flush = () => { if (run) h += `<div class="flow">${run}</div>`; run = '' }, wide = { accounts: () => homeGrid(a), tell: tellBox, ...(a ? {} : { due: soonBox }) };
  for (const k of shown) if (wide[k]) { flush(); h += wide[k]() } else { const x = part[k](a); if (x) run += `<section class="panel">${x}</section>` }
  flush(); return h;
}
const VIEW = {
  planner: () => mpPage(),
  home() {
    if (V.ord) return homeSort();
    const t = worth(), [whole, cents] = money(t.net).split('.'), part = { ...this.parts }, a = selMany() || selAcct(), shown = homeOrder().filter(k => !S.home?.off?.includes(k));
    return `${tripBanner()}
    ${a ? a.ids ? manyBox(a) : selBox(a) : `<button class="panel net nb hnet" data-a="worth"><span class="row"><span class="mut">Total balance</span><span class="tag netg${worth().net < 0 ? ' neg' : ''}">Net</span><span class="sp"></span><span class="chev">${icon('chev')}</span></span><span class="big num">${whole}${cents ? `<small>.${cents}</small>` : ''}</span><span class="gross">Gross <b class="num">${money(t.gross)}</b></span><span class="three"><span>Liquid<b class="num">${money(t.day)}</b></span>${t.save ? `<span>Savings<b class="num">${money(t.save)}</b></span>` : ''}<span>Cards<b class="num${t.card < -.5 ? ' out' : ''}">${money(t.card)}</b></span></span></button>`}
    ${a ? '' : planBox() + safeBox() + earnBox()}${homeParts(shown, a, part)}
    <button class="ehb" data-a="homeEdit">${icon('tune')}Edit Home</button>`;
  },
  parts: {
    month: monthCard,
    due: a => { const up = due(a ? 30 : 14).filter(p => p.date === p.next && (!a || hits(p, a))); return `${head('Coming up' + (a ? ', ' + a.name : ''), 'planned')}${up.slice(0, 3).map(payRow).join('') || `<p class="empty">Nothing due in the next ${a ? 30 : 14} days.</p>`}${up.length > 3 ? `<p class="small mut" style="padding-top:8px">${up.length - 3} more in the next ${a ? 30 : 14} days</p>` : ''}` },
    budgets: budCard,
    people: () => { const g = debtRows(), l = [...g.lent, ...g.owe, ...g.hold]; return l.length && `${head('Debts', 'people')}${l.slice(0, 4).join('')}` },
    recent: a => { const l = a ? txs().filter(t => hits(t, a)) : txs(); return `${a ? `<div class="row"><h2>Latest records, ${esc(a.name)}</h2><span class="sp"></span>${a.ids ? '' : `<button class="lnk" data-a="acctRecs" data-id="${esc(a.id)}">See all</button>`}</div>` : head('Latest records', 'records')}${l.length ? dayList(l.slice(0, 5)) : a ? '<p class="empty">No records in this account yet.</p>' : '<p class="empty">No records yet. Add one, or bring in your BudgetBakers export from Settings.</p>'}` },
  },
  accounts() {
    const tiles = S.acctView === 'tiles' && !V.ord, fold = local.get('pl2-fold') || {}, out = live().filter(noNet).length, arch = S.accounts.filter(a => a.archived);
    const group = (k, n, l, sub) => l.length ? `<details class="panel acg" data-fold="${esc(k)}"${(k in fold ? fold[k] : k !== 'archived') ? ' open' : ''}><summary><h2>${n}</h2><span class="mut small">${l.length}</span><span class="sp"></span>${sub}<span class="chev">${icon('chev')}</span></summary>${tiles ? `<div class="tiles">${l.map(acctTile).join('')}</div>` : l.map(acctRow).join('')}</details>` : '';
    return `<div class="panel net"><button class="nb plain" data-a="worth"><span class="row"><span class="mut">Total balance</span><span class="tag netg${worth().net < 0 ? ' neg' : ''}">Net</span><span class="sp"></span><span class="chev">${icon('chev')}</span></span><span class="big num">${money(worth().net)}</span><span class="gross">Gross <b class="num">${money(worth().gross)}</b></span></button><div class="row"><span class="small mut">${live().length - out} accounts in net${out ? `, ${out} left out` : ''}${arch.length ? `, ${arch.length} archived` : ''}${hq('net')}</span><span class="sp"></span>${V.ord ? '<button class="b p" data-a="reorder">Done</button>' : '<button class="b" data-a="reorder">Reorder</button><button class="b" data-a="acctEdit">Add account</button>'}</div>${V.ord ? '' : `<div class="seg vw" role="group" aria-label="Show accounts as">${[['list', 'List', 'list'], ['tiles', 'Tiles', 'tiles']].map(([k, n, i]) => `<button type="button" data-a="acctView" data-v="${k}" ${press((k === 'tiles') === tiles)}>${icon(i)}${n}</button>`).join('')}</div>`}${V.ord ? '<p class="small mut" style="margin-top:10px">Drag a handle to change the order. Each account stays in its own group.</p>' : chkLine() + earnLine()}</div>
    ${V.ord ? `<div class="panel"><h2>Groups</h2>${kindList().filter(([k]) => live().some(a => acctGroup(a) === k)).map(([k, n]) => `<div class="line" data-row="kind:${esc(k)}"><span><span class="t">${n}</span></span><button type="button" class="grip" aria-label="Move the ${n} group. Drag, or use the up and down arrow keys">${icon('grip')}</button></div>`).join('')}</div>` : ''}
    <div class="pack">${kindList().map(([k, n]) => { const l = live().filter(a => acctGroup(a) === k); return group(k, n, l, (v => `<b class="num">${k === 'Credit card' && v < -.5 ? 'Owe ' + money(-v) : money(v)}</b>`)(l.filter(a => !a.excl).reduce((s, a) => s + balPhp(a), 0))) }).join('')}</div>${group('archived', 'Archived', arch, '')}`;
  },
  records() {
    const labs = [...new Set(txs().flatMap(t => t.labels || []))].sort();
    return `${V.back ? `<button class="b s backp" data-a="pageBack">${icon('back')}Back to ${esc(V.back.name)}</button>` : ''}<div class="find"><input id="vq" type="search" placeholder="Search records" aria-label="Search" value="${esc(V.q)}"></div>${perPanel(`<select id="vtype" aria-label="Type">${opts([['', 'All types'], ['expense', 'Expenses'], ['income', 'Income'], ['transfer', 'Transfers'], ['person', 'For someone'], ['adjust', 'Adjustments'], ['tell', 'Added with Tell']], V.type)}</select>
      <select id="vacct" aria-label="Account"><option value="">All accounts</option>${opts(S.accounts.map(a => [a.id, a.name]), V.acct)}</select><select id="vcat" aria-label="Category or label"><option value="">All categories</option><optgroup label="Expenses">${opts(S.cats.expense, V.cat)}</optgroup><optgroup label="Income">${opts(S.cats.income, V.cat)}</optgroup>${labs.length ? `<optgroup label="Labels">${opts(labs.map(l => ['#' + l, l]), V.cat)}</optgroup>` : ''}</select>`)}<div id="recs">${this.recs()}</div>`;
  },
  recs() {
    const l = filtered(), f = flow(V.acct ? l : stat(l));
    return `<div class="sum"><span>In<b class="num in">${money(f.i)}</b></span><span>Out<b class="num out">${money(f.o)}</b></span><span>Records<b class="num">${l.length.toLocaleString()}</b></span><span class="sp"></span>${V.q || V.per || V.type || V.acct || V.cat ? '<button class="b s" data-a="clear">Clear filters</button>' : ''}<button class="b s" data-a="csv">Export these</button>${hq('records')}</div>${l.length ? dayList(l.slice(0, V.n)) : '<p class="empty">No records match. Try clearing a filter.</p>'}${l.length > V.n ? `<button class="b" style="width:100%;margin-top:14px" data-a="moreRecs">Show more</button>` : ''}`;
  },
  budgets() {
    const g = [['month', 'This month'], ['year', 'This year'], ['once', 'One-time']];
    return `<div class="row sec"><button class="b p" data-a="budget">Add budget</button><button class="b" data-a="goal">Add goal</button>${hq('budget')}</div><div class="pack">${g.map(([k, n]) => { const l = budgets().filter(b => b.period === k); return l.length ? `<div class="panel" data-fold="bud-${k}"><div class="row"><h2>${n}</h2>${budPill(l.filter(b => b.left < 0).length)}</div>${l.map(budgetRow).join('')}</div>` : '' }).join('') || '<p class="empty" data-fold="bud-none">No budgets yet. A budget can cover several categories, a label, or a trip.</p>'}
    <div class="panel" data-fold="bud-goals">${goalList()}</div></div>`;
  },
  planned() {
    const l = plans().map(p => ({ ...p, date: p.next })), n30 = due(30), inn = p => p.type === 'income' || p.dir === 'in', o = n30.filter(p => !inn(p)).reduce((a, p) => a + p.php, 0), i = n30.filter(inn).reduce((a, p) => a + p.php, 0);
    const g = PLAN_GROUPS.map(([k, n]) => [k, n, l.filter(p => planGroup(p) === k)]).filter(x => x[2].length), on = g.find(x => x[0] === V.pg), fold = local.get('pl2-fold') || {}, wk = l.filter(p => p.days <= 7);
    const sum = x => { const s = x.filter(p => p.days <= 30 && !inn(p)).reduce((a, p) => a + p.php, 0); return s ? `<b class="num">${money(s)}</b>` : '' };
    return calSeg() + (calOn() ? calPart() : `<div class="panel"><p class="small mut" style="margin-bottom:8px">Next 30 days</p><div class="three two"><span>Going out<b class="num out">${money(o)}</b></span><span>Coming in<b class="num in">${money(i)}</b></span></div><div class="row" style="margin-top:16px"><button class="b p" data-a="plan">Add planned payment</button>${hq('plan')}</div>${sbLine()}</div>
    <div class="chips tpls" role="group" aria-label="Show">${[['', 'All', l], ...g].map(([k, n, x]) => `<button class="chip" data-a="planG" data-v="${k}" ${press((on?.[0] || '') === k)}>${n} <small>${x.length}</small></button>`).join('')}</div>
    ${on ? `<div class="panel"><div class="row"><h2>${on[1]}</h2><span class="sp"></span>${sum(on[2])}</div>${sum(on[2]) ? '<p class="small mut">To pay in the next 30 days</p>' : ''}${on[2].map(payRow).join('')}</div>`
      : `<div class="pack"><section class="panel" data-fold="plan-week"><h2>Next 7 days</h2>${wk.map(payRow).join('') || '<p class="empty">Nothing due this week.</p>'}</section>
      ${g.map(([k, n, x]) => `<details class="panel acg" data-fold="plan-${k}"${(fold['plan-' + k] ?? k === 'card') ? ' open' : ''}><summary><h2>${n}</h2><span class="mut small">${x.length}</span><span class="sp"></span>${sum(x)}<span class="chev">${icon('chev')}</span></summary>${x.map(payRow).join('')}</details>`).join('')}</div>${g.length ? '<p class="small mut">Totals are what’s due in the next 30 days.</p>' : ''}`}`);
  },
  people: () => debtsPage(),
  reports() {
    const ms = Object.keys(byMonth()).sort().reverse(), ys = [...new Set(ms.map(m => m.slice(0, 4)))], sel = V.rep || thisMonth(), yr = sel.length === 4, l = yr ? stat(txs()).filter(t => t.date.startsWith(sel)) : monthTx(sel), f = flow(l);
    const pk = yr ? String(+sel - 1) : addM(sel, -1), cut = sel === thisMonth() || sel === today().slice(0, 4) ? pk + today().slice(yr ? 4 : 7) : pk + (yr ? '-12-31' : '-31'), prev = (yr ? stat(txs()).filter(t => t.date.startsWith(pk)) : monthTx(pk)).filter(t => t.date <= cut), pf = flow(prev);
    const c = sumBy(l.filter(t => t.type === 'expense'), t => t.cat), pc = sumBy(prev.filter(t => t.type === 'expense'), t => t.cat), ce = Object.entries(c).sort((a, b) => b[1] - a[1]), mx = ce[0]?.[1] || 1, inc = Object.entries(sumBy(l.filter(t => t.type === 'income'), t => t.cat)).sort((a, b) => b[1] - a[1]);
    const end = yr ? sel + '-12' : sel, bars = [...Array(12)].map((_, k) => addM(end, k - 11)).map(m => ({ m, ...flow(monthTx(m)) })), bm = Math.max(1, ...bars.map(b => Math.max(b.i, b.o)));
    const lab = {}; for (const t of l) if (t.type === 'expense') for (const x of t.labels || []) lab[x] = (lab[x] || 0) + t.php; const wi = sumBy(l.filter(t => t.type === 'expense' && t.cat === 'Eating out'), t => t.w ? WITHS.find(x => x[0] === t.w)?.[1] : 'Not set');
    const list = (o, m, col) => o.map(([k, v]) => `<div class="item"><span class="row"><b>${esc(k)}</b><span class="sp"></span><span class="num">${money(v)}</span></span><div class="meter"><i class="blue" style="width:${v / (m || o[0][1]) * 100}%${col ? `;background:${esc(col(k))}` : ''}"></i></div></div>`).join('');
    const ch = f.o - pf.o;
    return `${repBar(sel)}
    <div class="panel repsum"><p class="say">${ch0(f, pf, yr, sel, pk, cut)}</p><div class="three"><span>In<b class="num in">${money(f.i)}</b></span><span>Out<b class="num out">${money(f.o)}</b></span><span>Left<b class="num">${money(f.net)}</b></span></div></div>
    ${yr ? '' : findBox(sel)}${yearLine(sel)}${yr || sel === thisMonth() ? woBox() + gainBox() : ''}
    <details class="more1"${yr || local.get('pl2-repmore') ? ' open' : ''}><summary><h2>More details</h2><span class="small mut">Monthly chart, trips, categories, labels</span><span class="sp"></span><span class="chev">${icon('chev')}</span></summary>
    <div class="row sec"${window.Phone ? ' hidden' : ''}><span class="small mut">Want a second opinion?</span><span class="sp"></span><button class="b s" data-a="review">Ask Claude to review this</button></div><div class="panel" id="rev" hidden></div>
    <div class="panel"><div class="sum"><span>In<b class="num in">${money(f.i)}</b></span><span>Out<b class="num out">${money(f.o)}</b></span><span>Left<b class="num">${money(f.net)}</b></span>${pf.o ? `<span>Compared with ${yr ? pk : mName(pk, { month: 'long' })}${cut.endsWith('31') ? '' : ', same dates'}<b class="num ${ch > 0 ? 'out' : 'in'}">${money(Math.abs(ch))} ${ch > 0 ? 'more' : 'less'}</b></span>` : ''}</div>
      <div class="bars">${bars.map(b => `<button data-a="rep" data-v="${b.m}" title="${esc(mName(b.m))}: in ${short(b.i)}, out ${short(b.o)}" aria-label="${esc(mName(b.m))}: in ${short(b.i)}, out ${short(b.o)}" ${press(b.m === sel)}><span class="pr"><i style="height:${b.i / bm * 100}%;background:var(--green)"></i><i style="height:${b.o / bm * 100}%;background:var(--red)"></i></span>${esc(mName(b.m, { month: 'short' }))}</button>`).join('')}</div><div class="row" style="margin-top:8px"><span class="key"><i style="background:var(--green)"></i>In</span><span class="key"><i style="background:var(--red)"></i>Out</span><span class="small mut">Tallest bar ${short(bm)}. Tap a month to open it.</span></div></div>
    ${tripPanel()}
    <div class="panel"><h2>Where it went</h2><div class="flow">${ce.map(([k, v]) => { const d = v - (pc[k] || 0); return `<button class="item" data-a="repCat" data-v="${esc(k)}"><span class="row">${catIc(k)}<span style="flex:1"><span class="row"><b>${esc(k)}</b><span class="sp"></span><b class="num">${money(v)}</b></span><div class="meter"><i class="blue" style="width:${v / mx * 100}%"></i></div><span class="small mut">${Math.round(v / f.o * 100)}% of spending${pc[k] ? `, ${short(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than before` : ''}</span></span></span></button>` }).join('') || '<p class="empty">No spending here.</p>'}</div></div>
    <div class="pack">${inc.length ? `<div class="panel" data-fold="rep-in"><h2>Where it came from</h2>${list(inc)}</div>` : ''}${Object.keys(lab).length ? `<div class="panel" data-fold="rep-lab"><h2>By label</h2>${list(Object.entries(lab).sort((a, b) => b[1] - a[1]), 0, labColor)}</div>` : ''}${Object.keys(wi).length > 1 ? `<div class="panel" data-fold="rep-with"><h2>Eating out with</h2>${list(Object.entries(wi).sort((a, b) => b[1] - a[1]))}</div>` : ''}</div></details>`;
  },
  look: () => `<div class="panel" data-fold="set-look"><h2>Theme</h2>${skinPicks()}<h3>Light or dark</h3><div class="seg" style="margin:10px 0 8px;background:var(--bg)">${[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => `<button type="button" data-a="look" data-v="${k}" ${press((S.look || 'auto') === k)}>${n}</button>`).join('')}</div><p class="small mut">Automatic follows ${window.Phone ? 'this device’s' : 'the Claude app’s own'} light or dark setting. Your choice is used on your phone and computer.</p></div>${window.Phone?.textPart?.() || ''}`,
  settings: () => setMenu(),
};
function filtered() {
  const hit = V.q.trim() ? matcher(V.q) : null, rg = perRange(V.per);
  return txs().filter(t => (!rg || (t.date >= rg[0] && t.date <= rg[1])) && (!V.type || (V.type === 'tell' ? t.src === 'tell' : t.type === V.type)) && (!V.acct || t.acct === V.acct || t.to === V.acct) && (!V.cat || (V.cat[0] === '#' ? (t.labels || []).includes(V.cat.slice(1)) : t.cat === V.cat)) && (!hit || hit(t)));
}
