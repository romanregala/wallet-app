/* The computer version's screens: its page in Settings and the line that asks to reconnect. Loaded after phone/ui.js. */
window.WALLET_UI = true;
const webPart = () => {
  const W = Phone.web, v = WALLET_VERSIONS[0], mac = /Mac/.test(navigator.platform);
  const install = W.installed() ? '' : `<h3 style="margin:22px 0 4px">Install it</h3>${W.offer ? `<p class="small mut" style="margin:4px 0 12px">Wallet gets its own window and icon.</p><button type="button" class="b" data-a="webIn">Install on this computer</button>` : `<p class="small mut">In Chrome, open the ⋮ menu, then “Cast, save, and share”, then “Install page as app”.${mac ? ' In Safari, open the File menu, then “Add to Dock”.' : ''}</p>`}`;
  return `<div class="panel">${W.fresh ? upHero('go', 'down', 'A new version is ready', `You have version ${esc(v.name)}`, '<button type="button" class="b p" data-a="webGo">Update now</button>') : upHero('good', 'check', `Wallet ${esc(v.name)} for computers`, 'It updates by itself', '<button type="button" class="b" data-a="webLook">Check for update</button>')}${install}
  <h3 style="margin:22px 0 4px">Only on your phone</h3><p class="small mut">Unlocking with your fingerprint, payment reminders, finding account icons and reading receipts by itself. Here you can still upload an icon or attach a receipt photo to a record.</p></div>
  <div class="panel upn"><h2>In your version</h2>${verHtml(v)}${pastPart(WALLET_VERSIONS.slice(1))}</div>`;
};
Object.assign(ACT, {
  webGo: () => Phone.web.go(), webIn: async () => { const o = Phone.web.offer; if (!o) return; Phone.web.offer = null; o.prompt(); await o.userChoice; Phone.web.draw() },
  webLook: async (d, b) => { b.disabled = true; try { toast(await Phone.web.check() ? 'Getting the new version…' : 'You have the newest version') } catch (e) { toast('Couldn’t check. Are you online?') } if (b.isConnected) b.disabled = false },
});
SETS[SETS.length - 1][1].push(['web', 'This app', 'phoneI', '#4a5568', () => Phone.web.fresh ? 'A new version is ready' : 'Version ' + WALLET_VERSIONS[0].name, webPart]);
delete ACT.scan; // reading receipts needs the phone

Phone.note = () => pend.size && [...pend.values()].some(p => p.bad) ? 'Something could not be saved on this computer. Check that its disk isn’t full.' : Phone.drive.need ? 'Reconnect to Google Drive to sync. What you add meanwhile is saved on this computer.' : '';
const plainSync = showSync; showSync = () => {
  plainSync(); if (!Phone.drive?.need) return; Phone.google.ready();
  const b = document.createElement('button'); b.type = 'button'; b.className = 'b s'; b.dataset.a = 'drvIn'; b.textContent = 'Reconnect'; b.style.marginLeft = '12px'; $('#netNote').append(b);
};
/* signed in, but nothing there: better said than wondered about */
const plainIn = ACT.drvIn; ACT.drvIn = async (d, b) => {
  const first = !Phone.drive.on; await plainIn(d, b); if (!first || !Phone.drive.on || Phone.drive.err || [...Phone.store.docs].some(([k, v]) => k !== 's' && v.d)) return;
  openSheet('No records found', `<p class="sec">You’re signed in as <b>${esc(Phone.drive.who)}</b>, but there are no Wallet records in this Drive yet.</p><p class="sec">Check that your phone uses the same Google account, under Settings, Google Drive, and that it says Synced. Then press Sync now here.</p><div class="foot"><button type="button" class="b p" data-a="close">OK</button></div>`);
};
