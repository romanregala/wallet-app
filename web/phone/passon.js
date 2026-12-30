/* Share Wallet, in Settings: the app's link, and a small file with what Wallet learned about shops, bills and Tell's shortcuts, for
   someone else's Wallet. The file never holds records, amounts, accounts, account digits or people, and it is only made when I pick
   what goes in. { wallet: 'learned', v: 1, shops: [{ as, note, cat }], bills: [{ k, note, cat }], words: [[short, meaning]] } */
const PASS_RAW = 'https://raw.githubusercontent.com/romanregala/wallet-app/main/app/', PASS_WEB = 'https://romanregala.github.io/wallet-app/web/', PASS_MAX = 400;
/* whether a text may name a person or one of my accounts, or holds a number that could be an account's */
function passPrivate(...l) {
  const who = new Set([...people().map(p => p.name), ...S.people.map(p => p.name), ...S.labels.flatMap(x => x.who || [])].map(norm).filter(n => n.length > 1)), mine = new Set(S.accounts.map(a => norm(a.name)));
  return l.some(s => { const t = norm(s), z = shopKey(t); return mine.has(t) || /\d{4}|\*{2}|•/.test(String(s).replace(/[\s-]/g, '')) || [...who].some(n => (' ' + t + ' ').includes(' ' + n + ' ') || !/\s/.test(t) && n.replace(/ /g, '').length > 4 && z.includes(n.replace(/ /g, ''))) });
}
function passList() {
  const out = []; let left = 0; const add = (kind, d, t, x, pic, on, ...check) => passPrivate(...check) ? left++ : out.push({ kind, d, t, x, pic, on });
  for (const [k, s] of Object.entries(S.shopAs || {})) if (s.note) add('shops', { as: s.as || k, note: s.note, cat: s.cat || '' }, s.as || k, `“${s.note}”${s.cat ? ', ' + s.cat : ''}`, s.cat, true, s.as || k, s.note);
  for (const [k, s] of Object.entries(S.slips?.as || {})) { const p = k.split(':'); if (p.length !== 2 || p[0] !== 'bill') continue; if (s.type !== 'expense') { left++; continue } add('bills', { k, note: s.note || '', cat: s.cat || '' }, s.note || p[1], 'A bill' + (s.cat ? ', ' + s.cat : ''), s.cat, true, p[1], s.note || '') }
  for (const [k, v] of Object.entries(S.nick || {})) add('words', [k, v], `“${k}” in Tell`, 'Means ' + v, '', false, k, v);
  return { l: out, left };
}
const passText = l => JSON.stringify({ wallet: 'learned', v: 1, shops: [], bills: [], words: [], ...Object.fromEntries(['shops', 'bills', 'words'].map(k => [k, l.filter(x => x.kind === k).map(x => x.d)])) }, null, 1);

