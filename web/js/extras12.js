'use strict';
/* extras 12: the Android app's bridge (saving, back button, files from other apps), the on-device assistant,
   saved chats, documents and slides made by the assistant, and the About card. */
const NATIVE = window.DocsmithNative || null, DEV_NAME = 'MUHAMMAD ALI ABDUL QADER';
Object.assign(ICONS, { spark: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M19 15l.700 2.300L22 18l-2.300.700L19 21l-.700-2.300L16 18l2.300-.700z"/>', hist: '<path d="M4 12a8 8 0 1 0 2.600-5.900"/><path d="M4 4v4.500h4.500M12 8v4.500l3 1.800"/>' });
document.body.append(h('style', {}, `
#splash .sby{margin-top:18px;font-size:.640rem;letter-spacing:.080em;color:var(--mute);opacity:0;animation:fade calc(var(--k)*.600s) calc(var(--k)*.500s) var(--out) forwards}
#splash .sby b{display:block;margin-top:3px;font-size:.700rem;letter-spacing:.140em;color:var(--ink);font-weight:700}
.about{display:flex;flex-direction:column;align-items:center;gap:6px;padding:22px 16px;border-radius:20px;background:var(--sf);text-align:center}
.about svg{width:52px;height:52px}
.about .nm2{font-size:1.300rem;font-weight:700;letter-spacing:-.010em}
.about small{color:var(--mute);font-size:.760rem}
.about .dev{margin-top:10px;font-size:.640rem;letter-spacing:.080em;color:var(--mute);text-transform:uppercase}
.about .dev b{display:block;margin-top:4px;font-size:.780rem;letter-spacing:.140em;color:var(--ink)}
.aistate{display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;background:var(--sf)}
.aistate .dotx{width:10px;height:10px;border-radius:50%;background:var(--mute);flex:none}
.aistate[data-s=ready] .dotx{background:var(--ok)}.aistate[data-s=downloadable] .dotx,.aistate[data-s=downloading] .dotx{background:#E6A700}
.aistate b{display:block;font-size:.900rem}.aistate small{display:block;color:var(--mute);font-size:.760rem;line-height:1.350}
.chatrow{display:flex;align-items:center;gap:4px;padding:4px 4px 4px 12px;border-radius:14px;background:var(--bg);min-height:56px}
.chatrow .go3{flex:1;min-width:0;text-align:left;min-height:48px}
.chatrow b{display:block;font-size:.860rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chatrow small{color:var(--mute);font-size:.740rem}
.madecard{display:flex;gap:10px;align-items:center}
.madecard .oi{background:var(--acc);color:var(--on)}
`));

/* ---------- Android bridge ---------- */
const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', png: 'image/png', jpg: 'image/jpeg', zip: 'application/zip', txt: 'text/plain' };
const blobB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('read')); r.readAsDataURL(b); });
if (NATIVE) {
  saveFile = async function (filename, data) {
    const blob = data instanceof Blob ? data : new Blob([data]), mime = MIME[(filename.split('.').pop() || '').toLowerCase()] || blob.type || 'application/octet-stream';
    try { const id = NATIVE.saveBegin(filename, mime); if (!id) throw new Error('begin'); const step = 3 * 128 * 1024;
      for (let o = 0; o < blob.size; o += step) { if (!NATIVE.saveChunk(id, await blobB64(blob.slice(o, o + step)))) throw new Error('write'); }
      const uri = NATIVE.saveEnd(id); if (!uri) throw new Error('end');
      toast('Saved to Downloads › Docsmith', { check: true, action: () => NATIVE.share(uri, mime, filename), label: 'Share', ms: 7000 }); return true; }
    catch (e) { await dialog({ title: 'The file could not be saved', body: 'Check that the phone has free space, then try again.', cancel: null }); return false; }
  };
  window.nativeBack = () => { const d = $('#dlg'); if (d && d.classList.contains('on')) { const no = $('#dlgNo'); (no.hidden ? $('#dlgYes') : no).click(); return true; }
    if (sheetEl) { closeSheet(); return true; }
    if (ED.doc) { if (ED.editing) { endEdit(); return true; } if (ED.multi) { clearMulti(); selectionBar(); return true; } if (ED.tool || ED.sel) { setTool(null); select(null); return true; } if ($('#editor').classList.contains('imm')) { $('#editor').classList.remove('imm'); return true; } closeEditor(); return true; }
    const on = $('.tab.on'); if (on && on.id !== 'tab-home') { showTab('home'); return true; } return false; };
  window.nativeIncoming = async (url, name, mime) => { try { await window.BOOT; const blob = await (await fetch(url)).blob(), f = new File([blob], name || 'Document.pdf', { type: mime || blob.type }); closeSheet(); if (ED.doc) await closeEditor(); await openFiles([f]); } catch (e) { toast('That file could not be opened'); } };
  { const as = applySettings; applySettings = function () { as(); try { const cs = getComputedStyle(document.documentElement), bg = cs.getPropertyValue('--bg').trim(); NATIVE.bars(bg, DARK_THEMES.includes(document.documentElement.dataset.theme)); } catch (e) {} }; }
  window.BOOT.then(() => { applySettings(); try { NATIVE.ready(); } catch (e) {} });
}

