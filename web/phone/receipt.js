/* Makes sense of the text on a receipt photo. It gets lines with their corners, as the phone's text reader gives them,
   and looks for the total, cash, change, date and shop. What it can't find stays empty; `sure` says what needs no second look. */
const Receipt = (() => {
  const num2 = n => Math.round(n * 100) / 100, plain = s => s.toLowerCase().replace(/[^a-z0-9ñ&\s]/g, ' ').replace(/\s+/g, ' ').trim();
  /* letters and digits a reader mixes up, put right inside words */
  const words = s => plain(s.replace(/[|!]/g, 'l')).split(' ').map(w => /[a-z]/.test(w) ? w.replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').replace(/8/g, 'b') : w).join(' ');

  /* The reader also reads a photo that is upside down or on its side, and tells by the corners how the text lies.
     Says how many quarter turns clockwise put it right, and gives the lines as they are after that. */
  function upright(lines, w, h) {
    const n = [0, 0, 0, 0]; for (const { t, p } of lines) if (p?.length >= 8 && t?.trim().length > 2) n[Math.round(Math.atan2(p[3] - p[1], p[2] - p[0]) / (Math.PI / 2)) & 3] += Math.hypot(p[2] - p[0], p[3] - p[1]);
    const lies = n.indexOf(Math.max(...n)), turn = w && h ? (4 - lies) % 4 : 0; let l = lines; // a line that reads downwards lies at 1, one that is upside down at 2
    for (let k = 0; k < turn; k++) { const H = h; l = l.map(x => ({ t: x.t, p: (x.p || []).map((v, i, p) => i % 2 ? p[i - 1] : H - p[i + 1]) })); [w, h] = [h, w] }
    return { lines: l, turn };
  }

  /* The reader often gives an item and its price as two lines. Pieces at the same height become one row, also on a tilted photo. */
  function rows(lines) {
    const l = lines.filter(x => x.t?.trim() && x.p?.length >= 8).map(({ t, p }) => ({ t: t.trim(), x1: (p[0] + p[6]) / 2, y1: (p[1] + p[7]) / 2, x2: (p[2] + p[4]) / 2, y2: (p[3] + p[5]) / 2, h: Math.hypot(p[6] - p[0], p[7] - p[1]), p }));
    const mid = l.length ? (Math.min(...l.map(x => x.x1)) + Math.max(...l.map(x => x.x2))) / 2 : 0, wide = Math.max(1, ...l.map(x => Math.abs(x.x2 - mid))), tall = [...l].sort((a, b) => a.h - b.h)[l.length >> 1]?.h || 1;
    const slope = bend => { // of most of the text, once the bend is taken out
      const long = l.map(x => ({ a: (x.y2 - x.y1) / ((x.x2 - x.x1) || 1) - bend * tall * (x.x1 + x.x2 - 2 * mid) / wide ** 2, w: Math.abs(x.x2 - x.x1) })).sort((a, b) => a.a - b.a), half = long.reduce((s, x) => s + x.w, 0) / 2;
      let sum = 0; for (const x of long) if ((sum += x.w) >= half) return [x.a, long.reduce((s, y) => s + y.w * Math.min(.2, Math.abs(y.a - x.a)), 0) / half / 2]; return [0, 0];
    };
    const group = (tilt, bend, [seen, rough]) => { // bend: how many lines lower the sides are than the middle, on curled paper
      for (const x of l) { const a = x.x1 - mid, b = x.x2 - mid; x.y = (x.y1 + x.y2) / 2 - tilt * (a + b) / 2 - bend * tall * ((a / wide) ** 2 + (b / wide) ** 2) / 2 }
      const out = []; let off = 0; for (const x of l.sort((a, b) => a.y - b.y)) {
        const r = out.slice(-3).filter(r => Math.abs(r.y - x.y) < .5 * Math.min(r.h, x.h) && r.l.every(o => x.x1 > o.x2 - o.h || x.x2 < o.x1 + o.h)).sort((a, b) => Math.abs(a.y - x.y) - Math.abs(b.y - x.y))[0];
        if (r) { off += Math.abs(r.y - x.y) / r.h; r.l.push(x); r.y = r.l.reduce((s, o) => s + o.y, 0) / r.l.length } else out.push({ y: x.y, h: x.h, l: [x] });
      }
      return { out, bad: out.length + off / (l.length + 1) + Math.min(4, ((tilt - seen) / .04) ** 2) + rough * 12 + Math.abs(bend) * .1 }; // most prices meet their item, without straying from how the lines themselves lie: a line too high or low would fit as well
    };
    let best = { bad: Infinity }; for (const b of [0, -.5, .5, -1, 1, -1.5, 1.5]) { const seen = slope(b); for (const k of [0, ...Array.from({ length: 20 }, (_, i) => (i < 10 ? i - 10 : i - 9) * .01)]) { const g = group(seen[0] + k, b, seen); if (g.bad < best.bad) best = g } }
    const { out } = best;
    return unwrap(out.sort((a, b) => a.y - b.y).map(r => {
      r.l.sort((a, b) => a.x1 - b.x1); const t = r.l.map(o => o.t).join('  '), xs = r.l.flatMap(o => o.p.filter((_, i) => i < 8 && i % 2 === 0)), ys = r.l.flatMap(o => o.p.filter((_, i) => i < 8 && i % 2));
      return { t, w: words(t), h: r.h, y: r.y, m: amounts(t), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    }));
  }
  /* Big letters may not fit on the paper: "Total Amount Due: P165.0" with the last "0" on the next line. The end goes back to its amount. */
  function unwrap(rs) {
    const out = []; for (let i = 0; i < rs.length; i++) {
      const r = rs[i], n = rs[i + 1], end = n && /^[\doOD.,\s]+$/.test(n.t) ? n.t.replace(/[oOD]/g, '0').replace(/\s/g, '') : ''; let ok = false;
      if (end && !r.m.length && n.y - r.y < 2.2 * Math.max(r.h, n.h) && n.box[0] > (r.box[0] + r.box[2]) / 2 && /(₱|\bphp|\bp|:)\s?[\doO][\doO.,\s]*$/i.test(r.t)) {
        const t = r.t.replace(/(?<=[\d.,])[oO]/g, '0'); ok = /\d[.,]\d$/.test(t) && /^\d$/.test(end) || /\d[.,]$/.test(t) && /^\d\d$/.test(end) || /,\d{0,2}$/.test(t) && /^\d{1,3}\.\d\d$/.test(end) && (t.match(/\d*$/)[0] + end.split('.')[0]).length === 3;
      }
      else if (end && /^[.,]\d\d$/.test(end) && /(₱|\bphp|\bp)\s?[\d,]+$/i.test(r.t) && n.y - r.y < 2.2 * Math.max(r.h, n.h)) ok = true;
      if (!ok) { out.push(r); continue }
      const t = r.t.replace(/(?<=[\d.,])[oO]/g, '0') + end; out.push({ ...r, t, w: words(t), m: amounts(t), box: [Math.min(r.box[0], n.box[0]), r.box[1], Math.max(r.box[2], n.box[2]), n.box[3]] }); i++;
    }
    return out;
  }

  /* Amounts in a row, left to right. Only ones with centavos count, or with a peso sign, so quantities and codes stay out. */
  function amounts(t) {
    const s = t.replace(/(?<=[\d.,])[oO]|[oO](?=[\d.,]*\d)/g, '0').replace(/(?<=\d)[lI|](?=[\d.,])/g, '1').replace(/(?<=\d)\s*([.,])\s*(?=\d)/g, '$1')
      .replace(/(₱|(?<![a-z])p)\s?[lI|i!\]\[íìī](?=\s?\d|\s?[.,]\s?\d{3}(?!\d))/gi, '$11').replace(/((?:₱|(?<![a-z])p)\s?\d{1,3})\s(?=\d{2,3}[.,]\d{2}(?!\d))/gi, '$1'), out = []; // a 1 right after the peso sign is easily taken for a letter, or apart from the rest
    for (const m of s.matchAll(/(₱|\bphp|\bp(?=\s?\d))?\s*(-?)(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{2}))?(?![\d%]|[.,\/:-]\d)/gi)) {
      if (!m[4] && !m[1] || /[\d\/:]$/.test(s.slice(0, m.index + (m[0].length - m[0].trimStart().length)))) continue;
      const n = +(m[3].replace(/[.,]/g, '') + '.' + (m[4] || '00')); if (n < 1e7) out.push(m[2] || /^\s*-/.test(s.slice(m.index + m[0].length)) || /\($/.test(s.slice(0, m.index).trimEnd()) ? -n : n);
    }
    return out;
  }

  const NOT_TOTAL = /\b(sub ?total|items?|qty|quantity|discounts?|disc|savings?|saved|points?|vat ?able|vat|v a t|tax|less|exempt|zero|rated|due date|count|cards?|pcs|change|tendered|promo|previous|balance forward)\b/;
  const TOTALS = [[/\b(amount due|amt due|total due|grand tota[lt]|balance due|total payable|amount payable|amount to pay|net amount|net due|total amount due)\b/, 100], [/\btota[lt] (amount|amt|sales?|bill|php|inc[a-z]*)\b/, 70], [/\btota[lt]\b/, 80], [/\b(ticket|bet) (price|amount)\b/, 70], [/\b(fare|amount)\b/, 40]];
  /* "532  50": the point between pesos and centavos wasn't seen */
  const dotless = t => { const m = t.match(/(?:^|[^\d.,])(\d{1,3}(?:[.,]\d{3})+|\d+)\s{1,3}(\d{2})\s*$/); return m ? +(m[1].replace(/[.,]/g, '') + '.' + m[2]) : 0 };
  const val = (rs, i) => { // the amount beside a word, or alone just below it; the third part says it was put together
    const r = rs[i], d = dotless(r.t); if (d && !/\b(items?|qty|pcs)\b/.test(r.w)) return [d, i, true]; if (r.m.length) return [r.m[r.m.length - 1], i]; const n = rs[i + 1]; return n?.m.length === 1 && !/[a-z]{3}/.test(n.w.replace(/\bphp\b/, '')) ? [n.m[0], i + 1] : null;
  };
  /* "Total amount due" is what was really paid, whatever other totals say. It counts with up to two letters misread. */
  const like = (w, want, miss) => { let row = Array(want.length + 1).fill(0).map((_, i) => i); for (const c of w.replace(/[^a-z]/g, '')) { const next = [0]; for (let i = 1; i <= want.length; i++) next[i] = Math.min(row[i] + 1, next[i - 1] + 1, row[i - 1] + (want[i - 1] !== c)); row = next; if (row[want.length] <= miss) return true } return false };
  const isDue = w => like(w, 'totalamountdue', 2) || like(w, 'totalamtdue', 1);
  const alone = r => r?.m.length === 1 && !/[a-z]{3}/.test(r.w.replace(/\bphp\b/, ''));
  function dueVal(rs, i, two) { // beside it, also without centavos; else the nearest amount standing alone
    const at = two ? [i, i + 1] : [i]; for (const k of at) { const v = !alone(rs[k]) && !dotless(rs[k].t) && !rs[k].m.length ? null : val(rs, k); if (v && v[1] === k) return v }
    for (const k of at) { const m = rs[k].t.replace(/(?<=\d)[oO]/g, '0').match(/(?:^|\s)(\d{1,3}(?:,\d{3})+|\d{1,6})\s*$/); if (m && +m[1].replace(/,/g, '') > 0) return [+m[1].replace(/,/g, ''), k, true] }
    for (const k of at) { const m = rs[k].t.replace(/(?<=[\d.,])[oO]/g, '0').match(/(\d{1,3}(?:,\d{3})+|\d{1,6})[.,](\d?)\s*$/); if (m && +m[1].replace(/,/g, '') > 0) return [+(m[1].replace(/,/g, '') + '.' + (m[2] || 0)), k, true] } // its last digit wasn't seen
    const y = rs[i].y, l = [i - 1, at[at.length - 1] + 1].filter(k => alone(rs[k]) && Math.abs(rs[k].y - y) < 2.2 * Math.max(rs[i].h, rs[k].h)).sort((a, b) => Math.abs(rs[a].y - y) - Math.abs(rs[b].y - y)); return l.length ? [rs[l[0]].m[0], l[0], true] : null;
  }
  const CHANGE = /\b(chan[gcq]e|chg|sukli)\b/;
  function money(rs) {
    const tot = [], cash = [], chg = []; let unread = false;
    rs.forEach((r, i) => {
      const one = isDue(r.w), two = !one && !r.m.length && rs[i + 1] && /tota/.test(r.w) && !isDue(rs[i + 1].w) && !CHANGE.test(rs[i + 1].w) && isDue(r.w + rs[i + 1].w);
      if (one || two) { const v = dueVal(rs, i, two); if (v && v[0] > 0) tot.push({ n: v[0], i: v[1], s: 120, put: v[2] }); else unread = true; return }
      const v = val(rs, i); if (!v || v[0] < 0) return;
      if (CHANGE.test(r.w) && !/\b(exchange|for change|small change)\b/.test(r.w)) return void chg.push({ n: v[0], i: v[1] });
      if (/^(amount|fare|total( fare| amount)?)\b.*\bcash$/.test(r.w) && r.m.length === 1) { tot.push({ n: v[0], i: v[1], s: 60 }); cash.push({ n: v[0], i: v[1], real: true }); return } // "Amount: P120.00 Cash" says how it was paid
      if (/\b(cash|tendered|tender|amount paid|amt paid|amount received|payment|paid)\b/.test(r.w) && !/\b(cashier|cashback|cash ?in|cash ?out|change)\b/.test(r.w) && !/\btota[lt] due\b/.test(r.w)) return void (v[0] > 0 && cash.push({ n: v[0], i: v[1], real: /\bcash\b/.test(r.w) }));
      if (!(v[0] > 0)) return; const k = TOTALS.find(([re]) => re.test(r.w)); if (!k) return;
      const incl = /\b(total|due|sales?|amount)\b.*\b(vat|tax|v a t) ?(inc[a-z]*)\b|\binc[a-z]* (of )?(vat|tax)\b/.test(r.w); // "Total (VAT inclusive)" is still the total
      if (NOT_TOTAL.test(r.w) && !incl && !(k[1] === 100 && !/\b(sub ?total|vat ?able|discounts?|less|net of vat)\b/.test(r.w))) { const c = r.w.match(/\btota[lt]\b.*\b(items?|qty|pcs)\b|\b(items?|qty|pcs)\b.*\btota[lt]\b/); if (!c || r.m.length !== 1) return; tot.push({ n: v[0], i: v[1], s: 60 }); return }
      tot.push({ n: v[0], i: v[1], s: k[1], put: v[2] });
    });
    const paid = [...cash].sort((a, b) => b.real - a.real || b.n - a.n), left = []; for (const p of paid) for (const c of chg) if (p.n > c.n) left.push({ n: num2(p.n - c.n), p, c });
    /* sales before tax and the 12% tax printed apart add up to what was paid, when that sum is printed too */
    const before = rs.find(r => /\bvat ?able\b/.test(r.w) && r.m[r.m.length - 1] > 0), tax = before && rs.find(r => /\b(vat|v a t)\b/.test(r.w) && r !== before && Math.abs(r.m[r.m.length - 1] / before.m[before.m.length - 1] - .12) < .002);
    if (tax && !tot.some(t => t.s === 120)) { const n = num2(before.m[before.m.length - 1] + tax.m[tax.m.length - 1]), i = rs.findLastIndex(r => r.m.some(m => Math.abs(m - n) < .021)); if (i >= 0) tot.push({ n: rs[i].m.find(m => Math.abs(m - n) < .021), i, s: 75 }) }
    const agrees = t => left.find(x => Math.abs(x.n - t.n) < .011), last = l => l[l.length - 1], best = Math.max(0, ...tot.map(t => t.s));
    const t = last(tot.filter(t => t.s === 120)) || [...tot].sort((a, b) => b.s - a.s).find(agrees) || last(tot.filter(t => t.s === best));
    const rest = n => { const out = []; for (const x of [...[...tot].sort((a, b) => b.s - a.s), ...left.map(x => ({ n: x.n, i: null }))]) if (x.n !== n && !out.some(o => o.n === x.n)) out.push({ n: x.n, i: x.i }); return out.slice(0, 3) };
    if (!t) { const x = left.find(x => x.c.n > 0); return x ? { total: x.n, at: null, sure: false, cash: x.p.n, change: x.c.n, rest: rest(x.n) } : { total: 0, at: null, sure: false, cash: 0, change: 0, rest: [] } }
    const x = agrees(t), p = x ? x.p : paid.find(p => p.real && p.n > t.n), same = tot.filter(o => o.n === t.n).length > 1 || paid.some(p => p.n === t.n), clash = t.s < 120 && tot.some(o => o.s >= 70 && o.n !== t.n);
    const sure = !!x || !unread && (same || t.s >= 70 && !clash && !t.put && !(paid[0]?.n < t.n));
    /* the cash line can't be read, or doesn't fit: a total printed twice and the change tell what was handed over, a likely bill plus maybe some coins */
    const back = !x && same && !(p && p.n === t.n) && last(chg.filter(c => c.n > 0)), gave = back ? num2(t.n + back.n) : 0, extra = gave % 50 % 20;
    if (back && [100, 500, 1000].some(b => { const y = Math.ceil(t.n / b) * b; return y > t.n && (Math.abs(gave - y) < .011 || num2(gave - y) === num2(extra) && extra > 0 && extra < 20) })) return { total: t.n, at: t.i, sure, cash: gave, change: back.n, rest: rest(t.n) };
    const exact = !p && cash.some(c => c.n === t.n && (c.real || /\breceived\b/.test(rs[c.i].w))); // paid with exactly this in cash
    return { exact, total: t.n, at: t.i, sure, cash: p && (p.real || p.n > t.n) ? p.n : 0, change: p ? num2(p.n - t.n) : 0, rest: x ? [] : rest(t.n) };
  }

  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], iso = (y, m, d) => { y = +y < 100 ? 2000 + +y : +y; m = +m; d = +d; const x = new Date(y, m - 1, d); return m >= 1 && x.getMonth() === m - 1 && x.getDate() === d ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '' };
  const days = (a, b) => Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / 864e5);
  /* Receipts here print the month first. The day first is taken only where the month first makes no sense. */
  function date(rs, now) {
    const all = []; for (const r of rs) {
      if (/\b(valid|until|issued|issuance|permit|ptu|accr[a-z]*|expir[a-z]*|exp|mfg|birth|effective|min|return|since|draw)\b/.test(r.w)) continue; const t = r.t.replace(/(?<=[\d\/-])[oO]|[oO](?=[\d\/-])/g, '0'), l = [];
      for (const m of t.matchAll(/(?<!\d)(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)/g)) l.push([iso(m[1], m[2], m[3])]);
      for (const m of t.matchAll(/(?<![\d\/.-])(\d{1,2})([-\/.])(\d{1,2})\2(20\d\d|\d\d)(?!\d)/g)) l.push([iso(m[4], m[1], m[3]), iso(m[4], m[3], m[1])]);
      for (const m of t.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s-]*(\d{1,2})(?!\d)(?:st|nd|rd|th)?[,\s-]+(20\d\d|\d\d)(?!\d)/gi)) l.push([iso(m[3], MON.indexOf(m[1].toLowerCase()) + 1, m[2])]);
      for (const m of t.matchAll(/(?<!\d)(\d{1,2})[\s-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?[\s-]*(20\d\d|\d\d)(?!\d)/gi)) l.push([iso(m[3], MON.indexOf(m[2].toLowerCase()) + 1, m[1])]);
      const guess = !l.length; if (guess) for (const m of t.replace(/(\d)\s?([-\/.,])\s?(?=\d)/g, '$1$2').matchAll(/(?<![\d\/.,-])(\d{1,2})[-\/.,](\d{1,2})[-\/.,](2\S{3})(?!\S)/g)) for (const y of [now.slice(0, 4), String(now.slice(0, 4) - 1)]) if ([...y].filter((c, i) => c === m[3][i]).length >= 3) { l.push([iso(y, m[1], m[2]), iso(y, m[2], m[1])]); break } // one digit of the year was misread
      for (const c of l) { const ok = c.filter(d => d && days(d, now) >= 0 && days(d, now) <= 400); if (!ok.length) continue; const [a, b] = ok, swap = b && b !== a && days(a, now) > 45 && days(b, now) <= 7; all.push({ d: swap ? b : a, sure: !guess && !swap && days(a, now) <= 31 }) }
    }
    return all.sort((a, b) => days(a.d, now) - days(b.d, now))[0] || null;
  }

  const SHOPS = [[/\bjollibee\b/, 'Jollibee', 'Eating out'], [/\bmc ?donalds?\b|\bmcdo\b/, 'McDonald’s', 'Eating out'], [/\bkfc\b|kentucky fried/, 'KFC', 'Eating out'], [/\bchowking\b/, 'Chowking', 'Eating out'], [/\bmang inasal\b/, 'Mang Inasal', 'Eating out'], [/\bgreenwich\b/, 'Greenwich', 'Eating out'], [/\bstarbucks\b/, 'Starbucks', 'Eating out'], [/\bburger king\b/, 'Burger King', 'Eating out'], [/\bdunkin\b/, 'Dunkin’', 'Eating out'], [/\bred ribbon\b/, 'Red Ribbon', 'Eating out'], [/\bgoldilocks\b/, 'Goldilocks', 'Eating out'], [/\bshakeys?\b/, 'Shakey’s', 'Eating out'], [/\bpizza hut\b/, 'Pizza Hut', 'Eating out'], [/\bmax s restaurant\b|\bmaxs restaurant\b/, 'Max’s', 'Eating out'],
    [/\b7 ?eleven\b|\bseven eleven\b/, '7-Eleven', 'Groceries'], [/\bmini ?stop\b|\buncle johns?\b/, 'Uncle John’s', 'Groceries'], [/\bfamily ?mart\b/, 'FamilyMart', 'Groceries'], [/\balfa ?mart\b/, 'Alfamart', 'Groceries'], [/\blawson\b/, 'Lawson', 'Groceries'], [/\bpuregold\b/, 'Puregold', 'Groceries'], [/\bsave ?more\b/, 'Savemore', 'Groceries'], [/\bsm (super ?market|hyper ?market)\b|\bsuper ?value inc\b/, 'SM Supermarket', 'Groceries'], [/\brobinson ?s? (super ?market|easy ?mart)\b/, 'Robinsons Supermarket', 'Groceries'], [/\blandmark\b/, 'Landmark', 'Groceries'], [/\bwalter ?mart\b/, 'WalterMart', 'Groceries'], [/\bs ?& ?r\b/, 'S&R', 'Groceries'], [/\blanders\b/, 'Landers', 'Groceries'], [/\bdali\b/, 'Dali', 'Groceries'], [/\bo ?save\b/, 'O!Save', 'Groceries'],
    [/\bmercury drug\b/, 'Mercury Drug', 'Health'], [/\bwatsons\b/, 'Watsons', 'Health'], [/\bsouth ?star drug\b/, 'Southstar Drug', 'Health'], [/\brose pharmacy\b/, 'Rose Pharmacy', 'Health'], [/\bgeneri[ck]a\b/, 'Generika', 'Health'], [/\bthe generics pharmacy\b|\btgp\b/, 'The Generics Pharmacy', 'Health'],
    [/\bace hardware\b/, 'Ace Hardware', 'Home & repairs'], [/\bhandyman\b/, 'Handyman', 'Home & repairs'], [/\bwilcon\b/, 'Wilcon', 'Home & repairs'], [/\bmr ?diy\b|\bmr d i y\b|\bdo it yourself\b/, 'MR.DIY', 'Home & repairs'], [/\buniqlo\b/, 'Uniqlo', 'Shopping'], [/\bminiso\b/, 'Miniso', 'Shopping'], [/\bnational book ?store\b/, 'National Book Store', 'Shopping'], [/\bdecathlon\b/, 'Decathlon', 'Shopping'], [/\bdaiso\b/, 'Daiso', 'Shopping']].map(([re, name, cat]) => ({ re, name, cat }));
  const KINDS = [[/\b(drug ?store|pharmacy|botica|clinic|hospital|dental|laboratory|medical)\b/, 'Health'], [/\b(super ?market|grocery|mini ?mart|convenience|hyper ?market|mart)\b/, 'Groceries'], [/\b(restaurant|resto|cafe|coffee|kape|kitchen|grill|bakery|bakeshop|eatery|pizza|burger|tea|ramen|lechon|manok|chicken|bbq|food|dine in|take ?out)\b/, 'Eating out'], [/\b(hardware|home ?center|depot)\b/, 'Home & repairs'], [/\b(salon|barber[a-z]*|spa)\b/, 'Personal care'], [/\b(book ?store|department store|boutique|apparel)\b/, 'Shopping'], [/\b(electric|waterworks|water district)\b/, 'Electricity & water'], [/\b(hotel|inn|resort|airlines?)\b/, 'Travel'], [/\b(tablets?|capsules?|syrup)\b/, 'Health']];
  const RIDE = [[/\b(taxi|grab ?car|angkas|joyride)\b/, 'Grab & taxi'], [/\b(transport|transit|bus(es)?|jeepney|shuttle|fare)\b(?! (terminal|station|stop|bay))/, 'Commute']];
  const NOT_SHOP = /\b(malls?|edsa|cor|corner|district|ncr|registered|supplier|tin|vat|min|serial|s n|sn|tel|telephone|phone|fax|mobile|receipt|invoice|official|sales invoice|welcome|thank|date|time|cashier|pos|terminal|table|order|customer|street|st|ave|avenue|road|rd|brgy|barangay|city|floor|flr|bldg|building|blk|lot|province|philippines|metro manila|operated|owned|www|com|permit|accr|trans|branch|copy|dine in|take ?out|report)\b/;
  const title = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s\-(&\/])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  function shop(rs) {
    const head = rs.slice(0, 12), first = head.findIndex(r => r.m.length), top = head.slice(0, first < 2 ? 8 : first);
    const two = head.slice(1).map((r, i) => ({ w: head[i].w + ' ' + r.w, t: head[i].t + ' ' + r.t })); // a logo can take two lines: "Robinsons", "Supermarket"
    for (const r of [...head, ...two]) { const b = !/\b(operated|owned)\b/.test(r.w) && SHOPS.find(b => b.re.test(plain(r.t)) || b.re.test(r.w)); if (b) return { name: b.name, cat: b.cat, sure: true } }
    const l = top.slice(0, 7).filter(r => { const n = (r.w.match(/[a-zñ]/g) || []).length; return n >= 3 && n > r.t.replace(/\s/g, '').length * .6 && !NOT_SHOP.test(r.w) && (r.t.match(/\d/g) || []).length < 4 });
    /* the name comes first. Only much bigger letters just below it win, as under a slogan */
    const pick = l.slice(1, 3).find(r => r.h > l[0].h * 1.6) || l[0];
    const name = pick ? title(pick.t.replace(/^[^\p{L}\d]+|[^\p{L}\d)!]+$/gu, '').replace(/[\s,]+(inc|corp|corporation|co|ltd|opc|phils?|ph)\.?(?=$|[\s,]+(inc|corp|corporation|co|ltd|opc)\.?$)/gi, '').replace(/\s+/g, ' ')).slice(0, 40) : '', of = (l, t) => l.find(([re]) => re.test(t))?.[1], all = l => l.map(r => r.w).join(' '), own = of([...RIDE, ...KINDS], plain(name));
    return { name, cat: own || of([...KINDS, ...RIDE], all(head)) || of([...KINDS, ...RIDE], all(rs)) || '', own: !!own, sure: false };
  }

  /* Several tickets printed one after another on the same paper: the top of the first one comes again further down, and each has its
     own amount. They are added up when their numbers differ. The same number twice is a copy of one ticket, and counts once.
     Without readable numbers, times that differ will do, but then it is only a guess; else the sum is only offered. */
  const letters = r => r.w.replace(/[^a-zñ]/g, '');
  const alike = (a, b) => { const n = Math.max(a.length, b.length); if (!n || Math.abs(a.length - b.length) > n * .4) return 0; let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next } return 1 - row[b.length] / n };
  function tickets(rs) {
    if (rs.some(r => /\b(customer|merchant|store|passenger|conductor|driver|office|file|bank)s? copy\b|\bduplicate\b|\breprint/.test(r.w))) return null;
    const one = (r, re) => r.t.replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0').match(re)?.[0] || '';
    for (let i = 0; i < Math.min(7, rs.length); i++) {
      const top = letters(rs[i]); if (top.length < 8 || rs[i].m.length) continue; const at = [0]; for (let j = i + 4; j < rs.length; j++) if (j - i - at[at.length - 1] > 3 && alike(top, letters(rs[j])) >= .75) at.push(j - i);
      if (at.length < 2 || at.length > 10) continue; const l = at.map((a, k) => ({ a, rs: rs.slice(a, at[k + 1]) })); for (const x of l) x.m = money(x.rs); const none = l.filter(x => !(x.m.total > 0 && x.m.at !== null)); if (none.length === l.length) continue;
      for (const x of l) { x.id = ''; x.time = ''; for (const r of x.rs) { if (!x.id && /\b(invoice|ticket|receipt|trans|txn|or|si|ref|control)\b/.test(r.w)) x.id = one(r, /\d{4,}(?!.*\d{4,})/); x.time ||= one(r, /(?<!\d)\d{1,2}:\d\d(:\d\d)?/) } }
      const has = k => l.every(x => x[k]), differ = k => new Set(l.map(x => x[k])).size === l.length, say = x => x.rs.map(letters).filter(t => t.length > 3), first = say(l[0]), same = l.slice(1).every(x => { const o = say(x), [a, b] = first.length < o.length ? [first, o] : [o, first]; return a.filter(t => b.some(u => alike(t, u) >= .7)).length >= a.length * .6 });
      /* tickets that are the same otherwise, but one amount is only the end of the other (20 and 120): its first digit wasn't seen */
      let mend = false; const full = l.reduce((x, y) => y.m.total > x.m.total ? y : x).m.total, tail = n => n !== full && n >= 10 && full.toFixed(2).endsWith(n.toFixed(2)); if (none.length && !(same && has('id') && differ('id'))) continue;
      for (const x of none) { x.m.at = Math.max(0, x.rs.findIndex(r => /\b(amount|fare|total)\b/.test(r.w))); x.m.total = full; mend = true } // its amount couldn't be read at all
      if (same) for (const x of l) if (tail(x.m.total)) { x.m.total = full; mend = true }
      if (has('id') && !differ('id')) return null; const go = same && (has('id') || has('time') && differ('time')), equal = l.every(x => x.m.total === l[0].m.total);
      return { go, sure: go && !mend && has('id') && !(has('time') && !differ('time')) && (equal || l.every(x => x.m.sure)), n: num2(l.reduce((s, x) => s + x.m.total, 0)), parts: l.map(x => ({ n: x.m.total, i: x.a + x.m.at })), cash: l.some(x => x.m.cash || /\bcash\b/.test(x.rs[x.m.at].w)) };
    }
    return null;
  }

  /* what else it was paid with, so the account can be looked at */
  const paidBy = rs => { const t = rs.map(r => r.w).join(' \n '); return /\bg ?cash\b/.test(t) ? 'gcash' : /\b(maya|paymaya)\b/.test(t) ? 'maya' : /\b(visa|master ?card|credit card|debit card|card no|swiped|approval code|bancnet|jcb|amex)\b/.test(t) ? 'card' : '' };

  /* the rows that say how it was paid, without numbers, so a bank's name can be matched with an account */
  const payRows = rs => [...new Set(rs.slice(4).filter(r => !/\b(tin|vat|permit|www)\b/.test(r.w)).map(r => plain(r.t).replace(/\S*\d\S*/g, '').trim()).filter(t => t && t.split(' ').length < 4))].slice(0, 60);

  /* What was bought: a row with a name and a price, or a name with its price on the row below. The rows end at the total. */
  function items(rs, at) {
    const end = rs.findIndex((r, i) => i === at || r.m.length && (TOTALS.some(([re, k]) => k > 40 && re.test(r.w)) || /\bsub ?total\b/.test(r.w))), out = []; let name = '';
    const clean = t => t.replace(/(₱|\bphp|\bp(?=\s?\d))?\s*-?\d[\d,]*\.\d{2,3}(?!\d)(\s?[A-Z]{1,2}(?=\s|$))?/gi, ' ').replace(/^\s*\d{1,3}\s*(x|pcs?|@)?\s+(?=\S*\p{L})/iu, '').replace(/\s+(\d+\s*)?([x@]|pcs?)?\s*(\d+\s*)?$/i, '').replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu, '').replace(/\s+/g, ' ');
    const l = rs.slice(0, end < 0 ? 0 : end), code = n => /^[A-Z]{0,6}[\d-]{3,}[A-Z]?$/i.test(n); for (const [i, r] of l.entries()) {
      if (/\bqty\b/.test(r.w) && r.m.length && name) { out.push({ n: title(name).slice(0, 60), a: r.m[r.m.length - 1] }); name = ''; continue } // "Qty: 1.000  380.00  380.00" under its name
      if (/^\W*\d*\W*(items?|qty|pcs)\b/i.test(r.t) || /\b(no|number) of items\b/.test(r.w)) { name = ''; continue } // how many there are
      if (NOT_TOTAL.test(r.w) && !/\b(items?|cards?|pcs|change|points?|zero)\b/.test(r.w) || /\b(cash|tendered|service|svc|charge|tin|invoice|receipt|table|guests?|cashier|date|time)\b/.test(r.w)) { name = ''; continue }
      const n = clean(r.t), word = (n.match(/\p{L}/gu) || []).length > 1; if (!r.m.length) { name = word ? n : ''; continue }
      const next = code(n) && l[i + 1] && !l[i + 1].m.length ? clean(l[i + 1].t) : '', a = r.m[r.m.length - 1], nm = (next.match(/\p{L}/gu) || []).length > 2 ? next : word && !(name && /^[x@\d\s]*$/i.test(n)) ? n : name; name = ''; // a code and its price can come before the name
      if (a > 0 && nm) out.push({ n: title(nm).slice(0, 60), a });
    }
    return out.slice(0, 40);
  }

  /* What an item is, by its words. Receipts cut words short, so the short forms count too. "Any" fits a grocery and a meal, and says nothing by itself. */
  const ITEMS = [
    ['Health', /\b(tab(let)?s?|cap(sule)?s?|syr(up)?|susp|\d+ ?mg|biogesic|neozep|bioflu|paracetamol|ibuprofen|cetirizine|loratadine|mefenamic|amoxicillin|losartan|amlodipine|metformin|vit(amin)?s?|ascorbic|medicine|gamot|ointment|bandage|gauze|alcohol|face ?mask|thermometer|efficascent|betadine)\b/],
    ['Commute', /\b(fare|beep|bus ticket|single journey|toll|parking)\b/],
    ['Load & data', /\b(e ?load|prepaid|load|regular load|data promo|gosurf|gigasurf)\b/],
    ['Home & repairs', /\b(bulb|led|lite|lamp|light|screw(driver)?s?|nails?|hammer|paint|brush|tape|glue|sealant|faucet|hose|pipe|socket|plug|outlet|extension|wire|cable tie|adhesive|hooks?|bolts?|drill|padlock|hinge|battery|batteries|organizer|hanger|mop|broom|dustpan)\b/],
    ['Personal care', /\b(shamp(oo)?|cond(itioner)?|toothp(aste)?|toothbrush|soap|deo(dorant)?|lotion|facial|sunscreen|razor|napkins?|sanitary|body ?wash|haircut|perfume|cologne)\b/],
    ['Groceries', /\b(det(ergent)?|bleach|fabcon|fab ?con|dishwashing|tissue|bigas|eggs?|itlog|cooking oil|vinegar|suka|toyo|soy sauce|patis|sugar|asukal|flour|noodles|sardines|corned|canned|tuna|spam|butter|margarine|oats|cereal|gatas|powdered milk|diaper|(water|wtr|h2o) \d+ ?l)\b/],
    ['Eating out', /\b(ice ?cream|ice ?cup[a-z]*|sundae|cone|magnum|cornetto|popcorn|[a-z]*popcorn[a-z\d]*|ulam|meals?|with rice|w rice|combo|value meal|burger|fries|pizza|pasta|siomai|siopao|hot ?dog|sandwich|shawarma|fried chicken|chickenjoy|lechon|bbq|sisig|soup|noodle soup|ramen|sushi|latte|americano|cappuccino|espresso|frappe|coffee|kape|milk ?tea|shake|donuts?|cake|halo ?halo|pancit|adobo|sinigang)\b/],
    ['any', /\b(bottled|water|juice|soda|coke|pepsi|sprite|royal|beer|chips|biscuits?|cookies|choco(late)?|candy|bread|milk|\d+ ?ml|bag|plastic|rice)\b/]];
  const itemCat = n => { const w = plain(n); return ITEMS.find(([, re]) => re.test(w))?.[0] || '' };
  /* The category most of the money went to, when nearly all of it is clear: { cat, of: the item that says so, sure } */
  function bought(l, cat = itemCat) {
    const sum = {}, top = {}; let all = 0; for (const { n, a } of l) { const c = cat(n) || '?'; all += a; sum[c] = (sum[c] || 0) + a; if (!top[c] || a > top[c].a) top[c] = { n, a } }
    const known = Object.keys(sum).filter(c => c !== '?' && c !== 'any').sort((a, b) => sum[b] - sum[a]), c = known[0]; if (!c || sum[c] < all * .5 || (sum['?'] || 0) > all * .3) return null;
    return { cat: c, of: top[c].n, sure: known.length === 1 && !sum['?'] };
  }

  /* Papers that aren't from a shop: a beep card top-up and a lotto ticket. The name is how such a record is found among earlier ones. */
  const PAPERS = [{ key: 'beep', name: 'Top-up Beep Card', cat: 'Commute', is: t => /\b(automated fare|fare collection)\b|\bbeep\b/.test(t) && /\b(add value|remaining value|top ?up|reload|load)\b/.test(t) || /\badd value\b[^]*\bremaining value\b/.test(t) },
    { key: 'lotto', name: 'Lotto', cat: 'Leisure', is: t => /\b((ultra|grand|super|mega)? ?lotto|pcso|ez ?2|suertres|swertres)\b/.test(t) && /\b(ticket|draw|bet|price|dst)\b/.test(t) || /\bticket price\b/.test(t) && (/\bdraw\b/.test(t) || /\binclusive of dst\b/.test(t)) }];
  const paper = rs => { const t = rs.map(r => plain(r.t)).join(' \n '); return PAPERS.find(p => p.is(t)) || null };

  /* A finished ride in Grab or inDrive: its two places, what was paid, and the toll in it. inDrive doesn't write its own name on that screen. */
  function ride(rs) {
    const t = rs.map(r => plain(r.t)).join('\n'), has = re => re.test(t); if (has(/\b(vat ?able|tin|cashier|official receipt)\b/)) return null;
    const app = has(/\bgrab/) && has(/\b(metered fare|fare details|pick ?up fare|final amount charged)\b/) ? 'Grab' : has(/\bin ?drive\b/) && has(/\b(fare|total paid)\b/) || has(/\b(city|city to city|intercity) ride\b|\bride completed\b/) && has(/\bduration\b/) && has(/\bdistance\b/) ? 'inDrive' : ''; if (!app) return null;
    const at = re => rs.findIndex(r => re.test(plain(r.t))), time = /\b\d{1,2}[:.]\d\d\s*([ap]\.?m\.?)?(?![\d])/i;
    const minus = r => /[-–−]\s*(₱|p|php)?\s*\d/i.test(r.t) || /\b(promo|discount|voucher|coupon)\b/.test(r.w), pays = at(/^(final amount charged|total paid|amount charged|total fare|total)\b/), sum = pays < 0 ? null : val(rs, pays);
    const from = at(/^(fare details|payment details)\b|^([il] )?paid$/), part = from < 0 || pays < 0 ? [] : rs.slice(from + 1, pays).filter(r => r.m.length === 1), all = num2(part.reduce((s, r) => s + (minus(r) ? -1 : 1) * Math.abs(r.m[0]), 0)), fare = rs.find(r => /\bfare\b/.test(r.w) && r.m.length), toll = rs.find(r => /\btolls?\b/.test(r.w) && r.m.length);
    /* the places: between the state of the ride and its details in inDrive, just above the fare in Grab. An address can take more than one line. */
    const end = app === 'Grab' ? (from >= 0 ? from : pays) : at(/^duration\b/), top = app === 'Grab' ? 0 : Math.max(at(/\bcompleted\b/), at(/\bcity ride\b/)) + 1, l = [];
    for (const r of rs.slice(top, Math.max(top, end))) { const n = r.t.split(/ {2,}/).map(b => b.replace(time, '').replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '').trim()).filter(b => (b.match(/\p{L}/gu) || []).length > 1).join(' ').replace(/^(\p{Ll}{1,2}|[OQ])\s+(?=\p{Lu})/u, ''); if (!n || r.m.length || app === 'Grab' && /\bgrab ?maps\b|^(standard|saver|premium|grab ?car|6 seater|4 seater)\b/i.test(n)) { if (l.length) l[l.length - 1].y = -1e9; continue } const b = l[l.length - 1]; if (b && r.y - b.y < 1.75 * Math.max(r.h, b.h) && !time.test(r.t)) Object.assign(b, { n: b.n + ' ' + n, y: r.y }); else l.push({ n, y: r.y, h: r.h, time: time.test(r.t) }) }
    const timed = l.filter(x => x.time), two = app === 'Grab' ? l.slice(-2) : timed.length > 1 ? [timed[0], timed[timed.length - 1]] : l.length > 1 ? [l[0], l[l.length - 1]] : [];
    return { app, from: two.length > 1 ? place(two[0].n) : '', to: two.length > 1 ? place(two[1].n) : '', total: sum ? Math.abs(sum[0]) : 0, at: sum ? sum[1] : null, sure: !!sum && (part.length ? Math.abs(all - Math.abs(sum[0])) < .011 : false), toll: toll ? toll.m[toll.m.length - 1] : 0, fare: fare?.m[0] || 0, by: /\bgrab ?pay\b/.test(t) ? 'grabpay' : '' };
  }
  /* "NAIA Terminal 1 Departure Area Entrance 1" is NAIA T1 */
  const place = s => (s.replace(/\bterminal\s+(\d)\b/i, 'T$1').replace(/[\s,(-]+((main|north|south|east|west|front|back|side)\s+)?(entrance|exit|gate|lobby|departures?|arrivals?|drop ?-?off|pick ?-?up)\b.*$/i, '').replace(/\s+/g, ' ').trim() || s).slice(0, 34);

  function read(given, now, w, h) { // w, h: the size of the photo; without them it's taken to be upright
    const { lines, turn } = upright(given, w, h), rs = rows(lines), m = money(rs), d = date(rs, now), rd = ride(rs), pp = rd ? { key: 'ride', name: rd.app + (rd.from ? ` - ${rd.from} to ${rd.to}` : ''), cat: 'Grab & taxi' } : paper(rs), s = pp ? { name: pp.name, cat: pp.cat, own: true, sure: true } : shop(rs), tk = pp ? null : tickets(rs), l = pp ? [] : tk ? tk.parts.map((x, i) => ({ n: `Ticket ${i + 1}`, a: x.n })) : items(rs, m.at);
    const box = i => i === null ? null : rs[i].box, both = tk && { n: tk.n, box: box(tk.parts[0].i), parts: tk.parts.map(x => ({ n: x.n, box: box(x.i) })) };
    if (rd) Object.assign(m, { total: rd.total, at: rd.at, sure: rd.sure, cash: 0, change: 0, exact: false, rest: !rd.sure && rd.fare && rd.fare !== rd.total ? [{ n: rd.fare, i: null }] : [] });
    if (tk?.go) Object.assign(m, { total: tk.n, sure: tk.sure, cash: 0, at: tk.parts[0].i, rest: tk.parts.filter((x, i, l) => l.findIndex(y => y.n === x.n) === i).slice(0, 3) });
    return { total: m.total, totalSure: m.sure, box: box(m.at), parts: tk?.go ? both.parts : null, rest: [...(both && !tk.go ? [both] : []), ...m.rest.map(x => ({ n: x.n, box: box(x.i) }))].slice(0, 3), gave: m.cash, cash: m.cash > m.total ? m.cash : 0, change: m.cash > m.total ? num2(m.cash - m.total) : 0, date: d?.d || '', dateSure: !!d?.sure, shop: s.name, cat: s.cat, catOwn: !!s.own, shopSure: s.sure, paidBy: m.cash || m.exact || tk?.go && tk.cash ? 'cash' : paidBy(rs), head: rs.slice(0, 8).map(r => plain(r.t)), found: rs.length, turn, items: l, paper: pp?.key || '', ride: rd, pay: payRows(rs) };
  }
  /* the rows of a screenshot, for slip.js */
  const slip = (given, now, w, h) => { const { lines, turn } = upright(given, w, h); return turn || ride(rows(lines)) ? null : (typeof Slip === 'undefined' ? require('./slip.js') : Slip).read(rows(lines), rs => date(rs, now)) };
  return { read, itemCat, bought, upright, rows, amounts, alike, slip };
})();
if (typeof module !== 'undefined') module.exports = Receipt;
