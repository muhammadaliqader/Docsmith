'use strict';
/* tools: home, recents, bin, settings, converters, sheets. */
const ACCEPT_ALL = '.pdf,.docx,.pptx,.png,.jpg,.jpeg,.webp,.gif,application/pdf,image/*,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation';
const kindOf = f => { const n = f.name.toLowerCase(); return n.endsWith('.pdf') || f.type === 'application/pdf' ? 'pdf' : n.endsWith('.docx') ? 'docx' : n.endsWith('.pptx') ? 'pptx' : f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(n) ? 'image' : /\.(doc|ppt|xls|xlsx)$/.test(n) ? 'old' : 'other'; };

/* ---------- converting things into PDF ---------- */
async function fileToPdf(file, step) {
  const k = kindOf(file);
  if (k === 'pdf') return unlockPdf(new Uint8Array(await file.arrayBuffer()), file.name);
  if (k === 'image') return imageToPdf(file);
  if (k === 'docx') return docxToPdf(await file.arrayBuffer(), step);
  if (k === 'pptx') return pptxToPdf(await file.arrayBuffer(), step);
  if (k === 'old') throw new Error(`"${file.name}" is an older Office format or a spreadsheet. Save it as .docx or .pptx first, then open it here.`);
  throw new Error(`"${file.name}" is not a type this app can open yet. Use PDF, Word (.docx), PowerPoint (.pptx) or an image.`);
}
function hasEncrypt(b) { const t = [47, 69, 110, 99, 114, 121, 112, 116]; outer: for (let i = b.length - 8; i >= 0; i--) { if (b[i] !== 47) continue; for (let j = 1; j < 8; j++) if (b[i + j] !== t[j]) continue outer; return true; } return false; }
async function unlockPdf(bytes, name) {
  if (!hasEncrypt(bytes)) return bytes;
  const open = async pw => (await PDFLib.PDFDocument.load(bytes, { password: pw })).save();
  try { return await open(''); } catch (e) {}
  for (let n = 0; n < 3; n++) {
    const pw = await dialog({ title: n ? 'That password did not work' : 'This PDF is locked', body: `Type the password for "${name}" to open it.`, input: '', ok: 'Unlock' });
    if (pw == null) throw new Error('The file was not opened because no password was given.');
    try { return await open(pw); } catch (e) {}
  }
  throw new Error('The password was not accepted, so the file stays locked.');
}
async function imageToPdf(file) {
  const url = await normalizeImage(file, 2400), im = await loadImage(url);
  const out = await PDFLib.PDFDocument.create(); const k = Math.min(1, 842 / Math.max(im.naturalWidth, im.naturalHeight) * 1.0);
  const land = im.naturalWidth > im.naturalHeight, W = land ? 842 : 595, H = land ? 595 : 842, m = 0;
  const s = Math.min((W - m) / im.naturalWidth, (H - m) / im.naturalHeight), w = im.naturalWidth * s, hh = im.naturalHeight * s;
  const e = url.startsWith('data:image/png') ? await out.embedPng(dataURLBytes(url)) : await out.embedJpg(dataURLBytes(url));
  out.addPage([w, hh]).drawImage(e, { x: 0, y: 0, width: w, height: hh }); return out.save();
}
/* Slice a tall rendered canvas into pages, cutting on a blank row when one is near. */
async function canvasToPages(out, canvas, pagePx, ptPerPx, padTop = 0, padBottom = 0) {
  const W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d', { willReadFrequently: true }); let y = 0;
  while (y < H - 6 - (y ? padBottom : 0)) {
    const top = y ? padTop : 0; let end = Math.min(y + pagePx - top - padBottom, H);
    if (H - end <= padBottom + 4) end = H;
    if (end < H) {
      const look = Math.round(pagePx * .1), d = ctx.getImageData(0, end - look, W, look).data;
      for (let r = look - 1; r >= 0; r--) { let blank = true; for (let x = 0; x < W; x += 3) { const o = (r * W + x) * 4; if (d[o] < 244 || d[o + 1] < 244 || d[o + 2] < 244) { blank = false; break; } } if (blank) { end = end - look + r + 1; break; } }
    }
    const c = document.createElement('canvas'); c.width = W; c.height = pagePx; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, pagePx);
    g.drawImage(canvas, 0, y, W, end - y, 0, top, W, end - y);
    const jpg = await out.embedJpg(dataURLBytes(c.toDataURL('image/jpeg', .9)));
    out.addPage([W * ptPerPx, pagePx * ptPerPx]).drawImage(jpg, { x: 0, y: 0, width: W * ptPerPx, height: pagePx * ptPerPx });
    y = end; await sleep(0);
  }
}
function offstage(w) { const host = h('div', { 'aria-hidden': 'true', style: { position: 'fixed', left: '-12000px', top: 0, width: w + 'px', background: '#fff', color: '#000' } }); document.body.append(host); return host; }
async function docxToPdf(buf, step) {
  step && step('Reading the Word file', .1);
  const dp = await libDocxView(), h2c = await libH2C(); const host = offstage(900);
  try {
    await dp.renderAsync(buf, host, null, { inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: false, useBase64URL: true });
    const secs = $$('section.docx', host); if (!secs.length) throw new Error('empty');
    const out = await PDFLib.PDFDocument.create(), sc = 2;
    for (let n = 0; n < secs.length; n++) {
      step && step(`Laying out part ${n + 1} of ${secs.length}`, .2 + .7 * n / secs.length);
      const s = secs[n]; s.style.boxShadow = 'none'; s.style.margin = '0';
      const wpx = s.offsetWidth, pageH = parseFloat(getComputedStyle(s).minHeight) || wpx * 1.414;
      const canvas = await h2c(s, { scale: sc, backgroundColor: '#ffffff', logging: false, useCORS: true });
      const cs = getComputedStyle(s); await canvasToPages(out, canvas, Math.round(pageH * sc), .75 / sc, Math.round((parseFloat(cs.paddingTop) || 0) * sc), Math.round((parseFloat(cs.paddingBottom) || 0) * sc));
    }
    return out.save();
  } catch (e) { throw new Error('This Word file could not be converted. If it is an old .doc file, save it as .docx first.'); }
  finally { host.remove(); }
}
// Pictures a browser cannot draw: TIFF is redrawn as PNG inside the file; EMF/WMF are counted so the user is told.
async function pptxFixMedia(buf) {
  const Z = await libZip(), zip = await Z.loadAsync(buf); let lost = 0, changed = false;
  const names = Object.keys(zip.files).filter(n => n.startsWith('ppt/media/') && !zip.files[n].dir);
  for (const n of names) {
    const ext = n.split('.').pop().toLowerCase();
    if (ext === 'emf' || ext === 'wmf') { lost++; continue; }
    if (ext !== 'tif' && ext !== 'tiff') continue;
    try {
      const U = await loadLib('utif.js', () => window.UTIF), ab = await zip.files[n].async('arraybuffer');
      const ifds = U.decode(ab), f = ifds.slice().sort((a, b) => (b.t256 ? b.t256[0] : 0) - (a.t256 ? a.t256[0] : 0))[0]; U.decodeImage(ab, f);
      const c = document.createElement('canvas'); c.width = f.width; c.height = f.height;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(U.toRGBA8(f).buffer), f.width, f.height), 0, 0);
      zip.file(n, dataURLBytes(c.toDataURL('image/png'))); changed = true;
    } catch (e) { lost++; }
  }
  return { buf: changed ? await zip.generateAsync({ type: 'arraybuffer' }) : buf, lost };
}
async function pptxToPdf(buf, step) {
  step && step('Reading the slides', .1);
  const pp = await libPptx(), h2c = await libH2C(); const host = offstage(960); let lost = 0;
  try {
    try { const r = await pptxFixMedia(buf); buf = r.buf; lost = r.lost; } catch (e) { }
    const pv = pp.init(host, { width: 960, height: 540 }); await pv.preview(buf); await sleep(150);
    await Promise.all($$('img', host).map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 8000); })));
    const slides = $$('.pptx-preview-slide-wrapper', host); if (!slides.length) throw new Error('empty');
    const out = await PDFLib.PDFDocument.create();
    for (let n = 0; n < slides.length; n++) {
      step && step(`Slide ${n + 1} of ${slides.length}`, .15 + .8 * n / slides.length);
      const s = slides[n]; s.style.margin = '0';
      const c = await h2c(s, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true });
      const jpg = await out.embedJpg(dataURLBytes(c.toDataURL('image/jpeg', .9))); const w = 720, hh = w * c.height / c.width;
      out.addPage([w, hh]).drawImage(jpg, { x: 0, y: 0, width: w, height: hh }); await sleep(0);
    }
    if (lost) setTimeout(() => toast(lost === 1 ? 'One picture is in an old Windows format (EMF/WMF) and could not be shown' : lost + ' pictures are in an old Windows format (EMF/WMF) and could not be shown'), 900);
    return out.save();
  } catch (e) { throw new Error('This PowerPoint file could not be converted. Try exporting it to PDF from PowerPoint, then open the PDF here.'); }
  finally { host.remove(); }
}
async function openFiles(files, after) {
  if (!files.length) return;
  try {
    await busy(files.length > 1 ? 'Merging files' : 'Opening', async step => {
      const list = [];
      for (let n = 0; n < files.length; n++) { step(files[n].name, n / files.length); list.push(new Uint8Array(await fileToPdf(files[n], step))); }
      const doc = await newDoc(safeName(baseName(files[0].name)) + (files.length > 1 ? ' merged' : ''), list);
      await openEditor(doc, after);
    });
    if (files.length > 1) toast(`Merged ${files.length} files into ${ED.doc.pages.length} pages`, { check: true });
  } catch (e) { await dialog({ title: 'That file could not be opened', body: e.message || 'Please try another file.', cancel: null }); }
}
const openFlow = async (after, accept = ACCEPT_ALL, multi = false) => openFiles(await pickFiles(accept, multi), after);

