/* Receipt photos. Each is shrunk on this device, then saved to a "Wallet receipts" folder in the
   viewer's own Google Drive. The record keeps only the file's id and link: t.rc = [{id, url, name}].
   A photo that could not be uploaded waits on this device and can be retried from its record. */
const DRIVE = 'Google Drive', FOLDER = 'Wallet receipts';
const waiting = {}; // record id -> [{name, b64}]
const waitKey = 'pl2-receipts';
try { Object.assign(waiting, JSON.parse(localStorage.getItem(waitKey)) || {}) } catch (e) { }
const keepWaiting = () => { if (PRACT) return; if (window.Phone) return Phone.store.keep('waiting', waiting); try { localStorage.setItem(waitKey, JSON.stringify(waiting)) } catch (e) { } };

/* the answer may be an object, a JSON string, or wrapped: look for the field wherever it is */
function dig(o, want, d = 0) {
  if (typeof o === 'string' && /^\s*[{[]/.test(o)) try { o = JSON.parse(o) } catch (e) { return }
  if (!o || typeof o !== 'object' || d > 5) return;
  for (const k of want) if (typeof o[k] === 'string' && o[k]) return o[k];
  for (const v of Object.values(o)) { const r = dig(v, want, d + 1); if (r) return r }
}
async function drive(tool, input) {
  let m = null; try { m = window.claude && await claude.use('mcp') } catch (e) { }
  if (!m) throw { code: 'unavailable' };
  const r = await m.callTool(DRIVE, tool, input); if (r?.isError) throw { code: 'tool_error', message: dig(r, ['text', 'message']) };
  return { payload: r.payload, content: r.content };
}
const driveErr = e => window.Phone?.driveErr(e) || ({ unavailable: 'Google Drive can’t be reached from this view.', server_not_connected: 'Connect Google Drive in your Claude settings first.', needs_reauth: 'Google Drive needs you to sign in again in your Claude settings.', not_granted: 'You turned Google Drive off for this app.', not_in_manifest: 'You turned Google Drive off for this app.', approval_required: 'The upload was not approved.', cancelled: 'The upload was cancelled.', rate_limited: 'Google Drive is busy. Try again in a minute.' })[e?.code] || 'Google Drive said: ' + String(e?.message || e?.code || 'unknown problem').slice(0, 160);
let folderJob = null;
function folder() {
  if (S.rcFolder) return Promise.resolve(S.rcFolder);
  return folderJob = folderJob || (async () => {
    let id; const q = await drive('search_files', { query: `title = '${FOLDER}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, pageSize: 5 }).catch(e => { if (e.code !== 'tool_error') throw e });
    if (q) id = dig(q, ['id']);
    if (!id) id = dig(await drive('create_file', { title: FOLDER, contentMimeType: 'application/vnd.google-apps.folder' }), ['id']);
    if (!id) throw { message: 'the receipts folder could not be made' };
    S.rcFolder = id; saveS(); return id;
  })().finally(() => folderJob = null);
}
const upBusy = new Set();
const sendWaiting = async () => { for (const id of Object.keys(waiting)) if (T.has(id)) await sendReceipts(id) }; // back online
async function sendReceipts(tid) {
  if (PRACT) return; const list = waiting[tid]; if (!list || !list.length || upBusy.has(tid)) return; let n = 0; upBusy.add(tid);
  toast(list.length > 1 ? 'Saving receipts to Google Drive…' : 'Saving receipt to Google Drive…');
  try {
    const dir = await folder();
    while (list.length) {
      const p = list[0], r = await drive('create_file', { title: p.name, base64Content: p.b64, contentMimeType: 'image/jpeg', parentId: dir, disableConversionToGoogleType: true }), id = dig(r, ['id']);
      if (!id) throw { message: 'no file came back' };
      await practOver(); const t = T.get(tid); if (t) await putTx({ ...t, rc: [...(t.rc || []), { id, url: dig(r, ['viewUrl', 'webViewLink']) || 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view', name: p.name }] });
      list.shift(); n++; keepWaiting();
    }
    delete waiting[tid]; keepWaiting(); toast(n > 1 ? n + ' receipts saved to Google Drive' : 'Receipt saved to Google Drive');
  } catch (e) { keepWaiting(); toast('The record is saved, but not its receipt. ' + driveErr(e)) }
  upBusy.delete(tid); changed();
}
const rcName = t => `${t.date} ${(t.note || t.cat || t.person || 'receipt').replace(/[\\/:*?"<>|]/g, '-')} ${t.total || t.amt}.jpg`;
/* A phone's browser can open the camera; a computer has none. The Claude app on Android (a web view, "; wv" in its name) shows the photo picker instead, so it gets one button. */
const hasCamera = () => window.Phone?.native || matchMedia('(pointer: coarse)').matches && !/; wv\)/.test(navigator.userAgent);
function rcHtml() { // inside the record form
  const saved = F.rc || [], nw = F.newRc || [], w = (F.id && waiting[F.id]) || [];
  const add = hasCamera() ? `<button type="button" class="b s ib" data-a="rcShot">${icon('camera')}Take photo</button><button type="button" class="b s ib" data-a="rcAdd">${icon('photo')}Choose photo</button>` : `<button type="button" class="b s ib" data-a="rcAdd">${icon('photo')}Add receipt photo</button>`;
  return `<div class="sec"><span class="lb">Receipt</span><div class="chips">${saved.map((r, i) => `<button type="button" class="chip" data-a="rcOpen" data-i="${i}">View receipt${saved.length > 1 ? ' ' + (i + 1) : ''}</button>`).join('')}${nw.map((b, i) => `<button type="button" class="thumb" data-a="rcDrop" data-i="${i}" aria-label="Remove this photo"><img alt="Receipt to save" src="data:image/jpeg;base64,${b}"><span>Remove</span></button>`).join('')}${add}${w.length ? `<button type="button" class="b s" data-a="rcRetry">Retry upload (${w.length})</button>` : ''}</div><div id="rcView"></div></div>`;
}
async function rcOpen(r, i) {
  const o = $('#rcView'); o.innerHTML = '<p class="small mut">Getting it from Google Drive…</p>'; const url = /^https:\/\//.test(r.url) ? r.url : '';
  const link = `<div class="row">${url ? `<a class="lnk" href="${esc(url)}" target="_blank" rel="noopener">Open in Google Drive</a>` : ''}<button type="button" class="lnk" data-a="rcUnlink" data-i="${i}">Remove from this record</button></div>`;
  try { const d = dig(await drive('download_file_content', { fileId: r.id }), ['content', 'base64Content', 'blob', 'data', 'contentBase64']); if (!d || !/^[\w+/=\s-]+$/.test(d.slice(0, 200))) throw { message: 'the photo came back in a form this app can’t show' }; if ($('#rcView')) $('#rcView').innerHTML = `<img class="rcimg" alt="Receipt" src="data:image/jpeg;base64,${esc(d.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'))}"><button type="button" class="b s ib" data-a="rcCrop" data-i="${i}">${icon('cropI')}Crop or rotate</button>${link}` }
  catch (e) { if ($('#rcView')) { $('#rcView').innerHTML = `<p class="small"></p>${link}`; $('#rcView p').textContent = driveErr(e) } }
}
async function rcCrop(i) { // of a receipt already in Drive
  const f = F, src = $('#rcView .rcimg')?.src; if (!src) return; let c; try { c = await b64Canvas(src.split(',')[1]) } catch (e) { return toast('That photo could not be opened') }
  if (F !== f) return; const b = await cropPhoto(c, 1, 1, false, false); if (!b || F !== f || !$('#rec')) return;
  pull(); F.rc = F.rc.filter((_, k) => k !== i); F.newRc = [...(F.newRc || []), b]; drawForm(); toast('Save the record to keep the new photo');
}
