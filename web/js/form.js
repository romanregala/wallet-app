/* The record form. F holds everything typed, so a half-filled form survives a reload. */
const closing = e => e.parentElement?.closest('#box') && document.getElementById('sheet').hidden; // in a window that is sliding away
const $$ = s => [...document.querySelectorAll(s)].filter(e => !closing(e)), $ = s => { const e = document.querySelector(s); return e && closing(e) ? $$(s)[0] || null : e };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = { cropI: 'M6 2v16h16M2 6h16v16', up: 'M12 19V5M6 11l6-6 6 6', back: 'M19 12H5M11 6l-6 6 6 6', tune: 'M4 7h9M19 7h1M4 17h1M11 17h9M13.4 7a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M5.4 17a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0', grip: 'M4 8h16M4 12h16M4 16h16', moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8', home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01', pie: 'M12 3v9h9A9 9 0 1 1 12 3zM16 3.6A9 9 0 0 1 20.4 8H16z', cal: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4', ppl: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.5a4 4 0 0 1 0 7M18 14.5c2.500 1 4 3.500 4 6.500', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', plus: 'M12 5v14M5 12h14', more: 'M5 12h.01M12 12h.01M19 12h.01', swap: 'M7 4L3 8l4 4M3 8h18M17 20l4-4-4-4M21 16H3',
  food: 'M5 3v7a3 3 0 0 0 6 0V3M8 3v18M19 3c-3 1-4 5-4 9h4zM19 12v9', cart: 'M2 3h3l3 12h11l3-8H6M9 20h.01M18 20h.01', leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-13 15M5 21c1-6 4-9 9-11', bus: 'M5 4h14v13H5zM5 11h14M8 17v3M16 17v3M8.500 14h.01M15.500 14h.01', car: 'M3 16v-4l2.500-6h13L21 12v4zM3 12h18M6 16v3M18 16v3', bag: 'M5 8h14l1 13H4zM8.500 8a3.500 3.500 0 0 1 7 0', phone: 'M7 2h10v20H7zM11 18h2', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', wifi: 'M2 9c6-5 14-5 20 0M5.500 13c4-3 9-3 13 0M9 17c2-1.500 4-1.500 6 0M12 20h.01', tool: 'M14 7a4 4 0 0 1 5-4l-2 3 1 2 3-1a4 4 0 0 1-5 4L7 20l-3-3z', key: 'M8 15a4 4 0 1 0 0-.01M11 12l9-9M16 7l3 3', heart: 'M12 21C5 16 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 8-10 13z', cut: 'M6 9a3 3 0 1 0 0-.01M6 21a3 3 0 1 0 0-.01M8 8l12 11M8 17L20 5', gift: 'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C8 9 7 3 10 3c2 0 2 6 2 6s0-6 2-6c3 0 2 6-2 6', play: 'M3 5h18v14H3zM10 9l5 3-5 3z', star: 'M12 3l2.700 6 6.300.600-4.800 4.200 1.500 6.200L12 16.800 6.300 20l1.500-6.200L3 9.600 9.300 9z', plane: 'M2 13l20-9-7 17-3-7z', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', book: 'M4 4h6l2 2 2-2h6v15h-6l-2 2-2-2H4zM12 6v15', doc: 'M6 2h9l4 4v16H6zM9 11h7M9 15h7', pct: 'M5 19L19 5M7 8a1.500 1.500 0 1 0 0-.01M17 17.500a1.500 1.500 0 1 0 0-.01', bank: 'M3 9l9-6 9 6zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18', down: 'M12 4v16M5 13l7 7 7-7', dot: 'M12 12h.01', card: 'M3 6h18v12H3zM3 10h18M7 15h4', coin: 'M12 4c4.400 0 8 1.300 8 3s-3.600 3-8 3-8-1.300-8-3 3.600-3 8-3zM4 7v5c0 1.700 3.600 3 8 3s8-1.300 8-3V7M4 12v5c0 1.700 3.600 3 8 3s8-1.300 8-3v-5', pig: 'M4 12c0-3.500 3-6 7-6h4l3-2v4l2 3h1v4h-2l-2 2v3h-3v-2h-4v2H7v-3c-2-1-3-3-3-5zM16 11h.01', box: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4', filter: 'M4 6h16M7 12h10M10 18h4', check: 'M5 12l5 5L20 7', chev: 'M6 9l6 6 6-6' };
