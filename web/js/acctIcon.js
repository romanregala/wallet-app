/* The icon of an account: one of Wallet's own logos, one found by the bank's name or website (phone app only), or an uploaded image.
   A chosen icon is kept on the account as a small picture (a.icon), so it works offline and syncs with the settings. */
const ICON_PX = 96, ICON_MAX = 14000; // the side in pixels, and the longest text it may take up
const isIcon = v => typeof v === 'string' && v.length <= ICON_MAX && /^data:image\/(png|webp|jpeg);base64,[\w+/=]+$/.test(v);
/* names people type, and the website the icon comes from. Banks with a built-in logo aren't needed here. */
const SITES = [
  [/metro ?bank/, 'metrobank.com.ph'], [/land ?bank|\blbp\b/, 'landbank.com'], [/\bpnb\b|philippine national/, 'pnb.com.ph'], [/security ?bank|\bsbc\b/, 'securitybank.com'],
  [/\bpsb(ank)?\b/, 'psbank.com.ph'], [/\baub\b|asia united/, 'aub.com.ph'], [/\bdbp\b/, 'dbp.ph'], [/tonik/, 'tonikbank.com'], [/own ?bank/, 'ownbank.com'], [/\buno\b/, 'uno.bank'],
  [/bank ?com\b|bank of commerce/, 'bankcom.com.ph'], [/pbcom/, 'pbcom.com.ph'], [/maybank/, 'maybank.com'], [/hsbc/, 'hsbc.com.ph'], [/\bciti(bank)?\b/, 'citi.com'],
  [/coins\.?ph/, 'coins.ph'], [/paypal/, 'paypal.com'], [/payoneer/, 'payoneer.com'], [/revolut/, 'revolut.com'], [/palawan/, 'palawanpay.com'], [/lazada/, 'lazada.com.ph'],
  [/\bcol\b/, 'colfinancial.com'], [/binance/, 'binance.com'], [/etoro/, 'etoro.com'], [/home ?credit/, 'homecredit.ph'], [/bill ?ease/, 'billease.ph'], [/atome/, 'atome.ph'],
  [/manulife/, 'manulife.com.ph'], [/\baxa\b/, 'axa.com.ph'], [/\bfwd\b/, 'fwd.com.ph'], [/pru ?life/, 'prulifeuk.com.ph'], [/phil ?health/, 'philhealth.gov.ph'], [/\bgsis\b/, 'gsis.gov.ph'],
];
const knownSite = n => SITES.find(s => s[0].test(n.toLowerCase()))?.[1] || '';
/* "https://www.bank.com/ph" -> "www.bank.com"; empty when it isn't a website */
const siteIn = t => { const h = t.trim().toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0]; return h.length <= 100 && /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(h) ? h : '' };
/* where to look for what was typed: that website, a known bank, else the likely addresses for the name */
function sitesFor(t) {
  const s = siteIn(t); if (knownSite(t)) return [...new Set([s, knownSite(t)].filter(Boolean))]; if (s) return [s];
  const w = t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); return w.length < 3 || w.length > 40 ? [] : [w + '.com.ph', w + '.ph', w + '.com'];
}

/* ---- making the small picture ---- */
const loadImg = src => new Promise((yes, no) => { const i = new Image(); i.onload = () => i.naturalWidth || /^data:image\/svg/.test(src) ? yes(i) : no(Error('empty')); i.onerror = () => no(Error('not an image')); i.src = src });
function smallIcon(draw) { // draw(context, side); smaller until it is light enough to sync with the settings
  for (const [px, q] of [[ICON_PX, .9], [ICON_PX, .75], [ICON_PX, .5], [64, .6]]) {
    const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; draw(x, px);
    let u = c.toDataURL('image/webp', q); if (!u.startsWith('data:image/webp')) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, px, px); u = c.toDataURL('image/jpeg', q) }
    if (isIcon(u)) return u;
  }
  throw Error('too large');
}
const wholeIcon = async src => { const i = await loadImg(src), w = i.naturalWidth || 96, h = i.naturalHeight || 96, u = smallIcon((x, s) => { const k = s / Math.max(w, h); x.drawImage(i, (s - w * k) / 2, (s - h * k) / 2, w * k, h * k) }); return { icon: u, px: /^data:image\/svg/.test(src) ? 999 : Math.max(w, h) } };

