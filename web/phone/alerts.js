/* Payment alerts: PaymentAlerts.java sees the notifications of the apps chosen here and keeps what looks like a payment on this phone.
   Wallet suggests a record for each, and makes it only after Add. Off until it is turned on in Settings.
   Kept on this device: { on, apps: [{ pkg, name, acct, off }] }; an empty acct means the message says which bank it is. */
const AL = () => ({ on: false, apps: [], ...Phone.store.get('alerts') });
let ALS = [], ALok = false, alTrip = false, alBusy = false, alT = 0; const alNew = new Set(), AL_PAIR = 15 * 6e4;
const alCat = (kind, who) => { const s = kind === 'out' && myName({ shop: who }); return s?.cat || guessCat(kind === 'in' ? 'income' : 'expense', who) || '' };
const alName = s => { const t = String(s || '').replace(/\*+/g, ' ').replace(/\s+/g, ' ').trim(); return /[a-zñ]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s\-(&\/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) };
const alAcct = x => { const a = AL().apps.find(a => a.pkg === x.pkg), app = Slip.appIn(`${x.title} ${x.text}`); return acct(a?.acct) && !acct(a.acct).archived ? a.acct : app ? slipAcct({ app, no: '', all: '' }).id : '' };

/* One move between my own accounts can make two alerts: money out of one, then the same into the other */
function alGroups() {
  const used = new Set(), out = [], l = [...ALS].sort((a, b) => a.at - b.at);
  for (const x of l) {
    if (used.has(x.id)) continue; used.add(x.id); const at = alAcct(x), y = at && l.find(y => !used.has(y.id) && y.kind !== x.kind && y.cur === x.cur && Math.abs(y.at - x.at) <= AL_PAIR && Math.abs(y.amt - x.amt) < .005 && alAcct(y) && alAcct(y) !== at);
    if (y) used.add(y.id); const [o, i] = x.kind === 'out' ? [x, y] : [y, x]; out.push({ id: x.id, ids: [x.id, ...(y ? [y.id] : [])], x: o || x, to: y ? alAcct(i) : '', add: !!(x.add || y?.add), at: x.at });
  }
  return out.reverse();
}
function alDraft(g) {
  const x = g.x, at = alAcct(x), a = acct(at), cur = x.cur || 'PHP', who = alName(x.who), date = dstr(new Date(x.at)), inn = x.kind === 'in' && !g.to;
  const f = { type: inn ? 'income' : 'expense', amt: String(x.amt), cur, rate: cur === 'PHP' ? '' : rate(cur), date, note: who, cat: '', acct: at, to: '', person: '', dir: inn ? 'in' : 'out', labels: tripNow() ? [tripNow()] : [], split: [], src: 'alert', ref: x.ref || '', fee: x.fee && !inn ? String(x.fee) : '', feeNote: x.fee && !inn ? 'Transaction fee' : '', al: g.ids };
  const move = (from, to) => { Object.assign(f, { type: 'transfer', acct: from, to, dir: 'out', labels: [], note: moveNote(from, to, '') || (isCard(acct(to)) ? 'Card payment' : '') }) };
  const bank = !inn && who.split(' ').length < 4 && Slip.appIn(who), own = bank ? slipAcct({ app: bank, no: '', all: '' }).id : '', bill = !inn && slipKnown({ kind: 'bill', payee: x.who, no: '', to: { app: '' } }), mine = !inn && myName({ shop: x.who });
  if (g.to) move(at, g.to); else if (inn && a && isCard(a)) move(usualAcct('income'), at); else if (own && own !== at) move(at, own);
  else if (bill && (bill.type !== 'transfer' || acct(bill.to)) && (!bill.cat || S.cats[bill.type]?.includes(bill.cat))) Object.assign(f, { type: bill.type, note: bill.note, cat: bill.cat || '', to: bill.to || '', person: bill.person || '' });
  else { if (mine) f.note = mine.note; f.cat = mine?.cat || (who ? alCat(x.kind, x.who) : '') }
  const p = slipPlan(f); if (p) { f.plan = p.id; f.planDate = p.next }
  const ok = !!acct(f.acct) && (f.type === 'transfer' ? !!acct(f.to) && f.to !== f.acct : f.type === 'person' ? !!f.person : S.cats[f.type].includes(f.cat));
  return { f, ok, plan: p, same: alNew.has(g.id) ? null : alSame(f, x) };
}
/* a record that is already there: the same reference, or the same amount from that account within a day. Two alerts are two payments. */
function alSame(f, x) {
  if (f.ref) { const t = txs().find(t => t.ref === f.ref); if (t) return t } const n = r2(x.amt + (x.fee || 0));
  return txs().find(t => t.type !== 'adjust' && t.src !== 'alert' && t.cur === f.cur && (!f.acct || t.acct === f.acct || t.to === f.acct) && Math.abs(dayGap(t.date, f.date)) <= 1 && (Math.abs(t.amt - x.amt) < .005 || Math.abs(t.amt - n) < .005)) || null;
}

