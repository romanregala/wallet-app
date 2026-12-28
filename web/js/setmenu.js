/* Settings: a short menu that opens one part at a time. On a phone a part takes the whole page; on a computer the menu stays beside it. */
const catPart = () => {
  const cats = k => `<h3 style="margin:14px 0 8px">${k === 'expense' ? 'Expenses' : 'Income'}</h3><div class="chips">${S.cats[k].map(c => `<button class="chip" data-a="catEdit" data-k="${k}" data-v="${esc(c)}">${pic(c)}${esc(c)}</button>`).join('')}${addBtn('Add category', `data-a="catEdit" data-k="${k}"`)}</div>${S.hiddenCats[k]?.length ? `<p class="small mut" style="margin:8px 0">Hidden. Tap to bring back.</p><div class="chips">${S.hiddenCats[k].map(c => `<button class="chip" data-a="catShow" data-k="${k}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}`;
  return `<div class="panel"><h2>Categories</h2><p class="small mut">What the money was for. Tap one to rename or hide it.</p>${cats('expense')}${cats('income')}</div>`;
};
const labPart = () => `<div class="panel"><h2>Labels</h2><p class="small mut" style="margin:4px 0 10px">Tap one to rename it or change its color.</p><div class="chips">${S.labels.map(l => `<button class="chip lab" ${labCss(l.name)} data-a="labEdit" data-v="${esc(l.name)}">${esc(l.name)}${l.off ? ' <small>past</small>' : ''}</button>`).join('')}${addBtn('Add label', 'data-a="labEdit"')}</div><label style="margin:14px 0 0">On a trip now? New records get this label<select id="trip"><option value="">Not on a trip</option>${opts(S.labels.map(l => l.name), S.trip)}</select></label></div>`;
const tplPart = () => `<div class="panel"><div class="row"><h2>Templates</h2><span class="sp"></span><button class="b s" data-a="tplEdit">Edit</button></div>${tplPanel()}</div>`;
const ratePart = () => `<div class="panel"><div class="row"><h2>Exchange rates</h2><span class="sp"></span>${window.Phone ? '' : '<button class="b s p" data-a="ratesGet">Get latest rates</button>'}</div><p class="small mut">${S.ratesAt ? `Last looked up ${esc(fdate(S.ratesAt))}. ` : ''}${window.Phone ? 'Type how many pesos one unit is worth.' : 'Claude searches the web, using your Claude usage. You check the rates before they’re saved.'}</p><div class="g2" style="margin-top:8px">${Object.keys(S.rates).map(c => `<label>1 ${esc(c)} in pesos<input data-rate="${esc(c)}" inputmode="decimal" value="${esc(S.rates[c])}"></label>`).join('')}</div></div>`;
const DATA_DO = [['csvAll', 'list', 'Export records', 'A CSV file, for a spreadsheet'], ['backup', 'topup', 'Download a backup', 'Everything, so you can restore it later'], ['import', 'plus', 'Import a file', 'A backup replaces everything. A BudgetBakers export only adds what’s new']];
const dataPart = () => `<div class="panel"><h2>Your data</h2><p class="small mut" style="margin:4px 0 6px">${T.size.toLocaleString()} records, ${window.Phone ? 'kept on this device' : 'private to your Claude account'}.</p>${DATA_DO.map(([a, i, t, x]) => `<button type="button" class="line" data-a="${a}"><span class="ic" style="--c:#4a5568">${icon(i)}</span><span><span class="t">${t}</span><span class="small mut">${x}</span></span></button>`).join('')}${window.Phone?.dataMore?.() || ''}</div>`;
const nOf = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + 's'}`;
Object.assign(P, {
  brush: 'M4 20c3 0 5-1 5-3.500a2.500 2.500 0 0 0-5 0c0 1.500-.500 2.500-2 3zM9 14L19 4l2 2-10 10', tagS: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500v.100',
  globe: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', disk: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
});
/* key, name (also what Search looks for), icon, color, what it says under the name, the part itself */
const SETS = [
  ['How it looks', [['look', 'Theme', 'brush', '#7a3f9d', () => `${SKINS.find(x => x[0] === skinNow())[1]}, ${{ light: 'light', dark: 'dark' }[S.look] || 'automatic'}`, () => VIEW.look()]]],
  ['Adding records', [
    ['cats', 'Categories', 'pie', '#a8481f', () => `${S.cats.expense.length} expense, ${S.cats.income.length} income`, catPart],
    ['labels', 'Labels', 'tagS', '#0a6a8a', () => S.trip ? 'On now: ' + S.trip : nOf(S.labels.length, 'label') + ' for trips', labPart],
    ['tpl', 'Templates', 'star', '#b26a00', () => S.templates.length ? nOf(S.templates.length, 'shortcut') + ' for records' : 'None yet', tplPart],
    ['tell', '✨ Tell', '', '#8a5a00', () => TELL_MODES.find(x => x[0] === tellMode())[1], () => tellSettings()]]],
  ['Money and data', [
    ['rates', 'Exchange rates', 'globe', '#0b57d0', () => S.rates.USD ? `1 US dollar is ${money(S.rates.USD)}` : nOf(Object.keys(S.rates).length, 'currency', 'currencies'), ratePart],
    ['data', 'Your data', 'disk', '#1b7a4b', () => 'Export, backup and import', dataPart]]],
];
const setAll = () => SETS.flatMap(x => x[1]), setWide = () => innerWidth > 860;
function setMenu() {
  const wide = setWide(), on = setAll().find(x => x[0] === V.set) || (wide ? setAll().find(x => x[0] !== 'help') : null), part = on ? on[5]() : '';
  if (on && !wide) return `<button class="b s backp" data-a="setBack">${icon('back')}All settings</button>${part}`;
  const row = ([k, n, i, c, say]) => `<button type="button" class="line" data-a="setOpen" data-v="${k}" ${wide ? press(on[0] === k) : ''}><span class="ic" style="--c:${c}">${i ? icon(i) : '✨'}</span><span><span class="t">${n.replace('✨ ', '')}</span><span class="small mut">${esc(say())}</span></span><span class="chev">${icon('chev')}</span></button>`;
  const menu = SETS.map(([t, l]) => `<h3 class="smh">${t}</h3><div class="panel smp">${l.map(row).join('')}</div>`).join('');
  return wide ? `<div class="smw"><nav aria-label="Settings">${menu}</nav><div>${part}</div></div>` : menu;
}
const setGo = k => { V.set = k; render(); scrollTo(0, 0) };
Object.assign(ACT, { setOpen: d => setGo(d.v), setBack: () => { const k = V.set; setGo(''); $(`[data-a=setOpen][data-v="${k}"]`)?.focus({ preventScroll: true }) } });
let setW = setWide(); addEventListener('resize', () => { if (setW !== setWide()) { setW = setWide(); if (tab === 'settings') render() } });
