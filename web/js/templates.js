/* Templates: records that fill themselves in. The app also spots records that keep repeating and offers to make a template of them. */

const tplIc = t => t.type === 'transfer' ? `<span class="ic" style="--c:#0a5cff">${icon('swap')}</span>` : t.type === 'person' ? `<span class="ic" style="--c:#5a4fcf">${icon('ppl')}</span>` : catIc(t.cat || 'Other');
const tplSub = t => t.type === 'transfer' && acct(t.to) ? 'To ' + acct(t.to).name : acct(t.acct)?.name || '';
const patKey = t => t.type + '|' + norm(t.note || '');
/* Fees and change come along with other records, so they never need a template of their own. */
const patSkip = t => !['expense', 'income', 'transfer'].includes(t.type) || !norm(t.note || '') || t.cat === 'Fees & charges' || t.type === 'transfer' && t.to === cashOf().coin;
const hasTpl = t => S.templates.some(p => p.type === t.type && (norm(p.note || '') === norm(t.note || '') || norm(p.name) === norm(t.note || '')));

const allPats = () => cached('pats', () => {
  const m = {}, most = (l, f) => { const c = {}; for (const t of l) { const k = f(t); if (k) c[k] = (c[k] || 0) + 1 } return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ['', 0] };
  for (const t of recent(120)) if (!patSkip(t)) (m[patKey(t)] = m[patKey(t)] || []).push(t);
  const out = {}, stale = dstr(new Date(Date.now() - 45 * 864e5));
  for (const [key, l] of Object.entries(m)) {
    const w = most(l, t => t.w);
    out[key] = { key, n: l.length, often: l.length >= 4 && new Set(l.map(t => t.date)).size >= 3 && l[0].date >= stale,
      type: l[0].type, note: l[0].note, cat: most(l, t => t.cat)[0] || undefined, acct: most(l, t => t.acct)[0], to: most(l, t => t.to)[0] || undefined, w: w[1] > l.length * .6 ? w[0] : undefined };
  }
  return out;
});
/* What repeats and has no template yet. Bills that are in Planned are left out, because those already fill themselves in. */
const tplIdeas = () => { const bills = new Set(S.plans.map(p => norm(p.name))); return Object.values(allPats()).filter(p => p.often && acct(p.acct) && !acct(p.acct).archived && !(S.tplNo || []).includes(p.key) && !hasTpl(p) && !bills.has(norm(p.note))).sort((a, b) => b.n - a.n) };

/* ---- one slim button on Home and on a new record; the templates themselves open in a popup ---- */
const tplIdea = () => !(S.tplQuiet > today()) && tplIdeas()[0];
const tplStack = () => `<span class="tpstk">${S.templates.slice(0, 3).map(tplIc).join('')}</span>`;
const tplBtn = f => { const p = f.tpl && byId('templates', f.tpl); return !S.templates.length ? '' : `<button type="button" class="tpb sec" data-a="tplPick">${p ? tplIc(p) : tplStack()}<span><b>${p ? esc(p.name) : 'Use a template'}</b></span>${p ? '<span class="small mut">Change</span>' : ''}<span class="chev">${icon('chev')}</span></button>` };
function tplPick() {
  const inForm = !!$('#rec'), idea = !inForm && tplIdea(), d = $('#cal'); if (inForm) pull();
  d.innerHTML = `<div class="row"><h2 id="calT">${inForm ? 'Use a template' : 'Templates'}</h2><span class="sp"></span><button type="button" class="b x" data-a="close" data-pop="1" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>
   <p class="small mut sec">${S.templates.length ? 'Tap one, then type the amount.' : 'A template fills in a record for you, so you only type the amount.'}</p>
   <div class="tpc">${S.templates.map(p => `<button type="button" data-t="${esc(p.id)}" ${press(inForm && F.tpl === p.id)}>${tplIc(p)}<b>${esc(p.name)}</b><small>${esc(tplSub(p))}</small></button>`).join('')}</div>
   ${idea ? `<div class="idea">${tplIc(idea)}<span><b>You often add “${esc(idea.note)}”</b><span class="small mut">${idea.n} times in the last 4 months. Make it a template?</span></span><span class="row"><button class="b s p" data-g="tplMake" data-v="${esc(idea.key)}">Make template</button><button class="b s" data-g="tplNot" data-v="${esc(idea.key)}">No thanks</button></span></div>` : ''}
   ${inForm ? '' : `<div class="tpn"><button type="button" class="b p" data-g="tplNew">${icon('plus')}New template</button><button type="button" class="b" data-g="moveNew">${icon('swap')}Regular transfer</button></div>${S.templates.length ? '<button type="button" class="b" style="width:100%" data-g="tplEdit">Edit templates</button>' : ''}`}`;
  d.onclick = e => {
    const b = e.target.closest('button'); if (e.target === d || b?.dataset.pop) { e.stopPropagation(); return d.close() } if (!b) return;
    e.stopPropagation(); d.close(); if (!inForm && b.dataset.g !== 'tplNot') LEAD = { key: 'tplPick', title: 'Templates', again: () => { closeSheet(); tplPick() } };
    if (b.dataset.t) ACT[inForm ? 'tpl' : 'useTpl']({ id: b.dataset.t }); else ACT[b.dataset.g]({ v: b.dataset.v });
  };
  d.onkeydown = e => e.stopPropagation(); d.onclose = () => { d.onclose = d.onclick = d.onkeydown = null }; d.showModal();
}
const tplPanel = () => { const n = tplIdeas().length; return `<div class="chips">${S.templates.map(t => `<button class="chip tpi" data-a="tplName" data-id="${esc(t.id)}">${tplIc(t)}${esc(t.name)}</button>`).join('') || '<p class="empty">None yet.</p>'}</div>${n ? `<button class="lnk" data-a="tplEdit">See suggestions</button>` : ''}` };

