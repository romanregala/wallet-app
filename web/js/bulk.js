/* Records: select many and change one thing on all of them. Select, or holding a record, starts it. A bar at the bottom says how many
   are selected and holds the changes. Every change is shown before it is saved, and Undo stays on the page until the next one. */
P.penI = 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3';
let RS = null, RU = null; // RS: the selected ids, or null when not selecting. RU: { say, undo } for the last change
const bulkOn = () => tab === 'records' && RS, bulkL = () => [...(RS || [])].map(id => T.get(id)).filter(Boolean), nRec = n => `${n.toLocaleString()} ${n === 1 ? 'record' : 'records'}`;
const bulkStart = id => { RS = new Set(id ? [id] : []); V.fl = false; render() }, bulkEnd = () => { RS = null; render() };
const bulkSum = l => { const s = { out: 0, in: 0, moved: 0 }; for (const t of l) s[t.type === 'transfer' ? 'moved' : t.type === 'income' || t.dir === 'in' ? 'in' : 'out'] += t.php; return Object.entries(s).filter(x => x[1]).map(([k, v]) => `${money(v)} ${k}`).join(', ') };
const bulkName = t => t.note || t.cat || t.person || (t.type === 'transfer' ? 'Transfer' : 'Adjustment');

/* ---- the page ---- */
const recsWas = VIEW.recs, recordsWas = VIEW.records;
VIEW.records = function () { return recordsWas.call(this).replace(/(<input id="vq"[^>]*>)/, (_, x) => `${x}${RS ? '<button type="button" class="b" data-a="bulkEnd">Done</button>' : `<button type="button" class="b dotb" data-a="bulkStart" aria-label="Select records">${icon('check')}</button>`}`).replace('<section id="perP"', x => (RS ? '<div id="bulkF" class="chips scrollx"></div>' : '') + x) };
/* On a phone the date panel makes room for the bar, so its choices are two buttons above the list instead */
const bulkFilt = () => `<button type="button" class="chip" data-a="perPick" aria-haspopup="dialog" ${press(!!V.per)}>${icon('cal')}${esc(perName(V.per))}<span class="chev">${icon('chev')}</span></button><button type="button" class="chip" data-a="bulkMore" aria-expanded="${V.fl}" ${press(perMore() > 0)}>${icon('tune')}${perMore() ? `${perMore()} more filter${perMore() > 1 ? 's' : ''}` : 'More filters'}<span class="chev">${icon('chev')}</span></button>`;
VIEW.recs = function () {
  let h = recsWas.call(this); const undo = RU ? `<div class="tdd"><div><span class="shi">${icon('check')}</span><span>${esc(RU.say)}</span><button type="button" class="b s" data-a="bulkUndo">Undo</button><button type="button" class="b s bux" data-a="bulkOk" aria-label="Close">×</button></div></div>` : '';
  if (RS) h = h.replace(/<button class="tx" data-a="edit" data-id="([^"]*)">/g, (_, id) => `<button class="tx pickr" data-a="bulkTap" data-id="${id}" ${press(RS.has(id))}><span class="ckk">${icon('check')}</span>`);
  if (typeof bulkBar === 'function') setTimeout(bulkBar); return undo + h;
};
function bulkBar() {
  let b = $('#bulkB'); if (!bulkOn()) { RS = null; b?.remove(); document.body.classList.remove('bulk'); return }
  if (!b) { b = Object.assign(document.createElement('div'), { id: 'bulkB' }); b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Change the selected records'); document.body.append(b) } document.body.classList.add('bulk');
  const shown = filtered(), l = shown.filter(t => RS.has(t.id)), all = shown.length > 0 && l.length === shown.length; RS = new Set(l.map(t => t.id)); // only what the filters show stays selected, so nothing out of sight is changed
  if ($('#bulkF')) $('#bulkF').innerHTML = bulkFilt(); const act = (k, i, t, c) => `<button type="button" data-a="bulkDo" data-v="${k}" style="--c:${c}"${l.length ? '' : ' aria-disabled="true"'}><i>${icon(i)}</i>${t}</button>`;
  b.innerHTML = `<div class="bkh"><span aria-live="polite"><b>${l.length ? l.length.toLocaleString() + ' selected' : 'Tap records to select'}</b>${l.length ? `<small>${esc(bulkSum(l))}</small>` : ''}</span>${shown.length ? `<button type="button" class="lnk" data-a="bulkAll">${all ? 'Clear' : 'Select all ' + shown.length.toLocaleString()}</button>` : ''}${hq('bulk')}</div><div class="bka">${act('cat', 'pie', 'Category', '#a8481f')}${act('label', 'tagS', 'Label', '#0a6a8a')}${act('note', 'penI', 'Note', '#7a3f9d')}${act('acct', 'bank', 'Account', '#0b57d0')}${act('del', 'bin', 'Delete', '#c5221f')}</div>`;
}

/* ---- the popup: choose, then check ---- */
const bulkX = '<button type="button" class="b x" data-x="1" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
function bulkPop(title, html, on, wide) {
  const d = $('#cal'); d.classList.toggle('accts', !!wide); d.innerHTML = `<div class="shh"><h2 id="calT">${esc(title)}</h2>${bulkX}</div>${html}`;
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.x) return d.close(); if (b) on(b.dataset, b) };
  d.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); d.querySelector('[data-ok]')?.click() } };
  d.onclose = () => { d.onclose = d.onclick = d.onkeydown = null; d.classList.remove('accts') }; if (!d.open) d.showModal(); d.scrollTop = 0;
}
/* list: [record, the record after the change, what it said, what it will say]; left: why some stay as they are */
function bulkCheck({ list, only, left = [], more = '', say, before }) {
  const n = list.length, note = left.filter(x => x[0]).map(([k, w]) => `${nRec(k)} not changed: ${w}`).join('. ');
  if (!n) return bulkPop('Nothing to change', `<p class="mut">${esc(note || 'The selected records already say that')}.</p><button type="button" class="b p" style="width:100%" data-x="1">OK</button>`, () => { });
  bulkPop(`Change ${nRec(n)}?`, `<p class="mut bkn">Only the ${only} changes. Everything else stays.</p>${more}<div class="bkv">${list.slice(0, 5).map(([t, , a, b]) => `<div><span>${esc(bulkName(t))}, ${esc(fdate(t.date, { month: 'short', day: 'numeric' }))}</span><span><s>${esc(a || 'None')}</s> <b>${esc(b || 'None')}</b></span></div>`).join('')}${n > 5 ? `<div class="mut">and ${(n - 5).toLocaleString()} more</div>` : ''}</div>${note ? `<p class="mut bkn">${esc(note)}.</p>` : ''}<div class="tdb"><button type="button" class="b p" data-ok="1">Change ${nRec(n)}</button><button type="button" class="b" data-x="1">Go back</button></div>`, d => {
    if (!d.ok) return; $('#cal').close(); before?.(); const was = list.map(x => clone(x[0])); putTx(list.map(x => x[1])); bulkDone(say(n), () => putTx(was.filter(t => T.has(t.id)))); // one deleted since then stays deleted
  });
}
const bulkDone = (say, undo) => { RU = { say, undo }; RS = null; render(); scrollTo(0, 0) };
const same3 = (l, f) => l.filter(f).length;

