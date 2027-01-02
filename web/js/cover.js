/* Insurance, the advice part: is it enough, what else there is, and what happens if I live abroad. Everything is worked out here with fixed rules.
   S.need: { month, years, once: what the family would need; inc: pay in a year (0: from the records); rise: 'bsp' | 'now' | 'low'; born; last: { at, sum } }
   S.opts: plans to compare with, from a file: [{ id, k: hosp | ci | life | mem, name, co, price, per, t, tag, tone: g | y, mine, top, min, max }]   min and max are ages
   S.away: what to know when living abroad, from a file: [{ t, x }]; a policy has its own lines in away, and a verdict in worth: { v, t } */
const RISE = { at: '2026-12-17', bsp: { 2026: 5.9, 2027: 5.2, 2028: 3.3 }, later: 3, now: 7.4, low: 3 }; // the central bank's forecast of price rises, its target after that, and November 2026
const RISES = [['low', 'Calmer, 3%'], ['bsp', 'BSP forecast'], ['now', 'Like now, 7.4%']];
const OPK = [['hosp', 'Hospital'], ['ci', 'Illness'], ['life', 'Life'], ['mem', 'Memorial']], OPH = { hosp: 'hosp', ci: 'ci', dis: 'ci', death: 'life', acc: 'life', fun: 'mem' };
const riseOf = (k, y) => k === 'now' ? RISE.now : k === 'low' ? RISE.low : RISE.bsp[y] ?? RISE.later;
/* what the family would need: each year costs more than the one before; the one-time costs are paid right away */
function needSum(n = S.need, k = n?.rise || 'bsp') {
  const y0 = +today().slice(0, 4), rows = []; let f = 1, sum = +n.once || 0; for (let i = 0; i < Math.min(+n.years || 0, 40); i++) { if (i) f *= 1 + riseOf(k, y0 + i) / 100; rows.push([y0 + i, r2(n.month * f)]); sum += n.month * 12 * f } return { rows, sum: Math.round(sum) };
}
const needPay = () => +S.need?.inc || txs().filter(t => t.type === 'income' && /salary|wage/i.test(t.cat || '') && t.date > stepDate(today(), -1, 'y')).reduce((a, t) => a + t.php, 0);
const needAge = () => S.need?.born ? Math.floor(dayGap(S.need.born, today()) / 365.25) : 0;
/* one row for each thing that can happen: what there is, what it is measured against, and what that means */
function needRows() {
  const n = S.need, pay = needPay(), r = (k, t, have, goal, x, v) => { const p = goal > 0 ? Math.min(100, have / goal * 100) : null; return { k, t, pct: p, x, v: v || (p == null ? ['', ''] : p >= 100 ? ['Enough for now', 'g'] : p >= 60 ? ['Almost', 'y'] : have ? ['Thin', 'y'] : ['Nothing yet', 'r']) } };
  const sum = needSum(), d = covFor('death'), c = covFor('ci'), w = covFor('dis'), acc = S.policies.filter(polOn).flatMap(p => p.gives || []).filter(g => g.k === 'acc' && !g.opt).reduce((a, g) => a + (+g.amt || 0), 0), card = S.policies.filter(p => p.kind === 'hosp' && polOn(p) && !/philhealth/i.test(p.name)), mem = S.policies.filter(p => p.kind === 'mem' && polOn(p)), b = v => `<b>${roundly(v)}</b>`;
  const yr = have => pay ? `You have ${b(have)}. A year of your pay is about ${b(pay)}.` : `You have ${b(have)}. Add your pay to compare it.`;
  return [r('hosp', 'Hospital bills', 0, 0, card.length ? `<b>${esc(andList(card.map(p => p.name)))}</b> pays for hospital stays, up to its limit.` : S.policies.some(p => polOn(p) && /philhealth/i.test(p.name)) ? 'Only <b>PhilHealth</b>, which pays part of the bill.' : 'Nothing pays for a hospital stay.', card.length ? ['Covered', 'g'] : ['Get this', 'r']),
    r('ci', 'Serious illness', c.sum, pay, yr(c.sum) + (pay && c.sum < pay * 3 ? ' Guides suggest 3 to 5 years.' : '')), r('dis', 'You can’t work again', w.sum, pay, yr(w.sum)),
    r('death', 'If you die', d.sum, sum.sum || 1, `You have ${b(d.sum)}${d.fund ? ' plus the fund' : ''}${acc ? `, and ${roundly(acc)} more for an accident` : ''}. Your family would need about ${b(sum.sum)}.`),
    r('fun', 'Funeral', 0, 0, mem.length ? `<b>${esc(andList(mem.map(p => p.name)))}</b> covers the service. Check if the lot or cremation is in it.` : 'No memorial plan. Life insurance can pay for it, but takes time to arrive.', mem.length ? ['You have a plan', 'g'] : ['No plan', 'y'])];
}
const ntag = v => v?.[0] ? `<span class="ntg ${v[1]}">${esc(v[0])}</span>` : '';
const covNeed = () => `<section class="panel"><div class="row"><h2>Do you need more?</h2>${hq('need')}</div>${needRows().map(o => `<button type="button" class="nrw" data-a="covHap" data-k="${o.k}"><span class="nrt"><b>${o.t}</b>${ntag(o.v)}</span>${o.pct == null ? '' : `<span class="nbr"><i style="width:${Math.max(2, o.pct)}%"></i></span>`}<span class="nrx">${o.x}</span></button>`).join('')}<button type="button" class="b nrb" data-a="need">Recompute</button></section>`;
/* the numbers behind it, and how they change when prices rise faster or slower */
function needSheet() {
  const n = S.need, k = n.rise || 'bsp', s = needSum(), d = covFor('death').sum, gap = s.sum - d, last = s.rows.at(-1), was = n.last && Math.abs(n.last.sum - s.sum) >= 1000 ? n.last : null;
  openSheet('Recompute what you need', `<div class="iph"><b class="num">${roundly(s.sum)}</b><span class="small mut">What your family would need if you die${was ? `. It was ${roundly(was.sum)} on ${pDate(was.at)}` : ''}</span></div>
   <p class="mpw i">${icon(gap > 0 ? 'warn' : 'check')}<span>${gap > 0 ? `You have ${roundly(d)}, so ${roundly(gap)} is missing.` : `You have ${roundly(d)}, which is ${roundly(-gap)} more than that.`}</span></p>
   <h3>If prices rise</h3><div class="seg">${RISES.map(([v, t]) => `<button type="button" data-a="needRise" data-k="${v}" ${press(v === k)}>${t}</button>`).join('')}</div>
   <p class="small mut nnt">${s.rows.length > 1 && n.month ? `${roundly(n.month)} a month today becomes about <b>${roundly(last[1])}</b> in ${last[0]}, just to buy the same things. ` : ''}The central bank (BSP) expects prices to rise 5.2% in 2027 and 3.3% in 2028. In November 2026 they were 7.4% higher than a year before.</p>
   <h3>Based on</h3><div class="panel pof"><div><span>Your family’s costs</span><b>${n.month ? `${roundly(n.month)} a month` : 'None'}</b></div><div><span>For how long</span><b>${nOf(+n.years || 0, 'year')}</b></div><div><span>One-time costs</span><b>${roundly(+n.once || 0)}</b></div><div><span>Your pay in a year</span><b>${needPay() ? roundly(needPay()) : 'Not known'}${+n.inc ? '' : '<small class="ifn">from your records</small>'}</b></div></div>
   <p class="small mut nnt">Count only people who really rely on your pay. A home loan with its own insurance (MRI) isn’t counted. The BSP numbers are from December 2026 and change only when Wallet is updated.</p>
   <div class="foot"><button type="button" class="b" data-a="needEdit">Change the numbers</button><button type="button" class="b p" data-a="needKeep">Use this</button></div>`, 'need', needSheet);
}
function needEdit() {
  const n = S.need || {}; ask('What your family would need', [['month', 'Their costs each month, in pesos', n.month || '', { num: 1, ph: '15,000' }], ['years', 'For how many years', n.years ?? '', { num: 1, ph: '3' }], ['once', 'One-time costs, such as burial and papers', n.once || '', { num: 1, ph: '150,000' }], ['inc', 'Your pay in a year. Leave empty to use your records', n.inc || '', { num: 1 }], ['born', 'Your birthday, to show only plans you can get', n.born, { type: 'date' }]], v => {
    const num = s => s ? calc(s) : 0, o = { month: num(v.month), years: num(v.years), once: num(v.once), inc: num(v.inc) }; if (Object.values(o).some(x => !(x >= 0)) || o.years > 40) return toast('Check the numbers');
    S.need = { ...n, ...o, years: Math.round(o.years), born: v.born }; saveS(); render(); BACK ? goBack() : needSheet(); toast('Recomputed');
  });
}
/* plans to compare with: mine first, then the ones worth a look, then the rest that fit my age */
const optFit = o => { const a = needAge(); return !a || !(o.min && a < o.min || o.max && a > o.max) };
const optRow = o => `<div class="opr">${o.tag ? ntag([o.tag, o.tone || 'g']) : ''}<div class="nrt"><b>${esc(o.name)}${o.mine ? ', yours' : ''}</b>${o.price ? `<b class="num">${roundly(o.price)}</b>` : ''}</div><small>${esc([o.co, o.per].filter(Boolean).join('. '))}${o.co || o.per ? '. ' : ''}${esc(o.t || '')}</small></div>`;
function optSheet(k) {
  const all = S.opts.filter(o => o.k === k), l = all.filter(o => o.mine || o.top || optFit(o)), top = l.filter(o => o.mine || o.top), rest = l.filter(o => !o.mine && !o.top);
  openSheet('Compare plans', `<div class="seg">${OPK.map(([v, t]) => `<button type="button" data-a="covOpt" data-k="${v}" ${press(v === k)}>${t}</button>`).join('')}</div>${top.map(optRow).join('') || '<p class="empty">Nothing to compare here yet.</p>'}
   ${rest.length ? `<details class="why"><summary>${rest.length} more${needAge() ? ' that fit your age' : ''}<span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${rest.map(optRow).join('')}</details>` : ''}<p class="small mut nnt">Prices change, so check with the company before you pay. This isn’t advice from a licensed agent.</p>`, 'opt:' + k, () => optSheet(k));
}
function awaySheet() {
  const l = S.policies.filter(p => p.away?.length);
  openSheet('If you live abroad', `${S.away.map(o => `<h3>${esc(o.t)}</h3><ul class="faml">${o.x.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}${l.length ? `<h3>Each policy</h3>${l.map(p => `<details class="why"><summary><span class="mpi" style="${covC(p.kind)}">${icon(COV_KIND[p.kind][1])}</span>${esc(p.name)}<span class="sp"></span><span class="chev">${icon('chev')}</span></summary><ul class="faml">${p.away.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')}` : ''}`, 'away', awaySheet);
}
const covLine = (a, i, c, t, x) => `<button type="button" class="line cki famb" data-a="${a}"><span class="ic" style="--c:${c}">${icon(i)}</span><span><span class="t">${t}</span><span class="small mut">${x}</span></span><span class="b s">Open</span></button>`;
const covMore = () => (S.opts.length ? covLine('covOpt', 'umb', '#1d6fb8', 'Compare plans', 'What else you could get, next to yours') : '') + (S.away.length || S.policies.some(p => p.away?.length) ? covLine('away', 'home', '#00707a', 'If you live abroad', 'What still pays, and what to do before you go') : '') + (mvOn() ? covLine('moving', 'trip', MV_C, esc(S.move.t), 'What it costs, what’s ready, and the main steps') : '');
/* read from a file, next to the policies; the same cleaning is done there */
function coverRead(o, str, num, lines, id, arr, day) {
  const n = o.need; return {
    opts: arr(o.opts, 150).map(x => ({ id: id(x?.id), k: OPK.some(e => e[0] === x?.k) ? x.k : '', name: str(x?.name, 60), co: str(x?.co, 40), price: num(x?.price), per: str(x?.per, 60), t: str(x?.t, 260), tag: str(x?.tag, 40), tone: ['g', 'y', 'r'].includes(x?.tone) ? x.tone : 'g', min: num(x?.min), max: num(x?.max), ...(x?.mine ? { mine: true } : {}), ...(x?.top ? { top: true } : {}) })).filter(x => x.id && x.k && x.name),
    away: arr(o.away, 20).map(x => ({ t: str(x?.t, 80), x: lines(x?.x) })).filter(x => x.t && x.x.length),
    need: n && typeof n === 'object' ? { month: num(n.month), years: Math.min(40, Math.round(num(n.years))), once: num(n.once), inc: num(n.inc), rise: 'bsp', born: day(n.born) } : null };
}
Object.assign(ACT, { need: () => S.need ? needSheet() : needEdit(), needEdit, needRise: d => { S.need = { ...S.need, rise: d.k }; saveS(); render(); needSheet() }, needKeep: () => { S.need = { ...S.need, last: { at: today(), sum: needSum().sum } }; saveS(); closeSheet(); render(); toast('Updated') }, covOpt: d => optSheet(d.k || 'hosp'), away: awaySheet });
