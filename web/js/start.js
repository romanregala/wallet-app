/* Starts the app, once everything else is loaded. */
/* a half-filled record survives an app update */
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab, V, F: F && { ...F, newRc: [] } }));
const start = d => {
  if (d?.V) Object.assign(V, d.V); const was = takePlace(), known = t => TABS.some(x => x[0] === t);
  tab = [d?.tab, location.hash.slice(1), was.tab].find(known) || 'home'; if (tab === 'home' && was.sel) homeSel = was.sel;
  nav(); showSide(); showSync(); showLook(); showSkin(); const f = d?.F || was.F;
  if (f) { const w = setInterval(() => { if (ready) { clearInterval(w); if (d?.F) { F = f; drawForm() } else reopenForm(f) } }, 100) }
  else if (was.tell) { const w = setInterval(() => { if (ready) { clearInterval(w); openTell(was.tell) } }, 100) }
  boot();
};
hot?.ready ? hot.ready(start) : start(hot?.data);