function bulkCat(l) {
  const kinds = ['expense', 'income'].filter(k => l.some(t => t.type === k)); if (!kinds.length) return bulkCheck({ list: [], left: [[l.length, 'only expenses and income have a category']] });
  bulkPop('Which category?', kinds.map(k => `${kinds.length > 1 ? `<span class="lb">${k === 'expense' ? 'For the expenses' : 'For the income'}</span>` : ''}<div class="cats">${topCats(k).map(c => `<button type="button" class="cat" data-v="${esc(c)}" data-k="${k}">${catIc(c)}${esc(c)}</button>`).join('')}</div>`).join(''), d => {
    const mine = l.filter(t => t.type === d.k), go = mine.filter(t => t.cat !== d.v);
    bulkCheck({ only: 'category', list: go.map(t => { const n = { ...clone(t), cat: d.v }; if (d.v !== 'Eating out') delete n.w; return [t, n, t.cat, d.v] }), left: [[mine.length - go.length, `already under ${d.v}`], [l.length - mine.length, `not ${d.k === 'expense' ? 'an expense' : 'income'}`]], say: n => `${nRec(n)} moved to ${d.v}` });
  });
}
function bulkLabel(l) {
  let add = true; const has = [...new Set(l.flatMap(t => t.labels || []))].sort();
  const chip = n => `<button type="button" class="chip lab" ${labCss(n)} data-l="${esc(n)}">${esc(n)}</button>`, names = off => S.labels.filter(x => !!x.off === off).map(x => x.name);
  const draw = () => bulkPop(`Label for ${nRec(l.length)}`, `<div class="seg"><button type="button" data-w="1" ${press(add)}>Add</button><button type="button" data-w="0" ${press(!add)}>Take off</button></div>${add ? `<div class="chips sec">${names(false).map(chip).join('')}</div>${names(true).length ? `<span class="lb">Past</span><div class="chips sec">${names(true).map(chip).join('')}</div>` : ''}<span class="lb">New label</span><div class="row newl"><input id="bkL" maxlength="40" autocomplete="off" placeholder="Japan 2027" aria-label="New label name"><button type="button" class="b" data-ok="1">Add</button></div>` : has.length ? `<div class="chips sec">${has.map(chip).join('')}</div>` : '<p class="mut">The selected records have no labels.</p>'}`, d => {
    if (d.w) { add = d.w === '1'; return draw() } let n = d.l; if (d.ok) { const v = $('#bkL').value.trim(); if (!v) return $('#bkL').focus(); n = S.labels.find(x => norm(x.name) === norm(v))?.name || v } if (!n) return;
    const go = l.filter(t => !!t.labels?.includes(n) !== add), now = t => add ? [...(t.labels || []), n] : t.labels.filter(x => x !== n);
    bulkCheck({ only: 'label', list: go.map(t => { const x = { ...clone(t), labels: now(t) }; if (!x.labels.length) delete x.labels; return [t, x, (t.labels || []).join(', '), now(t).join(', ')] }), left: [[l.length - go.length, add ? 'already has it' : 'doesn’t have it']], say: k => add ? `${n} added to ${nRec(k)}` : `${n} taken off ${nRec(k)}`, before: () => { if (add && !S.labels.some(x => x.name === n)) { delete S.labelAlias[n]; S.labels.push({ name: n, color: freshColor() }); saveS() } } });
  }); draw();
}
function bulkNote(l) {
  let whole = true, typed = '';
  const often = Object.entries(l.reduce((o, t) => { const k = (t.note || '').trim(); if (k) o[k] = (o[k] || 0) + 1; return o }, {})).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const draw = () => { bulkPop(`Note for ${nRec(l.length)}`, `<div class="seg"><button type="button" data-w="1" ${press(whole)}>Replace it</button><button type="button" data-w="0" ${press(!whole)}>Add to the end</button></div><label>${whole ? 'New note' : 'Words to add'}<input id="bkN" maxlength="120" autocomplete="off" value="${esc(typed)}" placeholder="${whole ? 'E-load' : 'for Mom'}"></label>${whole && often.length > 1 ? `<span class="lb">Notes they have now</span><div class="chips sec">${often.map(n => `<button type="button" class="chip" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}<button type="button" class="b p" style="width:100%" data-ok="1">Next</button>`, d => {
    typed = $('#bkN').value; if (d.w) { whole = d.w === '1'; return draw() } if (d.n) { typed = d.n; return draw() } if (!d.ok) return; const v = typed.trim(); if (!v) return $('#bkN').focus();
    const now = t => whole ? v : [(t.note || '').trim(), v].filter(Boolean).join(' '), go = l.filter(t => (t.note || '') !== now(t));
    bulkCheck({ only: 'note', list: go.map(t => [t, { ...clone(t), note: now(t) }, t.note, now(t)]), left: [[l.length - go.length, 'already says that']], say: n => whole ? `${nRec(n)} now say “${v}”` : `“${v}” added to ${nRec(n)}` });
  }) }; draw();
}
function bulkAcct(l) {
  bulkPop('Which account?', `<div class="mts">${ordered().map(a => acctBox(a, true, false, `data-v="${esc(a.id)}"`)).join('')}</div>`, d => {
    if (!d.v) return; const to = acct(d.v), cur = a => a?.cur || 'PHP', fit = l.filter(t => t.type !== 'transfer' && t.type !== 'adjust'), go = fit.filter(t => t.acct !== to.id && acct(t.acct) && cur(acct(t.acct)) === cur(to)), at = {};
    for (const t of go) { const v = ((t.cur || 'PHP') === cur(to) ? t.amt : t.php / rate(to.cur)) * (t.type === 'income' || t.type === 'person' && t.dir === 'in' ? 1 : -1); at[t.acct] = (at[t.acct] || 0) - v; at[to.id] = (at[to.id] || 0) + v }
    const own = same3(fit, t => t.acct === to.id), row = a => { const b = balances()[a.id], x = r2(b + at[a.id]); return `<div><span>${esc(a.name)}</span><span><s>${money(b, a.cur)}</s> <b>${money(x, a.cur)}</b></span></div>` };
    bulkCheck({ only: 'account', more: go.length ? `<span class="lb">Your balances after this</span><div class="bkv">${[to, ...Object.keys(at).filter(k => k !== to.id).map(acct)].map(row).join('')}</div><span class="lb">The records</span>` : '', list: go.map(t => [t, { ...clone(t), acct: to.id }, acct(t.acct).name, to.name]), left: [[own, `already in ${to.name}`], [l.length - fit.length, 'transfers and adjustments are changed one at a time'], [fit.length - own - go.length, 'its account uses another currency or is gone']], say: n => `${nRec(n)} moved to ${to.name}` });
  }, true);
}
function bulkDel(l) {
  const ids = new Set(l.map(t => t.id)), g = new Set(l.filter(t => !t.rb).map(t => t.g).filter(Boolean)), all = [...l, ...[...T.values()].filter(t => t.g && g.has(t.g) && !ids.has(t.id))], x = all.length - l.length;
  sure(`Delete ${nRec(l.length)}?`, `${bulkSum(l)}. Your balances change too.${x ? ` ${nRec(x)} linked to them will also be deleted.` : ''} You can bring ${all.length > 1 ? 'them' : 'it'} back for 30 days.`, 'Yes, delete', () => { const raw = all.map(clone); delTx(all.map(t => t.id), true); bulkDone(`${nRec(raw.length)} deleted`, () => putTx(raw)) });
}
Object.assign(ACT, {
  bulkStart: () => bulkStart(), bulkEnd, bulkOk: () => { RU = null; $('#recs').innerHTML = VIEW.recs() }, bulkUndo: () => { const u = RU; RU = null; u?.undo(); render(); toast('Put back as before') },
  bulkTap: (d, b) => { if (!RS) return; RS.has(d.id) ? RS.delete(d.id) : RS.add(d.id); b.setAttribute('aria-pressed', RS.has(d.id)); bulkBar() },
  bulkMore: () => { ACT.filt(); bulkBar() },
  bulkAll: () => { const l = filtered(); if (l.every(t => RS.has(t.id))) RS.clear(); else for (const t of l) RS.add(t.id); $('#recs').innerHTML = VIEW.recs() },
  bulkDo: d => { const l = bulkL(); if (!l.length) return toast('Tap the records to change first'); ({ cat: bulkCat, label: bulkLabel, note: bulkNote, acct: bulkAcct, del: bulkDel })[d.v](l) },
});

/* ---- holding a record starts selecting ---- */
let RH = null; const rhOff = () => { if (RH) { clearTimeout(RH.t); RH = null } };
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('#recs .tx[data-a=edit]'); rhOff(); if (!el || RS || !e.isPrimary || e.button) return; const id = el.dataset.id;
  RH = { x: e.clientX, y: e.clientY, t: setTimeout(() => { if (SW?.on) return rhOff(); RH.done = true; SW = null; try { navigator.vibrate?.(15) } catch (x) { } bulkStart(id) }, HOLD_MS) };
});
document.addEventListener('pointermove', e => { if (RH && !RH.done && Math.hypot(e.clientX - RH.x, e.clientY - RH.y) > 10) rhOff() });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { if (RH?.done) noTap(); rhOff() });
document.addEventListener('contextmenu', e => { if (e.pointerType !== 'mouse' && e.target.closest?.('#recs .tx')) e.preventDefault() });