async function alLoad() { const r = await PH.Wallet.alerts?.() || {}; ALS = r.list || []; ALok = !!r.allowed; return r }
async function alDone(ids) { ALS = ALS.filter(x => !ids.includes(x.id)); await PH.Wallet.alertsDone({ ids }) }
/* Makes the record of one. Gives its undo, or nothing when something has to be filled in first */
function alAdd(g) {
  const d = alDraft(g); if (!d.ok) return null; let b; try { b = build(d.f) } catch (e) { return null } for (const t of b.add) t.ts = g.at; return { t: b.add[0], undo: commit(d.f, null, b) };
}
/* When alerts arrive or Wallet opens: the ones marked with Add get their record, once Wallet is unlocked and has the other device's changes */
async function alertsIn() {
  clearTimeout(alT); if (!native || !ready || alBusy) return; if (!AL().on) { ALS = []; return } alBusy = true; let wait = false;
  try {
    const was = ALS.length; await alLoad(); const marked = alGroups().filter(g => g.add);
    if (marked.length && (LK.on() || document.documentElement.dataset.locked !== undefined || document.hidden)) { wait = true; return }
    if (marked.length) {
      if (Phone.drive.on && !Phone.drive.need && navigator.onLine) { Phone.sync(true); for (let i = 0; i < 40 && Phone.drive.busy; i++) await new Promise(r => setTimeout(r, 200)) }
      await practOver(); const done = [], ids = []; for (const g of marked.reverse()) { if (alDraft(g).same) continue; const r = alAdd(g); if (r) { done.push(r); ids.push(...g.ids) } }
      for (let i = 0; i < 25 && pend.size; i++) await new Promise(r => setTimeout(r, 200)); if (ids.length) await alDone(ids);
      if (done.length) toast(done.length === 1 ? `${done[0].t.note || 'Payment'} added, ${money(done[0].t.amt, done[0].t.cur)}` : `${done.length} payments added`, () => { for (const d of done.reverse()) d.undo() });
      else if (marked.length) toast('A payment needs a check before it’s added');
    }
    if (marked.length || ALS.length !== was) { if (TRAIL[TRAIL.length - 1]?.key === 'alerts' && !$('#sheet').hidden) alertSheet(); else if ($('#sheet').hidden) render() }
  } catch (e) { console.warn('alerts', e.message) } finally { alBusy = false; if (wait) alT = setTimeout(alertsIn, 600) }
}
PH.Wallet?.addListener('alert', () => { clearTimeout(alT); alT = setTimeout(alertsIn, 300) });
PH.App?.addListener('resume', () => { if (alTrip) { alTrip = false; Phone.tripOver() } setTimeout(async () => { if (!native || !ready) return; const was = ALok; await alertsIn(); if (was !== ALok && tab === 'settings') render() }, 300) });