/* ---------- on-device assistant (Gemini Nano through the Android app) ---------- */
const AIB = { n: 0, cb: {}, wait: [], dl: null };
window.__dsAI = {
  status: code => { const s = ['none', 'downloadable', 'downloading', 'ready'][code] || 'none'; AIB.last = s; AIB.wait.splice(0).forEach(f => f(s)); },
  chunk: (id, t) => { const c = AIB.cb[id]; if (c && c.on) c.on(t); },
  done: (id, t) => { const c = AIB.cb[id]; if (c) { delete AIB.cb[id]; c.res(String(t || '').trim()); } },
  fail: (id, m) => { const c = AIB.cb[id]; if (c) { delete AIB.cb[id]; c.rej(new Error(m || 'The assistant could not answer')); } },
  dl: (state, a, b) => { if (AIB.dl) AIB.dl(state, a, b); },
};
const hasAI = !!(NATIVE && NATIVE.aiStatus);
const aiStatus = () => !hasAI ? Promise.resolve('none') : new Promise(res => { AIB.wait.push(res); try { NATIVE.aiStatus(); } catch (e) { res('none'); } setTimeout(() => res(AIB.last || 'none'), 6000); });
function aiGenerate(prompt, o = {}) { return new Promise((res, rej) => { const id = 'g' + (++AIB.n); AIB.cb[id] = { res, rej, on: o.onChunk }; try { NATIVE.aiGenerate(id, prompt, o.temp == null ? .3 : o.temp, o.max || 512); } catch (e) { delete AIB.cb[id]; rej(e); } setTimeout(() => { if (AIB.cb[id]) { delete AIB.cb[id]; rej(new Error('The assistant took too long')); } }, 120000); }); }
if (hasAI) window.DocsmithAI = {
  status: aiStatus,
  async ready() { return (await aiStatus()) === 'ready'; },
  write: (prompt, o) => aiGenerate(prompt, o),
  async answer(q, passages) { if (!(await this.ready())) throw new Error('not ready');
    const ctx = passages.map(p => `[${p.n}] ${p.file}, page ${p.page}: ${String(p.text).slice(0, 1400)}`).join('\n\n');
    return aiGenerate(`You answer questions about the user's own documents. Use only the passages below. If the answer is not in them, say that you could not find it in these files. Answer in at most four short sentences, in plain words, and name the page you used, like (page 3).\n\nPassages:\n${ctx}\n\nQuestion: ${q}\nAnswer:`, { temp: .2, max: 400 }); },
};
function aiDownloadFlow(after) {
  const bar = h('div', { style: { height: '8px', borderRadius: '4px', background: 'var(--sf2)', overflow: 'hidden' } }, h('i', { style: { display: 'block', height: '100%', width: '4%', background: 'var(--acc)', transition: 'width .3s' } })), note = h('small', { style: { color: 'var(--mute)' } }, 'Starting…'); let total = 0;
  openSheet('Getting the assistant ready', [h('p', { style: { fontSize: '.860rem' } }, 'Your phone is downloading its own AI model. This happens once, uses Wi-Fi or mobile data, and can take several minutes. You can keep using the app.'), bar, note]);
  AIB.dl = (state, a) => { if (state === 'start') { total = a; note.textContent = total ? `0 of ${fmtSize(total)}` : 'Downloading…'; } else if (state === 'progress') { if (total) bar.firstChild.style.width = clamp(a / total * 100, 4, 100) + '%'; note.textContent = total ? `${fmtSize(a)} of ${fmtSize(total)}` : fmtSize(a); }
    else if (state === 'done') { AIB.dl = null; bar.firstChild.style.width = '100%'; note.textContent = 'Ready'; toast('The on-device assistant is ready', { check: true }); closeSheet(); after && after(); }
    else if (state === 'fail') { AIB.dl = null; note.textContent = 'The download did not finish. ' + (a || 'Try again on Wi-Fi.'); } };
  try { NATIVE.aiDownload(); } catch (e) { note.textContent = 'The download could not start.'; }
}