/* ---- finding one. Only the phone app may fetch from other sites. ---- */
const canFind = () => !!window.Phone?.getUrl;
const picUrl = r => { // bytes -> data URI, by what they are and not what the server calls them
  const b = r.data || '', t = b.startsWith('iVBOR') ? 'png' : b.startsWith('/9j/') ? 'jpeg' : b.startsWith('R0lG') ? 'gif' : b.startsWith('UklG') ? 'webp' : b.startsWith('AAABA') ? 'x-icon' : /svg/i.test(r.type) ? 'svg+xml' : ''; if (!t || b.length > 3e6) throw Error('not an image'); return `data:image/${t};base64,${b}`;
};
/* some banks are known to Google only with www. in front */
const orWww = (s, f) => f(s).catch(e => { if (s.startsWith('www.')) throw e; return f('www.' + s) });
const googleIcon = async s => ({ ...await orWww(s, async h => wholeIcon(picUrl(await Phone.getUrl(`https://www.google.com/s2/favicons?domain=${h}&sz=128`, 'blob')))), site: s, from: 'From Google' });
async function siteIcon(s) { // the picture the website offers to phones, else its largest icon
  const r = await orWww(s, h => Phone.getUrl(`https://${h}/`, 'text')), base = /^https:/.test(r.url || '') ? r.url : `https://${s}/`, d = new DOMParser().parseFromString(String(r.data).slice(0, 5e5), 'text/html');
  const l = [...d.querySelectorAll('link[rel][href]')].filter(e => /(^|\s)(icon|apple-touch-icon(-precomposed)?)(\s|$)/i.test(e.getAttribute('rel'))).map(e => ({ u: e.getAttribute('href'), n: parseInt(e.getAttribute('sizes')) || (/apple/i.test(e.getAttribute('rel')) ? 180 : /svg/.test(e.getAttribute('type') || e.getAttribute('href')) ? 128 : 16) })).sort((a, b) => b.n - a.n).slice(0, 2);
  for (const x of [...l, { u: '/apple-touch-icon.png' }]) try { const u = new URL(x.u, base); if (u.protocol === 'data:' && /^data:image\//.test(u.href)) return { ...await wholeIcon(u.href), site: s, from: 'From its site' }; if (u.protocol !== 'https:') continue; return { ...await wholeIcon(picUrl(await Phone.getUrl(u.href, 'blob'))), site: s, from: 'From its site' } } catch (e) { }
  throw Error('none');
}
async function findIcons(t) {
  const list = sitesFor(t), got = (await Promise.allSettled(list.flatMap(s => [googleIcon(s), ...(list.length < 3 ? [siteIcon(s)] : [])]))).filter(r => r.status === 'fulfilled').map(r => r.value), seen = new Set();
  return got.filter(g => !seen.has(g.icon) && seen.add(g.icon)).sort((a, b) => (b.px >= 48) - (a.px >= 48)).slice(0, 5);
}

/* ---- in the account form ---- */
let IC = null; // { by: 'auto' | 'me', site, busy, n }: how the icon in the open form came about
const formAcct = () => ({ name: $('#ask [data-f=name]')?.value.trim() || '', kind: $('#ask [data-f=kind]')?.value, icon: $('#icV')?.value || undefined });
const iconField = a => { IC = { by: a?.icon ? 'me' : 'auto', site: '', busy: false, n: 0, edit: !!a }; return ['icon', '', '', { html: `<div class="sec"><span class="lb">Icon</span><div class="icr"><span id="icP"></span><span class="ict" role="status"><b id="icT"></b><span class="small mut" id="icS"></span></span><button type="button" class="b s" data-a="iconPick">Change</button></div><input type="hidden" id="icV" data-f="icon" value="${esc(a?.icon || '')}"></div>` }] };
function showIcon() {
  if (!$('#icV')) return; const a = formAcct(), own = isIcon(a.icon), b = !own && a.icon !== 'abc' && brandOf(a);
  $('#icP').innerHTML = badge(a.name ? a : { ...a, name: '?' });
  const [t, s] = IC.busy ? ['Looking for its icon…', ''] : own ? IC.by === 'auto' ? ['Found for ' + a.name, 'From ' + IC.site] : ['Your chosen icon', ''] : b ? ['Wallet’s own logo', 'Works offline'] : a.kind === 'Cash' && a.icon !== 'abc' ? ['Drawing for cash', ''] : [a.name ? 'First letters' : 'Type the name first', a.name ? canFind() ? 'Tap Change to find or upload one' : 'Tap Change to upload one' : canFind() ? 'Wallet looks for its icon' : ''];
  $('#icT').textContent = t; $('#icS').textContent = s; $('#icS').hidden = !s;
}
let icT; function iconTyped() { // a found icon follows the name until you pick one yourself
  if (!$('#icV')) return; if (IC.by === 'me') return showIcon(); $('#icV').value = ''; IC.busy = false; const n = ++IC.n, me = IC; clearTimeout(icT); showIcon();
  const a = formAcct(), s = canFind() && !brandOf(a) && a.kind !== 'Cash' && knownSite(a.name); if (!s || navigator.onLine === false) return;
  icT = setTimeout(async () => {
    const live = () => IC === me && me.n === n && me.by === 'auto' && $('#icV'); if (!live()) return; me.busy = true; showIcon(); let g = null; try { g = await googleIcon(s) } catch (e) { }
    if (!live()) return; me.busy = false; if (g) { $('#icV').value = g.icon; me.site = s } showIcon();
  }, 700);
}
document.addEventListener('input', e => { if ($('#icV') && e.target.closest?.('#ask') && /^(name|kind)$/.test(e.target.dataset.f)) iconTyped() });
function setIcon(v) { if (!$('#icV')) return; IC.by = 'me'; IC.n++; IC.busy = false; $('#icV').value = v; showIcon() }

/* ---- the popup to choose one ---- */
const icClose = t => `<button type="button" class="b x" data-c="x" aria-label="${t}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
function iconPick() {
  const d = $('#icD'), a = formAcct(), plain = { ...a, icon: undefined }, own = brandOf(plain) || a.kind === 'Cash', first = [...(isIcon(a.icon) ? [{ v: a.icon, t: 'In use' }] : []), ...(own ? [{ v: '', t: a.kind === 'Cash' && !brandOf(plain) ? 'Drawing' : 'Wallet’s logo' }] : []), { v: 'abc', t: 'Letters' }];
  let opts = first, on = first.find(o => o.v === (a.icon || ''))?.v ?? 'abc', run = 0, msg = '';
  d.innerHTML = `<div class="shh"><h2 id="icH">Choose an icon</h2>${icClose('Close')}</div>${canFind() ? `<form><label>Bank’s name or website<span class="icq"><input id="icQ" maxlength="100" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(knownSite(a.name) || a.name)}"><button class="b s">Find</button></span></label></form>` : ''}<p class="small mut" id="icM" role="status"></p><div class="icg"></div><button type="button" class="b wide ib" data-c="up">${icon('photo')}Upload an image</button>${canFind() ? '<p class="small mut" style="margin:12px 0 0">Finding one asks Google and the bank’s website for a picture. They never get your account or balance.</p>' : ''}<button type="button" class="b p wide" data-c="ok" style="margin-top:16px">Use this icon</button>`;
  const draw = () => { d.querySelector('.icg').innerHTML = opts.map((o, i) => `<button type="button" data-i="${i}" ${press(o.v === on)}>${badge({ ...a, name: a.name || '?', icon: o.v || undefined })}<span>${esc(o.t)}</span>${o.s ? `<span class="mut">${esc(o.s)}</span>` : ''}</button>`).join(''); const m = d.querySelector('#icM'); m.textContent = msg; m.hidden = !msg };
  const find = async () => {
    const t = d.querySelector('#icQ').value.trim(), n = ++run; if (!t) return; if (navigator.onLine === false) { msg = 'No signal. You can still upload an image.'; return draw() }
    msg = 'Looking…'; draw(); const got = await findIcons(t); if (n !== run || !d.open) return;
    opts = [...got.map(g => ({ v: g.icon, t: g.px < 48 ? 'Small, may blur' : g.from, s: g.site.replace(/^www\./, '') })), ...first]; if (got.length) on = got[0].icon; else if (!opts.some(o => o.v === on)) on = first[0].v;
    msg = got.length ? siteIn(t) || knownSite(t) ? '' : 'These are guesses from the name. Check that it’s your bank, or type its website.' : 'Nothing found. Try the bank’s website, such as bank.com.ph, or upload an image.'; draw();
  };
  d.onsubmit = e => { e.preventDefault(); e.stopPropagation(); document.activeElement?.blur?.(); find() };
  d.onclick = e => { e.stopPropagation(); if (e.target === d) return d.close(); const b = e.target.closest('button'); if (!b) return; if (b.dataset.i) { on = opts[b.dataset.i].v; draw(); d.querySelector(`[data-i="${b.dataset.i}"]`).focus() } else if (b.dataset.c === 'x') d.close(); else if (b.dataset.c === 'up') $('#icF').click(); else if (b.dataset.c === 'ok') { setIcon(on); d.close() } };
  d.onkeydown = e => e.stopPropagation(); d.onclose = () => { run++; d.onclose = d.onclick = d.onkeydown = d.onsubmit = null; d.innerHTML = ''; $('[data-a=iconPick]')?.focus({ preventScroll: true }) };
  draw(); d.showModal(); if (canFind() && !own && !isIcon(a.icon) && a.name) find();
}

/* ---- fitting an uploaded image in the square. It stays on this device until the account is saved. ---- */
function fitIcon(c, size) {
  return new Promise(done => {
    const d = $('#crop'); let out = null, k, x, y, was = null; const P2 = new Map(); // k: zoom, 1 = the short side fills the square; x, y: the middle of the square, in image pixels
    d.innerHTML = `<div class="shh"><h2 id="crT">Fit your image</h2>${icClose('Don’t use this image')}</div><div class="crs fit"><i></i></div><p class="small mut" style="text-align:center">Drag to move, pinch or slide to zoom</p><label class="fiz"><span class="sr">Zoom</span><input type="range" id="fiZ" min="0" max="100" aria-label="Zoom"></label>
     <div class="icr"><span class="bdg" id="fiP"><img alt=""></span><span class="ict"><b>How it will look</b><span class="small mut" id="fiS"></span></span></div><button type="button" class="b p wide" data-c="ok">Use this icon</button>`;
    const st = d.querySelector('.crs'), short = Math.min(c.width, c.height), long = Math.max(c.width, c.height), lo = short / long, hi = 8, z = d.querySelector('#fiZ'), side = 170; st.prepend(c); // zoomed all the way out, the whole image fits
    const cut = () => smallIcon((g, s) => { const w = short / k; if (k < 1) { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s) } g.drawImage(c, (w / 2 - x) * s / w, (w / 2 - y) * s / w, c.width * s / w, c.height * s / w) });
    let t; const place = () => {
      k = Math.max(lo, Math.min(hi, k)); const w = short / k / 2, lim = (v, n) => n <= 2 * w ? n / 2 : Math.max(w, Math.min(n - w, v)); x = lim(x, c.width); y = lim(y, c.height);
      const s = side * k / short; c.style.cssText = `position:absolute;left:calc(50% - ${x * s}px);top:calc(50% - ${y * s}px);width:${c.width * s}px;height:${c.height * s}px;max-width:none`; z.value = 100 * Math.log(k / lo) / Math.log(hi / lo);
      clearTimeout(t); t = setTimeout(() => { if (!d.open) return; const u = cut(); d.querySelector('#fiP img').src = u; const f = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; d.querySelector('#fiS').textContent = `Shrunk from ${f(size)} to ${f(u.length * .75)}` }, 120);
    };
    const at = () => { const l = [...P2.values()], m = { x: l.reduce((a, p) => a + p.x, 0) / l.length, y: l.reduce((a, p) => a + p.y, 0) / l.length }; return { ...m, r: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0 } };
    st.onpointerdown = e => { e.preventDefault(); st.setPointerCapture(e.pointerId); P2.set(e.pointerId, { x: e.clientX, y: e.clientY }); was = at() };
    st.onpointermove = e => { if (!P2.has(e.pointerId)) return; P2.set(e.pointerId, { x: e.clientX, y: e.clientY }); const n = at(), s = side * k / short; x -= (n.x - was.x) / s; y -= (n.y - was.y) / s; if (n.r && was.r) k *= n.r / was.r; was = n; place() };
    st.onpointerup = st.onpointercancel = e => { P2.delete(e.pointerId); was = P2.size ? at() : null };
    st.onwheel = e => { e.preventDefault(); k *= Math.exp(-e.deltaY / 400); place() }; z.oninput = () => { k = lo * (hi / lo) ** (z.value / 100); place() };
    d.onkeydown = e => { e.stopPropagation(); const v = e.target !== z && { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (v) { e.preventDefault(); x += v[0] * short / k * .03; y += v[1] * short / k * .03; place() } };
    d.onclick = e => { e.stopPropagation(); const b = e.target.closest('button')?.dataset.c; if (b === 'ok') out = cut(); if (b) d.close() };
    d.onclose = () => { d.onclose = d.onclick = d.onkeydown = null; d.innerHTML = ''; done(out) };
    k = 1; x = c.width / 2; y = c.height / 2; d.showModal(); place(); d.querySelector('[data-c=ok]').focus({ preventScroll: true });
  });
}
$('#icF').addEventListener('change', async e => {
  e.stopPropagation(); const f = e.target.files[0]; e.target.value = ''; if (!f || !$('#icV')) return; const me = IC; let c;
  try { c = await photoCanvas(f) } catch (x) { return toast('That image could not be read. Try a JPG or PNG.') }
  if (IC !== me || !$('#icV')) return; const u = await fitIcon(c, f.size); if (u && IC === me && $('#icV')) { setIcon(u); if ($('#icD').open) $('#icD').close() }
});
