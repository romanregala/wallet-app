/* Search across the whole app: records, accounts, planned payments, people, budgets, goals, categories, labels, templates and settings. */
P.find = 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.200 16.200L21 21';
let SQ = ''; // what is typed; kept so the back arrow returns to the same results
const PLACES = [['Categories', 'rename hide add category'], ['Labels', 'trip label color'], ['Your data', 'export csv download backup import restore budgetbakers file'], ['Templates', 'template shortcut'], [LOOKN, 'dark light mode look color metal gold emerald sunset ocean' + (window.Phone ? ' font text size bigger larger letters roboto nunito inter figtree' : '')], ['✨ Tell', 'tell nickname shortcut keyword abbreviation claude offline'], ['Exchange rates', 'currency dollar usd aud rate foreign latest']];

function searchAll(q) {
  const words = norm(q).split(' ').filter(Boolean); if (!words.length) return null;
  const hit = (...s) => { const h = norm(s.filter(Boolean).join(' ')); return words.every(w => h.includes(w)) };
  const found = txs().filter(matcher(q)), own = t => hit(t.note, t.person, t.cat, (t.labels || []).join(' ')); // the record's own words come before a match on its account or date
  return {
    accounts: S.accounts.filter(a => hit(a.name, a.kind)).sort((a, b) => !!a.archived - !!b.archived),
    people: people().filter(p => !p.off && hit(p.name)),
    debts: debts().filter(d => hit(d.person, d.name)),
    plans: plans().filter(p => hit(p.name, p.cat, p.person)).map(p => ({ ...p, date: p.next })), ended: plansEnded().filter(p => hit(p.name, p.cat, p.person, 'finished')),
    policies: S.policies.filter(p => hit(p.name, p.co, COV_KIND[p.kind][0], 'insurance')),
    buys: buyLists().flatMap(l => l.items.filter(x => hit(x.n, l.name, 'shopping list')).map(x => ({ ...x, l: l.name }))),
    budgets: budsAll().filter(b => hit(b.name, b.arch ? 'budget archive' : 'budget', b.label)), goals: S.goals.filter(g => hit(g.name, g.arch ? 'goal archive' : 'goal')),
    templates: S.templates.filter(t => hit(t.name, 'template')),
    cats: [...S.cats.expense, ...S.cats.income].filter(c => hit(c)), labels: S.labels.map(l => l.name).filter(l => hit(l)),
    help: helpOn().filter(h => hit(h.t, h.x, h.words)),
    places: [...pagesOn().filter(t => hit(t[1])).map(t => [t[1], '', t[0]]), ...setAll().filter(x => hit(x[1], PLACES.find(p => p[0] === x[1])?.[1])).map(x => [x[1], 'In Settings', 'settings'])],
    n: found.length, records: [...found.filter(own), ...found.filter(t => !own(t))].slice(0, 8),
  };
}
function searchHtml() {
  const r = searchAll(SQ); if (!r) return `<p class="mut" style="padding:8px 2px">Type a place, a person, an account, an amount or a month. You can combine them, such as “grab december” or “maya 250”.</p>`;
  const sec = (n, l, row, max = 4) => l.length ? `<section class="found"><h3>${n}</h3>${l.slice(0, max).map(row).join('')}${l.length > max ? `<p class="small mut">${l.length - max} more. Add another word to narrow it down.</p>` : ''}</section>` : '';
  const line = (at, t, s) => `<button class="line" ${at}><span><span class="t">${esc(t)}</span>${s ? `<span class="small mut">${esc(s)}</span>` : ''}</span></button>`;
  const h = sec('Accounts', r.accounts, acctRow, 8) + sec('Debts', r.debts, debtRow) + sec('People', r.people, personRow) + sec('Planned payments', r.plans, payRow) + sec('Finished payments', r.ended, endedRow)
    + (r.n ? `<section class="found"><div class="row"><h3>Records</h3><span class="mut small">${r.n.toLocaleString()} found</span></div>${r.records.map(t => txRow(t, true)).join('')}${r.n > r.records.length ? `<button class="b" style="width:100%;margin-top:12px" data-a="findAll">See all ${r.n.toLocaleString()} records</button>` : ''}</section>` : '')
    + sec('Insurance', r.policies, polRow) + sec('Shopping', r.buys, x => line(`data-a="buyFind" data-id="${esc(x.id)}"`, x.n, x.l)) + sec('Budgets', r.budgets, budgetRow) + sec('Goals', r.goals, g => line(`data-a="goalSee" data-id="${esc(g.id)}"`, g.name, g.arch ? 'Goal, in the archive' : 'Goal'))
    + (r.cats.length || r.labels.length ? `<section class="found"><h3>Categories and labels</h3><div class="chips">${r.cats.map(c => `<button class="chip" data-a="findIn" data-v="${esc(c)}">${pic(c)}${esc(c)}</button>`).join('')}${r.labels.map(l => `<button class="chip lab" ${labCss(l)} data-a="findIn" data-v="#${esc(l)}">${esc(l)}</button>`).join('')}</div></section>` : '')
    + sec('Templates', r.templates, t => line(`data-a="useTpl" data-id="${esc(t.id)}"`, t.name, 'Start a new record from it')) + sec('Help', r.help, h => line(`data-a="help" data-k="${h.k}"`, h.t, h.x), 3) + sec('Pages and settings', r.places, p => line(`data-a="findPlace" data-t="${p[2]}" data-v="${esc(p[0])}"`, p[0], p[1]));
  return h || `<p class="empty">Nothing found for “${esc(SQ)}”. Try fewer words or a different spelling.</p>`;
}
function openSearch() {
  openSheet('Search', `<input id="sq" type="search" autocomplete="off" enterkeyhint="search" maxlength="80" aria-label="Search everything" placeholder="Search everything" value="${esc(SQ)}"><div id="sr" aria-live="polite">${searchHtml()}</div>`, 'search', openSearch);
  const e = $('#sq'); e.focus(); e.setSelectionRange(SQ.length, SQ.length);
}
const toRecords = o => { const from = tab; closeSheet(); clearV(); Object.assign(V, o); go('records'); V.back = { tab: from, name: 'search', search: 1 }; render() };
Object.assign(ACT, {
  search: () => { SQ = ''; openSearch() }, findAll: () => toRecords({ q: SQ }), findIn: d => toRecords({ cat: d.v }),
  findPlace: d => { closeSheet(); go(d.t); if (d.t === 'settings') { const x = setAll().find(x => x[1] === d.v); if (x) setGo(x[0]) } },
});
document.addEventListener('input', e => { if (e.target.id === 'sq') { SQ = e.target.value; $('#sr').innerHTML = searchHtml() } });
document.addEventListener('keydown', e => {
  if (e.target.id === 'sq' && e.key === 'Enter') return e.target.blur(); // puts the phone keyboard away
  const free = $('#sheet').hidden && ready && !document.querySelector('dialog[open]');
  if (free && ((e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) || (e.key === 'k' && (e.metaKey || e.ctrlKey)))) { e.preventDefault(); ACT.search() }
});
