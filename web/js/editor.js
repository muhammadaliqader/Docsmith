'use strict';
/* editor: document model, viewer, annotations, PDF building. */
pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';

const ED = { doc: null, zoom: 1, s: 1, tool: null, sel: null, editing: null, undo: [], redo: [], els: [], io: null, cur: 0,
  pen: { color: '#14171F', width: 2.4 }, hl: '#FFE14A', white: null,
  textDef: { font: 'schibsted-grotesk', size: 14, color: '#14171F', bold: false } };
const DRAG_TOOLS = ['pen', 'hl', 'under', 'strike', 'white', 'redact', 'retext', 'box', 'oval', 'line', 'arrow'], TAP_TOOLS = ['text', 'check', 'cross', 'date', 'note', 'stamp'];
const NOTES = ['#FFE98A', '#BFEBC4', '#BFE0FF', '#FFC9DD', '#FFD7A8'], WIDTHS = [1.2, 2.4, 4.5];
const STAMP_TEXTS = [['APPROVED', '#16794C'], ['PAID', '#16794C'], ['RECEIVED', '#1F4FFF'], ['COPY', '#1F4FFF'], ['DRAFT', '#4D5464'], ['CONFIDENTIAL', '#C62B2B'], ['REJECTED', '#C62B2B'], ['URGENT', '#C62B2B']];
const INKS = ['#14171F', '#1F4FFF', '#C62B2B', '#16794C', '#B4690E', '#FFFFFF'];
const HLS = ['#FFE14A', '#9BE89B', '#8FD3FF', '#FFB3D1', '#FFC078'];

/* ---------- document model ---------- */
async function loadPdfjs(bytes) {
  try { return await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise; }
  catch (e) {
    if (e && e.name === 'PasswordException') { const err = new Error('This PDF is locked with a password.'); err.locked = true; throw err; }
    throw new Error('This file could not be read as a PDF. It may be damaged.');
  }
}
async function addSource(doc, bytes) {
  const pdf = await loadPdfjs(bytes); const s = doc.sources.length; doc.sources.push({ bytes, pdf });
  const pages = [];
  for (let i = 0; i < pdf.numPages; i++) { const pg = await pdf.getPage(i + 1); const vp = pg.getViewport({ scale: 1 }); pages.push({ s, i, rot: 0, w: vp.width, h: vp.height, annots: [] }); }
  return pages;
}
async function newDoc(name, byteList) {
  const doc = { id: uid(), name, sources: [], pages: [], images: {}, wm: null, pn: null, pinned: false, thumb: '' };
  for (const b of byteList) doc.pages.push(...await addSource(doc, b));
  return doc;
}
async function makeThumb(doc) {
  try {
    const p = doc.pages[0]; const k = 120 / p.w; const c = await rasterBase(doc, p, k);
    doc.thumb = c.toDataURL('image/jpeg', .7);
  } catch (e) { doc.thumb = ''; }
}
async function rasterBase(doc, p, k) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(p.w * k)); c.height = Math.max(1, Math.round(p.h * k));
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  if (p.s >= 0) { const pg = await doc.sources[p.s].pdf.getPage(p.i + 1); await pg.render({ canvasContext: ctx, viewport: pg.getViewport({ scale: k }) }).promise; }
  return c;
}
let saveTimer = 0;
function persistSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 700); }
async function persist() {
  clearTimeout(saveTimer); const d = ED.doc; if (!d) return;
  const size = d.sources.reduce((n, s) => n + s.bytes.length, 0);
  await DB.put('meta', { id: d.id, name: d.name, time: Date.now(), n: d.pages.length, thumb: d.thumb, pinned: !!d.pinned, deleted: 0, size });
  await DB.put('data', { id: d.id, sources: d.sources.map(s => s.bytes), pages: d.pages, images: d.images, wm: d.wm, pn: d.pn });
}
async function loadStored(meta) {
  const data = await DB.get('data', meta.id); if (!data) throw new Error('This file is no longer stored on this device.');
  const doc = { id: meta.id, name: meta.name, sources: [], pages: data.pages, images: data.images || {}, wm: data.wm || null, pn: data.pn || null, pinned: meta.pinned, thumb: meta.thumb };
  for (const b of data.sources) doc.sources.push({ bytes: b, pdf: await loadPdfjs(b) });
  return doc;
}

/* ---------- open / close ---------- */
async function openEditor(doc, after) {
  ED.doc = doc; ED.undo = []; ED.redo = []; ED.sel = null; ED.tool = null; ED.zoom = 1; ED.cur = 0;
  if (!doc.thumb) await makeThumb(doc);
  $('#home').classList.add('off'); $('#editor').classList.remove('off');
  $('#viewer').classList.toggle('night', !!SET.night);
  setName(true); buildViewer(); setTool(null); syncUndo(); persistSoon();
  if (after) setTimeout(after, 380);
}
function setName(anim) {
  const b = $('#docName b'); if (anim) decode(b, ED.doc.name, 500); else b.textContent = ED.doc.name;
  $('#docName small').textContent = `${ED.doc.pages.length} page${ED.doc.pages.length === 1 ? '' : 's'} · saved`;
}
async function closeEditor() {
  endEdit(); closeSheet(); if (window.speechSynthesis) speechSynthesis.cancel();
  await persist(); if (ED.io) ED.io.disconnect();
  for (const s of ED.doc.sources) { try { s.pdf.destroy(); } catch (e) {} }
  ED.doc = null; $('#viewer').innerHTML = ''; $('#ctx').hidden = true;
  $('#editor').classList.add('off'); $('#home').classList.remove('off'); renderHome();
}

