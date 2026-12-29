/* The bell's window. A notice can be cleared: it leaves the bell and is kept under Cleared for 60 days. Clearing changes nothing else;
   a payment stays in Planned and Pay soon, and comes back here as a new notice on its day and when it is late (its key changes).
   S.cleared: [{ id: the notice's key, on: the day, t, x, i, c }]. News keeps only its key, as its text is in NEWS. */
const KEPT_DAYS = 60, NEWS_FEW = 3;
let bellAll = false; // all of "New in Wallet" is open
const clearedOf = () => new Set((S.cleared || []).map(x => x.id));
const inBell = () => { const c = clearedOf(), n = notices(), left = l => l.filter(x => !c.has(x.k)); return { pay: left(n.pay), heads: left(n.heads), news: left(n.news) } };
function showBell() {
  const b = $('#bellB'), was = seenOf(), n = ready ? allNotices(inBell()).filter(x => !was.has(x.k)).length : 0;
  b.innerHTML = `${icon('bell')}${n ? `<span class="cnt">${n > 9 ? '9+' : n}</span>` : ''}`; b.setAttribute('aria-label', n ? `Notifications, ${n} new` : 'Notifications');
}
function bellSheet(was = seenOf()) {
  const n = inBell(), now = n.pay.filter(x => x.g <= 0), soon = n.pay.filter(x => x.g > 0), old = clearedList().length;
  const row = (x, name, h) => `<div class="nt">${was.has(x.k) ? '' : '<i class="nwd"><span class="vh">New</span></i>'}<div class="ntb">${h}</div><button type="button" class="ntx" data-a="bellClear" data-k="${esc(x.k)}" aria-label="Clear ${esc(name)}" title="Clear">${icon('x')}</button></div>`;
  const line = (x, c, i, tag, at) => row(x, x.t, `<${tag} class="line" ${at}><span class="ic" style="--c:${c}">${icon(i)}</span><span><span class="t">${esc(x.t)}</span><span class="small mut">${esc(x.x)}</span></span></${tag}>`);
  const list = (t, g, l, h) => l.length ? `<div class="nth"><h3>${t}</h3><button type="button" class="lnk" data-a="bellClear" data-g="${g}" aria-label="Clear ${t}">Clear</button></div><div class="nlst">${l.map(h).join('')}</div>` : '', payN = x => row(x, x.p.name, payRow(x.p));
  const news = bellAll ? n.news : n.news.slice(0, NEWS_FEW), any = allNotices(n).length;
  openSheet('Notifications', `${any ? '<button type="button" class="b s ntall" data-a="bellClear" data-g="all">Clear all</button>' : '<p class="empty">You’re all caught up.</p>'}
   ${list('Due now', 'now', now, payN)}${list('Due in the next 7 days', 'soon', soon, payN)}${list('Heads up', 'heads', n.heads, x => line(x, x.c, x.i, 'button', x.at))}
   ${list('New in Wallet', 'news', news, x => line(x, '#0b57d0', 'star', 'div', ''))}${news.length < n.news.length ? `<button type="button" class="lnk more7" data-a="bellMore">Show ${n.news.length - news.length} more</button>` : ''}
   ${old ? `<button type="button" class="b wide ib ntold" data-a="bellOld">${icon('box')}Cleared<span class="mut">${old}</span></button>` : ''}`, 'bell', () => bellSheet(was));
  const k = allNotices(notices()).map(x => x.k); if (k.some(x => !was.has(x)) && k.join() !== (S.seen || []).join()) { S.seen = k; saveS() } // only what still applies is kept
  showBell();
}
/* what is kept of a notice when it is cleared; amounts are written out, and masked again when shown */
function keptOf(x) {
  const o = { id: x.k, on: today() }; if (x.k.startsWith('news:')) return o;
  return x.p ? { ...o, t: x.p.name, x: `${exact(x.p.php)}, due ${fdate(x.p.date, { month: 'short', day: 'numeric' })}`, i: 'cal', c: '#b3261e' } : { ...o, t: x.t, x: x.x, i: x.i, c: x.c };
}
function bellClear(d) {
  const at = $('#box').scrollTop, hid = S.hide; S.hide = false; let n; try { n = inBell() } finally { S.hide = hid }
  const l = d.k ? allNotices(n).filter(x => x.k === d.k) : { all: allNotices(n), now: n.pay.filter(x => x.g <= 0), soon: n.pay.filter(x => x.g > 0), heads: n.heads, news: n.news }[d.g] || []; if (!l.length) return;
  const was = S.cleared || [], live = new Set(allNotices(notices()).map(x => x.k)), ids = new Set(l.map(x => x.k));
  S.cleared = [...l.map(keptOf), ...was.filter(x => !ids.has(x.id) && (live.has(x.id) || dayGap(x.on, today()) <= KEPT_DAYS))]; saveS(); bellAgain(at);
  toast(l.length > 1 ? `${l.length} notifications cleared` : 'Cleared', () => { S.cleared = S.cleared.filter(x => !ids.has(x.id)); saveS(); if ($('.nth, .ntold')) bellAgain(at) });
}
const bellAgain = at => { TRAIL[TRAIL.length - 1]?.again?.(); $('#box').scrollTop = at };
const clearedList = () => (S.cleared || []).map(x => { const w = x.id.startsWith('news:') && NEWS.find(w => 'news:' + w[0] === x.id); return w ? { ...x, t: w[2], x: w[3], i: 'star', c: '#0b57d0' } : x }).filter(x => x.t && dayGap(x.on, today()) <= KEPT_DAYS).sort((a, b) => b.on.localeCompare(a.on));
const maskIn = t => hidden() ? t.replace(/(US\$|[A-Z]{1,2}\$|[₱¥₫฿₩€£$])[\d,.]*\d/g, '$1••••') : t;
function bellOld() {
  const l = clearedList(), live = new Set(allNotices(notices()).map(x => x.k)); let day = '';
  openSheet('Cleared', `<p class="small mut">Kept for ${KEPT_DAYS} days. News can always go back. A payment or alert can while it still applies.</p>${l.map(x => { const h = x.on === day ? '' : `<h3>${x.on === today() ? 'Today' : esc(fdate(x.on, { month: 'long', day: 'numeric' }))}</h3>`; day = x.on;
    return `${h}<div class="nt"><div class="ntb"><div class="line"><span class="ic" style="--c:${esc(x.c)}">${icon(x.i)}</span><span><span class="t">${esc(maskIn(x.t))}</span><span class="small mut">${esc(maskIn(x.x))}</span></span></div></div>${live.has(x.id) ? `<button type="button" class="b s" data-a="bellBack" data-k="${esc(x.id)}" aria-label="Put back ${esc(x.t)}">Put back</button>` : ''}</div>` }).join('') || '<p class="empty">Nothing here.</p>'}`, 'bellOld', bellOld);
}
Object.assign(P, { x: 'M7 7l10 10M17 7L7 17', box: 'M4 5h16v4H4zM5.500 9v10h13V9M10 13h4' });
Object.assign(ACT, { bell: () => { bellAll = false; bellSheet() }, bellClear, bellOld, bellMore: () => { const at = $('#box').scrollTop; bellAll = true; bellAgain(at) }, bellBack: d => { const at = $('#box').scrollTop; S.cleared = S.cleared.filter(x => x.id !== d.k); saveS(); bellAgain(at) } });
