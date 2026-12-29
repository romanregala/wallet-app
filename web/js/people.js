/* People: a picker with faces, used wherever a name is asked, and the page in Debts to add, rename, hide or remove them.
   "Your people" are the ones kept, used in a new record, or with an open debt. Names from the imported history only show when searched, until they're kept. */
const pplLast = p => { const t = txs().find(t => t.person === p.name); return t ? t.date : p.last };
const pplSay = p => Math.abs(p.bal) > .5 ? (p.bal > 0 ? 'Owes you ' + money(p.bal) : `${p.rest < -.5 ? 'You’re holding' : 'You owe'} ${money(-p.bal)}`) : pplLast(p) ? `Settled, last in ${fdate(pplLast(p), { month: 'short', year: 'numeric' })}` : 'Nothing open';
const myPeople = () => circle().sort((a, b) => (pplLast(b) || '').localeCompare(pplLast(a) || '') || a.name.localeCompare(b.name));
const oldPeople = () => people().filter(p => !p.off && !p.kept && !p.nw).sort((a, b) => (b.last || '').localeCompare(a.last || ''));
const pplList = () => `<datalist id="ppl">${(myPeople().length ? myPeople().map(p => p.name) : names()).map(n => `<option>${esc(n)}</option>`).join('')}</datalist>`;
const keepPerson = n => { const p = people().find(x => x.name === n); if (!p || p.off || !p.kept) setPerson(n, { off: undefined, gone: undefined }) };

/* who: the names chosen so far, changed in place. one: a tap chooses that person and closes. */
function namePick(title, who, then, one) {
  const d = $('#cal'), same = n => who.findIndex(x => norm(x) === norm(n)); let q = '', edit = false;
  const real = n => people().find(p => norm(p.name) === norm(n))?.name || n.trim();
  const flip = n => { n = real(n); if (!n) return; const i = same(n); if (one) { who.splice(0, who.length, n); keepPerson(n); return d.close() } if (i >= 0) who.splice(i, 1); else { who.push(n); keepPerson(n) } q = ''; const e = d.querySelector('#npQ'); e.value = ''; draw() };
  const row = p => `<button type="button" class="npr" data-n="${esc(p.name)}" ${press(same(p.name) >= 0)}>${face(p.name)}<span><b>${esc(p.name)}</b><small>${p.last ? 'Last in ' + fdate(pplLast(p), { month: 'short', year: 'numeric' }) : 'In your list'}</small></span><i>${same(p.name) >= 0 ? 'Added' : one ? 'Choose' : 'Add'}</i></button>`;
  const draw = () => {
    const k = norm(q), my = myPeople(), hit = p => (' ' + norm(p.name)).includes(' ' + k) || k.length > 2 && norm(p.name).includes(k); let h = '';
    if (!k) {
      const l = [...who.filter(n => !my.some(p => p.name === n)).map(n => ({ name: n })), ...my], top = l.filter((p, i) => i < 12 || same(p.name) >= 0);
      h = top.length ? `<span class="lb">Your people</span><div class="npg">${top.map(p => `<button type="button" data-n="${esc(p.name)}" ${press(same(p.name) >= 0)}>${face(p.name)}<span>${esc(p.name)}</span></button>`).join('')}</div>` : '<p class="small mut">Type a name to add someone. They’ll show here next time.</p>';
      h += l.length > top.length ? `<p class="small mut">Type a name to see the other ${l.length - top.length}.</p>` : '';
      if ($('#spF')) h += '<button type="button" class="lnk" data-edit="1">Edit your people</button>';
    } else {
      const a = my.filter(hit), b = oldPeople().filter(hit), off = people().filter(p => p.off && norm(p.name) === k), all = [...a, ...b, ...off];
      h = (a.length ? `<span class="lb">Your people</span>${a.slice(0, 6).map(row).join('')}` : '') + (b.length + off.length ? `<span class="lb" style="margin-top:14px">From your old records</span>${[...b, ...off].slice(0, 6).map(row).join('')}` : '') + (all.some(p => norm(p.name) === k) ? '' : `<button type="button" class="npr" data-n="${esc(q.trim())}"><i class="pfa new">+</i><span><b>Add “${esc(q.trim())}” as someone new</b></span></button>`);
    }
    d.querySelector('#npL').innerHTML = h; const b = d.querySelector('[data-ok]'); if (b) b.textContent = who.length ? `Done, ${who.length} chosen` : 'Done';
  };
  d.innerHTML = `<div class="shh"><h2 id="calT">${esc(title)}</h2>${xBtn}</div><form><input id="npQ" type="search" maxlength="40" autocomplete="off" placeholder="Find or add a name" aria-label="Find or add a name"></form><div id="npL"></div>${one ? '' : '<div class="foot"><button type="button" class="b p" data-ok="1">Done</button></div>'}`;
  draw(); const e = d.querySelector('#npQ'); e.oninput = () => { q = e.value; draw() };
  d.querySelector('form').onsubmit = x => { x.preventDefault(); x.stopPropagation(); if (norm(q) && (one || same(real(q)) < 0)) flip(q) };
  d.onclick = x => { x.stopPropagation(); const b = x.target.closest('button'); if (x.target === d || b?.dataset.a) return d.close(); if (!b) return; if (b.dataset.ok) { if (norm(q) && same(real(q)) < 0) flip(q); return d.close() } if (b.dataset.edit) { edit = true; return d.close() } if (b.dataset.n) flip(b.dataset.n) };
  d.onclose = () => { d.onclose = d.onclick = null; d.classList.remove('npd'); then(); if (edit) peopleSheet() }; d.classList.add('npd'); d.showModal(); e.blur();
}

