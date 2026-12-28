/* The theme: a set of colors from themes.css, on top of light or dark. Saved with the settings, so the phone and the computer match. */
const SKINS = [['classic', 'Classic'], ['metal', 'Metal'], ['gold', 'Gold'], ['emerald', 'Emerald'], ['sunset', 'Sunset'], ['ocean', 'Ocean']];
const skinNow = () => { const k = ready ? S.skin : local.get('pl2-skin'); return SKINS.some(x => x[0] === k) ? k : 'classic' };
function showSkin() { // kept on the device too, so the right colors show while the app opens
  const k = skinNow(), r = document.documentElement; if (k === 'classic') delete r.dataset.skin; else r.dataset.skin = k; if (ready) local.set('pl2-skin', k);
}
const skinPicks = () => `<div class="sks" role="group" aria-label="Theme">${SKINS.map(([k, n]) => `<button type="button" class="skp" data-skin="${k}" data-a="skin" data-v="${k}" ${press(skinNow() === k)}><span class="skh"><i></i><b>Aa</b></span><span class="skr"><i></i><i></i><em></em></span><span class="skn">${n}${skinNow() === k ? icon('check') : ''}</span></button>`).join('')}</div>`;
Object.assign(ACT, { skin: d => { S.skin = d.v; saveS(); showSkin(); render() } });