/* ---------- exporting ---------- */
async function renderPdfPages(bytes, scale, each) {
  const pdf = await loadPdfjs(bytes);
  try { for (let n = 1; n <= pdf.numPages; n++) { const pg = await pdf.getPage(n), v1 = pg.getViewport({ scale: 1 }); const k = Math.min(scale, 3200 / Math.max(v1.width, v1.height)); const vp = pg.getViewport({ scale: k });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise; await each(c, n, pdf.numPages, v1); c.width = c.height = 1; } }
  finally { pdf.destroy(); }
}
async function exportPdf(name, idxs) { endEdit(); const bytes = await busy('Building your PDF', s => buildPdf(ED.doc, idxs, s)); return saveFile(name + '.pdf', new Blob([bytes])); }
async function exportImages(name, type) {
  endEdit(); const ext = type === 'image/png' ? 'png' : 'jpg';
  const blob = await busy(`Converting to ${ext.toUpperCase()}`, async step => {
    const bytes = await buildPdf(ED.doc, null, null), shots = [];
    await renderPdfPages(bytes, 2.2, async (c, n, N) => { step(`Page ${n} of ${N}`, n / N); shots.push(await canvasBlob(c, type, .92)); });
    if (shots.length === 1) return { one: shots[0] };
    const Z = await libZip(), zip = new Z(); shots.forEach((b, n) => zip.file(`${name} page ${String(n + 1).padStart(2, '0')}.${ext}`, b));
    step('Packing the pictures', 1); return { zip: await zip.generateAsync({ type: 'blob' }) };
  });
  return blob.one ? saveFile(`${name}.${ext}`, blob.one) : saveFile(`${name} ${ext.toUpperCase()} pages.zip`, blob.zip);
}
async function exportSmall(name, level) {
  endEdit(); const cfg = { small: [1.15, .5], medium: [1.6, .68], high: [2.1, .82] }[level];
  const res = await busy('Making the file smaller', async step => {
    const full = await buildPdf(ED.doc, null, null), out = await PDFLib.PDFDocument.create();
    await renderPdfPages(full, cfg[0], async (c, n, N, v1) => { step(`Page ${n} of ${N}`, n / N); const j = await out.embedJpg(dataURLBytes(c.toDataURL('image/jpeg', cfg[1]))); out.addPage([v1.width, v1.height]).drawImage(j, { x: 0, y: 0, width: v1.width, height: v1.height }); });
    const small = await out.save(); return { full, small };
  });
  const best = res.small.length < res.full.length ? res.small : res.full;
  const ok = await saveFile(name + ' small.pdf', new Blob([best]));
  if (ok) toast(best === res.small ? `${fmtSize(res.full.length)} → ${fmtSize(res.small.length)}` : 'This file was already as small as it gets', { check: best === res.small, ms: 4000 });
}
async function pdfTextLines(pg) {
  const vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(), items = [];
  for (const it of tc.items) { if (!it.str) continue; const tx = pdfjsLib.Util.transform(vp.transform, it.transform); items.push({ x: tx[4], y: tx[5], fh: Math.hypot(tx[2], tx[3]) || 10, w: it.width, str: it.str }); }
  items.sort((a, b) => a.y - b.y || a.x - b.x); const lines = [];
  for (const it of items) { const L = lines[lines.length - 1]; if (L && Math.abs(L.y - it.y) < Math.max(L.fh, it.fh) * .45) L.items.push(it); else lines.push({ y: it.y, fh: it.fh, items: [it] }); }
  return lines.map(L => { L.items.sort((a, b) => a.x - b.x); let s = ''; L.items.forEach((b, k) => { if (k && b.x - (L.items[k - 1].x + L.items[k - 1].w) > b.fh * .18 && !/\s$/.test(s) && !/^\s/.test(b.str)) s += ' '; s += b.str; }); return { y: L.y, fh: Math.max(...L.items.map(i => i.fh)), x: L.items[0].x, text: s.trim() }; }).filter(l => l.text);
}
async function pdfToDocx(bytes, step) {
  const D = await libDocxWrite(), pdf = await loadPdfjs(bytes), kids = []; let any = false;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      step && step(`Page ${n} of ${pdf.numPages}`, n / pdf.numPages);
      const lines = await pdfTextLines(await pdf.getPage(n)); if (!lines.length) { if (n > 1) kids.push(new D.Paragraph({ pageBreakBefore: true, children: [] })); continue; }
      any = true; const sizes = lines.map(l => l.fh).sort((a, b) => a - b), body = sizes[sizes.length >> 1]; const paras = [];
      for (const l of lines) { const P = paras[paras.length - 1]; const head = l.fh > body * 1.18;
        if (P && !P.head && !head && l.y - P.lastY < body * 1.75 && Math.abs(l.fh - P.fh) < 1 && !/^([•\-–▪◦]|\d+[.)])\s/.test(l.text)) { P.text += ' ' + l.text; P.lastY = l.y; } else paras.push({ text: l.text, fh: l.fh, head, lastY: l.y }); }
      paras.forEach((P, k) => kids.push(new D.Paragraph({ pageBreakBefore: n > 1 && k === 0, spacing: { after: 140 }, children: [new D.TextRun({ text: P.text, bold: P.head, size: Math.round(clamp(P.fh, 8, 40) * 2) })] })));
    }
  } finally { pdf.destroy(); }
  if (!any) throw new Error('This PDF has no selectable text, so there is nothing to put into Word. It looks like a scan or a photo.');
  return D.Packer.toBlob(new D.Document({ creator: 'Docsmith', sections: [{ children: kids }] }));
}
async function exportWord(name) {
  endEdit();
  try { const blob = await busy('Converting to Word', async step => pdfToDocx(await buildPdf(ED.doc, null, null), step)); return saveFile(name + '.docx', blob); }
  catch (e) { await dialog({ title: 'Could not convert to Word', body: e.message, cancel: null }); }
}
async function exportLocked(name) {
  endEdit(); const pw = await dialog({ title: 'Choose a password', body: 'Anyone opening the file will need it. Keep it safe: it cannot be recovered.', input: '', ok: 'Protect and save' });
  if (!pw) return; if (pw.length < 4) return toast('Use at least 4 characters');
  const bytes = await busy('Locking your PDF', async s => { const d = await PDFLib.PDFDocument.load(await buildPdf(ED.doc, null, s)); d.encrypt({ userPassword: pw, ownerPassword: pw, permissions: { printing: 'highResolution', modifying: false, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: false } }); return d.save(); });
  return saveFile(name + ' protected.pdf', new Blob([bytes]));
}
function exportSheet(focus) {
  let level = 'medium';
  const name = h('input', { type: 'text', value: ED.doc.name, 'aria-label': 'File name' });
  const nm = () => safeName(name.value || ED.doc.name);
  const opt = (icn, title, sub, on) => h('button', { class: 'opt', onclick: async () => { closeSheet(); await sleep(60); try { await on(); } catch (e) { dialog({ title: 'Export failed', body: (e && e.message) || 'Something went wrong while exporting.', cancel: null }); } } }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, title), h('small', {}, sub)));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Compression strength' }, ...[['small', 'Smallest'], ['medium', 'Balanced'], ['high', 'Sharper']].map(([k, t]) => h('button', { 'aria-pressed': String(k === level), onclick: e => { level = k; $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, t)));
  const small = h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px', padding: '10px' } }, opt('compress', 'Smaller PDF', 'Best for scans and photos. Text becomes part of the picture.', () => exportSmall(nm(), level)), seg);
  openSheet('Export', [h('label', { class: 'f' }, 'File name', name),
    opt('file', 'PDF', 'Full quality, with everything you added', () => exportPdf(nm())), small,
    opt('lock', 'Password-protected PDF', 'Asks for a password every time it is opened', () => exportLocked(nm())),
    opt('word', 'Word document', 'Text and headings. Layout is simplified.', () => exportWord(nm())),
    opt('ppt', 'PowerPoint', 'Each page becomes a slide', () => exportPpt(nm())),
    opt('table', 'Excel', 'Tables and lists as rows and columns', () => exportXlsx(nm())),
    opt('jpg', 'JPG pictures', 'One picture per page', () => exportImages(nm(), 'image/jpeg')),
    opt('image', 'PNG pictures', 'Sharper, larger files', () => exportImages(nm(), 'image/png'))]);
  if (focus === 'small') setTimeout(() => small.scrollIntoView({ block: 'center', behavior: 'smooth' }), 450);
}

/* ---------- small sheets ---------- */
function colorSheet(title, colors, cur, on) {
  const custom = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(cur) ? cur : '#000000', 'aria-label': 'Custom colour', style: { width: '44px', height: '44px', border: 0, background: 'none', padding: 0 }, onchange: e => { on(e.target.value); closeSheet(); } });
  openSheet(title, h('div', { class: 'sws' }, ...colors.map(c => h('button', { style: { background: c }, 'aria-label': 'Colour ' + c, 'aria-pressed': String(c.toLowerCase() === String(cur).toLowerCase()), onclick: () => { on(c); closeSheet(); } })), custom));
}
function fontSheet(a, on) {
  const kids = []; let g = '';
  for (const f of FONTS) { if (f.group !== g) { g = f.group; kids.push(h('div', { class: 'fgroup' }, g)); }
    kids.push(h('button', { class: 'fontrow', 'aria-pressed': String(f.id === a.font), style: { fontFamily: `'${f.name}'` }, onclick: () => { on(f.id); closeSheet(); } }, f.name, h('small', { style: { font: "400 .7rem 'Schibsted Grotesk'", color: 'var(--mute)' } }, f.ar ? 'Arabic + Latin' : f.bold ? 'Regular, Bold' : 'Regular'))); }
  openSheet(`Font · ${FONTS.length} to choose from`, kids, { full: true });
}
function toggleRow(title, sub, val, on) {
  const t = h('button', { class: 'tg', role: 'switch', 'aria-checked': String(!!val), 'aria-label': title, onclick: () => { const v = t.getAttribute('aria-checked') !== 'true'; t.setAttribute('aria-checked', String(v)); on(v); } });
  return h('div', { class: 'opt' }, h('span', { class: 'grow' }, h('b', {}, title), sub && h('small', {}, sub)), t);
}

