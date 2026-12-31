/* ✨ Tell, the screens: the box, the check cards, saving and undo. */
let TL = null; // { text, cards, busy, msg, answer }
const tellMode = () => window.Phone ? 'offline' : S.tell || 'auto';
function openTell(text = '') { TL = { text, cards: null }; drawTell(); $('#tlIn')?.focus(); if (text) $('#tlIn').setSelectionRange(text.length, text.length) }
const sayHow = c => `${c.by === 'claude' ? '✨ Read by Claude' : '⚡ Filled offline'}: ${c.why.slice(0, 4).join('; ') || 'from your words'}.${c.sure ? '' : c.miss.length ? '' : ' Please check.'}`;
const LACK = { amt: 'How much?', acct: 'Which account?', to: 'Which account did it go to?', person: 'Who?', cat: 'Which category?', v: 'How much?', who: 'Who?', name: 'What is it for?', id: 'No matching record', new: 'Change it to what?' };

function cardLine(c) { // what will happen, in one line
  const n = acct(c.acct)?.name, cur = acct(c.acct)?.cur;
  if (c.kind === 'balance') { const b = balances()[c.acct] ?? 0; return `${esc(n)}: ${money(b, cur)} now, <b>${money(+c.v || 0, cur)}</b> after` }
  if (c.kind === 'del') { const t = T.get(c.id); return t ? `Delete ${esc(t.note || t.cat || t.person || 'this record')}, <b>${money(t.amt, t.cur)}</b>` : 'There is nothing to delete' }
  if (c.kind === 'fix') { const t = T.get(c.id); return t ? `${esc(t.note || t.cat || t.person)}: ${[calc(c.amt) > 0 ? `${money(t.amt, t.cur)} becomes <b>${money(calc(c.amt), t.cur)}</b>` : '', c.acct ? `${esc(acct(t.acct)?.name)} becomes <b>${esc(n)}</b>` : '', c.cat ? `${esc(t.cat)} becomes <b>${esc(c.cat)}</b>` : ''].filter(Boolean).join(', ')}` : 'No matching record' }
  if (c.kind === 'owe') { const b = people().find(p => p.name === c.people[0])?.bal || 0, a = b + (+c.v || 0) * c.dir, s = v => Math.abs(v) < .5 ? 'settled' : v > 0 ? 'owes you ' + money(v) : 'you owe ' + money(-v); return `${esc(c.people[0] || '?')}: ${s(b)} now, <b>${s(a)}</b> after. No money moves` }
  if (c.kind === 'budget') return c.id ? `${esc(c.name)}: ${money(c.was)} now, <b>${money(+c.v || 0)}</b> after` : `New monthly budget for ${esc(c.name)}, <b>${money(+c.v || 0)}</b>${c.cats?.length ? ', covering ' + esc(c.cats.join(', ')) : ', covering all spending'}`;
  if (c.kind === 'goal') return `New goal: ${esc(c.name)}, <b>${money(+c.v || 0)}</b>`;
  return `${c.id ? 'Planned payment already there' : 'New planned payment'}: ${esc(c.name)}, <b>${c.id && c.was !== c.amt ? money(c.was || 0) + ' becomes ' : ''}${money(+c.amt || 0)}</b>, ${everyTxt(c).toLowerCase()}, next ${esc(fdate(c.next))}${n ? ', from ' + esc(n) : ''}`;
}
function cardHtml(c, i) {
  const t = c.type, at = k => `data-ti="${i}" data-tk="${k}"`, open = c.open || c.miss.length, bad = k => c.miss.includes(k) ? ' class="need"' : '', by = `data-i="${i}"`, chip = (k, v, l, on) => `<button type="button" class="chip" data-a="tlSet" ${by} data-k="${k}" data-v="${esc(v)}" ${press(on)}>${esc(l)}</button>`;
  const sw = `<select ${at('kind')} aria-label="What this is" class="kind">${opts(Object.entries(ACTS).map(([k, a]) => [k, a[0]]), c.kind)}</select>`, x = `<button type="button" class="b s" data-a="tlDrop" ${by} aria-label="Remove this card">×</button>`;
  if (c.kind !== 'entry') {
    const f = c.kind === 'fix' ? `<label>New amount<input ${at('amt')} inputmode="decimal" value="${esc(c.amt || '')}"></label>` : c.kind === 'del' ? '' : `<div class="g2">${c.kind === 'balance' ? `<label>Account<select ${at('acct')}>${acctOpts(c.acct)}</select></label>` : `<label>Name<input ${at('name')} value="${esc(c.kind === 'owe' ? c.people[0] || '' : c.name || '')}"></label>`}<label>Amount<input ${at(c.kind === 'plan' ? 'amt' : 'v')} inputmode="decimal" value="${esc((c.kind === 'plan' ? c.amt : c.v) ?? '')}"></label></div>${c.kind === 'plan' ? `<div class="g2"><label>Next date<input type="date" ${at('next')} value="${esc(c.next)}"></label><label>Account<select ${at('acct')}>${acctOpts(c.acct)}</select></label></div>` : ''}`;
    const pickTx = c.found?.length > 1 ? `<label>Which record<select ${at('id')}>${opts(c.found.map(id => { const t = T.get(id); return [id, `${fdate(t.date, { month: 'short', day: 'numeric' })}, ${t.note || t.cat || t.person}, ${money(t.amt, t.cur)}, ${acct(t.acct)?.name || ''}`] }), c.id)}</select></label>` : c.id && T.get(c.id) && c.kind !== 'budget' ? `<p class="small mut">${esc(fdate(T.get(c.id).date))}, ${esc(acct(T.get(c.id).acct)?.name || '')}</p>` : '';
    return `<div class="panel card"><div class="row">${sw}<span class="sp"></span>${x}</div><p class="say">${cardLine(c)}</p>${c.miss.length ? `<p class="small warnt">${LACK[c.miss[0]] || ''}</p>` : ''}${pickTx}${f}${c.why.length ? `<p class="small mut">${esc(c.why.join('; '))}</p>` : ''}</div>`;
  }
  const a = acct(c.acct), ic = t === 'transfer' ? `<span class="ic" style="--c:#0a5cff">${icon('swap')}</span>` : t === 'person' ? `<span class="ic" style="--c:#5a4fcf">${icon('ppl')}</span>` : c.cat ? catIc(c.cat) : `<span class="ic" style="--c:#5b6370">${icon('dot')}</span>`;
  const head = t === 'person' ? (c.dir === 'in' ? 'From ' : 'For ') + (c.person || '?') : t === 'transfer' ? `${a?.name || '?'} to ${acct(c.to)?.name || '?'}` : c.note || c.cat || 'Record', sub = [t === 'person' || t === 'transfer' ? c.note : c.cat, t === 'transfer' ? '' : a?.name, c.date === today() ? 'Today' : fdate(c.date, { weekday: 'short', month: 'short', day: 'numeric' }), c.w && WITHS.find(x => x[0] === c.w)?.[1], ...c.labels].filter(Boolean).join(' · ');
  const theirs = c.split.reduce((s, x) => s + (+x.amt || 0), 0), tops = c.pick?.f === 'acct' ? c.pick.ids : c.tops;
  let h = `<div class="panel card"><div class="row"><span style="flex:none">${ic}</span><span class="hd"><span class="t">${esc(head)}</span><span class="small mut">${esc(sub)}</span></span><b class="num amt2 ${t === 'income' || t === 'person' && c.dir === 'in' ? 'in' : t === 'transfer' ? 'mv' : 'out'}">${calc(c.amt) > 0 ? exact(calc(c.amt), c.cur) : '?'}</b></div>`;
  if (c.split.length) h += `<p class="small">${c.split.map(x => `${esc(x.who)} owes you ${money(+x.amt || 0)}`).join(', ')}. Your share: <b>${money((calc(c.amt) || 0) - theirs)}</b></p>`; if (paysCash(c) && calc(c.coins || '') > 0) h += `<p class="small">${money(calc(c.coins))} of it paid in coins.</p>`; if (c.debt || c.pass || c.from || c.asTpl) h += '<p class="small mut">Your other choices from the full form are kept.</p>'; if (tellChg(c)) { const v = tellChg(c), k = c.chg === undefined ? coinPart(v) : calc(c.chg || '') || 0; h += `<p class="small">Paid ${money(c.paid)}${tellPlus(c) ? `, ${money(tellPlus(c))} of it in coins` : ''}. Change ${money(v)}: ${[v - k > 0 ? `${money(r2(v - k))} stays in bills` : '', k ? `${money(k)} goes to coins` : ''].filter(Boolean).join(', ')}.</p>` } if (+c.fee > 0) h += `<p class="small">Plus a fee of ${money(+c.fee)}</p>`;
  if (c.gift) h += `<div class="chips sec">${chip('gift', 'loan', 'They’ll return it', t === 'person')}${chip('gift', 'gift', 'It’s a gift', c.cat === 'Gifts & giving')}${chip('gift', 'support', 'Family support', c.cat === 'Family support')}</div>`;
  if (c.miss.length) h += `<p class="warnt small"><b>${c.miss.map(m => LACK[m]).join(' ')}</b></p>`;
  if (c.miss.includes('amt') && c.usualAmt) h += `<div class="chips sec">${chip('amt', c.usualAmt, 'Usual ' + money(c.usualAmt))}</div>`;
  if ((c.weak.includes('acct') || c.miss.includes('acct')) && tops?.length > 1) h += `<div class="chips sec">${tops.slice(0, 3).map(id => chip('acct', id, acct(id).name, id === c.acct)).join('')}</div>`;
  if (c.pick?.f === 'to') h += `<div class="chips sec">${c.pick.ids.slice(0, 4).map(id => chip('to', id, acct(id).name, id === c.to)).join('')}</div>`;
  if (open) {
    const kinds = [['expense', 'Money out'], ['income', 'Money in'], ['transfer', 'Between my accounts'], ['person:out', 'I gave or paid for someone'], ['person:in', 'Someone gave me money']];
    h += `<div class="g2"><label>Amount${c.cur !== 'PHP' ? ' in ' + esc(c.cur) : ''}<input${bad('amt')} ${at('amt')} inputmode="decimal" value="${esc(c.amt)}" placeholder="0.00"></label><label>Type<select ${at('type')}>${opts(kinds, t === 'person' ? 'person:' + c.dir : t)}</select></label>
      ${t === 'transfer' ? '<div class="from tlsw">' : ''}<label>${t === 'transfer' ? 'From' : t === 'income' || c.dir === 'in' && t === 'person' ? 'Into' : 'Paid from'}<select${bad('acct')} ${at('acct')}><option value="">Choose…</option>${acctOpts(c.acct)}</select></label>
      ${t === 'transfer' ? `<button type="button" class="b" data-a="tlSwap" ${by} aria-label="Swap accounts" title="Swap accounts">${icon('swap')}</button><label>To<select${bad('to')} ${at('to')}><option value="">Choose…</option>${acctOpts(c.to)}</select></label></div>` : t === 'person' ? `<label>Who<input${bad('person')} ${at('person')} list="tlp" value="${esc(c.person)}"></label>` : `<label>Category<select${bad('cat')} ${at('cat')}><option value="">Choose…</option>${opts(topCats(t), c.cat)}</select></label>`}
      <label>Note<input ${at('note')} maxlength="120" value="${esc(c.note)}"></label><label>Date<input type="date" ${at('date')} value="${esc(c.date)}"></label></div>`;
  }
  return h + `<p class="small mut">${esc(sayHow(c))}</p><div class="chips">${c.miss.length ? '' : `<button type="button" class="b s" data-a="tlEdit" ${by}>${c.open ? 'Done' : 'Edit'}</button>${t === 'transfer' && !c.open ? `<button type="button" class="b s" data-a="tlSwap" ${by}>${icon('swap')}Swap</button>` : ''}`}${TL.cards.length === 1 ? `<button type="button" class="b s" data-a="tlForm" ${by}>Full form</button>` : ''}<span class="sp"></span>${c.open ? sw : ''}${TL.cards.length > 1 ? x : ''}</div></div>`;
}
function helpHtml(text) {
  const up = text.trim() && topAsk(text); if (up) return `<p class="small mut">Opens Top up accounts${up.ids.length ? ' for ' + esc(andList(up.ids.map(id => acct(id).name))) : ''}, with the amounts worked out.</p>`;
  const h = tellHelp(text), l = text.trim() && !isAsk(text) ? tellRead(text) : [];
  const pv = l.length && /\d/.test(text) ? l.map(c => c.kind === 'entry' ? [c.type === 'person' ? (c.dir === 'in' ? 'from ' : 'for ') + c.person : c.type === 'transfer' ? `${acct(c.acct)?.name || '?'} to ${acct(c.to)?.name || '?'}` : c.note || c.cat || '?', calc(c.amt) > 0 ? exact(calc(c.amt), c.cur) : '?', c.type === 'transfer' ? '' : acct(c.acct)?.name].filter(Boolean).join(', ') : ACTS[c.kind][0]) : [];
  return `${pv.length ? `<p class="small mut">${pv.map(esc).join('<br>')}</p>` : ''}${h.fix ? `<div class="row small"><span>Did you mean <b>${esc(h.fix)}</b>?</span><button type="button" class="b s" data-a="tlText" data-v="${esc(h.fix)}">Use this</button></div>` : ''}${h.ends.length ? `<div class="chips scrollx">${h.ends.map(([n, v]) => `<button type="button" class="chip" data-a="tlText" data-v="${esc(v)}">${esc(n)}</button>`).join('')}</div>` : ''}`;
}
const guide = () => `<details class="sec"><summary class="small mut">More you can type<span class="chev">${icon('chev')}</span></summary>${Object.entries(ACTS).map(([, a]) => `<div class="line"><span><span class="t">${esc(a[2])}</span><span class="small mut">${esc(a[3])}</span></span></div>`).join('')}${[['grab mall to home 250, lunch 120 cash', 'Several at once'], ['dinner 900 split with Ana and Ben', 'Only your share counts as spending'], ['paid netflix', 'Ticks off the planned payment'], ['how much did I spend on food last month?', 'Answers from your records']].map(([a, b]) => `<div class="line"><span><span class="t">${a}</span><span class="small mut">${b}</span></span></div>`).join('')}<p class="small mut">Starting with a word like “budget:” or “fix:” always wins. Your phone keyboard’s microphone works here too.</p></details>`;
/* the note under the box: what to write, with examples to tap. Accounts come from the person's own list. */
const tellNote = () => {
  const e = examples(), [a, b] = live().filter(x => !isCard(x) && x.kind !== 'Cash').map(x => x.name);
  const l = [['One expense', e[0]], e[1] && ['Several at once', e.slice(0, 2).join(', ')], cashOf().bill && ['Paid with a bigger bill', 'bus 260 paid 500'], b && ['Move money', `transfer 1000 ${a} to ${b}`], ['Top up your accounts', 'top up my accounts'], ['Someone owes you', 'lent Ana 500'], a && ['You borrowed', `borrowed 500 from Ana and deposit to ${a}`], ['Ask a question', 'how much did I spend on food last month?']].filter(Boolean);
  return `<div class="tlg"><p><b>Type what it was, the amount and the account.</b> ${S.tellSave ? 'Clear ones save right away. You check the rest first.' : 'You check it before it’s saved.'}</p><p class="small mut">Tap an example to use it, then change the details:</p>${l.map(([n, v]) => `<button type="button" data-a="tlText" data-v="${esc(v)}"><span class="small mut">${n}</span><span>${esc(v)}</span></button>`).join('')}</div>`;
};
function drawTell() {
  const t = TL, c = t.cards, ai = tellMode() !== 'offline', y = $('#box').scrollTop, same = !$('#sheet').hidden && !!$('#tlIn');
  const ans = t.answer && `<div class="panel"><p class="answer" id="tlAns"></p>${t.answer.l?.length ? dayListPlain(t.answer.l) : ''}${t.answer.more ? '<p class="small mut" style="padding-top:8px">The largest ones are shown.</p>' : ''}</div>`;
  openSheet('✨ Tell', `<form id="tlf"><textarea id="tlIn" rows="2" maxlength="600" aria-label="What happened?" placeholder="e.g. ${esc(examples()[0])}">${esc(t.text)}</textarea><div id="tlHelp"></div>
   ${t.msg ? `<p class="note" role="status">${esc(t.msg)}</p>` : ''}${ans || ''}
   ${c ? c.map(cardHtml).join('') + `${pplList().replace('"ppl"', '"tlp"')}` : t.answer ? '' : tellNote() + guide()}
   <div class="foot">${c?.length ? `<button type="button" class="b p" data-a="tlSave">${c.length > 1 ? `Save all ${c.length}` : c[0].kind === 'del' ? 'Delete' : c[0].kind === 'fix' ? 'Change it' : 'Save'}</button>` : `<button class="b p"${t.busy ? ' disabled' : ''}>${t.busy ? 'Reading…' : t.answer ? 'Look again' : 'Fill it in'}</button>`}${ai && (c ? c.every(x => x.kind === 'entry') : t.answer) ? `<button type="button" class="b" data-a="tlAsk"${t.busy ? ' disabled' : ''}>${t.busy ? 'Asking…' : '✨ Ask Claude'}</button>` : ''}</div></form>`);
  $('#box').classList.add('mine'); if (t.answer) $('#tlAns').textContent = t.answer.text; if (same) $('#box').scrollTop = y; if (!c && !t.answer) $('#tlHelp').innerHTML = helpHtml(t.text);
}
const dayListPlain = l => l.map(txRow).join('');

