/* Drawing, clicks and the smaller forms. */
let toastT;
function toast(m, undo, label) { const e = $('#toast'); e.hidden = false; e.firstChild.textContent = m; const b = e.querySelector('button'); b.hidden = !undo; b.textContent = label || 'Undo'; b.onclick = () => { e.hidden = true; undo() }; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, label ? 10000 : undo ? 7000 : 3500) }
function showSync() { for (const id of ['sync1', 'sync2']) { const e = $('#' + id); e.innerHTML = `<i class="${syncState[0]}"></i><span></span>`; e.lastChild.textContent = syncState[1] } const n = $('#netNote'); n.textContent = netNote(); n.hidden = !n.textContent }
const BAR = ['home', 'records', 'accounts', 'planned']; // the rest is under More
const tabBar = on => { // on: More's panel is open
  const more = on || !BAR.includes(tab), at = (c, v) => `style="--c:${c}"${v ? ' aria-current="page"' : ''}`;
  return `${TABS.filter(t => BAR.includes(t[0])).map(([k, n, i, c]) => `<button data-go="${k}" aria-label="${n}" ${at(c, !more && tab === k)}>${icon(i)}${n}</button>`).join('')}<button data-a="more" aria-label="${on ? 'Close more' : 'More'}" ${at('#c02a6b', more)}>${icon('more')}More</button>`;
};
const nav = () => {
  $('#nav').innerHTML = pagesOn().map(([k, n, i, c]) => `<button data-go="${k}" style="--c:${c}"${tab === k ? ' aria-current="page"' : ''}>${icon(i)}${n}</button>`).join('');
  $('#tabs').innerHTML = tabBar();
};
/* The left menu on a computer can be hidden for more room. Remembered per device, as it depends on the screen. */
const showSide = (off = !!local.get('pl2-side')) => { // given by the button, as some browsers keep nothing
  const b = $('#sideB'), t = off ? 'Show menu' : 'Hide menu';
  document.documentElement.toggleAttribute('data-noside', off); b.setAttribute('aria-expanded', !off); b.setAttribute('aria-label', 'Menu'); b.title = t;
};
/* Light or dark. "auto" follows Claude's own theme, or the device. A copy is kept on the device so the page opens in the right one. */
const isDark = () => getComputedStyle(document.documentElement).colorScheme === 'dark' || (!/^(light|dark)$/.test(getComputedStyle(document.documentElement).colorScheme) && matchMedia('(prefers-color-scheme:dark)').matches);
/* light, dark, or as the device says */
function showLook() {
  const v = (ready ? S.look : local.get('pl2-look')) || 'auto', r = document.documentElement; if (v === 'auto') delete r.dataset.look; else r.dataset.look = v; if (ready) local.set('pl2-look', v);
  const d = isDark(), b = $('#lookB'), t = d ? 'Use light mode' : 'Use dark mode'; b.innerHTML = icon(d ? 'sun' : 'moon'); b.title = t; b.setAttribute('aria-label', t);
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => showLook());
new MutationObserver(() => showLook()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] }); // the viewer changed its own theme
function showEye() { // amounts are masked in money(); boxes and Claude's answers are blurred in app.css
  const h = ready ? !!S.hide : local.get('pl2-hide'), b = $('#eyeB'), t = h ? 'Show amounts' : 'Hide amounts'; document.documentElement.toggleAttribute('data-hide', !!h); if (ready) local.set('pl2-hide', !!h);
  b.innerHTML = icon(h ? 'eyeOff' : 'eye'); b.title = t; b.setAttribute('aria-label', t);
}
function render() {
  showEye(); showBell();
  showLook(); showSkin(); $('#fab').hidden = tab === 'settings' || !!V.ord;
  if (!ready || DR || HD) return; const el = document.activeElement, id = el && $('#view').contains(el) && el.id, sel = id && el.selectionStart, val = id && el.value, rev = $('#rev') && !$('#rev').hidden && $('#rev').innerHTML;
  if (mvOn() !== !!$('#nav [data-go=moving]')) nav();
  $('#title').textContent = TABS.find(t => t[0] === tab)[1]; $('#view').innerHTML = VIEW[tab](); showSync(); selBar();
  if (tab === 'records') perShow(perAt ?? perPage(V.per)); else perAt = null; bulkBar();
  packWatch.disconnect(); pack(); document.querySelectorAll('.pack, .pack>*').forEach(e => packWatch.observe(e));
  if (rev && $('#rev')) { $('#rev').hidden = false; $('#rev').innerHTML = rev }
  if (id && $('#' + id)) { const e = $('#' + id); if ('value' in e) e.value = val; e.focus({ preventScroll: true }); try { e.setSelectionRange(sel, sel) } catch (x) { } }
}
/* Account groups sit in two columns of about the same height. The page order stays as it is for phones and keyboards. */
let packSide = {}, packHold = '';
const packWatch = new ResizeObserver(() => pack());
function pack() {
  const box = $('.pack'); if (!box) return;
  const l = [...box.children];
  if (getComputedStyle(box).display !== 'grid') { l.forEach(e => { e.style.gridColumn = e.style.gridRow = '' }); return }
  const h = l.map(e => Math.ceil(e.getBoundingClientRect().height + parseFloat(getComputedStyle(e).marginBottom))), all = h.reduce((a, b) => a + b, 0);
  const was = l.map(e => packSide[e.dataset.fold]), opt = [];
  for (let m = 0; m < 2 ** l.length; m++) {
    const right = h.reduce((a, v, i) => a + (m >> i & 1 ? v : 0), 0);
    // the second group belongs at the top right, unless that leaves the columns uneven
    // a group you just opened or closed keeps its side, and the others move only when it helps
    opt.push({ m, gap: Math.abs(all - 2 * right) + (l.length > 1 && !(m & 2) ? 80 : 0), moved: l.reduce((a, e, i) => a + (was[i] === undefined ? (i ? 0 : m & 1) : was[i] !== (m >> i & 1) ? (e.dataset.fold === packHold ? 99 : 1) : 0), 0) });
  }
  const ok = opt.filter(o => o.moved < 99), low = Math.min(...ok.map(o => o.gap)), best = ok.filter(o => o.gap <= low + 24).sort((a, b) => a.moved - b.moved || a.gap - b.gap)[0], at = [1, 1];
  l.forEach((e, i) => { const s = best.m >> i & 1; packSide[e.dataset.fold] = s; e.style.gridColumn = s + 1; e.style.gridRow = `${at[s]} / span ${h[i]}`; at[s] += h[i] });
}
function go(t) { V.ord = false; V.back = null; V.set = ''; V.bud = ''; if (!TABS.some(x => x[0] === t)) t = 'home'; tab = t; V.n = 80; if (location.hash.slice(1) !== t) history.replaceState(history.state, '', '#' + t); nav(); if ($('#rev')) $('#rev').hidden = true; render(); scrollTo(0, 0) }

/* ---- the popup before anything is deleted; the screen behind it, with whatever is typed there, stays as it was ---- */
function sure(title, text, yes, act, no) { // no: the wording of the other button, for a question that deletes nothing
  const d = $('#sure'); d.innerHTML = `<h2 id="suT">${esc(title)}</h2><p id="suP">${esc(text)}</p><div class="row"><button type="button" class="b" autofocus>${esc(no || 'Keep it')}</button><button type="button" class="b ${no ? 'p' : 'del'}">${esc(yes)}</button></div>`;
  const [stay, ok] = d.querySelectorAll('button'); stay.onclick = () => d.close(); ok.onclick = () => { d.close(); act() }; d.showModal();
}
$('#sure').addEventListener('click', e => { if (e.target.id === 'sure') e.target.close() }); // a tap on the grey area keeps it
$('#sure').addEventListener('keydown', e => e.stopPropagation()); // Escape closes only the popup
const delNow = () => { const l = [T.get(F.id), ...linked()], raw = l.map(clone); closeSheet(); delTx(l.map(t => t.id), true); toast(l.length > 1 ? l.length + ' linked records deleted' : 'Deleted', () => putTx(raw)) };

