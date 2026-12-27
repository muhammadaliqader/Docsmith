'use strict';
/* extras 17 (Mac app only): saving through the Mac's own Save window, Apple Intelligence wording and set-up,
   and Mac words in place of phone words. Does nothing anywhere else. */
{ const M = window.DocsmithNative;
  if (M && M.mac) {
    document.documentElement.dataset.mac = '1';

    /* ---------- saving: the Mac asks where the file goes ---------- */
    saveFile = async function (filename, data) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      try { const path = await M.macSave(filename, await blobB64(blob));
        toast('Saved', { check: true, action: () => M.macReveal(path), label: 'Show in Finder', ms: 7000 }); return true; }
      catch (e) { if (String(e && e.message) !== 'cancelled') await dialog({ title: 'The file could not be saved', body: 'Choose another folder and try again.', cancel: null }); return false; }
    };

    /* ---------- Apple Intelligence is switched on in System Settings, not downloaded by the app ---------- */
    aiDownloadFlow = function (after) {
      const check = async () => { const s = await aiStatus();
        if (s === 'ready') { toast('Apple Intelligence is ready', { check: true }); closeSheet(); after && after(); }
        else toast(s === 'downloading' ? 'The Mac is still getting its AI model ready. Try again in a few minutes.' : 'Apple Intelligence is still off'); };
      openSheet('Turn on Apple Intelligence', [
        h('p', { style: { fontSize: '.860rem' } }, 'Docsmith uses the AI that is built into your Mac. Open System Settings, choose Apple Intelligence & Siri, and turn on Apple Intelligence. The Mac downloads its model once; after that the assistant works without internet.'),
        h('button', { class: 'btn pri wide', onclick: () => { try { M.aiDownload(); } catch (e) { } } }, 'Open System Settings'),
        h('button', { class: 'btn wide', onclick: check }, 'I have turned it on')]);
    };

    /* ---------- Settings: say why when Apple Intelligence cannot be used ---------- */
    { const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'); if (!S) return;
      aiStatus().then(s => { const st = S.querySelector('.aistate'); if (!st) return;
        if (s === 'downloadable') { st.querySelector('b').textContent = 'Apple Intelligence is switched off'; st.querySelector('small').textContent = 'Turn it on in System Settings for fuller answers, written on this Mac.'; return; }
        if (s === 'downloading') { st.querySelector('b').textContent = 'Apple Intelligence is getting ready'; st.querySelector('small').textContent = 'The Mac is downloading its AI model. This can take a while; nothing else is needed.'; return; }
        if (s !== 'none') return; const why = window.__macAIWhy || '';
        const d = why === 'old' ? 'It needs macOS 26 or later. Until then, answers come from searching your files.' : why === 'device' ? 'This Mac does not support Apple Intelligence. Answers come from searching your files.' : 'Answers come from searching your files, with the page they are on.';
        st.querySelector('b').textContent = 'Apple Intelligence is not available on this Mac'; st.querySelector('small').textContent = d; }); }; }

    /* ---------- Mac words in the app's own messages (never in documents or chat answers) ---------- */
    const SWAP = [[/On-device AI/g, 'Apple Intelligence'], [/on-device assistant/g, 'Mac’s assistant'], [/\bAndroid app\b/g, 'Mac app'], [/\bphones\b/g, 'Macs'], [/\bphone\b/g, 'Mac'], [/\bTap to\b/g, 'Click to'], [/, tap /g, ', click '], [/\bWi-Fi or mobile data\b/g, 'the internet']];
    const fix = n => { if (n.nodeType === 3) { let t = n.nodeValue, o = t; for (const [a, b] of SWAP) t = t.replace(a, b); if (t !== o) n.nodeValue = t; }
      else if (n.nodeType === 1 && !n.closest('.askmsg,.pg,textarea,input,[contenteditable]')) { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) fix(x); } };
    const watch = el => { if (!el) return; fix(el); new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); } }).observe(el, { childList: true, subtree: true, characterData: true }); };
    window.BOOT.then(() => { ['#toasts', '#dlg', '#loader', '#settings'].forEach(s => watch($(s))); });
  }
}
