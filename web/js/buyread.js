/* Reading a shopping list: what each line asks for, which part of the store it's in, and what it should cost (no screen code).
   An item: { n: name, q: how much ('5 kg', '12'), p: the price of all of it in pesos }. */
const Buy = (() => {
  const UNIT = { kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', k: 'kg', g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', l: 'L', liter: 'L', liters: 'L', litre: 'L', litres: 'L', litro: 'L', ml: 'ml', pc: 'pcs', pcs: 'pcs', piece: 'pcs', pieces: 'pcs', piraso: 'pcs', pack: 'pack', packs: 'pack', pk: 'pack', dozen: 'dozen', dosena: 'dozen', tray: 'tray', trays: 'tray', bottle: 'bottle', bottles: 'bottle', bote: 'bottle', can: 'can', cans: 'can', lata: 'can', box: 'box', boxes: 'box', sachet: 'sachet', sachets: 'sachet', bundle: 'bundle', bundles: 'bundle', tali: 'bundle', bag: 'bag', bags: 'bag', sack: 'sack', sacks: 'sack', sako: 'sack', roll: 'roll', rolls: 'roll', jar: 'jar', jars: 'jar' };
  const NUM = '(\\d+\\s*/\\s*\\d+|\\d+(?:\\.\\d+)?|½|¼|¾)', U = Object.keys(UNIT).sort((a, b) => b.length - a.length).join('|');
  const num = s => s === '½' ? .5 : s === '¼' ? .25 : s === '¾' ? .75 : /\//.test(s) ? (([a, b]) => b > 0 ? a / b : NaN)(s.split('/').map(Number)) : +s;
  const r2 = n => Math.round(n * 100) / 100, PRICE = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)', amt = s => +s.replace(/,/g, '');
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  /* the same thing written a little differently: "Egg", "eggs" */
  const key = n => plain(n).split(' ').map(w => w.length > 3 ? /(s|x|z|ch|sh)es$|oes$/.test(w) ? w.slice(0, -2) : w.replace(/([^s])s$/, '$1') : w).join(' ');
  const size = q => { const m = new RegExp(`^${NUM}\\s*([a-z]*)$`, 'i').exec(String(q || '').trim()); if (!m) return null; const v = num(m[1].replace(/\s/g, '')), u = UNIT[m[2].toLowerCase()] || (m[2] ? null : 'pcs'); if (!(v > 0) || !u) return null; return u === 'g' ? { v: v / 1000, u: 'kg' } : u === 'ml' ? { v: v / 1000, u: 'L' } : u === 'dozen' ? { v: v * 12, u: 'pcs' } : { v, u } };
  const qty = (a, u) => `${a.replace(/\s/g, '')}${u && UNIT[u.toLowerCase()] !== 'pcs' ? ' ' + UNIT[u.toLowerCase()] : ''}`;

  /* One line. big: a list of bigger things, where a number at the end is its price and not how many. */
  function read(line, big) {
    let s = String(line || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\ufe0f]/g, ' ').replace(/^\s*(?:(?:[-–—*•·◦▪►>]|\[[ xX✓]?\]|[☐☑☒✓✔✅□■○●])\s*)+/u, '').replace(/^\s*\d{1,2}[.)]\s+(?=\D)/, '').replace(/\s+/g, ' ').trim(); if (!/[\p{L}]/u.test(s)) return null;
    let p = 0, q = '', each = false, m;
    const cut = re => { m = re.exec(s); if (m) s = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); return m };
    if (cut(new RegExp(`(?:^|\\s)@\\s*(?:₱|php|p)?\\s*${PRICE}(?=\\s|$)`, 'i'))) { p = amt(m[1]); each = true }
    else if (cut(new RegExp(`(?:₱|\\bphp\\s?|\\bp(?=\\d))\\s*${PRICE}(?:\\s*(each|ea)\\b)?`, 'i')) || cut(new RegExp(`\\b${PRICE}\\s*(?:pesos?|php)\\b(?:\\s*(each|ea)\\b)?`, 'i'))) { p = amt(m[1]); each = !!m[2] }
    const sized = () => cut(new RegExp(`(?:^|\\s|\\()${NUM}\\s*(${U})\\b\\.?\\)?(?:\\s+(?:of|ng|na)\\b)?`, 'i')), times = () => cut(new RegExp(`(?:^|\\s)(?:x\\s*${NUM}|${NUM}\\s*x)(?=\\s|$)`, 'i'));
    if (sized()) { const a = m; q = qty(a[1], a[2]); const k = UNIT[a[2].toLowerCase()]; if (/^(kg|g|L|ml)$/.test(k) && times()) { s += ' ' + q; q = qty(m[1] || m[2]) } } else if (times()) q = qty(m[1] || m[2]);
    if (!q && (m = new RegExp(`^${NUM}\\s+(?=\\D)`).exec(s)) && !/^\d+\s*-/.test(s)) { q = qty(m[1]); s = s.slice(m[0].length) }
    if (m = new RegExp(`\\s(${PRICE}|[½¼¾]|\\d+/\\d+)$`).exec(s)) { const t = m[1], v = num(t.replace(/,/g, '')); if (!p && (big ? v >= 20 : v >= 50 || q && v >= 10)) p = v; else if (!q && !big) q = qty(t); else m = null; if (m) s = s.slice(0, m.index) }
    s = s.replace(/^[\s,:;\-–]+|[\s,:;\-–(]+$/g, '').replace(/\s+/g, ' ').slice(0, 60).trim(); if (!/\p{L}/u.test(s)) return null;
    const k = size(q); if (each && k) p = r2(p * k.v); return { n: s[0].toUpperCase() + s.slice(1), q, p: p > 0 && p < 1e7 ? r2(p) : 0 };
  }
  /* Several: each line, and what commas separate. The comma in 1,500 stays. */
  const readAll = (text, big) => String(text || '').slice(0, 20000).split(/\r?\n|;|,(?!\d{3}\b)/).map(x => read(x, big)).filter(Boolean).slice(0, 150);

  /* What something costs now, from the last price: k = { p, q }. Half the weight is half the price; other units can't be compared. */
  function price(k, q) {
    if (!(k?.p > 0)) return 0; if (String(k.q || '') === String(q || '')) return k.p; const a = size(k.q || '1'), b = size(q || '1'); if (!a || !b || a.u !== b.u) return 0;
    if (!q) return k.q ? 0 : k.p; return r2(k.p * b.v / a.v);
  }

  /* The parts of a store, in the order they are walked through */
  const PARTS = [['veg', 'Fruit and vegetables'], ['meat', 'Meat, fish and eggs'], ['dry', 'Rice and pantry'], ['milk', 'Bread and dairy'], ['snack', 'Snacks and drinks'], ['home', 'Home'], ['care', 'Personal care and health'], ['baby', 'Baby and pets'], ['etc', 'Other']];
  const WORDS = [
    ['baby', /\b(diapers?|baby|infant|pampers|wipes|dog|cat|pet|cat litter|pedigree|whiskas)\b/],
    ['care', /\b(shampoo|conditioner|toothpaste|toothbrush|colgate|safeguard|bath soap|body wash|deodorant|deo|lotion|facial|sunscreen|razors?|napkins?|pads|tampons?|cotton|perfume|cologne|alcohol|vitamins?|ascorbic|medicine|gamot|biogesic|paracetamol|neozep|bioflu|face mask|mouthwash|floss|band ?aid)\b/],
    ['home', /\b(dish|dishwashing|soap|sabon|detergent|ariel|surf|tide|bleach|zonrox|fabcon|downy|fabric|tissues?|toilet|kitchen|paper towels?|garbage|trash|sponge|mop|walis|broom|candles?|batter(?:y|ies)|bulb|foil|cling|insect|baygon|matches|posporo|lpg|gasul|air freshener|joy)\b/],
    ['dry', /\b(canned|corned|sardinas|sardines?|tuna|spam|noodles?|pancit|canton|pasta|spaghetti|macaroni|sauce|ketchup|catsup|suka|vinegar|toyo|soy|patis|bagoong|oyster|oil|mantika|bigas|rice|flour|harina|sugar|asukal|salt|asin|peppercorn|paminta|seasoning|magic sarap|knorr|cubes?|mayo(?:nnaise)?|peanut butter|jam|honey|oats|oatmeal|cereal|beans|munggo|monggo|gata|tomato sauce|broth|breadcrumbs|lucky me)\b/],
    ['snack', /\b(chips|chippy|piattos|nova|biscuits?|crackers|skyflakes|cookies?|choco(?:late)?s?|cand(?:y|ies)|nuts|popcorn|ice cream|juice|soda|coke|cola|sprite|royal|pepsi|beer|wine|water|tubig|tea|tsaa|coffee|kape|nescafe|milo|energy drink|snacks?)\b/],
    ['milk', /\b(bread|tinapay|pandesal|loaf|buns?|cake|milk|gatas|cheese|keso|butter|margarine|yogh?urt|cream|creamer|yakult)\b/],
    ['meat', /\b(chicken|manok|pork|baboy|beef|baka|meat|karne|liempo|kasim|giniling|ground|ribs|fish|isda|bangus|tilapia|galunggong|salmon|shrimps?|hipon|squid|pusit|crabs?|tahong|eggs?|itlog|hotdogs?|hot dogs?|bacon|ham|longganisa|tocino|tapa|sausages?|nuggets|tofu|tokwa|liver|atay|siomai)\b/],
    ['veg', /\b(fruits?|prutas|vegetables?|veggies|gulay|bananas?|saging|apples?|mansanas|oranges?|mango(?:es)?|mangga|grapes|ubas|watermelon|pakwan|papaya|pineapple|pinya|lemon|calamansi|kalamansi|avocado|onions?|sibuyas|garlic|bawang|ginger|luya|tomato(?:es)?|kamatis|potato(?:es)?|patatas|carrots?|cabbage|repolyo|pechay|kangkong|malunggay|lettuce|cucumber|pipino|eggplants?|talong|ampalaya|sitaw|okra|sayote|kalabasa|squash|broccoli|cauliflower|spinach|celery|corn|mais|kamote|gabi|labanos|radish|sili|chili|bell pepper|mushrooms?|strawberr(?:y|ies)|pears?|melon|upo|togue)\b/],
  ];
  const part = n => { const w = plain(n); return WORDS.find(([, re]) => re.test(w))?.[0] || 'etc' };
  return { read, readAll, key, size, price, part, PARTS };
})();
if (typeof module !== 'undefined') module.exports = Buy;
