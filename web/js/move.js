/* A move abroad, at a glance: what it costs in pesos, who helps, what is ready, and the main dates. The details stay elsewhere, behind a link.
   It comes from the same small file as the insurance (key "move"); Wallet has nothing about anyone's move in its code.
   S.move: { t, sub, link, linkT, cur, rate, costs: [{ t, amt, back }], helpT, help, got, steps: [{ id, t, x, by, done }], know: [] }   amounts are in cur; got is in pesos */
const MV_C = '#0b57d0', mvOn = () => !!S.move?.t;
const mvHttps = s => { try { const u = new URL(s); return u.protocol === 'https:' ? u.href : '' } catch (e) { return '' } };
function mvRead(o, str, num, lines, id, arr, day) {
  const m = o.move; if (!m || typeof m !== 'object' || !str(m.t)) return null;
  return { t: str(m.t, 40), sub: str(m.sub, 120), link: mvHttps(str(m.link, 200)), linkT: str(m.linkT, 40), cur: /^[A-Z]{3}$/.test(m.cur) ? m.cur : 'EUR', rate: num(m.rate), costs: arr(m.costs).map(x => ({ t: str(x?.t, 60), amt: num(x?.amt), ...(x?.back ? { back: true } : {}) })).filter(x => x.t && x.amt), helpT: str(m.helpT, 60), help: num(m.help), got: 0, steps: arr(m.steps).map(x => ({ id: id(x?.id), t: str(x?.t, 100), x: str(x?.x, 260), by: day(x?.by) })).filter(x => x.id && x.t), know: lines(m.know) };
}
/* a newer file keeps what I typed and ticked */
function mvAdd(m) {
  const w = S.move, done = new Set((w?.steps || []).filter(x => x.done).map(x => x.id));
  S.move = { ...m, steps: m.steps.map(x => done.has(x.id) ? { ...x, done: true } : x), ...(w ? { got: w.got || 0 } : {}), ...(w?.mine ? { help: w.help, rate: w.rate, mine: true } : {}) };
}
function mvSum(m = S.move) {
  const r = +m.rate || rate(m.cur), all = m.costs.reduce((a, x) => a + x.amt, 0), back = m.costs.reduce((a, x) => a + (x.back ? x.amt : 0), 0), mine = Math.max(0, all - (+m.help || 0)) * r, got = +m.got || 0;
  return { r, all, back, mine, got, left: Math.max(0, mine - got), pct: mine ? Math.min(100, got / mine * 100) : 100 };
}
const mvNext = () => S.move.steps.filter(x => !x.done).sort((a, b) => (a.by || '9').localeCompare(b.by || '9'))[0];
const mvLine = () => { const n = mvNext(); return n ? `Next: ${n.t}` : 'Every step is done' };
const mvStep = x => `<label class="ck ind${x.done ? ' off' : ''}"><input type="checkbox" data-mvs="${esc(x.id)}"${x.done ? ' checked' : ''}><span><b>${esc(x.t)}</b>${x.by && !x.done ? `<small class="${x.by < today() ? 'out' : ''}">By ${pDate(x.by)}</small>` : ''}${x.x ? `<small>${esc(x.x)}</small>` : ''}</span></label>`;
function moveSheet() {
  const m = S.move; if (!mvOn()) return closeSheet(); const s = mvSum(), e = n => money(Math.round(n), m.cur).replace(/\.00$/, '');
  openSheet(m.t, `${m.sub ? `<p class="small mut mvt">${esc(m.sub)}</p>` : ''}<div class="iph"><b class="num">${roundly(s.left)}</b><span class="small mut">${s.left ? `left for you to get ready${+m.help ? `, if you get ${e(m.help)} from others` : ''}` : 'You have everything ready'}</span></div>
   <span class="nbr"><i style="width:${s.got ? Math.max(2, s.pct) : 0}%"></i></span><p class="small mut nnt">${roundly(s.got)} ready of ${roundly(s.mine)}</p>
   <div class="panel pof mvp">${m.costs.map(x => `<div><span>${esc(x.t)}${x.back ? '<small class="mvb">Paid back to you each month there</small>' : ''}</span><b>${e(x.amt)}</b></div>`).join('')}<div><span>In all</span><b>${e(s.all)}<small class="ifn">${roundly(s.all * s.r)}</small></b></div>${+m.help ? `<div><span>${esc(m.helpT || 'Help from others')}</span><b class="mva">−${e(m.help)}</b></div>` : ''}</div>
   <p class="small mut nnt">1 ${esc(m.cur)} is counted as ₱${esc((+s.r).toFixed(2))}. Banks charge a bit more.</p><button type="button" class="b nrb" data-a="moveEdit">Update the numbers</button>
   ${m.steps.length ? `<h3>Main steps</h3><div class="panel smp">${m.steps.map(mvStep).join('')}</div>` : ''}
   ${m.know.length ? `<h3>Good to know</h3><ul class="faml">${m.know.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
   <div class="foot">${S.away.length ? '<button type="button" class="b" data-a="away">Insurance abroad</button>' : ''}${m.link ? `<a class="b p mvk" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">${esc(m.linkT || 'Open the full plan')}</a>` : ''}</div>`, 'move', moveSheet);
}
function moveEdit() {
  const m = S.move; ask('Update the numbers', [['got', 'Ready so far, in pesos. Savings and loans you already have', m.got || '', { num: 1, ph: '100,000' }], ['help', `${m.helpT || 'Help from others'}, in ${m.cur}`, m.help || '', { num: 1, ph: '0' }], ['rate', `Pesos for 1 ${m.cur}`, m.rate || rate(m.cur), { num: 1 }]], v => {
    const num = s => s ? calc(s) : 0, got = num(v.got), help = num(v.help), r = num(v.rate); if (!(got >= 0 && help >= 0 && r > 0)) return toast('Check the numbers');
    S.move = { ...S.move, got, help, rate: r, mine: true }; saveS(); render(); BACK ? goBack() : moveSheet(); toast('Updated');
  });
}
Object.assign(ACT, { moving: moveSheet, moveEdit });
document.addEventListener('change', e => { const id = e.target.dataset?.mvs; if (!id || !S.move) return; S.move = { ...S.move, steps: S.move.steps.map(x => x.id === id ? { ...x, done: e.target.checked } : x) }; saveS(); render(); moveSheet() });
