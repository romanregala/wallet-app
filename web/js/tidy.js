/* Keeping records consistent, from my own habits: the usual note on a transfer, a question before a note or category that doesn't
   match what I usually do, and Settings, Tidy up, for the records already there. Choices are kept in S.tidy: skip (rows put away on
   the page) and quiet (names it no longer asks about). */
P.tidyI = 'M4 7h10M4 12h7M4 17h5M14 15l2.500 2.500L21 13';
const tidyKey = s => norm(s).replace(/ /g, ''), headOf = s => String(s || '').trim().split(/\s+[-–]\s+/)[0]; // "Grab - Mall to Home" is Grab
const mixedUse = g => Object.keys(g.cats).length > 3 && Math.max(...Object.values(g.cats)) < .8 * g.n; // a shop that sells everything has no usual category
const byNote = () => cached('byNote', () => {
  const o = {}, add = (k, name, t) => { const g = o[k] = o[k] || { name, n: 0, cats: {}, l: [] }; g.n++; g.cats[t.cat] = (g.cats[t.cat] || 0) + 1; g.l.push(t) };
  for (const t of txs()) if (S.cats[t.type] && t.cat && t.note) { const h = tidyKey(headOf(t.note)), k = tidyKey(t.note); if (!k || !h) continue; add(t.type + '|h|' + h, headOf(t.note), t); if (k !== h) add(t.type + '|f|' + k, t.note.trim(), t) }
  return o;
});
const topCat = g => Object.entries(g.cats).sort((a, b) => b[1] - a[1])[0];
/* The category this note usually has, when it clearly has one and it isn't the one picked. `old` is the record being changed. */
function usualCat(f, old) {
  const h = tidyKey(headOf(f.note)), k = tidyKey(f.note); if (!S.cats[f.type] || !h || S.tidy?.quiet?.[f.type + '|' + h]) return null;
  for (const id of [f.type + '|f|' + k, f.type + '|h|' + h]) {
    const was = byNote()[id]; if (!was) continue; const g = { ...was, cats: { ...was.cats } }; if (old && was.l.some(t => t.id === old.id)) { g.n--; if (!--g.cats[old.cat]) delete g.cats[old.cat] }
    if (g.n < 3 || mixedUse(g)) continue; const [cat, n] = topCat(g); if (n < 3 || n < .6 * g.n) continue;
    return cat === f.cat || !S.cats[f.type].includes(cat) ? null : { cat, n, of: g.n, name: was.name, q: f.type + '|' + h };
  }
  return null;
}
/* A transfer's note that only says that money moved ("Deposit to Maya", "BPI - Maya"), so another wording means the same thing. */
const MOVED = /^(transfer|transferred|tf|from|to|top|up|topup|deposit|deposited|move|moved|send|sent|fund|funds|the|my|into|in|bank|account|sa|galing)$/;
const plainMove = (note, a, b) => { const own = new Set([a, b].flatMap(id => norm(acct(id)?.name).split(' '))); return !!norm(note) && norm(note).split(' ').every(w => MOVED.test(w) || own.has(w)) };
/* The note already in use that this one seems to be another spelling of */
function usualSpelling(f, old) {
  const typed = f.note.trim(), k = tidyKey(typed); if (k.length < 3 || S.tidy?.quiet?.['n|' + k]) return null; const digits = s => s.replace(/\D/g, '');
  if (f.type === 'transfer') { const n = plainMove(typed, f.acct, f.to) && usualMove(f.acct, f.to, old); return n && n.note !== typed ? { ...n, q: 'n|' + k } : null }
  const l = usedNotes()[f.type] || [], mine = l.find(e => e.note.trim() === typed); if (mine && mine.n > (old ? 1 : 0)) return null;
  const hit = l.filter(e => { const x = tidyKey(e.note); return e.note.trim() !== typed && e.n > (x === k ? 0 : 2) && (x === k || k.length > 4 && digits(x) === digits(k) && near(k, x)) }).sort((a, b) => b.n - a.n)[0];
  return hit ? { note: hit.note.trim(), n: hit.n, q: 'n|' + k } : null;
}
/* What I write most for money going from one account to another */
function usualMove(from, to, not) {
  const n = {}; for (const t of txs()) if (t.type === 'transfer' && t.acct === from && t.to === to && t.note && t.id !== not?.id && plainMove(t.note, from, to)) n[t.note.trim()] = (n[t.note.trim()] || 0) + 1;
  const b = Object.entries(n).sort((x, y) => y[1] - x[1])[0]; return b && b[1] > 1 ? { note: b[0], n: b[1] } : null;
}

