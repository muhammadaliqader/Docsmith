'use strict';
/* extras 2: files library, favourites in settings, lasso, handwriting to text, reading view, list of marks. */
Object.assign(ICONS, {
  lasso: '<path d="M12 4c5 0 9 2.500 9 6s-4 6-9 6-9-2.500-9-6 4-6 9-6zM7 15c-1.500 1-1.500 3 0 3.500s2.500-.5 2-2M8 18.500c0 1.500-1 2.500-3 2.500" stroke-dasharray="3 2.500"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M9 8h6M9 12h6"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  sort: '<path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/>',
});
document.head.append(h('style', {}, `
body:not(.favmode) .sheet .star{display:none}
.lassobox{position:absolute;border:1.5px dashed #1F4FFF;background:rgba(31,79,255,.07);border-radius:4px;touch-action:none;z-index:6;cursor:move;transition:box-shadow calc(var(--k)*.2s)}
.lassobox.lift{box-shadow:0 14px 28px rgba(0,0,0,.25)}
.short{flex:1;min-height:64px;border-radius:18px;background:var(--sf);display:flex;flex-direction:column;justify-content:center;gap:2px;padding:8px 12px;text-align:left;font-weight:700;font-size:.82rem;transition:transform calc(var(--k)*.15s) var(--ease)}
.short:active{transform:scale(.96)}.short small{font-weight:400;color:var(--mute);font-size:.72rem}
.readv{font-family:'Fraunces',Georgia,serif;line-height:1.65;white-space:pre-wrap;overflow-wrap:break-word}
.readv h3{font:700 .75rem 'Schibsted Grotesk',sans-serif;color:var(--mute);letter-spacing:.06em;text-transform:uppercase;margin:18px 0 6px}
`));

/* ---------- favourites are chosen from Settings ---------- */
const _searchSheet = searchSheet;
searchSheet = function (fav) {
  document.body.classList.toggle('favmode', !!fav); _searchSheet(); const s = sheetEl; if (!s) return;
  const hint = s.querySelector('.body > small');
  if (!fav) { if (hint) hint.remove(); return; }
  s.querySelector('header h2').textContent = 'Home favourites'; if (hint) hint.textContent = 'Tap up to four tools to keep on the home screen.';
  s.querySelector('.body').addEventListener('click', e => { const row = e.target.closest('.opt'); if (!row || e.target.closest('.star')) return; e.stopPropagation(); e.preventDefault(); const st = row.querySelector('.star'); if (st) st.click(); }, true);
};