/* What the phone part needs to word its question: the chosen apps, and the categories of what I usually pay for */
let alSent = '';
async function alSend() {
  if (!native || !ready) return; const c = AL(), apps = {}, cats = {}; if (!c.on) { if (alSent !== 'off') { alSent = 'off'; await PH.Wallet.alertsSet?.({ on: false, apps, cats }) } return }
  for (const a of c.apps) if (!a.off) apps[a.pkg] = acct(a.acct)?.name || '';
  const { ix } = noteIndex(); for (const [k, t] of [['out', 'expense'], ['in', 'income']]) for (const [n, e] of Object.entries(ix[t]).sort((a, b) => b[1].n - a[1].n).slice(0, 300)) if (S.cats[t].includes(e.cat)) cats[k + ':' + n] = e.cat;
  for (const [k, s] of Object.entries(S.shopAs || {})) if (s.cat) cats['out:' + norm(s.as || k)] = s.cat; const o = { on: true, apps, cats }, j = JSON.stringify(o); if (j !== alSent) { await PH.Wallet.alertsSet(o); alSent = j }
}
const alWas = Phone.onChange; Phone.onChange = () => { alWas(); clearTimeout(alSend.t); alSend.t = setTimeout(() => alSend().catch(e => console.warn('alerts', e.message)), 3000) };

/* ---- To check ---- */
const alWhen = at => { const d = dstr(new Date(at)), g = dayGap(d, today()), h = new Date(at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }); return g === 0 ? h : g === 1 ? 'Yesterday, ' + h : fdate(d, { month: 'short', day: 'numeric' }) + ', ' + h };
function alRow(g) {
  const { f, ok, plan, same } = alDraft(g), at = `data-id="${esc(g.id)}"`, a = acct(f.acct), b = acct(f.to), mv = f.type === 'transfer', who = mv && a && b ? `${a.name} to ${b.name}` : f.note || (f.type === 'income' ? 'Money in' : 'Payment');
  const say = same ? `Looks like one you ${same.src === 'scan' ? 'scanned' : 'added'}${same.ts && same.date === today() ? ' at ' + new Date(same.ts).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }) : ' on ' + fdate(same.date, { month: 'short', day: 'numeric' })}` : [mv ? 'Transfer' : f.type === 'person' ? 'For ' + f.person : f.cat || 'No category yet', !mv && (a ? a.name : 'No account yet'), alWhen(g.at)].filter(Boolean).join(' · ');
  return `<div class="alr"><div class="alh">${same ? `<span class="ic" style="--c:#b26a00">${icon('warn')}</span>` : mv ? `<span class="ic" style="--c:#0a5cff">${icon('swap')}</span>` : f.cat ? catIc(f.cat) : `<span class="ic" style="--c:#5b6370">${icon(f.type === 'person' ? 'ppl' : 'bell')}</span>`}<span><b>${esc(who)}</b><small>${esc(say)}</small>${f.fee ? `<small>Plus a fee of ${money(+f.fee, f.cur)}</small>` : ''}${plan && !same ? `<small>Marks ${esc(plan.name)} as paid</small>` : ''}</span><b class="num ${f.type === 'income' ? 'in' : ''}">${f.type === 'income' ? '+' : ''}${money(+f.amt, f.cur)}</b></div>
    <details><summary>Show the alert</summary><p>${esc([g.x.title, g.x.text].filter(Boolean).join('. '))}</p></details>
    <div class="alb">${same ? `<button type="button" class="b" data-a="alNew" ${at}>It’s new</button><button type="button" class="b p" data-a="alSkip" ${at}>Same one, skip</button>` : `<button type="button" class="b alx" data-a="alSkip" ${at} aria-label="Skip ${esc(who)}">Skip</button>${ok ? `<button type="button" class="b" data-a="alEdit" ${at}>Change</button><button type="button" class="b p" data-a="alAdd" ${at}>Add</button>` : `<button type="button" class="b p" data-a="alEdit" ${at}>Fill in</button>`}`}</div></div>`;
}
function alertSheet() { const l = alGroups(); openSheet('To check', l.length ? `<p class="small mut">From your payment alerts. Nothing is saved until you tap Add.</p>${l.map(alRow).join('')}` : '<p class="empty">Nothing to check.</p>', 'alerts', alertSheet) }
Phone.alertBox = () => { if (!native || !AL().on) return ''; const n = alGroups().length; return n ? `<div class="panel safe mph"><button type="button" class="nb" data-a="alOpen"><span class="mpi" style="--c:#0b57d0">${icon('bell')}</span><span class="sx"><b>${n === 1 ? 'A payment' : n + ' payments'} to check</b><span class="small mut">From your payment alerts</span></span><span class="chev">${icon('chev')}</span></button></div>` : '' };
Phone.alertSaved = (ids, f) => { const x = ALS.find(x => ids.includes(x.id)); alDone(ids); if (x?.kind === 'out' && x.who && f.type === 'expense') learnShop({ shop: x.who }, f) };
Phone.alertOpen = async id => { await alLoad(); go('home'); const g = alGroups().find(g => g.ids.includes(id)); if (!g) return ALS.length ? alertSheet() : toast('That one is already done'); alertSheet(); const d = alDraft(g); if (!d.same) alEdit(g) };
const alAt = d => alGroups().find(g => g.id === d.id), alEdit = g => openForm(alDraft(g).f, true);
const alLeft = () => { if (ALS.length) alertSheet(); else closeSheet(); render() };
Object.assign(ACT, {
  alOpen: () => alertSheet(), alNew: d => { alNew.add(d.id); alertSheet() }, alEdit: d => { const g = alAt(d); if (g) alEdit(g) },
  alAdd: async d => { const g = alAt(d), r = g && alAdd(g); if (!r) return g && alEdit(g); await alDone(g.ids); alLeft(); toast(`${r.t.note || r.t.cat || 'Payment'} added, ${money(r.t.amt, r.t.cur)}`, () => r.undo()) },
  alSkip: async d => { const g = alAt(d); if (!g) return; await alDone(g.ids); alLeft(); toast('Skipped') },
});

