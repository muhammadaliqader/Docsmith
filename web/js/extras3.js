'use strict';
/* extras 3: crop and resize, headers and footers, links, bookmarks, Excel, forms, templates, ID cards, folders and tags, QR codes. */
Object.assign(ICONS, {
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  tag: '<path d="M4 4h7l9 9-7 7-9-9zM8 8h.01"/>', table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  bookmark: '<path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z"/>', qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2"/>',
  form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>', idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="11" r="2"/><path d="M5.500 16c.5-1.500 5.500-1.500 6 0M14 10h4M14 14h3"/>',
  template: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M10 9v12"/>', resize: '<path d="M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7"/>', hf: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 6.500h8M8 17.500h8"/>',
});
document.head.append(h('style', {}, `
.sheet.on .body>.opt{animation:fadeup calc(var(--k)*.34s) var(--out) both}
.sheet.on .body>.opt:nth-child(2){animation-delay:calc(var(--k)*.03s)}.sheet.on .body>.opt:nth-child(3){animation-delay:calc(var(--k)*.06s)}.sheet.on .body>.opt:nth-child(4){animation-delay:calc(var(--k)*.09s)}.sheet.on .body>.opt:nth-child(5){animation-delay:calc(var(--k)*.12s)}.sheet.on .body>.opt:nth-child(6){animation-delay:calc(var(--k)*.15s)}.sheet.on .body>.opt:nth-child(n+7){animation-delay:calc(var(--k)*.18s)}
.fchips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0}.fchips::-webkit-scrollbar{display:none}
.fchips button{flex:none;min-height:40px;padding:0 14px;border-radius:20px;background:var(--sf);font-weight:700;font-size:.8rem;display:inline-flex;align-items:center;gap:6px;transition:background calc(var(--k)*.2s),color calc(var(--k)*.2s),transform calc(var(--k)*.15s) var(--ease)}
.fchips button:active{transform:scale(.94)}.fchips button[aria-pressed=true]{background:var(--ink);color:var(--bg)}.fchips svg{width:16px;height:16px}
.tpl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.tpl button{min-height:92px;border-radius:18px;background:var(--bg);padding:12px;text-align:left;display:flex;flex-direction:column;justify-content:space-between;gap:6px;transition:transform calc(var(--k)*.15s) var(--ease);animation:fadeup calc(var(--k)*.3s) var(--out) both;position:relative}
.tpl button:active{transform:scale(.96)}.tpl b{font-size:.88rem}.tpl small{color:var(--mute);font-size:.72rem;line-height:1.25}
`));
const pid = p => p.pid || (p.pid = uid());
const optRow = (icn, t, s, on) => h('button', { class: 'opt', onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), s ? h('small', {}, s) : null));

/* ---------- keep document extras (header/footer, bookmarks) with the file ---------- */
{ const pp = persist; persist = async function () { const d = ED.doc; await pp(); if (!d || (!d.hf && !(d.marks && d.marks.length))) return; try { const rec = await DB.get('data', d.id); if (rec) { rec.x = { hf: d.hf || null, marks: d.marks || [] }; await DB.put('data', rec); } } catch (e) {} }; }
{ const ls = loadStored; loadStored = async function (meta) { const doc = await ls(meta); try { const rec = await DB.get('data', meta.id); if (rec && rec.x) { doc.hf = rec.x.hf || null; doc.marks = rec.x.marks || []; } } catch (e) {} return doc; }; }

/* ---------- headers and footers ---------- */
const HF_SLOTS = [['hl', 'Top left'], ['hc', 'Top centre'], ['hr', 'Top right'], ['fl', 'Bottom left'], ['fc', 'Bottom centre'], ['fr', 'Bottom right']];
const hasHF = hf => hf && HF_SLOTS.some(([k]) => hf[k]);
function hfText(t, doc, n, N) { return t.replace(/\{page\}/gi, n).replace(/\{pages\}/gi, N).replace(/\{date\}/gi, new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })).replace(/\{name\}/gi, doc.name); }
function hfPlaced(doc, p, n, N) {
  const ctx = measureCtx(), out = []; ctx.font = `400 9px 'Schibsted Grotesk'`;
  for (const [k] of HF_SLOTS) { if (!doc.hf[k]) continue; const text = hfText(doc.hf[k], doc, n, N), w = ctx.measureText(text).width;
    out.push({ text, x: k[1] === 'l' ? 36 : k[1] === 'c' ? (p.w - w) / 2 : p.w - 36 - w, y: k[0] === 'h' ? 20 : p.h - 32 }); }
  return out;
}
{ const dd = drawDeco; drawDeco = function (i) { dd(i); const E = ED.els[i], d = ED.doc, p = d.pages[i]; if (!E || !hasHF(d.hf)) return;
  for (const t of hfPlaced(d, p, i + 1, d.pages.length)) E.layer.prepend(h('div', { class: 'deco', style: { position: 'absolute', left: t.x + 'px', top: t.y + 'px', font: `400 9px 'Schibsted Grotesk'`, lineHeight: '1.3', color: '#333', whiteSpace: 'nowrap', pointerEvents: 'none' } }, t.text)); }; }
function hfSheet() {
  const cur = ED.doc.hf || {}, inputs = {};
  const rows = HF_SLOTS.map(([k, label]) => h('label', { class: 'f' }, label, inputs[k] = h('input', { type: 'text', value: cur[k] || '', 'aria-label': label })));
  const apply = v => { ED.doc.hf = v; ED.els.forEach((_, i) => drawDeco(i)); changed(); closeSheet(); toast(v ? 'Header and footer added' : 'Header and footer removed', { check: true }); };
  openSheet('Header and footer', [h('small', { style: { color: 'var(--mute)' } }, 'Shown on every page. You can type {page}, {pages}, {date} or {name} and the app fills them in.'), ...rows,
    h('div', { style: { display: 'flex', gap: '8px' } }, hasHF(ED.doc.hf) ? h('button', { class: 'btn', style: { flex: 1 }, onclick: () => apply(null) }, 'Remove') : null, h('button', { class: 'btn pri', style: { flex: 2 }, onclick: () => { const v = {}; HF_SLOTS.forEach(([k]) => { const t = inputs[k].value.trim(); if (t) v[k] = t; }); apply(hasHF(v) ? v : null); } }, 'Apply'))]);
}