/* ---------- documents and slides the assistant makes ---------- */
const MAKE_RX = /\b(make|create|build|generate|write|prepare|turn|convert)\b[^.?!]*\b(pdf|document|report|summary|letter|notes|slides?|slide deck|presentation|power ?point|pptx|deck)\b/i;
const parseOutline = (t, keepEmpty) => { const O = { title: '', sections: [] }; let cur = null;
  for (let l of String(t).split(/\n+/)) { l = l.replace(/\*\*/g, '').trim(); if (!l) continue; let m;
    if ((m = l.match(/^(?:#\s+|title\s*[:\-]\s*)(.+)$/i))) { if (!O.title) O.title = m[1].trim(); }
    else if ((m = l.match(/^(?:##+\s+|section\s*\d*\s*[:\-]\s*|\d+[.)]\s+(?=\p{Lu}))(.+)$/iu))) { cur = { h: m[1].replace(/[:.]$/, '').trim(), bullets: [] }; O.sections.push(cur); }
    else if ((m = l.match(/^[-•*–]\s*(.+)$/))) { if (!cur) { cur = { h: 'Key points', bullets: [] }; O.sections.push(cur); } cur.bullets.push(m[1].trim()); } }
  if (!keepEmpty) O.sections = O.sections.filter(s => s.bullets.length); return O; };
async function scopeFiles() { const metas = (await DB.all('meta')).filter(m => !m.deleted), ids = ASK.scope && ASK.scope.size ? ASK.scope : new Set(ED.doc ? [ED.doc.id] : metas.map(m => m.id)), list = metas.filter(m => ids.has(m.id)), files = [];
  if (ED.doc && ids.has(ED.doc.id) && !list.some(m => m.id === ED.doc.id)) list.unshift({ id: ED.doc.id, name: ED.doc.name, time: Date.now() });
  for (const m of list.slice(0, 12)) { try { files.push({ meta: m, pages: await textsFor(m) }); } catch (e) {} } return files; }
async function outlineFromFiles(files, kind, step) {
  const O = { title: files.length === 1 ? files[0].meta.name : `Summary of ${files.length} files`, sub: new Date().toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }), sections: [] };
  for (const f of files.slice(0, 5)) { const K = keyPoints(f, files.length > 1 ? 4 : 7); if (K.length) O.sections.push({ h: files.length > 1 ? f.meta.name : 'Key points', bullets: K.map(x => x.s) }); }
  const uniq = a => [...new Set(a.map(x => x.text.replace(/\s+/g, ' ').trim()))].slice(0, 7), D = uniq(harvest(files, RX_DATE)), M = uniq(harvest(files, RX_MONEY));
  if (D.length) O.sections.push({ h: 'Dates mentioned', bullets: D }); if (M.length) O.sections.push({ h: 'Amounts mentioned', bullets: M });
  if (!O.sections.length) return null;
  if (window.DocsmithAI && await DocsmithAI.ready()) { try { step && step('Writing it up on this phone', .5); const src = O.sections.map(s => s.h + ':\n' + s.bullets.map(b => '- ' + b).join('\n')).join('\n\n').slice(0, 7000);
      const t = await DocsmithAI.write(`Rewrite these notes taken from the user's documents as a clear ${kind === 'slides' ? 'presentation' : 'summary'}. Keep every fact, number and date exactly as written; do not add new facts.\nFormat: first line "TITLE: ...". Then three to five sections. Each section starts with a line "SECTION: name" followed by three to five lines that each start with "- " and are under 25 words.\n\nNotes:\n${src}`, { temp: .3, max: 900 });
      const P = parseOutline(t); if (P.sections.length >= 2) { O.sections = P.sections; if (P.title) O.title = P.title; O.ai = true; } } catch (e) {} }
  return O;
}
async function outlineFromTopic(topic, kind, step) {
  const what = kind === 'slides' ? 'presentation' : 'document'; step && step('Planning it', .1);
  const plan = parseOutline(await DocsmithAI.write(`Plan a short ${what} about: ${topic}\nReply with one line "TITLE: ..." and then four lines that each start with "SECTION: " naming the sections. Nothing else.`, { temp: .5, max: 200 }), true);
  const secs = (plan.sections.length ? plan.sections : [{ h: 'Overview' }, { h: 'Key points' }, { h: 'Next steps' }]).slice(0, 5).map(s => s.h), O = { title: plan.title || topic, sub: new Date().toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }), sections: [], ai: true };
  const titled = String(await DocsmithAI.write(`Give only the title line for a ${what} about: ${topic}`, { temp: .4, max: 40 }).catch(() => '')).replace(/^title\s*[:\-]\s*/i, '').replace(/["\n]/g, ' ').trim(); if (!plan.title && titled && titled.length < 90) O.title = titled;
  for (let n = 0; n < secs.length; n++) { step && step(`Writing: ${secs[n]}`, (n + 1) / (secs.length + 1));
    const t = await DocsmithAI.write(`Write four short bullet points for the section "${secs[n]}" of a ${what} titled "${O.title}". Each line starts with "- " and is under 25 words. No introduction.`, { temp: .5, max: 300 });
    const b = parseOutline('SECTION: x\n' + t).sections[0]; if (b) O.sections.push({ h: secs[n], bullets: b.bullets.slice(0, 5) }); }
  return O.sections.length ? O : null;
}
async function docFromOutline(O, kind) {
  const slides = kind === 'slides', W = slides ? 960 : 595.28, H = slides ? 540 : 841.89, d = await PDFLib.PDFDocument.create(); d.addPage([W, H]);
  const doc = await newDoc(safeName(O.title).slice(0, 60) + (slides ? ' slides' : ''), [new Uint8Array(await d.save())]), NAVY = '#0E1726', TEAL = '#2A9D8F', INK = '#14171F', MUTE = '#5B6270';
  for (const f of ["700 20px 'Fraunces'", "400 12px 'Schibsted Grotesk'", "700 12px 'Schibsted Grotesk'"]) { try { await document.fonts.load(f); } catch (e) {} }
  let pg = doc.pages[0]; const add = () => { pg = { s: -1, i: 0, rot: 0, w: W, h: H, annots: [] }; doc.pages.push(pg); return pg; };
  const T = (text, x, y, w, size, o = {}) => { const a = { type: 'text', id: uid(), x, y, w, text: String(text), font: o.font || 'schibsted-grotesk', size, color: o.color || INK, bold: !!o.bold }; pg.annots.push(a); const m = wrapText(a); return m.lines.length * m.lh; };
  const R = (x, y, w, hh, color) => pg.annots.push({ type: 'rect', id: uid(), x, y, w, h: hh, color, op: 1, kind: 'fill', lock: true, name: 'Background' });
  if (slides) { R(0, 0, W, H, NAVY); R(64, 300, 90, 5, '#6FD3C7'); T(O.title, 64, 170, W - 128, 40, { font: 'fraunces', bold: true, color: '#FFFFFF' }); T(O.sub || '', 64, 326, W - 128, 16, { color: '#9FB3C8' }); let no = 1;
    for (const s of O.sections) for (let k = 0; k < s.bullets.length; k += 5) { add(); no++; R(0, 0, 12, H, '#6FD3C7'); T(s.h + (k ? ' (continued)' : ''), 64, 48, W - 128, 30, { font: 'fraunces', bold: true, color: NAVY }); R(64, 104, 60, 3, NAVY); let y = 134;
        for (const b of s.bullets.slice(k, k + 5)) { T('•', 64, y, 20, 19, { color: TEAL, bold: true }); y += T(b, 92, y, W - 92 - 72, 19) + 14; if (y > H - 70) break; } T(String(no), W - 80, H - 40, 40, 11, { color: MUTE }); } }
  else { const M = 56; let y = M; const room = need => { if (y + need > H - M) { add(); y = M; } };
    y += T(O.title, M, y, W - M * 2, 24, { font: 'fraunces', bold: true }) + 6; if (O.sub) y += T(O.sub, M, y, W - M * 2, 10.5, { color: MUTE }) + 10; R(M, y, W - M * 2, 1.2, NAVY); y += 20;
    for (const s of O.sections) { room(60); y += T(s.h, M, y, W - M * 2, 14, { bold: true, color: NAVY }) + 8;
      for (const b of s.bullets) { const a = { type: 'text', x: 0, y: 0, w: W - M * 2 - 16, text: b, font: 'schibsted-grotesk', size: 11, bold: false }, hh = wrapText(a).lines.length * 11 * 1.3; room(hh + 6); T('•', M, y, 12, 11, { color: TEAL, bold: true }); y += T(b, M + 16, y, W - M * 2 - 16, 11) + 7; } y += 10; } }
  return doc;
}
async function pptxFromOutline(O) {
  const PG = await loadLib('pptxgen.bundle.js', () => window.PptxGenJS), P = new PG(); P.layout = 'LAYOUT_16x9'; P.title = O.title;
  const t = P.addSlide(); t.background = { color: '0E1726' }; t.addShape(P.ShapeType.rect, { x: .67, y: 3.1, w: .95, h: .05, fill: { color: '6FD3C7' } }); t.addText(O.title, { x: .67, y: 1.3, w: 8.66, h: 1.7, fontSize: 34, bold: true, color: 'FFFFFF', fontFace: 'Georgia', valign: 'bottom' }); if (O.sub) t.addText(O.sub, { x: .67, y: 3.3, w: 8.66, h: .4, fontSize: 14, color: '9FB3C8' });
  for (const s of O.sections) for (let k = 0; k < s.bullets.length; k += 5) { const sl = P.addSlide(); sl.addShape(P.ShapeType.rect, { x: 0, y: 0, w: .12, h: 5.625, fill: { color: '6FD3C7' } }); sl.addText(s.h + (k ? ' (continued)' : ''), { x: .67, y: .4, w: 8.66, h: .7, fontSize: 26, bold: true, color: '0E1726', fontFace: 'Georgia' });
      sl.addText(s.bullets.slice(k, k + 5).map(b => ({ text: b, options: { bullet: { code: '2022' }, breakLine: true, paraSpaceAfter: 10 } })), { x: .67, y: 1.3, w: 8.66, h: 3.9, fontSize: 17, color: '14171F', valign: 'top' }); }
  return P.write({ outputType: 'blob' });
}
async function makeDoc(request, kind, topic) {
  let O = null, why = '';
  try { await busy(kind === 'slides' ? 'Making your slides' : 'Making your document', async step => {
      if (topic) { if (!(window.DocsmithAI && await DocsmithAI.ready())) { why = 'topic'; return; } O = await outlineFromTopic(topic, kind, step); }
      else { step('Reading your files', .2); const files = await scopeFiles(); if (!files.some(f => f.pages.some(p => p.length > 20))) { why = 'notext'; return; } O = await outlineFromFiles(files, kind, step); } }); }
  catch (e) { why = 'fail'; }
  if (!O) return dialog({ title: why === 'topic' ? 'This needs the on-device assistant' : why === 'notext' ? 'No readable text yet' : 'That could not be made', cancel: null,
    body: why === 'topic' ? 'Writing about a new topic needs the AI that runs on the phone, in the Android app. Without it, I can still make a document or slides from the files you already have: ask “make slides from this file”.' : why === 'notext' ? 'The chosen files have no readable text. Open a scanned file, tap More, then Scan text (OCR), and try again.' : 'Something went wrong while writing it. Please try again.' });
  const doc = await docFromOutline(O, kind), pages = doc.pages.length;
  madeCard(request, `${kind === 'slides' ? 'Slides' : 'Document'} made: “${O.title}”`, `${pages} ${pages === 1 ? 'page' : 'pages'} · ${O.ai ? 'written by the on-device assistant' : 'built from the key sentences in your files'} · saved in Files`, doc.id);
  closeSheet(); if (ED.doc) await closeEditor(); await openEditor(doc); await persist();
  if (kind === 'slides') toast('Slides ready. Every line is a layer you can edit.', { check: true, ms: 9000, label: 'Save as PowerPoint', action: async () => { try { const blob = await busy('Building the PowerPoint', () => pptxFromOutline(O)); await saveFile(safeName(O.title) + '.pptx', blob); } catch (e) { toast('The PowerPoint could not be built'); } } });
  else toast('Document ready. Every line is a layer you can edit.', { check: true, ms: 5000 });
}
function madeCard(q, title, sub, id) { const c = h('div', { class: 'qa' }, h('div', { class: 'q' }, q), h('div', { class: 'a' }, h('button', { class: 'cite madecard', 'data-fid': id, 'data-k': 0, onclick: () => openAt(id, 0) }, h('span', { class: 'oi', html: ic('file') }), h('span', {}, h('b', {}, title), h('small', {}, sub))))); ASK.thread.push(c); saveChat(); }
function askMake(q) { const kind = /(slide|presentation|power ?point|pptx|deck)/i.test(q) ? 'slides' : 'pdf', aboutFiles = /\b(this|these|the|my|our|all)\s+(file|files|document|documents|pdf|pdfs|scan|scans|contract|invoice|report)s?\b|\bsummar|\bfrom (it|them)\b/i.test(q), m = q.match(/\b(?:about|on|regarding|explaining|for)\s+(.{4,})$/i);
  return makeDoc(q, kind, !aboutFiles && m ? m[1].replace(/[.?!]+$/, '').trim() : null); }

/* ---------- chats are kept ---------- */
async function saveChat() { try { if (!ASK.thread.length) return; const L = (await DB.get('kv', 'chats')) || []; if (!ASK.cid) ASK.cid = uid(); let c = L.find(x => x.id === ASK.cid); if (!c) { c = { id: ASK.cid, t: Date.now() }; L.push(c); }
    c.t = Date.now(); c.cards = ASK.thread.map(n => n.outerHTML); c.title = ((ASK.thread[0].querySelector('.q') || {}).textContent || 'Chat').slice(0, 70); while (L.length > 40) L.shift(); await DB.put('kv', L, 'chats'); } catch (e) {} }
function reviveCard(html) { const t = document.createElement('div'); t.innerHTML = html; const c = t.firstElementChild; if (!c) return null; c.style.animation = 'none'; c.querySelectorAll('.cite[data-fid]').forEach(b => { b.onclick = () => openAt(b.dataset.fid, +b.dataset.k || 0); }); return c; }
async function historySheet() {
  let L = ((await DB.get('kv', 'chats')) || []).slice().sort((a, b) => b.t - a.t); const list = h('div', { class: 'list' });
  const render = () => { list.innerHTML = ''; if (!L.length) return list.append(h('div', { class: 'empty' }, 'No saved chats yet. Every question you ask is kept here, on this device.'));
    for (const c of L) list.append(h('div', { class: 'chatrow' }, h('button', { class: 'go3', 'aria-label': `Open chat: ${c.title}`, onclick: () => { ASK.thread = c.cards.map(reviveCard).filter(Boolean); ASK.cid = c.id; ASK.keep = true; askSheet(); } }, h('b', {}, c.title), h('small', {}, `${ago(c.t)} · ${c.cards.length} ${c.cards.length === 1 ? 'answer' : 'answers'}`)),
      h('button', { class: 'ibtn', style: { background: 'none', color: 'var(--danger)' }, 'aria-label': 'Delete chat ' + c.title, html: ic('trash'), onclick: async () => { if (!await confirmDel('Delete this chat?', 'The questions and answers are removed. Your files are not touched.')) return; L = L.filter(x => x !== c); await DB.put('kv', L, 'chats'); if (ASK.cid === c.id) { ASK.cid = null; ASK.thread = []; } historySheet(); } }))); };
  render(); openSheet('Chat history', [h('button', { class: 'btn pri wide', html: ic('plus') + '<span>New chat</span>', onclick: () => { ASK.thread = []; ASK.cid = null; ASK.keep = true; askSheet(); } }), list], { full: true });
}
{ const as = askSheet; askSheet = async function () { await as(); const s = sheetEl; if (!s || s.getAttribute('aria-label') !== 'Ask your files') return; const body = s.querySelector('.body'), thread = body.querySelector(':scope > .list'), quick = body.querySelector('.askquick'), barEl = body.querySelector('.askbar'), inp = barEl && barEl.querySelector('input'); if (!thread || !quick || !inp) return;
  const mo = new MutationObserver(() => { if (!thread.isConnected || sheetEl !== s) return mo.disconnect(); if (thread.children.length) saveChat(); else ASK.cid = null; }); mo.observe(thread, { childList: true });
  const chip = (t, on, icn) => h('button', { class: 'chip', onclick: on, html: (icn ? ic(icn) : '') + `<span>${t}</span>`, style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } });
  quick.append(chip('Make a PDF', () => makeDoc('Make a PDF summary', 'pdf', null), 'file'), chip('Make slides', () => makeDoc('Make slides', 'slides', null), 'ppt'), chip('History', historySheet, 'hist'));
  inp.placeholder = 'Ask, or say “make slides about…”';
  const tryMake = e => { const q = inp.value.trim(); if (!MAKE_RX.test(q)) return; e.preventDefault(); e.stopPropagation(); inp.value = ''; askMake(q); };
  barEl.addEventListener('keydown', e => { if (e.key === 'Enter') tryMake(e); }, true); barEl.addEventListener('click', e => { if (e.target.closest('button')) tryMake(e); }, true);
  if (hasAI && !AIB.told) { AIB.told = true; aiStatus().then(st => { if (st === 'downloadable' && sheetEl === s) toast('Your phone can run its own AI for fuller answers', { label: 'Turn on', action: () => aiDownloadFlow(), ms: 8000 }); }); } }; }

/* ---------- Settings: assistant and about ---------- */
{ const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'); if (!S) return;
  const st = h('div', { class: 'aistate', 'data-s': 'none' }, h('span', { class: 'dotx' }), h('span', { style: { flex: 1, minWidth: 0 } }, h('b', {}, 'Checking…'), h('small', {}, '')));
  const paint = s => { st.dataset.s = s; const [t, d] = { ready: ['On-device AI is on', 'Answers, summaries and slides are written on this phone. Nothing is uploaded.'], downloadable: ['On-device AI is available', 'Your phone can download its own AI model once, then work offline.'], downloading: ['On-device AI is downloading', 'This can take several minutes. It keeps going in the background.'], none: hasAI ? ['On-device AI is not available on this phone', 'Answers still come from searching your files, with the page they are on.'] : ['Assistant works by searching your files', 'On-device AI is part of the Android app, on phones that support it.'] }[s];
    st.querySelector('b').textContent = t; st.querySelector('small').textContent = d; const old = st.querySelector('button'); if (old) old.remove(); if (s === 'downloadable') st.append(h('button', { class: 'btn pri', onclick: () => aiDownloadFlow(() => renderSettings()) }, 'Turn on')); };
  paint('none'); if (hasAI) aiStatus().then(paint);
  const ver = NATIVE && NATIVE.version ? 'Version ' + NATIVE.version() : 'Preview';
  S.append(h('div', { class: 'sec' }, 'Assistant'), st, h('button', { class: 'opt', onclick: historySheet }, h('span', { class: 'oi', html: ic('hist') }), h('span', { class: 'grow' }, h('b', {}, 'Chat history'), h('small', {}, 'Questions you asked and what was made'))),
    h('div', { class: 'sec' }, 'About'), h('div', { class: 'about' }, h('span', { html: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#0E1726"/><path d="M19 13h14a19 19 0 0 1 0 38H19z" fill="#6FD3C7"/><rect x="26" y="25" width="13" height="3.600" rx="1.800" fill="#0E1726"/><rect x="26" y="32" width="13" height="3.600" rx="1.800" fill="#0E1726"/><rect x="26" y="39" width="8" height="3.600" rx="1.800" fill="#0E1726"/></svg>' }), h('div', { class: 'nm2' }, 'Docsmith'), h('small', {}, ver + ' · Your documents stay on your device'), h('div', { class: 'dev' }, 'Developed by', h('b', {}, DEV_NAME)))); }; }
TOOLS.push({ id: 'makeslides', cat: 'convert', ic: 'ppt', name: 'Make slides from files', sub: 'A presentation from the key points', t: '#D24726', run: () => makeDoc('Make slides', 'slides', null) }, { id: 'makesummary', cat: 'convert', ic: 'file', name: 'Make a summary PDF', sub: 'Key points, dates and amounts on a page', t: '#0B6480', run: () => makeDoc('Make a PDF summary', 'pdf', null) });