/* ---- a file from someone else: only these three lists are looked at, and every text is cut and checked ---- */
function passRead(text) {
  let o; try { o = JSON.parse(text) } catch (e) { return null } if (o?.wallet !== 'learned') return null;
  const str = (s, n = 60) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '', arr = k => Array.isArray(o[k]) ? o[k].slice(0, PASS_MAX) : [], safe = k => !(k in Object.prototype);
  const cat = c => S.cats.expense.includes(str(c)) ? str(c) : '';
  return {
    shops: arr('shops').map(x => ({ as: str(x?.as), note: str(x?.note), cat: cat(x?.cat) })).map(x => ({ ...x, k: shopKey(x.as) })).filter(x => x.k.length > 3 && x.note && safe(x.k)),
    bills: arr('bills').map(x => ({ k: str(x?.k, 80), note: str(x?.note), cat: cat(x?.cat) })).filter(x => /^bill:[a-z0-9ñ&/]{3,}$/.test(x.k)),
    words: arr('words').map(x => Array.isArray(x) ? [str(x[0], 20), str(x[1])] : ['', '']).filter(([k, v]) => norm(k) && norm(v) && safe(k)),
  };
}
/* what isn't here yet: something I already named myself always stays */
const passNew = g => { const as = S.slips?.as || {}, have = new Set(Object.keys(S.nick || {}).map(norm)); return { shops: g.shops.filter(x => !Object.hasOwn(S.shopAs || {}, x.k)), bills: g.bills.filter(x => !Object.hasOwn(as, x.k)), words: g.words.filter(([k]) => !have.has(norm(k)) && have.add(norm(k))) } };
function passAdd(n) {
  const was = [S.shopAs, S.slips, S.nick], m = { as: {}, at: {}, ...S.slips };
  if (n.shops.length) S.shopAs = { ...S.shopAs, ...Object.fromEntries(n.shops.map(x => [x.k, { note: x.note, cat: x.cat, as: x.as }])) };
  if (n.bills.length) S.slips = { ...m, as: { ...m.as, ...Object.fromEntries(n.bills.map(x => [x.k, { type: 'expense', note: x.note, cat: x.cat, one: '' }])) } };
  if (n.words.length) S.nick = { ...S.nick, ...Object.fromEntries(n.words) };
  saveS(); return () => { [S.shopAs, S.slips, S.nick] = was; saveS(); render() };
}
let PASSIN = null;
const passSay = n => [[n.shops, 'shop'], [n.bills, 'bill'], [n.words, 'shortcut']].filter(x => x[0].length).map(([l, w]) => nOf(l.length, w)).join(', ').replace(/, ([^,]*)$/, ' and $1');
function passAsk(g) {
  const n = passNew(g), all = n.shops.length + n.bills.length + n.words.length, had = g.shops.length + g.bills.length + g.words.length; PASSIN = n; if (!had) return toast('Nothing in that file could be used');
  const row = (t, x, c) => `<div class="pvr"><span class="pvi">${c ? pic(c) : icon('spark')}</span><span><b>${esc(t)}</b><span class="small mut">${esc(x)}</span></span></div>`;
  openSheet(all ? 'Add what someone shared?' : 'You already have these', all ? `<p class="mut sec">${passSay(n)}, with the name${n.shops.length + n.bills.length ? ' and category' : ''} to use for each.</p>
   <p class="small mut" style="margin:0 0 10px">${had > all ? `${nOf(had - all, 'other')} you already have. Yours stay${had - all === 1 ? 's' : ''} as ${had - all === 1 ? 'it is' : 'they are'}.` : 'Anything you named yourself stays as it is.'}</p>
   <details class="why"><summary>See what’s in it<span class="sp"></span><span class="chev">${icon('chev')}</span></summary>${n.shops.map(x => row(x.as, `“${x.note}”${x.cat ? ', ' + x.cat : ''}`, x.cat)).join('')}${n.bills.map(x => row(x.note || x.k.slice(5), 'A bill' + (x.cat ? ', ' + x.cat : ''), x.cat)).join('')}${n.words.map(([k, v]) => row(`“${k}” in Tell`, 'Means ' + v)).join('')}</details>
   <div class="foot"><button type="button" class="b" data-a="passNo">Not now</button><button type="button" class="b p" data-a="passYes">Add them</button></div>` : `<p class="mut sec">Your Wallet already knows everything in that file, so nothing changes.</p><div class="foot"><button type="button" class="b p" data-a="passNo">OK</button></div>`);
}
const passDone = () => { closeSheet(); if (!T.size && !Phone.store.get('setup') && !Phone.drive.on) welcome() }; // someone who only just installed Wallet still has to choose how to start
const passFile = readFile; readFile = async f => { const text = await f.text(), g = text.length < 3e5 && passRead(text); return g ? passAsk(g) : passFile({ text: async () => text }) };

