/* How a bill is divided. Sums only, in centavos, and nothing else from the app is needed here. */
const Shares = (() => {
  const c = n => Math.round((+n || 0) * 100);
  /* I paid. who: everyone in the bill, '' is me. What the items don't cover (service charge, tax, a discount) follows the size of each order. */
  function all({ total, how, who, items = [], own = {} }) {
    const T = c(total), sh = {}, raw = {}, on = items.filter(x => c(x.a) > 0); let base = 0, left = T, bad = '';
    if (!(T > 0)) return { sh, bad: 'total', extra: 0 };
    if (how === 'own') { for (const w of who) if (w) { sh[w] = c(own[w]); left -= sh[w] } if (left < 0) bad = 'over'; else if (who.some(w => w && !(sh[w] > 0))) bad = 'own'; sh[''] = Math.max(0, left); return done(sh, bad, 0) }
    for (const w of who) raw[w] = 0;
    if (how === 'even') { for (const w of who) raw[w] = 1; base = who.length } else for (const x of on) { const l = x.w.filter(w => who.includes(w)); if (!l.length) { bad ||= 'free'; continue } for (const w of l) raw[w] += c(x.a) / l.length; base += c(x.a) }
    if (!base) return { sh, bad: bad || 'items', extra: 0 };
    for (const w of who) { sh[w] = Math.floor(raw[w] * T / base + 1e-6); left -= sh[w] }
    const last = who.includes('') && raw[''] > 0 ? '' : [...who].sort((a, b) => raw[b] - raw[a])[0]; sh[last] += left; // odd centavos
    return done(sh, bad, how === 'item' ? T - on.reduce((s, x) => s + c(x.a), 0) : 0);
  }
  const done = (sh, bad, extra) => ({ sh: Object.fromEntries(Object.entries(sh).map(([k, v]) => [k, v / 100])), bad, extra: extra / 100 });
  /* Someone else paid: only my part. When the items cover most of the bill, the rest is shared by size too; else the rest is what others had. */
  function mine({ total, how, n = 2, items = [], own }) {
    const T = c(total); if (how === 'own') { const v = c(own); return { n: v / 100, items: v / 100, extra: 0, bad: !(v > 0) ? 'own' : T && v > T ? 'over' : '' } }
    if (!(T > 0)) return { n: 0, items: 0, extra: 0, bad: 'total' };
    if (how === 'even') return { n: Math.round(T / n) / 100, items: Math.round(T / n) / 100, extra: 0, bad: '' };
    const all = items.reduce((s, x) => s + c(x.a), 0), me = items.reduce((s, x) => s + (x.on ? c(x.a) / (x.by || 1) : 0), 0), most = all >= T * .75;
    const v = Math.round(most && all ? me * T / all : me); return { n: v / 100, items: Math.round(me) / 100, extra: (v - Math.round(me)) / 100, rest: most ? 0 : (T - all) / 100, bad: !v ? 'items' : v > T ? 'over' : '' };
  }
  return { all, mine };
})();
if (typeof module !== 'undefined') module.exports = Shares;