/* ---------- building: header/footer in, then links and bookmarks added to the finished file ---------- */
async function outSpace(pj, k, p) { const pg = await pj.getPage(k + 1); return pg.getViewport({ scale: 1, rotation: ((pg.rotate - (p.rot || 0)) % 360 + 360) % 360 }); }
{ const bp = buildPdf; buildPdf = async function (doc, idxs, step) {
  const list = idxs || doc.pages.map((_, i) => i); let d = doc;
  if (hasHF(doc.hf)) { try { await document.fonts.load(`400 9px 'Schibsted Grotesk'`); } catch (e) {} d = { ...doc, pages: doc.pages.slice() };
    list.forEach((pi, k) => { const p = doc.pages[pi]; d.pages[pi] = { ...p, annots: [...hfPlaced(doc, p, k + 1, list.length).map(t => ({ type: 'text', id: 'hf', x: t.x, y: t.y, w: p.w, text: t.text, font: 'schibsted-grotesk', size: 9, color: '#333333', bold: false })), ...p.annots] }; }); }
  let bytes = await bp(d, idxs, step);
  const links = list.some(pi => doc.pages[pi].annots.some(a => a.kind === 'link' && a.url)), marks = (doc.marks || []).filter(m => list.some(pi => doc.pages[pi].pid === m.pid));
  if (!links && !marks.length) return bytes;
  try {
    const { PDFDocument, PDFName, PDFString, PDFHexString } = PDFLib, out = await PDFDocument.load(bytes), pj = await loadPdfjs(new Uint8Array(bytes)), cx = out.context;
    try { for (let k = 0; k < list.length; k++) { const p = doc.pages[list[k]], ls = p.annots.filter(a => a.kind === 'link' && a.url); if (!ls.length) continue; const vp = await outSpace(pj, k, p), page = out.getPage(k);
      for (const a of ls) { const [x1, y1] = vp.convertToPdfPoint(a.x, a.y), [x2, y2] = vp.convertToPdfPoint(a.x + a.w, a.y + a.h);
        const ref = cx.register(cx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)], Border: [0, 0, 0], A: cx.obj({ Type: 'Action', S: 'URI', URI: PDFString.of(a.url) }) }));
        const arr = page.node.lookup(PDFName.of('Annots')); if (arr && arr.push) arr.push(ref); else page.node.set(PDFName.of('Annots'), cx.obj([ref])); } } } finally { pj.destroy(); }
    if (marks.length) { const root = cx.nextRef(), refs = marks.map(() => cx.nextRef());
      marks.forEach((m, n) => { const k = list.findIndex(pi => doc.pages[pi].pid === m.pid), o = { Title: PDFHexString.fromText(m.title), Parent: root, Dest: cx.obj([out.getPage(k).ref, PDFName.of('Fit')]) }; if (n) o.Prev = refs[n - 1]; if (n < marks.length - 1) o.Next = refs[n + 1]; cx.assign(refs[n], cx.obj(o)); });
      cx.assign(root, cx.obj({ Type: 'Outlines', First: refs[0], Last: refs[refs.length - 1], Count: marks.length })); out.catalog.set(PDFName.of('Outlines'), root); }
    bytes = await out.save();
  } catch (e) { console.warn('links/bookmarks skipped', e); }
  return bytes;
}; }

