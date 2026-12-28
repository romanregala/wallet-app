/* Home's own order for the account boxes, across all groups. Until someone sets it, Home follows the Accounts page. */
const byHome = l => { const o = S.homeAcc || [], at = a => { const i = o.indexOf(a.id); return i < 0 ? 1e4 : i }; return [...l].sort((a, b) => at(a) - at(b)) }; // new accounts go last
const homeSort = () => `<div class="panel row hso"><span class="hst"><b>Drag the boxes into order</b><span class="small mut">Saved as you go. Every account popup uses this order too.</span></span><button class="b p" data-a="reorder">Done</button></div>
 <div class="mts sort">${ordered().map(a => acctBox(a, !noNet(a), false, `data-mv="${esc(a.id)}"`)).join('')}</div>${S.homeAcc ? '<button class="lnk" data-a="homeAccReset">Use the order from the Accounts page</button>' : ''}`;

let HD = null; // the box being dragged; the page is not redrawn meanwhile
const boxesOf = g => [...g.children];
const spots = g => new Map(boxesOf(g).map(e => [e, [e.offsetLeft, e.offsetTop]]));
function slide(g, was, not) { // the other boxes glide to their new places
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const [e, [x, y]] of was) { const dx = x - e.offsetLeft, dy = y - e.offsetTop; if (e !== not && (dx || dy)) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }) }
}
function boxMove() {
  const { el, x, y, gx, gy } = HD, g = el.parentElement, r = g.getBoundingClientRect(), px = x - r.left, py = y - r.top; // the grid is positioned, so offsets count from it
  const l = boxesOf(g), t = l.find(e => e !== el && px >= e.offsetLeft && px <= e.offsetLeft + e.offsetWidth && py >= e.offsetTop && py <= e.offsetTop + e.offsetHeight);
  if (t) { const was = spots(g); if (l.indexOf(t) > l.indexOf(el)) t.after(el); else t.before(el); slide(g, was, el) }
  el.style.transform = `translate(${px - gx - el.offsetLeft}px,${py - gy - el.offsetTop}px) scale(1.06)`;
}
function boxScroll() {
  if (!HD) return;
  const m = 70, s = HD.y < m ? HD.y - m : HD.y > innerHeight - m ? HD.y - innerHeight + m : 0;
  if (s) { scrollBy(0, s / 6); boxMove() }
  requestAnimationFrame(boxScroll);
}
const saveHome = g => { const l = boxesOf(g).map(e => e.dataset.mv); if (l.join() !== ordered().map(a => a.id).join()) { S.homeAcc = l; saveS() } render() };
document.addEventListener('pointerdown', e => {
  const el = e.target.closest?.('.sort .mt'); if (!el || HD || e.button) return;
  const r = el.getBoundingClientRect(); HD = { el, pid: e.pointerId, x: e.clientX, y: e.clientY, gx: e.clientX - r.left, gy: e.clientY - r.top };
  el.classList.add('held'); boxMove(); boxScroll();
});
document.addEventListener('pointermove', e => { if (HD && e.pointerId === HD.pid) { HD.x = e.clientX; HD.y = e.clientY; boxMove() } });
const boxDrop = e => { if (!HD || e.pointerId !== HD.pid) return; const { el } = HD, g = el.parentElement; HD = null; el.classList.remove('held'); el.style.transform = ''; saveHome(g) };
document.addEventListener('pointerup', boxDrop); document.addEventListener('pointercancel', boxDrop);
document.addEventListener('keydown', e => { // a focused box also moves with the arrow keys
  const el = e.target.closest?.('.sort .mt'); if (!el || HD) return;
  const g = el.parentElement, l = boxesOf(g), wide = l.filter(b => b.offsetTop === l[0].offsetTop).length, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }[e.key], t = l[l.indexOf(el) + d]; if (!d) return;
  e.preventDefault(); if (!t) return;
  d > 0 ? t.after(el) : t.before(el); saveHome(g); $(`.sort [data-mv="${CSS.escape(el.dataset.mv)}"]`)?.focus();
});
ACT.homeAccReset = () => { const was = S.homeAcc; delete S.homeAcc; saveS(); render(); toast('Home follows the Accounts page again', () => { S.homeAcc = was; saveS(); render() }) };