/* ---- the calendar popup: tap a day to pick it ---- */
function pickDate(title, note, at, done) {
  const d = $('#cal'); let m = ym(at);
  const draw = () => {
    const [y, k] = m.split('-').map(Number), n = new Date(y, k, 0).getDate(), first = new Date(y, k - 1, 1).getDay();
    d.innerHTML = `<div class="shh"><h2 id="calT">${esc(title)}</h2><button type="button" class="b x" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><p class="small mut">${esc(note)}</p>
     <div class="calm"><button type="button" class="b x" data-m="-1" aria-label="Month before">${icon('back')}</button><b>${esc(mName(m))}</b><button type="button" class="b x flip" data-m="1" aria-label="Next month">${icon('back')}</button></div>
     <div class="calg">${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(first)}${[...Array(n)].map((_, i) => { const x = m + '-' + pad(i + 1); return `<button type="button" data-day="${x}"${x === today() ? ' class="now"' : ''} aria-label="${esc(fdate(x, { weekday: 'long', month: 'long', day: 'numeric' }))}" ${press(x === at)}>${i + 1}</button>` }).join('')}</div>`;
  };
  draw(); d.onclick = e => { e.stopPropagation(); if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.m) { const s = b.dataset.m; m = addM(m, +s); draw(); d.querySelector(`[data-m="${s}"]`).focus() } else { d.close(); if (b.dataset.day) done(b.dataset.day) } };
  d.showModal(); d.querySelector('[aria-pressed=true]')?.focus();
}
$('#cal').addEventListener('keydown', e => e.stopPropagation()); // Escape closes only the calendar

/* ---- small forms: ask(title, fields, save, remove) ---- */
let onAsk = null;
function ask(title, fields, save, del, delTxt = 'Delete') {
  const fld = ([k, l, v, o]) => o?.html ? o.html : o?.opts ? `<label>${esc(l)}<select data-f="${k}">${o.raw || opts(o.opts, v)}</select></label>` : o?.check ? `<label class="ck"><input type="checkbox" role="switch" data-f="${k}"${v ? ' checked' : ''}> ${o.sub ? `<span>${esc(l)}<br><span class="small mut">${esc(o.sub)}</span></span>` : esc(l)}</label>` : `<label>${esc(l)}<input data-f="${k}" type="${o?.type || 'text'}"${o?.num ? ' inputmode="decimal"' : ''} maxlength="80" value="${esc(v ?? '')}" placeholder="${esc(o?.ph || '')}"${o?.list ? ` list="${o.list}"` : ''}></label>`;
  openSheet(title, `<form id="ask">${fields.map(fld).join('')}<div class="foot"><button class="b p">Save</button>${del ? `<button type="button" class="b d" data-a="askDel">${esc(delTxt)}</button>` : ''}</div></form>`);
  onAsk = { save, del }; if ($('.sw10')) showColor();
}
/* One circle that can be any color, and a row of fixed ones under it. The one in use is ringed. */
const ACCT_COLORS = ['#d32f2f', '#c2185b', '#f57c00', '#f9a825', '#2e7d32', '#00897b', '#0288d1', '#0d47a1', '#6a3fc4', '#6d4c41', '#607d8b', '#212121'];
const colorField = (v, list) => ['color', '', '', { html: `<div class="sec"><span class="lb">Color</span><label class="own"><span class="ring"><input type="color" data-f="color" value="${esc(v)}" aria-label="Pick any color"></span><span><b>Your own color</b><span class="small mut" id="ownS"></span></span></label><div class="sw10">${list.map(x => `<button type="button" data-a="swatch" data-v="${x}" style="--c:${x}" aria-label="Use color ${x}" ${press(x === v.toLowerCase())}></button>`).join('')}</div></div>` }];
function showColor() {
  const v = $('[data-f=color]').value.toLowerCase(); let hit = false;
  for (const b of $$('.sw10 button')) { const on = b.dataset.v === v; hit = hit || on; b.setAttribute('aria-pressed', on) }
  $('.own .ring').classList.toggle('on', !hit); $('#ownS').textContent = hit ? 'Tap the circle to pick any color' : 'In use. Tap the circle to change it';
}
document.addEventListener('input', e => { if (e.target.dataset.f === 'color') showColor() });
const askVals = () => Object.fromEntries($$('[data-f]').map(e => [e.dataset.f, e.type === 'checkbox' ? e.checked : e.value.trim()]));
const pick = (k, all, on, label) => ({ html: `<div class="sec"><span class="lb">${label}</span><div class="chips" data-pick="${k}">${all.map(c => `<button type="button" class="chip" data-a="pick" data-v="${esc(c)}" ${press(on.includes(c))}>${esc(c)}</button>`).join('')}</div></div>` });
const picked = k => $$(`[data-pick="${k}"] [aria-pressed=true]`).map(b => b.dataset.v);
const WHAT = { budgets: ['budget', 'Your records stay as they are.'], plans: ['planned payment', 'It won’t come up again. Payments already logged stay.'], goals: ['goal', 'No money moves.'], accounts: ['account', 'It has no records. Its balance leaves your total.'] };
const drop = (k, id) => () => sure(`Delete this ${WHAT[k][0]}?`, `${byId(k, id).name}. ${WHAT[k][1]}${k === 'plans' && moveFor(id) ? ' Its regular transfer stops too.' : ''}`, 'Yes, delete', () => { const old = S[k], i = old.findIndex(x => x.id === id); S[k] = old.filter(x => x.id !== id); saveS(); closeSheet(); toast('Deleted', () => { S[k].splice(i, 0, old[i]); saveS() }) });
const put = (k, o) => { const i = S[k].findIndex(x => x.id === o.id); i < 0 ? S[k].push(o) : S[k][i] = o; saveS(); closeSheet() };

