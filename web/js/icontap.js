/* On Records, tapping a record's icon shows only that kind: its category, or all transfers, adjustments and so on.
   Search, dates and account stay as they are. Tapping an icon again, or the × above the list, goes back to where the list was. */
let iconAt = 0; // where the list was before
const ICKIND = { transfer: ['Transfers', 'swap', '#0a5cff'], person: ['For someone', 'ppl', '#5a4fcf'], adjust: ['Adjustments and value changes', 'tool', '#5b6370'], expense: ['Expenses', 'pie', '#c8341f'], income: ['Income', 'pie', '#1b7a4b'], tell: ['Added with Tell', 'pie', '#5a4fcf'] };
const icOnly = (type, cat, y) => { Object.assign(V, { type, cat, n: 80 }); render(); scrollTo(0, y) };
const iconOff = () => { const y = iconAt; iconAt = 0; icOnly('', '', y) };
ACT.iconOff = iconOff;
const recsIcon = VIEW.recs;
VIEW.recs = function () {
  const h = recsIcon.call(this); if (!V.type && !V.cat) return h;
  const [n, i, c] = ICKIND[V.type] || [], names = [V.cat.replace(/^#/, ''), n].filter(Boolean).join(', ');
  return `<div class="only"><button type="button" class="chip" data-a="iconOff" aria-label="Showing only ${esc(names)}. Show all kinds again">${V.cat && V.cat[0] !== '#' ? catIc(V.cat) : n ? `<span class="ic" style="--c:${c}">${icon(i)}</span>` : ''}<span>Only <b>${esc(names)}</b></span><i aria-hidden="true">×</i></button></div>${h}`;
};
document.addEventListener('click', e => {
  const ic = tab === 'records' && !RS && e.target.closest?.('#recs .tx[data-a=edit]>.ic'), t = ic && T.get(ic.parentElement.dataset.id); if (!t) return;
  e.stopPropagation(); e.preventDefault(); const own = t.type === 'expense' || t.type === 'income', type = own ? '' : t.type, cat = own ? t.cat : '';
  if (V.cat === cat && V.type === type) return iconOff(); if (!V.type && !V.cat) iconAt = scrollY; icOnly(type, cat, 0);
}, true);