/* ---- the usual note, filled in on a new transfer until something else is typed ---- */
function autoNote(f) {
  const inp = $('#fNote'), say = $('#nAuto'); if (!inp || !say) return;
  if (f.type === 'transfer' && !f.id && !f.noteOwn && document.activeElement !== inp && (!f.note || f.note === f.auto)) { f.auto = acct(f.to) && f.to !== f.acct ? moveNote(f.acct, f.to, '') || '' : ''; f.note = inp.value = f.auto }
  say.hidden = !(f.type === 'transfer' && f.auto && f.note === f.auto);
  const tl = f.type === 'transfer' && $('.pg1 .ptls'); if (!tl) return; let one = $('#nOne'); // on a phone the note is on the second page, so the first one says it too
  if (!one) { tl.insertAdjacentHTML('afterend', `<button type="button" id="nOne" class="nauto" data-a="padStep" data-v="2">${icon('check')}<span></span></button>`); one = $('#nOne') }
  one.hidden = !f.note.trim(); one.lastChild.textContent = 'Note: ' + f.note;
}
document.addEventListener('input', e => { if (e.target.id === 'fNote' && F) { F.noteOwn = true; const s = $('#nAuto'); if (s) s.hidden = true } });

/* ---- the question before a mismatch is saved; closing it goes back to the form ---- */
function tidyAsk(title, text, l) {
  const d = $('#sure'); d.innerHTML = `<div class="tdq"><span class="shi">${icon('warn')}</span><span><h2 id="suT">${esc(title)}</h2><p id="suP">${esc(text)}</p></span></div><div class="tdb">${l.map(([t], i) => `<button type="button" class="${i > 1 ? 'lnk' : i ? 'b' : 'b p'}"${i ? '' : ' autofocus'}>${esc(t)}</button>`).join('')}</div>`;
  d.querySelectorAll('.tdb button').forEach((b, i) => b.onclick = () => { d.close(); l[i][1]() }); d.showModal();
}
const tidyHush = (q, name) => { S.tidy = { ...S.tidy, quiet: { ...S.tidy?.quiet, [q]: name } }; saveS() };
/* True when it asked. `again` saves the form after an answer. */
function tidyCheck(f, old, again) {
  if (old && old.note === f.note.trim() && old.cat === f.cat && old.to === f.to && old.acct === f.acct) return false; f.fine = f.fine || {};
  const s = !f.fine.note && f.type !== 'adjust' && usualSpelling(f, old), done = k => () => { f.fine[k] = 1; again() };
  if (s) { const typed = f.note.trim(); tidyAsk(`Is this the same as “${s.note}”?`, `You typed “${typed}”. You wrote “${s.note}” ${s.n === 1 ? 'once' : s.n + ' times'} before.`, [['Use ' + s.note, () => { f.note = s.note; const e = $('#fNote'); if (e) e.value = s.note; done('note')() }], ['Keep ' + typed, done('note')], [`Don’t ask again for ${typed}`, () => { tidyHush(s.q, typed); done('note')() }]]); return true }
  const c = !f.from && !f.fine.cat && usualCat(f, old);
  if (c) { tidyAsk(`Save ${c.name} under ${f.cat}?`, `You usually put it under ${c.cat}: ${c.n} of ${c.of} times.`, [['Use ' + c.cat, () => { f.cat = c.cat; done('cat')() }], [`Keep ${f.cat} this time`, done('cat')], [`Don’t ask again for ${c.name}`, () => { tidyHush(c.q, c.name); done('cat')() }]]); return true }
  return false;
}