/* ---- reading ---- */
async function tell(text) {
  text = text.trim(); if (!text) return openTell(); if ($('#tellIn')) $('#tellIn').value = ''; TL = { text, cards: null }; const me = TL, up = topAsk(text); if (up) return topFrom(up);
  if (isAsk(text)) { const a = askLocal(text); if (a) { me.answer = a; return drawTell() } if (tellMode() === 'offline') { me.answer = { text: 'I can’t answer that from your records alone. Asking Claude is turned off in Settings.' }; return drawTell() } return askQuestion(me) }
  const l = tellRead(text); me.cards = l;
  if (tellMode() === 'claude' || (tellMode() === 'auto' && unclear(l))) return askEntries(me);
  if (S.tellSave && l.length && l.every(c => c.sure && c.kind !== 'del')) return saveTell(); drawTell();
}
async function askQuestion(me) {
  me.busy = 1; me.cards = null; me.answer = { text: 'Looking at your records…' }; drawTell(); const show = s => { if (TL === me && $('#tlAns')) $('#tlAns').textContent = s };
  let s; try { s = (await tellAnswer(me.text, ({ text }) => show(text))).text } catch (e) { s = e.code === 'unavailable' ? 'This question needs Claude, which isn’t available in this view.' : claudeErr(e) }
  me.busy = 0; if (TL !== me) return; me.answer = { text: s }; drawTell();
}
async function askEntries(me, byHand) { // the offline cards stay on screen until Claude's answer is usable
  if (me.busy) return; me.busy = 1; me.msg = 'Asking Claude to read that…'; drawTell(); let l = null, why = '', slow;
  try { l = await Promise.race([tellClaude(me.text), new Promise((_, no) => slow = setTimeout(() => no({ code: 'slow' }), 45000))]) } catch (e) { why = e.code === 'unavailable' ? 'Claude isn’t available in this view.' : e.code === 'slow' ? 'Claude took too long.' : claudeErr(e) } clearTimeout(slow);
  me.busy = 0; if (TL !== me) return;
  if (l?.length) { me.cards = l; me.msg = ''; if (!byHand && S.tellSave && l.every(c => c.sure)) return saveTell() } else me.msg = (why || 'Claude found nothing to log there.') + ' These are filled in offline.'; drawTell();
}
/* A card changed by hand is trusted for that field. */
function setCard(c, k, v) {
  const all = c.taught || []; if (c.kind === 'entry' && !['amt', 'date', 'kind'].includes(k)) c.taught = [...new Set([...all, k === 'gift' ? 'type' : k])];
  if (['amt', 'acct', 'type'].includes(k)) for (const x of ['pay', 'payN', 'mix', 'coins', 'chg', 'plus', 'tip']) delete c[x];
  if (k === 'kind') { const n = v === 'entry' ? readEntry(c.raw) : readAct(v, c.raw); for (const x in c) delete c[x]; Object.assign(c, n, { open: 1 }); return }
  if (k === 'gift') { if (v === 'loan') { c.type = 'person'; c.dir = 'out' } else { c.type = 'expense'; c.cat = v === 'gift' ? 'Gifts & giving' : 'Family support'; if (!S.cats.expense.includes(c.cat)) c.cat = ''; c.note = c.note || (v === 'gift' ? 'Gift for ' : 'Allowance to ') + c.person } c.weak = c.weak.filter(x => x !== 'kind') }
  else if (k === 'type') { const [t, d] = v.split(':'); c.type = t; if (d) c.dir = d; c.split = t === 'expense' ? c.split : []; if (S.cats[t] && !S.cats[t].includes(c.cat)) c.cat = guessCat(t, c.note) || ''; delete c.plan; c.weak = [] }
  else if (k === 'name') { c.name = v.trim(); if (c.kind === 'owe') c.people = c.name ? [people().find(p => norm(p.name) === norm(c.name))?.name || c.name] : [] }
  else if (k === 'v' || k === 'amt') { const n = calc(v), was = calc(c.amt); c[k] = n > 0 || (k === 'v' && n === 0) ? n : k === 'amt' && c.kind === 'entry' ? v : ''; if (c.split?.length && n > 0 && n !== was) { const e = Math.floor(n / (c.split.length + 1) * 100) / 100; c.split.forEach(s => s.amt = String(e)) } }
  else { if (k === 'cat' && c.kind === 'entry' && c.cat !== v) c.recat = true; c[k] = v; if (k === 'acct' && c.kind === 'entry') { const u = acct(v)?.cur || 'PHP'; if (!c.curSaid && u !== c.cur) { c.cur = u; c.rate = u === 'PHP' ? '' : rate(u) } } }
  if (c.auto && ['acct', 'to', 'person'].includes(k) && c.note === c.auto.note && (c.type === 'transfer' || c.type === 'person')) c.auto.note = c.note = (c.type === 'transfer' ? moveNote(c.acct, c.to, c.auto.k || '') : whoNote(c.person, c.dir, c.auto.said)) || '';
  c.weak = c.weak.filter(x => x !== k && x !== 'claude' && !(k === 'person' && x === 'person'));
  if (c.kind !== 'entry') { c.miss = c.miss.filter(m => !(m === k || (m === 'who' && c.people?.length) || (m === 'name' && c.name) || (m === 'new' && k === 'amt'))); if ((k === 'v' || k === 'amt') && c[k] === '' && c.kind !== 'fix') c.miss.push(k) } else check(c);
}

