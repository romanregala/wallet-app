/* The popup for dropdowns that list neither accounts nor categories (acctpick.js does those and shares the button):
   kinds of account and currencies as tiles with a picture, anything else as a list. */
const only = (s, l) => s.options.length > 2 && [...s.options].every(o => l.includes(o.value));
const isKinds = s => only(s, Object.keys(COLORS)), isCurs = s => only(s, CURS), rich = s => listsAccts(s) || listsCats(s);
const picOf = k => `<svg class="pic" viewBox="0 0 32 32" aria-hidden="true">${PIC[k]}</svg>`;
const KIND_ART = {
  Cash: CASH_ART.bills, Savings: CASH_ART.coins, 'E-wallet': picOf('phone'), Bank: picOf('bank'), Investment: picOf('grow'), Insurance: picOf('shield'),
  'Credit card': '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="10" width="40" height="28" rx="5" fill="#3d5afe"/><path fill="#1b2a6b" d="M4 16h40v6H4z"/><rect x="9" y="27" width="9" height="6" rx="1.500" fill="#ffc93c"/><path fill="#c5cffb" d="M27 28h12v3H27z"/></svg>',
};
const curNames = (() => { try { return new Intl.DisplayNames('en', { type: 'currency' }) } catch (e) { return null } })(), curName = c => curNames?.of(c) || c;
const optArt = (s, v) => isKinds(s) ? `<span class="ic kia" style="--c:${COLORS[v]}">${KIND_ART[v]}</span>` : isCurs(s) ? `<span class="cui${SYM[v].length > 2 ? ' sm' : ''}">${esc(SYM[v])}</span>` : '';
const isSmall = s => s.matches('.amt select, .kind');
/* what it held when its button was last drawn, to notice choices that are filled in later */
const optSig = s => s.value + '|' + [...s.options].map(o => o.value + '=' + o.text).join('|');
function pickPlain(s) {
  const l = [...s.options], cur = isCurs(s), at = o => `type="button" data-v="${esc(o.value)}" ${press(o.value === s.value)}`;
  if (cur || isKinds(s)) return `<div class="tpc opt">${l.map(o => `<button ${at(o)}>${optArt(s, o.value)}<b>${esc(o.text)}</b>${cur ? `<span class="small mut">${esc(curName(o.value))}</span>` : ''}</button>`).join('')}</div>`;
  return `<div class="opl">${l.map(o => `<button ${at(o)}><span>${esc(o.text)}</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.500l4 4 8-9"/></svg></i></button>`).join('')}</div>`;
}
