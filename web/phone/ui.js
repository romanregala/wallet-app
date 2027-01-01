/* What the phone version adds to the app: its settings, first start, reminders, updates, saving files, the camera and the back button. */
Object.assign(P, { lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5zM12 15v2', cloud: 'M7 18a4 4 0 0 1-.500-8A6 6 0 0 1 18 11a3.500 3.500 0 0 1-.500 7z', phoneI: 'M7 3h10v18H7zM11 18h2' });
const PH = Phone.plug, native = Phone.native, DEV = native ? 'phone' : 'computer', NONET = native ? 'No signal' : 'No internet', sw = (k, on, t, x) => `<label class="ck swl"><input type="checkbox" role="switch" data-ph="${k}"${on ? ' checked' : ''}> <span>${t}<span class="small mut">${x}</span></span></label>`;
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : fdate(dstr(new Date(t))) };

/* ---- what the corner of the screen says ---- */
Phone.state = () => { const d = Phone.drive, n = Phone.unsynced(); return pend.size ? ['', 'Saving…'] : !d.on ? ['ok', 'On this ' + DEV] : d.need ? ['warn', 'Sign in again'] : d.err ? ['warn', 'Drive problem'] : d.busy && !d.quiet ? ['', 'Syncing…'] : n ? ['ok', 'Saved, Drive later'] : ['ok', 'Synced'] };
Phone.note = () => pend.size && [...pend.values()].some(p => p.bad) ? `Something could not be saved on this ${DEV}. Check that it isn’t full.` : Phone.drive.need ? `Google wants you to sign in again. Your records are safe on this ${DEV}. Open Settings, then Google Drive.` : '';
Phone.show = () => { if (!ready) return; tellSync(); if (tab === 'settings' && V.set === 'drive' && $('#sheet').hidden && !document.querySelector('dialog[open]') && !document.activeElement?.closest?.('#view input')) render() };
Phone.synced = () => { if (Object.keys(waiting).length) sendWaiting() };
Phone.driveErr = e => ({ server_not_connected: `Sign in to Google Drive in Settings. The photo waits on this ${DEV}.`, 'sign-in': `Google wants you to sign in again. The photo waits on this ${DEV}.`, offline: `${NONET}. The photo waits on this ${DEV} and goes up later.` })[e?.code] || (e?.status === 404 ? 'This photo was saved before you moved to this app. Open it in Google Drive.' : '');

/* ---- a picture or page from another site, for account icons (acctIcon.js) ---- */
if (native) Phone.getUrl = async (url, as) => { const r = await capacitorExports.CapacitorHttp.get({ url, responseType: as, connectTimeout: 8000, readTimeout: 8000 }); if (r.status !== 200) throw Error('status ' + r.status); return { data: r.data, url: r.url, type: r.headers?.['Content-Type'] || r.headers?.['content-type'] || '' } };

/* ---- files ---- */
if (native) Phone.share = async text => { Phone.trip(true); try { await PH.Wallet.share({ text }) } finally { Phone.tripOver() } };
Phone.saveFile = async (name, data) => { if (native) { Phone.trip(true); const r = await PH.Wallet.saveFile({ name, data, type: /csv$/.test(name) ? 'text/csv' : /html$/.test(name) ? 'text/html' : 'application/json' }).finally(Phone.tripOver); if (!r.ok) throw 0; return } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000) };
if (native) ACT.rcShot = async () => {
  Phone.trip(true); let r; try { r = await PH.Camera.takePhoto({ quality: 90, correctOrientation: true, saveToGallery: false }) } catch (e) { if (!/cancel/i.test(e.message || '')) toast('The camera couldn’t open. ' + (e.message || '')); return } finally { Phone.tripOver() }
  const b = await (await fetch(r.webPath || capacitorExports.Capacitor.convertFileSrc(r.uri))).blob(); if (F) addPhotos([new File([b], 'photo.jpg', { type: 'image/jpeg' })]);
};
/* one copy a day for the last seven days, in case a restore or a sync goes wrong */
const copyName = n => `wallet-copy-${n}.json`;
async function dayCopy() { if (!native || !T.size || Phone.store.get('copied') === today()) return; try { await PH.Filesystem.writeFile({ path: copyName(new Date().getDay()), directory: 'DATA', encoding: 'utf8', data: backup() }); await Phone.store.keep('copied', today()) } catch (e) { console.warn('copy', e.message) } }
Phone.dataMore = () => native ? `<button type="button" class="line" data-a="copies"><span class="ic" style="--c:#4a5568">${icon('phoneI')}</span><span><span class="t">Earlier copies on this phone</span><span class="small mut">One for each of the last seven days</span></span></button>` : '';
async function copiesSheet() {
  const l = []; for (let n = 0; n < 7; n++) try { const b = readBackup((await PH.Filesystem.readFile({ path: copyName(n), directory: 'DATA', encoding: 'utf8' })).data); if (b) l.push([n, b]) } catch (e) { }
  l.sort((a, b) => b[1].exported.localeCompare(a[1].exported));
  openSheet('Earlier copies', `<p class="small mut sec">Pick one to go back to it. You’re asked before anything is replaced.</p>${l.map(([n, b]) => `<button type="button" class="item row" data-a="copyUse" data-v="${n}"><b>${esc(new Date(b.exported).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }))}</b></button>`).join('') || '<p class="empty">No copies yet. The first is made today.</p>'}`);
}
Object.assign(ACT, { copies: copiesSheet, copyUse: async d => readFile({ text: async () => (await PH.Filesystem.readFile({ path: copyName(d.v), directory: 'DATA', encoding: 'utf8' })).data }) });