/* The full form for one card. Going back brings the card back, with what was changed there. */
const FORM_ONLY = ['amt2', 'fee', 'debt', 'pass', 'passA', 'from', 'asTpl', 'tplName', 'w', 'rate', 'rateEd', 'pay', 'payN', 'mix', 'coins', 'chg', 'plus', 'tip', 'bl']; // the card has no box for these, but saves them
function fullForm(i) {
  const me = TL, c = me.cards[i], drop = () => TRAIL = TRAIL.filter(x => x.key !== 'tell'); let was; drop();
  TRAIL.push({ key: 'tell', title: 'Tell', again: () => { drop(); TL = me; drawTell() }, leave: () => { if (F && was) fromForm(c, F, was) } }); TL = null;
  openForm({ ...c, src: 'tell', amt: c.amt, split: clone(c.split), ...(tellChg(c) && !c.pay ? { pay: 'b' + r2(c.paid - tellPlus(c)), plus: String(tellPlus(c) || ''), payN: calc(c.amt) + 'b' + r2(c.paid - tellPlus(c)), chg: c.chg === undefined ? String(coinPart(tellChg(c)) || '') : c.chg } : {}) }, true); pull(); was = clone(F);
}
function fromForm(c, f, was) {
  const kind = x => x.type === 'person' ? 'person:' + x.dir : x.type, diff = k => String(f[k] ?? '') !== String(was[k] ?? '');
  if (kind(f) !== kind(was)) setCard(c, 'type', kind(f)); if (diff('cur')) { c.cur = f.cur; c.curSaid = true }
  for (const k of ['amt', 'acct', 'to', 'person', 'cat', 'note', 'date']) if (diff(k)) setCard(c, k, f[k] ?? '');
  for (const k of FORM_ONLY) if (f[k] !== undefined) c[k] = f[k]; c.paid = r2(billOf(f) + plusOf(f));
  c.split = f.type === 'expense' ? clone(f.split) : []; c.labels = [...f.labels]; check(c);
}

