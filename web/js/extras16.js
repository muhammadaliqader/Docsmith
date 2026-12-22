'use strict';
/* extras 16 (Android app): keeping devices in step through one shared file. Each device points at the same
   backup file (for example in Google Drive). On opening, the app looks at it, brings in anything newer,
   and writes back anything this device has that the file lacks. No account or sign-in. */
const N16 = window.DocsmithNative || null, canSync = !!(N16 && N16.readBegin && N16.targetInfo);
const b64Bytes = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
async function readTarget() { const uri = N16.backupTarget(); if (!uri) return null; const id = N16.readBegin(uri); if (!id) return null; const parts = [];
  try { for (;;) { const c = N16.readChunk(id); if (c === '!') return null; if (!c) break; parts.push(b64Bytes(c)); if (parts.length % 8 === 0) await sleep(0); } } finally { N16.readEnd(id); }
  return new Blob(parts); }
/* bring in what the shared file has that is newer than here; say whether this device has things the file lacks */
async function mergeFromZip(blob, step) {
  const Z = await libZip(), zip = await Z.loadAsync(await blob.arrayBuffer()), ids = [...new Set(Object.keys(zip.files).map(p => (p.match(/^docs\/([^/]+)\//) || [])[1]).filter(Boolean))], seen = new Set(); let added = 0, updated = 0;
  for (let n = 0; n < ids.length; n++) { const id = ids[n]; step && step(`File ${n + 1} of ${ids.length}`, n / ids.length); const mf = zip.file(`docs/${id}/meta.json`), df = zip.file(`docs/${id}/data.json`); if (!mf || !df) continue;
    const m = JSON.parse(await mf.async('string')), mine = await DB.get('meta', id); seen.add(id + ':' + (m.time || 0));
    if (ED.doc && ED.doc.id === id) continue; if (mine && (mine.time || 0) >= (m.time || 0) - 1000) continue;
    const d = JSON.parse(await df.async('string')), sources = []; for (let k = 0; k < d.n; k++) { const s = zip.file(`docs/${id}/src${k}.pdf`); if (s) sources.push(await s.async('uint8array')); }
    if (sources.length !== d.n) continue; await DB.put('data', { id, sources, pages: d.pages, images: d.images, wm: d.wm, pn: d.pn, x: d.x }); await DB.put('meta', m); try { await DB.del('kv', 'txt:' + id); } catch (e) {} mine ? updated++ : added++; }
  const kv = zip.file('kv.json'); if (kv) { try { const o = JSON.parse(await kv.async('string')); for (const k of ['sigs', 'stickers']) { const have = (await DB.get('kv', k)) || [], extra = (o[k] || []).filter(x => !have.some(y => JSON.stringify(y) === JSON.stringify(x))); if (extra.length) await DB.put('kv', [...have, ...extra], k); } } catch (e) {} }
  const zt = new Map([...seen].map(x => { const k = x.lastIndexOf(':'); return [x.slice(0, k), +x.slice(k + 1)]; })), ahead = (await DB.all('meta')).filter(m => m && m.id).some(m => { const z = zt.get(m.id); return z == null || z < (m.time || 0) - 1000; });
  return { added, updated, ahead };
}
let syncing = false;
async function syncNow(manual) {
  if (!canSync || syncing || !N16.backupTarget()) return false; if (!manual && (ED.doc || sheetEl || $('#dlg').classList.contains('on'))) return false; syncing = true;
  try { const info = N16.targetInfo(); let res = { added: 0, updated: 0, ahead: true };
    if (manual || !info || info !== SET.syncSeen) { const run = async step => { const blob = await readTarget(); if (!blob || blob.size < 22) return { added: 0, updated: 0, ahead: true }; try { return await mergeFromZip(blob, step); } catch (e) { return { added: 0, updated: 0, ahead: true, bad: true }; } };
      res = manual ? await busy('Checking the shared file', run) : await run(null); }
    else res.ahead = Date.now() - (SET.lastDrive || 0) > 60e3 && (await DB.all('meta')).some(m => (m.time || 0) > (SET.lastDrive || 0));
    if (res.added || res.updated) { renderHome(); if (typeof renderLibrary === 'function' && $('#tab-files.on')) renderLibrary(); }
    let wrote = false; if (res.ahead) wrote = await writeBackup(true);
    SET.syncSeen = N16.targetInfo() || ''; SET.lastSync = Date.now(); await saveSettings();
    const got = res.added + res.updated;
    if (got) toast(`${got} ${got === 1 ? 'file' : 'files'} brought in from your other device`, { check: true, ms: 5000 });
    else if (manual) toast(wrote ? 'This device’s files were saved to the shared file' : 'Everything is already in step', { check: true });
    if (manual || got) renderSettings(); return true;
  } catch (e) { if (manual) toast('The shared file could not be reached. Is the phone online?'); return false; } finally { syncing = false; }
}
if (canSync) {
  window.BOOT.then(() => { setTimeout(() => { if (SET.autoSync !== false) syncNow(false); }, 6000); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && SET.autoSync !== false && Date.now() - (SET.lastSync || 0) > 5 * 60e3) setTimeout(() => syncNow(false), 1500); });
  { const ce = closeEditor; closeEditor = async function () { const r = await ce(); if (SET.autoSync !== false) setTimeout(() => syncNow(false), 3500); return r; }; }
  /* choosing the place: a new file, or the one another device already uses */
  chooseBackupPlace = function () { return new Promise(done => { let settled = false; const finish = v => { if (!settled) { settled = true; done(v); } };
    const pick = fresh => async () => { closeSheet(); const uri = await new Promise(res => { pickWait = res; try { fresh ? N16.pickBackupTarget('Docsmith backup.zip') : N16.pickExistingTarget(); } catch (e) { pickWait = null; res(''); } });
      if (!uri) return finish(false); SET.syncSeen = ''; await saveSettings(); const ok = fresh ? await writeBackup(false) : await syncNow(true); renderSettings(); finish(ok); };
    const row = (icn, t, s, on) => h('button', { class: 'opt', onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, s)));
    openSheet('Where should your files be kept?', [h('p', { style: { fontSize: '.850rem', color: 'var(--mute)' } }, 'Docsmith keeps one file up to date in a place you choose, such as Google Drive. Point your other devices at the same file and they stay in step.'),
      row('plus', 'Start a new file', 'First device: choose Google Drive or any folder', pick(true)), row('folder', 'Use a file that already exists', 'Other devices: pick the Docsmith backup made on the first one', pick(false))]); }); };
  { const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'), b = S && S.querySelector('#btnDrive'); if (!b || S.querySelector('#tgSync')) return; const has = !!N16.backupTarget();
    if (!has) { b.querySelector('b').textContent = 'Keep files in Google Drive'; b.querySelector('small').textContent = 'Choose a place once. Other devices can use the same file.'; return; }
    b.querySelector('b').textContent = 'Sync now'; b.querySelector('small').textContent = `${N16.backupTargetName()} · ${SET.lastSync ? 'Checked ' + ago(SET.lastSync).toLowerCase() : 'Not checked yet'}`; b.onclick = () => syncNow(true);
    const t = toggleRow('Keep devices in step', 'Checks the shared file when the app opens and after you finish editing', SET.autoSync !== false, v => { SET.autoSync = v; saveSettings(); }); t.id = 'tgSync'; b.after(t);
    const note = [...S.querySelectorAll('small')].find(x => /On another phone/.test(x.textContent)); if (note) note.textContent = 'On another phone: install Docsmith, open this section, and choose “Use a file that already exists”. Deleting a file on one device does not delete it on the others.'; }; }
}
