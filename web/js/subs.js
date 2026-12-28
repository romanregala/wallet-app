/* The subscriptions check: what each one costs in a year, which went up, which renew soon, which do the same job,
   and what stopping some would save. It reads the planned payments and the records; it can't cancel anything with a company. */
const SBF = { ai: ['AI assistants', /\b(chat ?gpt|claude|gemini|copilot|perplexity|grok)\b/i], video: ['video services', /\b(netflix|prime|disney|hbo|max|viu|vivamax|iwant|apple tv|youtube)\b/i], music: ['music services', /\b(spotify|apple music|youtube music|deezer|tidal)\b/i], cloud: ['cloud storage plans', /\b(icloud|google one|onedrive|dropbox)\b/i] };
let SB = new Set(); // the ones switched off, only to see what that would save
let sbAll = false; // the rest of the findings is shown
const sbYear = p => r2(p.php * (p.unit === 'y' ? 1 : 12) / (+p.every || 1));
const sbList = () => plans().filter(p => planGroup(p) === 'sub').sort((a, b) => sbYear(b) - sbYear(a));
const sbUps = () => sbList().map(p => { const [a, b] = planPast(p), up = a && b ? r2(a.php - b.php) : 0; return { p, a, b, up, y: r2(up * (p.unit === 'y' ? 1 : 12) / (+p.every || 1)) } }).filter(x => x.up > x.b?.php * .03 && dayGap(x.a.date, today()) <= (x.p.unit === 'y' ? 120 : 60)).sort((a, b) => b.y - a.y);
/* Paid at least twice at about the same price, a month to a few months or a year apart, still recent, and not planned. */
const sbNew = () => cached('sbNew', () => {
  const known = new Set(S.plans.flatMap(p => planPast(p).map(t => t.id))), g = {};
  for (const t of txs()) if (t.type === 'expense' && t.cat === 'Subscriptions' && t.note && !known.has(t.id) && dayGap(t.date, today()) < 800) (g[noteKey(t)] = g[noteKey(t)] || []).push(t);
  return Object.values(g).filter(l => { if (l.length < 2 || S.subNo?.includes(noteKey(l[0]))) return false; const gap = dayGap(l[1].date, l[0].date), ago = dayGap(l[0].date, today()); return Math.abs(l[0].php - l[1].php) <= l[1].php * .15 && (gap >= 25 && gap <= 100 && ago <= 45 || gap >= 350 && gap <= 380 && ago <= 380) }).map(l => ({ t: l[0], n: l.length, y: dayGap(l[1].date, l[0].date) > 300 }));
});
const sbSoon = win => sbList().filter(p => p.unit === 'y' && p.days >= 0 && p.days <= win).sort((a, b) => a.next.localeCompare(b.next));
const sbDay = d => esc(fdate(d, { month: 'short', day: 'numeric' }).replace(' ', '\u00a0'));
function sbFinds() {
  const out = [], tell = (tone, i, t, x, b = '') => out.push(`<div class="sbf ${tone}">${icon(i)}<div><b>${t}</b><span class="small mut">${x}</span>${b}</div></div>`);
  for (const { p, a, b, y } of sbUps()) tell('w', 'up', `${esc(p.name)} went up`, `${money(b.php)} before, ${money(a.php)} on ${sbDay(a.date)}. That’s ${roundly(y)} more a year.`);
  const soon = sbSoon(45); if (soon.length) tell('w', 'cal', soon.length > 1 ? `${soon.length} yearly ones renew soon` : `${esc(soon[0].name)} renews soon`, `${soon.map(p => `${esc(p.name)} ${money(p.php)} on ${sbDay(p.next)}`).join(', ')}. Cancel before then if you no longer use ${soon.length > 1 ? 'one' : 'it'}.`);
  for (const x of sbNew()) tell('n', 'spark', `${esc(x.t.note)} isn’t planned yet`, `Paid ${x.n} times, last ${money(x.t.php)} on ${sbDay(x.t.date)}.`, `<div class="row"><button type="button" class="b s p" data-a="sbAdd" data-id="${esc(x.t.id)}">Add to Planned</button><button type="button" class="b s" data-a="sbNot" data-id="${esc(x.t.id)}">Not a subscription</button></div>`);
  const all = [...sbList().map(p => p.name), ...sbNew().map(x => x.t.note)]; for (const [n, re] of Object.values(SBF)) { const l = [...new Set(all.filter(x => re.test(x)))]; if (l.length > 1) tell('n', 'spark', `You pay for ${l.length} ${n}`, `${esc(andList(l))}. Do you need all of them?`) }
  return out;
}
const sbSum = () => { const l = sbList(), y = l.reduce((a, p) => a + sbYear(p), 0), off = l.filter(p => SB.has(p.id)), s = off.reduce((a, p) => a + sbYear(p), 0); return { l, y, off, s } };
function sbFoot() {
  const { off, s } = sbSum(); if (!off.length) return '<p class="small mut">Switch one off to see what you’d save. Nothing changes until you confirm.</p>';
  return `<p class="sbs">You’d save <b class="num in">${roundly(s)}</b> a year</p><button type="button" class="b p wide" data-a="sbStop">Remove ${off.length > 1 ? `these ${off.length}` : esc(off[0].name)} from Planned</button>`;
}
function sbSheet() {
  const { l, y } = sbSum(), f = sbFinds(), max = Math.max(1, ...l.map(sbYear));
  openSheet('Subscriptions', `<div class="sbt"><span>A month<b class="num">${roundly(y / 12)}</b></span><span>A year<b class="num">${roundly(y)}</b></span></div>
   ${f.length ? `<h3>Worth a look</h3><div class="sbw">${f.slice(0, 3).join('')}</div>${f.length > 3 ? `<details class="sbm"${sbAll ? ' open' : ''}><summary class="lnk">${f.length - 3} more</summary><div class="sbw">${f.slice(3).join('')}</div></details>` : ''}` : ''}
   <h3>${l.length} subscription${l.length === 1 ? '' : 's'}, most expensive first</h3><div class="panel sbl">${l.map(p => `<div class="sbr${SB.has(p.id) ? ' off' : ''}" data-sr="${esc(p.id)}"><button type="button" class="sbn" data-a="planSheet" data-id="${esc(p.id)}"><span class="t">${esc(p.name)}</span><span class="small mut">${money(p.php)} ${+p.every > 1 ? everyTxt(p).split(',')[0].toLowerCase() : p.unit === 'y' ? 'yearly' : 'monthly'}, next ${sbDay(p.next)}</span><span class="sbb"><i style="width:${sbYear(p) / max * 100}%"></i></span></button><span class="sby"><b class="num">${roundly(sbYear(p))}</b><span class="small mut">a year</span></span><input type="checkbox" role="switch" data-sb="${esc(p.id)}" aria-label="Keep ${esc(p.name)}"${SB.has(p.id) ? '' : ' checked'}></div>`).join('') || '<p class="empty">No subscriptions in Planned yet.</p>'}</div>
   <div class="foot sbo" id="sbO">${sbFoot()}</div>`, 'subs', sbSheet);
}
function sbStop() {
  const { off, s } = sbSum(), n = off.length; if (!n) return;
  sure(`Remove ${n > 1 ? `${n} subscriptions` : off[0].name}?`, `Cancel ${n > 1 ? 'them' : 'it'} with the company first. Wallet can’t do that for you, it only stops planning ${andList(off.map(p => p.name))}. Past records stay.`, 'Yes, remove', () => {
    const ids = off.map(p => p.id), old = S.plans; S.plans = old.filter(p => !ids.includes(p.id)); SB.clear(); saveS(); sbSheet();
    toast(`Removed, ${roundly(s)} less a year`, () => { S.plans = [...S.plans, ...old.filter(p => ids.includes(p.id) && !S.plans.some(q => q.id === p.id))]; saveS(); if (sheetOpen() && $('.sbl')) sbSheet() });
  });
}
const sbLine = () => { const { l, y } = sbSum(); return l.length ? `<button type="button" class="line cki" data-a="subs"><span class="ic" style="--c:#5a4fcf">${icon('spark')}</span><span><span class="t">Subscriptions</span><span class="small mut">${roundly(y / 12)} a month</span></span><span class="b s">Check</span></button>` : '' };
Object.assign(ACT, {
  subs: () => { SB.clear(); sbAll = false; sbSheet() }, sbStop,
  sbAdd: d => { const x = sbNew().find(x => x.t.id === d.id); if (x) planForm({ name: x.t.note, type: 'expense', amt: x.t.amt, cur: x.t.cur || 'PHP', acct: x.t.acct, cat: x.t.cat, every: 1, unit: x.y ? 'y' : 'm', next: stepDate(x.t.date, 1, x.y ? 'y' : 'm') }) },
  sbNot: d => { const k = noteKey(T.get(d.id)), was = S.subNo || []; S.subNo = [...was, k]; ver++; saveS(); sbSheet(); toast('Won’t suggest it again', () => { S.subNo = was; ver++; saveS(); if (sheetOpen() && $('.sbl')) sbSheet() }) },
});
document.addEventListener('change', e => { const id = e.target.dataset?.sb; if (!id) return; e.target.checked ? SB.delete(id) : SB.add(id); e.target.closest('.sbr').classList.toggle('off', !e.target.checked); $('#sbO').innerHTML = sbFoot() });
document.addEventListener('toggle', e => { if (e.target.classList?.contains('sbm')) sbAll = e.target.open }, true);
