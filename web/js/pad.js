/* A new record on a phone: the amount with its own number pad first, the rest on a second page a swipe away.
   drawForm() makes the same form as on a computer; padForm() only moves its fields onto the two pages, so reading and saving stay the same. */
const usesPad = f => !f.id && !f.src && matchMedia('(max-width:860px)').matches;
const xBtn = `<button type="button" class="b x" data-a="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
const tileBtn = (name, a, inner) => `<div class="ptl"><span class="lb">${name}</span><button type="button" class="acp" data-a="${a}">${inner}<span class="chev">${icon('chev')}</span></button></div>`;
const tileTxt = (t, none) => `<span class="act"><span class="acn${t ? '' : ' mut'}">${esc(t || none)}</span></span>`;
/* Full screen, with bigger keys, unless the smaller window was chosen. Remembered on this device. */
const padFull = () => local.get('pl2-padsmall') !== 1;
Object.assign(P, { bigger: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5', smaller: 'M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5' });
const padSizeBtn = () => `<button type="button" class="b x pfs" data-a="padSize" aria-label="${padFull() ? 'Smaller window' : 'Full screen'}" title="${padFull() ? 'Smaller window' : 'Full screen'}">${icon(padFull() ? 'smaller' : 'bigger')}</button>`;
const padSize = () => { local.set('pl2-padsmall', padFull() ? 1 : 0); $('#box').classList.toggle('full', padFull()); $('.pfs').outerHTML = padSizeBtn(); $('.pfs').focus({ preventScroll: true }) };
function padForm() {
  const f = F, form = $('#rec'), box = $('#box'); if (!f || !form || !usesPad(f)) return;
  const make = c => Object.assign(document.createElement('div'), { className: c }), one = make('pg pg1'), two = make('pg pg2'), tiles = make('ptls'), amt = form.querySelector('.amt'), foot = form.querySelector('.foot'), a = $('#fAmt');
  box.classList.add('padded'); box.classList.toggle('full', padFull()); form.querySelector('.ops').remove(); const eq = Object.assign(make('small mut num'), { id: 'fEq' }), types = box.querySelector(':scope>.seg'), tp = box.querySelector(':scope>.tpb');
  for (const e of [...form.children]) if (e !== amt && e !== foot) two.append(e);
  form.prepend(one, two);
  const wrap = make('pam k-' + f.type); const low = make('pamL'); low.append(eq); wrap.append(amt, low); a.inputMode = 'none'; a.placeholder = '0';
  const from = $('#fAcct').closest('label'), dir = f.type === 'person' && two.querySelector('.seg');
  if (f.type === 'transfer') tiles.append(two.querySelector('.from')); else {
    tiles.append(from);
    if (f.type === 'person') { $('#fPerson').closest('label').hidden = true; tiles.insertAdjacentHTML('beforeend', tileBtn('Who', 'padWho', tileTxt(f.person, 'Choose'))) }
    else if (!f.from) { const c = two.querySelector('.cats'); c?.previousElementSibling.remove(); c?.remove(); tiles.insertAdjacentHTML('beforeend', tileBtn('Category', 'padCat', (f.cat ? catIc(f.cat) : '') + tileTxt(f.cat, 'Choose'))) }
  }
  const keys = make('keys'); keys.innerHTML = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '.', '0', '⌫', '+'].map(k => `<button type="button" data-a="key" data-v="${k}"${/[÷×−+]/.test(k) ? ' class="op"' : ''} aria-label="${{ '÷': 'divided by', '×': 'times', '−': 'minus', '+': 'plus', '⌫': 'Delete the last digit', '.': 'point' }[k] || k}">${k}</button>`).join('');
  tp?.remove(); const cash = two.querySelector('.cash'); if (cash) { cash.append(cash.querySelector('.hq')); cash.querySelector('.lb').remove(); eq.insertAdjacentHTML('beforebegin', '<span id="pamS" hidden></span>') } one.append(...[types, dir, wrap, tiles, cash, keys].filter(Boolean));
  two.insertAdjacentHTML('afterbegin', `<button type="button" class="pback" data-a="padStep" data-v="1" aria-label="Back to the amount"><span class="i-b">${icon('back')}</span><b class="num" id="pbA"></b><span class="mut small" id="pbS"></span></button>`);
  $('#shT').insertAdjacentHTML('afterend', `${tp ? `<button type="button" class="b s ptp" data-a="tplPick">${icon('star')}Templates</button>` : ''}<span class="pdots" aria-hidden="true"><i></i><i></i></span>${padSizeBtn()}`);
  foot.innerHTML = `<button type="button" class="b f1" data-a="padStep" data-v="2">Details</button><button type="button" class="b f2" data-a="saveMore">Save + add more</button><button class="b p" type="submit">Save</button>`;
  padStep(f.step || 1);
}
function padStep(n, slide) {
  if (!$('.pg1')) return; pull(); F.step = +n; $('#box').dataset.step = n; $('.pg1').hidden = F.step !== 1; $('.pg2').hidden = F.step !== 2;
  $('#pbA').textContent = calc(F.amt) > 0 ? exact(calc(F.amt), F.cur) : 'No amount yet'; $('#pbS').textContent = [F.cat || F.person, acct(F.acct)?.name].filter(Boolean).join(' · ');
  if (!slide) return; $('#box').scrollTop = 0; document.activeElement?.blur?.();
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) $('.pg' + F.step).animate([{ opacity: .2, transform: `translateX(${F.step === 2 ? 60 : -60}px)` }, {}], { duration: 220, easing: 'ease-out' });
}
function padKey(k) {
  const e = $('#fAmt'); let v = e.value;
  if (k === '⌫') v = v.slice(0, -1);
  else if (/[÷×−+]/.test(k)) { if (!v) return; v = v.replace(/[+−×÷]$/, '') + k }
  else { const last = v.split(/[+−×÷]/).pop(); if (k === '.' && last.includes('.') || /\.\d\d$/.test(last) || v.length > 28) return; v = last === '0' && k !== '.' ? v.slice(0, -1) + k : v + (k === '.' && !last ? '0.' : k) }
  e.value = v; pull(); formSync(); e.scrollLeft = 1e5;
}
/* the popups behind the two tiles */
function padPick(title, html, pick) {
  pull(); const d = $('#cal'); d.innerHTML = `<div class="shh"><h2 id="calT">${title}</h2>${xBtn}</div>${html}`;
  const go = v => { d.close(); pick(v); drawForm() };
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d || b?.dataset.a) return d.close(); if (b?.dataset.ok) { const v = $('#pwN').value.trim(); return v ? go(v) : $('#pwN').focus() } if (b?.dataset.v) go(b.dataset.v) };
  d.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.id === 'pwN') { e.preventDefault(); d.querySelector('[data-ok]').click() } };
  d.onclose = () => { d.onclose = d.onclick = d.onkeydown = null }; d.showModal(); d.scrollTop = 0;
}
const padCat = () => padPick('Category', `<div class="cats">${topCats(F.type).map(c => `<button type="button" class="cat" data-v="${esc(c)}" ${press(F.cat === c)}>${catIc(c)}${esc(c)}</button>`).join('')}</div>`, v => F.cat = v);
const padWho = () => padPick('Who', `<div class="chips sec">${names().slice(0, 14).map(n => `<button type="button" class="chip" data-v="${esc(n)}" ${press(F.person === n)}>${esc(n)}</button>`).join('')}</div><span class="lb">Someone else</span><div class="row newl"><input id="pwN" maxlength="40" autocomplete="off" placeholder="Name" aria-label="Name"><button type="button" class="b" data-ok="1">Use</button></div>`, v => F.person = v);
function padMiss(f) { // saving with something missing: go to where it is filled in
  if (!$('.pg1')) return false; if (!(calc(f.amt) > 0)) { padStep(1); return false } if (S.cats[f.type] && !f.from && !f.cat) padCat(); else if (f.type === 'person' && !f.person?.trim()) padWho(); else return false; return true;
}
/* swiping sideways goes between the two pages */
let swipe = null;
document.addEventListener('touchstart', e => { const t = e.touches[0]; swipe = e.touches.length === 1 && $('.pg1') && e.target.closest?.('#box') && !e.target.closest('.scrollx,input[type=date],#nsug') ? { x: t.clientX, y: t.clientY } : null }, { passive: true });
document.addEventListener('touchend', e => { if (!swipe || !F || !$('.pg1')) return; const t = e.changedTouches[0], x = t.clientX - swipe.x, y = t.clientY - swipe.y; swipe = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) { const n = x < 0 ? 2 : 1; if (n !== F.step) padStep(n, true) } }, { passive: true });
