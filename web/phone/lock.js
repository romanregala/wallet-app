/* The lock: a PIN, with the fingerprint as the quick way in. What is locked is chosen per device. The PIN itself is kept and
   checked by the phone part (WalletPlugin.java), or by web/web.js on a computer; this file only asks. The window is a dialog, so it covers other popups too. */
(() => {
  const W = Phone.pin || Phone.plug.Wallet, KEY = 'pl2-lock', cfg = Object.assign({ open: false, eye: false, finger: true, hidden: false, after: Phone.native ? 0 : 5 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) } catch (e) { } })());
  const L = Phone.lock = { cfg, save() { localStorage.setItem(KEY, JSON.stringify(cfg)); W?.hideInRecents({ on: cfg.open }).catch(() => {}) } };
  const root = document.documentElement; if (cfg.open && W) root.dataset.locked = '';
  const d = document.createElement('dialog'); d.id = 'lockM'; d.setAttribute('aria-labelledby', 'lkT'); document.body.append(d);
  d.addEventListener('cancel', e => { e.preventDefault(); L.back() }); d.addEventListener('close', () => { if (job?.must) d.showModal(); else if (job) end(false) }); // a browser closes it anyway when Esc is pressed twice
  for (const e of ['click', 'keydown', 'submit', 'input']) d.addEventListener(e, x => x.stopPropagation());
  let job = null, prompting = false; // the question on screen
  const say = t => { const n = d.querySelector('#lkN'); if (n) n.textContent = t };
  const end = ok => { const j = job; job = null; d.close(); d.innerHTML = ''; delete root.dataset.locked; j?.done(ok) };
  function draw(title, note, btn, extra) {
    d.innerHTML = `<form><h2 id="lkT" tabindex="-1">${title}</h2><p id="lkN" role="status">${note}</p><input id="lkP" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" aria-label="PIN" placeholder="PIN"><button class="b p" type="submit">${btn}</button>${extra}</form>`;
    if (!d.open) d.showModal(); d.querySelector('form').onsubmit = e => { e.preventDefault(); submit(d.querySelector('#lkP').value) };
    if (!extra.includes('"finger"')) d.querySelector('#lkP').focus(); // with a fingerprint, the keyboard waits for a tap
    for (const b of d.querySelectorAll('[data-k]')) b.onclick = () => ({ finger, forgot, no: L.back })[b.dataset.k]();
  }
  /* The fingerprint comes first, on a screen without the PIN box: a box in focus opens the keyboard behind the fingerprint window,
     which makes the screen jump. The box comes once that window is gone, and the keyboard only after a tap on it. */
  function drawFinger(title) {
    d.innerHTML = `<form class="fing"><span class="lkI">${icon('lock')}</span><h2 id="lkT" tabindex="-1" autofocus>${title}</h2><p id="lkN" role="status">Use your fingerprint.</p><button type="button" class="lnk" data-k="pin">Use PIN</button></form>`;
    if (!d.open) d.showModal(); d.querySelector('form').onsubmit = e => e.preventDefault(); d.querySelector('[data-k]').onclick = () => { prompting = false; usePin() };
  }
  const usePin = () => { if (job && d.querySelector('.fing')) { drawPin(true); d.querySelector('#lkT').focus() } };
  function drawPin(canF) {
    draw(job.title, 'Enter your PIN.', 'Unlock', `${canF ? '<button type="button" class="b" data-k="finger">Use fingerprint</button>' : ''}<button type="button" class="lnk" data-k="forgot">Forgot PIN?</button>${job.must ? '' : cancel}`);
  }
  async function submit(pin) {
    const j = job; if (!j) return;
    if (j.make) {
      if (!/^\d{4,8}$/.test(pin)) return say('Use 4 to 8 digits.');
      if (!j.first) { j.first = pin; draw('Type the PIN again', 'Just to be sure.', 'Save PIN', j.extra); return d.querySelector('#lkP').focus() }
      if (j.first !== pin) { j.first = ''; draw('Make a PIN', 'Those two were different. Start again.', 'Next', j.extra); return }
      await W.setPin({ pin }); return end(true);
    }
    const r = await W.checkPin({ pin }); if (r.ok) return end(true);
    d.querySelector('#lkP').value = ''; say(r.wait ? `Too many wrong tries. Wait ${r.wait > 60 ? Math.ceil(r.wait / 60) + ' minutes' : r.wait + ' seconds'}.` : 'That PIN isn’t right. Try again.');
  }
  async function finger() {
    if (!job) return; if (prompting) return usePin(); prompting = true; const j = job; d.querySelector('#lkP')?.blur();
    try { const r = await W.fingerprint({ title: j.title }); if (job !== j) return; if (r.ok) return end(true); usePin(); say('Enter your PIN.') } catch (e) { if (job === j) { usePin(); say('Enter your PIN.') } } finally { setTimeout(() => prompting = false, 400) }
  }
  async function forgot() { // the phone's own screen lock proves whose phone it is; on a computer, the Google account
    prompting = true; const j = job; let r = {}; try { r = await W.phoneLock({ title: 'Reset your Wallet PIN' }) } catch (e) { } setTimeout(() => prompting = false, 400);
    if (job !== j) return; if (r.why) return say(r.why); if (r.none) return say('Set a screen lock on your phone first. It’s what proves this is you.'); if (!r.ok) return say('Your PIN wasn’t reset.');
    j.make = true; j.first = ''; j.extra = ''; draw('Make a new PIN', '4 to 8 digits.', 'Next', '');
  }
  const cancel = '<button type="button" class="b" data-k="no">Cancel</button>';
  /* asks for the fingerprint or PIN; answers true or false. `must`: there is no Cancel, only leaving the app. */
  L.ask = (title, must) => new Promise(async done => {
    if (job) { if (!must) return done(false); if (job.must) return; const j = job; job = null; j.done(false) }
    job = { title, must, done }; const j = job, canF = cfg.finger ? (await W.fingerprintState().catch(() => ({}))).state === 'ready' : false; if (job !== j) return;
    if (canF) { drawFinger(title); finger() } else drawPin(false);
  });
  L.newPin = () => new Promise(done => { job = { title: '', make: true, first: '', extra: cancel, done }; draw('Make a PIN', Phone.native ? '4 to 8 digits. It’s the backup when your fingerprint doesn’t read.' : '4 to 8 digits. If you forget it, sign in with Google to make a new one.', 'Next', cancel) });
  L.back = () => { if (!job) return false; if (job.must) Phone.plug.App?.minimizeApp(); else end(false); return true };
  L.on = () => !!job;

  /* ---- leaving and coming back ---- */
  /* trip: the app itself opened the camera, a file window or a sign-in, which must not lock it or hide the amounts halfway.
     `held`: the trip lasts until tripOver, as a question about permission can come before the camera. */
  let left = 0, trip = 0, held = false, over; const TRIP = 3e5;
  Phone.trip = hold => { clearTimeout(over); trip = Date.now(); held = !!hold };
  Phone.tripOver = () => { clearTimeout(over); over = setTimeout(() => { trip = 0; held = false }, 1500) }; // a moment later, as the answer can arrive before the app is back in front
  L.stayed = true; // the last return was from such a trip, a fingerprint question, or sooner than `after` minutes: as if Wallet was never left
  const lockNow = () => { root.dataset.locked = ''; L.ask('Wallet is locked', true) };
  Phone.start = async () => { // once, before anything is drawn
    if (!W) return; L.save(); if (!cfg.open) return;
    if (!(await W.hasPin()).yes) { cfg.open = cfg.eye = false; L.save(); delete root.dataset.locked; return } lockNow();
  };
  Phone.plug.App?.addListener('pause', () => { if (prompting) return; left = Date.now(); if (!held && left - trip > 10000) trip = 0; if (cfg.open && !cfg.after && !trip) root.dataset.locked = '' });
  Phone.plug.App?.addListener('resume', () => {
    const away = left ? Date.now() - left : 0, visit = trip && away < TRIP, short = !trip && away < cfg.after * 6e4; L.stayed = !left || !!visit || short;
    const asks = cfg.open && left && !job?.must; left = 0; if (!held) trip = 0;
    if (!asks) { if (!job?.must) delete root.dataset.locked; return } const ok = visit || short;
    if (ok) delete root.dataset.locked; else lockNow();
  });
  if (!Phone.native) { // a computer has no "leaving the app": what counts is how long Wallet wasn't used
    let used = Date.now(); const idle = () => cfg.open && cfg.after && Date.now() - used >= cfg.after * 6e4, look = () => { if (idle() && !job?.must) lockNow() };
    for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(e, () => { look(); used = Date.now() }, { capture: true, passive: true });
    setInterval(look, 5000); addEventListener('focus', look); document.addEventListener('visibilitychange', look);
  }
  addEventListener('click', e => { if (e.target.type === 'file') Phone.trip() }, true);
})();
