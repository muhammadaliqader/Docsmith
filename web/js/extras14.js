'use strict';
/* extras 14 (Android app): update check against the app's GitHub releases, and backups to a file the user chooses, such as one in Google Drive. */
const N14 = window.DocsmithNative || null, REL_PAGE = REPO_URL + '/releases/latest';
const UPD = { manual: false, latest: 0, url: '' };
function goUpdate() { try { N14.openLink(UPD.url && UPD.url.toLowerCase().startsWith(REPO_URL) ? UPD.url : REL_PAGE); } catch (e) { toast('The download page could not be opened'); } }
window.nativeUpdate = (latest, mine, url) => { const manual = UPD.manual; UPD.manual = false; UPD.latest = latest; UPD.url = url || '';
  SET.updChecked = Date.now(); saveSettings();
  if (latest > mine) { toast(`Version 1.${latest} is ready`, { action: goUpdate, label: 'Download', ms: manual ? 9000 : 12000 }); const b = $('#btnUpdate small'); if (b) b.textContent = `Version 1.${latest} is ready. Tap to download, then open the file to install it over this one.`; return; }
  if (!manual) return;
  toast(latest < 0 ? 'Could not check. Is the phone online?' : latest === 0 ? 'No published version yet' : 'You have the latest version', { check: latest > 0 }); };
function checkUpdate(manual) { if (!N14 || !N14.checkUpdate) return; UPD.manual = !!manual; if (manual) toast('Checking for updates…', { ms: 1500 }); try { N14.checkUpdate(); } catch (e) {} }
window.BOOT.then(() => { if (N14 && N14.checkUpdate && SET.autoUpdate !== false && Date.now() - (SET.updChecked || 0) > 12 * 3600e3) setTimeout(() => checkUpdate(false), 4000); });

/* ---------- backup to a chosen file (Google Drive or anywhere the phone offers) ---------- */
async function backupBlob() { const keep = saveFile; let got = null; saveFile = async (n, b) => { got = b; return false; }; try { await backupAll(); } finally { saveFile = keep; } return got; }
async function writeBackup(quiet) {
  const uri = N14.backupTarget(); if (!uri) return false; const blob = await backupBlob(); if (!blob) return false;
  const id = N14.writeBegin(uri); if (!id) { if (!quiet) await dialog({ title: 'The backup file could not be reached', body: 'It may have been moved or deleted, or the phone is offline. Choose the place again.', cancel: null }); return false; }
  const step = 3 * 128 * 1024; for (let o = 0; o < blob.size; o += step) { if (!N14.saveChunk(id, await blobB64(blob.slice(o, o + step)))) { N14.saveEnd(id); return false; } }
  if (!N14.saveEnd(id)) return false; SET.lastBackup = Date.now(); SET.lastDrive = Date.now(); await saveSettings(); if (!quiet) { toast('Backup saved', { check: true }); renderSettings(); } return true;
}
let pickWait = null;
window.nativeBackupTarget = uri => { const w = pickWait; pickWait = null; if (w) w(uri || ''); };
async function chooseBackupPlace() {
  if (!await dialog({ title: 'Choose where backups go', body: 'The phone will ask where to save one file. Open the menu and choose Google Drive (or any folder). Docsmith then keeps that same file up to date.', ok: 'Choose a place' })) return false;
  const uri = await new Promise(res => { pickWait = res; try { N14.pickBackupTarget('Docsmith backup.zip'); } catch (e) { pickWait = null; res(''); } });
  if (!uri) return false; const ok = await writeBackup(false); renderSettings(); return ok;
}
async function autoBackup() { try { if (!N14 || !N14.backupTarget || SET.autoBackup === false || !N14.backupTarget()) return; if (Date.now() - (SET.lastDrive || 0) < 20 * 3600e3) return; if (ED.doc || sheetEl) return; await writeBackup(true); } catch (e) {} }
window.BOOT.then(() => { if (N14 && N14.backupTarget) setTimeout(autoBackup, 9000); });
{ const ce = closeEditor; closeEditor = async function () { const r = await ce(); setTimeout(autoBackup, 2500); return r; }; }

/* ---------- settings ---------- */
{ const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'); if (!S || !N14) return; const about = S.querySelector('.about'); if (!about || S.querySelector('#btnUpdate')) return;
  const row = (id, icn, t, s, on) => h('button', { class: 'opt', id, onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, s)));
  if (N14.checkUpdate) about.after(row('btnUpdate', 'rot', 'Check for updates', UPD.latest > N14.versionCode() ? `Version 1.${UPD.latest} is ready. Tap to download.` : 'Looks for a newer version on the app’s GitHub page', () => UPD.latest > N14.versionCode() ? goUpdate() : checkUpdate(true)),
    toggleRow('Check automatically', 'About twice a day, when the phone is online', SET.autoUpdate !== false, v => { SET.autoUpdate = v; saveSettings(); }));
  if (N14.backupTarget) { const has = !!N14.backupTarget(), name = has ? N14.backupTargetName() : '', when = SET.lastDrive ? 'Last saved ' + ago(SET.lastDrive).toLowerCase() : 'Not saved yet';
    const anchor = $$('.sec', S).find(x => x.textContent === 'Assistant') || about, add = [h('div', { class: 'sec' }, 'Backup and other devices'),
      row('btnDrive', 'backup', has ? 'Back up now' : 'Back up to Google Drive', has ? `${name} · ${when}` : 'Choose a place once; the app keeps one backup file there', async () => { try { has ? await writeBackup(false) : await chooseBackupPlace(); } catch (e) { toast('The backup could not be saved'); } })];
    if (has) add.push(toggleRow('Back up automatically', 'About once a day, after you finish working', SET.autoBackup !== false, v => { SET.autoBackup = v; saveSettings(); }),
      row('btnDrivePlace', 'folder', 'Change the backup place', 'Pick a different file or account', async () => { N14.forgetBackupTarget(); await chooseBackupPlace(); renderSettings(); }));
    add.push(h('small', { style: { color: 'var(--mute)', padding: '0 4px' } }, 'On another phone, install Docsmith, then use Restore from a backup and pick this file from Google Drive.'));
    add.forEach(e => S.insertBefore(e, anchor)); } }; }