/* the page */
const pplRow = (p, end) => `<div class="npr">${face(p.name)}<button type="button" class="spn" data-a="person" data-id="${esc(p.name)}"><b>${esc(p.name)}</b><small>${esc(p.kept || p.nw || p.off ? pplSay(p) : p.last ? 'Last in ' + fdate(p.last, { month: 'short', year: 'numeric' }) : 'No date')}</small></button>${end}</div>`;
let pplAll = false;
function peopleSheet() {
  const my = myPeople().sort((a, b) => (Math.abs(b.bal) > .5) - (Math.abs(a.bal) > .5)), old = oldPeople(), hid = people().filter(p => p.off && !p.gone), show = pplAll ? old : old.slice(0, 8), y = $('#shT')?.textContent === 'People' ? $('#box').scrollTop : 0, at = p => `data-v="${esc(p.name)}"`;
  openSheet('People', `<div class="panel" style="margin-top:0"><h2>Your people${hq('people')}</h2>${my.map(p => pplRow(p, `<button type="button" class="npm" data-a="pplMore" ${at(p)} aria-label="Change ${esc(p.name)}">⋯</button>`)).join('') || '<p class="small mut">Nobody yet. Add someone, or keep a name from your old records.</p>'}<button type="button" class="b splw" style="margin-top:10px" data-a="pplAdd">Add someone</button></div>
   ${old.length ? `<div class="panel"><h2 id="pplOld">From your old records <span class="mut small">${old.length} left</span>${pplAll && old.length > 8 ? '<button type="button" class="lnk pplf" data-a="pplAll">Show fewer</button>' : ''}</h2><p class="small mut">Keep the people you still see. Hide old contacts, and names that are really places. Their records stay as they are.</p>${show.map(p => pplRow(p, `<span class="npk"><button type="button" class="on" data-a="pplKeep" ${at(p)} aria-label="Keep ${esc(p.name)}">Keep</button><button type="button" data-a="pplHide" ${at(p)} aria-label="Hide ${esc(p.name)}">Hide</button></span>`)).join('')}${old.length > 8 ? `<button type="button" class="b s pplx" data-a="pplAll" aria-expanded="${pplAll}">${pplAll ? 'Show fewer' : `Show the other ${old.length - show.length}`}<span class="chev">${icon('chev')}</span></button>` : ''}${old.length > 1 ? `<button type="button" class="b splw" style="margin-top:10px" data-a="pplHideAll">Hide all ${old.length}</button>` : ''}</div>` : ''}
   ${hid.length ? `<details class="panel" data-fold="ppl-hid"><summary><h2>Hidden</h2><span class="mut small">${hid.length}</span><span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${hid.map(p => pplRow(p, `<span class="npk"><button type="button" data-a="pplKeep" ${at(p)} aria-label="Show ${esc(p.name)} again">Show</button></span>`)).join('')}</details>` : ''}`, 'people', peopleSheet);
  $('#box').scrollTop = y;
}
/* a change to the list, with a way back */
function pplDo(go, msg) { const was = clone(S.people); go(); saveS(); peopleSheet(); toast(msg, () => { S.people = was; saveS(); if ($('#shT')?.textContent === 'People') peopleSheet() }) }
/* A new name goes everywhere the old one is. A name that is already there joins the two people. */
function renamePerson(a, b) {
  const was = clone({ people: S.people, debts: S.debts, bills: S.bills, plans: S.plans, templates: S.templates, labels: S.labels, nick: S.nick }), sw = x => x === a ? b : x, one = l => [...new Set(l.map(sw))], key = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [sw(k), v]));
  const old = txs().filter(t => t.person === a || t.from === a || t.split?.some?.(x => x.who === a)).map(clone);
  const P = S.people.find(x => x.name === a), Q = S.people.find(x => x.name === b); if (P && Q) { if (P.start != null || Q.start != null) Q.start = r2((+P.start || 0) + (+Q.start || 0)); delete Q.off; delete Q.gone; S.people = S.people.filter(x => x !== P) } else if (P) P.name = b; else if (Q) { delete Q.off; delete Q.gone } else S.people.push({ name: b });
  for (const d of S.debts || []) d.person = sw(d.person); for (const l of [S.plans, S.templates]) for (const x of l || []) { if (x.person === a) x.person = b; if (x.from === a) x.from = b }
  for (const x of S.bills || []) { if (x.payer) x.payer = sw(x.payer); if (x.who) x.who = one(x.who); for (const i of x.items || []) if (i.w) i.w = one(i.w); for (const k of ['own', 'paid']) if (x[k]) x[k] = key(x[k]) }
  for (const l of S.labels) if (l.who) l.who = one(l.who); for (const k in S.nick || {}) S.nick[k] = sw(S.nick[k]);
  if (old.length) putTx(old.map(t => ({ ...clone(t), ...(t.person === a ? { person: b } : {}), ...(t.from === a ? { from: b } : {}), ...(t.split ? { split: t.split.map(x => ({ ...x, who: sw(x.who) })) } : {}) }))); saveS();
  return () => { Object.assign(S, was); if (old.length) putTx(old); saveS() };
}
function pplRename(a) {
  ask('Change the name', [['n', 'Name', a]], v => {
    const n = (v.n || '').trim().slice(0, 40); if (!n) return toast('Type a name'); if (n === a) return peopleSheet();
    const same = people().find(p => p.name !== a && norm(p.name) === norm(n)), b = same?.name || n, go = () => { const undo = renamePerson(a, b); peopleSheet(); toast(same ? `${a} is now part of ${b}` : `${a} is now ${b}`, () => { undo(); if ($('#shT')?.textContent === 'People') peopleSheet() }) };
    if (!same) return go();
    if (S.bills.some(x => (x.who || []).includes(a) && x.who.includes(b))) return toast(`${a} and ${b} are both on the same bill, so they can’t be joined`);
    sure(`Join ${a} with ${b}?`, `You already have ${b}. All records, debts and bills of ${a} move to ${b}.`, 'Yes, join them', go, 'Not now'); return false;
  });
}
function pplMore(n) {
  const d = $('#cal'), p = people().find(x => x.name === n) || { bal: 0 }, open = Math.abs(p.bal) > .5 || debts().some(x => x.open && x.person === n), line = (k, i, t, s) => `<button type="button" class="line" data-k="${k}"><span class="ic" style="--c:${k === 'drop' ? '#b3261e' : '#5a4fcf'}">${i ? icon(i) : '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'}</span><span><span class="t">${t}</span><span class="small mut">${s}</span></span></button>`;
  d.innerHTML = `<div class="shh"><h2 id="calT">${esc(n)}</h2>${xBtn}</div>${line('name', 'pen', 'Change the name', 'Everywhere, also in past records')}${open ? '<p class="small mut sec">You can hide or remove them once everything between you is settled.</p>' : line('hide', 'box', 'Hide', 'Out of the way, and easy to bring back') + line('drop', '', 'Remove', 'Off your list. Past records stay')}`;
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); const k = b?.dataset.k; if (!k) return; d.close(); if (k === 'name') pplRename(n); else if (k === 'hide') ACT.pplHide({ v: n }); else sure('Remove this person?', `${n} leaves your list and is no longer suggested. Past records stay as they are.`, 'Yes, remove', () => pplDo(() => setPerson(n, { off: true, gone: true, start: undefined }), `${n} removed`)) };
  d.onclose = () => { d.onclose = d.onclick = null }; d.showModal();
}
Object.assign(ACT, {
  people: () => { pplAll = false; peopleSheet() }, pplMore: d => pplMore(d.v), pplAll: () => { pplAll = !pplAll; peopleSheet(); if (!pplAll) $('#pplOld').scrollIntoView({ block: 'nearest' }) },
  pplAdd: () => { const l = []; namePick('Add someone', l, () => { if (l.length) { peopleSheet(); toast(`${l[0]} is on your list`) } }, true) },
  pplKeep: d => pplDo(() => setPerson(d.v, { off: undefined, gone: undefined }), `${d.v} is on your list`), pplHide: d => pplDo(() => setPerson(d.v, { off: true }), `${d.v} is hidden`),
  pplHideAll: () => { const l = oldPeople(); sure(`Hide all ${l.length}?`, 'They’re no longer suggested, and move to Hidden. Their records stay as they are, and you can show anyone again.', 'Yes, hide them', () => pplDo(() => { for (const p of l) S.people.push({ name: p.name, off: true }) }, `${l.length} names hidden`)) },
});