/* ---- saving: each card returns its own undo ---- */
function saveCard(c) {
  const was = k => { const o = clone(S[k]); return () => { S[k] = o; saveS() } };
  if (c.kind === 'entry') { const nk = newNick(c), was2 = [S.nick, S.tellLearn, S.tellFix]; if (nk) { S.nick = { ...S.nick, [nk]: acct(c.nickFor || c.acct).name }; c.nick = nk; saveS() } learn(c); const f = { fee: '', chg: String(tellChg(c) ? coinPart(tellChg(c)) || '' : ''), plus: String(tellPlus(c) || ''), ...c, amt: String(c.amt), fee: String(c.fee || ''), src: 'tell', by: c.by, rate: c.rate || rate(c.cur) }, k = c.type + ':' + same(norm(words(c.raw).length ? readEntry(c.raw).note : c.note)); if (c.recat) { S.tellFix = { ...S.tellFix, [c.type + ':' + same(norm(c.note))]: c.cat, [k]: c.cat }; saveS() } const u = commit(f, null, build(f, null)); return () => { u?.(); if (c.taught?.length) { [S.nick, S.tellLearn, S.tellFix] = was2; saveS() } } }
  if (c.kind === 'balance') { const d = r2(c.v - balances()[c.acct]), a = acct(c.acct); if (Math.abs(d) < .005) return () => { }; const t = { id: uid(), type: 'adjust', dir: d > 0 ? 'in' : 'out', amt: Math.abs(d), cur: a.cur || 'PHP', php: r2(Math.abs(d) * rate(a.cur)), acct: a.id, date: today(), ts: Date.now(), note: 'Counted balance', src: 'tell', by: c.by }; putTx(t); return () => delTx(t.id) }
  if (c.kind === 'del') { const t = T.get(c.id), l = setOf(t).map(clone); delTx(l.map(x => x.id), true); return () => putTx(l) }
  if (c.kind === 'fix') { const o = clone(T.get(c.id)), n = clone(o), a = calc(c.amt), to = c.acct && acct(c.acct); if (a > 0) { n.php = r2(o.php * a / o.amt); n.amt = a; if (o.amt2) n.amt2 = r2(o.amt2 * a / o.amt); delete n.total } if (to) { n.acct = to.id } if (c.cat && S.cats[n.type]?.includes(c.cat)) n.cat = c.cat; putTx(n); return () => putTx(o) }
  if (c.kind === 'owe') { const u = was('people'), n = c.people[0], p = S.people.find(x => x.name === n); setPerson(n, { off: undefined, gone: undefined, start: r2((+p?.start || 0) + c.v * c.dir) }); return u }
  if (c.kind === 'budget') { const u = was('budgets'), b = S.budgets.find(b => b.id === c.id); b ? b.limit = c.v : S.budgets.push({ id: uid(), name: c.name, limit: c.v, period: 'month', cats: c.cats || [], label: '', from: '', until: '' }); saveS(); return u }
  if (c.kind === 'goal') { const u = was('goals'); S.goals.push({ id: uid(), name: c.name, target: c.v, acct: '', saved: 0 }); saveS(); return u }
  const u = was('plans'), p = S.plans.find(p => p.id === c.id); if (p) { const d = p.next; Object.assign(p, { amt: +c.amt, next: c.next, acct: c.acct || p.acct }); if (p.for) { p.at = dayOff(p.next, p.before); p.own = 1 } moveSync(p.id, d) } else S.plans.push({ id: uid(), name: c.name, type: c.type, amt: +c.amt, next: c.next, every: c.every, unit: c.unit, acct: c.acct, ...(c.type === 'transfer' ? { to: c.to } : c.type === 'person' ? { person: c.person, dir: c.dir } : { cat: c.cat }) }); saveS(); return u;
}
function saveTell() {
  const l = TL.cards, bad = l.findIndex(c => c.miss.length || (c.kind === 'fix' && !(calc(c.amt) > 0) && !c.acct && !c.cat));
  if (bad >= 0) { drawTell(); const e = $$('.card')[bad]; e?.scrollIntoView({ block: 'center' }); e?.querySelector('.need')?.focus(); return toast(LACK[l[bad].miss[0]] || 'Say what to change') }
  for (const c of l) if (c.kind === 'entry') try { build({ ...c, amt: String(c.amt), fee: String(c.fee || ''), chg: '', rate: c.rate || rate(c.cur) }, null) } catch (e) { return toast(e.message) } // all or nothing
  const undo = l.map(saveCard); closeSheet(); TL = null;
  const c = l[0], nk = l.find(x => x.nick); toast(nk ? `Saved. “${nk.nick}” now means ${acct(nk.nickFor || nk.acct).name}` : l.length > 1 ? `${l.length} saved` : c.kind === 'entry' ? `${c.note || c.cat || c.person || 'Transfer'} ${money(calc(c.amt), c.cur)} saved` : c.kind === 'del' ? 'Deleted' : 'Saved', () => undo.reverse().forEach(u => u()));
}

