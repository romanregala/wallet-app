/* The crop popup for a receipt photo. It works on this device only: nothing is uploaded until the record is saved. */
const CROP_MIN = 48; // the smallest frame, in pixels on screen
async function photoCanvas(file) { // kept large enough that a small crop is still readable
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 2800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); img.close(); return c;
}
function turned(c) { const t = document.createElement('canvas'); t.width = c.height; t.height = c.width; const x = t.getContext('2d'); x.translate(t.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return t }
function cutOut(c, r) { // longest side 1600 px, JPEG: readable, usually 150-400 KB
  const w = Math.max(1, r.w * c.width), h = Math.max(1, r.h * c.height), k = Math.min(1, 1600 / Math.max(w, h)), o = document.createElement('canvas');
  o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k)); o.getContext('2d').drawImage(c, r.x * c.width, r.y * c.height, w, h, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', .72).split(',')[1];
}
function cutWhole(c, r) { const o = document.createElement('canvas'), w = Math.max(1, Math.round(r.w * c.width)), h = Math.max(1, Math.round(r.h * c.height)); o.width = w; o.height = h; o.getContext('2d').drawImage(c, r.x * c.width, r.y * c.height, w, h, 0, 0, w, h); return o }
async function b64Canvas(b) { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return c }
const sizeOf = b => { const k = b.length * .75 / 1024; return k < 1000 ? Math.max(1, Math.round(k)) + ' KB' : (k / 1024).toFixed(1) + ' MB' };
/* Resolves to the photo as base64, or null when it was closed with the X. r is the frame, as fractions of the photo. */
function cropPhoto(c, n, of, big) { // big: resolves to the cut photo at full size, as a canvas
  return new Promise(done => {
    const d = $('#crop'), full = () => ({ x: 0, y: 0, w: 1, h: 1 }); let r = full(), out = null, drag = null;
    const names = { nw: 'Top left corner', ne: 'Top right corner', sw: 'Bottom left corner', se: 'Bottom right corner', n: 'Top edge', s: 'Bottom edge', w: 'Left edge', e: 'Right edge' };
    d.innerHTML = `<div class="shh"><h2 id="crT">Crop receipt${of > 1 ? ` <span class="mut small">${n} of ${of}</span>` : ''}</h2><button type="button" class="b x" data-a="close" aria-label="Don’t add this photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
     <p class="small mut">Drag the corners or edges around the receipt.</p><div class="crs"><div class="crp"><div class="crf" data-h="move">${Object.keys(names).map(k => `<button type="button" class="crh ${k}" data-h="${k}" aria-label="${names[k]}. Use the arrow keys to move it"></button>`).join('')}</div></div></div>
     <div class="crb"><button type="button" class="b s ib" data-c="turn">${icon('turn')}Rotate</button><button type="button" class="b s" data-c="full">Whole photo</button></div><button type="button" class="b p" style="width:100%" data-c="ok">Use photo</button>`;
    const stage = d.querySelector('.crs'), pic = d.querySelector('.crp'), fr = d.querySelector('.crf'), whole = d.querySelector('[data-c=full]');
    const place = () => { fr.style.cssText = `left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%`; whole.disabled = r.w > .999 && r.h > .999 };
    const fit = () => { const k = Math.min((stage.clientWidth - 40) / c.width, (stage.clientHeight - 40) / c.height); pic.style.width = c.width * k + 'px'; pic.style.height = c.height * k + 'px' };
    const show = () => { pic.querySelector('canvas')?.remove(); pic.prepend(c); fit(); place() };
    const move = (h, a, dx, dy) => { // a: the frame when the drag began; dx, dy: fractions moved
      const mw = Math.min(1, CROP_MIN / pic.clientWidth), mh = Math.min(1, CROP_MIN / pic.clientHeight), lim = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), v));
      if (h === 'move') r = { ...a, x: lim(a.x + dx, 0, 1 - a.w), y: lim(a.y + dy, 0, 1 - a.h) };
      else { let x1 = a.x, y1 = a.y, x2 = a.x + a.w, y2 = a.y + a.h; if (h.includes('w')) x1 = lim(x1 + dx, 0, x2 - mw); if (h.includes('e')) x2 = Math.min(1, Math.max(x1 + mw, x2 + dx)); if (h.includes('n')) y1 = lim(y1 + dy, 0, y2 - mh); if (h.includes('s')) y2 = Math.min(1, Math.max(y1 + mh, y2 + dy)); r = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } }
      place();
    };
    fr.onpointerdown = e => { if (drag) return; e.preventDefault(); drag = { id: e.pointerId, h: e.target.closest('[data-h]').dataset.h, x: e.clientX, y: e.clientY, r }; fr.setPointerCapture(e.pointerId) };
    fr.onpointermove = e => { if (drag?.id === e.pointerId) move(drag.h, drag.r, (e.clientX - drag.x) / pic.clientWidth, (e.clientY - drag.y) / pic.clientHeight) };
    fr.onpointerup = fr.onpointercancel = e => { if (drag?.id === e.pointerId) drag = null };
    d.onkeydown = e => { e.stopPropagation(); const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], h = e.target.dataset?.h; if (v && h) { e.preventDefault(); move(h, r, v[0] * .02, v[1] * .02) } };
    d.onclick = e => {
      e.stopPropagation(); const b = e.target.closest('button'), k = b?.dataset.c; if (b?.dataset.a) return d.close();
      if (k === 'turn') { c = turned(c); r = { x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w }; show() } if (k === 'full') { r = full(); place() } if (k === 'ok') { out = big ? cutWhole(c, r) : cutOut(c, r); d.close() }
    };
    addEventListener('resize', fit);
    d.onclose = () => { removeEventListener('resize', fit); d.onclose = d.onclick = d.onkeydown = null; d.innerHTML = ''; done(out) };
    d.showModal(); show(); d.querySelector('[data-c=ok]').focus({ preventScroll: true });
  });
}
async function addPhotos(files) {
  const f = F, list = files.slice(0, 5);
  for (const [i, x] of list.entries()) {
    let c = null; try { c = await photoCanvas(x) } catch (e) { toast('That photo could not be read. Try a JPG or PNG.'); continue }
    if (F !== f || !$('#rec')) return; const b = await cropPhoto(c, i + 1, list.length);
    if (F !== f || !$('#rec')) return; if (b) { pull(); F.newRc = [...(F.newRc || []), b]; drawForm() }
  }
}