/* ---------- viewer ---------- */
function buildViewer(keepScroll) {
  const v = $('#viewer'), top = keepScroll ? v.scrollTop : 0; if (ED.io) ED.io.disconnect();
  v.innerHTML = ''; ED.els = [];
  const maxW = Math.max(...ED.doc.pages.map(p => p.rot % 180 ? p.h : p.w));
  ED.fit = Math.max(.1, (v.clientWidth - 24) / maxW); ED.s = ED.fit * ED.zoom;
  ED.io = new IntersectionObserver(es => { for (const e of es) { const i = +e.target.dataset.i; if (e.isIntersecting) paint(i); else release(i); } }, { root: v, rootMargin: '700px 0px' });
  ED.doc.pages.forEach((p, i) => {
    const outer = h('div', { class: 'pg', 'data-i': i, 'aria-label': 'Page ' + (i + 1) });
    const inner = h('div', { class: 'pg-in' }), cv = h('canvas'), layer = h('div', { class: 'layer' });
    inner.append(cv, layer); outer.append(inner); v.append(outer);
    ED.els[i] = { outer, inner, cv, layer, painted: 0, tok: 0 };
    sizePage(i); p.annots.forEach(a => drawAnnot(i, a)); drawDeco(i); ED.io.observe(outer);
  });
  v.scrollTop = top; updateCur();
}
function sizePage(i) {
  const p = ED.doc.pages[i], E = ED.els[i], s = ED.s, sw = p.rot % 180;
  E.outer.style.width = (sw ? p.h : p.w) * s + 'px'; E.outer.style.height = (sw ? p.w : p.h) * s + 'px';
  E.inner.style.width = p.w * s + 'px'; E.inner.style.height = p.h * s + 'px';
  E.inner.style.transform = `translate(-50%,-50%) rotate(${p.rot}deg)`;
  E.layer.style.width = p.w + 'px'; E.layer.style.height = p.h + 'px'; E.layer.style.transform = `scale(${s})`;
}
async function paint(i) {
  const p = ED.doc.pages[i], E = ED.els[i]; if (!E || E.painted === ED.s) return;
  E.painted = ED.s; const tok = ++E.tok;
  const dpr = Math.min(window.devicePixelRatio || 1, 3); const k = Math.min(ED.s * dpr, 2800 / Math.max(p.w, p.h));
  try {
    const c = await rasterBase(ED.doc, p, k); if (tok !== E.tok || !E.cv.isConnected) return;
    E.cv.replaceWith(c); E.cv = c;
  } catch (e) { E.painted = 0; }
}
function release(i) { const E = ED.els[i]; if (!E || !E.painted) return; E.tok++; E.painted = 0; E.cv.width = E.cv.height = 1; }
function setZoom(z) {
  const v = $('#viewer'); const ratio = v.scrollTop / Math.max(1, v.scrollHeight);
  ED.zoom = clamp(z, .5, 4); ED.s = ED.fit * ED.zoom;
  ED.els.forEach((E, i) => { sizePage(i); });
  v.scrollTop = ratio * v.scrollHeight;
  clearTimeout(setZoom.t); setZoom.t = setTimeout(() => { ED.els.forEach((E, i) => { const r = E.outer.getBoundingClientRect(), vr = v.getBoundingClientRect(); if (r.bottom > vr.top - 700 && r.top < vr.bottom + 700) paint(i); }); }, 160);
  updateCur();
}
function updateCur() {
  const v = $('#viewer'), vr = v.getBoundingClientRect(), mid = vr.top + vr.height * .4; let cur = 0;
  ED.els.forEach((E, i) => { if (E.outer.getBoundingClientRect().top <= mid) cur = i; });
  ED.cur = cur; $('#zLabel').textContent = ED.zoom === 1 ? `${cur + 1} / ${ED.els.length}` : Math.round(ED.zoom * 100) + '%';
}
function toPage(i, e) {
  const p = ED.doc.pages[i], r = ED.els[i].outer.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), a = -p.rot * Math.PI / 180;
  const k = r.width / ((p.rot % 180 ? p.h : p.w));
  return { x: (dx * Math.cos(a) - dy * Math.sin(a)) / k + p.w / 2, y: (dx * Math.sin(a) + dy * Math.cos(a)) / k + p.h / 2 };
}
function viewCenter(i) {
  const v = $('#viewer').getBoundingClientRect(), r = ED.els[i].outer.getBoundingClientRect();
  const y = clamp((Math.max(v.top, r.top) + Math.min(v.bottom, r.bottom)) / 2, r.top + 10, r.bottom - 10);
  return toPage(i, { clientX: r.left + r.width / 2, clientY: y });
}
function sampleColor(i, x, y) {
  try {
    const E = ED.els[i], p = ED.doc.pages[i], c = E.cv; const kx = c.width / p.w;
    const d = c.getContext('2d').getImageData(clamp(Math.round(x * kx), 0, c.width - 1), clamp(Math.round(y * kx), 0, c.height - 1), 1, 1).data;
    return '#' + [d[0], d[1], d[2]].map(n => n.toString(16).padStart(2, '0')).join('');
  } catch (e) { return '#ffffff'; }
}