/* ---------- links ---------- */
GROUPS[2][2].push('link'); TOOLINFO.link = ['link', 'Web link']; DRAG_TOOLS.push('link', 'crop');
const cleanUrl = u => { u = (u || '').trim(); if (!u) return ''; if (!/^(https?:|mailto:|tel:)/i.test(u)) u = 'https://' + u; return u; };
function dragBox(i, P0, done) {
  const E = ED.els[i], box = h('div', { class: 'drawbox' }); E.layer.append(box); let R = { x: P0.x, y: P0.y, w: 0, h: 0 };
  gesture(ev => { const P = toPage(i, ev); R = { x: Math.min(P.x, P0.x), y: Math.min(P.y, P0.y), w: Math.abs(P.x - P0.x), h: Math.abs(P.y - P0.y) }; Object.assign(box.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px' }); }, () => { box.remove(); if (R.w >= 6 && R.h >= 6) done(R); });
}
{ const sd = startDraw; startDraw = function (i, P0) {
  if (ED.tool === 'link') return dragBox(i, P0, async R => { setTool(null); const u = cleanUrl(await dialog({ title: 'Where should this link go?', body: 'A web address, for example a menu or a map location.', input: 'https://', ok: 'Add link' })); if (!u || u === 'https://') return; snapshot(); addAnnot(i, { type: 'rect', kind: 'link', ...R, color: '#1F4FFF', op: .14, url: u }); toast('Link added. It works in the exported PDF.', { check: true }); });
  if (ED.tool === 'crop') return dragBox(i, P0, async R => { setTool(null); if (await dialog({ title: 'Crop this page?', body: 'Everything outside the box is removed. Marks you added on this page become part of it. Undo brings the page back.', ok: 'Crop' })) cropPage(i, R); });
  return sd(i, P0); }; }
{ const tb = toolBar; toolBar = function () { if (ED.tool === 'crop') return bar([{ ic: 'close', label: 'Cancel crop', on: () => setTool(null) }, '|', { note: 'Drag a box around the part to keep' }]);
  tb(); const r = $('#ctx .r:last-child'); if (!r) return;
  if (ED.tool === 'link') { $$('.dot', r).forEach(d => d.parentNode.remove()); r.append(h('span', { style: { padding: '0 10px', fontSize: '.8rem', fontWeight: 600, whiteSpace: 'nowrap' } }, 'Drag over the words')); }
  if (['check', 'cross', 'date', 'stamp'].includes(ED.tool)) { const b = h('button', { 'aria-label': 'QR code', html: ic('qr'), onclick: () => qrSheet() }); r.insertBefore(b, r.querySelector('.sep')); } }; }
{ const sb = selectionBar; selectionBar = function () { sb(); if (ED.tool || !ED.sel || ED.multi) return; const a = findAnnot(ED.sel.i, ED.sel.id), r = $('#ctx .r:last-child'); if (!a || a.kind !== 'link' || !r) return;
  const sw = r.querySelector('.sw'); if (sw) sw.parentNode.remove();
  r.prepend(h('a', { href: a.url, target: '_blank', rel: 'noopener', 'aria-label': 'Open link', style: { color: 'inherit', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0 10px', height: '44px', fontSize: '.8rem', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap', maxWidth: '150px', overflow: 'hidden' }, html: ic('link') }, a.url.replace(/^https?:\/\//, '').slice(0, 18)),
    h('button', { 'aria-label': 'Change link', html: ic('edit'), onclick: async () => { const u = cleanUrl(await dialog({ title: 'Change link', input: a.url, ok: 'Save' })); if (u) { snapshot(); a.url = u; changed(); selectionBar(); } } })); }; }

/* ---------- bookmarks ---------- */
function bookmarkSheet() {
  const d = ED.doc; d.marks = d.marks || []; const list = h('div', { class: 'list' });
  const live = d.marks.filter(m => d.pages.some(p => p.pid === m.pid));
  if (!live.length) list.append(h('div', { class: 'empty' }, 'No bookmarks yet. Add one to jump back to an important page. They are also saved into the exported PDF.'));
  live.forEach(m => { const k = d.pages.findIndex(p => p.pid === m.pid);
    list.append(h('div', { class: 'opt', style: { paddingRight: '2px' } }, h('button', { style: { display: 'flex', gap: '12px', alignItems: 'center', flex: 1, textAlign: 'left', minHeight: '48px', minWidth: 0 }, onclick: () => { closeSheet(); ED.els[k].outer.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); } }, h('span', { class: 'oi' }, String(k + 1)), h('span', { class: 'grow' }, h('b', {}, m.title), h('small', {}, 'Page ' + (k + 1)))),
      h('button', { class: 'ibtn', style: { background: 'none', color: 'var(--danger)' }, 'aria-label': 'Delete bookmark ' + m.title, html: ic('trash'), onclick: async () => { if (!await confirmDel('Delete this bookmark?', `"${m.title}" will be removed. The page itself stays.`)) return; d.marks = d.marks.filter(x => x !== m); changed(); bookmarkSheet(); } }))); });
  openSheet('Bookmarks', [list, h('button', { class: 'btn pri', html: ic('plus') + `<span>Bookmark page ${ED.cur + 1}</span>`, onclick: async () => { const t = await dialog({ title: 'Name this bookmark', input: 'Page ' + (ED.cur + 1), ok: 'Add' }); if (!t) return; d.marks.push({ title: t, pid: pid(d.pages[ED.cur]) }); d.marks.sort((a, b) => d.pages.findIndex(p => p.pid === a.pid) - d.pages.findIndex(p => p.pid === b.pid)); changed(); bookmarkSheet(); } })]);
}

/* ---------- crop and resize (the page is rebuilt, so every viewer shows it the same) ---------- */
async function swapPage(i, bytes) { const doc = ED.doc, old = doc.pages[i], [np] = await addSource(doc, new Uint8Array(bytes)); np.pid = pid(old); doc.pages[i] = np; }
async function cropPage(i, R) {
  try { await busy('Cropping the page', async () => { const doc = ED.doc, p = doc.pages[i], bytes = await buildPdf({ ...doc, hf: null, wm: null, pn: null, marks: [] }, [i]), out = await PDFLib.PDFDocument.load(bytes), pj = await loadPdfjs(new Uint8Array(bytes)); let box;
      try { const vp = await outSpace(pj, 0, p), [x1, y1] = vp.convertToPdfPoint(clamp(R.x, 0, p.w), clamp(R.y, 0, p.h)), [x2, y2] = vp.convertToPdfPoint(clamp(R.x + R.w, 0, p.w), clamp(R.y + R.h, 0, p.h)); box = [Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)]; } finally { pj.destroy(); }
      const pg = out.getPage(0); pg.setMediaBox(...box); pg.setCropBox(...box); snapshot(); await swapPage(i, await out.save()); });
    buildViewer(true); changed(); toast('Page cropped', { check: true, action: undo }); }
  catch (e) { dialog({ title: 'This page could not be cropped', body: (e && e.message) || 'Please try again.', cancel: null }); }
}
const SIZES = { a4: [595.28, 841.89, 'A4'], letter: [612, 792, 'Letter'], a5: [419.53, 595.28, 'A5'], legal: [612, 1008, 'Legal'] };
async function resizePages(idxs, key) {
  try { await busy('Resizing', async step => { const doc = ED.doc, { PDFDocument, degrees } = PDFLib; snapshot();
      for (let n = 0; n < idxs.length; n++) { const i = idxs[n], p = doc.pages[i]; step(`Page ${n + 1} of ${idxs.length}`, n / idxs.length);
        const bytes = await buildPdf({ ...doc, hf: null, wm: null, pn: null, marks: [] }, [i]), src = await PDFDocument.load(bytes), rot = ((src.getPage(0).getRotation().angle % 360) + 360) % 360, nd = await PDFDocument.create(), [em] = await nd.embedPdf(bytes, [0]);
        const dw = rot % 180 ? em.height : em.width, dh = rot % 180 ? em.width : em.height; let [W, H] = SIZES[key]; if (dw > dh) [W, H] = [H, W];
        const s = Math.min(W / dw, H / dh), ox = (W - dw * s) / 2, oy = (H - dh * s) / 2, pg = nd.addPage([W, H]);
        const at = rot === 90 ? [ox, oy + dh * s] : rot === 180 ? [ox + dw * s, oy + dh * s] : rot === 270 ? [ox + dw * s, oy] : [ox, oy];
        pg.drawPage(em, { x: at[0], y: at[1], xScale: s, yScale: s, rotate: degrees(-rot) }); await swapPage(i, await nd.save()); } });
    buildViewer(true); changed(); toast(`${idxs.length === 1 ? 'Page' : idxs.length + ' pages'} resized to ${SIZES[key][2]}`, { check: true, action: undo }); }
  catch (e) { dialog({ title: 'The pages could not be resized', body: (e && e.message) || 'Please try again.', cancel: null }); }
}
function resizeSheet() {
  let key = 'a4', all = ED.doc.pages.length > 1;
  openSheet('Crop and resize', [optRow('crop', 'Crop this page', 'Drag a box around the part to keep', () => { closeSheet(); setTool('crop'); }), h('b', {}, 'Change paper size'),
    segPick('Paper size', Object.entries(SIZES).map(([k, v]) => [k, v[2]]), key, v => { key = v; }), ED.doc.pages.length > 1 ? segPick('Which pages', [[true, 'All pages'], [false, 'This page only']], all, v => { all = v; }) : null,
    h('small', { style: { color: 'var(--mute)' } }, 'The page is fitted inside the new size without stretching. Marks you added become part of the page.'),
    h('button', { class: 'btn pri', onclick: () => { closeSheet(); resizePages(all ? ED.doc.pages.map((_, i) => i) : [ED.cur], key); } }, 'Resize')]);
}

/* ---------- form filling ---------- */
function fieldKind(f) { const L = PDFLib; return f instanceof L.PDFTextField ? 'text' : f instanceof L.PDFCheckBox ? 'check' : f instanceof L.PDFDropdown ? 'drop' : f instanceof L.PDFRadioGroup ? 'radio' : f instanceof L.PDFOptionList ? 'list' : null; }
async function readForms() {
  const out = []; for (const src of ED.doc.sources) { if (src.noForm) continue; const base = src.orig || src.bytes; if (base.length > 20e6) continue;
    try { const d = await PDFLib.PDFDocument.load(base, { ignoreEncryption: true }), fields = d.getForm().getFields().map(f => ({ f, kind: fieldKind(f), name: f.getName() })).filter(x => x.kind); if (fields.length) out.push({ src, d, fields }); else src.noForm = true; } catch (e) { src.noForm = true; } }
  return out;
}
async function formSheet() {
  closeSheet();
  let forms; try { forms = await busy('Looking for form fields', readForms); } catch (e) { forms = []; }
  if (!forms.length) return dialog({ title: 'No fillable fields here', body: 'This file has no built-in form boxes. Use Text to type anywhere on the page, and the tick stamp for checkboxes.', cancel: null });
  const body = [h('small', { style: { color: 'var(--mute)' } }, 'Fill in the boxes, then apply. You can come back and change the answers while this file is open.')], get = [];
  for (const F of forms) { F.src.vals = F.src.vals || {};
    for (const x of F.fields) { const v = F.src.vals[x.name], label = x.name.replace(/[_.]+/g, ' '); let el;
      if (x.kind === 'text') { let cur = v; if (cur == null) { try { cur = x.f.getText() || ''; } catch (e) { cur = ''; } } el = h('input', { type: 'text', value: cur, 'aria-label': label }); get.push(() => { x.f.setText(el.value); F.src.vals[x.name] = el.value; }); body.push(h('label', { class: 'f' }, label, el)); }
      else if (x.kind === 'check') { let on = v == null ? x.f.isChecked() : v; body.push(toggleRow(label, '', on, nv => { on = nv; })); get.push(() => { on ? x.f.check() : x.f.uncheck(); F.src.vals[x.name] = on; }); }
      else { const opts = x.f.getOptions(); let cur = v; if (cur == null) { try { const s = x.f.getSelected(); cur = Array.isArray(s) ? s[0] : s; } catch (e) {} } el = h('select', { 'aria-label': label, style: { minHeight: '48px', borderRadius: '14px', border: '1.5px solid var(--line)', background: 'var(--bg)', color: 'var(--ink)', font: 'inherit', padding: '0 12px' } }, h('option', { value: '' }, 'Choose…'), ...opts.map(o => h('option', { value: o, selected: o === cur }, o)));
        get.push(() => { if (el.value) x.f.select(el.value); F.src.vals[x.name] = el.value; }); body.push(h('label', { class: 'f' }, label, el)); } } }
  const apply = async () => { closeSheet();
    try { await busy('Filling the form', async () => { get.forEach(g => g()); for (const F of forms) { F.d.getForm().flatten(); const nb = new Uint8Array(await F.d.save()); F.src.orig = F.src.orig || F.src.bytes; F.src.bytes = nb; try { F.src.pdf.destroy(); } catch (e) {} F.src.pdf = await loadPdfjs(nb); } ED.doc.pages.forEach(p => { p._t = null; }); });
      buildViewer(true); changed(); toast('Form filled in', { check: true }); }
    catch (e) { dialog({ title: 'The form could not be filled', body: 'Some forms only accept English letters and numbers in their boxes. For other languages, use Text to type on top of the page instead.', cancel: null }); } };
  body.push(h('button', { class: 'btn pri', onclick: apply }, 'Apply to the page')); openSheet('Fill form', body, { full: body.length > 8 });
}

/* ---------- Excel export ---------- */
async function pdfRows(pg) {
  const vp = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(), items = [];
  for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const tx = pdfjsLib.Util.transform(vp.transform, it.transform); items.push({ x: tx[4], y: tx[5], fh: Math.hypot(tx[2], tx[3]) || 10, w: it.width, str: it.str.trim() }); }
  items.sort((a, b) => a.y - b.y || a.x - b.x); const lines = [];
  for (const it of items) { const L = lines[lines.length - 1]; if (L && Math.abs(L.y - it.y) < Math.max(L.fh, it.fh) * .5) L.items.push(it); else lines.push({ y: it.y, fh: it.fh, items: [it] }); }
  const cells = lines.map(L => { L.items.sort((a, b) => a.x - b.x); const out = []; for (const it of L.items) { const last = out[out.length - 1]; if (last && it.x - last.end < it.fh * 1.6) { last.t += (it.x - last.end > it.fh * .2 ? ' ' : '') + it.str; last.end = it.x + it.w; } else out.push({ x: it.x, end: it.x + it.w, t: it.str }); } return out; });
  const starts = []; cells.flat().forEach(c => { if (!starts.some(s => Math.abs(s - c.x) < 14)) starts.push(c.x); }); starts.sort((a, b) => a - b);
  return cells.map(row => { const r = new Array(starts.length).fill(''); row.forEach(c => { let k = 0, best = 1e9; starts.forEach((s, n) => { const d = Math.abs(s - c.x); if (d < best) { best = d; k = n; } }); const num = /^-?[\d,]+(\.\d+)?$/.test(c.t) ? parseFloat(c.t.replace(/,/g, '')) : null; r[k] = r[k] === '' ? (num != null && !isNaN(num) ? num : c.t) : r[k] + ' ' + c.t; }); return r; });
}
async function exportXlsx(name) {
  endEdit();
  try { const blob = await busy('Converting to Excel', async step => { const X = await loadLib('xlsx.mini.min.js', () => window.XLSX), bytes = await buildPdf(ED.doc, null, null), pdf = await loadPdfjs(new Uint8Array(bytes)), wb = X.utils.book_new(); let any = false;
      try { for (let n = 1; n <= pdf.numPages; n++) { step(`Page ${n} of ${pdf.numPages}`, n / pdf.numPages); const rows = await pdfRows(await pdf.getPage(n)); if (rows.length) any = true; X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows.length ? rows : [['']]), 'Page ' + n); } } finally { pdf.destroy(); }
      if (!any) throw new Error('This PDF has no selectable text. Use Scan text (OCR) in More first, then try again.');
      return new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })]); });
    return saveFile(name + '.xlsx', blob); }
  catch (e) { dialog({ title: 'Could not convert to Excel', body: (e && e.message) || 'Please try again.', cancel: null }); }
}