if (native) { // files from Drive or Downloads don't always carry the right type, so none are greyed out
  $('#file').removeAttribute('accept');
  const bars = capacitorExports.registerPlugin('SystemBars'), was = showLook; let shown = ''; // the clock and battery stay readable in both looks
  showLook = () => { was(); const v = isDark() ? 'DARK' : 'LIGHT'; if (v !== shown) { shown = v; Promise.resolve(bars?.setStyle?.({ style: v })).catch(() => {}) } };
}

/* ---- bringing the records over ---- */
const checkSheet = () => { if (S.hide && !LK.cfg.eye) { S.hide = false; saveS() } openSheet('Compare your balances', `<p class="note"><b>${T.size.toLocaleString()} records</b> are here now. Open your Wallet in Claude beside this and compare. Every balance should be the same.</p>${S.accounts.filter(a => !a.archived).map(a => `<div class="row" style="padding:10px 0;border-top:1px solid var(--line)"><span>${esc(a.name)}</span><span class="sp"></span><b class="num">${balTxt(a)}</b></div>`).join('')}<div class="foot"><button type="button" class="b p" data-a="close">They match</button></div>`) };
const wasRestore = ACT.doRestore; ACT.doRestore = async (d, b) => { await wasRestore(d, b); await Phone.store.keep('setup', true); checkSheet() };
const welcome = () => openSheet('Welcome to Wallet', `<p class="sec">Your records are kept on this ${native ? 'phone' : 'computer'}. With Google Drive on, a copy also goes to your own Drive, and your other devices get the same records.</p>
  <button type="button" class="b p wide" data-a="drvIn">Sign in with Google</button><p class="small mut" style="margin:6px 0 16px">If Wallet is already in your Drive, everything comes back.</p>
  <button type="button" class="b wide" data-a="import">Bring in a backup file</button><p class="small mut" style="margin:6px 0 16px">From Wallet in Claude: Settings, Your data, Download a backup.</p>
  <button type="button" class="lnk" data-a="fresh">Start empty</button>`);
ACT.fresh = () => { Phone.store.keep('setup', true); closeSheet() };