const icon = n => DUO[n] ? `<svg class="i duo" viewBox="0 0 256 256" aria-hidden="true">${DUO[n]}</svg>` : `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.dot}"/></svg>`;
const CI = { 'Eating out': ['food', '#d9480f'], 'Groceries': ['cart', '#c2410c'], 'Palengke': ['leaf', '#3f7d20'], 'Commute': ['bus', '#1d6fb8'], 'Grab & taxi': ['car', '#0f7a5a'], 'Shopping': ['bag', '#b0277c'], 'Load & data': ['phone', '#4a52c9'], 'Electricity & water': ['bolt', '#a16207'], 'Internet': ['wifi', '#3a5bbf'], 'Home & repairs': ['tool', '#7a5236'], 'Housing loan': ['house', '#5b4636'], 'Rent': ['key', '#7c5a1e'], 'Health': ['heart', '#c2253f'], 'Personal care': ['cut', '#9a3f8f'], 'Family support': ['care', '#0e7490'], 'Gifts & giving': ['gift', '#b83280'], 'Subscriptions': ['play', '#6d3fc4'], 'Leisure': ['star', '#8a3ffc'], 'Travel': ['plane', '#0369a1'], 'Insurance': ['shield', '#33691e'], 'Education & papers': ['book', '#455a94'], 'Taxes': ['doc', '#5b6370'], 'Fees & charges': ['pct', '#6b5b5b'], 'Loan payments': ['bank', '#7f1d1d'], 'Salary': ['work', '#007f48'], 'Interest & dividends': ['grow', '#0b7a5c'], 'Cashback & rewards': ['party', '#4d7c0f'], 'Refunds': ['back', '#3f7d20'], 'Money from family': ['money', '#0e7490'] };
const look = c => S.catLook?.[c] || CI[c] || CI[Object.keys(S.alias).find(k => S.alias[k] === c)] || ['dot', '#5b6370'];
P.pen = 'M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500';
P.skip = 'M5 5l9 7-9 7zM18.500 5v14';
P.tiles = 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z';
P.eye = 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z';
P.eyeOff = 'M4 4l16 16M9.900 5.700A9.600 9.600 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6.300 7.300A16.500 16.500 0 0 0 2.500 12S6 18.500 12 18.500a9.300 9.300 0 0 0 4.200-1M9.900 9.900a3 3 0 0 0 4.200 4.200';
P.spark = 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 16v4M17 18h4';
const pic = c => `<svg class="pic" viewBox="0 0 32 32" aria-hidden="true">${PIC[look(c)[0]] || PIC.dot}</svg>`;
const catIc = c => `<span class="ic" style="--c:${look(c)[1]}">${pic(c)}</span>`;
const WITHS = [['solo', 'Just me'], ['family', 'Family'], ['friends', 'Friends'], ['work', 'Work']];
const opts = (l, v) => l.map(x => { const [k, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v ?? '') ? ' selected' : ''}>${esc(n)}</option>` }).join('');
const acctOpts = v => GROUPS.map(([g, n]) => { const l = S.accounts.filter(a => groupOf(a) === g && (!a.archived || a.id === v)); return l.length ? `<optgroup label="${n}">${opts(l.map(a => [a.id, a.name + ' · ' + money(balances()[a.id], a.cur)]), v)}</optgroup>` : '' }).join('');
/* Every label has a colour: the one picked for it, or else one from its place in the list */
const LAB_COLORS = ['#d6336c', '#c2410c', '#a16207', '#3f7d20', '#0f7a5a', '#0e7490', '#1d6fb8', '#4a52c9', '#8a3ffc', '#7a5236'];
const labColor = n => { const i = S.labels.findIndex(l => l.name === n); return S.labels[i]?.color || LAB_COLORS[(i < 0 ? String(n).length : i * 3) % LAB_COLORS.length] };
const freshColor = () => { const used = S.labels.map(l => labColor(l.name)); return LAB_COLORS.find(c => !used.includes(c)) || LAB_COLORS[S.labels.length % LAB_COLORS.length] }; // for a new label: one not in use yet, if any
const labCss = n => `style="--c:${esc(labColor(n))};--ct:${onColor(labColor(n))}"`;
const addBtn = (txt, at) => `<button type="button" class="add" ${at}><i>${icon('plus')}</i>${txt}</button>`;
const press = v => `aria-pressed="${!!v}"`;

/* ---- sheet ---- */
let F = null, lastFocus = null;
/* A window that others open from passes `again`, which shows it anew; whatever opens from it then gets a back arrow. */
let TRAIL = [], BACK = null, LEAD = null; // the windows that led here, the one the arrow returns to, and a popup the next window comes from
let turnedAt = 0; // when another window last took its place
let SHOWN = ''; // the key of the window on screen
function openSheet(title, html, key, again) {
  let y = 0; const last = TRAIL[TRAIL.length - 1]; if (!$('#sheet').hidden && last?.key === SHOWN) last.y = $('#box').scrollTop; // a window drawn again, or returned to, stays where it was
  if ($('#sheet').hidden) { lastFocus = document.activeElement; TRAIL = LEAD ? [LEAD] : [] } LEAD = null;
  if (key) { const i = TRAIL.findIndex(x => x.key === key); if (i >= 0) { y = TRAIL[i].y || 0; TRAIL.length = i } BACK = TRAIL[TRAIL.length - 1] || null; TRAIL.push({ key, again, title, y }) } else BACK = TRAIL[TRAIL.length - 1] || null; SHOWN = key || null;
  const turn = !$('#sheet').hidden && $('#shT')?.textContent !== title; $('#box').classList.remove('mine', 'padded', 'full'); $('#box').innerHTML = `<div class="shh">${BACK ? `<button type="button" class="b x" data-a="back" aria-label="Back to ${esc(BACK.title)}" title="Back to ${esc(BACK.title)}">${icon('back')}</button>` : ''}<h2 id="shT">${esc(title)}</h2><button class="b x" data-a="close" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}`; $('#sheet').hidden = $('#sheet').inert = false; $('#box').scrollTop = y; document.body.style.overflow = 'hidden';
  if (turn) turnedAt = Date.now();
  if (turn && !matchMedia('(prefers-reduced-motion:reduce)').matches) for (const e of $('#box').children) if (!e.matches('.shh')) e.animate([{ opacity: .45, transform: 'translateY(8px)' }, {}], { duration: 180, easing: 'ease-out' }); // another window in the same box; it never starts out blank, which looked like a flash
}
function goBack() {
  const b = BACK; if (!b) return closeSheet(); const go = () => { b.leave?.(); F = null; TL = null; b.again() }; if (b.leave) pull();
  if (b.leave && F?.newRc?.length) sure('Go back without the photo?', 'The other details stay. A photo can only be saved from the full form.', 'Yes, go back', go); else go();
} // also after saving, so the window it came from shows the result
let boxT; // the window's content stays until it has slid away, or the box would collapse in front of you; $() already treats it as gone
function closeSheet() {
  const s = $('#sheet'), gone = () => { if (s.hidden) $('#box').innerHTML = '' }; s.hidden = s.inert = true; clearTimeout(boxT);
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) gone(); else boxT = setTimeout(gone, 300);
  F = null; TL = null; document.body.style.overflow = ''; lastFocus?.focus?.(); if (PRACT) setTimeout(practCheck);
}

/* ---- record form ---- */
const cashOf = () => { const c = live().filter(a => a.kind === 'Cash'), coin = c.find(a => /coin/i.test(a.name)); return coin && c.length > 1 ? { coin: coin.id, bill: c.find(a => a !== coin && a.cur === coin.cur)?.id } : {} };
function openForm(t, isNew) {
  const type = t?.type && t.type !== 'adjust' ? t.type : 'expense';
  F = { id: isNew ? null : t.id, type, amt: '', cur: 'PHP', date: today(), note: '', labels: isNew && tripNow() ? [tripNow()] : [], dir: 'in', split: [], ...clone(t || {}) };
  if (isNew) { delete F.id; delete F.ts; delete F.old } F.type = t?.type || type; if (t?.inst && !F.ins) { F.ins = inOf(t); if (t.inst.fee) F.amt = r2(t.amt - t.inst.fee) } F.labels = F.labels || [];
  if (isNew) { if (F.pay === 'was') F.pay = '' } else { const w = cashSet(T.get(F.id)); F.pay = w.moves.length || w.tips.length ? 'was' : '' }
  F.keepA = !!isNew && (t?.keepA ?? !!acct(t?.acct)); // the account was chosen, so an earlier note never changes it
  if (!F.acct || !acct(F.acct)) F.acct = usualAcct(F.type === 'income' ? 'income' : 'expense', F.cat);
  if (!t?.cur && acct(F.acct)) F.cur = acct(F.acct).cur || 'PHP';
  F.amt = F.amt ? String(F.amt) : ''; drawForm(true);
}
const linked = () => F.g ? [...T.values()].filter(x => x.g === F.g && x.id !== F.id) : [];
function drawForm(focus) {
  const f = F, isNew = !f.id, ty = f.type, cash = cashOf(), top = isNew && !f.src ? tplBtn(f) : '';
  const y = $('#box').scrollTop;
  let h = `${ty === 'adjust' ? '<p class="note">A balance adjustment: it changes the account but is not counted as income or spending.</p>' : `<div class="seg">${[['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['person', 'For someone']].map(([k, n]) => `<button type="button" class="k-${k}" data-a="ftype" data-v="${k}" ${press(ty === k)}>${n}</button>`).join('')}</div>`}${top}
  <form id="rec" autocomplete="off"><div class="amt"><input id="fAmt" inputmode="decimal" placeholder="0.00" aria-label="Amount" value="${esc(f.amt)}"><select id="fCur" aria-label="Currency">${opts([...new Set([...CURS, f.cur])], f.cur)}</select></div>
  <div class="ops">${['+', '−', '×', '÷'].map(o => `<button type="button" data-a="op" data-v="${o}" aria-label="${{ '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' }[o]}">${o}</button>`).join('')}<span id="fEq" class="small mut num"></span></div>
  <div id="fRateL" class="g2"><label>1 <span id="fRc"></span> in pesos<input id="fRate" inputmode="decimal" value="${esc(f.rate || '')}"></label></div>`;
  if (ty === 'transfer') h += `${isNew && usualMoves().length ? `<div class="sec chips scrollx">${usualMoves().map(([a, b]) => `<button type="button" class="chip" data-a="move" data-x="${esc(a)}" data-y="${esc(b)}">${esc(acct(a).name)} to ${esc(acct(b).name)}</button>`).join('')}</div>` : ''}
    <div class="from"><label>From<select id="fAcct">${acctOpts(f.acct)}</select></label><button type="button" class="b" data-a="swap" aria-label="Swap accounts">${icon('swap')}</button><label>To<select id="fTo"><option value="">Choose…</option>${acctOpts(f.to)}</select></label></div>
    <div class="g2"><label id="fA2L">Amount received <span id="fA2c"></span><input id="fA2" inputmode="decimal" value="${esc(f.amt2 ?? '')}"></label>${isNew ? `<label>Transfer fee, if any<input id="fFee" inputmode="decimal" value="${esc(f.fee || '')}"></label>` : ''}</div>
    ${noteField(f)}`;
  else {
    if (ty === 'person') h += `<div class="seg"><button type="button" data-a="dir" data-v="in" ${press(f.dir === 'in')}>They gave me money</button><button type="button" data-a="dir" data-v="out" ${press(f.dir === 'out')}>I gave or paid for them</button></div>
      <label>Who<input id="fPerson" maxlength="40" list="ppl" value="${esc(f.person || '')}" placeholder="Name"></label>${pplList()}<label id="dbtL" hidden>Which debt is it for?<select id="fDebt"></select></label>`;
    const held = ty === 'expense' && isNew ? circle().filter(p => p.rest < -.5) : []; if (!held.some(p => p.name === f.from)) f.from = '';
    if (held.length) h += `<div class="sec"><span class="lb">Whose money?${hq('hold')}</span><div class="chips"><button type="button" class="chip" data-a="from" data-v="" ${press(!f.from)}>Mine</button>${held.map(p => `<button type="button" class="chip" data-a="from" data-v="${esc(p.name)}" ${press(f.from === p.name)}>${esc(p.name)} <small>${money(-p.rest)} held</small></button>`).join('')}</div></div>`;
    h += `<label>${ty === 'income' || f.dir === 'in' && ty !== 'expense' ? 'Into' : 'Paid from'}<select id="fAcct">${acctOpts(f.acct)}</select></label>${!isNew && paysCash(f) ? cashRow(f) : ''}`;
    if (S.cats[ty] && !f.from) { const all = topCats(ty), few = f.allCats || all.length < 9 ? all : [...new Set([...all.slice(0, 7), ...(f.cat ? [f.cat] : [])])].slice(0, 8); if (f.cat && !few.includes(f.cat)) few.push(f.cat);
      h += `<span class="lb">Category</span><div class="cats">${few.map(c => `<button type="button" class="cat" data-a="cat" data-v="${esc(c)}" ${press(f.cat === c)}>${catIc(c)}${esc(c)}</button>`).join('')}${few.length < all.length ? `<button type="button" class="cat" data-a="allcats"><span class="ic" style="--c:#5b6370">${icon('more')}</span>All</button>` : ''}</div>` }
    h += `${noteField(f)}`;
    if (ty === 'expense') h += inForm(f);
    if (ty === 'expense') h += `${f.cat === 'Eating out' ? `<div class="sec"><span class="lb">With</span><div class="chips">${WITHS.map(([k, n]) => `<button type="button" class="chip" data-a="with" data-v="${k}" ${press(f.w === k)}>${n}</button>`).join('')}</div></div>` : ''}
      ${isNew && paysCash(f) ? cashRow(f) : ''}
      ${isNew && !f.from ? `<div class="sec">${f.split.length ? `<p class="small" style="margin:0 0 8px">Shared with ${f.split.map(x => `${esc(x.who)} ${money(calc(x.amt) || 0, f.cur)}`).join(', ')}. <span id="fMine"></span></p>` : ''}<button type="button" class="b s" data-a="split">${f.split.length ? 'Change the split' : 'Split with someone'}</button>${hq('split')}</div>` : ''}`;
    if (ty === 'person' && isNew && f.dir === 'in') h += `<label class="ck"><input type="checkbox" role="switch" id="fPass"${f.pass ? ' checked' : ''}> I already sent it on for them</label>${f.pass ? `<label>Sent from<select id="fPassA">${acctOpts(f.passA)}</select></label>` : ''}`;
  }
  const lk = linked(); if (lk.length) h += `<p class="note">Part of a set: ${lk.map(x => esc((x.person ? x.person + ' ' : x.type === 'transfer' ? 'Change ' : x.note + ' ') + money(x.amt, x.cur))).join(', ')}. Deleting this removes the whole set.</p>`;
  h += rcHtml();
  h += `<div class="g2"><label>Date<input type="date" id="fDate" value="${esc(f.date)}"></label></div>`;
  h += `<div class="sec"><span class="lb">Label</span><div class="chips">${f.labels.map(l => `<button type="button" class="chip lab got" ${labCss(l)} data-a="lab" data-v="${esc(l)}" aria-label="Remove label ${esc(l)}" title="Remove">${esc(l)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>`).join('')}${addBtn('Add label', 'data-a="pickLabels"')}</div></div>
  <p class="note" id="fSay" hidden></p>${isNew ? repSave(f) + tplSave(f) : ''}
  <div class="foot"><button class="b p" type="submit">Save</button>${isNew ? '<button type="button" class="b" data-a="saveMore">Save and add another</button>' : '<button type="button" class="b" data-a="again">Copy</button><button type="button" class="b d" data-a="delRec">Delete</button>'}</div></form>`;
  openSheet(isNew ? (f.src === 'tell' || f.src === 'alert' ? 'Check and save' : 'New record') : 'Edit record', h); padForm();
  $('#box').scrollTop = focus ? 0 : y; formSync(); if (focus && !f.amt && matchMedia('(min-width:861px)').matches) $('#fAmt').focus();
}
/* The popup list of labels. A tap puts one on the record or takes it off; the record behind is redrawn when it closes. */
function pickLabels() {
  pull(); const d = $('#cal'), f = F, chip = n => `<button type="button" class="chip lab" ${labCss(n)} data-l="${esc(n)}" ${press(f.labels.includes(n))}>${f.labels.includes(n) ? icon('check') : ''}${esc(n)}</button>`;
  const draw = () => {
    const now = S.labels.filter(l => !l.off).map(l => l.name), past = S.labels.filter(l => l.off).map(l => l.name), y = d.scrollTop;
    d.innerHTML = `<div class="shh"><h2 id="calT">Labels</h2><button type="button" class="b x" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${now.length || past.length ? '' : '<p class="mut sec">No labels yet. Make your first one below.</p>'}
     <div class="chips sec">${now.map(chip).join('')}</div>${past.length ? `<span class="lb">Past</span><div class="chips sec">${past.map(chip).join('')}</div>` : ''}
     <span class="lb">New label</span><div class="row newl"><input id="nl" maxlength="40" autocomplete="off" placeholder="Japan 2027" aria-label="New label name"><button type="button" class="b" data-n="1">Add</button></div><button type="button" class="b p" style="width:100%" data-ok="1" autofocus>Done</button>`; d.scrollTop = y;
  };
  const add = () => { const n = $('#nl').value.trim(), was = S.labels.find(l => norm(l.name) === norm(n)); if (!n) return $('#nl').focus(); const name = was ? was.name : n; if (!was) { delete S.labelAlias[n]; S.labels.push({ name: n, color: freshColor() }); saveS() } if (!f.labels.includes(name)) f.labels.push(name); draw(); $('#nl').focus() };
  draw(); d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.ok || b?.dataset.a) return d.close(); if (b?.dataset.n) return add(); if (b?.dataset.l) { const n = b.dataset.l; f.labels = f.labels.includes(n) ? f.labels.filter(x => x !== n) : [...f.labels, n]; draw(); [...d.querySelectorAll('[data-l]')].find(x => x.dataset.l === n)?.focus() } };
  d.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'nl') { e.preventDefault(); add() } };
  d.onclose = () => { d.onclose = d.onkeydown = null; if (F === f && $('#rec')) { drawForm(); $('[data-a=pickLabels]')?.focus({ preventScroll: true }) } }; d.showModal();
}
function pull() { // read the inputs into F
  if (!F || !$('#rec')) return; const v = id => $('#' + id)?.value; if ($('#fDebt') && !$('#dbtL').hidden && F.debt !== undefined) F.debt = v('fDebt');
  const m = { fAmt: 'amt', fCur: 'cur', fRate: 'rate', fAcct: 'acct', fTo: 'to', fA2: 'amt2', fFee: 'fee', fNote: 'note', fPerson: 'person', fDate: 'date', fChg: 'chg', fCoin: 'coins', fPassA: 'passA' };
  for (const k in m) if ($('#' + k)) F[m[k]] = v(k); if ($('#inB') && F.ins) { F.ins.fee = v('inF'); if (v('inM')) F.ins.m = +v('inM') || v('inM'); else if (!IN_MONTHS.includes(+F.ins.m)) F.ins.m = '' } if ($('#fPass')) F.pass = $('#fPass').checked; if ($('#fRep')) F.rep = $('#fRep').checked; if ($('#fTpl')) { F.asTpl = $('#fTpl').checked; F.tplName = $('#fTplN').value.trim() }
}
function formSync() {
  $('#box').classList.toggle('mine', !F.id);
  const f = F, n = calc(f.amt), fx = f.cur !== 'PHP', to = acct(f.to);
  $('#fEq').textContent = /[+−×÷*/-]/.test(f.amt.slice(1)) && !isNaN(n) ? '= ' + exact(n, f.cur) : fx && n && +(f.rate || rate(f.cur)) ? '≈ ' + money(n * (f.rate || rate(f.cur))) : '';
  $('#fRateL').hidden = !fx; if (fx) { $('#fRc').textContent = f.cur; if (!$('#fRate').value) { $('#fRate').value = rate(f.cur); f.rate = rate(f.cur) } }
  if ($('#fA2L')) { const d = to && (to.cur || 'PHP') !== f.cur; $('#fA2L').hidden = !d; if (d) $('#fA2c').textContent = 'in ' + (to.cur || 'PHP') }
  inSync(f); autoNote(f); noteSync(); debtPick(f); cashSync(f);
  if ($('#fMine')) { const o = f.split.reduce((a, s) => a + (calc(s.amt) || 0), 0); $('#fMine').innerHTML = n ? `Your share: <b>${money(n - o, f.cur)}</b>` : '' }
  const say = $('#fSay'); let s = '';
  if (f.type === 'person' && f.person && n) { const b = (people().find(p => norm(p.name) === norm(f.person))?.bal || 0) - (f.id ? (T.get(f.id)?.dir === 'out' ? 1 : -1) * (T.get(f.id)?.php || 0) : 0), php = n * (fx ? +f.rate || 1 : 1), e = f.pass && f.dir === 'in' ? b : b + (f.dir === 'out' ? php : -php); s = `After this, ${Math.abs(e) < .5 ? 'you and ' + f.person + ' are even' : e > 0 ? f.person + ' owes you ' + money(e) : 'you’re holding ' + money(-e) + ' for ' + f.person}. This is not counted as income or spending.` }
  else if (f.type === 'expense' && f.from) { const e = -(people().find(p => p.name === f.from)?.bal || 0) - (n || 0) * (fx ? +f.rate || 1 : 1); s = `Paid with ${f.from}’s money, so it isn’t counted as your spending. ${e < -.5 ? f.from + ' will owe you ' + money(-e) : 'You’ll still hold ' + money(Math.max(e, 0))}.` }
  else if (f.date > today()) s = 'This date is in the future, but the balance changes right away.';
  else if (f.po && f.type === 'transfer') s = 'This pays off the rest of the installment. No more monthly parts come after it.';
  else if (f.type === 'transfer' && f.to && f.acct && f.to !== f.acct) s = 'Moving your own money. Not counted as income or spending, so no label is needed.';
  const cs = cashSay(f, !!$('#pamS')); if ($('#pamS')) { $('#pamS').textContent = cs; $('#pamS').hidden = !cs } else if (cs) s = cs + (s ? ' ' + s : '');
  say.hidden = !s; say.textContent = s; tplSync(f);
}
/* Turns filled-in fields into the entries to store; throws a message when something is missing. Used by the form and by Tell. */
function build(f, old) {
  const n = calc(f.amt), fx = f.cur !== 'PHP', rt = fx ? +f.rate : 1, no = m => { throw new Error(m) };
  if (!(n > 0)) return no('Enter an amount'); if (!(rt > 0)) return no('Enter the exchange rate'); if (!f.date) return no('Pick a date'); if (!acct(f.acct)) return no('Pick an account');
  const now = new Date(), t = { id: f.id || uid(), type: f.type, amt: n, cur: f.cur, php: r2(old && old.amt === n && old.cur === f.cur && !f.rateEd ? old.php : n * rt), acct: f.acct, date: f.date, note: f.note.trim(), ts: old ? (old.date === f.date ? old.ts : Date.parse(f.date + 'T12:00')) || Date.now() : f.date === today() ? Date.now() : Date.parse(f.date + 'T' + pad(now.getHours()) + ':' + pad(now.getMinutes())) };
  const labels = f.labels.filter(Boolean); if (labels.length) t.labels = labels; if (f.src) t.src = f.src; if (f.by) t.by = f.by; if (f.g) t.g = f.g; if (f.old) t.old = 1; if (f.plan) t.plan = f.plan; if (f.rc?.length) t.rc = f.rc; if (f.ref) t.ref = f.ref; if (old?.total && old.amt === n) t.total = old.total; if (f.io && f.type === 'adjust') t.io = f.io;
  const drop = []; if (old && old.type === 'expense' && old.acct === cashOf().bill) { const w = cashSet(old), cash = paysCash(f); if (!cash) drop.push(...w.moves); else if (f.pay !== undefined && f.pay !== 'was') drop.push(...w.moves, ...w.tips) } // paid another way now
  const add = [t], leg = x => ({ id: uid(), cur: f.cur, date: t.date, ts: t.ts, g: t.g = t.g || uid(), ...(labels.length ? { labels } : {}), ...x });
  let bl; const nm = w => people().find(p => norm(p.name) === norm(w))?.name || w.trim();
  if (f.type === 'expense' && f.from && !f.id) Object.assign(t, { type: 'person', dir: 'out', person: f.from, note: t.note || f.cat || '' });
  else if (f.type === 'transfer') {
    if (!acct(f.to)) return no('Pick where the money went'); if (f.to === f.acct) return no('Pick two different accounts'); t.to = f.to; if (f.po) t.po = f.po;
    const c2 = acct(f.to).cur || 'PHP'; if (c2 !== f.cur) { const v = calc(f.amt2 || ''); t.amt2 = v > 0 ? v : r2(t.php / rate(c2)); t.cur2 = c2 } else if (old && old.amt2 && old.amt === n) t.amt2 = old.amt2;
    const fee = calc(f.fee || ''); if (fee > 0) add.push(leg({ type: 'expense', amt: fee, php: r2(fee * rt), acct: f.acct, cat: S.cats.expense.includes('Fees & charges') ? 'Fees & charges' : 'Other', note: f.feeNote || 'Transfer fee' }));
  } else if (f.type === 'person') {
    if (!f.person?.trim()) return no('Who is it for?'); t.person = nm(f.person); t.dir = f.dir; if (f.debt) { t.debt = f.debt; const b = S.debts.find(d => d.id === f.debt)?.bill; if (b) { t.bill = t.g = b; if ((t.dir === 'in') === (debts().find(d => d.id === f.debt)?.side === 'lent')) t.rb = 1 } }
    if (f.pass && f.dir === 'in' && !f.id) { if (!acct(f.passA)) return no('Pick the account you sent it from'); add.push(leg({ type: 'person', dir: 'out', person: t.person, amt: n, php: t.php, acct: f.passA, note: t.note || 'Sent on' })) }
  } else if (f.type === 'adjust') t.dir = f.dir;
  else {
    if (!f.cat) return no('Pick a category'); t.cat = f.cat; inBuild(f, t, rt, old, no); if (f.w && f.type === 'expense' && f.cat === 'Eating out') t.w = f.w;
    const sp = f.type === 'expense' && !f.id ? f.split.filter(s => s.who.trim() || s.amt) : []; let theirs = 0;
    for (const s of sp) { const v = calc(s.amt); if (!s.who.trim() || !(v > 0)) return no('Fill in each person and their share'); theirs = r2(theirs + v) }
    if (theirs > n) return no('The shares add up to more than the total'); if (sp.length) bl = billAdd(add, t, rt, sp.map(s => ({ who: nm(s.who), amt: s.amt })), leg, f);
    if (paysCash(f)) {
      const c = cashOf(), ch = calc(f.chg || ''), co = calc(f.coins || ''), gv = calc(f.plus || ''), tp = tipOf(f); if (co > n) return no('That’s more coins than the total');
      if (billOf(f) && (ch || 0) + tp > r2(billOf(f) + (gv || 0) - n) + .001) return no('That’s more coins than your change');
      if (tp > 0) add.push(leg({ type: 'expense', amt: tp, php: tp, acct: f.acct, cat: tipCat(f), note: 'Tip' }));
      if (gv > 0) add.push(leg({ type: 'transfer', amt: gv, php: gv, acct: c.coin, to: c.bill, note: 'Paid in coins' }));
      if (ch > 0) add.push(leg({ type: 'transfer', amt: ch, php: ch, acct: c.bill, to: c.coin, note: 'Change' }));
      if (co > 0) add.push(leg({ type: 'transfer', amt: co, php: co, acct: c.coin, to: c.bill, note: 'Paid in coins' }));
    }
  }
  const own = f.feeNote && f.type !== 'transfer' ? calc(f.fee || '') : 0; if (own > 0) add.push(leg({ type: 'expense', amt: own, php: r2(own * rt), acct: f.acct, cat: S.cats.expense.includes('Fees & charges') ? 'Fees & charges' : 'Other', note: f.feeNote })); // of a digital receipt
  return { add, n, rt, drop, ...bl };
}
/* Stores what build() made, along with what comes with it: exchange rate, people, template, planned payment. Returns its undo. */
function commit(f, old, { add, rt, bill, debts: ds, drop = [] }) {
  const t = add[0], unbill = bill && billKeep({ bill, debts: ds }), unbuy = f.buy && !old && buyDone(f.buy, t); let dirty = false; if (f.cur !== 'PHP' && S.rates[f.cur] !== rt && t.date >= dstr(new Date(Date.now() - 7 * 864e5))) { S.rates[f.cur] = rt; dirty = true }
  if (f.asTpl && !f.id) { S.templates.push({ id: uid(), name: f.tplName || t.note || t.cat || t.person || (acct(t.to) ? 'To ' + acct(t.to).name : 'Template'), type: t.type, acct: t.acct, to: t.to, cat: t.cat, note: t.note, w: t.w, person: t.person, dir: t.dir, amt: '' }); dirty = true }
  const pl = f.plan && !old && S.plans.find(p => p.id === f.plan), was = pl && { next: pl.next, ...(pl.at ? { at: pl.at } : {}) }, step = pl && pl.next === f.planDate; if (step) { planStep(pl); dirty = true }
  for (const x of add) if (x.person) { const p = S.people.find(p => p.name === x.person); if (p?.off) { delete p.off; delete p.gone; dirty = true } }
  if (dirty) saveS(); putTx(add); if (drop.length) delTx(drop.map(x => x.id));
  return () => { unbill?.(); unbuy?.(); if (old) { const more = add.slice(1).map(x => x.id); if (more.length) delTx(more); putTx([old, ...drop]) } else delTx(add.map(x => x.id)); if (step) { const p = S.plans.find(p => p.id === f.plan); if (p) { Object.assign(p, was); saveS() } } };
}
function saveForm(more) {
  pull(); const f = F, old = f.id && T.get(f.id); let b; try { b = build(f, old) } catch (e) { padMiss(f) || toast(e.message); return false }
  if (tidyCheck(f, old, () => { if (F === f) saveForm(more) })) return false;
  const { add, n } = b, t = add[0], undo = commit(f, old, b), keep = { type: f.type, acct: f.acct, date: f.date, labels: f.labels, cat: f.cat, keepA: !!f.keepA }, at = f.chk && TRAIL.find(x => x.key === 'check')?.y; closeSheet();
  if (f.newRc?.length) { waiting[t.id] = [...(waiting[t.id] || []), ...f.newRc.map(b64 => ({ name: rcName(t), b64 }))]; keepWaiting(); setTimeout(() => sendReceipts(t.id), 1500) }
  toast(old ? 'Saved' : `${t.cat || t.person || 'Transfer'} ${money(n, f.cur)} saved`, undo);
  if (f.al) window.Phone?.alertSaved?.(f.al, f);
  if (f.chk) { chkSheet(); $('#box').scrollTop = at || 0 } else if (f.rep && !old && t.type === 'transfer' && !PRACT) repOpen(t); else if (more) openForm(keep, true); return true;
}