/* ---------- QR codes ---------- */
async function qrPng(text, px = 720) {
  const Q = await loadLib('qrcode.js', () => window.qrcode), q = Q(0, 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(), m = 4, s = Math.max(2, Math.floor(px / (n + m * 2))), c = document.createElement('canvas'); c.width = c.height = (n + m * 2) * s;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + m) * s, (r + m) * s, s, s); return c.toDataURL('image/png');
}
function qrSheet() {
  const inp = h('input', { type: 'text', placeholder: 'Web address, phone number or any text', 'aria-label': 'QR code content', autofocus: true }), prev = h('img', { alt: 'QR code preview', style: { width: '180px', height: '180px', margin: '0 auto', borderRadius: '12px', background: '#fff', display: 'block', imageRendering: 'pixelated' } }); let url = '', t = 0;
  const make = async () => { const v = inp.value.trim(); if (!v) { url = ''; prev.removeAttribute('src'); return; } try { url = await qrPng(v.length > 1200 ? v.slice(0, 1200) : v); prev.src = url; } catch (e) { url = ''; toast('That is too long for a QR code'); } };
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(make, 180); });
  const need = async () => { clearTimeout(t); await make(); if (!url) { toast('Type what the code should open first'); return false; } return true; };
  openSheet('QR code', [inp, prev, h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', style: { flex: 1 }, onclick: async () => { if (await need()) saveFile('QR code.png', new Blob([dataURLBytes(url)])); } }, 'Save picture'),
    ED.doc ? h('button', { class: 'btn pri', style: { flex: 1 }, onclick: async () => { if (!await need()) return; closeSheet(); await placeImage(url, 'QR code', 110); } }, 'Put on page') : null)]);
}