function budgetForm(b, cat) { // cat: a new one for this category
  const n = b || { period: 'month', cats: cat ? [cat] : [], name: cat };
  ask(b ? 'Edit budget' : 'New budget', [['name', 'Name', n.name], ['limit', 'Limit in pesos', n.limit, { num: 1 }], ['period', 'Resets', n.period, { opts: [['month', 'Every month'], ['year', 'Every year'], ['once', 'Never: one trip or a set time']] }], ['from', 'From', n.from, { type: 'date' }], ['until', 'Until', n.until, { type: 'date' }], ['label', 'Only records with this label', n.label, { opts: [['', 'Any'], ...S.labels.map(l => l.name)] }], ['noTrips', 'Leave out trips', n.noTrips, { check: 1, sub: 'Records with a label, such as a trip or project, won’t count here' }], ['', '', '', pick('c', S.cats.expense, n.cats || [], 'Categories it covers. None means all.')]],
    v => { const l = calc(v.limit); if (!v.name || !(l > 0)) return toast('Give it a name and a limit'); if (v.period === 'once' && !v.label && (!v.from || !v.until)) return toast('Pick both dates, or a label'); const o = { id: b?.id || uid(), name: v.name, limit: l, period: v.period, cats: picked('c'), label: v.label, from: v.from, until: v.until, ...(v.noTrips && !v.label ? { noTrips: true } : {}) }, i = S.budgets.findIndex(x => x.id === o.id); i < 0 ? S.budgets.push(o) : S.budgets[i] = o; saveS(); b ? goBack() : closeSheet() }, b && drop('budgets', b.id));
  const f = k => $(`#ask [data-f=${k}]`), fit = () => { for (const k of ['from', 'until']) f(k).closest('label').hidden = f('period').value !== 'once'; f('noTrips').closest('label').hidden = !!f('label').value }; fit(); f('period').addEventListener('change', fit); f('label').addEventListener('change', fit); // only what applies
}
const allAccts = v => ({ opts: 1, raw: '<option value="">None</option>' + acctOpts(v) });
/* A planned payment: what it is comes first, and only the boxes that kind needs are shown. again: one that has ended, started once more */
const PLAN_KINDS = [['expense', 'doc', 'Bill or expense'], ['transfer', 'card', 'Card or transfer'], ['income', 'wallet', 'Income'], ['person', 'ppl', 'With someone']];
function planForm(p, again) {
  if (p?.mv) return moveForm(p);
  const n = p || { type: 'expense', every: 1, unit: 'm', next: today() }, every = (n.every || 1) + n.unit, EV = [['1m', 'Every month'], ['2m', 'Every 2 months'], ['3m', 'Every 3 months'], ['6m', 'Every 6 months'], ['1y', 'Every year']], cur = n.cur && n.cur !== 'PHP' ? ` (${n.cur})` : '';
  ask(again ? 'Use it again' : p?.id ? 'Edit planned payment' : 'New planned payment', [
    ['', '', '', { html: `<span class="lb">What is it?</span><input type="hidden" data-f="kind" value="${esc(n.type)}"><div class="pkd" role="group" aria-label="What is it?">${PLAN_KINDS.map(([k, i, t]) => `<button type="button" data-a="planKind" data-v="${k}" ${press(n.type === k)}>${icon(i)}<span>${t}</span></button>`).join('')}</div>` }],
    ['dir', 'Which way?', n.dir || 'out', { opts: [['out', 'I pay them'], ['in', 'They pay me']] }], ['person', 'Who', n.person, { list: 'ppl', ph: 'Name' }], ['name', 'Name', n.name],
    ['amt', 'Amount' + cur, n.amt || '', { num: 1 }], ['next', 'Next date', again && n.next < today() ? today() : n.next, { type: 'date' }], ['', '', '', { html: '<p class="small mut" id="pkS"></p>' }],
    ['every', 'Repeats', every, { opts: EV.some(x => x[0] === every) ? EV : [...EV, [every, everyTxt({ ...n, until: '' })]] }], ['until', 'Ends (optional)', again ? '' : n.until, { type: 'date' }],
    ['acct', 'Pay from', n.acct, allAccts(n.acct)], ['to', 'To which card or account', n.to, allAccts(n.to)], ['cat', 'Category', n.cat, { opts: [['', 'None'], ...(S.cats[n.type] || [])] }], ['', '', '', { html: pplList() }]],
    v => {
      const type = v.kind, per = type === 'person'; if (!v.name || !v.next) return toast('Give it a name and a date'); if (v.amt && !(calc(v.amt) >= 0)) return toast('The amount is not a number'); if (type === 'transfer' && !v.to) return toast('Pick where it goes'); if (type === 'transfer' && v.to === v.acct) return toast('Pick two different accounts'); if (per && !v.person) return toast('Who is it?');
      if (v.until && v.until < v.next) return toast('It ends before its next date'); if (S.cats[type] && !S.cats[type].includes(v.cat)) return toast('Pick ' + (type === 'income' ? 'an income' : 'an expense') + ' category');
      const cc = p && cardPlan(v.to) === p && acct(v.to); if (cc?.due) setDue(cc, v.next); const was = p?.next;
      put('plans', { id: p?.id || uid(), name: v.name, type, amt: calc(v.amt) || 0, ...(n.cur ? { cur: n.cur } : {}), next: v.next, every: parseInt(v.every), unit: v.every.slice(-1), until: v.until, acct: v.acct, ...(p?.past ? { past: p.past } : {}), ...(type === 'transfer' ? { to: v.to } : per ? { person: v.person, dir: v.dir } : { cat: v.cat }) }); if (p?.id) { moveSync(p.id, was); saveS() }
    }, p?.id && !again && drop('plans', p.id));
  const box = k => $(`#ask [data-f=${k}]`).closest('label'), pair = (a, b) => { const g = document.createElement('div'); g.className = 'g2'; box(a).before(g); g.append(box(a), box(b)) }; pair('amt', 'next'); pair('every', 'until'); planFit();
}
function planFit() { // what the form asks for follows the kind, and the card when one is chosen
  const f = k => $(`#ask [data-f=${k}]`), h = $('#pkS'); if (!h) return; const k = f('kind').value, per = k === 'person', inn = k === 'income' || per && f('dir').value === 'in', box = e => e.closest('label'), to = k === 'transfer' && acct(f('to').value);
  box(f('dir')).hidden = box(f('person')).hidden = !per; box(f('to')).hidden = k !== 'transfer'; box(f('cat')).hidden = !S.cats[k]; box(f('acct')).firstChild.data = inn ? 'Receive it in' : 'Pay from';
  h.textContent = to && isCard(to) ? 'Leave the amount empty to follow the card’s statement.' : 'Leave the amount empty if it changes each time.';
}
function planKind(d) {
  const f = k => $(`#ask [data-f=${k}]`), c = f('cat'); f('kind').value = d.v; for (const b of $$('.pkd button')) b.setAttribute('aria-pressed', b.dataset.v === d.v);
  if (S.cats[d.v]) { const v = c.value; c.innerHTML = opts([['', 'None'], ...S.cats[d.v]], S.cats[d.v].includes(v) ? v : ''); c.dispatchEvent(new Event('change', { bubbles: true })) } planFit();
}
document.addEventListener('change', e => { if (e.target.closest?.('#ask') && $('#pkS')) planFit() });
function goalForm(g) {
  ask(g ? 'Edit goal' : 'New goal', [['name', 'Name', g?.name], ['target', 'Target in pesos', g?.target, { num: 1 }], ['acct', 'Follows the balance of', g?.acct, allAccts(g?.acct)], ['saved', 'Saved so far', g?.saved || '', { num: 1 }]], v => {
    const t = calc(v.target); if (!v.name || !(t > 0)) return toast('Give it a name and a target'); const same = g && g.acct === v.acct, x = { ...(g || { id: uid() }), name: v.name, target: t, acct: v.acct, saved: v.acct ? g?.saved || 0 : calc(v.saved) || 0 }; if (!same) delete x.part;
    put('goals', x); if (!same && v.acct && goalShare(v.acct).l.length > 1) goalDiv(v.acct); // it shares the account with another goal
  }, g && drop('goals', g.id));
  const f = k => $(`#ask [data-f=${k}]`), fit = () => { f('saved').closest('label').hidden = !!f('acct').value }; fit(); f('acct').addEventListener('change', fit);
}
function acctForm(a) {
  const n = a || { kind: 'Bank', cur: 'PHP' }, used = a && [...T.values()].some(t => t.acct === a.id || t.to === a.id);
  ask(a ? 'Edit ' + a.name : 'New account', [['name', 'Name', n.name], iconField(a), ['kind', 'Kind', n.kind, { opts: Object.keys(COLORS) }], ...(used ? [] : [['cur', 'Currency', n.cur, { opts: CURS }]]), ...(a ? [] : [['bal', 'Balance now', '', { num: 1 }]]), colorField(colorOf(n), ACCT_COLORS)],
    v => { if (!v.name) return toast('Give it a name'); const o = a || { id: uid(), opening: 0, cur: v.cur || 'PHP' }, b = +(v.bal || '').replace(/,/g, '').replace('−', '-'); if (isNaN(b)) return toast('The balance is not a number'); const open = isCard(v) ? -Math.abs(b) : b; // on a card it is what is owed
      if (v.cur) o.cur = v.cur; Object.assign(o, { name: v.name, kind: v.kind, color: v.color }); if (v.icon) o.icon = v.icon; else delete o.icon; if (!a) { o.opening = r2(open) || 0; S.accounts.push(o) } saveS(); !a && isCard(o) ? (closeSheet(), acctSheet(o.id)) : goBack() },
    a && !used && drop('accounts', a.id));
  showIcon(); if (!a) { const k = $('#ask [data-f=kind]'), fit = () => { $('#ask [data-f=bal]').closest('label').firstChild.data = k.value === 'Credit card' ? 'What you owe on it now' : 'Balance now' }; fit(); k.addEventListener('change', fit) }
}
function catForm(k, c) {
  ask(c ? 'Rename category' : 'New category', [['n', 'Name', c]], v => { const n = v.n; if (!n || n === c) return closeSheet(); if (S.cats[k].includes(n) || S.hiddenCats[k].includes(n)) return toast('That name is already there'); delete S.alias[n];
    if (c) { for (const x in S.alias) if (S.alias[x] === c) S.alias[x] = n; S.alias[c] = n; S.cats[k][S.cats[k].indexOf(c)] = n; S.catLook = { ...S.catLook, [n]: look(c) }; for (const b of S.budgets) b.cats = (b.cats || []).map(x => x === c ? n : x); for (const l of [S.plans, S.templates]) for (const p of l) if (p.cat === c) p.cat = n; rebuild() } else S.cats[k].push(n); saveS(); closeSheet() },
    c && S.cats[k].length > 1 && (() => sure('Hide this category?', `${c}. It won’t be offered on new records. Past records keep it, and you can show it again in Settings.`, 'Yes, hide', () => { S.cats[k] = S.cats[k].filter(x => x !== c); S.hiddenCats[k].push(c); saveS(); closeSheet(); toast('Hidden. Past records keep it.') })), 'Hide');
}
function labForm(c) {
  const l = S.labels.find(x => x.name === c);
  ask(c ? 'Edit label' : 'New label', [['n', 'Name', c, { ph: 'Japan 2027' }], colorField(c ? labColor(c) : freshColor(), LAB_COLORS), ['off', 'Past: don’t offer it on new records', l?.off, { check: 1 }]], v => { if (!v.n) return toast('Give it a name'); if (v.n !== c && S.labels.some(x => x.name === v.n)) return toast('That label is already there'); delete S.labelAlias[v.n];
    if (l) { if (v.n !== c) { for (const x in S.labelAlias) if (S.labelAlias[x] === c) S.labelAlias[x] = v.n; S.labelAlias[c] = v.n; for (const b of S.budgets) if (b.label === c) b.label = v.n; if (S.trip === c) S.trip = v.n; l.name = v.n } l.off = v.off; l.color = v.color; rebuild() } else S.labels.push({ name: v.n, off: v.off, color: v.color }); saveS(); closeSheet() },
    c && (() => sure('Remove this label?', `${c}. It comes off ${txs().filter(t => t.labels?.includes(c)).length.toLocaleString()} records. The records themselves stay.`, 'Yes, remove', () => { S.labels = S.labels.filter(x => x !== l); S.labelAlias[c] = null; if (S.trip === c) S.trip = ''; rebuild(); saveS(); closeSheet(); toast('Label removed from every record', () => { delete S.labelAlias[c]; S.labels.push(l); rebuild(); saveS() }) })), 'Remove from all records');
}
function personSheet(name) {
  const p = people().find(x => x.name === name) || { name, bal: 0, hist: 0 }, l = txs().filter(t => t.person === name), st = S.people.find(x => x.name === name), open = Math.abs(p.bal) > .5, at = `data-id="${esc(name)}"`, own = debts().filter(d => d.open && d.person === name), only = own.length > 0 && !own.some(d => d.bill) && Math.abs(p.rest || 0) < .5, one = only && own.length === 1 && own[0]; // only: all of it is in debts of their own
  openSheet(name, `<div class="panel net"><div class="mut">${!open ? 'Nothing open' : p.bal > 0 ? esc(name) + ' owes you' : { owe: 'You owe ', both: 'You owe or hold for ', hold: 'You’re holding for ' }[minusIs(p)] + esc(name)}</div><div class="big num">${money(Math.abs(p.bal))}</div></div>
   ${own.some(d => !d.bill) ? `<div class="panel">${own.filter(d => !d.bill).map(d => debtRow(d, true)).join('')}${one ? debtByRow(one) : ''}</div>` : ''}${settleBox(name)}${one ? `<div class="chips sec"><button class="b p" data-a="debtPay" data-id="${esc(one.id)}">${one.left > 0 ? 'They paid me back' : `I paid ${esc(name)} back`}</button><button class="b" data-a="debtMore" data-id="${esc(one.id)}">${one.left > 0 ? 'Lend more' : 'Borrow more'}</button></div>` : only ? '<p class="small mut sec">Tap one of these to add what was paid back.</p>' : `<div class="chips sec">${open ? `<button class="b p" data-a="settle" ${at}>${p.bal > 0 ? 'They paid me back' : 'Gave it all back'}</button>` : ''}<button class="b" data-a="forIn" ${at}>They gave me money</button><button class="b" data-a="forOut" ${at}>I spent or gave some</button></div>`}
   ${Math.abs(p.hist) > .5 && st?.start == null ? `<details class="sec"><summary class="small mut">From your BudgetBakers history<span class="chev">${icon('chev')}</span></summary><p class="small" style="margin:8px 0">Old records with ${esc(name)} add up to <b>${money(Math.abs(p.hist))}</b> ${p.hist > 0 ? 'given and not returned' : 'more received than given'}. It isn’t counted, since some may be settled or were gifts.</p><button class="b s" data-a="useHist" ${at}>Count it</button></details>` : ''}
   ${dayList(l.slice(0, 40)) || '<p class="empty">No records yet.</p>'}
   <div class="chips" style="margin-top:20px"><button class="b s" data-a="startAt" ${at}>Set the amount now</button>${p.off ? `<button class="b s" data-a="showPerson" ${at}>Show again</button>` : `<button class="b s" data-a="hidePerson" ${at}>Hide</button>`}${open ? '' : `<button class="b s d" data-a="dropPerson" ${at}>Remove</button>`}</div>`, 'person:' + name, () => personSheet(name));
}
const WHOSE = [['hold', 'Their money that I’m holding'], ['owe', 'Money they owe me']];
function addPersonSheet() {
  const lim = dstr(new Date(Date.now() - 180 * 864e5)), l = people().filter(p => !p.off && !p.kept && !p.nw && p.last >= lim).sort((a, b) => b.n - a.n).slice(0, 6);
  ask('Set someone’s amount', [['n', 'Name', '', { list: 'ppl' }], ['s', 'Amount now, if any', '', { num: 1 }], ['w', 'This is', 'hold', { opts: WHOSE }], ['', '', '', { html: `${pplList()}${l.length ? `<span class="lb">Recent, from your records</span><div class="chips sec">${l.map(p => `<button type="button" class="chip" data-a="nameIt" data-v="${esc(p.name)}">${esc(p.name)}</button>`).join('')}</div>` : ''}` }]],
    v => { if (!v.n) return toast('Type a name'); const s = calc(v.s || '0') * (v.w === 'hold' ? -1 : 1); if (isNaN(s)) return toast('That amount is not a number'); const n = people().find(p => norm(p.name) === norm(v.n))?.name || v.n; setPerson(n, { off: undefined, gone: undefined, ...(v.s ? { start: r2(s) } : {}) }); closeSheet() });
}
function setPerson(name, o) { const p = S.people.find(x => x.name === name) || (S.people.push({ name }), S.people[S.people.length - 1]); Object.assign(p, o); for (const k in p) if (p[k] === undefined) delete p[k]; saveS() }
function putAway(name, o, msg) { const was = clone(S.people); setPerson(name, o); closeSheet(); toast(msg, () => { S.people = was; saveS() }) }

