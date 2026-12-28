/* Reopens the app where it was left. Some apps that show this page close it on the phone's back button without telling the page,
   so the page, the selected account and an unsaved record are written down after every tap and every bit of typing.
   They stay in this browser only. Photos aren't kept. */
const placeKey = 'pl2-place', MINS = 6e4;
let hadPhoto = false; // a photo was being taken, which isn't kept
function keepPlace() {
  if (!ready) return; const f = typedInForm() || (F && hadPhoto) ? { ...F, newRc: [], lost: hadPhoto || !!F.newRc?.length } : null;
  local.set(placeKey, { at: Date.now(), tab, sel: homeSel, F: f, tell: (!TL?.cards && $('#tlIn')?.value.trim()) || '' });
}
function takePlace() { // the page and selection for half an hour, an unsaved record for a day
  const d = local.get(placeKey), age = d ? Date.now() - d.at : Infinity;
  return { ...(age < 30 * MINS ? { tab: d.tab, sel: d.sel } : {}), F: (age < 24 * 60 * MINS && d.F) || null, tell: (age < 24 * 60 * MINS && d.tell) || '' };
}
function reopenForm(f) { // when the records are loaded
  if (f.id && !T.has(f.id)) return; const lost = f.lost; delete f.lost; F = f; drawForm();
  toast(lost ? 'Your record is back. Please add the photo again' : 'Your unsaved record is back');
}
let placeT; const soon = () => { clearTimeout(placeT); placeT = setTimeout(keepPlace, 150) };
addEventListener('click', () => setTimeout(keepPlace), true);
for (const e of ['input', 'change']) addEventListener(e, soon, true);
addEventListener('pagehide', keepPlace); document.addEventListener('visibilitychange', () => { if (document.hidden) keepPlace() });