Object.assign(ACT, {
  tell: () => openTell(), tlText: d => { TL.text = d.v; TL.cards = TL.answer = null; TL.msg = ''; drawTell(); const e = $('#tlIn'); e.focus(); e.setSelectionRange(d.v.length, d.v.length) },
  tlSet: d => { setCard(TL.cards[+d.i], d.k, d.v); drawTell() }, tlSwap: d => { const c = TL.cards[+d.i], [a, b] = [c.acct, c.to]; setCard(c, 'acct', b); setCard(c, 'to', a); drawTell(); $(`#box [data-a=tlSwap][data-i="${d.i}"]`)?.focus() }, tlDrop: d => { TL.cards.splice(+d.i, 1); if (!TL.cards.length) TL.cards = null; drawTell() }, tlEdit: d => { const c = TL.cards[+d.i]; c.open = !c.open; drawTell() },
  tlForm: d => fullForm(+d.i),
  tlSave: () => { const l = TL.cards.filter(c => c.kind === 'del' && T.has(c.id)).map(c => T.get(c.id)); l.length ? sure(l.length > 1 ? `Delete these ${l.length} records?` : 'Delete this record?', l.map(t => `${t.note || t.cat || t.person || 'Transfer'}, ${money(t.amt, t.cur)}`).join('; ') + `. You can bring ${l.length > 1 ? 'them' : 'it'} back for 30 days.`, 'Yes, delete', saveTell) : saveTell() }, tlAsk: () => isAsk(TL.text) ? askQuestion(TL) : askEntries(TL, true),
});
let tlT; document.addEventListener('input', e => { if (e.target.id === 'tlIn') { TL.text = e.target.value; if (TL.cards || TL.answer) { TL.cards = TL.answer = null; TL.msg = ''; const v = TL.text, p = e.target.selectionStart; drawTell(); $('#tlIn').focus(); $('#tlIn').setSelectionRange(p, p) } clearTimeout(tlT); tlT = setTimeout(() => { if (TL && $('#tlHelp') && !TL.cards) $('#tlHelp').innerHTML = helpHtml(TL.text) }, 120) } });
document.addEventListener('change', e => { const d = e.target.dataset; if (TL?.cards && d.ti) { const c = TL.cards[+d.ti]; setCard(c, d.tk, e.target.value); if (c.kind === 'entry') c.open = 1; const id = [d.ti, d.tk]; setTimeout(() => { if (!TL?.cards) return; const next = document.activeElement?.dataset, a = document.activeElement?.dataset?.a; drawTell(); (next?.ti ? $(`[data-ti="${next.ti}"][data-tk="${next.tk}"]`) : a ? $(`#box [data-a="${a}"]`) : $(`[data-ti="${id[0]}"][data-tk="${id[1]}"]`))?.focus() }, 0) } });
document.addEventListener('keydown', e => { if (e.target.id === 'tlIn' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit() } });