const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function cardBox(a) {
  const c = cardInfo(a), at = `data-id="${esc(a.id)}"`, dt = d => fdate(d, { month: 'short', day: 'numeric' }), g = a.guess || {};
  const set = (act, n, v, k) => `<button class="item row" data-a="${act}" ${at}><span>${n}${g[k] ? '<span class="small mut" style="display:block">Placeholder. Tap to change it.</span>' : ''}</span><span class="sp"></span><b class="num">${v || 'Set'}</b></button>`;
  return `<div class="panel cc">${c.dueDate ? `<div class="three two"><span>${c.due > .5 ? (c.ahead ? 'Next due ' : 'Pay by ') + dt(c.dueDate) : 'Last statement'}<b class="num${c.due > .5 && c.left <= 3 ? ' out' : ''}">${c.due > .5 ? money(c.due, a.cur) : c.owed > .5 ? 'Paid' : 'Nothing owed'}</b>${c.due > .5 && c.est && !c.ahead ? '<span class="tag">Estimated</span>' : c.min > 0 && c.min < c.due ? `<span class="small mut">Minimum ${money(c.min, a.cur)}</span>` : ''}</span><span>${c.ahead ? `Next statement<b>${dt(c.stmt)}</b>` : `New since ${dt(c.stmt)}<b class="num">${money(c.since, a.cur)}</b>`}</span></div>` : ''}
   ${c.limit ? `<div><div class="meter"><i class="${c.used > 90 ? 'over' : c.used > 60 ? 'warn' : ''}" style="width:${Math.min(100, c.used)}%"></i></div><p class="small mut num">${money(c.free, a.cur)} left to spend</p>${c.later ? `<p class="small mut">${money(c.later, a.cur)} of what you owe is in installments still to come</p>` : ''}</div>` : ''}
   ${c.owed > .5 ? `<button class="b p" data-a="payCard" ${at}>Pay this card</button>` : ''}
   <div>${set('billEdit', 'Statement balance', c.bill ? money(c.bill.amt, a.cur) : c.ahead ? 'Not out yet' : 'Enter it')}${set('cardLimit', 'Credit limit', c.limit && money(c.limit, a.cur), 'limit')}${set('cardStmt', 'Statement day', a.stmt && nth(a.stmt), 'stmt')}${set('cardDue', 'Due day', a.due && nth(a.due), 'due')}</div></div>`;
}
const confirmed = (a, k) => { if (a.guess) { delete a.guess[k]; if (!Object.keys(a.guess).length) delete a.guess } };
/* The due day and the card's monthly planned payment always move together; a placeholder statement day stays a week before */
function setDue(a, date) {
  a.due = +date.slice(8); confirmed(a, 'due'); if (!a.stmt || a.guess?.stmt) { a.stmt = +dstr(new Date(Date.parse(date + 'T12:00') - 7 * 864e5)).slice(8); a.guess = { ...a.guess, stmt: 1 } }
  const p = cardPlan(a.id); if (p) { const was = p.next; p.next = date >= today() ? date : onDay(ym(p.next), a.due); moveSync(p.id, was) }
}
const cardDate = (a, k) => { const c = cardInfo(a); return k === 'due' ? cardPlan(a.id)?.next || c.dueDate || today() : c.stmt || today() };
let optOpen = ''; // the account whose options are unfolded, so they stay open when a switch redraws the window
function acctSheet(id) {
  if (TRAIL[TRAIL.length - 1]?.key !== 'acct:' + id || $('#sheet').hidden) optOpen = '';
  const a = acct(id), l = txs().filter(t => t.acct === id || t.to === id), ck = (k, t, s, on) => `<label class="ck sw"><input type="checkbox" role="switch" data-at="${k}" data-id="${esc(id)}"${on ? ' checked' : ''}><span>${t}<br><span class="small mut">${s}</span></span></label>`;
  openSheet(a.name, `<div class="row sec">${acctIc(a)}<span><b class="num" style="font-size:28px">${twoTxt(a)?.php || balTxt(a)}</b>${twoTxt(a) ? `<span class="mut num" style="display:block">${twoTxt(a).own}</span>` : ''}${isCard(a) ? `<span class="small mut" style="display:block">${balances()[id] > .5 ? 'Paid ahead' : cardOwed(id) > .5 ? 'You owe in total' : 'Nothing owed'}</span>` : ''}${acctSeen(a)}</span></div>${isCard(a) ? cardBox(a) + instBox(a) : acctGoing(a)}
   <div class="chips sec">${earnOf(a).k === 'val' ? '' : `<button class="b" data-a="acctBal" data-id="${esc(id)}">Correct balance</button>`}${earnBtn(a)}<button class="b" data-a="acctEdit" data-id="${esc(id)}">Edit</button></div>
   <div class="row"><h2>Latest records</h2><span class="sp"></span>${l.length ? `<button class="lnk" data-a="acctRecs" data-id="${esc(id)}">See all</button>` : ''}</div>
   ${l.length ? dayList(l.slice(0, 5)) : '<p class="empty">No records yet.</p>'}
   <details class="wl aopt" data-aopt="${esc(id)}"${optOpen === id ? ' open' : ''}><summary><span><b>Account options</b><span class="small mut">${a.archived ? 'Archived' : a.excl ? 'Excluded from statistics' : isCard(a) ? 'Card debt comes off your net' : isLiquid(a) ? 'Counted in net' : 'Not counted in net'}</span></span><span class="chev">${icon('chev')}</span></summary>
   ${a.archived || a.excl || isCard(a) ? '' : ck('liquid', 'Count in net', 'Turn it off for money you’ve set aside. It stays in your list, budgets and reports', isLiquid(a))}
   ${ck('excl', 'Exclude from statistics', 'Leaves net, and its records leave budgets and reports too', a.excl)}
   ${ck('archived', 'Archive', 'Leaves the total and is not offered on new records. Past records still count in reports', a.archived)}</details>`, 'acct:' + id, () => acct(id) ? acctSheet(id) : closeSheet());
}
function worthSheet() {
  const w = worth(), part = (k, name, sub) => w[k].length ? `<details class="wl"><summary><span><b>${name}</b><span class="small mut">${sub}</span></span><b class="num">−${money(w[k].sum)}</b><span class="chev">${icon('chev')}</span></summary>${w[k].map(([n, v]) => `<div class="row"><span>${esc(n)}</span><span class="sp"></span><span class="num">${money(v)}</span></div>`).join('')}</details>` : '';
  openSheet('Net and gross', `${woRows().length > 2 ? `<button type="button" class="line cki wow" data-a="networth"><span class="ic" style="--c:#1d6fb8">${icon('chart')}</span><span><span class="t">Net worth over time</span><span class="small mut">Month by month</span></span><span class="b s">See</span></button>` : ''}<div class="wl top"><span><b>Gross</b><span class="small mut">All the money in your accounts</span></span><b class="num">${money(w.gross)}</b></div>
   ${part('debt', 'Debts', 'What you owe on cards')}${part('held', 'Held for others', 'Not your money')}${part('lock', 'Set aside', 'Savings, investments and other accounts you left out')}${part('out', 'Archived', 'Accounts you no longer use')}
   <div class="wl tot"><span><b>Net</b><span class="small mut">What you can use now</span></span><b class="num${w.net < 0 ? ' neg' : ''}">${money(w.net)}</b></div>
   <p class="small mut" style="margin-top:14px">To move an account in or out of net, open it, then “Account options”, and switch “Count in net”. Loans that aren’t an account here, such as a home loan, aren’t taken off.</p>`, 'worth', worthSheet);
}
function setAcct(id, k, on) {
  const a = acct(id);
  a[k] = on; if (!on && k !== 'liquid') delete a[k]; if (k === 'archived') delete a.pin; saveS();
  setTimeout(() => { if (TRAIL[TRAIL.length - 1]?.key !== 'acct:' + id || !$('[data-at]')) return; const y = $('#box').scrollTop; acctSheet(id); $('#box').scrollTop = y; $(`[data-at="${k}"]`)?.focus() }, 220); // redrawn once the switch has slid
}
function homeSheet() {
  const off = S.home?.off || [];
  openSheet('On Home', `<p class="small mut">Turn on what you want to see, and drag ${icon('grip')} to change the order.</p><div>${homeOrder().map(k => `<div class="line hsr" data-row="home:${k}"><label class="ck"><input type="checkbox" role="switch" data-hs="${k}"${off.includes(k) ? '' : ' checked'}> ${HOME[k]}</label><button type="button" class="grip" aria-label="Move ${HOME[k]}. Drag, or use the up and down arrow keys">${icon('grip')}</button></div>`).join('')}</div><p class="small mut">Tell is also under the + button.</p>`);
}