/* ---------- annotations on screen ---------- */
function bbox(a) {
  if (a.type !== 'ink') return a;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const pad = a.width / 2 + 1;
  for (const path of a.paths) for (const [x, y] of path) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
}
const pathD = pts => pts.length === 1 ? `M${pts[0][0]} ${pts[0][1]}l0.01 0` : 'M' + pts.map(q => q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('L');
function annotCenter(a) { if (a.type === 'text') { const W = wrapText(a); return { x: a.x + W.boxW / 2, y: a.y + W.lines.length * W.lh / 2 }; } const b = bbox(a); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
function drawAnnot(i, a) {
  const E = ED.els[i]; if (!E) return null;
  let n = E.layer.querySelector(`[data-id="${a.id}"]`); if (n) n.remove();
  n = h('div', { class: 'an an-' + a.type, 'data-id': a.id });
  const b = bbox(a); n.style.left = b.x + 'px'; n.style.top = b.y + 'px';
  if (a.type === 'text') {
    n.textContent = a.text; n.dir = 'auto'; n.style.font = cssFont(a); n.style.lineHeight = '1.3'; n.style.color = a.color; n.style.maxWidth = a.w + 'px';
    n.setAttribute('role', 'textbox'); n.setAttribute('aria-label', 'Text box');
  } else {
    n.style.width = b.w + 'px'; n.style.height = b.h + 'px';
    if (a.type === 'rect') { n.style.background = a.color; n.style.opacity = a.op ?? 1; if (a.kind === 'hl') n.style.mixBlendMode = 'multiply'; }
    if (a.type === 'note') { n.style.background = a.color; n.textContent = a.text; n.dir = 'auto'; n.style.lineHeight = '1.3'; }
    if (a.type === 'stamp') { n.style.color = a.color; n.style.fontSize = a.h * .5 + 'px'; n.style.letterSpacing = '0'; n.textContent = a.text; }
    if (a.type === 'image') { const im = h('img', { src: ED.doc.images[a.img], alt: a.alt || 'Image', draggable: 'false' }); n.append(im); }
    if (a.type === 'ink') n.innerHTML = `<svg viewBox="${b.x} ${b.y} ${b.w} ${b.h}" preserveAspectRatio="none">${a.paths.map(p => `<path d="${pathD(p)}" fill="none" stroke="${a.color}" stroke-width="${a.width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;
    if (a.type === 'ink' && a.op) { n.style.opacity = a.op; n.style.mixBlendMode = 'multiply'; }
  }
  E.layer.append(n);
  if (ED.sel && ED.sel.id === a.id) { n.classList.add('sel'); n.append(h('span', { class: 'hd', 'aria-hidden': 'true' })); }
  return n;
}
function drawDeco(i) {
  const E = ED.els[i], p = ED.doc.pages[i], d = ED.doc; if (!E) return;
  $$('.deco', E.layer).forEach(n => n.remove());
  if (d.wm && d.wm.text) E.layer.prepend(h('div', { class: 'deco', dir: 'auto', style: { position: 'absolute', left: p.w / 2 + 'px', top: p.h / 2 + 'px', transform: 'translate(-50%,-50%) rotate(-35deg)', font: `700 ${d.wm.size}px 'Schibsted Grotesk'`, color: d.wm.color, opacity: d.wm.op, whiteSpace: 'nowrap', pointerEvents: 'none', lineHeight: 1 } }, d.wm.text));
  if (d.pn) E.layer.prepend(h('div', { class: 'deco', style: { position: 'absolute', left: 0, right: 0, bottom: '18px', textAlign: d.pn.pos === 'br' ? 'right' : 'center', paddingRight: d.pn.pos === 'br' ? '28px' : 0, font: `400 10px 'Schibsted Grotesk'`, color: '#333', pointerEvents: 'none', lineHeight: 1 } }, String(i + d.pn.start)));
}
const findAnnot = (i, id) => ED.doc.pages[i].annots.find(a => a.id === id);
const annotEl = (i, id) => ED.els[i] && ED.els[i].layer.querySelector(`[data-id="${id}"]`);

/* ---------- history ---------- */
const snap = () => JSON.stringify({ pages: ED.doc.pages, wm: ED.doc.wm, pn: ED.doc.pn });
function snapshot() { ED.undo.push(snap()); if (ED.undo.length > 60) ED.undo.shift(); ED.redo = []; syncUndo(); }
function restore(j) { const o = JSON.parse(j); ED.doc.pages = o.pages; ED.doc.wm = o.wm; ED.doc.pn = o.pn; ED.sel = null; ED.editing = null; buildViewer(true); selectionBar(); setName(); persistSoon(); syncUndo(); }
function undo() { if (!ED.undo.length) return; endEdit(); ED.redo.push(snap()); restore(ED.undo.pop()); }
function redo() { if (!ED.redo.length) return; endEdit(); ED.undo.push(snap()); restore(ED.redo.pop()); }
function syncUndo() { $('#btnUndo').disabled = !ED.undo.length; $('#btnRedo').disabled = !ED.redo.length; }
function changed() { persistSoon(); syncUndo(); }

/* ---------- selection and the context bar ---------- */
function select(i, id) {
  if (ED.sel) { const n = annotEl(ED.sel.i, ED.sel.id); if (n) { n.classList.remove('sel'); const hd = n.querySelector('.hd'); if (hd) hd.remove(); } }
  ED.sel = id ? { i, id } : null;
  if (ED.sel) { const n = annotEl(i, id); if (n) { n.classList.add('sel'); n.append(h('span', { class: 'hd', 'aria-hidden': 'true' })); } }
  selectionBar();
}
function bar(items) {
  const c = $('#ctx'), box = $('#ctx .in'); box.innerHTML = '';
  if (!items || !items.length) { c.hidden = true; return; }
  for (const it of items) {
    if (it === '|') { box.append(h('span', { class: 'sep' })); continue; }
    if (it.note) { box.append(h('span', { style: { padding: '0 10px', fontSize: '.8rem', fontWeight: 600, whiteSpace: 'nowrap' } }, it.note)); continue; }
    const b = h('button', { 'aria-label': it.label, title: it.label, 'aria-pressed': it.pressed == null ? null : String(!!it.pressed), onclick: it.on });
    if (it.sw) b.append(h('span', { class: 'sw', style: { background: it.sw } }));
    if (it.ic) b.insertAdjacentHTML('beforeend', ic(it.ic));
    if (it.text) b.append(it.text);
    box.append(b);
  }
  c.hidden = false;
}
function selectionBar() {
  if (ED.tool) return toolBar();
  if (!ED.sel) return bar(null);
  const { i, id } = ED.sel, a = findAnnot(i, id); if (!a) return bar(null);
  const upd = (fn) => { snapshot(); fn(); drawAnnot(i, a); changed(); selectionBar(); };
  const common = [{ ic: 'dup', label: 'Duplicate', on: () => { snapshot(); const c = JSON.parse(JSON.stringify(a)); c.id = uid(); shift(c, 12, 12); ED.doc.pages[i].annots.push(c); drawAnnot(i, c); select(i, c.id); changed(); } },
    { ic: 'trash', label: 'Delete', on: () => removeAnnot(i, id) }];
  if (a.type === 'text') return bar([
    { ic: 'edit', label: 'Edit text', on: () => beginEdit(i, a) },
    { text: fontById(a.font).name.split(' ')[0], label: 'Change font', on: () => fontSheet(a, f => upd(() => { a.font = f; ED.textDef.font = f; })) },
    { ic: 'minus', label: 'Smaller text', on: () => upd(() => { a.size = Math.max(6, a.size - 1); ED.textDef.size = a.size; }) },
    { note: String(a.size) },
    { ic: 'plus', label: 'Larger text', on: () => upd(() => { a.size = Math.min(96, a.size + 1); ED.textDef.size = a.size; }) },
    { text: 'B', label: 'Bold', pressed: a.bold, on: () => { if (!fontById(a.font).bold) return toast('This font has no bold style'); upd(() => { a.bold = !a.bold; ED.textDef.bold = a.bold; }); } },
    { sw: a.color, label: 'Text colour', on: () => colorSheet('Text colour', INKS, a.color, c => upd(() => { a.color = c; ED.textDef.color = c; })) }, '|', ...common]);
  if (a.type === 'rect' && a.kind !== 'redact') return bar([{ sw: a.color, label: 'Colour', on: () => colorSheet('Colour', a.kind === 'hl' ? HLS : ['#FFFFFF', '#F4F1EA', '#FFFDE8', '#EEF0F4', '#000000'], a.color, c => upd(() => { a.color = c; if (a.kind === 'hl') ED.hl = c; })) }, '|', ...common]);
  if (a.type === 'ink') return bar([{ sw: a.color, label: 'Colour', on: () => colorSheet('Pen colour', INKS, a.color, c => upd(() => { a.color = c; })) },
    { ic: 'width', label: 'Line thickness', on: () => upd(() => { a.width = WIDTHS[(WIDTHS.findIndex(w => w >= a.width) + 1) % 3]; }) }, '|', ...common]);
  if (a.type === 'note') return bar([{ ic: 'edit', text: 'Edit note', label: 'Edit note', on: async () => { const t = await dialog({ title: 'Note', input: a.text, ok: 'Save' }); if (t) upd(() => { a.text = t; }); } },
    { sw: a.color, label: 'Note colour', on: () => colorSheet('Note colour', NOTES, a.color, c => upd(() => { a.color = c; })) }, '|', ...common]);
  if (a.type === 'stamp') return bar([{ sw: a.color, label: 'Stamp colour', on: () => colorSheet('Stamp colour', INKS.slice(0, 5), a.color, c => upd(() => { a.color = c; })) }, '|', ...common]);
  if (a.type === 'image') return bar([{ ic: 'wand', text: 'Remove background', label: 'Remove background', on: () => cutoutSheet(ED.doc.images[a.img], url => upd(() => { const k = uid(); ED.doc.images[k] = url; a.img = k; })) }, '|', ...common]);
  bar(common);
}
function removeAnnot(i, id) {
  snapshot(); const p = ED.doc.pages[i]; p.annots = p.annots.filter(a => a.id !== id);
  const n = annotEl(i, id); if (n) n.remove(); ED.sel = null; selectionBar(); changed();
  toast('Removed', { action: undo });
}
function shift(a, dx, dy) { if (a.type === 'ink') a.paths = a.paths.map(p => p.map(([x, y]) => [x + dx, y + dy])); else { a.x += dx; a.y += dy; } }

/* ---------- tools ---------- */
function setTool(t) {
  endEdit(); ED.tool = t; if (t) select(null);
  $('#viewer').classList.toggle('tooling', DRAG_TOOLS.includes(t));
  const group = t === 'text' || t === 'retext' ? 'text' : t ? 'mark' : null;
  $$('.dock button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === group)));
  selectionBar();
}
function toolBar() {
  const t = ED.tool, done = { text: 'Done', label: 'Finish', on: () => setTool(null) };
  if (t === 'text' || t === 'retext') return bar([done, '|',
    { ic: 'text', text: 'Add text', label: 'Tap the page to add text', pressed: t === 'text', on: () => setTool('text') },
    { ic: 'edit', text: 'Edit existing', label: 'Drag over existing text to rewrite it', pressed: t === 'retext', on: () => setTool('retext') },
    '|', { note: t === 'text' ? 'Tap the page' : 'Drag over the text' }]);
  const mk = (id, icn, label) => ({ ic: icn, label, pressed: t === id, on: () => setTool(id) });
  const inky = ['pen', 'check', 'cross', 'under', 'strike', 'box', 'oval', 'line', 'arrow'].includes(t);
  const items = [done, '|'];
  if (inky) items.push({ sw: ED.pen.color, label: 'Pen colour', on: () => colorSheet('Pen colour', INKS, ED.pen.color, c => { ED.pen.color = c; toolBar(); }) },
    { ic: 'width', label: 'Line thickness', on: () => { ED.pen.width = WIDTHS[(WIDTHS.indexOf(ED.pen.width) + 1) % 3]; toast(['Thin', 'Medium', 'Thick'][WIDTHS.indexOf(ED.pen.width)] + ' line'); } }, '|');
  items.push(mk('pen', 'pen', 'Pen'), mk('hl', 'hl', 'Highlight'), mk('under', 'under', 'Underline'), mk('strike', 'strike', 'Strike through'), mk('note', 'note', 'Sticky note'),
    mk('arrow', 'arrow', 'Arrow'), mk('line', 'line', 'Line'), mk('box', 'rect', 'Rectangle'), mk('oval', 'oval', 'Ellipse'),
    mk('white', 'white', 'Whiteout'), mk('redact', 'redact', 'Redact'), { ic: 'stamp', label: 'Word stamp', pressed: t === 'stamp', on: stampSheet }, mk('check', 'check', 'Tick stamp'), mk('cross', 'cross', 'Cross stamp'), mk('date', 'date', 'Date stamp'));
  if (t === 'hl') items.push({ sw: ED.hl, label: 'Highlight colour', on: () => colorSheet('Highlight colour', HLS, ED.hl, c => { ED.hl = c; toolBar(); }) });
  bar(items);
}
function addAnnot(i, a, sel = true) { a.id = uid(); ED.doc.pages[i].annots.push(a); drawAnnot(i, a); if (sel) select(i, a.id); changed(); return a; }
function fitInside(i, a) {
  const p = ED.doc.pages[i], b = bbox(a); const dx = clamp(b.x, 2 - b.w + 12, p.w - 14) - b.x, dy = clamp(b.y, 2 - b.h + 12, p.h - 14) - b.y;
  if (dx || dy) shift(a, dx, dy);
}
const STAMPS = { check: [[[0, 9], [6, 15], [18, 1]]], cross: [[[1, 1], [15, 15]], [[15, 1], [1, 15]]] };
function tapTool(i, P) {
  const t = ED.tool, p = ED.doc.pages[i]; snapshot();
  if (t === 'text') {
    const a = addAnnot(i, { type: 'text', x: P.x, y: P.y - ED.textDef.size * .65, w: Math.max(60, Math.min(260, p.w - P.x - 12)), text: '', ...ED.textDef });
    ED.tool = null; setTool(null); select(i, a.id); beginEdit(i, a, true);
  } else if (t === 'note') {
    ED.undo.pop(); syncUndo(); setTool(null);
    dialog({ title: 'New note', input: '', ok: 'Add note' }).then(txt => { if (!txt) return; snapshot(); const a = { type: 'note', x: P.x - 10, y: P.y - 10, w: 130, h: 74, text: txt, color: NOTES[0] }; fitInside(i, a); addAnnot(i, a); });
  } else if (t === 'stamp') {
    const st = ED.stamp || { text: 'APPROVED', color: '#16794C' }; const w = Math.max(60, st.text.length * 9.6 + 22);
    addAnnot(i, { type: 'stamp', x: P.x - w / 2, y: P.y - 13, w, h: 26, text: st.text, color: st.color }); setTool(null);
  } else if (t === 'date') {
    const d = new Date(); const txt = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    addAnnot(i, { type: 'text', x: P.x - 30, y: P.y - 8, w: 160, text: txt, ...ED.textDef, size: 12 }); setTool(null);
  } else {
    addAnnot(i, { type: 'ink', color: ED.pen.color, width: 2.6, paths: STAMPS[t].map(path => path.map(([x, y]) => [P.x - 9 + x, P.y - 8 + y])) }, false);
  }
}
function stampSheet() {
  const custom = h('input', { type: 'text', placeholder: 'Your own word', maxlength: 22, 'aria-label': 'Custom stamp text' });
  const pick = (text, color) => { ED.stamp = { text: text.toUpperCase(), color }; closeSheet(); setTool('stamp'); toast('Tap the page to place the stamp'); };
  openSheet('Stamps', [h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '10px' } }, ...STAMP_TEXTS.map(([t, c]) => h('button', { style: { color: c, border: '2px solid currentColor', borderRadius: '6px', padding: '0 14px', minHeight: '44px', fontWeight: 700, fontSize: '.85rem', background: '#fff' }, onclick: () => pick(t, c) }, t))),
    h('label', { class: 'f' }, 'Or type your own', custom), h('button', { class: 'btn pri', onclick: () => { const t = custom.value.trim(); if (!t) return toast('Type the stamp text first'); pick(t, '#1F4FFF'); } }, 'Use this text')]);
}
function beginEdit(i, a, fresh) {
  const n = annotEl(i, a.id); if (!n) return; endEdit();
  if (!fresh) snapshot();
  const hd = n.querySelector('.hd'); if (hd) hd.remove();
  ED.editing = { i, id: a.id, n }; n.contentEditable = 'true'; n.style.width = 'auto'; n.style.minWidth = '40px';
  n.focus(); const r = document.createRange(); r.selectNodeContents(n); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  n.addEventListener('blur', onEditBlur);
  bar([{ note: 'Typing…' }, { text: 'Done', label: 'Finish typing', on: endEdit }]);
}
function onEditBlur() { setTimeout(() => { if (ED.editing && document.activeElement !== ED.editing.n) endEdit(); }, 120); }
function endEdit() {
  const e = ED.editing; if (!e) return; ED.editing = null;
  e.n.removeEventListener('blur', onEditBlur); e.n.contentEditable = 'false';
  const a = findAnnot(e.i, e.id); if (!a) return;
  a.text = e.n.innerText.replace(/\u00a0/g, ' ').replace(/\n+$/, '');
  if (!a.text.trim()) { const p = ED.doc.pages[e.i]; p.annots = p.annots.filter(x => x.id !== a.id); e.n.remove(); if (ED.sel && ED.sel.id === a.id) ED.sel = null; }
  else drawAnnot(e.i, a);
  changed(); selectionBar();
}

