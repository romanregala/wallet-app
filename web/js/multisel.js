/* Several accounts at once on Home. With one account selected, holding another adds it, and the top box shows the total.
   A plain tap still switches accounts while one is selected; once there are two or more, a tap adds or takes out. On a computer,
   Ctrl, Cmd or Shift with a click does the same as holding. Nothing here is stored. */
const HOLD_MS = 420;
let homeMany = [], HP = null; // the ids, in the order they were picked; HP: the press that may turn into a hold
const selMany = () => { const l = tab === 'home' && !S.home?.off?.includes('accounts') ? homeMany.map(acct).filter(a => a && !a.archived) : []; return l.length > 1 ? { l, ids: new Set(l.map(a => a.id)), name: l.length + ' accounts' } : null };
const hits = (t, a) => a.ids ? a.ids.has(t.acct) || a.ids.has(t.to) : touches(t, a.id);
function manySet(ids) { homeMany = ids.length > 1 ? ids : []; homeSel = ids.length === 1 ? ids[0] : ''; render(); if (ids.length > 1 && !local.get('pl2-held')) { local.set('pl2-held', 1); toast('Now tap accounts to add or take them out') } }
function manyToggle(id) { const now = homeMany.length ? homeMany : homeSel ? [homeSel] : []; manySet(now.includes(id) ? now.length > 1 ? now.filter(x => x !== id) : now : [...now, id]) }
/* Adds the rest of the kind picked last, while some are left */
const manyMore = m => { const g = acctGroup(m.l[m.l.length - 1]); return live().some(a => acctGroup(a) === g && !m.ids.has(a.id)) ? `<button class="b s" data-a="manyKind" data-v="${esc(g)}">All ${KINDS.find(k => k[0] === g)[1].toLowerCase()}</button>` : '' };
function manyBox(m) {
  const v = m.l.map(balPhp), has = r2(v.reduce((s, x) => s + Math.max(0, x), 0)), owe = r2(v.reduce((s, x) => s + Math.max(0, -x), 0)), t = r2(has - owe);
  return `<div class="panel net selb manyb" aria-live="polite"><div class="row"><span class="mbs">${m.l.slice(0, 4).map(badge).join('')}</span><b>${m.name}</b>${has < .5 && owe > .5 ? '<span class="tag">You owe</span>' : ''}</div><span class="big num${t < -.5 ? ' out' : ''}">${has < .5 && owe > .5 ? money(owe) : money(t)}</span>
   <span class="gross manyn">${has > .5 && owe > .5 ? `Have <b class="num">${money(has)}</b>, owe <b class="num">${money(owe)}</b>` : m.l.map(a => esc(a.name)).join(', ')}</span>
   <div class="selr">${manyMore(m)}<button class="b s" data-a="pickAcct">Clear</button></div>${flowBox(m.l)}</div>`;
}
const manyTip = () => local.get('pl2-held') ? '' : 'Hold another account to add them up'; // until it has been used once
const pickOne = ACT.pickAcct;
Object.assign(ACT, {
  pickAcct: d => { if (!d.id) { homeMany = []; pickOne({}) } else if (homeMany.length) manyToggle(d.id); else pickOne(d) },
  manyKind: d => manySet([...new Set([...homeMany, ...ordered().filter(a => acctGroup(a) === d.v).map(a => a.id)])]),
});
const holdOff = () => { if (HP) { clearTimeout(HP.t); HP = null } };
const noTap = () => addEventListener('click', e => { e.stopPropagation(); e.preventDefault() }, { capture: true, once: true, signal: AbortSignal.timeout(80) }); // letting go after a hold is not a tap
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('.mt[data-a=pickAcct]'); holdOff(); if (!el || !e.isPrimary || e.button) return; const id = el.dataset.id;
  HP = { x: e.clientX, y: e.clientY, t: setTimeout(() => { HP.done = true; try { navigator.vibrate?.(15) } catch (x) { } manyToggle(id) }, HOLD_MS) }; el.classList.add('press');
});
document.addEventListener('pointermove', e => { if (HP && !HP.done && Math.hypot(e.clientX - HP.x, e.clientY - HP.y) > 10) { $('.mt.press')?.classList.remove('press'); holdOff() } });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { $('.mt.press')?.classList.remove('press'); if (HP?.done) noTap(); holdOff() });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.mt[data-a=pickAcct]')) e.preventDefault() });
addEventListener('click', e => { const el = e.target.closest?.('.mt[data-a=pickAcct]'); if (el && (e.ctrlKey || e.metaKey || e.shiftKey)) { e.stopPropagation(); e.preventDefault(); manyToggle(el.dataset.id) } }, true);
