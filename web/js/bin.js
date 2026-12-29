/* Recently deleted, in Settings. A record I delete stays where it was stored, as {id, del: true, at: when, was: the record}, so it
   syncs like any other change and can come back for 30 days. Undoing something just added doesn't put it here (delTx without `keep`). */
const BIN_DAYS = 30, BIN_SHOW = 30; let binN = BIN_SHOW;
const binLeft = at => Math.max(0, BIN_DAYS - Math.floor((Date.now() - at) / 864e5));
/* Newest first. Records linked to each other are one row, and rows deleted in one go share `at`. */
const binRows = () => {
  const o = new Map(); for (const x of over.values()) if (x.del && x.was && binLeft(x.at) > 0) { const k = x.at + '|' + (!x.was.rb && x.was.g || x.id); o.get(k)?.l.push(x) || o.set(k, { k, at: x.at, l: [x] }) }
  for (const r of o.values()) r.l.sort((a, b) => (a.was.rb || 0) - (b.was.rb || 0) || a.was.ts - b.was.ts);
  return [...o.values()].sort((a, b) => b.at - a.at || b.l[0].was.ts - a.l[0].was.ts);
};
function binPut(l) { // [[id, value or null]], stored as they are
  for (const [id, v] of l) { T.delete(id); v ? over.set(id, v) : over.delete(id) }
  mode === 'local' ? localTx() : queue(l.map(([id, v]) => ['t:' + id, v && clone(v)])); changed();
}
const binDrop = l => binPut(l.map(x => [x.id, x.was.old ? { id: x.id, del: true } : null])); // an imported one stays marked, or its history would bring it back
function binBack(l) {
  const has = new Set(l.map(x => x.id)), bills = new Set(l.map(x => x.was.bill).filter(b => b && !txs().some(t => t.bill === b))); // a payment needs its bill
  l = [...l, ...[...over.values()].filter(x => x.del && x.was && !has.has(x.id) && bills.has(x.was.bill))].map(clone);
  putTx(l.map(x => clone(x.was))); const lost = l.some(x => [x.was.acct, x.was.to].some(a => a && !acct(a)));
  toast(lost ? 'Back in Records. Its account was deleted, so open it to pick another' : l.length > 1 ? `${l.length} records are back` : 'The record is back', () => binPut(l.map(x => [x.id, x])));
}
/* One day later than shown, so that a record brought back on another device at the last moment has time to arrive */
function binClean() { if (!ready || mode !== 'local' && !fresh) return; const l = [...over.values()].filter(x => x.del && x.was && Date.now() - x.at > (BIN_DAYS + 1) * 864e5); if (l.length) binDrop(l) }
setTimeout(binClean, 8000); setInterval(binClean, 36e5);

const binTx = t => txRow(t, true).replace('data-a="edit"', 'data-a="binSee"');
function binPart() {
  const all = binRows(), n = all.reduce((a, r) => a + r.l.length, 0), many = {}; for (const r of all) (many[r.at] = many[r.at] || []).push(r); let day = '', at = 0;
  const row = r => {
    const d = dstr(new Date(r.at)), g = dayGap(d, today()), left = binLeft(r.at), m = many[r.at]; let h = '';
    if (d !== day) { day = d; h += `<div class="day"><span>Deleted ${g === 0 ? 'today' : g === 1 ? 'yesterday' : 'on ' + esc(fdate(d, { month: 'long', day: 'numeric' }))}</span><span>${nOf(left, 'day')} left</span></div>` }
    if (r.at !== at && m.length > 1) h += `<div class="bnm"><span>${nOf(m.reduce((a, x) => a + x.l.length, 0), 'record')} deleted together</span><button type="button" class="b s" data-a="binAll" data-v="${r.at}">Bring all back</button></div>`; at = r.at;
    return h + `<div class="bnr">${binTx(r.l[0].was).replace('data-id=', `data-k="${esc(r.k)}" data-id=`)}<div><span class="small mut">${r.l.length > 1 ? `With ${nOf(r.l.length - 1, 'linked record')}` : ''}</span><button type="button" class="b s" data-a="binBack" data-k="${esc(r.k)}">${icon('undoI')}Bring back</button></div></div>`;
  };
  return `<div class="panel bnp"><div class="row"><h2>Recently deleted</h2>${hq('bin')}</div><p class="mut" style="margin:4px 0 0">${n ? `Records stay here for ${BIN_DAYS} days, then they’re gone for good. They don’t count in your balances.` : `Nothing here. A record you delete stays here for ${BIN_DAYS} days, so you can bring it back.`}</p>
   ${all.slice(0, binN).map(row).join('')}${all.length > binN ? `<button type="button" class="b" style="width:100%;margin-top:14px" data-a="binMore">Show more (${(all.length - binN).toLocaleString()})</button>` : ''}
   ${n ? `<button type="button" class="b d" style="width:100%;margin-top:18px" data-a="binEmpty">Delete all for good</button>` : ''}</div>`;
}
const binAt = k => binRows().find(r => r.k === k);
Object.assign(P, { undoI: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6' });
Object.assign(ACT, {
  binBack: d => { const r = binAt(d.k); if (r) binBack(r.l) }, binMore: () => { binN += BIN_SHOW; render() },
  binAll: d => { const l = binRows().filter(r => r.at === +d.v).flatMap(r => r.l); if (l.length) binBack(l) },
  binSee: b => {
    const r = binAt(b.k), d = $('#cal'); if (!r) return; const left = binLeft(r.at);
    d.innerHTML = `<div class="shh"><h2 id="calT">Deleted record${r.l.length > 1 ? 's' : ''}</h2>${xBtn}</div><p class="small mut">Deleted ${esc(fdate(dstr(new Date(r.at)), { month: 'long', day: 'numeric' }))}, ${nOf(left, 'day')} left to bring ${r.l.length > 1 ? 'them' : 'it'} back.</p><div class="bnl">${r.l.map(x => binTx(x.was).replace('<button', '<div').replace(/ data-a="binSee"/, '').replace(/<\/button>$/, '</div>')).join('')}</div><button type="button" class="b p splw" data-x="back">Bring ${r.l.length > 1 ? 'them ' : ''}back</button><button type="button" class="b d splw" data-x="drop">Delete for good</button>`;
    d.onclick = e => { e.stopPropagation(); const x = e.target.closest('button'); if (e.target === d || x?.dataset.a) return d.close(); if (!x) return; d.close(); if (x.dataset.x === 'back') return binBack(r.l); sure('Delete for good?', `${r.l.length > 1 ? `These ${r.l.length} records` : 'This record'} can’t be brought back after this.`, 'Yes, delete', () => { binDrop(r.l); toast('Deleted for good') }) };
    d.onclose = () => { d.onclose = d.onclick = null }; d.showModal();
  },
  binEmpty: () => { const l = binRows().flatMap(r => r.l); sure('Delete all for good?', `${l.length > 1 ? `These ${l.length.toLocaleString()} records` : 'This record'} can’t be brought back after this. Your other records stay.`, 'Yes, delete all', () => { binDrop(l); binN = BIN_SHOW; toast('Recently deleted is empty') }) },
});
SETS.find(x => x[0] === 'Money and data')[1].push(['bin', 'Recently deleted', 'bin', '#8a1f3d', () => { const n = binRows().reduce((a, r) => a + r.l.length, 0); return n ? nOf(n, 'record') + ' you can bring back' : 'Nothing here' }, binPart]);
