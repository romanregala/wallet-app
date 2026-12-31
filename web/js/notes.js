/* Suggestions under "Note" and "What for", also of a scanned receipt: notes used before, so the same thing is always written the same way. */

const usedNotes = () => cached('usedNotes', () => {
  const o = {}, lim = dstr(new Date(Date.now() - 400 * 864e5));
  for (const t of txs()) { // newest first, so the latest spelling, amount and account are the ones offered
    const k = norm(t.note || ''); if (!k || t.type === 'adjust') continue;
    const m = o[t.type] = o[t.type] || {}, e = m[k] = m[k] || { k, words: k.split(' '), note: t.note, type: t.type, cat: t.cat, amt: t.amt, cur: t.cur, acct: t.acct, to: t.to, n: 0, rank: 0, who: new Set() };
    e.n++; e.rank += t.date >= lim ? 4 : 1; if (t.person) e.who.add(t.person);
  }
  return Object.fromEntries(Object.entries(o).map(([k, m]) => [k, Object.values(m).sort((a, b) => b.rank - a.rank)]));
});
/* Every typed word must start a word of the note, in any order: "home grab" finds "Grab - Mall to Home". Notes that begin the same way come first. */
function noteIdeas(f) {
  const l = usedNotes()[f.type] || [], q = norm(f.note), ws = q.split(' ').filter(Boolean), done = !q || l.some(e => e.note === f.note.trim());
  const same = e => f.type === 'person' ? !f.person || e.who.has(f.person) : f.type === 'transfer' ? !f.to || e.to === f.to : e.cat === f.cat;
  if (done) return { q: [], list: l.filter(e => e.k !== q && same(e)).slice(0, 5) };
  const hit = l.filter(e => ws.every(w => e.words.some(x => x.startsWith(w)))), score = e => (e.k.startsWith(q) ? 2 : 0) + (same(e) ? 1 : 0);
  return { q: ws, list: hit.map((e, i) => [score(e), i, e]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 6).map(x => x[2]) };
}
const noteMark = (note, ws) => note.split(/(\s+)/).map(p => ws.some(w => norm(p).split(' ').some(x => x.startsWith(w))) ? `<b>${esc(p)}</b>` : esc(p)).join('');
const noteField = f => `<div class="nw"><label>${f.type === 'person' ? 'What for' : 'Note'}<input id="fNote" maxlength="120" value="${esc(f.note)}" placeholder="${f.type === 'transfer' ? 'Optional' : f.type === 'person' ? 'For deposit, share of dinner…' : f.cat === 'Grab & taxi' || f.cat === 'Commute' ? 'Grab - SM to home' : 'What was it?'}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="nsug" aria-autocomplete="list"></label><div id="nsug" role="listbox" aria-label="Notes you used before" hidden></div>${f.type === 'transfer' ? `<p id="nAuto" class="nauto" hidden>${icon('check')}The note you usually use for this</p>` : ''}</div>`;

const NOTE_BOX = '#fNote,#scNote', noteAria = 'role="combobox" aria-expanded="false" aria-controls="nsug" aria-autocomplete="list"', noteList = '<div id="nsug" role="listbox" aria-label="Notes you used before" hidden></div>';
let NS = { list: [], at: -1, off: false }; // off: closed by picking or Escape, until the next key
function noteSync(scroll) {
  const box = $('#nsug'), inp = $(NOTE_BOX); if (!box || !F) return;
  const on = document.activeElement === inp && !NS.off, r = on ? noteIdeas(F) : { q: [], list: [] };
  NS.list = r.list; if (NS.at >= r.list.length) NS.at = -1;
  box.hidden = !r.list.length; inp.setAttribute('aria-expanded', !box.hidden);
  NS.at >= 0 ? inp.setAttribute('aria-activedescendant', 'ns' + NS.at) : inp.removeAttribute('aria-activedescendant');
  box.innerHTML = r.list.length ? `<span class="lb">${r.q.length ? 'You wrote before' : 'You often write'}</span>` + r.list.map((e, i) => `<div class="nso" role="option" id="ns${i}" data-i="${i}" aria-selected="${i === NS.at}">${tplIc(e)}<span><span class="t">${noteMark(e.note, r.q)}</span><span class="small mut">${e.n === 1 ? 'Once' : e.n + ' times'}${e.type === 'transfer' ? acct(e.to) ? ', to ' + esc(acct(e.to).name) : '' : ', last ' + esc(money(e.amt, e.cur))}</span></span></div>`).join('') : '';
  if (scroll && !box.hidden) { const b = $('#box'), foot = b.querySelector('.foot')?.offsetHeight || 0, over = box.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom + foot + 12; if (over > 0) b.scrollTop += Math.min(over, inp.getBoundingClientRect().top - b.getBoundingClientRect().top - 90) }
}
function notePick(i) {
  const e = NS.list[i], inp = $(NOTE_BOX); if (!e) return; NS = { list: [], at: -1, off: true };
  const again = () => { const x = $(NOTE_BOX); if (!x) return; NS.keep = true; x.focus({ preventScroll: true }); NS.keep = false; x.setSelectionRange(x.value.length, x.value.length); noteSync() }; // the keyboard stays, to change a part of it
  if (inp.id === 'scNote') { ACT.scanNote(e); return again() }
  inp.value = e.note;
  if (S.cats[F.type]) { ACT.usual({ v: e.note }); return again() }
  pull(); F.note = e.note; if (F.type === 'transfer' && !F.id && !F.to && acct(e.to) && !acct(e.to).archived) { F.to = e.to; if (!F.keepA && acct(e.acct) && !acct(e.acct).archived) F.acct = e.acct } drawForm(); again();
}
document.addEventListener('focusin', e => { if (e.target.matches?.(NOTE_BOX) && !NS.keep) { NS.off = false; NS.at = -1; noteSync(true) } });
document.addEventListener('focusout', e => { if (e.target.matches?.(NOTE_BOX)) setTimeout(noteSync, 0) });
document.addEventListener('pointerdown', e => { if (e.target.closest?.('#nsug') && e.pointerType === 'mouse') e.preventDefault() }); // the box keeps its cursor
document.addEventListener('mousedown', e => { if (e.target.closest?.('#nsug')) e.preventDefault() });
document.addEventListener('click', e => { const o = e.target.closest?.('.nso'); if (o) notePick(+o.dataset.i) });
document.addEventListener('input', e => { if (e.target.matches?.(NOTE_BOX)) { NS.off = false; NS.at = -1; noteSync(true) } });
document.addEventListener('keydown', e => {
  if (!e.target.matches?.(NOTE_BOX) || $('#nsug').hidden) return;
  const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, n = NS.list.length;
  if (d) { e.preventDefault(); NS.at = NS.at < 0 ? (d > 0 ? 0 : n - 1) : (NS.at + d + n) % n; noteSync() }
  else if (e.key === 'Enter' && NS.at >= 0) { e.preventDefault(); notePick(NS.at) }
  else if (e.key === 'Escape') { e.stopPropagation(); NS.off = true; noteSync() }
}, true);