/* ---- in Settings ---- */
const alSay = () => { const c = AL(), n = c.apps.filter(a => !a.off).length; return !c.on ? 'Off' : !ALok ? 'Android hasn’t allowed it yet' : n ? nOf(n, 'app') : 'Choose your apps' };
function alPart() {
  const c = AL();
  return `<div class="panel"><div class="row"><h2>Payment alerts</h2>${hq('alerts')}</div>${sw('alOn', c.on, 'Suggest records from alerts', 'On this phone only')}
    ${c.on && !ALok ? `<div class="alw"><b>Android hasn’t allowed it yet</b><p>Open the setting and turn on Wallet.</p><button type="button" class="b p" data-a="alPage" data-v="access">Open the setting</button><p>Is it gray, or says it’s restricted? Open App info, tap the three dots at the top, choose <b>Allow restricted settings</b>, then come back and try again.</p><button type="button" class="b" data-a="alPage" data-v="info">App info</button></div>` : ''}
    ${c.on ? `<h3 style="margin-top:20px">Apps to look at</h3>${c.apps.map((a, i) => `<div class="ala"><label class="ck swl"><input type="checkbox" role="switch" data-ph="alApp:${i}"${a.off ? '' : ' checked'}> <span>${esc(a.name)}</span></label><label class="als"><span class="small mut">Goes to</span><select data-ph="alAcct:${i}" aria-label="Account for ${esc(a.name)}"><option value="">The bank named in the message</option>${acctOpts(a.acct)}</select></label></div>`).join('') || '<p class="small mut">None yet. Choose your banks and e-wallets.</p>'}<button type="button" class="b alc" data-a="alPick">${c.apps.length ? 'Add or remove apps' : 'Choose apps'}</button>` : ''}
    <div class="alw"><p>Android’s permission covers every notification. Wallet looks only at the apps you turn on, and what it reads stays on this phone until you tap Add.</p><p>It works only if the alert shows the amount. Some apps say just that you have a new message.</p></div></div>`;
}
async function alSet(o) { await Phone.store.keep('alerts', { ...AL(), ...o }); await alSend(); await alLoad(); render() }
async function alOnOff(v) {
  if (v) { if ((await PH.LocalNotifications.requestPermissions()).display !== 'granted') toast('Allow notifications for Wallet too, or it can only list them inside'); await alSet({ on: true }); if (!AL().apps.length) alPick(); return }
  const off = () => { ALS = []; alSet({ on: false }) }; if (!ALS.length) return off(); render(); sure('Turn off payment alerts?', `${nOf(alGroups().length, 'payment')} you haven’t checked will be forgotten.`, 'Yes, turn off', off);
}
async function alPick() {
  const { list = [] } = await PH.Wallet.apps(), on = new Set(AL().apps.map(a => a.pkg)), money1 = a => on.has(a.pkg) || !!Slip.appIn(a.name) || /\b(bank\w*|pay\w*|wallet|messages|messaging|sms|cards?)\b|bank$|pay$/i.test(a.name), l = [...list].sort((a, b) => a.name.localeCompare(b.name)), d = $('#cal');
  const row = a => `<button type="button" class="alp" data-p="${esc(a.pkg)}" ${press(on.has(a.pkg))}><span>${esc(a.name)}</span><i>${icon('check')}</i></button>`, a = l.filter(money1), b = l.filter(x => !money1(x));
  d.innerHTML = `<div class="shh"><h2 id="calT">Which apps?</h2>${xBtn}</div><p class="small mut">Your banks and e-wallets. If your bank texts you, choose your messages app too.</p>${a.map(row).join('')}${b.length ? `<details class="wl"><summary><span><b>Other apps</b></span><span class="chev">${icon('chev')}</span></summary>${b.map(row).join('')}</details>` : ''}<button type="button" class="b p" style="width:100%;margin-top:14px" data-ok="1">Done</button>`;
  d.onclick = e => { e.stopPropagation(); const x = e.target.closest('button'); if (e.target === d || x?.dataset.ok || x?.dataset.a) return d.close(); const p = x?.dataset.p; if (!p) return; on.has(p) ? on.delete(p) : on.add(p); x.setAttribute('aria-pressed', on.has(p)) };
  d.onclose = () => { d.onclose = d.onclick = null; const was = AL().apps; alSet({ apps: [...on].map(p => was.find(a => a.pkg === p) || (n => ({ pkg: p, name: n, acct: Slip.appIn(n) ? slipAcct({ app: Slip.appIn(n), no: '', all: '' }).id : '' }))(list.find(a => a.pkg === p)?.name || p)) }) }; d.showModal();
}
Object.assign(ACT, { alPick: () => alPick(), alPage: d => { alTrip = true; Phone.trip(true); PH.Wallet.alertsPage({ page: d.v }) } });
document.addEventListener('change', e => { const [k, i] = (e.target.dataset?.ph || '').split(':'); if (k === 'alOn') return alOnOff(e.target.checked); if (k !== 'alApp' && k !== 'alAcct') return; alSet({ apps: AL().apps.map((a, n) => n !== +i ? a : k === 'alApp' ? { ...a, off: !e.target.checked } : { ...a, acct: e.target.value }) }) });
if (native) { SETS.find(x => x[0] === 'This phone')[1].splice(3, 0, ['alerts', 'Payment alerts', 'bell', '#0b57d0', alSay, alPart]); const w = setInterval(() => { if (!ready) return; clearInterval(w); alertsIn() }, 200) }
