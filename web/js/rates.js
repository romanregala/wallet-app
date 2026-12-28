/* Exchange rates: Claude searches the web for them, and nothing changes until the person has checked them. */

const ratesAsk = codes => `Search the web for today's mid-market exchange rates into Philippine pesos (PHP) for: ${codes.join(', ')}.
Reply with JSON only, no other words, in this shape: {"rates":[{"code":"XXX","php":0.0,"date":"YYYY-MM-DD"}]}
"php" is how many pesos ONE unit of that currency buys, with at least four significant digits (one unit even for currencies such as JPY or VND, never 100 or 1,000). "date" is the day the source gives for the rate. Use only rates you found in the search. Leave a currency out if you did not find it.`;

/* Claude's answer comes from the web, so only plain, positive numbers for the currencies asked about are kept. */
function readRates(text, codes) {
  let j; try { j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) } catch (e) { return [] }
  const got = {};
  for (const x of Array.isArray(j?.rates) ? j.rates : []) if (codes.includes(x?.code) && typeof x.php === 'number' && isFinite(x.php) && x.php > 0) got[x.code] = { code: x.code, php: +x.php.toPrecision(6), date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : '' };
  return codes.map(c => got[c]).filter(Boolean);
}
/* A big jump may be a real move since the last update, or a wrong number, so it starts switched off. */
const rateJump = (now, was) => was > 0 ? now / was - 1 : 0;
const rateOdd = r => Math.abs(rateJump(r.php, +S.rates[r.code])) > .15;
const rateOld = r => !!r.date && r.date < dstr(new Date(Date.now() - 7 * 864e5));

let RT = null; // the search in progress, or the rates waiting to be checked
function ratesSheet(html) { openSheet('Latest rates', `<div id="rts">${html}</div>`) }
async function getRates() {
  RT?.stop?.abort();
  const me = RT = { stop: new AbortController() }, codes = Object.keys(S.rates), here = () => RT === me && $('#rts');
  ratesSheet('<p class="sec" role="status">Claude is searching the web for today’s rates. This can take a minute.</p>');
  const slow = setTimeout(() => { me.slow = true; me.stop.abort() }, 120000);
  let fail = '';
  try {
    const ai = await useClaude();
    if (!ai) fail = 'Claude isn’t available in this view, so the rates can’t be looked up here.';
    else if (!(await ai.limits()).webSearch) fail = 'Claude can’t search the web in this view, so the rates can’t be looked up here.';
    else if (here()) {
      const a = await ai(ratesAsk(codes), { webSearch: true, cache: false, signal: me.stop.signal });
      me.list = readRates(a.text || '', codes);
      me.src = (Array.isArray(a.sources) ? a.sources : []).filter(s => /^https?:\/\//i.test(s?.url)).slice(0, 5);
      if (!me.list.length) fail = 'Claude didn’t find usable rates this time.';
      else if (!me.src.length) fail = 'Claude answered without a source, so these rates weren’t used.';
    }
  } catch (e) { fail = me.slow ? 'The search took too long.' : claudeErr(e) }
  clearTimeout(slow);
  if (!here()) return;
  if (fail) return ratesSheet(`<p class="note">${esc(fail)} Your rates haven’t changed.</p><div class="row"><button class="b p" data-a="ratesGo">Try again</button></div>`);
  const none = codes.filter(c => !me.list.some(r => r.code === c));
  ratesSheet(`<p class="sec">Pesos for one unit. Switch off any you don’t want to change.</p>
    ${me.list.map(r => {
      const was = +S.rates[r.code], d = rateJump(r.php, was) * 100, why = [rateOdd(r) && 'Big change, so check it first', rateOld(r) && 'Rate is over a week old'].filter(Boolean).join('. ');
      return `<label class="ck line"><input type="checkbox" role="switch" data-rt="${esc(r.code)}"${rateOdd(r) || rateOld(r) ? '' : ' checked'}><span><span class="t">${esc(r.code)}</span><span class="small mut num">${esc(was)} to <b>${esc(r.php)}</b> (${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}%)${r.date ? ', ' + esc(fdate(r.date, { month: 'short', day: 'numeric' })) : ''}</span>${why ? `<span class="small warnt">${why}</span>` : ''}</span></label>`;
    }).join('')}
    ${none.length ? `<p class="small mut sec">Not found, so not changed: ${esc(none.join(', '))}</p>` : ''}
    <p class="small sec">Sources: ${me.src.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)}</a>`).join(', ')}</p>
    <p class="small mut">This changes the peso value of your foreign accounts and new records. Past records stay the same. Your bank’s own rate may differ a little.</p>
    <div class="row" style="margin-top:14px"><button class="b p" data-a="ratesSave">Use these rates</button></div>`);
}
function saveRates() {
  const on = new Set($$('[data-rt]').filter(e => e.checked).map(e => e.dataset.rt)), l = (RT?.list || []).filter(r => on.has(r.code));
  if (!l.length) return toast('Switch on at least one rate');
  const was = Object.fromEntries(l.map(r => [r.code, S.rates[r.code]])), at = S.ratesAt;
  for (const r of l) S.rates[r.code] = r.php;
  S.ratesAt = today(); saveS(); closeSheet(); RT = null;
  toast(`${l.length} ${l.length === 1 ? 'rate' : 'rates'} updated`, () => { Object.assign(S.rates, was); S.ratesAt = at; saveS() });
}
const ratesFirst = () => sure('Get the latest rates?', `Claude will search the web for ${Object.keys(S.rates).length} currencies. It uses some of your Claude usage and can take up to two minutes. You check the rates before they’re saved.`, 'Yes, search', getRates, 'Not now');
Object.assign(ACT, { ratesGet: ratesFirst, ratesGo: getRates, ratesSave: saveRates });