/* ---- Google Drive ---- */
const OFTEN = [[30, 'Every 30 seconds'], [60, 'Every minute'], [300, 'Every 5 minutes'], [900, 'Every 15 minutes'], [0, 'Only when I open Wallet or add something']];
const drivePart = () => { const d = Phone.drive, n = d.on ? Phone.unsynced() : 0; return `<div class="panel"><h2>Google Drive</h2><p class="small mut" style="margin:4px 0 12px">Wallet saves on this ${native ? 'phone' : 'computer'} first, then copies to a folder named Wallet in your Drive. It can’t see your other files.</p>
  ${d.on ? `<p class="note"><b>${esc(d.who)}</b><br>${d.busy && !d.quiet ? 'Syncing now…' : d.need ? 'Google wants you to sign in again.' : d.err ? esc(d.err) : navigator.onLine === false ? `${NONET}. ${n ? nOf(n, 'change') + ' will go up later.' : ''}` : n ? nOf(n, 'change') + ' waiting to go up.' : 'Everything is in your Drive.'}${d.at ? `<br><span class="small mut">Last synced ${esc(ago(d.at))}</span>` : ''}</p><div class="row"><button type="button" class="b p" data-a="${d.need ? 'drvIn' : 'drvNow'}"${d.busy && !d.quiet ? ' disabled' : ''}>${d.need ? 'Sign in again' : 'Sync now'}</button><button type="button" class="b" data-a="drvOff">Turn off</button></div><label style="margin-top:18px">Look for changes from your other devices<select data-ph="often">${OFTEN.map(([v, t]) => `<option value="${v}"${d.every === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label><p class="small mut" style="margin-top:8px">While Wallet is on the screen. What you add here goes up within seconds, whatever you choose.</p>` : `<button type="button" class="b p" data-a="drvIn">Sign in with Google</button>`}</div>` };
Object.assign(ACT, {
  drvIn: async (d, b) => { b.disabled = true; const t = b.textContent; b.textContent = 'Signing in…'; Phone.trip(); try { await Phone.signIn(); await Phone.store.keep('setup', true); if (!$('#sheet').hidden) closeSheet(); toast('Google Drive is on') } catch (e) { if (b.isConnected) { b.disabled = false; b.textContent = t } if (e.code !== 'cancelled') toast(e.code === 'offline' ? NONET + '. Try again when you’re online.' : 'Google said: ' + e.message) } finally { Phone.tripOver() } Phone.show() },
  drvNow: () => Phone.sync(), drvOff: () => sure('Turn off Google Drive?', 'Your records stay on this device and in your Drive, but new ones no longer sync.', 'Turn off', () => Phone.signOut()),
});

/* ---- Security ---- */
const LK = Phone.lock;
const AGAIN = native ? [[0, 'Every time I come back'], [.5, 'After 30 seconds away'], [1, 'After 1 minute away'], [2, 'After 2 minutes away'], [5, 'After 5 minutes away'], [15, 'After 15 minutes away']] : [[1, 'After 1 minute without using Wallet'], [5, 'After 5 minutes without using Wallet'], [15, 'After 15 minutes without using Wallet'], [60, 'After 1 hour without using Wallet'], [0, 'Only when Wallet opens']];
const lockPart = () => `<div class="panel"><h2>Security</h2>${sw('open', LK.cfg.open, 'Lock Wallet when it opens', native ? 'Asks for your fingerprint or PIN' : 'Asks for your PIN')}${sw('eye', LK.cfg.eye, 'Ask before showing hidden amounts', 'Hiding them never asks')}${native ? sw('finger', LK.cfg.finger, 'Use fingerprint', 'When off, only your PIN works') : ''}${sw('hidden', LK.cfg.hidden, 'Start with amounts hidden', 'Each time Wallet opens')}
  ${LK.cfg.open || native && LK.cfg.hidden ? `<label style="margin-top:14px">${native ? 'After switching to another app, ' + (LK.cfg.open ? LK.cfg.hidden ? 'lock and hide amounts' : 'lock again' : 'hide amounts again') : 'Ask again'}<select data-ph="after">${AGAIN.map(([v, t]) => `<option value="${v}"${LK.cfg.after === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
  ${LK.cfg.open || LK.cfg.eye ? '<button type="button" class="b" data-a="pinNew" style="margin-top:14px">Change PIN</button>' : ''}<p class="small mut" style="margin-top:14px">${native ? 'For this phone only. The lock protects Wallet here, not the copy in your Google Drive.' : 'For this computer only. It keeps people who use your computer from looking at Wallet. It doesn’t scramble what is saved in the browser, and the copy in your Google Drive has your Google password.'}</p></div>`;
async function lockSet(k, v) {
  const c = LK.cfg, guarded = c.open || c.eye; let ok = true;
  if (!native && v === true && (k === 'open' || k === 'eye') && !guarded && !Phone.store.get('account')) { toast('Sign in to Google Drive first. That’s how you reset a forgotten PIN.'); return render() }
  if (k !== 'hidden') { if (guarded) ok = await LK.ask('Change security settings'); else if ((k === 'open' || k === 'eye') && v) ok = await LK.newPin() }
  if (ok) { c[k] = v; LK.save() } render();
}
ACT.pinNew = async () => { if (await LK.ask('Change your PIN') && await LK.newPin()) toast('PIN changed') };
/* whether amounts are hidden is each device's own: showing them on one must not show them on another */
const plainUp = upgrade; upgrade = s => { const r = plainUp(s); r.hide = ready ? !!S.hide : !!local.get('pl2-hide'); return r };
/* showing amounts, and the ways around it, ask first */
const gate = (a, title) => { const was = ACT[a]; if (was) ACT[a] = async (...x) => { if (S.hide && LK.cfg.eye && !await LK.ask(title)) return; return was(...x) } };
gate('eye', 'Show amounts'); for (const a of ['edit', 'csv', 'csvAll', 'backup', 'copyUse']) gate(a, 'Amounts are hidden');

/* ---- Reminders: planned payments, on the day at the chosen time. Reminders.java shows them, one for each payment,
   and keeps what was marked as paid there until Wallet is open and makes the record. ---- */
const RM = () => ({ on: false, at: '08:00', before: false, amt: !(LK.cfg.open || LK.cfg.eye), ...Phone.store.get('remind') });
const remindPart = () => { const r = RM(); return `<div class="panel"><h2>Reminders</h2>${sw('rOn', r.on, 'Remind me of planned payments', 'On the day they’re due')}${r.on ? `<label style="margin:12px 0">Time<input type="time" data-ph="rAt" value="${esc(r.at)}"></label>${sw('rBefore', r.before, 'Also the day before', 'At the same time')}${sw('rAmt', r.amt, 'Show the amount and account', 'Off shows only the name')}` : ''}<div style="margin-top:14px">${sw('icon', iconOn(), 'Number on Wallet’s icon', 'Payments due today or late')}</div><p class="small mut" style="margin-top:12px">Tap <b>Paid</b> on a reminder and Wallet adds the record the next time you open it. Bills without a fixed amount show <b>Open</b> instead. Open Wallet at least once a month so new ones can be set. Your phone may show them a few minutes late.</p></div>` };
/* The number on the app's icon. Android shows one only while the app has a notification, so the phone part (IconCount.java) keeps a
   silent one, and counts again by itself during the day from the dates it gets here. */
const iconOn = () => Phone.store.get('icon') ?? true;
const iconSend = () => PH.Wallet.iconCount({ on: iconOn(), days: due(60).filter(outgoing).map(p => p.date).sort().slice(0, 200) });
let remT; async function remind() {
  if (!native || !ready) return; const r = RM(), N = PH.LocalNotifications; const old = (await N.getPending()).notifications; if (old.length) await N.cancel({ notifications: old.map(x => ({ id: x.id })) }); if (!r.on) return;
  const at = d => +new Date(`${d}T${r.at}:00`), list = [], l = due(35).filter(outgoing);
  for (const p of l) {
    const a = acct(p.acct), fixed = +p.amt > 0 && !!a && !(p.type === 'transfer' && !acct(p.to)), x = { key: p.id + '|' + p.date, id: p.id, date: p.date, name: p.name, on: fdate(p.date, { month: 'short', day: 'numeric' }), text: [r.amt && fixed && `${money(p.amt, p.cur)} from ${a.name}`, !r.amt && fixed && 'Tap Paid when it’s done', !fixed && 'Open it to enter the amount'].find(Boolean), pay: fixed };
    list.push({ ...x, title: `${p.name} is due today`, snooze: true, at: at(p.date) }); if (r.before) list.push({ ...x, title: `${p.name} is due tomorrow`, snooze: false, at: at(dstr(new Date(Date.parse(p.date + 'T12:00') - 864e5))) });
  }
  await PH.Wallet.reminders({ list: r.on ? list.filter(x => x.at > Date.now()).sort((a, b) => a.at - b.at).slice(0, 60) : [], open: r.on ? l.map(p => p.id + '|' + p.date) : [] });
}
/* Paid on a reminder: the record is made here, once Wallet is open and unlocked, and has the other devices' changes when it can */
let markT = 0, marking = false;
async function paidIn() {
  clearTimeout(markT); if (!ready || marking) return; const { list = [] } = await PH.Wallet.paidMarks?.() || {}; if (!list.length) return; if (LK.on() || document.documentElement.dataset.locked !== undefined || document.hidden) { markT = setTimeout(paidIn, 500); return }
  marking = true;
  try {
    if (Phone.drive.on && !Phone.drive.need && navigator.onLine) { Phone.sync(true); for (let i = 0; i < 40 && Phone.drive.busy; i++) await new Promise(r => setTimeout(r, 200)) }
    await practOver(); const done = [], odd = []; for (const m of list.sort((a, b) => a.date.localeCompare(b.date))) { const p = byId('plans', m.id), v = p && +p.amt, a = p && acct(p.acct); if (!p || p.next > m.date) continue; if (!(v > 0) || !a || p.type === 'transfer' && !acct(p.to)) { odd.push(p.name); continue } done.push({ p, ...planLog(p, v, a, m.day) }) } // a later date means it was already recorded, here or on another device
    for (let i = 0; i < 25 && pend.size; i++) await new Promise(r => setTimeout(r, 200)); await PH.Wallet.paidAdded({ keys: list.map(m => m.key) });
    if (odd.length) toast(`Open ${andList(odd)} in Planned to finish it`); else if (done.length) toast(done.length === 1 ? `${done[0].p.name} added, ${money(done[0].x.amt, done[0].x.cur)}` : `${done.length} payments added`, () => { for (const d of done.reverse()) d.undo() });
  } catch (e) { console.warn('paid', e.message) } finally { marking = false }
}
PH.Wallet?.addListener('paid', () => setTimeout(paidIn, 300));

/* ---- the widget on the home screen. The amount is handed over only when that is on, as anyone can see that screen ---- */
const widAmt = () => !!Phone.store.get('widget')?.amt;
function widSend() {
  if (PRACT) return;
  if (!native || !ready) return; const s = safe(), amt = widAmt() && s, now = s?.date === today(), until = s ? payTxt(s) : '';
  return PH.Wallet.widget?.({ label: s ? now ? 'Safe to spend, payday today' : 'Safe to spend, until ' + until : 'Safe to spend', big: amt ? s.left < 0 ? money(-s.left) + ' short' : money(s.left) : '', sub: amt && s.left >= 0 && !now ? `About ${roundly(s.day)} a day` : amt ? 'Tap to open Wallet' : '', until: s?.date || '', asOf: 'As of ' + fdate(today(), { month: 'short', day: 'numeric' }) });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) widSend() });
async function widSet(v) { if (v && S.hide) { toast('Show your amounts first, with the eye at the top'); return render() } await Phone.store.keep('widget', { amt: v }); render(); widSend() }
const widPart = () => `<div class="panel"><div class="row"><h2>Home screen</h2>${hq('widget')}</div><p class="small mut" style="margin:4px 0 12px">A widget with what’s safe to spend, and buttons for Scan, Tell and Expense.</p><button type="button" class="b p" data-a="widAdd">Add the widget</button><div style="margin-top:6px">${sw('wAmt', widAmt(), 'Show the amount on it', 'Anyone who sees your screen can read it')}</div><p class="small mut" style="margin-top:12px">The amount is from the last time Wallet was open. ${safe() ? '' : 'It needs a payday: set one in Planned first. '}You can also hold Wallet’s icon for Scan receipts, Tell, New expense and New transfer.</p></div>`;
ACT.widAdd = async () => { await widSend(); const { ok } = await PH.Wallet.widgetAdd(); if (!ok) toast('Hold an empty spot on your home screen, tap Widgets, then find Wallet') };
Phone.onChange = () => { clearTimeout(remT); remT = setTimeout(() => { if (!native || !ready || PRACT) return; iconSend().catch(e => console.warn('icon', e.message)); remind().catch(e => console.warn('remind', e.message)); Promise.resolve(widSend()).catch(() => { }) }, 4000) };
async function iconSet(v) { if (v && (await PH.LocalNotifications.requestPermissions()).display !== 'granted') { toast('Allow notifications for Wallet in your phone’s settings first'); return render() } await Phone.store.keep('icon', v); render(); await iconSend(); Phone.onChange() }
async function remSet(k, v) { const r = RM(); if (k === 'on' && v && (await PH.LocalNotifications.requestPermissions()).display !== 'granted') { toast('Allow notifications for Wallet in your phone’s settings first'); return render() } r[k] = v; await Phone.store.keep('remind', r); render(); Phone.onChange() }

/* ---- Updates ---- */
const FEED = 'https://raw.githubusercontent.com/romanregala/wallet-app/main/app/version.json'; let me = { code: 0, name: '' }, next = null, upMsg = '', upOk = false, upLooking = false, upAt = 0, news = { hours: 3, allowed: true };
const EVERY = [[1, 'Every hour'], [3, 'Every 3 hours'], [12, 'Every 12 hours'], [24, 'Once a day'], [168, 'Once a week'], [0, 'Off']];
const verHtml = v => `<div class="ver"><b>Version ${esc(v.name)}</b>${v.date ? `<span class="small mut">${esc(fdate(v.date))}</span>` : ''}<ul>${v.news.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
/* The versions before this one. It redraws now and then (syncing does that), so an open list stays open. */
let pastOpen = false; document.addEventListener('toggle', e => { if (e.target.matches?.('[data-past]')) pastOpen = e.target.open }, true);
const pastPart = l => l.length ? `<details class="sec" data-past${pastOpen ? ' open' : ''}><summary class="small mut">Earlier versions<span class="chev">${icon('chev')}</span></summary>${l.map(verHtml).join('')}</details>` : '';
/* The top of App updates: one clear state at a time. `load` is the download: how far it is, and whether Android was asked to install it. */
let upLoad = null;
const upHero = (look, pic, title, sub, more = '') => `<div class="uph ${look}"><span class="upi">${icon(pic)}</span><div class="upt" role="status"><b id="upT">${title}</b><span id="upS">${sub}</span></div>${more}</div>`;
const upBar = () => `<div class="upb" role="progressbar" aria-label="Download" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${upLoad.pct}"><i style="width:${upLoad.pct}%"></i></div>`;
function upTop() {
  const you = `You have version ${esc(me.name)}`, go = t => `<button type="button" class="b p" data-a="upGo">${t}</button>`, look = `<button type="button" class="b" data-a="upCheck">${upLooking ? 'Checking…' : upMsg ? 'Try again' : 'Check for update'}</button>`;
  if (upLoad?.done) return upHero('good', 'check', `Version ${esc(next?.name || '')} is downloaded`, 'Android is installing it, and may ask you first. Wallet closes when it’s done. Open it again, and your records are still there.', upBar() + go('Didn’t see it? Try again'));
  if (upLoad) return upHero('go', 'down', `Downloading version ${esc(next?.name || '')}`, `${upLoad.pct}% done. Keep Wallet open.`, upBar());
  if (upMsg) return upHero('bad', 'warn', next ? 'The update didn’t work' : 'Couldn’t check', esc(upMsg), next ? go('Try again') : look);
  if (next) { const n = log.filter(v => v.code > me.code && v.code <= next.code).length; return upHero('go', 'down', `Version ${esc(next.name)} is ready`, you + (n > 1 ? `. This brings ${n} newer versions.` : ''), go('Update now')) }
  return upHero(upOk ? 'good' : '', upOk ? 'check' : 'phoneI', upOk ? 'You’re up to date' : `Wallet ${esc(me.name)}`, upOk ? `Version ${esc(me.name)} is the newest` : 'Installed on this phone', look);
}
function upPart() { // what the update brings on top of the version that is installed
  const ahead = next ? log.filter(v => v.code > me.code && v.code <= next.code) : [], had = log.filter(v => v.code <= me.code), mine = had.find(v => v.code === me.code), past = pastPart(next ? had : had.filter(v => v !== mine));
  const news = next ? (ahead.length ? `<h2>New since your version</h2>${ahead.map(verHtml).join('')}` : `<h2>What’s new</h2><p>${esc(next.news)}</p>`) : mine ? `<h2>In your version</h2>${verHtml(mine)}` : ''; return news || past ? `<div class="panel upn">${news}${past}</div>` : '';
}
const appPart = () => `<div class="panel">${upTop()}</div>${upPart()}<div class="panel"><h2>New version alerts</h2><label style="margin-top:12px">Check by itself and notify me<select data-ph="upNews">${EVERY.map(([v, t]) => `<option value="${v}"${news.hours === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>${news.hours && !news.allowed ? '<p class="note">Notifications are off for Wallet, so it can’t tell you. <button type="button" class="lnk" data-a="upAllow">Allow them</button></p>' : ''}<p class="small mut">${news.hours ? 'Also while Wallet is closed. Your phone picks the exact time, and it needs internet.' : 'Wallet still checks when you open it.'}</p></div>`;
const readLog = l => (Array.isArray(l) ? l : []).filter(v => v?.code > 0 && Array.isArray(v.news)).map(v => ({ code: v.code, name: String(v.name), date: /^\d{4}-\d\d-\d\d$/.test(v.date) ? v.date : '', news: v.news.map(String) })).sort((a, b) => b.code - a.code);
/* Every version and what it brought, newest first. This copy of Wallet knows its own; the download page adds the newer ones. */
const mixLog = l => { const m = new Map(readLog(WALLET_VERSIONS).map(v => [v.code, v])); for (const v of readLog(l)) m.set(v.code, v); return [...m.values()].sort((a, b) => b.code - a.code) }; let log = mixLog();
async function upCheck(asked) {
  if (upLoad && !upLoad.done) return; upLoad = null; upMsg = ''; upAt = Date.now(); if (asked) { upLooking = true; if (tab === 'settings') render() } const had = next?.code; try { const r = await fetch(FEED + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; const v = await r.json(); log = mixLog(v.log); next = v.code > me.code ? v : null; upOk = !next } catch (e) { if (asked) { upOk = false; upMsg = 'Wallet couldn’t reach the download page. Check your connection.' } } upLooking = false;
  if (next && !asked && next.code !== had) upTell(); if (tab === 'settings') render();
}
/* the message with a button that leads here. Behind the lock nobody would see it, so it waits for that. */
function upTell() { if (LK.on()) return setTimeout(upTell, 500); if (next && !(tab === 'settings' && V.set === 'app')) toast(`Version ${next.name} is ready`, toApp, 'See what’s new') }
function toApp() {
  const open = () => { openPop()?.close(); if (!$('#sheet').hidden) closeSheet(); go('settings'); setGo('app') };
  if (Phone.scanning() && SCAN.shots.length) return sure('Stop scanning?', 'The receipts you haven’t saved won’t be added.', 'Yes, stop', () => { SCAN = null; open() });
  if (!$('#sheet').hidden && typedInForm()) return sure('Discard this record?', 'What you typed isn’t saved yet.', 'Yes, discard', open); open();
}
async function upGo(d, b) {
  if (!(await PH.Wallet.canInstall()).yes) return sure('Allow updates?', 'Android asks once whether Wallet may install its own updates. Turn it on, come back, and tap Update now again.', 'Open the setting', () => { Phone.trip(); PH.Wallet.openInstallSetting() }, 'Not now');
  if (upLoad && !upLoad.done || !next) return; upLoad = { pct: 0 }; upMsg = ''; render(); scrollTo({ top: 0, behavior: 'smooth' });
  try { await dayCopy(); await PH.Wallet.update({ url: next.url, sha256: next.sha256 }); upLoad = { pct: 100, done: true } } catch (e) { upLoad = null; upMsg = /damaged|failed \(/i.test(e.message) ? e.message : 'The download stopped. Check your connection.' } if (tab === 'settings') render();
}
Object.assign(ACT, { upCheck: () => upCheck(true), upGo });
async function upNews(hours) { // from Settings, and once by itself when Wallet first has this
  if (hours && !news.allowed) { Phone.trip(); try { await PH.LocalNotifications.requestPermissions() } finally { Phone.tripOver() } }
  news = await PH.Wallet.updateNews({ hours }); if (hours && !news.allowed) toast('Allow notifications for Wallet in your phone’s settings first'); if (tab === 'settings') render();
}
ACT.upAllow = () => upNews(news.hours);
/* a tapped notification, the widget or a shortcut on the icon. It waits until Wallet is unlocked, and never closes a form that is being filled in */
let pageGo = '', pageT = 0;
async function openPage() { const { page } = await PH.Wallet.openedPage(); if (page) { pageGo = page; pageOpen() } }
function pageOpen() {
  clearTimeout(pageT); if (!ready || LK.on() || document.documentElement.dataset.locked !== undefined || document.hidden) { pageT = setTimeout(pageOpen, 200); return } const page = pageGo; pageGo = '';
  if (page === 'app') { toApp(); return upCheck(false) } if (page === 'home' || !page) return; if (!$('#sheet').hidden && ($('#rec') || $('#spF') || $('#scF') || SCAN?.busy || SCAN?.shots.length || !Phone.store.get('setup') && !T.size && !Phone.drive.on)) return page === 'planned' ? 0 : toast('Finish or close what’s open first');
  if ($('#cal').open) $('#cal').close(); if (!$('#sheet').hidden) closeSheet(); practEnd();
  if (page === 'planned') go('planned'); else if (page.startsWith('plan:')) { go('planned'); if (byId('plans', page.slice(5))) planSheet(page.slice(5)) } else if (page.startsWith('alert:')) Phone.alertOpen(page.slice(6)); else if (page === 'scan') ACT.scan(); else if (page === 'tell') openTell(); else if (page === 'expense' || page === 'transfer') openForm({ type: page }, true);
}
PH.Wallet?.addListener('openPage', () => { if (ready) openPage() });
PH.Wallet?.addListener('updateProgress', p => { if (!upLoad || upLoad.done) return; upLoad.pct = p.percent; const b = $('.upb'); if (!b) return; b.setAttribute('aria-valuenow', p.percent); b.firstChild.style.width = p.percent + '%'; $('#upS').textContent = p.percent < 100 ? `${p.percent}% done. Keep Wallet open.` : 'Checking the download…' });

/* ---- in Settings ---- */
SETS.push([native ? 'This phone' : 'This computer', [
  ['lock', 'Security', 'lock', '#8a1f3d', () => LK.cfg.open ? 'Locked when it opens' : LK.cfg.eye ? 'Amounts are locked' : 'Off', lockPart],
  ['drive', 'Google Drive', 'cloud', '#1d6fb8', () => Phone.state()[1], drivePart],
  ...(native ? [['remind', 'Reminders', 'bell', '#b26a00', () => RM().on ? 'On, at ' + RM().at : 'Off', remindPart], ['home', 'Home screen', 'home', '#6a3fc0', () => 'Widget and icon shortcuts', widPart], ['app', 'App updates', 'phoneI', '#4a5568', () => next ? `Version ${next.name} is ready` : 'Version ' + me.name, appPart]] : []),
]]);
document.addEventListener('change', e => { const k = e.target.dataset?.ph; if (!k || /^al(On|App|Acct)/.test(k)) return; const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'icon') iconSet(v); else if (k === 'rOn') remSet('on', v); else if (k === 'rBefore') remSet('before', v); else if (k === 'rAt') v && remSet('at', v); else if (k === 'rAmt') remSet('amt', v); else if (k === 'wAmt') widSet(v); else if (k === 'upNews') upNews(+v); else if (k === 'often') Phone.setEvery(+v); else lockSet(k, k === 'after' ? +v : v) });

/* ---- the back button ---- */
let leaveAt = 0;
PH.App?.addListener('backButton', () => {
  if (LK.on()) return LK.back(); if (!ready) return PH.App.minimizeApp(); if (stepBack()) return;
  if (Date.now() - leaveAt < 2500) return PH.App.minimizeApp(); leaveAt = Date.now(); toast('Press back again to leave');
});
PH.App?.addListener('resume', () => { Phone.sync(); if (ready) { if (LK.cfg.hidden && !S.hide && !LK.stayed) { S.hide = true; saveS() } changed() } dayCopy(); Phone.onChange(); if (native && ready) { paidIn(); if (Date.now() - upAt > 6e5) upCheck(false); PH.Wallet.updateNews({}).then(r => news = r) } });

/* ---- start ---- */
Phone.start(); Phone.store.opened.then(() => Object.assign(waiting, Phone.store.get('waiting') || {})).catch(() => { $('#view').innerHTML = '<p class="empty">Wallet couldn’t open its storage on this device. Close it and open it again.</p>' });
{ const w = setInterval(async () => {
  if (!ready) return; clearInterval(w); if (LK.cfg.hidden && !S.hide) { S.hide = true; saveS() }
  tellSync(); if (!T.size && !Phone.store.get('setup') && !Phone.drive.on) welcome();
  if (native) { me = await PH.Wallet.version(); news = await PH.Wallet.updateNews({}); openPage(); sharedIn(); paidIn(); upCheck(false); dayCopy(); Phone.onChange();
    if (news.hours && !news.allowed && !Phone.store.get('askedNews') && T.size && !LK.on()) { await Phone.store.keep('askedNews', true); upNews(news.hours) } }
}, 60) }

/* ---- the version, small, at the end of every page and under the menu on a computer. A tap opens what is new ---- */
const verTag = () => { const n = native ? next?.name : Phone.web?.fresh ? 'New version' : '', v = native && me.name || WALLET_VERSIONS[0].name; return `Wallet ${esc(v)}${n ? `<i></i><span>${native ? esc(n) + ' is ready' : 'Update is ready'}</span>` : ''}` };
for (const [id, at] of [['ver1', '#side'], ['ver2', '#main']]) { const b = Object.assign(document.createElement('button'), { type: 'button', id, className: 'vert' }); b.dataset.a = 'verGo'; $(at).append(b) }
const verShow = () => { for (const b of $$('.vert')) { const h = verTag(); if (b.innerHTML !== h) { b.innerHTML = h; b.setAttribute('aria-label', b.textContent + '. See what’s new') } } };
ACT.verGo = () => { if (native) return toApp(); go('settings'); setGo('web') };
const syncWas = showSync; showSync = function () { syncWas(); verShow() }; verShow();
