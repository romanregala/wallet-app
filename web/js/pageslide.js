/* Phone: sliding the page sideways goes to the one beside it in the bottom bar. The page follows the finger with the next one
   next to it; a short or slanted slide springs back. Records keep their own slide (swipe.js), and so does whatever scrolls sideways. */
let PG = null; // { x, y, pid, on, d, at, l: last moves, to: the page beside, gh: how it looks }
const pgScrolls = el => { for (let n = el; n && n.id !== 'main' && n.nodeType === 1; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; return false };
const pgFree = t => ready && innerWidth <= 860 && BAR.includes(tab) && !sheetOpen() && !openPop() && !bulkOn() && !perOpen() && !V.ord && !HD && !DR && $('#main').contains(t) && !t.closest('.tx[data-a=edit],#perP,input,textarea,select,.grip,.sort,.woch') && !pgScrolls(t);
const pgCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function pgBeside(to, side) { // drawn over the page's place, as it looks from its top
  const v = $('#view'), r = v.getBoundingClientRect(), g = document.createElement('div'); let h = ''; try { h = VIEW[to]() } catch (e) { console.warn('slide', e.message) }
  g.className = 'pgb'; g.inert = true; g.setAttribute('aria-hidden', 'true'); g.innerHTML = h; for (const e of g.querySelectorAll('[id]')) { if (e.id === 'perP') e.remove() }
  g.style.cssText = `left:${r.left}px;width:${r.width}px;top:${r.top + scrollY}px`; $('#main').append(g); g.dataset.side = side; return g;
}
function pgDrop(s) { s.gh?.remove(); $('#view').style.transform = ''; $('#view').classList.remove('pgv', 'pgm'); document.body.classList.remove('pgs') }
function pgPlace(s, d, soft) {
  const v = $('#view'), w = innerWidth; for (const e of [v, s.gh]) e?.classList.toggle('pgm', !!soft);
  v.style.transform = `translateX(${d}px)`; if (s.gh) s.gh.style.transform = `translateX(${d + (s.gh.dataset.side === 'r' ? w : -w)}px)`;
}
function pgTurn(s) { // which page is beside, on the side the finger opens
  const i = BAR.indexOf(tab), to = BAR[i + (s.d < 0 ? 1 : -1)] || ''; if (s.to === to && s.on > 1) return; s.on = 2; s.gh?.remove(); s.gh = null; s.to = to; if (to) s.gh = pgBeside(to, s.d < 0 ? 'r' : 'l');
}
function pgEnd(ok) {
  const s = PG; PG = null; if (!s?.on) return; noTap(); // letting go is not a tap
  const a = s.l[0], b = s.l[s.l.length - 1], v = b && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0, dir = Math.sign(s.d), go1 = ok && s.to && tab === s.at && (Math.abs(s.d) > innerWidth * .3 && v * dir > -.2 || Math.abs(s.d) > 40 && v * dir > .35), t = go1 && s.to;
  const end = () => { pgDrop(s); PGW = false; if (t && tab === s.at && !sheetOpen()) go(t) }; if (pgCalm()) return end();
  PGW = true; requestAnimationFrame(() => pgPlace(s, t ? dir * innerWidth : 0, true)); setTimeout(end, 230);
}
let PGW = false; // a slide is finishing
document.addEventListener('pointerdown', e => { if (PG?.on || PGW || !e.isPrimary || e.pointerType !== 'touch' || !pgFree(e.target)) { if (PG && !e.isPrimary) pgEnd(false); return } PG = { x: e.clientX, y: e.clientY, pid: e.pointerId, on: 0, d: 0, at: tab, l: [{ x: e.clientX, t: e.timeStamp }] } });
document.addEventListener('pointermove', e => {
  const s = PG; if (!s || e.pointerId !== s.pid) return; const x = e.clientX - s.x, y = e.clientY - s.y; s.l = [...s.l, { x: e.clientX, t: e.timeStamp }].filter(p => e.timeStamp - p.t < 90); // from the first touch on, as a flick can be only a few moves
  if (!s.on) {
    if (HP?.done || Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { PG = null; return } if (Math.abs(x) < 14 || Math.abs(x) < 1.8 * Math.abs(y)) return;
    if (!pgFree(e.target)) { PG = null; return } s.on = 1; s.x += Math.sign(x) * 14; document.body.classList.add('pgs'); $('#view').classList.add('pgv'); try { $('#main').setPointerCapture(s.pid) } catch (x) { }
  }
  s.d = e.clientX - s.x || .01; pgTurn(s); pgPlace(s, s.to ? s.d : s.d * .22); // past the first or last page it only gives a little
});
document.addEventListener('pointerup', e => { if (PG?.pid === e.pointerId) pgEnd(true) });
document.addEventListener('pointercancel', e => { if (PG?.pid === e.pointerId) pgEnd(false) });