/* ---------- ID card scan ---------- */
async function idFlow() {
  const side = async (label, n) => { toast(label, { ms: 2600 }); const [f] = await pickFiles('image/*'); if (!f) return null; const url = await busy('Opening picture', () => normalizeImage(f, 2400)); window.__scanFilter = 'orig'; try { return await scanEdit(url, n, 2); } finally { window.__scanFilter = null; } };
  try { const front = await side('Choose the photo of the front of the card', 1); if (!front) return; let back = null; await sleep(350);
    if (await dialog({ title: 'Add the back of the card?', body: 'Both sides are placed on one page, ready to print or send.', ok: 'Add the back', cancel: 'Front only' })) back = await side('Now choose the back of the card', 2);
    await busy('Making your document', async () => { const out = await PDFLib.PDFDocument.create(), pg = out.addPage([595.28, 841.89]), put = async (u, top) => { const im = await loadImage(u), e = await out.embedJpg(dataURLBytes(u)), w = 300, hh = Math.min(300, w * im.naturalHeight / im.naturalWidth); pg.drawImage(e, { x: (595.28 - w) / 2, y: 841.89 - top - hh, width: w, height: hh }); };
      await put(front, back ? 150 : 300); if (back) await put(back, 450); await openEditor(await newDoc('ID card ' + new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }), [new Uint8Array(await out.save())])); });
    toast('Card placed on one page', { check: true }); }
  catch (e) { dialog({ title: 'The card could not be scanned', body: (e && e.message) || 'Please try another picture.', cancel: null }); }
}