/* ---- the page and the list to pick from ---- */
let PASS = null;
const passN = () => PASS.l.filter(x => x.on).length, passBtn = () => { const n = passN(), b = $('#pvB'); if (b) { b.disabled = !n; b.textContent = n ? `Send ${nOf(n, 'thing')}` : 'Pick at least one' } };
const PASS_G = [['shops', 'Shops'], ['bills', 'Bills'], ['words', 'Shortcuts in Tell']];
function passSheet() {
  PASS = passList(); const { l, left } = PASS;
  openSheet('What to send', l.length ? `<p class="small mut sec">Turn off anything you’d rather keep to yourself.</p>${PASS_G.map(([k, t]) => { const g = l.filter(x => x.kind === k); return g.length ? `<div class="row pvh"><h3>${t}</h3><span class="sp"></span>${g.length > 1 ? `<button type="button" class="lnk" data-a="passAll" data-v="${k}">All or none</button>` : ''}</div>${g.map(x => `<label class="ck swl pvr"><span class="pvi">${x.pic ? pic(x.pic) : icon('spark')}</span><span><b>${esc(x.t)}</b><span class="small mut">${esc(x.x)}</span></span><input type="checkbox" role="switch" data-pass="${l.indexOf(x)}"${x.on ? ' checked' : ''}></label>`).join('')}` : '' }).join('')}
   <p class="note" style="margin-top:16px"><b>Never included</b><br>Records, amounts, accounts, account numbers and people.${left ? ` ${nOf(left, 'thing')} left out here, because ${left === 1 ? 'it' : 'they'} may name a person or an account.` : ''}</p><div class="foot"><button type="button" class="b p" id="pvB" data-a="passGo"></button></div>`
    : `<p class="empty">${left ? 'Everything learned so far may name a person or an account, so there’s nothing to send.' : 'Nothing yet. When you rename a shop while checking a receipt, or add a shortcut in Tell, it shows here.'}</p>`); if (l.length) passBtn();
}
document.addEventListener('change', e => { const i = e.target.dataset?.pass; if (i === undefined || !PASS) return; PASS.l[+i].on = e.target.checked; passBtn() });
if (native) Phone.shareFile = async (name, text) => { Phone.trip(true); try { await PH.Wallet.shareFile({ name, text }) } finally { Phone.tripOver() } };
const passRow = (a, i, c, t, x) => `<button type="button" class="line" data-a="${a}"><span class="ic" style="--c:${c}">${icon(i)}</span><span><span class="t">${t}</span><span class="small mut">${x}</span></span></button>`;
const passPart = () => `<div class="panel"><div class="row"><h2>Share Wallet</h2>${hq('pass')}</div>${passRow('passApp', 'phoneI', '#0b57d0', 'Send the app', 'The link to install it, or to open it on a computer')}${passRow('passSheet', 'spark', '#7a3fb0', 'Send what Wallet learned', 'Shops, bills and shortcuts, in a small file')}${passRow('import', 'plus', '#1b7a4b', 'Add what someone sent you', 'Pick the file they gave you')}<p class="note" style="margin-top:14px">Your records never go with any of these. The other person starts empty, with their own Google Drive or none.</p></div>`;
Object.assign(ACT, {
  passSheet, passNo: () => { PASSIN = null; passDone() },
  passYes: () => { const n = PASSIN; if (!n) return; PASSIN = null; const undo = passAdd(n); passDone(); render(); toast(`Added ${passSay(n)}`, undo) },
  passAll: d => { const g = PASS.l.filter(x => x.kind === d.v), on = !g.every(x => x.on); for (const x of g) { x.on = on; const e = $(`[data-pass="${PASS.l.indexOf(x)}"]`); if (e) e.checked = on } passBtn() },
  passGo: async () => { const l = PASS.l.filter(x => x.on), text = passText(l); if (!l.length) return; try { if (Phone.shareFile) await Phone.shareFile('wallet-learned.json', text); else { await Phone.saveFile('wallet-learned.json', text); toast('Saved to your downloads. Send it in any chat.') } closeSheet() } catch (e) { toast('The file couldn’t be shared') } },
  passApp: () => sendSheet('Send the app', [['Wallet', `Wallet, a private money tracker.\n\nAndroid phone: open this link, then install the file.\n${PASS_RAW}wallet-${native && me.code || WALLET_VERSIONS[0].code}.apk\nYour phone asks you to allow installing from your browser.\n\nComputer:\n${PASS_WEB}\n\nYou start with an empty Wallet. Your records stay on your device, or in your own Google Drive.`]]),
});
SETS.find(x => x[0] === 'Money and data')[1].push(['pass', 'Share Wallet', 'spark', '#0b57d0', () => 'The app, or what it learned', passPart]);
HELP.splice(HELP.findIndex(h => h.k === 'backup'), 0, { k: 'pass', g: 'dev', i: 'spark', c: '#0b57d0', t: 'Share Wallet with someone', x: 'The app, and what it learned', why: 'So someone else’s Wallet already knows the shops and bills you taught yours.',
  how: ['In <b>Settings</b>, open <b>Share Wallet</b>. <b>Send the app</b> gives them the link.', 'Tap <b>Send what Wallet learned</b>, turn off anything you’d rather keep, and send the file in a chat or email.', 'They save the file, open <b>Share Wallet</b> on their side, and tap <b>Add what someone sent you</b>.'],
  ex: 'You named a bus company “City bus”. Their next ticket from it gets that name and category too.', not: 'This doesn’t share your records. To use the same records on two of your own devices, use Google Drive.', words: 'send brother friend family install link learned shops file', go: setHelp('pass') });