/* ---------- pointer gestures ---------- */
function gesture(move, up) {
  const mv = e => { e.preventDefault(); move(e); }, end = e => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); up(e); };
  window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
}
function onViewerDown(e) {
  if (e.button > 0 || !ED.doc) return;
  const pgEl = e.target.closest('.pg'), anEl = e.target.closest('.an');
  if (ED.editing) { if (anEl === ED.editing.n) return; endEdit(); if (!anEl) return; }
  if (!pgEl) { if (!ED.tool) select(null); return; }
  const i = +pgEl.dataset.i, P = toPage(i, e);
  if (DRAG_TOOLS.includes(ED.tool)) { e.preventDefault(); return startDraw(i, P); }
  if (ED.tool) return;                       // tap tools act on click
  if (!anEl) { select(null); return; }
  const a = findAnnot(i, anEl.dataset.id); if (!a) return;
  e.preventDefault();
  if (e.target.closest('.hd')) return startResize(i, a, anEl);
  startMove(i, a, anEl, P);
}
function onViewerClick(e) {
  if (!ED.doc || !TAP_TOOLS.includes(ED.tool)) return;
  const pgEl = e.target.closest('.pg'); if (!pgEl) return;
  const i = +pgEl.dataset.i; tapTool(i, toPage(i, e));
}
function startMove(i, a, n, P0) {
  const was = ED.sel && ED.sel.id === a.id; if (!was) { select(i, a.id); n = annotEl(i, a.id); }
  const b0 = bbox(a); let moved = false, dx = 0, dy = 0;
  gesture(ev => {
    const P = toPage(i, ev); dx = P.x - P0.x; dy = P.y - P0.y;
    if (!moved) { if (Math.hypot(dx, dy) * ED.s < 5) return; moved = true; snapshot(); n.classList.add('lift'); }
    n.style.left = b0.x + dx + 'px'; n.style.top = b0.y + dy + 'px';
  }, () => {
    n.classList.remove('lift');
    if (moved) { shift(a, dx, dy); fitInside(i, a); drawAnnot(i, a); changed(); }
    else if (was && a.type === 'text') beginEdit(i, a);
  });
}
function startResize(i, a, n) {
  const b0 = bbox(a), orig = JSON.stringify(a); let did = false;
  gesture(ev => {
    const P = toPage(i, ev); if (!did) { did = true; snapshot(); }
    let w = Math.max(14, P.x - b0.x), hh = Math.max(10, P.y - b0.y);
    if (a.type === 'text') { a.w = Math.max(40, w); }
    else if (a.type === 'rect') { a.w = w; a.h = hh; }
    else { const k = Math.max(w / b0.w, hh / b0.h);
      if (a.type === 'image') { a.w = b0.w * k; a.h = b0.h * k; }
      else if (a.type === 'note') { a.w = Math.max(50, w); a.h = Math.max(30, hh); }
      else if (a.type === 'stamp') { a.w = b0.w * k; a.h = b0.h * k; }
      else { const o = JSON.parse(orig), kx = a.free ? w / b0.w : k, ky = a.free ? hh / b0.h : k; a.width = o.width; a.paths = o.paths.map(p => p.map(([x, y]) => [b0.x + (x - b0.x) * kx, b0.y + (y - b0.y) * ky])); } }
    drawAnnot(i, a);
  }, () => { if (did) changed(); });
}
function startDraw(i, P0) {
  const t = ED.tool, E = ED.els[i], p = ED.doc.pages[i];
  if (t === 'pen') {
    const pts = [[P0.x, P0.y]]; const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`); Object.assign(svg.style, { position: 'absolute', left: 0, top: 0, width: p.w + 'px', height: p.h + 'px', pointerEvents: 'none' });
    const path = document.createElementNS(svgNS, 'path'); for (const [k, v] of Object.entries({ fill: 'none', stroke: ED.pen.color, 'stroke-width': ED.pen.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) path.setAttribute(k, v);
    svg.append(path); E.layer.append(svg);
    gesture(ev => { const P = toPage(i, ev); const l = pts[pts.length - 1]; if (Math.hypot(P.x - l[0], P.y - l[1]) < .6) return; pts.push([P.x, P.y]); path.setAttribute('d', pathD(pts)); },
      () => { svg.remove(); snapshot(); addAnnot(i, { type: 'ink', color: ED.pen.color, width: ED.pen.width, paths: [pts] }, false); });
    return;
  }
  const box = h('div', { class: 'drawbox' }); E.layer.append(box); let R = { x: P0.x, y: P0.y, w: 0, h: 0 };
  let P1 = P0; if (t === 'line' || t === 'arrow') box.style.border = '0', box.style.background = 'none';
  gesture(ev => { const P = toPage(i, ev); P1 = P; R = { x: Math.min(P.x, P0.x), y: Math.min(P.y, P0.y), w: Math.abs(P.x - P0.x), h: Math.abs(P.y - P0.y) };
      if (t === 'line' || t === 'arrow') { box.style.cssText = `position:absolute;pointer-events:none;left:${P0.x}px;top:${P0.y}px;width:${Math.hypot(P.x - P0.x, P.y - P0.y)}px;height:0;border-top:${ED.pen.width}px solid ${ED.pen.color};transform-origin:0 0;transform:rotate(${Math.atan2(P.y - P0.y, P.x - P0.x)}rad)`; return; } Object.assign(box.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px' }); },
    async () => {
      box.remove(); const ink = paths => addAnnot(i, { type: 'ink', color: ED.pen.color, width: ED.pen.width, paths, free: true }, false);
      if (t === 'line' || t === 'arrow') { const L = Math.hypot(P1.x - P0.x, P1.y - P0.y); if (L < 6) return; snapshot(); const paths = [[[P0.x, P0.y], [P1.x, P1.y]]];
        if (t === 'arrow') { const th = Math.atan2(P1.y - P0.y, P1.x - P0.x), hl = Math.max(9, ED.pen.width * 4.5); paths.push([[P1.x - hl * Math.cos(th - .45), P1.y - hl * Math.sin(th - .45)], [P1.x, P1.y], [P1.x - hl * Math.cos(th + .45), P1.y - hl * Math.sin(th + .45)]]); }
        addAnnot(i, { type: 'ink', color: ED.pen.color, width: ED.pen.width, paths }, false); return; }
      if (t === 'under' || t === 'strike') { if (R.w < 6) return; snapshot(); const y = t === 'under' ? R.y + R.h : R.y + R.h / 2; addAnnot(i, { type: 'ink', color: ED.pen.color, width: Math.min(ED.pen.width, 2.4) * .6, paths: [[[R.x, y], [R.x + R.w, y]]] }, false); return; }
      if (R.w < 4 || R.h < 4) return;
      if (t === 'retext') return retext(i, R);
      snapshot();
      if (t === 'box') ink([[[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h], [R.x, R.y]]]);
      if (t === 'oval') { const pts = []; for (let k = 0; k <= 48; k++) { const q = k / 48 * Math.PI * 2; pts.push([R.x + R.w / 2 + Math.cos(q) * R.w / 2, R.y + R.h / 2 + Math.sin(q) * R.h / 2]); } ink([pts]); }
      if (t === 'hl') addAnnot(i, { type: 'rect', kind: 'hl', ...R, color: ED.hl, op: .45 }, false);
      if (t === 'white') addAnnot(i, { type: 'rect', kind: 'white', ...R, color: sampleColor(i, R.x - 1, R.y - 1) }, false);
      if (t === 'redact') addAnnot(i, { type: 'rect', kind: 'redact', ...R, color: '#000000' }, false);
    });
}
/* Rewrite existing text: cover the old words, put an editable copy on top. */
async function retext(i, R) {
  const p = ED.doc.pages[i]; if (p.s < 0) return toast('This page has no text to edit');
  const pg = await ED.doc.sources[p.s].pdf.getPage(p.i + 1), vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent();
  const hits = [];
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue; const tx = pdfjsLib.Util.transform(vp.transform, it.transform);
    const fh = Math.hypot(tx[2], tx[3]); if (Math.abs(tx[1]) > .05 * fh) continue;
    const b = { x: tx[4], y: tx[5] - fh * .85, w: it.width, h: fh * 1.1, base: tx[5], fh, str: it.str };
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const ox = Math.min(b.x + b.w, R.x + R.w) - Math.max(b.x, R.x);
    if (cy > R.y && cy < R.y + R.h && ox > Math.min(b.w, R.w) * .5) hits.push(b);
  }
  if (!hits.length) return toast('No editable text found there. On scanned pages use Whiteout, then Add text.', { ms: 4500 });
  hits.sort((a, b) => a.base - b.base || a.x - b.x);
  const lines = []; for (const b of hits) { const L = lines[lines.length - 1]; if (L && Math.abs(L.base - b.base) < b.fh * .5) L.items.push(b); else lines.push({ base: b.base, items: [b] }); }
  const text = lines.map(L => { L.items.sort((a, b) => a.x - b.x); let s = ''; L.items.forEach((b, k) => { if (k && b.x - (L.items[k - 1].x + L.items[k - 1].w) > b.fh * .18 && !/\s$/.test(s) && !/^\s/.test(b.str)) s += ' '; s += b.str; }); return s; }).join('\n');
  const x0 = Math.min(...hits.map(b => b.x)), y0 = Math.min(...hits.map(b => b.y)), x1 = Math.max(...hits.map(b => b.x + b.w)), y1 = Math.max(...hits.map(b => b.y + b.h));
  const fhs = hits.map(b => b.fh).sort((a, b) => a - b), size = Math.round(fhs[fhs.length >> 1] * 10) / 10;
  snapshot();
  addAnnot(i, { type: 'rect', kind: 'white', x: x0 - 1.5, y: y0 - 1, w: x1 - x0 + 3, h: y1 - y0 + 2, color: sampleColor(i, x0 - 3, y0 - 2) }, false);
  const a = addAnnot(i, { type: 'text', x: x0, y: y0 + size * .02, w: Math.max(60, x1 - x0 + 24), text, font: 'schibsted-grotesk', size, color: '#14171F', bold: false });
  ED.tool = null; setTool(null); select(i, a.id); beginEdit(i, a, true);
}
async function placeImage(url, alt, maxW = 220) {
  const im = await loadImage(url); const i = ED.cur, p = ED.doc.pages[i], c = viewCenter(i);
  const w = Math.min(maxW, p.w * .6, im.naturalWidth), hh = w * im.naturalHeight / im.naturalWidth;
  const k = uid(); ED.doc.images[k] = url; snapshot(); setTool(null);
  addAnnot(i, { type: 'image', img: k, alt, x: c.x - w / 2, y: c.y - hh / 2, w, h: hh });
}
async function normalizeImage(file, max = 2000) {
  const url = await readAsDataURL(file); const im = await loadImage(url);
  const png = /png|gif|webp|svg/.test(file.type); const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  if (k === 1 && /image\/(png|jpeg)/.test(file.type)) return url;
  const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL(png ? 'image/png' : 'image/jpeg', .9);
}

/* ---------- building the PDF ---------- */
const mInv = T => { const [a, b, c, d, e, f] = T, det = a * d - b * c; return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]; };
const mMul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const hexRgb = hex => { const n = parseInt(hex.slice(1), 16); return PDFLib.rgb((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
let mctx; const measureCtx = () => mctx || (mctx = document.createElement('canvas').getContext('2d'));
function wrapText(a) {
  const ctx = measureCtx(); ctx.font = cssFont(a); const out = [];
  for (const para of a.text.split('\n')) {
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      if (ctx.measureText(line + word).width <= a.w + .5 || !line) {
        if (!line && ctx.measureText(word).width > a.w) { let cur = ''; for (const ch of word) { if (ctx.measureText(cur + ch).width > a.w && cur) { out.push(cur); cur = ch; } else cur += ch; } line = cur; }
        else line += word;
      } else { out.push(line.replace(/\s+$/, '')); line = word.trim() ? word : ''; }
    }
    out.push(line.replace(/\s+$/, ''));
  }
  const width = Math.max(1, ...out.map(l => ctx.measureText(l).width));
  const m = ctx.measureText('Hg'); const asc = m.fontBoundingBoxAscent ?? a.size * .9, desc = m.fontBoundingBoxDescent ?? a.size * .25;
  return { lines: out, boxW: out.length > 1 ? Math.max(a.w, width) : width, lh: a.size * 1.3, asc, desc };
}
function textToPng(a, W) {
  const k = 4, c = document.createElement('canvas'); c.width = Math.ceil(W.boxW * k) + 2; c.height = Math.ceil(W.lines.length * W.lh * k) + 2;
  const ctx = c.getContext('2d'); ctx.scale(k, k); ctx.font = cssFont(a); ctx.fillStyle = a.color; ctx.textBaseline = 'alphabetic';
  const rtl = isRTL(a.text); if (rtl) { ctx.direction = 'rtl'; ctx.textAlign = 'right'; }
  W.lines.forEach((l, n) => ctx.fillText(l, rtl ? W.boxW : 0, n * W.lh + (W.lh - (W.asc + W.desc)) / 2 + W.asc));
  return c.toDataURL('image/png');
}
async function buildPdf(doc, idxs, step) {
  const { PDFDocument, degrees, pushGraphicsState, popGraphicsState, concatTransformationMatrix, BlendMode, LineCapStyle } = PDFLib;
  const out = await PDFDocument.create(); out.registerFontkit(fontkit);
  const srcs = {}, fonts = {}, imgs = {}; const list = idxs || doc.pages.map((_, i) => i);
  await document.fonts.ready;
  const getFont = async (id, bold) => { const k = id + (bold && fontById(id).bold ? 'b' : ''); return fonts[k] || (fonts[k] = await out.embedFont(await getFontBytes(id, bold), { subset: false, features: { liga: false, clig: false, calt: false, rlig: false, rvrn: false, dlig: false } })); };
  const getImg = async url => imgs[url] || (imgs[url] = url.startsWith('data:image/png') ? await out.embedPng(dataURLBytes(url)) : await out.embedJpg(dataURLBytes(url)));
  for (let k = 0; k < list.length; k++) {
    const p = doc.pages[list[k]]; if (step) step(`Page ${k + 1} of ${list.length}`, k / list.length);
    if (k % 3 === 2) await sleep(0);
    const redacts = p.annots.filter(a => a.type === 'rect' && a.kind === 'redact'); let page, M = null;
    if (p.s < 0) { page = out.addPage([p.w, p.h]); page.setRotation(degrees(p.rot)); }
    else if (redacts.length) {                         // burn redactions into a picture so the words are really gone
      const z = Math.min(3, 2600 / Math.max(p.w, p.h)); const c = await rasterBase(doc, p, z); const ctx = c.getContext('2d'); ctx.fillStyle = '#000';
      for (const r of redacts) ctx.fillRect(r.x * z, r.y * z, r.w * z, r.h * z);
      const jpg = await out.embedJpg(dataURLBytes(c.toDataURL('image/jpeg', .92)));
      page = out.addPage([p.w, p.h]); page.drawImage(jpg, { x: 0, y: 0, width: p.w, height: p.h }); page.setRotation(degrees(p.rot));
    } else {
      if (!srcs[p.s]) srcs[p.s] = await PDFDocument.load(doc.sources[p.s].bytes, { ignoreEncryption: true });
      const [cp] = await out.copyPages(srcs[p.s], [p.i]); page = out.addPage(cp);
      page.setRotation(degrees((page.getRotation().angle + p.rot) % 360));
      const pj = await doc.sources[p.s].pdf.getPage(p.i + 1); M = mMul(mInv(pj.getViewport({ scale: 1 }).transform), [1, 0, 0, -1, 0, p.h]);
    }
    const todo = p.annots.filter(a => !(a.kind === 'redact' && p.s >= 0));
    if (!todo.length && !doc.wm && !doc.pn && !(p.ocr && p.ocr.length)) continue;
    page.pushOperators(pushGraphicsState()); if (M) page.pushOperators(concatTransformationMatrix(...M));
    if (doc.wm && doc.wm.text) {
      const a = { text: doc.wm.text, font: 'schibsted-grotesk', bold: true, size: doc.wm.size, color: doc.wm.color, w: 1e5 };
      const th = 35 * Math.PI / 180, cx = p.w / 2, cy = p.h / 2; let W, H;
      if (isComplex(a.text)) { const wr = wrapText(a); const im = await getImg(textToPng(a, wr)); W = wr.boxW; H = wr.lh;
        page.drawImage(im, { x: cx - Math.cos(th) * W / 2 + Math.sin(th) * H / 2, y: cy - Math.sin(th) * W / 2 - Math.cos(th) * H / 2, width: W, height: H, rotate: degrees(35), opacity: doc.wm.op });
      } else { const f = await getFont(a.font, true); W = f.widthOfTextAtSize(a.text, a.size); H = a.size * .7;
        page.drawText(a.text, { x: cx - Math.cos(th) * W / 2 + Math.sin(th) * H / 2, y: cy - Math.sin(th) * W / 2 - Math.cos(th) * H / 2, size: a.size, font: f, color: hexRgb(a.color), opacity: doc.wm.op, rotate: degrees(35) }); }
    }
    for (const a of todo) {
      let rr = null; if (a.rot && a.type !== 'ink') { if (a.type === 'text') { try { await document.fonts.load(cssFont(a), a.text.slice(0, 20) || 'a'); } catch (e) {} }
        const c = annotCenter(a), f = -a.rot * Math.PI / 180, cs = Math.cos(f), sn = Math.sin(f), cx = c.x, cy = p.h - c.y; rr = [cs, sn, -sn, cs, cx - cs * cx + sn * cy, cy - sn * cx - cs * cy]; page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...rr)); }
      if (a.type === 'rect') page.drawRectangle({ x: a.x, y: p.h - a.y - a.h, width: a.w, height: a.h, color: hexRgb(a.color), opacity: a.op ?? 1, blendMode: a.kind === 'hl' ? BlendMode.Multiply : undefined });
      else if (a.type === 'ink') for (const path of a.paths) page.drawSvgPath(pathD(path), { x: 0, y: p.h, borderColor: hexRgb(a.color), borderWidth: a.width, borderLineCap: LineCapStyle.Round, borderOpacity: a.op ?? 1, blendMode: a.op ? BlendMode.Multiply : undefined });
      else if (a.type === 'image') page.drawImage(await getImg(doc.images[a.img]), { x: a.x, y: p.h - a.y - a.h, width: a.w, height: a.h });
      else if (a.type === 'note') { page.drawRectangle({ x: a.x, y: p.h - a.y - a.h, width: a.w, height: a.h, color: hexRgb(a.color) });
        await putText({ text: a.text, font: 'schibsted-grotesk', bold: false, size: 9, color: '#2A2100', x: a.x + 7, y: a.y + 6, w: Math.max(20, a.w - 14) }, Math.max(1, Math.floor((a.h - 10) / 11.7))); }
      else if (a.type === 'stamp') { const f = await getFont('schibsted-grotesk', true), size = a.h * .5, tw = f.widthOfTextAtSize(a.text, size);
        page.drawRectangle({ x: a.x + 1, y: p.h - a.y - a.h + 1, width: a.w - 2, height: a.h - 2, borderColor: hexRgb(a.color), borderWidth: 2 });
        if (!isComplex(a.text)) page.drawText(a.text, { x: a.x + (a.w - tw) / 2, y: p.h - (a.y + a.h / 2 + size * .36), size, font: f, color: hexRgb(a.color) }); }
      else if (a.type === 'text') await putText(a);
      if (rr) page.pushOperators(popGraphicsState());
    }
    async function putText(a, maxLines) {
      {
        await document.fonts.load(cssFont(a), a.text.slice(0, 20) || 'a'); const W = wrapText(a); if (maxLines) W.lines = W.lines.slice(0, maxLines); let vector = !isComplex(a.text), f;
        if (vector) { try { f = await getFont(a.font, a.bold); const cs = f._cs || (f._cs = new Set(f.getCharacterSet())); for (const ch of a.text) if (ch !== '\n' && !cs.has(ch.codePointAt(0))) { vector = false; break; } } catch (e) { vector = false; } }
        if (vector) W.lines.forEach((l, n) => { if (l) page.drawText(l, { x: a.x, y: p.h - (a.y + n * W.lh + (W.lh - (W.asc + W.desc)) / 2 + W.asc), size: a.size, font: f, color: hexRgb(a.color) }); });
        else page.drawImage(await getImg(textToPng(a, W)), { x: a.x, y: p.h - a.y - W.lines.length * W.lh, width: W.boxW + .5, height: W.lines.length * W.lh + .5 });
      }
    }
    if (p.ocr && p.ocr.length) { const hf = fonts._h || (fonts._h = await out.embedFont(PDFLib.StandardFonts.Helvetica));   // invisible text over a scan, so it can be searched and copied
      for (const w of p.ocr) { if (/[^\x20-\x7E\xA0-\xFF]/.test(w.t)) continue; const size = Math.max(4, w.h * .82), tw = hf.widthOfTextAtSize(w.t, size) || 1;
        try { page.drawText(w.t, { x: w.x, y: p.h - w.y - w.h * .82, size, font: hf, opacity: 0 }); } catch (e) {} } }
    if (doc.pn) { const f = await getFont('schibsted-grotesk', false), t = String(k + doc.pn.start), w = f.widthOfTextAtSize(t, 10);
      page.drawText(t, { x: doc.pn.pos === 'br' ? p.w - 28 - w : (p.w - w) / 2, y: 20, size: 10, font: f, color: hexRgb('#333333') }); }
    page.pushOperators(popGraphicsState());
  }
  out.setTitle(doc.name); out.setCreator('Docsmith'); out.setProducer('Docsmith');
  if (step) step('Finishing', 1);
  return out.save();
}

/* ---------- wiring ---------- */
function initEditor() {
  const v = $('#viewer');
  v.addEventListener('pointerdown', onViewerDown); v.addEventListener('click', onViewerClick);
  let pinch = null; const dist = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  v.addEventListener('touchstart', e => { if (e.touches.length === 2 && ED.doc) pinch = { d: dist(e), z: ED.zoom }; }, { passive: true });
  v.addEventListener('touchmove', e => { if (!pinch || e.touches.length !== 2) return; e.preventDefault(); const z = clamp(pinch.z * dist(e) / pinch.d, .5, 4); if (!pinch.q) { pinch.q = 1; requestAnimationFrame(() => { if (pinch) { pinch.q = 0; setZoom(pinch.nz); } }); } pinch.nz = z; }, { passive: false });
  v.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; }, { passive: true });
  v.addEventListener('scroll', () => { if (!updateCur.q) { updateCur.q = 1; requestAnimationFrame(() => { updateCur.q = 0; if (ED.doc) updateCur(); }); } }, { passive: true });
  v.addEventListener('keydown', e => { if (!ED.sel || ED.editing) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeAnnot(ED.sel.i, ED.sel.id); } });
  $('#btnBack').onclick = closeEditor; $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
  $('#zIn').onclick = () => setZoom(ED.zoom * 1.25); $('#zOut').onclick = () => setZoom(ED.zoom / 1.25);
  $('#zLabel').onclick = () => setZoom(1);
  $('#btnExport').onclick = () => exportSheet();
  $('#docName').onclick = renameDoc;
  $$('.dock button').forEach(b => b.onclick = () => dockTool(b.dataset.tool));
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (ED.doc && !ED.editing) buildViewer(true); }, 250); });
}
async function renameDoc() {
  const n = await dialog({ title: 'Rename file', input: ED.doc.name, ok: 'Rename' }); if (!n) return;
  ED.doc.name = safeName(n); setName(true); persistSoon();
}
async function dockTool(t) {
  if (t === 'text') return setTool(ED.tool === 'text' ? null : 'text');
  if (t === 'mark') return setTool(DRAG_TOOLS.includes(ED.tool) && ED.tool !== 'retext' ? null : 'pen');
  setTool(null);
  if (t === 'sign') return signSheet();
  if (t === 'pages') return pagesSheet();
  if (t === 'more') return moreSheet();
  if (t === 'image') {
    const [f] = await pickFiles('image/*'); if (!f) return;
    try { await busy('Adding image', async () => placeImage(await normalizeImage(f), f.name)); } catch (e) { toast(e.message); }
  }
}
