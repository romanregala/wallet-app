/* The phone's back button closes one thing at a time instead of leaving the app: popup, window, page, then Home.
   A page can't see that button. It can only add steps to the browser's history and notice when one is taken back, so each tap
   leaves as many steps as there are things to close, plus one for the warning before leaving. Whether the button reaches
   this page at all is up to the app that shows it. */
let steps = history.state?.g || 0, leaving = false; // steps: how many are left to take back
const openPop = () => ['#sure', '#helpD', '#crop', '#icD', '#cal', '#plusM', '#guideD', '#moreM'].map(q => $(q)).find(d => d.open);
/* A tap on the backdrop closes a popup, and so did one that landed between two rows, as both count as the popup itself. Those three
   cover the page around their panel, so there a tap beside it is on the popup and does close it. */
addEventListener('click', e => { if (!e.target.matches?.('dialog:not(#moreM,#guideD,#plusM)')) return; const r = e.target.getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) e.stopPropagation() }, true);
const perOpen = () => tab === 'records' && V.fl && innerWidth <= 860;
const sheetOpen = () => !$('#sheet').hidden;
const depth = () => (openPop() ? 1 : 0) + (bulkOn() ? 1 : 0) + (sheetOpen() ? 1 + (BACK ? 1 : 0) : 0) + (tab !== 'home' || V.ord ? 1 : 0) + (perOpen() ? 1 : 0) + (V.back ? 1 : 0) + (tab === 'settings' && V.set && !setWide() ? 1 : 0) + (tab === 'home' && (homeSel || homeMany.length) ? 1 : 0);
function typedInForm() { // is there something in the record form that isn't saved?
  if (!F || !$('#rec')) return false; pull(); if (F.newRc?.length) return true; const t = F.id && T.get(F.id);
  return t ? ['amt', 'note', 'cat', 'acct', 'to', 'date', 'person'].some(k => String(F[k] ?? '') !== String(t[k] ?? '')) : !!(F.amt || F.note);
}
function stepBack() { // closes the thing on top; false when only Home is left
  const pop = openPop(); if (pop) { pop.close(); return true }
  if (sheetOpen()) {
    const out = () => BACK ? goBack() : closeSheet(); if (window.Phone?.scanning?.() && !$('#spF')) { ACT.close(); return true }
    if ($('#spF') && !BACK && SPL?.f.amt) sure('Discard this split?', 'What you typed isn’t saved yet.', 'Yes, discard', out); else if (typedInForm() && !BACK?.leave) sure('Discard this record?', 'What you typed isn’t saved yet.', 'Yes, discard', out); else out(); return true;
  }
  if (bulkOn()) { bulkEnd(); return true }
  if (perOpen()) { ACT.filt(); return true }
  if (V.ord) { V.ord = false; render(); return true }
  if (V.back) { ACT.pageBack({}); return true }
  if (tab === 'settings' && V.set && !setWide()) { ACT.setBack(); return true }
  if (tab !== 'home') { clearV(); go('home'); return true }
  if (homeSel || homeMany.length) { homeSel = ''; homeMany = []; render(); return true }
  return false;
}
function leaveSteps() { // after a tap, once the app has reacted to it
  if (window.Phone?.native) return; // the phone app is told about the button
  const want = depth() + 1; while (steps < want) history.pushState({ g: ++steps }, '');
}
addEventListener('click', () => setTimeout(() => { if (ready) leaveSteps() }), true);
addEventListener('popstate', () => {
  const g = history.state?.g || 0, back = g < steps; steps = g; history.replaceState(history.state, '', '#' + tab); // an older step may carry another page's name
  if (leaving) { leaving = false; return } if (!back || !ready) return;
  if (stepBack()) return leaveSteps();
  toast('Press back again to leave'); if (steps) { leaving = true; history.go(-steps) }
});