/* ---- Settings, Tidy up ---- */
const tidyRows = () => cached('tidyRows', () => {
  const out = [], o = byNote(), row = (key, kind, title, list, of) => { const m = {}; for (const t of list) (m[of(t)] = m[of(t)] || []).push(t); const opts = Object.entries(m).map(([v, l]) => ({ v, l })).sort((a, b) => b.l.length - a.l.length); if (opts.length > 1) out.push({ key, kind, title, n: list.length, opts, odd: list.length - opts[0].l.length }) };
  for (const [k, g] of Object.entries(o)) { const [type, way, id] = k.split('|'), head = way === 'h' ? g : o[type + '|h|' + tidyKey(headOf(g.l[0].note))]; if (g.n < 3 || mixedUse(g) || way === 'f' && head && !mixedUse(head)) continue; row('c|' + k, 'cat', g.name, g.l, t => t.cat) } // a mixed shop goes by its full note instead
  const same = {}, moves = {};
  for (const t of txs()) { const k = tidyKey(t.note); if (!k || t.type === 'adjust') continue; if (t.type === 'transfer' && acct(t.acct) && acct(t.to) && plainMove(t.note, t.acct, t.to)) (moves[t.acct + '>' + t.to] = moves[t.acct + '>' + t.to] || []).push(t); else (same[t.type + '|' + k] = same[t.type + '|' + k] || []).push(t) }
  for (const [k, l] of Object.entries(same)) if (l.length > 1) row('n|' + k, 'note', 'One note, different spellings', l, t => t.note.trim());
  for (const [k, l] of Object.entries(moves)) if (l.length > 1) row('m|' + k, 'note', `${acct(l[0].acct).name} to ${acct(l[0].to).name}`, l, t => t.note.trim());
  return out.sort((a, b) => b.odd - a.odd || b.n - a.n);
});
const tidyOpen = () => tidyRows().filter(r => !S.tidy?.skip?.[r.key]);
const TD = { pick: {}, done: [], n: 8 }; // chosen answers, what was changed since Wallet opened (for Undo), rows shown
const tidyPick = r => r.opts.some(o => o.v === TD.pick[r.key]) ? TD.pick[r.key] : r.opts[0].v;
function tidyPart() {
  const l = tidyOpen(), skipped = tidyRows().length - l.length, q = Object.entries(S.tidy?.quiet || {});
  const row = r => { const v = tidyPick(r); return `<div class="td"><div class="tdh"><b>${esc(r.title)}</b><small class="mut">${r.n.toLocaleString()} records</small></div><div class="tdo">${r.opts.map(o => `<button type="button" data-a="tidyPick" data-k="${esc(r.key)}" data-v="${esc(o.v)}" ${press(o.v === v)}>${r.kind === 'cat' ? catIc(o.v) : ''}<span>${esc(o.v)}</span> <i>${o.l.length}</i></button>`).join('')}</div><div class="tdg"><button type="button" class="b p" data-a="tidyUse" data-k="${esc(r.key)}">Use ${esc(v)} for all</button><button type="button" class="b" data-a="tidySkip" data-k="${esc(r.key)}">Skip</button></div></div>` };
  return `<div class="panel tdp"><div class="row"><h2>Tidy up records</h2>${hq('tidy')}</div><p class="mut" style="margin:4px 0 0">${l.length ? 'Things you saved in different ways. Pick the right one. Nothing changes until you choose.' : 'Everything matches. Wallet tells you here when the same thing is saved in different ways.'}</p>
   ${TD.done.length ? `<div class="tdd">${TD.done.map((d, i) => `<div><span class="shi">${icon('check')}</span><span>${esc(d.say)}</span><button type="button" class="b s" data-a="tidyUndo" data-i="${i}">Undo</button></div>`).join('')}</div>` : ''}
   ${l.slice(0, TD.n).map(row).join('')}${l.length > TD.n ? `<button type="button" class="b" style="width:100%;margin-top:6px" data-a="tidyMore">Show more (${l.length - TD.n})</button>` : ''}
   ${skipped ? `<button type="button" class="lnk" data-a="tidyBack">Show the ${skipped} you skipped</button>` : ''}</div>
   ${q.length ? `<div class="panel"><h2>Not asking about</h2><p class="small mut" style="margin:4px 0 10px">Tap one so Wallet asks about it again.</p><div class="chips">${q.map(([k, n]) => `<button type="button" class="chip" data-a="tidyLoud" data-k="${esc(k)}">${esc(n)}</button>`).join('')}</div></div>` : ''}`;
}
Object.assign(ACT, {
  tidyPick: d => { TD.pick[d.k] = d.v; render() }, tidyMore: () => { TD.n += 12; render() },
  tidyUse: d => {
    const r = tidyRows().find(x => x.key === d.k); if (!r) return; const v = tidyPick(r), was = r.opts.filter(o => o.v !== v).flatMap(o => o.l).map(clone);
    putTx(was.map(t => { const n = { ...clone(t), [r.kind === 'cat' ? 'cat' : 'note']: v }; if (r.kind === 'cat' && v !== 'Eating out') delete n.w; return n }));
    TD.done.unshift({ was, say: `${was.length} ${was.length === 1 ? 'record' : 'records'} ${r.kind === 'cat' ? `of ${r.title} moved to ${v}` : `now say “${v}”`}` }); render();
  },
  tidyUndo: d => { const x = TD.done.splice(+d.i, 1)[0]; if (x) { putTx(x.was.filter(t => T.has(t.id))); render() } }, // one deleted since then stays deleted
  tidySkip: d => { S.tidy = { ...S.tidy, skip: { ...S.tidy?.skip, [d.k]: 1 } }; saveS() }, tidyBack: () => { S.tidy = { ...S.tidy, skip: {} }; saveS() },
  tidyLoud: d => { const q = { ...S.tidy?.quiet }; delete q[d.k]; S.tidy = { ...S.tidy, quiet: q }; saveS() },
});
SETS.find(x => x[0] === 'Adding records')[1].push(['tidy', 'Tidy up', 'tidyI', '#1b7a4b', () => { const n = tidyOpen().length; return n ? nOf(n, 'thing') + ' saved in different ways' : 'Everything matches' }, tidyPart]);
