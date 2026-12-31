/* Digital receipts: the screen a bank or wallet app shows after a payment. Unlike a shop's receipt, every value stands beside or
   below its own label, so this looks for the labels. It gets the rows of receipt.js and gives nothing when it isn't such a screen.
   { app, kind: 'bill' | 'buy' | 'send' | 'card' | 'in', payee, no, total, amt (without the fee), fee, date, ref, wait, from, to, box } */
const Slip = (() => {
  const plain = s => s.toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9ñ&\s]/g, ' ').replace(/\s+/g, ' ').trim(), num2 = n => Math.round(n * 100) / 100;
  const APPS = [[/\bg ?cash\b|\bg ?xchange\b/, 'GCash'], [/\bmari ?bank\b|\bsea ?bank\b/, 'MariBank'], [/\bpay ?maya\b|\bmaya\b/, 'Maya'], [/\bbpi\b|\bbank of the philippine islands\b/, 'BPI'], [/\bbdo\b|\bbanco de oro\b/, 'BDO'], [/\bmetro ?bank\b/, 'Metrobank'], [/\bunion ?bank\b/, 'UnionBank'], [/\bland ?bank\b/, 'Landbank'], [/\bchina ?bank\b/, 'Chinabank'], [/\bsecurity bank\b/, 'Security Bank'], [/\brcbc\b/, 'RCBC'], [/\bpnb\b|\bphilippine national bank\b/, 'PNB'], [/\bgo ?tyme\b/, 'GoTyme'], [/\beast ?west\b/, 'EastWest'], [/\bps ?bank\b/, 'PSBank'], [/\bcimb\b/, 'CIMB'], [/\btonik\b/, 'Tonik'], [/\bshopee ?pay\b/, 'ShopeePay'], [/\bgrab ?pay\b/, 'GrabPay'], [/\bseed ?box\b/, 'SeedBox'], [/\bwise\b/, 'Wise'], [/\bpaypal\b/, 'PayPal']];
  const appIn = t => APPS.find(([re]) => re.test(plain(t)))?.[1] || '';
  const TITLE = [[/^(paid b[il1]{3}s?|bills? pa(id|yment)|pay bills?|payment of bills?)\b/, 'bill'], [/^(purchased?|paid|you paid|payment sent|paid to)\b/, 'buy'], [/^(you )?(received|have received)\b|\bmoney received\b|^cash in\b/, 'in'],
    [/^(sent|you sent|money sent|sent money|express send|bank transfer|fund transfer|transfer|transferred|successful transfer|instapay|pesonet)\b|\btransfer (was )?(successful|complete[d]?|sent|details|receipt)\b|\b(successfully|money) sent\b/, 'send'], [/^payment (was )?(successful|complete[d]?|details|receipt)\b|^successful payment\b|\bsuccessfully paid\b|^transaction (receipt|details|successful|complete[d]?)\b|^(success|successful|complete[d]?)$/, '']];
  const L = { // the labels, as the start of a row
    amt: /^(bill amount|transfer amount|payment amount|amount paid|amount sent|amount to (send|transfer)|amount|principal|subtotal)\b/, fee: /^(billers? fee|biller s fee|transfer fee|service (fee|charge)|convenience fee|transaction fee|bank fee|instapay fee|pesonet fee|processing fee|fees?)\b/,
    total: /^(total( amount)?( (paid|sent|debited|deducted|due|payment))?|amount debited)\b/, ref: /^(bill )?(reference|ref|confirmation|transaction|payment|trace|invoice)\s?(number|no|id|num|code)\b/, date: /^(transaction |payment |transfer )?date\b/,
    from: /^(from|pay from|paid from|paid using|paid with|payment method|source( account)?|transfer from|sent from|debit from|sender)\b/, to: /^(to|pay to|paid to|payto|send to|sent to|transfer to|deposit to|receiver|recipient|biller( name)?|merchant( name)?|beneficiary)\b(?! (fee|account number))/,
  };
  const ANY = Object.values(L), OTHER = /^(transfer method|processing time|transaction details|payment type|bill number|account (name|number|no)|acct no|status|remarks?|message|notes?|hide|show|view|share|save|download|done|details|completed?|processing|pending|successful|sent via|paid via|via|powered by|email|mobile)\b/;
  /* the peso sign and a thin 1 after it are easily read as one letter: "R,200.00" was 1,200.00 */
  const cutOff = t => /(^|[^\d\s])\s?[.,]\s?\d{3}(?:[.,]\d{3})*[.,]\d{2}(?!\d)/.test(t);
  const digits = s => (s.match(/\d/g) || []).length, letters = s => (s.match(/\p{L}/gu) || []).length, isNo = s => digits(s) > 4 || digits(s) > letters(s);
  const last4 = s => { const m = s.replace(/\s/g, '').match(/(\d{4})\D*$/); return m ? m[1] : '' };
  const clean = s => s.replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '').replace(/\s*\([^)]*\)?\s*$/, '').replace(/[\s,]+(inc|corp|corporation|co|ltd|opc|phils?|ph|e-?wallets?)\.?(?=$|[\s,]+(inc|corp|corporation|co|ltd|opc)\.?$)/gi, '').replace(/\s+/g, ' ').trim();
  const title = s => /[a-zñ]/.test(s) || s.length < 5 && !/\s/.test(s) ? s : s.toLowerCase().replace(/(^|[\s\-(&\/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

  /* what stands beside a label, or in the rows below it up to the next label */
  function after(rs, i, re, max = 3) {
    const r = rs[i], bits = r.t.split(/ {2,}/), out = []; let own = bits.slice(1).join(' '); if (!own) { const m = plain(bits[0]).match(re)?.[0] || '', n = m.split(' ').length, w = bits[0].trim().split(/[\s:]+/); own = w.slice(n).join(' ').replace(/^[\s:.\-]+/, '') } if (own.trim()) out.push(own.trim());
    for (let k = i + 1; k < rs.length && out.length < max; k++) { if (ANY.some(x => x.test(rs[k].p)) || OTHER.test(rs[k].p) && !/^(acct|account) (no|number)\b/.test(rs[k].p)) break; out.push(rs[k].t.replace(/ {2,}/g, ' ').trim()) } return out;
  }
  const side = (l, own) => { const name = l.find(x => letters(x) > 2 && !isNo(x) && !appIn(x)) || '', app = l.map(appIn).find(Boolean) || (own && /\bmy wallet\b/.test(plain(l.join(' '))) ? '*' : ''), nos = l.filter(x => digits(x) >= 4 && !/\bphp\b|₱/i.test(x)); return { name: clean(name.replace(/^.{0,3}[^\p{L}\d\s*]+\s*/u, '')), app, no: nos.length ? last4(nos[nos.length - 1]) : '', all: l.map(plain).join(' ') } };
  /* two names of the same person, one or both with letters hidden: SAMPLE N. and Sa***e N */
  const same = (a, b) => { const w = s => s.toLowerCase().replace(/[^\p{L}*•\s]/gu, '').split(/\s+/).filter(Boolean), [x, y] = [w(a), w(b)]; if (!x.length || !y.length) return false; const fit = (p, q) => { const n = Math.min(p.search(/[*•]|$/), q.search(/[*•]|$/)); return n > 0 && p.slice(0, n) === q.slice(0, n) }; return fit(x[0], y[0]) && (x.length < 2 || y.length < 2 || x[x.length - 1][0] === y[y.length - 1][0]) && (x[0].slice(0, 2) === y[0].slice(0, 2)) };

  /* A bank's text message about a card purchase. Other messages can be on the same screen: offers, transfers, codes. The lowest alert is the newest.
     when: the line above it that tells the day, as { wd } (a weekday, 0 is Sunday), { ago } or { md: [month, day] } */
  const SUM = '(?:php|₱|p)\\s?((?:\\d{1,3}(?:,\\s?\\d{3})+|\\d+)\\.\\d{2})', AT = '(?:at|to|with)\\s+(.{2,60}?)(?=[.;]\\s|[.;]?$|\\s(?:on|using|via|was|has|if|dated)\\b)';
  const BOUGHT = [new RegExp(`\\b(?:transaction|purchase|payment|charge)\\s+(?:of|for|worth|amounting to)\\s+${SUM}\\s+(?:was\\s+\\w+\\s+)?${AT}`, 'gi'), new RegExp(`${SUM}\\s+(?:was |has been )?(?:charged|spent|used)\\b[^.]{0,80}?\\b${AT.replace('at|to|with', 'at')}`, 'gi')];
  const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MO = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function dayOf(t) {
    const p = plain(t); if (p.length > 34 || !/\b\d{1,2} \d{2}\b/.test(p)) return null; if (/^today\b/.test(p)) return { ago: 0 }; if (/^yesterday\b/.test(p)) return { ago: 1 }; const m = p.match(/^(?:[a-z]+ )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})\b/); if (m) return { md: [MO.indexOf(m[1]) + 1, +m[2]] };
    const w = p.match(/^(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?\b/); if (w) return { wd: WD.indexOf(w[1].slice(0, 3)) }; return /^\d{1,2} \d{2}( ?[ap]m)?$/.test(p) ? { ago: 0 } : null;
  }
  function message(rs, date) {
    let all = ''; const at = []; rs.forEach((r, i) => { at.push([all.length, i]); all += r.t.replace(/\s+/g, ' ').trim() + ' ' }); const rowAt = x => at.filter(([a]) => a <= x).pop()[1], hits = [];
    for (const re of BOUGHT) for (const m of all.matchAll(re)) {
      const before = all.slice(Math.max(0, m.index - 220), m.index), near = before.split(/[.!?]\s|\[(?=\w)|\balert:/i).pop() + m[0], amt = +m[1].replace(/[,\s]/g, ''); if (!/\bcard\b/i.test(near) || /\b(declined|reversed|failed|not approved|unsuccessful|convert|installments?)\b/i.test(near + all.slice(m.index + m[0].length, m.index + m[0].length + 30)) || !(amt > 0)) continue;
      const [a, b] = m[2].split(/\s*[*#]\s*/), who = b && !/\d/.test(b) && letters(b) > 2 && letters(a) < 9 && /^(paypal|sq|gcash|grab)$/i.test(a.trim()) ? b : a; hits.push({ x: m.index, amt, who: title(clean(who.replace(/\s+[A-Z\d]*\d[A-Z\d]*$/, ''))), no: near.match(/\bending\s+(?:in|with|on)?\s*\D{0,6}(\d{4})\b/i)?.[1] || '', app: appIn(before.slice(-90)), debit: /\bdebit card\b/i.test(near), near: near + all.slice(m.index + m[0].length).split(/[.;]\s/)[0] });
    }
    if (!hits.length) return null; const h = hits.sort((a, b) => b.x - a.x)[0], i = rowAt(h.x), app = h.app || rs.slice(0, 4).map(r => appIn(r.t)).find(Boolean) || '', d = date([{ t: h.near, w: ' ' + plain(h.near) + ' ', m: [] }]); let when = null; for (let k = i; k >= 0 && !when; k--) when = dayOf(rs[k].t);
    const amtRow = rs.slice(i, i + 5).find(r => r.m.some(v => Math.abs(v - h.amt) < .011)) || rs[i];
    return { sms: true, app, kind: 'buy', payee: h.who.slice(0, 60), no: '', total: h.amt, amt: h.amt, fee: 0, sure: true, maybe: [], date: d?.d || '', when, ref: '', wait: false, from: { name: '', app, no: h.no, all: h.debit ? 'debit card' : 'credit card' }, to: { name: '', app: '', no: '', all: '' }, mine: false, more: hits.length - 1, box: amtRow.box };
  }

  function read(rows, date) {
    const rs = rows.map(r => ({ ...r, p: plain(r.t) })).filter(r => r.p || r.m.length), all = rs.map(r => r.p).join('\n'); if (rs.length < 4) return null;
    const sms = message(rs, date); if (sms) return sms;
    let kind, at = -1; for (let i = 0; i < Math.min(9, rs.length) && at < 0; i++) for (const [re, k] of TITLE) if (re.test(rs[i].p) && !rs[i].m.length) { kind = k; at = i; break }
    const has = {}; rs.forEach((r, i) => { for (const k in L) if (has[k] === undefined && i !== at && L[k].test(r.p)) has[k] = i });
    const signs = ['fee', 'ref', 'from', 'to'].filter(k => has[k] !== undefined).length + /\b(my wallet|instapay|pesonet|sent via|completed|processing)\b/.test(all);
    if (/\b(vat ?able|cashier|tendered|change due|sukli|tin|official receipt|sales invoice|service invoice|bir|ptu|accreditation)\b/.test(all) || signs < (at >= 0 ? 2 : 3)) return null;

    const val = k => { const i = has[k]; if (i === undefined) return null; const v = rs[i].m.length ? rs[i].m[rs[i].m.length - 1] : rs[i + 1]?.m.length === 1 && letters(rs[i + 1].t.replace(/php/i, '')) < 2 ? rs[i + 1].m[0] : null; if (v === null) return null; const at = rs[i].m.length ? i : i + 1; return { n: Math.abs(v), i: at, cut: cutOff(rs[at].t) } };
    const free = k => has[k] !== undefined && /\b(free|waived|none)\b/.test(rs[has[k]].p), big = rs.findIndex(r => r.m.length === 1 && letters(r.t.replace(/php/i, '')) < 3 && !(r.m[0] === 0)), top = big < 0 ? null : { n: Math.abs(rs[big].m[0]), i: big, cut: cutOff(rs[big].t) };
    const a = val('amt'), t = val('total'), f = val('fee'); let fee = free('fee') ? 0 : f ? f.n : null, amt = a?.n || 0, sure = true; const all3 = t || (top && top.i !== a?.i ? top : null); let total = all3?.n || 0;
    /* one of them lost its first digit: the other two tell which. When both did, a 1 is the likely one, but please check */
    const tail = (full, part) => full > part && part >= 100 && full.toFixed(2).endsWith(part.toFixed(2)), lost = (full, part) => full.toFixed(2).slice(0, -part.toFixed(2).length), one = n => n + 1000 * 10 ** (Math.floor(Math.log10(Math.max(n, 100)) / 3) * 3);
    if (amt && total) { const x = num2(total - (fee || 0)), y = num2(amt + (fee || 0)); if (tail(x, amt)) { sure = lost(x, amt) === '1' || a.cut; amt = x } else if (tail(y, total)) { sure = lost(y, total) === '1' || all3.cut; total = y } else if (a.cut && all3.cut) { amt = one(amt); total = num2(amt + (fee || 0)); sure = false } }
    else if ((a || all3)?.cut) { sure = false; if (amt) amt = one(amt); else total = one(total) }
    /* the total is the amount and the fee, so any one of the three can be checked, or found, with the other two */
    if (amt && total && fee === null) fee = total > amt ? num2(total - amt) : 0; else if (!amt && total) amt = num2(total - (t || kind === 'bill' ? fee || 0 : 0)); else if (amt && !total) total = num2(amt + (fee || 0));
    if (Math.abs(total - amt - (fee || 0)) > .011) { const d = num2(total - amt); if (fee && Math.abs(total - amt) < .011) total = num2(amt + fee); else if (d >= 0 && d < Math.max(100, amt * .05) && has.fee !== undefined) { fee = d; sure = d === 0 } else sure = false } if (kind === 'buy' && has.fee !== undefined && /biller/.test(rs[has.fee].p)) kind = 'bill'; // a misread fee follows from the other two
    if (!(amt > 0)) return null; fee ||= 0; const box = rs[(a || all3 || top).i].box; const maybe = [...new Set([amt, num2(total - fee), total, a?.n, all3?.n].filter(n => n > 0))].slice(1, 4);

    const from = has.from === undefined ? { name: '', app: '', no: '', all: '' } : side(after(rs, has.from, L.from), true), to = has.to === undefined ? { name: '', app: '', no: '', all: '' } : side(after(rs, has.to, L.to));
    const via = all.match(/^(?:sent|paid) (?:via|using|with) (.+)$/m)?.[1], ends = [...rs.slice(0, 3), ...rs.slice(-3)].map(r => r.p);
    const app = (from.app !== '*' && from.app) || (via && appIn(via)) || ends.map(x => x.length < 24 ? appIn(x) : '').find(Boolean) || (from.app === '*' ? 'Maya' : ''); if (from.app === '*' || !from.app) from.app = app;
    let payee = '', no = '';
    if (has.to !== undefined) { const l = after(rs, has.to, L.to); payee = to.name || to.app; no = to.no; if (/\bcredit card\b/.test(plain(l.join(' ')))) kind = 'card'; else if (!kind) kind = to.app || /\b(instapay|pesonet)\b/.test(all) || has.fee !== undefined && /transfer/.test(rs[has.fee].p) || has.amt !== undefined && /transfer|sent/.test(rs[has.amt].p) ? 'send' : 'buy' }
    else { // Maya's way: the name above the amount, with its account number below it
      const l = rs.slice(Math.max(0, at + 1), big < 0 ? at + 5 : big).filter(r => !r.m.length), names = l.filter(r => letters(r.t) > 2 && !isNo(r.t) && !OTHER.test(r.p) && !ANY.some(x => x.test(r.p))); payee = names.length ? names[names.length - 1].t.replace(/ {2,}/g, ' ') : ''; const n = l.filter(r => isNo(r.t)); no = n.length ? last4(n[n.length - 1].t) : '';
      if (kind === undefined || kind === '') kind = has.fee !== undefined && /biller/.test(rs[has.fee].p) ? 'bill' : 'buy';
    }
    const code = has.ref === undefined ? '' : after(rs, has.ref, L.ref, 1).join('').replace(/^\D{0,3}[:#.]\s*/, '').replace(/[^A-Za-z0-9]/g, ''), d = date(rs);
    return { app, kind, payee: title(clean(payee)).slice(0, 60), no, total, amt, fee, sure, maybe: sure ? [] : maybe, date: d?.d || '', ref: digits(code) >= 4 ? code.slice(0, 40) : '', wait: /\b(processing|pending)\b(?! (time|fee))/.test(all) && !/\bcompleted\b/.test(all), from, to, mine: kind === 'send' && same(from.name, to.name), box };
  }
  return { read, appIn, same };
})();
if (typeof module !== 'undefined') module.exports = Slip;