/* ---------- signatures ---------- */
function trimCanvas(c) {
  const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return null; const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width, x1 + p); y1 = Math.min(c.height, y1 + p);
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o.toDataURL('image/png');
}
async function signSheet() {
  let sigs = (await DB.get('kv', 'sigs')) || []; let ink = '#14171F', dirty = false;
  const useSig = async url => { closeSheet(); await placeImage(url, 'Signature', 170); };
  const list = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } });
  const drawList = () => { list.innerHTML = ''; if (!sigs.length) list.append(h('p', { style: { color: 'var(--mute)', fontSize: '.85rem' } }, 'Nothing saved yet. Draw, type or photograph your signature below and it stays on this device.'));
    sigs.forEach((u, n) => list.append(h('div', { style: { position: 'relative', flex: '1', minWidth: '130px' } }, h('button', { class: 'sig', style: { width: '100%', backgroundImage: `url(${u})` }, 'aria-label': 'Use saved signature ' + (n + 1), onclick: () => useSig(u) }),
      h('button', { class: 'ibtn', style: { position: 'absolute', right: '-6px', top: '-8px', width: '32px', height: '32px', borderRadius: '50%', background: 'var(--sf2)' }, 'aria-label': 'Delete saved signature ' + (n + 1), html: ic('close'), onclick: async () => { if (!await confirmDel('Delete this signature?', 'It will be removed from this device.')) return; sigs.splice(n, 1); await DB.put('kv', sigs, 'sigs'); signSheet(); } })))); };
  drawList();
  const pad = h('canvas', { id: 'pad', 'aria-label': 'Draw your signature here' });
  const saveSig = async (url, keep) => { if (keep) { sigs.unshift(url); sigs = sigs.slice(0, 6); await DB.put('kv', sigs, 'sigs'); } await useSig(url); };
  const take = keep => { if (!dirty) return toast('Draw your signature first'); const u = trimCanvas(pad); if (u) saveSig(u, keep); };
  const typed = h('input', { type: 'text', placeholder: 'Type your name', 'aria-label': 'Type your name' });
  const typeIt = async font => { const t = typed.value.trim(); if (!t) return toast('Type your name first'); await document.fonts.load(`600 80px '${font}'`, t);
    const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `600 80px '${font}'`; c.width = Math.ceil(g.measureText(t).width) + 40; c.height = 150; const g2 = c.getContext('2d'); g2.font = `600 80px '${font}'`; g2.fillStyle = ink; g2.textBaseline = 'middle'; g2.fillText(t, 20, 75); const u = trimCanvas(c); if (u) saveSig(u, true); };
  const body = [h('b', {}, 'Saved'), list, h('b', {}, 'Draw'), pad,
    h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
      h('div', { class: 'seg', style: { flex: '1', minWidth: '150px' } }, ...[['#14171F', 'Black'], ['#1F3FBF', 'Blue']].map(([c, t], n) => h('button', { 'aria-pressed': String(!n), onclick: e => { ink = c; $$('button', e.currentTarget.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, t))),
      h('button', { class: 'btn', onclick: () => { pad.getContext('2d').clearRect(0, 0, pad.width, pad.height); dirty = false; } }, 'Clear')),
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', style: { flex: 1 }, onclick: () => take(false) }, 'Use once'), h('button', { class: 'btn pri', style: { flex: 1 }, onclick: () => take(true) }, 'Save and use')),
    h('b', {}, 'Or type it'), typed,
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', style: { flex: 1, fontFamily: "'Caveat'", fontSize: '1.3rem' }, onclick: () => typeIt('Caveat') }, 'Handwritten'), h('button', { class: 'btn', style: { flex: 1, fontFamily: "'Dancing Script'", fontSize: '1.2rem' }, onclick: () => typeIt('Dancing Script') }, 'Script')),
    h('b', {}, 'Or use a photo'),
    h('button', { class: 'opt', onclick: async () => { const [f] = await pickFiles('image/*'); if (!f) return; const url = await normalizeImage(f, 1400); if (await dialog({ title: 'Remove the paper background?', body: 'Removing it leaves only the ink, so the signature sits cleanly on any page.', ok: 'Remove it', cancel: 'Keep it' })) cutoutSheet(url, u => saveSig(u, true), { title: 'Clean up the signature photo', trim: true }); else saveSig(url, true); } }, h('span', { class: 'oi', html: ic('image') }), h('span', { class: 'grow' }, h('b', {}, 'Photo of a signature or stamp'), h('small', {}, 'The paper is removed so only the ink stays')))];
  openSheet('Sign', body);
  await sleep(30); const r = pad.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1); pad.width = Math.round(r.width * dpr); pad.height = Math.round(r.height * dpr);
  const g = pad.getContext('2d'); g.lineCap = g.lineJoin = 'round';
  pad.addEventListener('pointerdown', e => { e.preventDefault(); const q = ev => { const b = pad.getBoundingClientRect(); return [(ev.clientX - b.left) * pad.width / b.width, (ev.clientY - b.top) * pad.height / b.height]; };
    let l = q(e), m = l; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 2.6 * dpr; g.beginPath(); g.arc(l[0], l[1], 1.3 * dpr, 0, 7); g.fill(); dirty = true;
    gesture(ev => { const p = q(ev), mid = [(l[0] + p[0]) / 2, (l[1] + p[1]) / 2]; g.beginPath(); g.moveTo(m[0], m[1]); g.quadraticCurveTo(l[0], l[1], mid[0], mid[1]); g.stroke(); l = p; m = mid; }, () => {}); });
}