/* ---- files ---- */
async function saveFile(name, data) { let d = null; try { d = window.claude && await claude.use('downloads') } catch (e) { }
  if (d) try { await d.save({ filename: name, data }); return toast('Saved ' + name) } catch (e) { return toast('The download was cancelled') }
  try { await navigator.clipboard.writeText(data); toast('Downloads aren’t available here, so it was copied instead') } catch (e) { toast('Downloads aren’t available here') } }
/* Asked before any file is made: what is in it, its name, and where it goes. A page can't pick the folder: the browser or app does. */
const filterTxt = () => [perName(V.per), V.type && $('#vtype')?.selectedOptions[0]?.text, V.acct && acct(V.acct)?.name, V.cat.replace(/^#/, ''), V.q && `“${V.q}”`].filter(Boolean).join(', ');
function askSave(title, n, what, name, ext, make) {
  if (!n) return toast('There are no records to save'); const d = $('#cal'), touch = matchMedia('(pointer: coarse)').matches;
  d.innerHTML = `<form class="svf"><div class="shh"><h2 id="calT">${esc(title)}</h2><button type="button" class="b x" data-x="1" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
   <div class="svr">${icon('list')}<span><b>${n.toLocaleString()} record${n === 1 ? '' : 's'}</b><span class="small mut">${esc(what)}</span></span></div>
   <div class="svr">${icon('topup')}<span><b>Saved to this ${touch ? 'phone or tablet' : 'computer'}</b><span class="small mut">In your Downloads folder, unless your ${touch ? 'phone' : 'browser'} saves files somewhere else</span></span></div>
   <label>File name<span class="svn"><input id="svN" maxlength="60" autocomplete="off" spellcheck="false" value="${esc(name)}"><i>.${ext}</i></span></label>
   <p class="small mut">It holds your amounts and notes, so keep it somewhere private.</p>
   <div class="row"><button type="button" class="b" data-x="1">Cancel</button><button type="submit" class="b p">Save file</button></div></form>`;
  d.onclick = e => { e.stopPropagation(); if (e.target === d || e.target.closest('[data-x]')) d.close() };
  d.querySelector('form').onsubmit = e => { e.preventDefault(); e.stopPropagation(); const f = $('#svN').value.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\.(csv|json)$/i, '') || name; d.close(); saveFile(`${f}.${ext}`, make()) };
  d.showModal(); d.querySelector('[type=submit]').focus({ preventScroll: true });
}
async function readFile(f) {
  const text = await f.text(), b = readBackup(text);
  if (b) { openSheet('Restore backup', `<p class="note">This replaces everything in this app with the backup${b.exported ? ' from ' + esc(new Date(b.exported).toLocaleString('en-PH')) : ''}. Download a backup of what you have now first.</p><div class="row"><button class="b" data-a="backup">Download current backup</button><button class="b d" data-a="doRestore">Replace everything</button></div>`); window._imp = b; return }
  const rows = WalletImport.read(text); if (!rows) return toast('That is not a BudgetBakers export or a backup from this app');
  const map = {}, add = []; for (const n of new Set(rows.map(r => r.account))) { const a = S.accounts.find(a => norm(a.name) === norm(n)); map[n] = a ? a.id : 'w-' + norm(n).replace(/\W+/g, '-') }
  const c = WalletImport.convert(rows, n => map[n]); for (const a of c.accounts) if (!acct(map[a.name])) add.push({ id: map[a.name], name: a.name, kind: a.kind, cur: a.cur, opening: 0 });
  const nw = c.records.filter(t => !T.has(t.id) && !over.has(t.id)); window._imp = { c, add, nw };
  openSheet('Import from BudgetBakers', `<p class="note"><b>${nw.length.toLocaleString()}</b> new records out of ${c.records.length.toLocaleString()} in the file${nw.length ? `, ${esc(fdate(nw[0].date))} to ${esc(fdate(nw[nw.length - 1].date))}` : ''}.${add.length ? ` New accounts: ${add.map(a => esc(a.name)).join(', ')}.` : ''} Records you already have stay as they are.</p><button class="b p" data-a="doImport"${nw.length ? '' : ' disabled'} style="width:100%">Import</button>`);
}

async function review() {
  const o = $('#rev'), sel = V.rep || thisMonth(), a = sel.length === 4 ? sel + '-01-01' : sel + '-01', b = sel.length === 4 ? sel + '-12-31' : sel + '-31', say = m => { const o = $('#rev'); if (o) { o.hidden = false; o.innerHTML = '<p class="answer"></p>'; o.firstChild.textContent = m } }; say('Claude is reading your numbers…');
  const ai = await useClaude(); if (!ai) return say('Claude isn’t available in this view.'); const p = sel.length === 4 ? String(+sel - 1) : addM(sel, -1);
  try { const { text } = await ai(`Review this person's money for the period, in plain, direct, kind English. They live in the Philippines; amounts are pesos. Start with the single most useful finding, then up to four short points with numbers, then two concrete next steps. No headings, no markdown symbols, under 180 words. Transfers and money handled for other people are already left out.\nPeriod: ${JSON.stringify(factsForClaude(a, b))}\nPeriod before: ${JSON.stringify(factsForClaude(p + a.slice(sel.length), p + b.slice(sel.length)))}\nBudgets now: ${JSON.stringify(budgets().map(x => [x.name, x.period, x.limit, x.spent]))}`, { onText: ({ text }) => say(text) }); say(text) } catch (e) { say(claudeErr(e)) }
}

/* ---- clicks ---- */
const byId = (k, id) => S[k].find(x => x.id === id);
const ACT = {
  sideFlip: () => { const off = !document.documentElement.hasAttribute('data-noside'); local.set('pl2-side', off); showSide(off) },
  add: () => { const a = selAcct(); openForm(a ? { acct: a.id } : null, true) }, pickAcct: d => { homeSel = d.id && d.id !== homeSel ? d.id : ''; render() }, close: closeSheet, back: goBack, edit: d => T.has(d.id) ? openForm(T.get(d.id)) : S.insts.some(x => x.id === d.id) && ACT.inOpen(d),
  ftype: d => { pull(); F.type = d.v; if (S.cats[d.v] && !S.cats[d.v].includes(F.cat)) F.cat = ''; drawForm() }, cat: d => { pull(); F.cat = d.v; drawForm() }, allcats: () => { pull(); F.allCats = 1; drawForm() }, dir: d => { pull(); F.dir = d.v; drawForm() }, with: d => { pull(); F.w = F.w === d.v ? '' : d.v; drawForm() },
  swatch: d => { $('[data-f=color]').value = d.v; showColor() },
  from: d => { pull(); F.from = d.v; drawForm() },
  lab: d => { pull(); F.labels = F.labels.includes(d.v) ? F.labels.filter(x => x !== d.v) : [...F.labels, d.v]; drawForm() },
  worth: worthSheet, pickLabels, acctView: d => { S.acctView = d.v; saveS() },
  cash: d => { if (d.v === 'mix') return coinPick(); if (d.v === 'chg' || d.again) return chgPick(); pull(); F.pay = d.v; F.plus = F.tip = ''; paySync() },
  key: d => padKey(d.v), padStep: d => padStep(d.v, true), padSize: () => padSize(), padCat: () => padCat(), padWho: () => padWho(),
  op: d => { const e = $('#fAmt'); if (e.value && !/[+−×÷]$/.test(e.value)) e.value += d.v; e.focus(); pull(); formSync() },
  swap: () => { pull(); F.keepA = true; [F.acct, F.to] = [F.to || F.acct, F.acct]; F.cur = acct(F.acct)?.cur || 'PHP'; F.rate = ''; drawForm() }, move: d => { pull(); F.acct = d.x; F.to = d.y; F.cur = acct(d.x).cur || 'PHP'; F.rate = ''; drawForm() },
  usual: d => { pull(); const e = noteIndex().ix[F.type][norm(d.v)]; F.note = d.v; if (e) { F.cat = e.cat; if (e.w) F.w = e.w; if (!F.amt && (!F.keepA || (e.cur || 'PHP') === F.cur)) F.amt = String(e.amt); if (!F.id && !F.keepA && acct(e.acct) && !acct(e.acct).archived) { F.acct = e.acct; F.cur = e.cur || 'PHP' } } drawForm() },
  tpl: d => { pull(); const p = byId('templates', d.id), k = { date: F.date, amt: F.amt, labels: F.labels }; openForm({ ...clone(p), ...k, amt: k.amt || p.amt || '', tpl: p.id, id: undefined, name: undefined }, true) }, useTpl: d => { const p = byId('templates', d.id); openForm({ ...clone(p), tpl: p.id, id: undefined, name: undefined }, true) },
  
  rcAdd: () => $('#photo').click(), rcShot: () => { hadPhoto = true; keepPlace(); $('#shot').click() }, rcDrop: d => { pull(); F.newRc.splice(+d.i, 1); drawForm() }, rcCrop: d => rcCrop(+d.i), rcOpen: d => rcOpen(F.rc[+d.i], +d.i), rcUnlink: d => sure('Remove this receipt?', 'It comes off this record when you save. The photo stays in your Drive.', 'Yes, remove', () => { pull(); F.rc = F.rc.filter((_, i) => i !== +d.i); drawForm(); toast('Removed when you save') }), rcRetry: () => { const id = F.id; closeSheet(); sendReceipts(id) },
  saveMore: () => saveForm(true), again: () => { pull(); const c = clone(F); for (const k of ['id', 'g', 'plan', 'planDate', 'old', 'ts', 'total', 'rc', 'newRc', 'ins', 'inst', 'po', 'io']) delete c[k]; c.date = today(); c.split = []; openForm(c, true) },
  delRec: () => { const t = T.get(F.id), n = linked().length; sure('Delete this record?', `${t.note || t.cat || t.person || 'Transfer'}, ${money(t.amt, t.cur)}${n ? `. ${n === 1 ? 'The record' : `The ${n} records`} linked to it will be deleted too` : ''}. You can bring ${n ? 'them' : 'it'} back for 30 days.`, 'Yes, delete', delNow) },
  clear: () => { perAt = null; Object.assign(V, { q: '', per: '', type: '', acct: '', cat: '', n: 80 }); render() }, moreRecs: () => { V.n += 150; $('#recs').innerHTML = VIEW.recs() }, csv: () => askSave('Export records', filtered().length, filterTxt(), 'wallet-' + (V.q || V.per || V.type || V.acct || V.cat ? 'filtered-' : '') + today(), 'csv', () => csv(filtered())), csvAll: () => askSave('Export records', T.size, 'Everything in Wallet', 'wallet-' + today(), 'csv', () => csv(txs())), backup: () => askSave('Download a backup', T.size, 'With your accounts, budgets, planned payments and settings', 'wallet-backup-' + today(), 'json', backup), import: () => $('#file').click(),
  acct: d => acctSheet(d.id), acctRecs: d => { const from = tab, inside = !$('#sheet').hidden; closeSheet(); /* back returns to the account's window only when it was opened from there */ clearV(); V.acct = d.id; go('records'); V.back = inside ? { tab: from, acct: d.id, name: acct(d.id).name } : { tab: from, name: TABS.find(t => t[0] === from)[1] }; render() }, pageBack: () => { const b = V.back; clearV(); go(b.tab); if (b.acct && acct(b.acct)) acctSheet(b.acct); if (b.search) openSearch(); if (b.trip) tripSheet(b.trip) }, filt: () => { V.fl = !V.fl; const p = $('#perP'); if (!p) return; p.classList.toggle('open', V.fl); for (const b of $$('#perP [data-a=filt]')) b.setAttribute('aria-expanded', V.fl); p.firstElementChild.setAttribute('aria-label', (V.fl ? 'Fewer' : 'More') + ' filters') },
  homeEdit: homeSheet,
  skipNow: d => { closeSheet(); ACT.skip(d) },
  planG: d => { V.pg = d.v; render(); $('.tpls [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, planDate: d => { const p = byId('plans', d.id), a = p.type === 'transfer' && acct(p.to); pickDate('When is it due?', everyTxt(p) + ' from this date.', p.next, x => { if (a && a.due && cardPlan(a.id) === p) setDue(a, x); const was = p.next; p.next = x; if (p.for) p.at = dayOff(x, p.before); moveSync(p.id, was); saveS(); planSheet(d.id) }) },
  cardLimit: d => { const a = acct(d.id); ask('Credit limit', [['v', 'Limit for ' + a.name, a.limit || '', { num: 1 }]], v => { const n = calc(v.v || '0'); if (isNaN(n)) return toast('That is not a number'); a.limit = n; confirmed(a, 'limit'); saveS(); goBack() }) },
  cardStmt: d => { const a = acct(d.id); pickDate('Statement day', 'Tap the day your statement comes out. It repeats every month.', cardDate(a, 'stmt'), x => { a.stmt = +x.slice(8); confirmed(a, 'stmt'); saveS(); acctSheet(a.id) }) },
  cardDue: d => { const a = acct(d.id); pickDate('Payment due day', 'Tap the day your payment is due. It repeats every month, and Planned follows it.', cardDate(a, 'due'), x => { setDue(a, x); saveS(); acctSheet(a.id) }) },
  payCard: d => { const c = cardInfo(acct(d.id)), p = cardPlan(d.id); if (p) planSheet(p.id); else openForm({ type: 'transfer', to: d.id, acct: usualAcct('income'), amt: c.ask || c.now, note: 'Card payment' }, true) },
  finding: d => findSheet(d.m, +d.i), safe: safeSheet, payday: () => pickDate('Next payday', 'Safe to spend counts the days until then.', safe().date, d => { S.payday = d; saveS(); safeSheet() }),
  addPerson: addPersonSheet, nameIt: d => { $('[data-f=n]').value = d.v }, showPerson: d => { setPerson(d.id, { off: undefined, gone: undefined }); personSheet(d.id) }, hidePerson: d => putAway(d.id, { off: true }, d.id + ' is hidden and no longer suggested'), dropPerson: d => sure('Remove this person?', d.id + ' leaves your list and is no longer suggested. Past records stay as they are.', 'Yes, remove', () => putAway(d.id, { off: true, gone: true, start: undefined }, d.id + ' removed. Past records stay as they are')), repCat: d => { clearV(); V.cat = d.v; const s = V.rep || thisMonth(); V.per = s.length === 4 ? 'y' + s : s; go('records'); V.back = { tab: 'reports', name: 'Reports' }; render() }, rep: d => { V.rep = d.v; if ($('#rev')) $('#rev').hidden = true; render() }, review,
  plan: d => planForm(byId('plans', d.id)), planKind, planAgain: d => planForm(byId('plans', d.id), true), planDel: d => drop('plans', d.id)(), goal: d => goalForm(byId('goals', d.id)), acctEdit: d => acctForm(acct(d.id)), iconPick, catEdit: d => catForm(d.k, d.v), labEdit: d => labForm(d.v), catShow: d => { S.hiddenCats[d.k] = S.hiddenCats[d.k].filter(x => x !== d.v); S.cats[d.k].push(d.v); saveS() },
  skip: d => { const p = byId('plans', d.id), was = { next: p.next, at: p.at }; planStep(p); saveS(); toast(p.name + ' skipped until ' + fdate(p.next), () => { const q = byId('plans', d.id); if (!q) return; q.next = was.next; if (was.at) q.at = was.at; saveS() }) },
  
  person: d => personSheet(d.id), forIn: d => openForm({ type: 'person', dir: 'in', person: d.id || '' }, true), forOut: d => openForm({ type: 'person', dir: 'out', person: d.id || '' }, true), settle: d => { const p = people().find(x => x.name === d.id); openForm({ type: 'person', dir: p.bal > 0 ? 'in' : 'out', person: p.name, amt: Math.abs(p.bal), note: p.bal > 0 ? 'Paid back' : 'Handed over' }, true) },
  useHist: d => { const p = people().find(x => x.name === d.id); setStart(d.id, p.hist); personSheet(d.id) }, startAt: d => { const p = people().find(x => x.name === d.id) || { bal: 0 }; ask('How much is it now?', [['v', 'Amount in pesos', Math.abs(p.bal) || '', { num: 1 }], ['w', 'This is', p.bal > 0 ? 'owe' : 'hold', { opts: WHOSE }]], v => { const n = calc(v.v || '0'); if (isNaN(n)) return toast('That is not a number'); setStart(d.id, (v.w === 'hold' ? -n : n) - (p.bal - (+S.people.find(x => x.name === d.id)?.start || 0))); personSheet(d.id) }) },
  eye: () => { S.hide = !S.hide; saveS(); render() },
  look: d => { S.look = d.v; saveS(); showLook() }, lookFlip: () => ACT.look({ v: isDark() ? 'light' : 'dark' }),
  pick: (d, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'), askDel: () => onAsk?.del?.(),
  doImport: async (d, b) => { const { c, add, nw } = window._imp; b.disabled = true; S.accounts.push(...add); for (const k of ['expense', 'income']) for (const t of nw) if (t.type === k && !S.cats[k].includes(t.cat) && !S.hiddenCats[k].includes(t.cat) && !S.alias[t.cat]) S.cats[k].push(t.cat); for (const l of c.labels) if (!S.labels.some(x => x.name === l) && !(l in S.labelAlias)) S.labels.push({ name: l }); await saveS(); const r = await addHistory(nw, (i, n) => b.textContent = `Saving ${i} of ${n} months…`); closeSheet(); toast(r.bad ? `${r.added} added, ${r.bad} failed. Import again to retry.` : `${r.added.toLocaleString()} records added`) },
  doRestore: async (d, b) => { b.disabled = true; b.textContent = 'Restoring…'; const x = window._imp, bad = await replaceAll(x.settings, x.txns, x.hist); closeSheet(); toast(bad ? 'Some items could not be restored. Try again.' : 'Backup restored') },

};
const clearV = () => Object.assign(V, { fl: false, q: '', per: '', type: '', acct: '', cat: '' });
const setStart = (name, v) => setPerson(name, { start: r2(v) });
document.addEventListener('click', e => { const g = e.target.closest?.('.pack summary'); if (g) packHold = g.parentNode.dataset.fold }, true);
document.addEventListener('toggle', e => { const o = e.target.dataset?.aopt; if (o) { optOpen = e.target.open ? o : ''; if (e.target.open) e.target.scrollIntoView({ block: 'nearest' }) } const k = e.target.dataset?.fold; if (k) local.set('pl2-fold', { ...local.get('pl2-fold'), [k]: e.target.open }) }, true);

document.addEventListener('click', e => { if (e.target.id === 'sheet') return; const g = e.target.closest('[data-go]'); if (g) { if (!$('#sheet').hidden) closeSheet(); return go(g.dataset.go) } const b = e.target.closest('[data-a]'); if (b && (ready || b.dataset.a === 'close')) ACT[b.dataset.a]?.(b.dataset, b) });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'rec') saveForm(); else if (e.target.id === 'ask') onAsk.save(askVals()); else if (e.target.id === 'tell') tell($('#tellIn').value); else if (e.target.id === 'tlf' && !TL.busy) tell($('#tlIn').value) });
document.addEventListener('input', e => { const i = e.target.id; if (F && e.target.closest('#rec')) { if (i === 'fRate') F.rateEd = 1; pull(); formSync(); return } if (i === 'vq') { V.q = e.target.value; V.n = 80; $('#recs').innerHTML = VIEW.recs() } });
document.addEventListener('change', e => { const i = e.target.id, v = e.target.value, ds = e.target.dataset;
  if (ds.at) return setAcct(ds.id, ds.at, e.target.checked);
  if (ds.hs) { const off = (S.home?.off || []).filter(k => k !== ds.hs); if (!e.target.checked) off.push(ds.hs); S.home = { order: homeOrder(), ...S.home, off }; return saveS() }
  if (F && e.target.closest('#rec')) { pull(); if (i === 'fAcct') F.keepA = true; if (i === 'fAcct' && !F.id) { const c = acct(v)?.cur || 'PHP'; if (c !== F.cur) { F.cur = c; F.rate = '' } drawForm() } else if (i === 'fAcct' && paysCash(F) === !$('#cashC')) drawForm(); else if (i === 'fPass') { F.passA = F.passA || live().find(a => a.kind === 'Bank')?.id; const f = F; setTimeout(() => { if (F === f && $('#rec')) { pull(); drawForm() } }, 220) } else if (i === 'fTo') formSync(); else if (i === 'fCur') { F.rate = ''; $('#fRate').value = ''; formSync() } else if (i === 'fNote' && !F.cat && S.cats[F.type]) { const c = guessCat(F.type, v); if (c) { F.cat = c; const f = F; setTimeout(() => { if (F !== f || !$('#rec')) return; const at = document.activeElement?.id; pull(); drawForm(); if (at) $('#' + at)?.focus({ preventScroll: true }) }, 300) } } return } // redrawn a moment later, so a tap on Save that ended the typing still lands
  if (i === 'photo' || i === 'shot') { hadPhoto = false; const fs = [...e.target.files]; e.target.value = ''; if (F && fs.length) addPhotos(fs); return }
  if (/^v(type|acct|cat)$/.test(i)) { V[i.slice(1)] = v; V.n = 80; perDraw() } else if (i === 'trip') { S.trip = v; const l = labelOf(v); if (l?.to && l.to < today()) l.to = ''; saveS() } else if (i === 'tellSure') { S.tellSave = e.target.checked; saveS() } else if (e.target.dataset.rate) { if (+v > 0) { S.rates[e.target.dataset.rate] = +v; saveS() } } else if (i === 'file') { const f = e.target.files[0]; e.target.value = ''; if (f) readFile(f) } });
document.addEventListener('keydown', e => { if ($('#sheet').hidden) { if (e.key === 'n' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !e.metaKey && !e.ctrlKey && ready) { e.preventDefault(); ACT.add() } return } if (e.key === 'Escape') closeSheet(); if (e.key === 'Tab') { const l = $$('#box button,#box input,#box select').filter(x => x.offsetParent && !x.disabled), a = l[0], z = l[l.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } } });
/* A tap beside the window closes it once the finger is up. Closing when it goes down would let the same tap land on what is behind. */
let besideDown = false; $('#sheet').addEventListener('pointerdown', e => { besideDown = e.target.id === 'sheet' && Date.now() - turnedAt > 500 }); // the second tap of a double tap may land beside a window that just got smaller
$('#sheet').addEventListener('click', e => { if (e.target.id !== 'sheet' || !besideDown) return; if (window.Phone?.scanning?.()) ACT.close(); else if (!(F && (F.amt || F.note))) closeSheet() });
addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t !== tab && TABS.some(x => x[0] === t)) go(t) });
