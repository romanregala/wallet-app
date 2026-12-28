/* Reads a Wallet by BudgetBakers CSV export and turns it into app records.
   Runs in the browser (window.WalletImport) and in Node (tests, one-off conversion).

   What it cleans up:
   - the two halves of a transfer become one record
   - ~70 overlapping categories become the short list in CATS
   - labels that only repeat the category are dropped; trips, people and projects stay
   - money lent, borrowed, passed on or paid back becomes a "person" record, outside income and spending */
(function (root) {
  const CATS = {
    expense: ['Eating out', 'Groceries', 'Palengke', 'Commute', 'Grab & taxi', 'Shopping', 'Load & data', 'Electricity & water', 'Internet', 'Home & repairs', 'Housing loan', 'Rent', 'Health', 'Personal care', 'Family support', 'Gifts & giving', 'Subscriptions', 'Leisure', 'Travel', 'Insurance', 'Education & papers', 'Taxes', 'Fees & charges', 'Loan payments', 'Other'],
    income: ['Salary', 'Interest & dividends', 'Cashback & rewards', 'Refunds', 'Money from family', 'Other income'],
  };
  const MAP = {
    'Alone': 'Eating out', 'Friends': 'Eating out', 'Family': 'Eating out', 'Work': 'Eating out', 'Food & Drinks': 'Eating out', 'Restaurant, fast-food': 'Eating out', 'Bar, cafe': 'Eating out', 'Alcohol, tobacco': 'Eating out',
    'Supermarket': 'Groceries', 'Sari-sari Store': 'Groceries', 'Groceries': 'Groceries', 'Wetmarket': 'Palengke',
    'Public Transport': 'Commute', 'Public transport': 'Commute', 'Train': 'Commute', 'Transportation': 'Commute', 'Fuel': 'Commute', 'Parking': 'Commute', 'Taxi': 'Grab & taxi',
    'Tech': 'Shopping', 'Shopping': 'Shopping', 'Fashion': 'Shopping', 'Stationary': 'Shopping', 'Hardware Store': 'Home & repairs', 'Home': 'Home & repairs', 'Maintenance, repairs': 'Home & repairs',
    'Phone, cell phone': 'Load & data', 'Communication, PC': 'Load & data', 'Energy, utilities': 'Electricity & water', 'Internet': 'Internet', 'Rent': 'Rent', 'Housing': 'Rent',
    'Drug-store': 'Health', 'Doctor': 'Health', 'Doctors': 'Health', 'Wellness': 'Health', 'Haircut': 'Personal care', 'Massage': 'Personal care', 'Health and beauty': 'Personal care',
    'Allowance': 'Family support', 'Cash Gifts': 'Gifts & giving', 'Gifts': 'Gifts & giving', 'Souvenirs': 'Gifts & giving', 'Charity, gifts': 'Gifts & giving',
    'TV, Streaming': 'Subscriptions', 'Books, audio, subscriptions': 'Subscriptions', 'Subscription': 'Subscriptions', 'Software, apps, games': 'Subscriptions',
    'Attractions': 'Leisure', 'Lottery, gambling': 'Leisure', 'Life & Entertainment': 'Leisure', 'Hotel': 'Travel', 'Airplane': 'Travel', 'Travels': 'Travel',
    'Insurances': 'Insurance', 'Property insurance': 'Insurance', 'Taxes': 'Taxes', 'Consultation': 'Education & papers', 'Charges, Fees': 'Fees & charges', 'Financial expenses': 'Fees & charges',
  };
  const INC = { 'Salary': 'Salary', 'Income': 'Salary', 'Wage, invoices': 'Salary', 'Interests, dividends': 'Interest & dividends', 'Refunds': 'Refunds', 'Allowance': 'Money from family' };
  const WITH = { 'Alone': 'solo', 'Family': 'family', 'Friends': 'friends', 'Work': 'work' };
  // labels that say the same thing as the category
  const NOISE = new Set(['transfer', 'food & drinks', 'transpo', 'credit', 'fees', 'savings', 'gift', 'utilities', 'subscription', 'mobile', 'debts', 'home', 'medicine', 'insurance', 'fashion', 'hardware', 'leisure', 'accommodation', 'health', 'dorm']);
  const DEBT = new Set(['Loans', 'Lending', 'Lend', 'Debt', 'Debts', 'DEBT', 'Savings', 'Transfer', 'Lending, renting']);

  function parseCSV(text, d) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
      else if (c === '"') q = true;
      else if (c === d) { row.push(f); f = '' }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = [] }
      else f += c;
    }
    row.push(f); if (row.some(x => x !== '')) rows.push(row);
    return rows;
  }
  function read(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/)[0] || '', d = first.split(';').length > first.split(',').length ? ';' : ',';
    const rows = parseCSV(text, d), h = (rows.shift() || []).map(x => x.trim().toLowerCase());
    if (!['account', 'amount', 'date', 'transfer', 'category'].every(k => h.includes(k))) return null;
    return rows.map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i] || ''); o.amount = +o.amount; o.ref = +(o.ref_currency_amount || o.amount); return o }).filter(o => o.account && o.date && !isNaN(o.amount));
  }
  const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = ((a * 33) ^ c) >>> 0; b = ((b * 31) ^ c) >>> 0 } return a.toString(36) + b.toString(36) };
  const r2 = n => Math.round(n * 100) / 100;
  const kind = n => /\bcc\b|credit/i.test(n) ? 'Credit card' : /^(wallet|cash)|wallet$/i.test(n) ? 'Cash' : /gcash|maya|grab|shopee/i.test(n) ? 'E-wallet' : /sss|pag-?ibig|mp2|vul|sunlife|crypto|gotrade|seedbox/i.test(n) ? 'Investment' : /passbook|banko/i.test(n) ? 'Savings' : 'Bank';

  function person(r) {
    const n = r.note; let m;
    if ((m = n.match(/^me\s*(?:→|->)\s*([^:]+?)\s*(?::\s*(.*))?$/i))) return { who: m[1], what: m[2] || '' };
    if ((m = n.match(/^([^:]+?)\s*(?:→|->)\s*me\s*(?::\s*(.*))?$/i))) return { who: m[1], what: m[2] || '' };
    if ((m = n.match(/^(?:payment|funds) (?:from|to) (.+)$/i))) return { who: m[1], what: '' };
    if ((m = n.match(/^lend to (.+)$/i))) return { who: m[1], what: 'Lent' };
    return null;
  }
  function category(r) {
    const c = r.category, n = r.note, inc = r.amount > 0;
    if (inc) { if (/cashback|voucher|referral/i.test(n)) return 'Cashback & rewards'; if (/refund/i.test(n)) return 'Refunds'; if (/allowance/i.test(n) && c !== 'Refunds') return 'Money from family'; return INC[c] || (MAP[c] ? 'Refunds' : 'Other income') }
    if (c === 'Loans' || c === 'Debt') return /salary loan|credit|instal/i.test(n) ? 'Loan payments' : /\bhome/i.test(r.labels) ? 'Housing loan' : 'Loan payments';
    if (/^(aircon|gasul)/i.test(n)) return 'Home & repairs';
    if (/switch game/i.test(n)) return 'Leisure';
    if (c === 'Services') return /laundry|tayloring/i.test(n) ? 'Personal care' : /lalamove|deliver/i.test(n) ? 'Grab & taxi' : /seminar|renewal|school|nbi|dfa|lto|deped|license|card/i.test(n) ? 'Education & papers' : /repair|quickie/i.test(n) ? 'Shopping' : 'Other';
    return MAP[c] || 'Other';
  }
  /* rows from read() -> {records, accounts:[{name,cur,kind}], labels:[], people:[]}; acctId(name) gives the id to store */
  function convert(rows, acctId) {
    const out = [], seen = {}, people = {}, labels = {}, A = {}, curOf = {};
    for (const r of rows) { A[r.account] = 1; const k = curOf[r.account] = curOf[r.account] || {}; k[r.currency || 'PHP'] = (k[r.currency || 'PHP'] || 0) + 1 }
    const who = n => { n = n.trim(); const k = n.toLowerCase(); return people[k] = people[k] || n };
    for (const r of rows) if (r.payee) { const p = person(r); if (p && p.who.toLowerCase() === r.payee.trim().toLowerCase()) who(r.payee) }
    const id = (p, s) => { const k = p + hash(s); seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? k + '-' + seen[k] : k };
    const base = r => {
      const cur = r.currency || 'PHP', amt = r2(Math.abs(r.amount)), php = r2(Math.abs(cur === 'PHP' ? r.amount : r.ref)), t = { amt, cur, php, acct: acctId(r.account), date: r.date.slice(0, 10), ts: Date.parse(r.date.replace(' ', 'T') + '+08:00') || 0, note: r.note.trim(), old: 1 };
      const lb = r.labels.split('|').map(x => x.trim()).filter(x => x && !NOISE.has(x.toLowerCase()));
      if (lb.length) { t.labels = lb; lb.forEach(l => labels[l] = (labels[l] || 0) + 1) }
      return t;
    };
    const groups = {};
    for (const r of rows) if (r.transfer === 'true' && r.amount) (groups[r.date] = groups[r.date] || []).push(r);
    for (const g of Object.values(groups)) {
      const outs = g.filter(r => r.amount < 0), ins = g.filter(r => r.amount >= 0);
      for (const o of outs) {
        // the other half: same note and the closest peso value
        let best = -1, bd = Infinity;
        ins.forEach((x, i) => { const d = Math.abs(Math.abs(x.ref) - Math.abs(o.ref)) + (x.note === o.note ? 0 : 1e6) + (x.account === o.account ? 1e9 : 0); if (d < bd) { bd = d; best = i } });
        const t = base(o);
        if (best >= 0 && bd < 1e9) { const y = ins.splice(best, 1)[0]; t.type = 'transfer'; t.to = acctId(y.account); if ((y.currency || 'PHP') !== t.cur) { t.amt2 = r2(y.amount); t.cur2 = y.currency } else if (Math.abs(y.amount) !== Math.abs(o.amount)) t.amt2 = r2(y.amount) }
        else { t.type = 'adjust'; t.dir = 'out'; t.note = t.note || 'Transfer with no other side' }
        t.id = id('w', 'T|' + o.account + '|' + o.date + '|' + o.amount); out.push(t);
      }
      for (const y of ins) { const t = base(y); t.type = 'adjust'; t.dir = 'in'; t.note = t.note || 'Transfer with no other side'; t.id = id('w', 'T|' + y.account + '|' + y.date + '|' + y.amount); out.push(t) }
    }
    for (const r of rows) {
      if (r.transfer === 'true' || !r.amount) continue;
      const t = base(r), inc = r.amount > 0, p = person(r);
      t.id = id('w', r.account + '|' + r.date + '|' + r.amount);
      if (p && (DEBT.has(r.category) || people[p.who.toLowerCase()])) { t.type = 'person'; t.dir = inc ? 'in' : 'out'; t.person = who(p.who); t.note = p.what || t.note }
      else if (/convert to instal|credit to cash$|credit instal|credit - instal/i.test(r.note)) { t.type = 'adjust'; t.dir = inc ? 'in' : 'out' } // the purchase itself was already counted
      else if (r.category === 'Loans' && inc) { t.type = 'adjust'; t.dir = 'in' }
      else if (/^(debt|debts|lend|transfer|savings)$/i.test(r.category) && /^\d+ gives|^top-up|^deposit to|^withdraw|to php$|^change$/i.test(r.note)) { t.type = 'adjust'; t.dir = inc ? 'in' : 'out' }
      else { t.type = inc ? 'income' : 'expense'; t.cat = category(r); if (t.cat === 'Eating out' && WITH[r.category]) t.w = WITH[r.category] }
      out.push(t);
    }
    out.sort((a, b) => a.ts - b.ts);
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];
    return { records: out, accounts: Object.keys(A).map(n => ({ name: n, cur: top(curOf[n]), kind: kind(n) })), labels: Object.keys(labels), people: [...new Set(out.filter(t => t.person).map(t => t.person))] };
  }
  const api = { CATS, read, convert, parseCSV, kind };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WalletImport = api;
})(typeof window !== 'undefined' ? window : globalThis);