/* ---------- background removal (colour based) ---------- */
function removeBg(src, seeds, tol, everywhere) {
  const W = src.width, H = src.height, out = new ImageData(new Uint8ClampedArray(src.data), W, H), d = out.data, gone = new Uint8Array(W * H), t2 = tol * tol * 3;
  const near = (o, c) => { const r = d[o] - c[0], g = d[o + 1] - c[1], b = d[o + 2] - c[2]; return r * r + g * g + b * b <= t2; };
  if (everywhere) { for (let i = 0; i < W * H; i++) for (const s of seeds) if (near(i * 4, s.c)) { gone[i] = 1; break; } }
  else {
    const stack = new Int32Array(W * H);
    for (const s of seeds) {
      let n = 0; const push = i => { if (!gone[i] && near(i * 4, s.c)) { gone[i] = 1; stack[n++] = i; } };
      if (s.edge) { for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); } } else push(s.y * W + s.x);
      while (n) { const i = stack[--n], x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W); }
    }
  }
  const soft = tol * 1.7, s2 = soft * soft * 3;
  for (let i = 0; i < W * H; i++) {
    if (gone[i]) { d[i * 4 + 3] = 0; continue; }
    const x = i % W; if (!((x > 0 && gone[i - 1]) || (x < W - 1 && gone[i + 1]) || (i >= W && gone[i - W]) || (i < W * (H - 1) && gone[i + W]))) continue;
    let best = 1e9; for (const s of seeds) { const o = i * 4, r = d[o] - s.c[0], g = d[o + 1] - s.c[1], b = d[o + 2] - s.c[2]; best = Math.min(best, r * r + g * g + b * b); }
    if (best < s2) d[i * 4 + 3] = Math.round(d[i * 4 + 3] * clamp((Math.sqrt(best / 3) - tol) / (soft - tol), .15, 1));
  }
  return out;
}
async function cutoutSheet(url, onDone, o = {}) {
  const im = await loadImage(url), k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight));
  const c = h('canvas', { class: 'chk', style: { maxWidth: '100%', maxHeight: '46dvh', borderRadius: '14px', touchAction: 'manipulation', display: 'block', margin: '0 auto' }, 'aria-label': 'Preview. Tap a colour in the picture to remove it.', tabindex: '0' });
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
  const src = g.getImageData(0, 0, c.width, c.height), px = (x, y) => { const q = (y * c.width + x) * 4; return [src.data[q], src.data[q + 1], src.data[q + 2]]; };
  const corners = [px(1, 1), px(c.width - 2, 1), px(1, c.height - 2), px(c.width - 2, c.height - 2)], avg = [0, 1, 2].map(j => Math.round(corners.reduce((s, q) => s + q[j], 0) / 4));
  let seeds = [{ edge: true, c: avg }], tol = 38, everywhere = !!o.trim, raf = 0;
  const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => g.putImageData(removeBg(src, seeds, tol, everywhere), 0, 0)); };
  c.addEventListener('click', e => { const b = c.getBoundingClientRect(), x = clamp(Math.round((e.clientX - b.left) * c.width / b.width), 0, c.width - 1), y = clamp(Math.round((e.clientY - b.top) * c.height / b.height), 0, c.height - 1); seeds.push({ x, y, c: px(x, y) }); run(); });
  const range = h('input', { type: 'range', min: 4, max: 130, value: tol, 'aria-label': 'Strength', oninput: e => { tol = +e.target.value; run(); } });
  const finish = () => { let out = c.toDataURL('image/png'); if (o.trim) out = trimCanvas(c) || out; closeSheet(); onDone(out); };
  openSheet(o.title || 'Remove background', [c,
    h('p', { style: { fontSize: '.82rem', color: 'var(--mute)' } }, 'Works on plain backgrounds such as paper, a wall or a studio backdrop. Tap any leftover colour in the picture to remove it too.'),
    h('label', { class: 'f' }, 'Strength', range),
    toggleRow('Remove this colour everywhere', 'Also clears the colour inside letters and gaps', everywhere, v => { everywhere = v; run(); }),
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', style: { flex: 1 }, onclick: () => { seeds = [{ edge: true, c: avg }]; run(); } }, 'Reset'), h('button', { class: 'btn pri', style: { flex: 2 }, onclick: finish }, o.done || 'Use this'))]);
  run();
}

/* ---------- pages organiser ---------- */
async function pagesSheet() {
  const doc = ED.doc, sel = new Set(); const grid = h('div', { class: 'thumbs', role: 'list' }); let dragged = false;
  const cache = new Map(), key = p => p.s + ':' + p.i;
  const draw = () => {
    grid.innerHTML = '';
    doc.pages.forEach((p, k) => {
      const ph = h('div', { class: 'ph' }), t = h('div', { class: 'th' + (sel.has(k) ? ' on' : ''), 'data-k': k, role: 'listitem', tabindex: '0', 'aria-label': `Page ${k + 1}${sel.has(k) ? ', selected' : ''}` }, ph, h('span', {}, String(k + 1)));
      t.insertAdjacentHTML('beforeend', '<svg class="tick ck" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.4 3.4L17 9"/></svg>');
      if (p.s < 0) ph.append(h('div', { class: 'blank', style: { transform: `rotate(${p.rot}deg)` } }));
      else { const put = c => { const cc = h('canvas'); cc.width = c.width; cc.height = c.height; cc.getContext('2d').drawImage(c, 0, 0); cc.style.rotate = p.rot + 'deg'; ph.append(cc); };
        if (cache.has(key(p))) put(cache.get(key(p))); else rasterBase(doc, p, 150 / Math.max(p.w, p.h)).then(c => { cache.set(key(p), c); if (ph.isConnected) put(c); }).catch(() => {}); }
      grid.append(t);
    });
    count.textContent = sel.size ? `${sel.size} selected` : `${doc.pages.length} page${doc.pages.length === 1 ? '' : 's'} · hold and drag to reorder`;
  };
  const toggle = k => { sel.has(k) ? sel.delete(k) : sel.add(k); const t = grid.children[k]; t.classList.toggle('on', sel.has(k)); t.setAttribute('aria-label', `Page ${k + 1}${sel.has(k) ? ', selected' : ''}`); count.textContent = sel.size ? `${sel.size} selected` : `${doc.pages.length} pages · hold and drag to reorder`; };
  grid.addEventListener('click', e => { const t = e.target.closest('.th'); if (!t || dragged) return; toggle(+t.dataset.k); });
  grid.addEventListener('keydown', e => { const t = e.target.closest('.th'); if (!t) return; const k = +t.dataset.k;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(k); }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.altKey) { const to = k + (e.key === 'ArrowLeft' ? -1 : 1); if (to < 0 || to >= doc.pages.length) return; e.preventDefault(); snapshot(); const [m] = doc.pages.splice(k, 1); doc.pages.splice(to, 0, m); sel.clear(); draw(); changed(); grid.children[to].focus(); } });
  // hold-and-drag reorder with lift
  let drag = null; grid.addEventListener('touchmove', e => { if (drag && drag.on) e.preventDefault(); }, { passive: false });
  grid.addEventListener('contextmenu', e => e.preventDefault());
  grid.addEventListener('pointerdown', e => {
    const t = e.target.closest('.th'); if (!t || e.button > 0) return; const x0 = e.clientX, y0 = e.clientY; dragged = false;
    const st = drag = { on: false, t }; const r0 = t.getBoundingClientRect(), ox = x0 - r0.left, oy = y0 - r0.top;
    const timer = setTimeout(() => { st.on = true; t.classList.add('drag'); t.style.pointerEvents = 'none'; if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {} }, e.pointerType === 'mouse' ? 140 : 280);
    const mv = ev => {
      if (!st.on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 9) end(); return; }
      ev.preventDefault(); dragged = true; t.style.transform = ''; const r = t.getBoundingClientRect(); t.style.transform = `translate(${ev.clientX - ox - r.left}px,${ev.clientY - oy - r.top}px)`;
      const over = document.elementFromPoint(ev.clientX, ev.clientY), tg = over && over.closest('.th');
      if (tg && tg !== t && tg.parentNode === grid && !tg._busy) {
        const sibs = [...grid.children].filter(n => n !== t), before = new Map(sibs.map(n => [n, n.getBoundingClientRect()]));
        const kids = [...grid.children]; grid.insertBefore(t, kids.indexOf(t) < kids.indexOf(tg) ? tg.nextSibling : tg);
        t.style.transform = ''; const r2 = t.getBoundingClientRect(); t.style.transform = `translate(${ev.clientX - ox - r2.left}px,${ev.clientY - oy - r2.top}px)`;
        for (const n of sibs) { const a = before.get(n), b = n.getBoundingClientRect(); if (a.left === b.left && a.top === b.top) continue; n._busy = 1; n.style.transition = 'none'; n.style.transform = `translate(${a.left - b.left}px,${a.top - b.top}px)`; requestAnimationFrame(() => { n.style.transition = ''; n.style.transform = ''; setTimeout(() => { n._busy = 0; }, 260); }); }
      }
    };
    const end = () => {
      clearTimeout(timer); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); drag = null;
      if (!st.on) return; t.classList.remove('drag'); t.style.pointerEvents = ''; t.style.transform = '';
      const order = [...grid.children].map(n => +n.dataset.k);
      if (order.some((k, n) => k !== n)) { snapshot(); doc.pages = order.map(k => doc.pages[k]); sel.clear(); changed(); draw(); toast('Pages reordered', { check: true, action: () => { undo(); draw(); } }); }
      setTimeout(() => { dragged = false; }, 60);
    };
    window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  });
  const need = () => { if (sel.size) return true; toast('Tap pages to select them first'); return false; };
  const picked = () => [...sel].sort((a, b) => a - b);
  const act = (icn, text, on) => h('button', { class: 'btn', onclick: on, html: ic(icn) + `<span>${text}</span>` });
  const count = h('small', { style: { color: 'var(--mute)', fontSize: '.78rem', padding: '0 4px 6px', display: 'block' } });
  const foot = h('div', { class: 'pbar', role: 'toolbar', 'aria-label': 'Page actions' },
    act('check', 'All', () => { if (sel.size === doc.pages.length) sel.clear(); else doc.pages.forEach((_, k) => sel.add(k)); draw(); }),
    act('rotate', 'Rotate', () => { if (!need()) return; snapshot(); picked().forEach(k => { doc.pages[k].rot = (doc.pages[k].rot + 90) % 360; }); changed(); draw(); }),
    act('dup', 'Duplicate', () => { if (!need()) return; snapshot(); picked().reverse().forEach(k => { const c = JSON.parse(JSON.stringify(doc.pages[k])); c.annots.forEach(a => { a.id = uid(); }); doc.pages.splice(k + 1, 0, c); }); sel.clear(); changed(); draw(); }),
    act('trash', 'Delete', async () => { if (!need()) return; if (sel.size >= doc.pages.length) return toast('A file needs at least one page');
      if (!await confirmDel(`Delete ${sel.size} page${sel.size === 1 ? '' : 's'}?`, 'You can bring them back with Undo while this file is open.')) return;
      snapshot(); const gone = new Set(sel); doc.pages = doc.pages.filter((_, k) => !gone.has(k)); sel.clear(); changed(); draw(); toast('Pages deleted', { action: () => { undo(); draw(); } }); }),
    act('split', 'Extract', async () => { if (!need()) return; await exportPdf(`${doc.name} pages ${picked().map(k => k + 1).join('-').slice(0, 30)}`, picked()); }),
    act('pages', 'Split all', async () => { if (doc.pages.length < 2) return toast('There is only one page');
      const blob = await busy('Splitting into single pages', async step => { const Z = await libZip(), zip = new Z(); for (let k = 0; k < doc.pages.length; k++) { step(`Page ${k + 1} of ${doc.pages.length}`, k / doc.pages.length); zip.file(`${doc.name} page ${String(k + 1).padStart(2, '0')}.pdf`, await buildPdf(doc, [k])); } return zip.generateAsync({ type: 'blob' }); });
      saveFile(`${doc.name} split pages.zip`, blob); }),
    act('blank', 'Blank', () => { snapshot(); const ref = doc.pages[sel.size ? Math.max(...sel) : doc.pages.length - 1]; const sw = ref.rot % 180; doc.pages.splice((sel.size ? Math.max(...sel) : doc.pages.length - 1) + 1, 0, { s: -1, i: 0, rot: 0, w: sw ? ref.h : ref.w, h: sw ? ref.w : ref.h, annots: [] }); sel.clear(); changed(); draw(); }),
    act('plus', 'Add file', async () => { const files = await pickFiles(ACCEPT_ALL, true); if (!files.length) return;
      try { await busy('Adding pages', async step => { snapshot(); for (const f of files) { step(f.name); doc.pages.push(...await addSource(doc, new Uint8Array(await fileToPdf(f, step)))); } }); changed(); draw(); toast('Pages added', { check: true }); grid.lastChild.scrollIntoView({ behavior: 'smooth' }); }
      catch (e) { dialog({ title: 'That file could not be added', body: e.message, cancel: null }); } }));
  openSheet('Pages', [count, grid], { full: true, foot, onClose: () => { if (ED.doc) { buildViewer(); setName(); } } });
  draw();
}

