/* Font and text size, under Theme in Settings. The font is saved with the settings, like the theme, and is built into the app, so it
   needs no internet (build-web.mjs copies the files, phone.css names them). The size is kept on this phone only. It makes the page
   narrower and enlarges it to fit, so that text, icons and buttons grow together and every layout rule still holds. A computer
   already has this: Cmd or Ctrl and +. */
const FONTS = [['figtree', 'Figtree', 'Friendly and clear'], ['roboto', 'Roboto', 'The usual one on Android'], ['nunito', 'Nunito', 'Round and soft'], ['inter', 'Inter', 'Plain and a bit wide']];
const SIZES = [['small', 'Small', .92], ['normal', 'Normal', 1], ['large', 'Large', 1.12], ['xl', 'Extra large', 1.22]], NARROW = 295; // the layouts are tested down to this width
const fontNow = () => { const k = ready ? S.font : local.get('pl2-font'); return FONTS.some(x => x[0] === k) ? k : 'figtree' }, sizeNow = () => { const k = local.get('pl2-size'); return SIZES.some(x => x[0] === k) ? k : 'normal' };
const showFont = () => { const k = fontNow(), r = document.documentElement; if (k === 'figtree') delete r.dataset.font; else r.dataset.font = k; if (ready) local.set('pl2-font', k) };
const skinToo = showSkin; showSkin = () => { skinToo(); showFont() };
let sizeSet = false; // until another size is picked, the page keeps its own viewport
function showSize() {
  const k = sizeNow(), s = Math.min(SIZES.find(x => x[0] === k)[2], Math.max(1, screen.width / NARROW)), m = document.querySelector('meta[name=viewport]'); if (k === 'normal' && !sizeSet) return 0; sizeSet = true;
  const w = Math.round(screen.width / s), t = `width=${k === 'normal' ? 'device-width' : w},initial-scale=${s},minimum-scale=${s},maximum-scale=${s},viewport-fit=cover`; if (m.content !== t) m.content = t; return w;
}
Phone.sized = Phone.native; if (Phone.sized) { showSize(); let was = screen.width; addEventListener('resize', () => { if (screen.width !== was) { was = screen.width; showSize() } }) } // turned, or unfolded
Object.assign(ACT, {
  font: d => { S.font = d.v; saveS(); showFont(); render() },
  size: d => {
    const was = sizeNow(); local.set('pl2-size', d.v); const w = showSize(); render(); if (!w) return;
    setTimeout(() => { if (sizeNow() === d.v && Math.abs(innerWidth - w) > 12) { local.set('pl2-size', was); showSize(); render(); toast('This phone didn’t accept the new size, so it’s back as it was') } }, 700);
  },
});
Phone.textPart = () => `<div class="panel" data-fold="set-text"><h2>Font</h2><div class="fns" role="group" aria-label="Font">${FONTS.map(([k, n, x]) => `<button type="button" data-a="font" data-v="${k}" data-f="${k}" ${press(fontNow() === k)}><b>${n}</b><span class="num">₱1,234.50</span><small>${x}</small></button>`).join('')}</div>
  ${Phone.sized ? `<h3>Text size</h3><div class="szs" role="group" aria-label="Text size">${SIZES.map(([k, n], i) => `<button type="button" data-a="size" data-v="${k}" ${press(sizeNow() === k)}><b style="font-size:${[15, 19, 23, 28][i]}px">Aa</b><small>${n}</small></button>`).join('')}</div><p class="small mut">Icons and buttons grow too, so a larger size shows less at once. Only for this phone.</p>` : '<p class="small mut">Used on your phone and computer. For larger text here, press Cmd and + in your browser.</p>'}</div>`;
