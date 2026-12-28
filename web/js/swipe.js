/* Sliding a record sideways: left deletes it, after the usual question, and right opens a copy dated today.
   It works with a finger and by dragging with a mouse. Up and down still scrolls the page (touch-action in app.css). */
const SW_GO = 84; // how far it has to go, in pixels
let SW = null; // { el, x, y, on, d, pic }
Object.assign(P, { bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', twin: 'M9 9h11v11H9zM5 15H4V4h11v1' });
function swipePic(el) { // what shows behind the record while it moves
  const pic = document.createElement('div'); let bg = 'transparent';
  for (let n = el; n && /^rgba\(.*, 0\)$|transparent/.test(bg); n = n.parentElement) bg = getComputedStyle(n).backgroundColor;
  pic.className = 'swp'; pic.setAttribute('aria-hidden', 'true'); pic.innerHTML = `<span>${icon('twin')}Clone</span><span>${icon('bin')}Delete</span>`;
  pic.style.cssText = `left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px`;
  el.style.setProperty('--swbg', bg); el.before(pic); (el.closest('.panel') || el.parentElement).classList.add('swclip'); return pic; // swclip: what sticks out is cut off, or a phone widens the whole page to fit it
}
function swipeEnd(go) {
  const s = SW; SW = null; if (!s?.on) return;
  const act = go && Math.abs(s.d) >= SW_GO && s.el.isConnected ? (s.d < 0 ? swipeDel : swipeCopy) : null, id = s.el.dataset.id;
  s.el.classList.add('swback'); s.el.style.transform = ''; document.body.classList.remove('swon');
  setTimeout(() => { s.pic.remove(); s.el.classList.remove('swmove', 'swback'); s.el.style.removeProperty('--swbg'); if (!SW?.on) document.querySelectorAll('.swclip').forEach(x => x.classList.remove('swclip')) }, 190);
  addEventListener('click', e => { e.stopPropagation(); e.preventDefault() }, { capture: true, once: true, signal: AbortSignal.timeout(80) }); // letting go is not a tap on the record
  if (act) setTimeout(() => T.has(id) && act(id), 90);
}
function swipeDel(id) {
  const t = T.get(id), l = [t, ...(t.g ? [...T.values()].filter(x => x.g === t.g && x.id !== id) : [])], n = l.length - 1, key = TRAIL[TRAIL.length - 1];
  const again = () => { if (sheetOpen() && key?.again && !$('#rec, #ask')) key.again() }; // a list in a window shows the change too
  sure('Delete this record?', `${t.note || t.cat || t.person || 'Transfer'}, ${money(t.amt, t.cur)}${n ? `. ${n === 1 ? 'The record' : `The ${n} records`} linked to it will be deleted too` : ''}.`, 'Yes, delete', () => {
    const raw = l.map(clone); delTx(l.map(x => x.id)); again(); toast(n ? l.length + ' linked records deleted' : 'Deleted', () => { putTx(raw); again() });
  });
}
function swipeCopy(id) { openForm(T.get(id)); ACT.again() }
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('.tx[data-a=edit]'); if (SW || !el || !ready || !e.isPrimary || e.button) return;
  SW = { el, x: e.clientX, y: e.clientY, d: 0, pid: e.pointerId };
});
document.addEventListener('pointermove', e => {
  const s = SW; if (!s || e.pointerId !== s.pid) return; const x = e.clientX - s.x, y = e.clientY - s.y;
  if (!s.on) {
    if (Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { SW = null; return }
    if (Math.abs(x) < 10 || Math.abs(x) < 1.5 * Math.abs(y)) return;
    s.on = true; s.pic = swipePic(s.el); s.el.classList.add('swmove'); document.body.classList.add('swon'); try { s.el.setPointerCapture(s.pid) } catch (x) { }
  }
  const far = Math.abs(x) - SW_GO * 1.4; s.d = far > 0 ? Math.sign(x) * (SW_GO * 1.4 + far * .3) : x; // it gets heavier once it is far enough
  s.el.style.transform = `translateX(${s.d}px)`; s.pic.className = `swp ${s.d < 0 ? 'swdel' : 'swdup'}${Math.abs(s.d) >= SW_GO ? ' swgo' : ''}`;
});
document.addEventListener('pointerup', e => { if (SW?.pid === e.pointerId) swipeEnd(true) });
document.addEventListener('pointercancel', e => { if (SW?.pid === e.pointerId) swipeEnd(false) });
document.addEventListener('dragstart', e => { if (SW) e.preventDefault() });
