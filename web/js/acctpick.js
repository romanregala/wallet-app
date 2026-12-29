/* Every dropdown that lists accounts gets a button instead, which opens a popup with the same boxes, in the same order, as Home.
   One that lists categories opens a popup with their pictures, the most used first, and any labels below. Every other dropdown opens a popup from picklist.js.
   The dropdown stays in the page, out of sight, and still holds the value, so the forms read and listen to it as before. */
const listsAccts = s => [...s.options].some(o => o.value && acct(o.value));
const isCat = v => S.cats.expense.includes(v) || S.cats.income.includes(v), listsCats = s => [...s.options].filter(o => isCat(o.value)).length > 2;
const pickName = s => s.getAttribute('aria-label') || [...(s.closest('label')?.childNodes || [])].find(n => n.nodeType === 3 && n.data.trim())?.data.trim() || (listsCats(s) ? 'Category' : listsAccts(s) ? 'Account' : 'Choose one');
function paintPick(s) {
  const b = s.nextElementSibling, a = acct(s.value), o = s.selectedOptions[0]; if (!b?.classList.contains('acp')) return;
  const small = isSmall(s), plain = !rich(s); b.classList.toggle('sm', small); b.classList.toggle('pl', plain); s.dataset.opts = optSig(s);
  b.innerHTML = `${a ? badge(a) : isCat(s.value) ? catIc(s.value) : plain && !small ? optArt(s, s.value) : ''}<span class="act"><span class="acn">${esc(a ? a.name.replace(/ - /g, ' ') : o?.text || (listsCats(s) ? 'Choose a category' : plain ? 'Choose' : 'Choose an account'))}</span>${a ? `<span class="num mut">${balTxt(a)}</span>` : plain && !small && isCurs(s) ? `<span class="mut cun">${esc(curName(s.value))}</span>` : ''}</span><span class="chev">${icon('chev')}</span>`;
  b.setAttribute('aria-label', `${pickName(s)}: ${a ? a.name : o?.text || 'none'}. Change`);
}
function dressPicks() {
  for (const s of $$('select.acs')) if (s.dataset.opts !== optSig(s)) paintPick(s);
  for (const s of $$('select:not(.acs)')) if (s.options.length) {
    s.classList.add('acs'); s.tabIndex = -1; s.setAttribute('aria-hidden', 'true');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'acp'; b.onclick = e => { e.preventDefault(); e.stopPropagation(); openPick(s) }; s.after(b); paintPick(s);
  }
}
const pickRest = (s, l) => l.length ? `<div class="chips sec">${l.map(o => `<button type="button" class="chip${o.value[0] === '#' ? ' lab' : ''}" ${o.value[0] === '#' ? labCss(o.text) : ''} data-v="${esc(o.value)}" ${press(o.value === s.value)}>${esc(o.text)}</button>`).join('')}</div>` : '';
function pickBoxes(s) { // accounts
  const ids = new Set([...s.options].map(o => o.value)), rest = [...s.options].filter(o => !acct(o.value)), now = ordered().filter(a => ids.has(a.id)), old = S.accounts.filter(a => a.archived && ids.has(a.id));
  const box = a => acctBox(a, true, a.id === s.value, `data-v="${esc(a.id)}"`);
  return `${pickRest(s, rest)}<div class="mts">${now.map(box).join('')}</div>${old.length ? `<span class="lb">Archived</span><div class="mts">${old.map(box).join('')}</div>` : ''}`;
}
function pickCats(s) {
  const l = [...s.options], has = new Set(l.map(o => o.value)), labs = l.filter(o => o.value[0] === '#'), kinds = [['expense', 'Expenses'], ['income', 'Income']].map(([k, t]) => [t, topCats(k).filter(c => has.has(c))]).filter(x => x[1].length);
  return `${pickRest(s, l.filter(o => !isCat(o.value) && o.value[0] !== '#'))}${kinds.map(([t, c]) => `${kinds.length > 1 ? `<span class="lb">${t}</span>` : ''}<div class="cats">${c.map(v => `<button type="button" class="cat" data-v="${esc(v)}" ${press(v === s.value)}>${catIc(v)}${esc(v)}</button>`).join('')}</div>`).join('')}${labs.length ? `<span class="lb">Labels</span>${pickRest(s, labs)}` : ''}`;
}
function openPick(s) {
  const d = $('#cal');
  d.innerHTML = `<div class="shh"><h2 id="calT">${esc(pickName(s))}</h2><button type="button" class="b x" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${listsAccts(s) ? pickBoxes(s) : listsCats(s) ? pickCats(s) : pickPlain(s)}`;
  d.classList.add('accts'); d.classList.toggle('plain', !rich(s));
  d.onclick = e => {
    e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close();
    if (b && 'v' in b.dataset) { const v = b.dataset.v, was = s.value; d.close(); if (v !== was) { s.value = v; paintPick(s); for (const k of ['input', 'change']) s.dispatchEvent(new Event(k, { bubbles: true })) } else s.dispatchEvent(new Event('same', { bubbles: true })) }
  };
  d.onkeydown = e => e.stopPropagation(); d.onclose = () => { d.onclose = d.onclick = d.onkeydown = null; d.classList.remove('accts', 'plain') };
  d.showModal(); d.scrollTop = 0; d.querySelector('[aria-pressed=true]')?.focus();
}
new MutationObserver(() => { if (ready) dressPicks() }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('change', e => { if (e.target.classList?.contains('acs')) paintPick(e.target) }, true);