/* ---------- reading text out of scans (runs on the device, no account or fee) ---------- */
let ocrW = null, ocrLang = '';
function idbKV(mode, fn) {   // the text reader looks for its language files in this browser store
  return new Promise((res, rej) => { const r = indexedDB.open('keyval-store'); r.onupgradeneeded = () => r.result.createObjectStore('keyval'); r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction('keyval', mode), q = fn(tx.objectStore('keyval')); tx.oncomplete = () => { r.result.close(); res(q.result); }; tx.onerror = () => rej(tx.error); }; });
}
async function ensureLang(l) {
  const key = `./${l}.traineddata`; if (await idbKV('readonly', s => s.count(key))) return;
  await loadLib(`tess/${l}.data.js`); const b64 = window.__tessData[l], bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  await idbKV('readwrite', s => s.put(u, key)); window.__tessData[l] = '';
}
async function getOcr(lang, log) {
  await loadLib('tess/tesseract.min.js'); for (const l of lang.split('+')) await ensureLang(l); if (ocrW && ocrLang !== lang) { try { await ocrW.terminate(); } catch (e) {} ocrW = null; }
  const u = f => new URL('lib/tess/' + f, location.href).href; getOcr.log = log;
  if (!ocrW) { ocrW = await Tesseract.createWorker(lang.split('+'), 1, { workerPath: u('worker.min.js'), corePath: u(''), langPath: u('').replace(/\/$/, ''), gzip: true, workerBlobURL: false, logger: m => getOcr.log && getOcr.log(m) }); ocrLang = lang; }
  return ocrW;
}
async function ocrPages(idxs, lang, step) {
  const doc = ED.doc, out = []; step('Getting the reader ready', .02);
  const w = await getOcr(lang, m => { if (m.status === 'recognizing text' && ocrPages.cur) step(ocrPages.cur, (ocrPages.n + m.progress) / idxs.length); });
  for (let n = 0; n < idxs.length; n++) {
    const p = doc.pages[idxs[n]]; ocrPages.cur = `Reading page ${n + 1} of ${idxs.length}`; ocrPages.n = n; step(ocrPages.cur, n / idxs.length);
    const k = Math.min(2.6, 2600 / Math.max(p.w, p.h)), c = await rasterBase(doc, p, k); const { data } = await w.recognize(c, {}, { blocks: true, text: true });
    const words = []; for (const b of data.blocks || []) for (const pa of b.paragraphs || []) for (const l of pa.lines || []) for (const wd of l.words || []) if (wd.confidence > 35 && wd.text.trim()) words.push({ t: wd.text, x: wd.bbox.x0 / k, y: wd.bbox.y0 / k, w: (wd.bbox.x1 - wd.bbox.x0) / k, h: (l.bbox.y1 - l.bbox.y0) / k });
    const had = p.s >= 0 ? (await pdfTextLines(await doc.sources[p.s].pdf.getPage(p.i + 1))).length : 0;
    if (had < 3) { p.ocr = words; p._t = null; } out.push((data.text || '').trim()); c.width = c.height = 1;
  }
  ocrPages.cur = null; persistSoon(); return out;
}
function textSheet(title, text, note) {
  const ta = h('textarea', { class: 'ocrtext', 'aria-label': 'Text found' }); ta.value = text;
  const copy = async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied', { check: true }); } catch (e) { ta.focus(); ta.select(); toast('Press and hold the text, then choose Copy'); } };
  openSheet(title, [note && h('p', { style: { fontSize: '.82rem', color: 'var(--mute)' } }, note), ta,
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn pri', style: { flex: 1 }, onclick: copy, html: ic('copy') + '<span>Copy all</span>' }), h('button', { class: 'btn', style: { flex: 1 }, onclick: () => saveFile(safeName(ED.doc ? ED.doc.name : 'Text') + ' text.txt', new Blob([ta.value])) }, 'Save as .txt'))], { full: true });
}
function ocrSheet() {
  let all = false, ar = false;
  const seg = h('div', { class: 'seg' }, ...[[false, `This page (${ED.cur + 1})`], [true, `All ${ED.doc.pages.length} pages`]].map(([v, t]) => h('button', { 'aria-pressed': String(v === all), onclick: e => { all = v; $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, t)));
  openSheet('Scan text (OCR)', [h('p', { style: { fontSize: '.85rem', color: 'var(--mute)' } }, 'Reads the words in scanned or photographed pages. It runs on this device, so nothing is uploaded and there is nothing to pay.'), seg,
    toggleRow('Also read Arabic', 'Slower. English is always on.', false, v => { ar = v; }),
    h('button', { class: 'btn pri wide', onclick: async () => { closeSheet(); const idxs = all ? ED.doc.pages.map((_, i) => i) : [ED.cur];
      try { const texts = await busy('Scanning text', s => ocrPages(idxs, ar ? 'eng+ara' : 'eng', s)); const joined = texts.map((t, n) => (idxs.length > 1 ? `— Page ${idxs[n] + 1} —\n` : '') + t).join('\n\n').trim();
        if (!joined) return dialog({ title: 'No text found', body: 'The page may be blank or too blurry to read.', cancel: null });
        textSheet('Text found', joined, 'The scan is now searchable: Find text works, and exported PDF and Word files include these words.'); }
      catch (e) { dialog({ title: 'Scanning did not work here', body: 'The text reader could not start in this view. Try again, or open the app in a browser.', cancel: null }); } } }, 'Start scanning')]);
}
async function copyTextSheet() {
  const p = ED.doc.pages[ED.cur]; let t = '';
  if (p.s >= 0) t = (await pdfTextLines(await ED.doc.sources[p.s].pdf.getPage(p.i + 1))).map(l => l.text).join('\n');
  if (!t.trim() && p.ocr) t = p.ocr.map(w => w.t).join(' ');
  if (!t.trim()) return dialog({ title: 'No text on this page', body: 'This looks like a scan or a photo. Use Scan text (OCR) to read it.', ok: 'Scan text' }).then(v => v && ocrSheet());
  textSheet(`Text on page ${ED.cur + 1}`, t);
}

/* ---------- more tools inside the editor ---------- */
function moreSheet() {
  const o = (icn, t, s, on) => h('button', { class: 'opt', onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, s)));
  const list = [o('scan', 'Scan text (OCR)', 'Read words from scans and photos', ocrSheet), o('copy', 'Copy text', 'Take the words from this page', copyTextSheet), o('find', 'Find text', 'Search the words in this file', findSheet), o('water', 'Watermark', ED.doc.wm ? 'On: ' + ED.doc.wm.text : 'Stamp every page', wmSheet), o('num', 'Page numbers', ED.doc.pn ? 'On' : 'Number every page', pnSheet)];
  if ('speechSynthesis' in window) list.push(o('speak', 'Read this page aloud', 'Listen instead of reading', readAloud));
  list.push(toggleRow('Night reading', 'Dims white pages. Exports are not changed.', SET.night, v => { SET.night = v; saveSettings(); $('#viewer').classList.toggle('night', v); }),
    o('compress', 'Make the file smaller', 'Compress and save', () => exportSheet('small')),
    o('trash', 'Move to recycle bin', 'Close this file and bin it', async () => { if (!await confirmDel('Move this file to the recycle bin?', `"${ED.doc.name}" can be restored for 30 days.`, 'Move to bin')) return; const id = ED.doc.id; await closeEditor(); await binFile(id, true); }));
  openSheet('More tools', list);
}
async function findSheet() {
  const doc = ED.doc, res = h('div', { class: 'list' }), inp = h('input', { type: 'search', placeholder: 'Word or phrase', 'aria-label': 'Find text', autofocus: true });
  const go = async () => { const q = inp.value.trim().toLowerCase(); res.innerHTML = ''; if (q.length < 2) return; let n = 0;
    for (let k = 0; k < doc.pages.length && n < 60; k++) { const p = doc.pages[k]; let txt = p.annots.filter(a => a.type === 'text').map(a => a.text).join(' ');
      if (p.ocr && p.ocr.length) txt += ' ' + p.ocr.map(w => w.t).join(' ');
      if (p.s >= 0) { p._t = p._t || (await pdfTextLines(await doc.sources[p.s].pdf.getPage(p.i + 1))).map(l => l.text).join(' '); txt += ' ' + p._t; }
      let at = txt.toLowerCase().indexOf(q); while (at >= 0 && n < 60) { n++; const from = Math.max(0, at - 30);
        res.append(h('button', { class: 'opt', onclick: () => { closeSheet(); ED.els[k].outer.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); } }, h('span', { class: 'oi' }, String(k + 1)), h('span', { class: 'grow' }, h('b', {}, 'Page ' + (k + 1)), h('small', {}, '…' + txt.slice(from, at + q.length + 40) + '…'))));
        at = txt.toLowerCase().indexOf(q, at + q.length); } }
    if (!n) res.append(h('div', { class: 'empty' }, 'No matches. Scanned pages have no searchable text.')); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  openSheet('Find text', [h('div', { style: { display: 'flex', gap: '8px' } }, inp, h('button', { class: 'btn pri', onclick: go }, 'Find')), res]);
}
function wmSheet() {
  const w = ED.doc.wm ? { ...ED.doc.wm } : { text: '', size: 54, op: .16, color: '#14171F' };
  const text = h('input', { type: 'text', value: w.text, placeholder: 'For example DRAFT or your name', 'aria-label': 'Watermark text' });
  const size = h('input', { type: 'range', min: 18, max: 110, value: w.size, 'aria-label': 'Size' }), op = h('input', { type: 'range', min: 5, max: 60, value: Math.round(w.op * 100), 'aria-label': 'Strength' });
  const sw = h('div', { class: 'sws' }, ...['#14171F', '#C62B2B', '#1F4FFF', '#16794C'].map(c => h('button', { style: { background: c }, 'aria-label': 'Colour ' + c, 'aria-pressed': String(c === w.color), onclick: e => { w.color = c; $$('button', sw).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } })));
  const apply = v => { snapshot(); ED.doc.wm = v; ED.els.forEach((_, i) => drawDeco(i)); changed(); closeSheet(); toast(v ? 'Watermark added to every page' : 'Watermark removed', { check: true }); };
  openSheet('Watermark', [h('label', { class: 'f' }, 'Text', text), h('label', { class: 'f' }, 'Size', size), h('label', { class: 'f' }, 'Strength', op), sw,
    h('div', { style: { display: 'flex', gap: '8px' } }, ED.doc.wm && h('button', { class: 'btn', style: { flex: 1 }, onclick: () => apply(null) }, 'Remove'), h('button', { class: 'btn pri', style: { flex: 2 }, onclick: () => { const t = text.value.trim(); if (!t) return toast('Type the watermark text first'); apply({ text: t, size: +size.value, op: +op.value / 100, color: w.color }); } }, 'Apply'))]);
}
function pnSheet() {
  const p = ED.doc.pn ? { ...ED.doc.pn } : { pos: 'bc', start: 1 };
  const seg = h('div', { class: 'seg' }, ...[['bc', 'Bottom centre'], ['br', 'Bottom right']].map(([k, t]) => h('button', { 'aria-pressed': String(k === p.pos), onclick: e => { p.pos = k; $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, t)));
  const start = h('input', { type: 'number', min: 1, value: p.start, 'aria-label': 'First number' });
  const apply = v => { snapshot(); ED.doc.pn = v; ED.els.forEach((_, i) => drawDeco(i)); changed(); closeSheet(); toast(v ? 'Page numbers added' : 'Page numbers removed', { check: true }); };
  openSheet('Page numbers', [seg, h('label', { class: 'f' }, 'Start counting from', start),
    h('div', { style: { display: 'flex', gap: '8px' } }, ED.doc.pn && h('button', { class: 'btn', style: { flex: 1 }, onclick: () => apply(null) }, 'Remove'), h('button', { class: 'btn pri', style: { flex: 2 }, onclick: () => apply({ pos: p.pos, start: Math.max(1, parseInt(start.value) || 1) }) }, 'Apply'))]);
}
async function readAloud() {
  closeSheet(); const S = window.speechSynthesis; if (S.speaking) { S.cancel(); return toast('Stopped reading'); }
  const p = ED.doc.pages[ED.cur]; let txt = p.annots.filter(a => a.type === 'text').map(a => a.text).join('. ');
  if (p.s >= 0) txt = (await pdfTextLines(await ED.doc.sources[p.s].pdf.getPage(p.i + 1))).map(l => l.text).join(' ') + ' ' + txt;
  if (!txt.trim()) return toast('This page has no readable text');
  try { S.speak(new SpeechSynthesisUtterance(txt.slice(0, 6000))); toast(`Reading page ${ED.cur + 1}`, { action: () => S.cancel(), label: 'Stop', ms: 8000 }); } catch (e) { toast('Reading aloud is not available here'); }
}

/* ---------- home ---------- */
const PDFONLY = '.pdf,application/pdf';
const TOOLS = [
  { id: 'edit', cat: 'edit', ic: 'text', name: 'Edit', sub: 'Add or rewrite text and images', t: '#7A5CFF', run: () => openFlow() },
  { id: 'sign', cat: 'edit', ic: 'sign', name: 'Sign', sub: 'Draw, type or photograph a signature', t: '#FF7A3D', run: () => openFlow(signSheet) },
  { id: 'annotate', cat: 'edit', ic: 'pen', name: 'Annotate', sub: 'Pen, arrows, shapes, notes, stamps', t: '#F0508A', run: () => openFlow(() => setTool('pen')) },
  { id: 'highlight', cat: 'edit', ic: 'hl', name: 'Highlight', sub: 'Mark the important lines', t: '#E6A700', run: () => openFlow(() => setTool('hl')) },
  { id: 'watermark', cat: 'edit', ic: 'water', name: 'Watermark', sub: 'Stamp text across every page', t: '#9A7B4F', run: () => openFlow(wmSheet) },
  { id: 'numbers', cat: 'edit', ic: 'num', name: 'Page numbers', sub: 'Number every page', t: '#5E6AD2', run: () => openFlow(pnSheet) },
  { id: 'stamps', cat: 'edit', ic: 'stamp', name: 'Stamps', sub: 'Approved, Paid, Draft and your own', t: '#1FA868', run: () => openFlow(stampSheet) },
  { id: 'merge', cat: 'pages', ic: 'merge', name: 'Merge', sub: 'Join several files into one PDF', t: '#1FA868', run: () => openFlow(null, ACCEPT_ALL, true) },
  { id: 'split', cat: 'pages', ic: 'split', name: 'Split', sub: 'Extract, reorder or delete pages', t: '#E6A700', run: () => openFlow(pagesSheet) },
  { id: 'organise', cat: 'pages', ic: 'pages', name: 'Organise', sub: 'Reorder, rotate, duplicate pages', t: '#2F7BFF', run: () => openFlow(pagesSheet) },
  { id: 'compress', cat: 'pages', ic: 'compress', name: 'Compress', sub: 'Make a PDF smaller', t: '#F0508A', run: () => openFlow(() => exportSheet('small'), PDFONLY) },
  { id: 'blank', cat: 'pages', ic: 'blank', name: 'New blank', sub: 'Start from an empty page', t: '#9A7B4F', run: async () => { const d = await PDFLib.PDFDocument.create(); d.addPage([595, 842]); openEditor(await newDoc('Untitled', [await d.save()])); } },
  { id: 'convert', cat: 'convert', ic: 'convert', name: 'Convert', sub: 'To and from PDF, Word, JPG, PNG', t: '#2F7BFF', run: () => convertSheet() },
  { id: 'img2pdf', cat: 'convert', ic: 'image', name: 'Photos to PDF', sub: 'Turn pictures into one PDF', t: '#1FA868', run: () => openFlow(null, 'image/*', true) },
  { id: 'pdf2word', cat: 'convert', ic: 'word', name: 'PDF to Word', sub: 'Get the text as a .docx', t: '#2F7BFF', run: () => quickConvert('word') },
  { id: 'pdf2jpg', cat: 'convert', ic: 'jpg', name: 'PDF to JPG', sub: 'One picture per page', t: '#FF7A3D', run: () => quickConvert('image/jpeg') },
  { id: 'ocr', cat: 'read', ic: 'scan', name: 'Scan text', sub: 'Read words from scans and photos', t: '#18A5B5', run: () => openFlow(ocrSheet) },
  { id: 'copytext', cat: 'read', ic: 'copy', name: 'Copy text', sub: 'Take the words out of a page', t: '#5E6AD2', run: () => openFlow(copyTextSheet) },
  { id: 'find', cat: 'read', ic: 'find', name: 'Find text', sub: 'Search inside a file', t: '#18A5B5', run: () => openFlow(findSheet) },
  { id: 'cutout', cat: 'read', ic: 'cut', name: 'Cut out', sub: 'Remove a plain background', t: '#18A5B5', run: cutoutTool },
  { id: 'protect', cat: 'protect', ic: 'lock', name: 'Password', sub: 'Lock a PDF with a password', t: '#444B5A', run: () => openFlow(() => exportLocked(ED.doc.name), PDFONLY) },
  { id: 'unlock', cat: 'protect', ic: 'shield', name: 'Unlock', sub: 'Open a locked PDF and save it open', t: '#1FA868', run: () => openFlow(() => toast('Unlocked. Tap Export to save a copy without the password.', { check: true, ms: 4500 }), PDFONLY) },
  { id: 'redact', cat: 'protect', ic: 'redact', name: 'Redact', sub: 'Black out details for good', t: '#444B5A', run: () => openFlow(() => setTool('redact')) },
];
const CATS = [['edit', 'Edit and sign'], ['pages', 'Pages'], ['convert', 'Convert'], ['read', 'Read and extract'], ['protect', 'Protect']];
const DEFAULT_PINS = ['edit', 'sign', 'ocr', 'merge'];
async function cutoutTool() {
  const [f] = await pickFiles('image/*'); if (!f) return;
  try { const url = await busy('Opening picture', () => normalizeImage(f, 2000)); cutoutSheet(url, async out => saveFile(safeName(baseName(f.name)) + ' cutout.png', new Blob([dataURLBytes(out)])), { done: 'Save PNG' }); }
  catch (e) { dialog({ title: 'That picture could not be opened', body: e.message, cancel: null }); }
}
async function quickConvert(kind) {
  const [f] = await pickFiles('.pdf,application/pdf'); if (!f) return; closeSheet(); const name = safeName(baseName(f.name));
  try {
    if (kind === 'word') { const blob = await busy('Converting to Word', async step => pdfToDocx(new Uint8Array(await f.arrayBuffer()), step)); return saveFile(name + '.docx', blob); }
    const ext = kind === 'image/png' ? 'png' : 'jpg';
    const r = await busy(`Converting to ${ext.toUpperCase()}`, async step => { const shots = []; await renderPdfPages(new Uint8Array(await f.arrayBuffer()), 2.2, async (c, n, N) => { step(`Page ${n} of ${N}`, n / N); shots.push(await canvasBlob(c, kind, .92)); });
      if (shots.length === 1) return { one: shots[0] }; const Z = await libZip(), zip = new Z(); shots.forEach((b, n) => zip.file(`${name} page ${String(n + 1).padStart(2, '0')}.${ext}`, b)); return { zip: await zip.generateAsync({ type: 'blob' }) }; });
    return r.one ? saveFile(`${name}.${ext}`, r.one) : saveFile(`${name} ${ext.toUpperCase()} pages.zip`, r.zip);
  } catch (e) { dialog({ title: 'Could not convert this file', body: e.message, cancel: null }); }
}
function convertSheet() {
  const o = (icn, t, s, on) => h('button', { class: 'opt', onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, s)));
  const toPdf = async accept => { const files = await pickFiles(accept, true); if (!files.length) return; closeSheet(); await openFiles(files, () => toast('Converted. Tap Export to save the PDF.', { check: true, ms: 4000 })); };
  openSheet('Convert', [h('b', {}, 'Into PDF'),
    o('word', 'Word to PDF', '.docx files', () => toPdf('.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
    o('pages', 'PowerPoint to PDF', '.pptx files', () => toPdf('.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation')),
    o('image', 'Photos to PDF', 'JPG, PNG, WebP. Pick several to combine.', () => toPdf('image/*')),
    h('b', {}, 'Out of PDF'),
    o('word', 'PDF to Word', 'Text and headings as a .docx', () => quickConvert('word')),
    o('jpg', 'PDF to JPG', 'One picture per page', () => quickConvert('image/jpeg')),
    o('image', 'PDF to PNG', 'Sharper, larger pictures', () => quickConvert('image/png'))]);
}
function searchSheet() {
  const list = h('div', { class: 'list' }), inp = h('input', { type: 'search', placeholder: 'What do you want to do?', 'aria-label': 'Search tools', autofocus: true });
  const draw = () => { const q = inp.value.trim().toLowerCase(); list.innerHTML = '';
    const hits = TOOLS.filter(t => !q || (t.name + ' ' + t.sub).toLowerCase().includes(q));
    if (!hits.length) list.append(h('div', { class: 'empty' }, 'No tool matches that yet.'));
    for (const t of hits) { const star = h('button', { class: 'ibtn star', style: { background: 'none' }, 'aria-label': `Show ${t.name} on the home screen`, 'aria-pressed': String(SET.pins.includes(t.id)), html: ic('star'), onclick: e => { e.stopPropagation(); const on = !SET.pins.includes(t.id); if (on && SET.pins.length >= 4) return toast('Favourites holds 4 tools. Unstar one first.'); SET.pins = on ? [...SET.pins, t.id] : SET.pins.filter(x => x !== t.id); star.setAttribute('aria-pressed', String(on)); saveSettings(); renderTiles(); } });
      list.append(h('div', { class: 'opt', style: { paddingRight: '2px' } }, h('button', { style: { display: 'flex', gap: '12px', alignItems: 'center', flex: 1, textAlign: 'left', minHeight: '48px' }, onclick: () => { closeSheet(); t.run(); } }, h('span', { class: 'oi', html: ic(t.ic) }), h('span', { class: 'grow' }, h('b', {}, t.name), h('small', {}, t.sub))), star)); } };
  inp.addEventListener('input', draw); openSheet('All tools', [inp, h('small', { style: { color: 'var(--mute)' } }, 'Star up to four tools to keep them in Favourites on the home screen.'), list], { full: true }); draw();
}
let curCat = 'edit';
function renderTiles() {
  const pins = (SET.pins.length ? SET.pins : DEFAULT_PINS).map(id => TOOLS.find(t => t.id === id)).filter(Boolean).slice(0, 4);
  const F = $('#feat'); F.innerHTML = '';
  pins.forEach(t => F.append(h('button', { class: 'fc', style: { '--t': t.t }, onclick: t.run }, h('span', { class: 'bd', html: ic(t.ic) }), h('span', {}, h('b', {}, t.name), h('small', {}, t.sub)))));
  const C = $('#cats'); C.innerHTML = '';
  CATS.forEach(([id, name]) => C.append(h('button', { class: 'chip', 'aria-pressed': String(id === curCat), onclick: () => { curCat = id; renderTiles(); } }, name)));
  const g = $('#tiles'); g.innerHTML = '';
  TOOLS.filter(t => t.cat === curCat).forEach((t, n) => g.append(h('button', { class: 'tile', style: { '--t': t.t, animationDelay: n * 30 + 'ms' }, onclick: t.run, html: ic(t.ic) + `<span>${t.name}</span>` })));
}
/* swipe a row: left to bin, right to pin */
function swipeable(row, inner, onLeft, onRight) {
  inner.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('.kebab')) return; const x0 = e.clientX, y0 = e.clientY; let on = false, dx = 0;
    const mv = ev => { dx = ev.clientX - x0; if (!on) { if (Math.abs(ev.clientY - y0) > 10) return end(); if (Math.abs(dx) < 10) return; on = true; inner.classList.remove('snap'); row._swiped = true; }
      inner.style.transform = `translateX(${clamp(dx, -130, 130)}px)`; };
    const end = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      if (!on) return; inner.classList.add('snap'); inner.style.transform = ''; setTimeout(() => { row._swiped = false; }, 80);
      if (dx < -84) onLeft(); else if (dx > 84) onRight(); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  });
}
function collapse(row) { row.style.height = row.offsetHeight + 'px'; row.offsetHeight; row.classList.add('leaving'); row.style.height = '0px'; row.style.marginTop = '-8px'; return sleep(calm() ? 0 : 300); }
async function binFile(id, quiet, row) {
  const m = await DB.get('meta', id); if (!m) return; m.deleted = Date.now(); await DB.put('meta', m);
  if (row) await collapse(row); renderHome();
  toast('Moved to the recycle bin', { action: async () => { m.deleted = 0; await DB.put('meta', m); renderHome(); } });
}
async function openRecent(m) {
  try { const doc = await busy('Opening', async () => loadStored(m)); await openEditor(doc); }
  catch (e) { dialog({ title: 'That file could not be opened', body: e.message, cancel: null }); }
}
async function renderHome() {
  renderTiles(); const all = (await DB.all('meta')).filter(m => m && m.id);
  const live = all.filter(m => !m.deleted).sort((a, b) => (b.pinned - a.pinned) || (b.time - a.time)), bin = all.filter(m => m.deleted).sort((a, b) => b.deleted - a.deleted);
  const RS = $('#resume'); RS.innerHTML = ''; const last = [...live].sort((a, b) => b.time - a.time)[0];
  if (last) RS.append(h('button', { class: 'resume', 'aria-label': `Continue with ${last.name}`, onclick: () => openRecent(last) }, h('span', { class: 'big', style: last.thumb ? { backgroundImage: `url(${last.thumb})` } : {} }),
    h('span', { style: { flex: 1, minWidth: 0 } }, h('span', { class: 'tagc' }, 'Continue'), h('b', {}, last.name), h('small', {}, `${ago(last.time)} · ${last.n} page${last.n === 1 ? '' : 's'}`)), h('span', { class: 'go', html: ic('next') })));
  const ST = $('#stats'); ST.innerHTML = ''; const cell = (v, l) => h('div', {}, h('b', {}, v), h('small', {}, l));
  ST.append(cell(String(live.length), live.length === 1 ? 'file' : 'files'), cell(fmtSize(live.reduce((n, m) => n + (m.size || 0), 0) || 0).replace(/^1 KB$/, '0 KB'), 'on this device'), cell(String(bin.length), 'in the bin'));
  const R = $('#recents'); R.innerHTML = '';
  if (!live.length) R.append(h('div', { class: 'empty' }, 'Files you open appear here so you can pick up where you left off.'));
  for (const m of live) {
    const inner = h('div', { class: 'row-in snap' }), row = h('div', { class: 'row' }, h('div', { class: 'act', 'aria-hidden': 'true' }, h('span', { html: ic('pin') + (m.pinned ? 'Unpin' : 'Pin') }), h('span', { class: 'del', html: 'Bin' + ic('trash') })), inner);
    const pin = async () => { m.pinned = !m.pinned; await DB.put('meta', m); renderHome(); toast(m.pinned ? 'Pinned to the top' : 'Unpinned', { check: true }); };
    const del = async () => { if (await confirmDel('Move to the recycle bin?', `"${m.name}" can be restored for 30 days.`, 'Move to bin')) binFile(m.id, false, row); };
    inner.append(h('button', { class: 'open', 'aria-label': `Open ${m.name}`, onclick: () => { if (!row._swiped) openRecent(m); } }, h('span', { class: 'thumb', style: m.thumb ? { backgroundImage: `url(${m.thumb})` } : {} }), h('span', { style: { minWidth: 0 } }, h('b', {}, m.name), h('small', {}, `${ago(m.time)} · ${m.n} page${m.n === 1 ? '' : 's'} · ${fmtSize(m.size || 0)}`))),
      m.pinned ? h('span', { class: 'pin', html: ic('pin'), 'aria-label': 'Pinned' }) : '',
      h('button', { class: 'ibtn kebab', style: { background: 'none' }, 'aria-label': `More for ${m.name}`, html: ic('more'), onclick: () => {
        const o = (icn, t, on, cls) => h('button', { class: 'opt', onclick: () => { closeSheet(); on(); } }, h('span', { class: 'oi', html: ic(icn) }), h('b', { class: 'grow', style: cls ? { color: 'var(--danger)' } : {} }, t));
        openSheet(m.name, [o('file', 'Open', () => openRecent(m)), o('pin', m.pinned ? 'Unpin' : 'Pin to the top', pin),
          o('edit', 'Rename', async () => { const n = await dialog({ title: 'Rename file', input: m.name, ok: 'Rename' }); if (n) { m.name = safeName(n); await DB.put('meta', m); renderHome(); } }),
          o('trash', 'Move to recycle bin', del, true)]); } }));
    swipeable(row, inner, del, pin); R.append(row);
  }
  const B = $('#binList'); B.innerHTML = ''; $('#btnEmpty').hidden = !bin.length;
  if (!bin.length) B.append(h('div', { class: 'empty' }, 'The bin is empty.'));
  for (const m of bin) { const left = Math.max(1, 30 - Math.floor((Date.now() - m.deleted) / 864e5));
    const row = h('div', { class: 'row' }, h('div', { class: 'row-in' }, h('span', { class: 'thumb', style: m.thumb ? { backgroundImage: `url(${m.thumb})` } : {} }), h('span', { style: { flex: 1, minWidth: 0 } }, h('b', {}, m.name), h('small', {}, `${left} day${left === 1 ? '' : 's'} left`)),
      h('button', { class: 'ibtn', 'aria-label': `Restore ${m.name}`, html: ic('restore'), style: { background: 'var(--sf2)' }, onclick: async () => { m.deleted = 0; m.time = Date.now(); await DB.put('meta', m); await collapse(row); renderHome(); toast('Restored', { check: true }); } }),
      h('button', { class: 'ibtn', 'aria-label': `Delete ${m.name} forever`, html: ic('trash'), style: { background: 'none', color: 'var(--danger)' }, onclick: async () => { if (!await confirmDel('Delete forever?', `"${m.name}" will be removed from this device and cannot be brought back.`, 'Delete forever')) return; await DB.del('meta', m.id); await DB.del('data', m.id); await collapse(row); renderHome(); } })));
    B.append(row); }
  const nb = $('#btnBin'); if (nb) nb.textContent = bin.length ? `Recycle bin (${bin.length})` : 'Recycle bin'; if (0) nb.setAttribute('aria-label', bin.length ? `Bin, ${bin.length} file${bin.length === 1 ? '' : 's'}` : 'Bin');
}

/* ---------- settings ---------- */
const THEMES = [['auto', 'Match phone', '#EEF0F4', '#131410', '#1F4FFF'], ['paper', 'Paper', '#EEF0F4', '#FFFFFF', '#1F4FFF'], ['studio', 'Studio', '#131410', '#2B2E25', '#C8F250'], ['dune', 'Dune', '#F1ECE3', '#FBF8F2', '#A63F1B'], ['harbor', 'Harbor', '#0E1726', '#22314B', '#6FD3C7'], ['contrast', 'High contrast', '#000000', '#1A1A1A', '#FFE600']];
function renderSettings() {
  const S = $('#settings'); S.innerHTML = ''; S.style.cssText = 'display:flex;flex-direction:column;gap:12px';
  const car = h('div', { class: 'car', role: 'group', 'aria-label': 'Theme', tabindex: '0' });
  THEMES.forEach(([id, name, bg, sf, acc]) => { const dark = DARK_THEMES.includes(id), ink = dark ? '#fff' : '#14171F';
    car.append(h('button', { 'data-id': id, 'aria-pressed': String(SET.theme === id), 'aria-label': name + ' theme', onclick: e => { SET.theme = id; applySettings(); saveSettings(); $$('button', car).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id))); e.currentTarget.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); } },
      h('span', { class: 'tprev', style: { display: 'flex', background: id === 'auto' ? `linear-gradient(135deg, ${bg} 50%, ${sf} 50%)` : bg } }, h('i', { style: { width: '60%', background: ink, opacity: .85 } }), h('i', { style: { width: '85%', background: ink, opacity: .3 } }), h('i', { style: { width: '70%', background: ink, opacity: .3 } }), h('span', { style: { flex: 1 } }), h('i', { style: { height: '30px', borderRadius: '10px', background: acc } })), h('span', { class: 'tname' }, name))); });
  const depth = () => { const c = car.getBoundingClientRect(), mid = c.left + c.width / 2; $$('button', car).forEach(b => { const r = b.getBoundingClientRect(), d = clamp((r.left + r.width / 2 - mid) / r.width, -2.2, 2.2), a = Math.abs(d);
    b.style.transform = calm() ? '' : `translateZ(${-a * 60}px) rotateY(${-d * 24}deg) scale(${1 - a * .1})`; b.style.opacity = String(1 - Math.min(a, 2) * .28); b.style.zIndex = String(10 - Math.round(a * 3)); }); };
  car.addEventListener('scroll', () => requestAnimationFrame(depth), { passive: true });
  const stepTo = dir => { const bs = $$('button', car), c = car.getBoundingClientRect(), mid = c.left + c.width / 2; let cur = 0, best = 1e9; bs.forEach((b, n) => { const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < best) { best = d; cur = n; } }); bs[clamp(cur + dir, 0, bs.length - 1)].scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); };
  car.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); stepTo(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); stepTo(-1); } });
  const sizes = [[.92, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Largest']];
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Text size' }, ...sizes.map(([v, t]) => h('button', { 'aria-pressed': String(SET.text === v), onclick: e => { SET.text = v; applySettings(); saveSettings(); $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, t)));
  S.append(h('div', { class: 'sec' }, h('span', {}, 'Theme'), h('span', { style: { display: 'flex', gap: '6px' } }, h('button', { class: 'ibtn', 'aria-label': 'Previous theme', html: ic('back'), onclick: () => stepTo(-1) }), h('button', { class: 'ibtn', 'aria-label': 'Next theme', html: ic('back'), style: { transform: 'scaleX(-1)' }, onclick: () => stepTo(1) }))), car,
    h('div', { class: 'sec' }, 'Text size'), seg, h('div', { class: 'sec' }, 'Comfort'),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      toggleRow('Reduce motion', 'Turns off the animations', SET.motion, v => { SET.motion = v; applySettings(); saveSettings(); depth(); }),
      toggleRow('Larger drag handles', 'Easier to grab when resizing', SET.handles, v => { SET.handles = v; applySettings(); saveSettings(); }),
      toggleRow('Night reading', 'Dims white pages while you read', SET.night, v => { SET.night = v; saveSettings(); })),
    h('div', { class: 'sec' }, 'Storage'),
    h('button', { class: 'opt', onclick: async () => { if (!await confirmDel('Delete everything?', 'All files, saved signatures and settings stored by this app on this device will be removed. This cannot be undone.', 'Delete everything')) return;
      for (const m of await DB.all('meta')) { await DB.del('meta', m.id); await DB.del('data', m.id); } await DB.del('kv', 'sigs'); await DB.del('kv', 'settings'); Object.assign(SET, { theme: 'auto', text: 1, motion: false, handles: false, pins: [...DEFAULT_PINS], night: false }); applySettings(); renderSettings(); renderHome(); toast('Everything was deleted', { check: true }); } }, h('span', { class: 'oi', html: ic('trash'), style: { color: 'var(--danger)' } }), h('span', { class: 'grow' }, h('b', {}, 'Delete all files and settings'), h('small', {}, 'Files never leave this device'))),
    h('span', { hidden: true }));
  requestAnimationFrame(() => { const cur = car.querySelector('[aria-pressed=true]'); if (cur) car.scrollLeft = cur.offsetLeft - (car.clientWidth - cur.offsetWidth) / 2; depth(); });
}
function showTab(t) {
  $$('.tab').forEach(x => x.classList.toggle('on', x.id === 'tab-' + t));
  $$('.nav button').forEach(b => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (t === 'set') renderSettings(); $('#home .scroll').scrollTop = 0;
}

/* ---------- boot ---------- */
async function boot() {
  const t0 = performance.now(); installFonts(); hydrate();
  await DB.open(); const s = await DB.get('kv', 'settings'); if (s) Object.assign(SET, s); if (!SET.pins || !SET.pins.length) SET.pins = [...DEFAULT_PINS];
  applySettings(); const hr = new Date().getHours(); $('#greet').textContent = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  SET.pins = SET.pins.filter(id => TOOLS.some(t => t.id === id)).slice(0, 4); if (!SET.pins.length) SET.pins = [...DEFAULT_PINS];
  for (const m of await DB.all('meta')) if (m.deleted && Date.now() - m.deleted > 30 * 864e5) { await DB.del('meta', m.id); await DB.del('data', m.id); }
  initEditor(); await renderHome();
  $('#btnOpen').onclick = () => openFlow(null, ACCEPT_ALL, true); $('#btnSearch').onclick = searchSheet; $('#btnAll').onclick = searchSheet;
  $('#btnScan').onclick = () => openFlow(null, 'image/*', true); $('#btnNew').onclick = () => TOOLS.find(t => t.id === 'blank').run();
  ($('#btnTheme') || {}).onclick = () => { const dark = DARK_THEMES.includes(document.documentElement.dataset.theme); SET.theme = dark ? 'paper' : 'studio'; applySettings(); saveSettings(); };
  $$('.nav button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  $('#btnEmpty').onclick = async () => { if (!await confirmDel('Empty the recycle bin?', 'Every file in the bin will be removed from this device for good.', 'Empty bin')) return; for (const m of await DB.all('meta')) if (m.deleted) { await DB.del('meta', m.id); await DB.del('data', m.id); } renderHome(); toast('Bin emptied', { check: true }); };
  $('#scrim').onclick = () => closeSheet(); $('#dlgNo').onclick = () => dlgResolve && dlgResolve(false); $('#dlgYes').onclick = () => dlgResolve && dlgResolve(true);
  $('#dlg').addEventListener('pointerdown', e => { if (e.target.id === 'dlg' && dlgResolve) dlgResolve(false); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);
  document.addEventListener('visibilitychange', () => { if (document.hidden && ED.doc) persist(); });
  try { await Promise.race([Promise.all([document.fonts.load("400 16px 'Schibsted Grotesk'"), document.fonts.load("700 16px 'Schibsted Grotesk'"), document.fonts.load("400 32px 'Instrument Serif'")]), sleep(1500)]); } catch (e) {}
  await sleep(Math.max(0, (calm() ? 300 : 1500) - (performance.now() - t0)));
  $('#tab-home').classList.add('enter'); $('#splash').classList.add('gone'); setTimeout(() => reveal($('#hello'), 'What are we doing today?'), 120);
  setTimeout(() => $('#tab-home').classList.remove('enter'), 1400);
}
window.BOOT = boot().catch(e => { console.error(e); $('#splash').classList.add('gone'); });