/* ---------- templates ---------- */
async function tplDoc(draw, land) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib, d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), b = await d.embedFont(StandardFonts.HelveticaBold), W = land ? 841.89 : 595.28, H = land ? 595.28 : 841.89, p = d.addPage([W, H]);
  const T = { W, H, M: 40, ink: rgb(.08, .09, .12), mute: rgb(.42, .45, .52), line: rgb(.72, .75, .82), tint: rgb(.93, .95, .98),
    text(s, x, y, size = 10, bold, color) { p.drawText(String(s), { x, y: H - y, size, font: bold ? b : f, color: color || T.ink }); },
    right(s, x, y, size = 10, bold) { T.text(s, x - (bold ? b : f).widthOfTextAtSize(String(s), size), y, size, bold); },
    hl(x1, x2, y, w = .7) { p.drawLine({ start: { x: x1, y: H - y }, end: { x: x2, y: H - y }, thickness: w, color: T.line }); },
    box(x, y, w, hh, fill) { p.drawRectangle({ x, y: H - y - hh, width: w, height: hh, borderColor: T.line, borderWidth: .8, color: fill }); },
    title(s, sub) { T.text(s, T.M, 62, 24, true); if (sub) T.text(sub, T.M, 82, 10, false, T.mute); return sub ? 104 : 90; },
    field(label, x, y, w) { T.text(label, x, y, 9, false, T.mute); T.hl(x, x + w, y + 20); },
    table(y, heads, widths, rows, rh = 26) { let x = T.M; const tw = W - T.M * 2, ws = widths.map(v => v * tw); T.box(T.M, y, tw, rh, T.tint); heads.forEach((t, n) => { T.text(t, x + 6, y + rh / 2 + 3.5, 9, true); x += ws[n]; });
      for (let r = 0; r < rows; r++) T.box(T.M, y + rh * (r + 1), tw, rh); x = T.M; ws.slice(0, -1).forEach(w => { x += w; p.drawLine({ start: { x, y: H - y }, end: { x, y: H - y - rh * (rows + 1) }, thickness: .8, color: T.line }); }); return y + rh * (rows + 1); },
    checks(x, y, w, n, gap = 26) { for (let k = 0; k < n; k++) { T.box(x, y + k * gap, 13, 13); T.hl(x + 22, x + w, y + k * gap + 13); } } };
  draw(T); return new Uint8Array(await d.save());
}
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], dayW = n => [.3, ...new Array(n).fill(.7 / n)];
const TEMPLATES = [
  ['Kids', 'Reward chart', 'Stars for good habits, all week', 1, T => { const y = T.title('Reward chart', 'Name: ______________________     Week of: ______________'); T.table(y, ['My goals', ...DAYS], dayW(7), 9, 36); T.text('My reward when I reach ______ stars: __________________________________________', T.M, y + 36 * 10 + 30, 11); }],
  ['Kids', 'Homework planner', 'Subject, task, due date, done', 0, T => { const y = T.title('Homework planner', 'Name: ______________________     Week of: ______________'); T.table(y, ['Subject', 'What to do', 'Due', 'Done'], [.2, .52, .16, .12], 22, 28); }],
  ['Kids', 'Reading log', 'Books, pages and minutes', 0, T => { const y = T.title('Reading log', 'Reader: ______________________'); T.table(y, ['Date', 'Book', 'Pages', 'Minutes', 'Signed'], [.15, .45, .12, .13, .15], 22, 28); }],
  ['Kids', 'Handwriting practice', 'Guide lines for neat letters', 0, T => { let y = T.title('Handwriting practice', 'Name: ______________________     Date: ______________'); for (let k = 0; k < 13; k++) { T.hl(T.M, T.W - T.M, y + 10, 1); T.hl(T.M, T.W - T.M, y + 26, .4); T.hl(T.M, T.W - T.M, y + 42, 1); y += 54; } }],
  ['Kids', 'Chore chart', 'Who does what, each day', 1, T => { const y = T.title('Chore chart', 'Week of: ______________'); T.table(y, ['Chore', ...DAYS], dayW(7), 10, 34); }],
  ['Kids', 'School timetable', 'Lessons from Sunday to Thursday', 1, T => { const y = T.title('School timetable', 'Name: ______________________     Class: ______________'); T.table(y, ['Time', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'], [.15, .17, .17, .17, .17, .17], 9, 40); }],
  ['Home', 'Weekly meal planner', 'Breakfast, lunch and dinner', 1, T => { const y = T.title('Weekly meal planner', 'Week of: ______________'); T.table(y, ['Day', 'Breakfast', 'Lunch', 'Dinner', 'Snacks'], [.12, .22, .22, .22, .22], 7, 50); }],
  ['Home', 'Shopping list', 'Two columns of tick boxes', 0, T => { const y = T.title('Shopping list', 'Date: ______________'); const w = (T.W - T.M * 2 - 30) / 2; T.checks(T.M, y, w, 26); T.checks(T.M + w + 30, y, w, 26); }],
  ['Home', 'To-do list', 'Tasks with tick boxes', 0, T => { const y = T.title('To-do list', 'Date: ______________'); T.checks(T.M, y, T.W - T.M * 2, 24, 28); }],
  ['Home', 'Monthly calendar', 'This month, ready to fill in', 1, T => { const now = new Date(), y0 = now.getFullYear(), m = now.getMonth(), y = T.title(now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })), tw = T.W - T.M * 2, cw = tw / 7, first = (new Date(y0, m, 1).getDay() + 6) % 7, days = new Date(y0, m + 1, 0).getDate(), rows = Math.ceil((first + days) / 7), ch = (T.H - y - 60) / rows;
    T.box(T.M, y, tw, 22, T.tint); DAYS.forEach((d, n) => T.text(d, T.M + n * cw + 6, y + 15, 9, true)); for (let r = 0; r < rows; r++) for (let c = 0; c < 7; c++) { T.box(T.M + c * cw, y + 22 + r * ch, cw, ch); const dn = r * 7 + c - first + 1; if (dn >= 1 && dn <= days) T.text(dn, T.M + c * cw + 6, y + 22 + r * ch + 15, 10, true); } }],
  ['Home', 'Monthly budget', 'Planned and actual spending', 0, T => { let y = T.title('Monthly budget', 'Month: ______________'); y = T.table(y, ['Item', 'Planned', 'Actual', 'Difference'], [.46, .18, .18, .18], 20, 26); T.right('Total', T.W - T.M - 220, y + 24, 11, true); T.hl(T.W - T.M - 200, T.W - T.M, y + 26, 1); }],
  ['Work', 'Invoice', 'Items, quantities and totals', 0, T => invoiceTpl(T, 'Invoice', 'Invoice no.')],
  ['Work', 'Quotation', 'A price offer for a customer', 0, T => invoiceTpl(T, 'Quotation', 'Quote no.')],
  ['Work', 'Receipt', 'Proof of payment', 0, T => { const y = T.title('Receipt'); T.field('Receipt no.', T.M, y, 150); T.field('Date', T.W - T.M - 150, y, 150); T.field('Received from', T.M, y + 50, T.W - T.M * 2); T.field('Amount', T.M, y + 100, 200); T.field('Paid by (cash, card, transfer)', T.M + 240, y + 100, T.W - T.M * 2 - 240); T.field('For', T.M, y + 150, T.W - T.M * 2); T.field('Received by', T.M, y + 230, 200); T.field('Signature', T.W - T.M - 200, y + 230, 200); }],
  ['Work', 'Letter', 'Letterhead with space to write', 0, T => { T.text('Your company name', T.M, 60, 18, true); T.text('Address  ·  Phone  ·  Email', T.M, 78, 9, false, T.mute); T.hl(T.M, T.W - T.M, 92, 1.2); T.text('Date:', T.M, 130, 10); T.text('To:', T.M, 160, 10); T.text('Subject:', T.M, 205, 10, true); T.text('Dear', T.M, 245, 10); T.text('Yours sincerely,', T.M, 690, 10); T.hl(T.M, T.M + 180, 750); }],
  ['Work', 'Meeting notes', 'Agenda, notes and actions', 0, T => { let y = T.title('Meeting notes'); T.field('Date', T.M, y, 150); T.field('Place', T.M + 180, y, 150); T.field('Present', T.M, y + 44, T.W - T.M * 2); T.text('Notes', T.M, y + 100, 11, true); for (let k = 0; k < 9; k++) T.hl(T.M, T.W - T.M, y + 128 + k * 26); T.text('Actions', T.M, y + 380, 11, true); T.table(y + 392, ['Action', 'Who', 'By when'], [.56, .22, .22], 7, 26); }],
];
function invoiceTpl(T, title, noLabel) { let y = T.title(title); T.field('From', T.M, y, 230); T.field('To', T.M, y + 46, 230); T.field(noLabel, T.W - T.M - 170, y, 170); T.field('Date', T.W - T.M - 170, y + 46, 170); y = T.table(y + 100, ['Description', 'Qty', 'Unit price', 'Amount'], [.52, .12, .18, .18], 14, 26);
  ['Subtotal', 'VAT', 'Total'].forEach((t, n) => { T.right(t, T.W - T.M - 110, y + 26 + n * 26, n === 2 ? 11 : 10, n === 2); T.hl(T.W - T.M - 96, T.W - T.M, y + 29 + n * 26, n === 2 ? 1.2 : .7); }); T.text('Notes', T.M, y + 26, 9, false, T.mute); T.field('Signature', T.M, T.H - 90, 200); }
async function useTemplate(name, bytes) { closeSheet(); try { await busy('Opening the template', async () => openEditor(await newDoc(name, [bytes]))); } catch (e) { dialog({ title: 'That template could not be opened', body: (e && e.message) || 'Please try again.', cancel: null }); } }
async function templateSheet(cat) {
  const mine = (await DB.get('kv', 'templates')) || []; cat = cat || 'Kids'; const cats = ['Kids', 'Home', 'Work', 'Mine'], grid = h('div', { class: 'tpl' });
  if (cat === 'Mine') { if (!mine.length) grid.append(h('div', { class: 'empty', style: { gridColumn: '1 / -1' } }, 'Nothing saved yet. Open any file, tap More, then Save as template.'));
    mine.forEach((t, n) => grid.append(h('div', { style: { position: 'relative' } }, h('button', { style: { width: '100%', height: '100%' }, onclick: () => useTemplate(t.name, t.bytes) }, h('b', {}, t.name), h('small', {}, `${t.n} page${t.n === 1 ? '' : 's'} · saved by you`)),
      h('button', { class: 'ibtn', style: { position: 'absolute', right: '4px', top: '4px', width: '36px', height: '36px', background: 'none', color: 'var(--danger)' }, 'aria-label': 'Delete template ' + t.name, html: ic('trash'), onclick: async () => { if (!await confirmDel('Delete this template?', `"${t.name}" will be removed from your templates. Files made from it stay.`)) return; mine.splice(n, 1); await DB.put('kv', mine, 'templates'); templateSheet('Mine'); } })))); }
  else TEMPLATES.filter(t => t[0] === cat).forEach((t, n) => grid.append(h('button', { style: { animationDelay: `calc(var(--k)*${n * .04}s)` }, onclick: async () => useTemplate(t[1], await tplDoc(t[4], !!t[3])) }, h('b', {}, t[1]), h('small', {}, t[2]))));
  openSheet('Templates', [h('div', { class: 'fchips', role: 'group', 'aria-label': 'Template groups' }, ...cats.map(c => h('button', { 'aria-pressed': String(c === cat), onclick: () => templateSheet(c) }, c === 'Mine' ? `My templates (${mine.length})` : c))), grid, h('small', { style: { color: 'var(--mute)' } }, 'Each one opens as a new file. Tap Text to type into it, or print it and write by hand.')], { full: true });
}
async function saveAsTemplate() {
  closeSheet();
  const name = await dialog({ title: 'Save as a template', body: 'It is kept under Templates, in My templates, so you can start new files from it.', input: ED.doc.name, ok: 'Save' }); if (!name) return;
  try { const bytes = await busy('Saving the template', async () => new Uint8Array(await buildPdf(ED.doc, null, null))); const list = (await DB.get('kv', 'templates')) || []; list.unshift({ id: uid(), name: safeName(name), bytes, n: ED.doc.pages.length }); await DB.put('kv', list.slice(0, 40), 'templates'); toast('Saved to My templates', { check: true }); }
  catch (e) { dialog({ title: 'The template could not be saved', body: (e && e.message) || 'Please try again.', cancel: null }); }
}

/* ---------- folders and tags ---------- */
const folderList = live => [...new Set([...(SET.folders || []), ...live.map(m => m.folder).filter(Boolean)])].sort((a, b) => a.localeCompare(b));
async function newFolder() { const n = await dialog({ title: 'New folder', input: '', ok: 'Create' }); if (!n) return null; const name = safeName(n).slice(0, 30); SET.folders = [...new Set([...(SET.folders || []), name])]; saveSettings(); return name; }
function folderChips(live) {
  const fs = folderList(live), row = h('div', { class: 'fchips', role: 'group', 'aria-label': 'Folders' });
  const chip = (label, val, icn) => h('button', { 'aria-pressed': String((LIB.folder || '') === val), onclick: () => { LIB.folder = val; renderLibrary(); }, html: (icn ? ic(icn) : '') }, label);
  row.append(chip('All files', '', null), ...fs.map(f => chip(`${f} (${live.filter(m => m.folder === f).length})`, f, 'folder')), h('button', { onclick: async () => { const f = await newFolder(); if (f) { LIB.folder = f; renderLibrary(); } }, html: ic('plus') }, 'Folder'));
  if (LIB.folder && fs.includes(LIB.folder)) row.append(h('button', { style: { color: 'var(--danger)' }, onclick: async () => { const f = LIB.folder; if (!await confirmDel(`Remove the folder "${f}"?`, 'The files inside are not deleted. They go back to All files.', 'Remove folder')) return; for (const m of await DB.all('meta')) if (m.folder === f) { m.folder = ''; await DB.put('meta', m); } SET.folders = (SET.folders || []).filter(x => x !== f); saveSettings(); LIB.folder = ''; renderHome(); renderLibrary(); }, html: ic('trash') }, 'Remove folder'));
  return row;
}
async function libMove(m) {
  const live = (await DB.all('meta')).filter(x => x && x.id && !x.deleted), set = async f => { closeSheet(); m.folder = f; await DB.put('meta', m); renderHome(); renderLibrary(); toast(f ? `Moved to ${f}` : 'Moved out of the folder', { check: true }); };
  openSheet('Move to a folder', [...folderList(live).map(f => optRow('folder', f, f === m.folder ? 'It is here now' : '', () => set(f))), m.folder ? optRow('file', 'No folder', 'Back to All files', () => set('')) : null, optRow('plus', 'New folder', '', async () => { const f = await newFolder(); if (f) set(f); })]);
}
async function libTags(m) { const t = await dialog({ title: 'Tags', body: 'Short labels separated by commas, for example: school, receipts, Aisha. Search finds files by their tags.', input: (m.tags || []).join(', '), ok: 'Save' }); if (t == null) return; m.tags = [...new Set(t.split(',').map(s => s.trim().replace(/^#/, '').slice(0, 20)).filter(Boolean))].slice(0, 8); await DB.put('meta', m); renderHome(); renderLibrary(); toast('Tags saved', { check: true }); }

/* ---------- menus and wiring ---------- */
{ const ms = moreSheet; moreSheet = function () { ms(); const b = sheetEl && sheetEl.querySelector('.body'); if (!b) return; const anchor = b.children[2] || null;
  [optRow('form', 'Fill form', 'Type into the boxes of a PDF form', formSheet), optRow('crop', 'Crop and resize', 'Trim a page or change the paper size', resizeSheet), optRow('hf', 'Header and footer', hasHF(ED.doc.hf) ? 'On' : 'Text at the top or bottom of every page', hfSheet), optRow('bookmark', 'Bookmarks', (ED.doc.marks || []).length ? (ED.doc.marks.length + ' saved') : 'Jump to important pages', bookmarkSheet), optRow('template', 'Save as template', 'Reuse this file as a starting point', saveAsTemplate)].forEach(e => b.insertBefore(e, anchor)); }; }
{ const oe = openEditor; openEditor = async function (doc, after) { doc.pages.forEach(pid); doc.marks = doc.marks || []; await oe(doc, after);
  setTimeout(async () => { if (ED.doc !== doc || doc._formAsked) return; doc._formAsked = true; try { const f = await readForms(); if (f.length && ED.doc === doc && !sheetEl) toast('This file has form boxes you can fill in', { action: formSheet, label: 'Fill form', ms: 7000 }); } catch (e) {} }, 1400); }; }
TOOLS.push(
  { id: 'templates', cat: 'edit', ic: 'template', name: 'Templates', sub: 'Kids, home and work pages ready to fill in', t: '#7A5CFF', run: () => templateSheet() },
  { id: 'fillform', cat: 'edit', ic: 'form', name: 'Fill a form', sub: 'Type into the boxes of a PDF form', t: '#1FA868', run: () => openFlow(formSheet, '.pdf,application/pdf') },
  { id: 'idcard', cat: 'read', ic: 'idcard', name: 'ID card scan', sub: 'Front and back on one page', t: '#E6A700', run: idFlow },
  { id: 'qrcode', cat: 'edit', ic: 'qr', name: 'QR code', sub: 'Make a code for a link or text', t: '#444B5A', run: () => qrSheet() },
  { id: 'crop', cat: 'pages', ic: 'crop', name: 'Crop and resize', sub: 'Trim pages or change paper size', t: '#18A5B5', run: () => openFlow(resizeSheet) },
  { id: 'pdf2xlsx', cat: 'convert', ic: 'table', name: 'PDF to Excel', sub: 'Tables and lists as a spreadsheet', t: '#1FA868', run: () => openFlow(() => exportSheet(), '.pdf,application/pdf') },
  { id: 'hf', cat: 'pages', ic: 'hf', name: 'Header and footer', sub: 'Text on every page', t: '#5E6AD2', run: () => openFlow(hfSheet) });
{ const nd = newDocSheet; newDocSheet = function () { nd(); const b = sheetEl && sheetEl.querySelector('.body'); if (b) b.prepend(optRow('template', 'Start from a template', 'Kids, home and work pages, and your own', () => templateSheet())); }; }
window.BOOT.then(() => { $('#btnNew').onclick = () => newDocSheet(); const b = TOOLS.find(t => t.id === 'blank'); if (b) b.run = () => newDocSheet(); });