/* ---------- files library ---------- */
const LIB = { q: '', sort: 'recent' };
async function exportStored(m) {
  try { const bytes = await busy('Building your PDF', async step => { const doc = await loadStored(m); try { return await buildPdf(doc, null, step); } finally { doc.sources.forEach(s => { try { s.pdf.destroy(); } catch (e) {} }); } }); await saveFile(safeName(m.name) + '.pdf', new Blob([bytes])); }
  catch (e) { dialog({ title: 'That file could not be saved', body: (e && e.message) || 'Please try again.', cancel: null }); }
}
async function duplicateStored(m) {
  const d = await DB.get('data', m.id); if (!d) return toast('That file is no longer stored here'); const id = uid();
  await DB.put('meta', { ...m, id, name: m.name + ' copy', time: Date.now(), pinned: false }); await DB.put('data', { ...d, id }); renderHome(); toast('Copy made', { check: true });
}
async function sigLibSheet() {
  const sigs = (await DB.get('kv', 'sigs')) || []; const list = h('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap' } });
  if (!sigs.length) list.append(h('div', { class: 'empty', style: { width: '100%' } }, 'No saved signatures yet. Open a file and tap Sign to add one.'));
  sigs.forEach((u, n) => list.append(h('div', { style: { position: 'relative', flex: '1', minWidth: '130px' } }, h('div', { class: 'sig', style: { backgroundImage: `url(${u})` }, role: 'img', 'aria-label': 'Saved signature ' + (n + 1) }),
    h('button', { class: 'ibtn', style: { position: 'absolute', right: '-6px', top: '-8px', width: '32px', height: '32px', borderRadius: '50%', background: 'var(--sf2)' }, 'aria-label': 'Delete saved signature ' + (n + 1), html: ic('close'), onclick: async () => { if (!await confirmDel('Delete this signature?', 'It will be removed from this device.')) return; sigs.splice(n, 1); await DB.put('kv', sigs, 'sigs'); sigLibSheet(); renderLibrary(); } }))));
  openSheet('My signatures', [list, h('small', { style: { color: 'var(--mute)' } }, 'To use one, open a file and tap Sign.')]);
}
async function renderLibrary() {
  const T = $('#tab-files'); if (!T) return; const all = (await DB.all('meta')).filter(m => m && m.id), live = all.filter(m => !m.deleted), bin = all.length - live.length;
  const sigs = ((await DB.get('kv', 'sigs')) || []).length, stk = ((await DB.get('kv', 'stickers')) || []).length;
  const q = LIB.q.toLowerCase(); let rows = live.filter(m => (!LIB.pinned || m.pinned) && (!LIB.folder || m.folder === LIB.folder) && (!q || (m.name + ' ' + (m.tags || []).join(' ')).toLowerCase().includes(q)));
  rows.sort(LIB.sort === 'old' ? (a, b) => a.time - b.time : LIB.sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : LIB.sort === 'size' ? (a, b) => (b.size || 0) - (a.size || 0) : (a, b) => (b.pinned - a.pinned) || (b.time - a.time));
  const keep = document.activeElement && document.activeElement.id === 'libQ';
  const inp = h('input', { type: 'search', id: 'libQ', placeholder: 'Search your files', value: LIB.q, 'aria-label': 'Search your files' }); inp.addEventListener('input', () => { LIB.q = inp.value; renderLibrary(); });
  const list = h('div', { class: 'list' });
  if (!rows.length) list.append(h('div', { class: 'empty' }, live.length ? 'No file has that name.' : 'Nothing here yet. Files you open, scan or create are kept here automatically.'));
  for (const m of rows) {
    const inner = h('div', { class: 'row-in snap' }), row = h('div', { class: 'row' }, h('div', { class: 'act', 'aria-hidden': 'true' }, h('span', { html: ic('pin') + (m.pinned ? 'Unpin' : 'Pin') }), h('span', { class: 'del', html: 'Bin' + ic('trash') })), inner);
    const pin = async () => { m.pinned = !m.pinned; await DB.put('meta', m); renderHome(); toast(m.pinned ? 'Pinned to the top' : 'Unpinned', { check: true }); };
    const del = async () => { if (await confirmDel('Move to the recycle bin?', `"${m.name}" can be restored for 30 days.`, 'Move to bin')) binFile(m.id, false, row); };
    const rename = async () => { const n = await dialog({ title: 'Rename file', input: m.name, ok: 'Rename' }); if (n) { m.name = safeName(n); await DB.put('meta', m); renderHome(); } };
    const menu = () => { const o = (icn, t, on, red) => h('button', { class: 'opt', onclick: () => { closeSheet(); on(); } }, h('span', { class: 'oi', html: ic(icn) }), h('b', { class: 'grow', style: red ? { color: 'var(--danger)' } : {} }, t));
      openSheet(m.name, [o('file', 'Open', () => openRecent(m)), o('edit', 'Rename', rename), o('dup', 'Make a copy', () => duplicateStored(m)), o('folder', m.folder ? 'Move to another folder' : 'Move to a folder', () => libMove(m)), o('tag', 'Tags', () => libTags(m)), o('pin', m.pinned ? 'Unpin' : 'Pin to the top', pin), o('share', 'Save as PDF', () => exportStored(m)), o('trash', 'Move to recycle bin', del, true)]); };
    inner.append(h('button', { class: 'open', 'aria-label': `Open ${m.name}`, onclick: () => { if (!row._swiped) openRecent(m); } }, h('span', { class: 'thumb', style: m.thumb ? { backgroundImage: `url(${m.thumb})` } : {} }), h('span', { style: { minWidth: 0 } }, h('b', {}, m.name), h('small', {}, `${ago(m.time)} · ${m.n} page${m.n === 1 ? '' : 's'} · ${fmtSize(m.size || 0)}${m.folder ? ' · ' + m.folder : ''}${(m.tags || []).length ? ' · #' + m.tags.join(' #') : ''}`))),
      m.pinned ? h('span', { class: 'pin', html: ic('pin'), 'aria-label': 'Pinned' }) : '', h('button', { class: 'ibtn kebab', style: { background: 'none' }, 'aria-label': `Options for ${m.name}`, html: ic('more'), onclick: menu }));
    swipeable(row, inner, del, pin); list.append(row);
  }
  const short = (t, s, on) => h('button', { class: 'short', onclick: on }, t, h('small', {}, s));
  T.innerHTML = ''; T.append(h('div', { class: 'top' }, h('h1', { class: 'serif', style: { fontSize: '2rem', flex: 1 } }, 'Files'), h('button', { class: 'btn pri', onclick: () => openFlow(null, ACCEPT_ALL, true), html: ic('plus') + '<span>Add</span>' })),
    h('div', { style: { display: 'flex', gap: '8px' } }, short('Signatures', sigs + ' saved', sigLibSheet), short('Stickers', stk + ' saved', () => stickerSheet()), short('Recycle bin', bin + (bin === 1 ? ' file' : ' files'), () => showTab('bin'))),
    h('div', { class: 'srow' }, inp, filterBtn()), (filterSummary() || ''), folderChips(live), list);
  if (keep) { const n = $('#libQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
}
const _showTab = showTab; showTab = function (t) { _showTab(t); if (t === 'files') renderLibrary(); };
const _renderHome2 = renderHome; renderHome = async function () { await _renderHome2(); const T = $('#tab-files'); if (T && T.classList.contains('on')) renderLibrary(); };

/* ---------- lasso select ---------- */
GROUPS[0][2].push('lasso'); TOOLINFO.lasso = ['lasso', 'Lasso select']; DRAG_TOOLS.push('lasso');
const inPoly = (x, y, P) => { let c = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > y) !== (P[b][1] > y) && x < (P[b][0] - P[a][0]) * (y - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) c = !c; return c; };
function annotBox(i, a) { const n = annotEl(i, a.id), b = bbox(a); return { x: b.x, y: b.y, w: b.w || (n ? n.offsetWidth : 40), h: b.h || (n ? n.offsetHeight : 16) }; }
function clearMulti() { if (ED.multi && ED.multi.box) ED.multi.box.remove(); ED.multi = null; }
function multiItems() { const m = ED.multi; return m ? m.ids.map(id => findAnnot(m.i, id)).filter(Boolean) : []; }
function placeMulti() {
  const m = ED.multi, items = multiItems(); if (!items.length) return clearMulti(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const a of items) { const b = annotBox(m.i, a); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
  m.r = { x: x0 - 5, y: y0 - 5, w: x1 - x0 + 10, h: y1 - y0 + 10 }; if (!m.box || !m.box.isConnected) { m.box = h('div', { class: 'lassobox', role: 'group', 'aria-label': items.length + ' items selected. Drag to move.' }); ED.els[m.i].layer.append(m.box);
    m.box.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const i = m.i, P0 = toPage(i, e); let dx = 0, dy = 0, moved = false; const els = multiItems().map(a => [a, annotEl(i, a.id), annotBox(i, a)]);
      gesture(ev => { const P = toPage(i, ev); dx = P.x - P0.x; dy = P.y - P0.y; if (!moved) { if (Math.hypot(dx, dy) * ED.s < 5) return; moved = true; snapshot(); m.box.classList.add('lift'); }
          m.box.style.left = m.r.x + dx + 'px'; m.box.style.top = m.r.y + dy + 'px'; for (const [, n, b] of els) if (n) { n.style.left = b.x + dx + 'px'; n.style.top = b.y + dy + 'px'; } },
        () => { m.box.classList.remove('lift'); if (!moved) return; for (const [a] of els) { shift(a, dx, dy); drawAnnot(i, a); } ED.els[i].layer.append(m.box); placeMulti(); changed(); }); }); }
  else ED.els[m.i].layer.append(m.box);
  Object.assign(m.box.style, { left: m.r.x + 'px', top: m.r.y + 'px', width: m.r.w + 'px', height: m.r.h + 'px' });
}
function multiBar() {
  const m = ED.multi, items = multiItems(), i = m.i, inks = items.filter(a => a.type === 'ink');
  const drop = () => { const ids = new Set(m.ids), p = ED.doc.pages[i]; p.annots = p.annots.filter(a => !ids.has(a.id)); m.ids.forEach(id => { const n = annotEl(i, id); if (n) n.remove(); }); };
  bar([{ ic: 'check', label: 'Done', on: () => { clearMulti(); selectionBar(); } }, '|', { note: `${items.length} selected` },
    inks.length ? { ic: 'text', text: 'To text', label: 'Turn handwriting into typed text', on: () => inkToText(i, inks) } : null,
    { sw: (items.find(a => a.color) || {}).color || '#14171F', label: 'Colour for all', on: () => colorSheet('Colour', INKS, '', c => { snapshot(); items.forEach(a => { if (a.type !== 'image' && !(a.type === 'rect' && a.kind === 'redact')) { a.color = c; drawAnnot(i, a); } }); placeMulti(); changed(); multiBar(); }) },
    { ic: 'dup', label: 'Duplicate', on: () => { snapshot(); const ids = []; items.forEach(a => { const c = JSON.parse(JSON.stringify(a)); c.id = uid(); shift(c, 14, 14); ED.doc.pages[i].annots.push(c); drawAnnot(i, c); ids.push(c.id); }); m.ids = ids; placeMulti(); changed(); } },
    { ic: 'trash', label: 'Delete', on: () => { snapshot(); const n = items.length; drop(); clearMulti(); selectionBar(); changed(); toast(`${n} removed`, { action: undo }); } }]);
}
function startLasso(i, P0) {
  const E = ED.els[i], p = ED.doc.pages[i], pts = [[P0.x, P0.y]], NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`); Object.assign(svg.style, { position: 'absolute', left: 0, top: 0, width: p.w + 'px', height: p.h + 'px', pointerEvents: 'none' });
  const path = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ fill: 'rgba(31,79,255,.08)', stroke: '#1F4FFF', 'stroke-width': 1.5 / ED.s, 'stroke-dasharray': `${5 / ED.s} ${4 / ED.s}`, 'stroke-linejoin': 'round' })) path.setAttribute(k, v);
  svg.append(path); E.layer.append(svg);
  gesture(ev => { const P = toPage(i, ev); pts.push([P.x, P.y]); path.setAttribute('d', pathD(pts) + 'Z'); },
    () => { svg.remove(); if (pts.length < 6) return; const ids = ED.doc.pages[i].annots.filter(a => { const b = annotBox(i, a); return inPoly(b.x + b.w / 2, b.y + b.h / 2, pts); }).map(a => a.id);
      if (!ids.length) return toast('Nothing inside the loop. Draw around the marks you want.');
      setTool(null); ED.multi = { i, ids }; placeMulti(); selectionBar(); });
}
{ const sd = startDraw; startDraw = function (i, P0) { if (ED.tool === 'lasso') return startLasso(i, P0); return sd(i, P0); }; }
{ const sel = select; select = function (i, id) { clearMulti(); sel(i, id); }; }
{ const sb = selectionBar; selectionBar = function () { if (ED.multi && !ED.tool) { if (ED.multi.box && ED.multi.box.isConnected && multiItems().length) return multiBar(); clearMulti(); } sb(); }; }
{ const tb = toolBar; toolBar = function () { clearMulti(); tb(); if (ED.tool === 'lasso') { const r = $('#ctx .r:last-child'); if (r) { $$('.dot', r).forEach(d => d.parentNode.remove()); r.append(h('span', { style: { padding: '0 10px', fontSize: '.8rem', fontWeight: 600, whiteSpace: 'nowrap' } }, 'Draw a loop around marks')); } } }; }

/* ---------- handwriting to text ---------- */
async function inkToText(i, inks) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const a of inks) { const b = bbox(a); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
  const k = clamp(1400 / Math.max(x1 - x0, 1), 2, 6), pad = 24, c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * k) + pad * 2; c.height = Math.ceil((y1 - y0) * k) + pad * 2;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
  for (const a of inks) { g.lineWidth = Math.max(a.width, 1.6) * k; for (const path of a.paths) { g.beginPath(); path.forEach(([x, y], n) => { const X = (x - x0) * k + pad, Y = (y - y0) * k + pad; n ? g.lineTo(X, Y) : g.moveTo(X, Y); }); if (path.length === 1) g.lineTo((path[0][0] - x0) * k + pad + .1, (path[0][1] - y0) * k + pad); g.stroke(); } }
  let text = '';
  try { text = await busy('Reading the handwriting', async () => { const w = await getOcr('eng'); const r = await w.recognize(c); return (r.data.text || '').replace(/[ \t]+\n/g, '\n').trim(); }); }
  catch (e) { return dialog({ title: 'The handwriting could not be read', body: 'The text reader did not start. Please try again.', cancel: null }); }
  if (!text) return toast('No words found. It works best with neat, separate letters on one line.', { ms: 4500 });
  const ok = await dialog({ title: 'Is this right?', body: 'Fix anything the reader got wrong, then replace the handwriting.', input: text.replace(/\n/g, ' '), ok: 'Replace' }); if (!ok) return;
  snapshot(); const gone = new Set(inks.map(a => a.id)), p = ED.doc.pages[i]; p.annots = p.annots.filter(a => !gone.has(a.id)); gone.forEach(id => { const n = annotEl(i, id); if (n) n.remove(); });
  clearMulti(); const lines = Math.max(1, text.split('\n').length), size = clamp(Math.round((y1 - y0) / lines * .62), 8, 48);
  addAnnot(i, { type: 'text', x: x0, y: y0, w: Math.max(80, x1 - x0 + 40), text: ok, ...ED.textDef, color: inks[0].color || '#14171F', size }); toast('Handwriting replaced with text', { check: true, action: undo });
}

/* ---------- reading view and list of marks ---------- */
async function pageWordsText(p) {
  let t = ''; if (p.s >= 0) t = (await pdfTextLines(await ED.doc.sources[p.s].pdf.getPage(p.i + 1))).map(l => l.text).join('\n');
  if (!t.trim() && p.ocr) t = p.ocr.map(w => w.t).join(' '); const extra = p.annots.filter(a => a.type === 'text' || a.type === 'note').map(a => a.text).join('\n'); return (t + (extra ? '\n' + extra : '')).trim();
}
async function readingSheet() {
  const box = h('div', { class: 'readv', style: { fontSize: (SET.readSize || 1.1) + 'rem' } }); let any = false;
  await busy('Preparing the reading view', async () => { for (let k = 0; k < ED.doc.pages.length; k++) { const t = await pageWordsText(ED.doc.pages[k]); if (t) any = true; box.append(h('h3', {}, 'Page ' + (k + 1)), h('div', {}, t || 'No readable text on this page.')); } });
  const size = d => { SET.readSize = clamp((SET.readSize || 1.1) + d, .8, 2.2); box.style.fontSize = SET.readSize + 'rem'; saveSettings(); };
  openSheet('Reading view', [any ? null : h('div', { class: 'empty' }, 'This file has no readable text yet. Use Scan text (OCR) in More first.'), box], { full: true, head: h('span', { style: { display: 'flex', gap: '6px' } }, h('button', { class: 'ibtn', 'aria-label': 'Smaller text', html: ic('minus'), onclick: () => size(-.1) }), h('button', { class: 'ibtn', 'aria-label': 'Larger text', html: ic('plus'), onclick: () => size(.1) })) });
}
function marksSheet() {
  const NAMES = { text: 'Text', ink: 'Drawing', rect: 'Box', image: 'Picture', note: 'Note', stamp: 'Stamp' }, KIND = { hl: 'Highlight', white: 'Whiteout', redact: 'Redaction' }; const list = h('div', { class: 'list' }); let n = 0;
  ED.doc.pages.forEach((p, i) => p.annots.forEach(a => { n++;
    list.append(h('div', { class: 'opt', style: { paddingRight: '2px' } }, h('button', { style: { display: 'flex', gap: '12px', alignItems: 'center', flex: 1, textAlign: 'left', minHeight: '48px', minWidth: 0 }, onclick: () => { closeSheet(); ED.els[i].outer.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); setTool(null); select(i, a.id); } },
      h('span', { class: 'oi' }, String(i + 1)), h('span', { class: 'grow' }, h('b', {}, KIND[a.kind] || NAMES[a.type] || 'Mark'), h('small', { style: { display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, a.text ? a.text.slice(0, 60) : 'Page ' + (i + 1)))),
      h('button', { class: 'ibtn', style: { background: 'none', color: 'var(--danger)' }, 'aria-label': 'Delete this mark', html: ic('trash'), onclick: () => { removeAnnot(i, a.id); marksSheet(); } }))); }));
  if (!n) list.append(h('div', { class: 'empty' }, 'Nothing added to this file yet.'));
  openSheet(`Everything you added · ${n}`, list, { full: n > 6 });
}
{ const ms = moreSheet; moreSheet = function () { ms(); const b = sheetEl && sheetEl.querySelector('.body'); if (!b) return; const o = (icn, t, s, on) => h('button', { class: 'opt', onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, s)));
  b.prepend(o('book', 'Reading view', 'Just the words, in large comfortable text', readingSheet), o('list', 'Everything you added', 'Jump to or delete any text, drawing or stamp', marksSheet)); }; }

/* ---------- settings row and wiring ---------- */
{ const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'), secs = $$('.sec', S), files = secs.find(x => x.textContent === 'Files');
  const row = h('button', { class: 'opt', onclick: () => searchSheet(true) }, h('span', { class: 'oi', html: ic('star') }), h('span', { class: 'grow' }, h('b', {}, 'Home favourites'), h('small', {}, 'Choose the four tools shown on the home screen')));
  const head = h('div', { class: 'sec' }, 'Home screen'); if (files) { S.insertBefore(head, files); S.insertBefore(row, files); } else S.append(head, row); }; }
TOOLS.push({ id: 'reading', cat: 'read', ic: 'book', name: 'Reading view', sub: 'Just the words, in large text', t: '#9A7B4F', run: () => openFlow(readingSheet) });
window.BOOT.then(() => { $$('.nav button').forEach(b => { b.onclick = () => b.dataset.act === 'tools' ? searchSheet() : showTab(b.dataset.tab); }); const all = $('#btnAll'); if (all) all.onclick = () => searchSheet(); });