/* ---- Tell in Settings ---- */
const TELL_MODES = [['auto', 'Offline first', 'Reads from your past records. Asks Claude only when it’s unsure.'], ['offline', 'Offline only', 'Never asks Claude, so it uses none of your Claude usage.'], ['claude', 'Always Claude', 'Better with unusual sentences. Slower, and uses more of your Claude usage.']];
const tellSettings = () => `<div class="panel" data-fold="set-tell"><h2>✨ Tell</h2><p class="small mut" style="margin:4px 0 14px">Type what happened, and it fills in the record.</p>
  <div class="picks" role="group" aria-label="How it fills in"${window.Phone ? ' hidden' : ''}>${TELL_MODES.map(([k, n, s]) => `<button type="button" data-a="tellMode" data-v="${k}" ${press(tellMode() === k)}><i>${icon('check')}</i><span><b>${n}</b><span class="small mut">${s}</span></span></button>`).join('')}</div>
  <label class="ck swl"><input type="checkbox" role="switch" id="tellSure"${S.tellSave ? ' checked' : ''}> <span>Save right away when it’s sure<span class="small mut">When off, you check every entry first</span></span></label>
  <h3 style="margin:16px 0 2px">Your shortcuts</h3><p class="small mut" style="margin-bottom:10px">A short word for an account, a person, a shop, a place or anything you type often. They sync to your other devices.</p>
  <div class="chips">${Object.entries(S.nick || {}).map(([k, v]) => `<button type="button" class="chip" data-a="nickEdit" data-v="${esc(k)}">${esc(k)} <small>for ${esc(v)}</small></button>`).join('')}${addBtn('Add shortcut', 'data-a="nickEdit"')}</div>
  ${knownPart()}
  ${learnedPart()}
  <details class="why" data-fold="tell-why"${window.Phone ? ' hidden' : ''}${local.get('pl2-fold')?.['tell-why'] ? ' open' : ''}><summary>What Claude gets when asked<span class="sp"></span><span class="chev">${icon('chev')}</span></summary><p class="small mut">Your sentence, account names, categories, people’s names and a short summary of your usual entries. For a question it also gets balances, budgets, upcoming payments, monthly totals and matching records.</p></details></div>`;