/* ---- the list ---- */
function tplList() {
  const ideas = tplIdeas().slice(0, 5);
  openSheet('Templates', `<p class="mut small">A template fills in the record for you, so you only type the amount. Tap one to change it, or drag it into order.</p><button type="button" class="b p mvb" data-a="tplNew">${icon('plus')}New template</button>
   <div class="sec">${S.templates.map(t => `<div class="line" data-row="tpl:${esc(t.id)}"><button class="tpr" data-a="tplName" data-id="${esc(t.id)}">${tplIc(t)}<span><span class="t">${esc(t.name)}</span><span class="small mut">${esc([t.cat || (t.type === 'transfer' ? 'Transfer' : t.type === 'person' ? 'For someone' : ''), tplSub(t), t.amt ? money(+t.amt) : ''].filter(Boolean).join(' · '))}</span></span></button><button type="button" class="grip" aria-label="Move ${esc(t.name)}. Drag, or use the up and down arrow keys">${icon('grip')}</button></div>`).join('') || '<p class="empty">None yet.</p>'}</div>
   ${ideas.length ? `<div class="panel"><h2>You add these often</h2>${ideas.map(p => `<div class="line">${tplIc(p)}<span><span class="t">${esc(p.note)}</span><span class="small mut">${p.n} times in 4 months</span></span><button class="b s p" data-a="tplMake" data-v="${esc(p.key)}">Add</button><button class="b s" data-a="tplNot" data-v="${esc(p.key)}" data-in="1" aria-label="Stop suggesting ${esc(p.note)}">Hide</button></div>`).join('')}</div>` : ''}`, 'tpl', tplList);
}
/* One form for a new template and for changing one. */
function tplForm(t, isNew) {
  const no = t.pick ? '<option value="">Choose…</option>' : '', own = t.type === 'transfer' ? [['acct', 'From', '', { opts: 1, raw: no + acctOpts(t.acct) }], ['to', 'To', '', { opts: 1, raw: `<option value="">Choose…</option>${acctOpts(t.to)}` }]]
    : [...(S.cats[t.type] ? [['cat', 'Category', t.cat, { opts: [...(t.pick ? [['', 'Choose…']] : []), ...S.cats[t.type]] }]] : []), ['acct', t.type === 'income' || t.dir === 'in' ? 'Into' : 'Paid from', '', { opts: 1, raw: no + acctOpts(t.acct) }]];
  ask(isNew ? 'New template' : 'Edit template', [...(t.pick ? [['kind', 'Type', t.type, { opts: [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']] }]] : []), ['name', 'Name', t.name || t.note, t.pick ? { ph: 'Lunch at work' } : undefined], ['note', 'Note on the record', t.note], ...own, ['amt', 'Amount, if it’s always the same', t.amt || '', { num: 1, ph: 'Leave empty to type it each time' }]], v => {
    const amt = v.amt ? calc(v.amt) : ''; if (!v.name) return toast('Give the template a name'); if (v.amt && !(amt > 0)) return toast('The amount is not a number');
    if (t.pick && S.cats[t.type] && !v.cat) return toast('Choose a category'); if (t.pick && (!v.acct || t.type === 'transfer' && !v.to)) return toast(t.type === 'transfer' ? 'Choose both accounts' : 'Choose an account'); if (t.type === 'transfer' && v.acct === v.to) return toast('Choose two different accounts');
    const x = isNew ? { id: uid(), type: t.type, ...(t.w ? { w: t.w } : {}) } : byId('templates', t.id); if (!x) return closeSheet();
    Object.assign(x, { name: v.name, note: v.note || (t.pick ? v.name : ''), acct: v.acct, amt }); if (v.cat) x.cat = v.cat; if (t.type === 'transfer') x.to = v.to;
    if (isNew) { S.templates.push(x); if (!t.pick) quiet() } saveS(); goBack(); if (isNew) toast(`${x.name} is now a template`);
  }, isNew ? null : () => tplDel(t.id));
}
/* A new one from nothing: the other boxes follow the type, and keep what was typed */
const tplNew = () => { tplForm({ type: 'expense', pick: 1 }, true) };
document.addEventListener('change', e => { if (e.target.dataset.f === 'kind' && $('#shT')?.textContent === 'New template') { const v = askVals(); tplForm({ pick: 1, type: v.kind, name: v.name, note: v.note, acct: v.acct, to: v.to, cat: S.cats[v.kind]?.includes(v.cat) ? v.cat : '', amt: v.amt }, true) } });
const quiet = () => { S.tplQuiet = dstr(new Date(Date.now() + 7 * 864e5)) }; // Home offers at most one a week
function tplDel(id) {
  sure('Delete this template?', byId('templates', id).name + '. Records made with it stay.', 'Yes, delete', () => { const was = S.templates; S.templates = was.filter(t => t.id !== id); saveS(); goBack(); toast('Deleted', () => { S.templates = was; saveS(); if ($('#shT')?.textContent === 'Templates') tplList() }) });
}

/* ---- on a new record ---- */
const tplSave = f => `<div class="tps" id="tps"><label class="ck"><span class="ic" style="--c:#0a5cff">${icon('star')}</span><span><b id="tpsT"></b><span class="small mut" id="tpsS"></span></span><input type="checkbox" role="switch" id="fTpl"${f.asTpl ? ' checked' : ''}></label><label id="tpsN">Template name<input id="fTplN" maxlength="40" autocomplete="off" value="${esc(f.tplName || '')}"></label></div>`;
function tplSync(f) {
  const box = $('#tps'); if (!box) return;
  const p = !patSkip(f) && allPats()[patKey(f)], often = p && p.n >= 3;
  box.hidden = !!f.tpl || !!norm(f.note || '') && hasTpl(f); if (box.hidden) { $('#fTpl').checked = false; f.asTpl = false }
  box.classList.toggle('hot', !!often); $('#tpsN').hidden = !$('#fTpl').checked;
  $('#tpsT').textContent = often ? 'You add this often. Save as a template?' : 'Save as a template';
  $('#tpsS').textContent = often ? `${p.n} times in the last 4 months` : 'Next time, you only type the amount';
  $('#fTplN').placeholder = f.note || f.cat || 'Name';
}
Object.assign(ACT, {
  tplPick, tplNew,
  tplEdit: tplList, tplName: d => tplForm(byId('templates', d.id)), tplMake: d => { const p = allPats()[d.v]; if (p) tplForm(p, true) },
  tplNot: d => { const was = S.tplNo || []; S.tplNo = [...was, d.v]; if (!d.in) quiet(); saveS(); if (d.in) tplList(); toast('Won’t suggest it again', () => { S.tplNo = was; S.tplQuiet = ''; saveS(); if ($('#shT')?.textContent === 'Templates') tplList() }) },
});
