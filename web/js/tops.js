/* The small menus at the top of Accounts, Records and Debts: what is used now and then, behind one button. */
const moreBtn = (a, say) => `<button type="button" class="b dotb" data-a="${a}" aria-haspopup="dialog" aria-label="${say}">${icon('more')}</button>`;
/* l: [action, icon, color, name, what it does, value]. more: anything below the choices */
function topMenu(title, l, more = '') {
  const d = $('#cal'); d.innerHTML = `<div class="shh"><h2 id="calT">${title}</h2>${xBtn}</div>${l.map(([a, i, c, n, x, v = '']) => `<button type="button" class="line" data-t="${a}" data-v="${v}"><span class="ic" style="--c:${c}">${icon(i)}</span><span><span class="t">${n}</span><span class="small mut">${x}</span></span></button>`).join('')}${more}`;
  d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (e.target === d) return d.close(); if (!b) return; if (b.dataset.a === 'help') return ACT.help(b.dataset, b); d.close(); if (b.dataset.t) ACT[b.dataset.t](b.dataset, b) };
  d.onclose = () => { d.onclose = d.onclick = null }; d.showModal();
}
Object.assign(ACT, {
  acctMenu: () => {
    const out = live().filter(noNet).length, arch = S.accounts.filter(a => a.archived).length, tiles = S.acctView === 'tiles';
    topMenu('Accounts', [['acctEdit', 'plus', '#0b57d0', 'Add account', 'A bank, e-wallet, card or cash'], ['reorder', 'grip', '#6a3fc0', 'Reorder', 'Drag accounts and groups into place'], tiles ? ['acctView', 'list', '#0a7a6c', 'Show as a list', 'One account on each line', 'list'] : ['acctView', 'tiles', '#0a7a6c', 'Show as tiles', 'Smaller boxes, side by side', 'tiles']],
      `<div class="row tpn"><span class="small mut">${live().length - out} accounts in net${out ? `, ${out} left out` : ''}${arch ? `, ${arch} archived` : ''}</span>${hq('net')}</div>`);
  },
  recMenu: () => { const n = filtered().length; topMenu('Records', [['csv', 'topup', '#1b7a4b', 'Export these', `${nRec(n)} in a CSV file, for a spreadsheet`]], `<div class="row tpn"><span class="small mut">Finding, copying and deleting records</span>${hq('records')}</div>`) },
  holdMenu: () => topMenu('Hold money', [['forIn', 'plus', '#0a7a6c', 'They gave me money', 'It goes into one of your accounts now'], ['addPerson', 'ppl', '#b26a00', 'Already holding some', 'Only set the amount, no new record']], `<div class="row tpn"><span class="small mut">Money in your accounts that belongs to someone else</span>${hq('hold')}</div>`),
});