/* the shortcuts it has without being told: tap one to use another word instead */
const knownPart = () => `<details class="why" data-fold="tell-known"${local.get('pl2-fold')?.['tell-known'] ? ' open' : ''}><summary>Shortcuts it already knows<span class="sp"></span><span class="chev">${icon('chev')}</span></summary>
  <h3 style="margin:12px 0 2px;font-size:15px">Your accounts</h3><p class="small mut" style="margin-bottom:8px">Tap one to choose your own word for it.</p><div class="chips">${autoShort().map(([k, n]) => `<button type="button" class="chip" data-a="nickEdit" data-to="${esc(n)}">${esc(k)} <small>${esc(n)}</small></button>`).join('')}</div>
  <h3 style="margin:16px 0 8px;font-size:15px">What happened</h3><dl class="kws">${KNOWS.map(([k, n]) => `<dt>${k}</dt><dd>${n}</dd>`).join('')}</dl></details>`;
const KNOWS = [['tf', 'transfer'], ['wd', 'withdraw'], ['dep', 'deposit'], ['brrw', 'borrowed'], ['recd', 'received'], ['pd', 'paid'], ['frm', 'from'], ['w/', 'with'], ['tdy, ystd', 'today, yesterday'], ['1.5k', '1,500'], ['paid 500', 'the bill you handed over']];
/* what the corrections taught it: tap one to forget it */
const learned = () => [...Object.entries(S.tellLearn || {}).map(([k, l]) => ({ k, at: l.at, s: [l.set.type && { expense: 'money out', income: 'money in', transfer: 'between accounts', person: l.set.dir === 'in' ? 'from ' + (l.set.person || 'someone') : 'for ' + (l.set.person || 'someone') }[l.set.type], l.set.cat, acct(l.set.acct)?.name, l.set.to && 'to ' + acct(l.set.to)?.name, l.set.note && `“${l.set.note}”`].filter(Boolean).join(', ') })), ...Object.entries(S.tellFix || {}).filter(([k]) => !S.tellLearn?.[k.slice(k.indexOf(':') + 1)]?.set.cat).map(([k, v]) => ({ k: k.slice(k.indexOf(':') + 1), f: k, at: 0, s: v }))].filter(x => x.k && x.s).sort((a, b) => b.at - a.at);
const learnedPart = () => { const l = learned(); return `<details class="why" data-fold="tell-learn"${local.get('pl2-fold')?.['tell-learn'] ? ' open' : ''}><summary>What it learned from you${l.length ? ' (' + l.length + ')' : ''}<span class="sp"></span><span class="chev">${icon('chev')}</span></summary><p class="small mut" style="margin:8px 0">${l.length ? 'Tap one to forget it.' : 'Nothing yet. When you change a card before saving it, Tell remembers that for next time.'}</p>${l.slice(0, 60).map(x => `<button type="button" class="line lrn" data-a="tellForget" data-v="${esc(x.f || x.k)}" data-f="${x.f ? 1 : ''}"><span><span class="t">${esc(x.k)}</span><span class="small mut">${esc(x.s)}</span></span></button>`).join('')}</details>` };
function nickForm(k, to = '') {
  const drop = () => { const was = S.nick; S.nick = Object.fromEntries(Object.entries(was).filter(x => x[0] !== k)); saveS(); closeSheet(); toast('Shortcut removed', () => { S.nick = was; saveS() }) };
  ask(k ? 'Shortcut' : 'New shortcut', [['n', 'When I type', k, { ph: 'jb' }], ['v', 'It means', k ? S.nick[k] : to, { ph: 'Jollibee', list: 'nkL' }], ['', '', '', { html: `<datalist id="nkL">${[...live().map(a => a.name), ...names()].map(n => `<option value="${esc(n)}">`).join('')}</datalist><p class="small mut sec">Use the full name of an account or a person, or any word Tell understands, such as Jollibee or deposit.</p>` }]], f => {
    const n = f.n.trim(), v = f.v.trim(); if (!n || !v) return toast('Fill in both boxes'); if (/^[\d.,₱]+$/.test(n)) return toast('Use letters, so it isn’t read as an amount');
    S.nick = Object.fromEntries([...Object.entries(S.nick || {}).filter(x => x[0] !== k && norm(x[0]) !== norm(n)), [n, v]]); saveS(); closeSheet(); toast('Shortcut saved');
  }, k && (() => sure('Remove this shortcut?', `${k}, for ${S.nick[k]}. Your records stay as they are.`, 'Yes, remove', drop)), 'Remove');
}
Object.assign(ACT, { tellForget: d => sure('Forget this?', `Tell won’t use what it learned from “${d.f ? d.v.slice(d.v.indexOf(':') + 1) : d.v}”. Your records stay as they are.`, 'Yes, forget', () => { const was = [S.tellLearn, S.tellFix], keep = (o, no) => Object.fromEntries(Object.entries(o || {}).filter(x => !no(x[0]))); if (!d.f) S.tellLearn = keep(S.tellLearn, k => k === d.v); S.tellFix = keep(S.tellFix, k => d.f ? k === d.v : k.slice(k.indexOf(':') + 1) === d.v); saveS(); render(); toast('Forgotten', () => { [S.tellLearn, S.tellFix] = was; saveS(); render() }) }), tellMode: d => { S.tell = d.v; saveS() }, nickEdit: d => nickForm(d.v, d.to) });
