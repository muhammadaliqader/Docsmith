'use strict';
/* extras 10: version history with compare and restore, replace a page, bookmarks found from headings. */
Object.assign(ICONS, { clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>' });
document.body.append(h('style', {}, `
.ver{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:var(--bg)}
.ver .hd2{display:flex;align-items:center;gap:10px}
.ver .hd2 b{font-size:.900rem}.ver .hd2 small{display:block;color:var(--mute);font-size:.760rem}
.ver .tag{font-size:.640rem;font-weight:800;letter-spacing:.060em;text-transform:uppercase;padding:3px 8px;border-radius:8px;background:var(--sf2);color:var(--mute);flex:none}
.ver .tag.named{background:var(--acc);color:var(--on)}
.ver .acts{display:flex;gap:6px;flex-wrap:wrap}
.ver .acts button{min-height:38px;padding:0 12px;border-radius:12px;background:var(--sf);font-weight:600;font-size:.780rem}
.ver .acts .del{color:var(--danger)}
.dif{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:var(--bg);width:100%;text-align:left}
.dif i{flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:.900rem;color:#fff}
.dif i.add{background:#16794C}.dif i.del{background:#C62B2B}.dif i.chg{background:#B26A00}
.dif b{display:block;font-size:.850rem}.dif small{display:block;color:var(--mute);font-size:.760rem;line-height:1.350}
.difsum{display:flex;gap:8px}.difsum span{flex:1;text-align:center;padding:10px 4px;border-radius:14px;background:var(--bg);font-size:.760rem;color:var(--mute)}
.difsum b{display:block;font-size:1.200rem;color:var(--ink)}
.cmpsel{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cmpsel select{width:100%;min-height:46px;border-radius:12px;border:1.500px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px;font:600 .820rem 'Schibsted Grotesk',sans-serif}
.bm{display:flex;align-items:center;gap:4px;min-height:52px;padding:2px 2px 2px 10px;border-radius:14px;background:var(--bg)}
.bm .go2{flex:1;min-width:0;display:flex;align-items:center;gap:10px;text-align:left;min-height:48px}
.bm .go2 b{font-size:.860rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.bm .go2 small{color:var(--mute);font-size:.740rem}
.bm .pgn{flex:none;min-width:30px;height:30px;border-radius:9px;background:var(--sf);display:grid;place-items:center;font-size:.760rem;font-weight:700}
.bm .ibtn{width:40px;height:44px;background:none}
`));

/* ---------- version history ---------- */
const verState = d => JSON.stringify({ pages: d.pages.map(p => { const { ocr, _t, ...q } = p; return q; }), wm: d.wm || null, pn: d.pn || null, hf: d.hf || null, marks: d.marks || [], info: d.info || null });
const verList = async id => (await DB.get('kv', 'ver:' + id)) || [];
async function verSave(d, name, auto) {
  const L = await verList(d.id), st = verState(d); if (auto && L.length && L[L.length - 1].st === st) return null;
  const v = { id: uid(), t: Date.now(), name: name || '', auto: !!auto, st, n: d.pages.length, items: d.pages.reduce((t, p) => t + p.annots.length, 0) }; L.push(v);
  while (L.length > 30) { const k = L.findIndex(x => x.auto); L.splice(k < 0 ? 0 : k, 1); }
  await DB.put('kv', L, 'ver:' + d.id); return v;
}
{ const oe = openEditor; openEditor = async function (doc, after) { const r = await oe(doc, after); try { if (ED.doc === doc && !(await verList(doc.id)).length) await verSave(doc, 'Original', true); } catch (e) {} return r; }; }
{ const ce = closeEditor; closeEditor = async function () { const d = ED.doc; if (d) { try { endEdit(); await verSave(d, '', true); } catch (e) {} } return ce(); }; }
const verWhen = t => { const d = new Date(t), now = new Date(), same = d.toDateString() === now.toDateString(), y = new Date(now - 864e5).toDateString() === d.toDateString(), hm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return (same ? 'Today' : y ? 'Yesterday' : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })) + ', ' + hm; };
const verTitle = v => v.name || (v.auto ? 'Saved automatically' : 'Saved by you');
function verApply(d, st) { const o = JSON.parse(st), ocr = new Map(d.pages.filter(p => p.ocr).map(p => [p.pid, p.ocr]));
  d.pages = o.pages.filter(p => p.s < d.sources.length); d.pages.forEach(p => { if (ocr.has(p.pid)) p.ocr = ocr.get(p.pid); }); d.wm = o.wm; d.pn = o.pn; d.hf = o.hf; d.marks = o.marks || []; d.info = o.info; }
/* what changed between two saved states, in plain words */
function verDiff(sa, sb) {
  const A = JSON.parse(sa), B = JSON.parse(sb), out = [], pa = new Map(A.pages.map((p, k) => [p.pid, [p, k]])), pb = new Map(B.pages.map((p, k) => [p.pid, [p, k]]));
  const words = (x, y) => { const w = []; if (x.text !== y.text) w.push(`text: “${String(x.text || '').slice(0, 40)}” → “${String(y.text || '').slice(0, 40)}”`); if (x.x !== y.x || x.y !== y.y || (x.paths && JSON.stringify(x.paths) !== JSON.stringify(y.paths) && x.paths.length === y.paths.length)) w.push('moved');
    if (x.w !== y.w || x.h !== y.h || x.size !== y.size) w.push('resized'); if ((x.rot || 0) !== (y.rot || 0)) w.push(`turned to ${Math.round(y.rot || 0)}°`); if (x.color !== y.color || x.font !== y.font || x.bold !== y.bold || x.width !== y.width) w.push('restyled');
    if (x.img !== y.img) w.push('picture replaced'); if (!!x.hide !== !!y.hide) w.push(y.hide ? 'hidden' : 'shown'); if (!!x.lock !== !!y.lock) w.push(y.lock ? 'locked' : 'unlocked'); if ((x.name || '') !== (y.name || '')) w.push('renamed'); if (x.paths && y.paths && x.paths.length !== y.paths.length) w.push('partly erased or redrawn'); return w.join(', ') || 'changed'; };
  for (const [id, [p, k]] of pa) if (!pb.has(id)) out.push({ k: 'del', page: null, t: `Page ${k + 1} removed`, s: `${p.annots.length} added ${p.annots.length === 1 ? 'item' : 'items'} went with it` });
  B.pages.forEach((p, k) => { const old = pa.get(p.pid); if (!old) return out.push({ k: 'add', pid: p.pid, t: `Page ${k + 1} added`, s: p.s < 0 ? 'A blank page' : 'A new page' });
    const [q, k0] = old; if (q.s !== p.s || q.i !== p.i) out.push({ k: 'chg', pid: p.pid, t: `Page ${k + 1} replaced`, s: 'The page underneath is a different one' }); else if (q.w !== p.w || q.h !== p.h) out.push({ k: 'chg', pid: p.pid, t: `Page ${k + 1} resized`, s: `${Math.round(q.w)} × ${Math.round(q.h)} → ${Math.round(p.w)} × ${Math.round(p.h)} points` });
    if ((q.rot || 0) !== (p.rot || 0)) out.push({ k: 'chg', pid: p.pid, t: `Page ${k + 1} turned`, s: `${q.rot || 0}° → ${p.rot || 0}°` });
    const qa = new Map(q.annots.map(a => [a.id, a])), pbm = new Map(p.annots.map(a => [a.id, a]));
    for (const a of p.annots) { const o = qa.get(a.id); if (!o) out.push({ k: 'add', pid: p.pid, t: layerName(a), s: `Added on page ${k + 1}` }); else if (JSON.stringify(o) !== JSON.stringify(a)) out.push({ k: 'chg', pid: p.pid, t: layerName(a), s: `Page ${k + 1}: ${words(o, a)}` }); }
    for (const a of q.annots) if (!pbm.has(a.id)) out.push({ k: 'del', pid: p.pid, t: layerName(a), s: `Removed from page ${k + 1}` });
    if (q.annots.length === p.annots.length && q.annots.every(a => pbm.has(a.id)) && q.annots.map(a => a.id).join() !== p.annots.map(a => a.id).join()) out.push({ k: 'chg', pid: p.pid, t: 'Layer order', s: `Page ${k + 1}: items moved in front of or behind each other` }); });
  const common = B.pages.filter(p => pa.has(p.pid)).map(p => p.pid).join(), was = A.pages.filter(p => pb.has(p.pid)).map(p => p.pid).join(); if (common !== was) out.push({ k: 'chg', t: 'Page order', s: 'Pages were moved around' });
  const one = (label, x, y, say) => { if (JSON.stringify(x || null) !== JSON.stringify(y || null)) out.push({ k: !x ? 'add' : !y ? 'del' : 'chg', t: label, s: say(y, x) }); };
  one('Watermark', A.wm, B.wm, y => y ? `“${y.text}”` : 'Turned off'); one('Page numbers', A.pn, B.pn, y => y ? 'Turned on or changed' : 'Turned off'); one('Header and footer', A.hf, B.hf, y => y ? 'Changed' : 'Removed');
  one('Bookmarks', A.marks && A.marks.length ? A.marks : null, B.marks && B.marks.length ? B.marks : null, (y, x) => `${(x || []).length} → ${(y || []).length}`); one('Document details', A.info, B.info, y => y ? [y.title, y.author].filter(Boolean).join(' · ') || 'Changed' : 'Cleared');
  return out;
}
function compareSheet(L, aId, bId) {
  const d = ED.doc, opts = [...L.slice().reverse().map(v => [v.id, `${verTitle(v)} · ${verWhen(v.t)}`]), ['now', 'As it is now']], stOf = id => id === 'now' ? verState(d) : (L.find(v => v.id === id) || {}).st;
  const sel = (label, val) => { const s = h('select', { 'aria-label': label }, ...opts.map(([id, t]) => h('option', { value: id }, t))); s.value = val; s.onchange = draw; return s; };
  const from = sel('Older version', aId), to = sel('Newer version', bId || 'now'), body = h('div', { class: 'list' }), sum = h('div', { class: 'difsum' });
  function draw() { body.innerHTML = ''; const sa = stOf(from.value), sb = stOf(to.value); if (!sa || !sb) return; const D = verDiff(sa, sb), c = k => D.filter(x => x.k === k).length;
    sum.replaceChildren(h('span', {}, h('b', {}, String(c('add'))), 'added'), h('span', {}, h('b', {}, String(c('del'))), 'removed'), h('span', {}, h('b', {}, String(c('chg'))), 'changed'));
    if (!D.length) return body.append(h('div', { class: 'empty' }, from.value === to.value ? 'Pick two different versions to compare.' : 'These two versions are the same.'));
    for (const x of D) { const k = x.pid ? d.pages.findIndex(p => p.pid === x.pid) : -1;
      body.append(h('button', { class: 'dif', 'aria-label': `${x.k === 'add' ? 'Added' : x.k === 'del' ? 'Removed' : 'Changed'}: ${x.t}. ${x.s}`, onclick: () => { if (k < 0) return toast('That page is not in the file as it is now'); closeSheet(); ED.els[k].outer.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); } }, h('i', { class: x.k }, x.k === 'add' ? '+' : x.k === 'del' ? '−' : '~'), h('span', {}, h('b', {}, x.t), h('small', {}, x.s)))); } }
  openSheet('Compare versions', [h('div', { class: 'cmpsel' }, h('label', { class: 'f' }, 'From', from), h('label', { class: 'f' }, 'To', to)), sum, body, h('button', { class: 'btn wide', onclick: () => versionSheet() }, 'Back to versions')], { full: true }); draw();
}
async function versionSheet() {
  const d = ED.doc; endEdit(); let L = await verList(d.id); const list = h('div', { class: 'list' }), cur = verState(d);
  const save = async () => { L = await verList(d.id); await DB.put('kv', L, 'ver:' + d.id); };
  const render = () => { list.innerHTML = '';
    if (!L.length) list.append(h('div', { class: 'empty' }, 'No versions yet. One is saved each time you close the file with changes, and whenever you save one yourself.'));
    L.slice().reverse().forEach((v, r) => { const same = v.st === cur, act = (t, on, cls) => h('button', { class: cls || null, onclick: on }, t);
      list.append(h('div', { class: 'ver' }, h('div', { class: 'hd2' }, h('span', { class: 'oi', html: ic('clock') }), h('span', { style: { flex: 1, minWidth: 0 } }, h('b', {}, verTitle(v)), h('small', {}, `${verWhen(v.t)} · ${v.n} ${v.n === 1 ? 'page' : 'pages'} · ${v.items} ${v.items === 1 ? 'item' : 'items'}`)), same ? h('span', { class: 'tag named' }, 'Current') : v.auto ? h('span', { class: 'tag' }, 'Auto') : h('span', { class: 'tag named' }, 'Kept')),
        h('div', { class: 'acts' }, act('Restore', async () => { if (same) return toast('The file already looks like this'); if (!await dialog({ title: 'Go back to this version?', body: `The file will look as it did ${verWhen(v.t).toLowerCase()}. How it looks now is saved as a version first, so nothing is lost.`, ok: 'Restore' })) return;
            await verSave(d, 'Before restoring', true); snapshot(); verApply(d, v.st); ED.sel = null; ED.editing = null; buildViewer(true); selectionBar(); changed(); closeSheet(); toast('Version restored', { check: true, action: undo, label: 'Undo', ms: 6000 }); }),
          act('Compare', () => compareSheet(L, v.id, 'now')),
          act(v.name ? 'Rename' : 'Name it', async () => { const t = await dialog({ title: 'Name this version', body: 'Named versions are never cleared automatically.', input: v.name || '', ok: 'Save' }); if (t == null || t === false) return; v.name = String(t).trim().slice(0, 40); v.auto = !v.name && v.auto; if (v.name) v.auto = false; await DB.put('kv', L, 'ver:' + d.id); render(); }),
          act('Delete', async () => { if (!await confirmDel('Delete this version?', 'Only this saved version is removed. The file itself does not change.')) return; L = L.filter(x => x !== v); await DB.put('kv', L, 'ver:' + d.id); render(); }, 'del')))); }); };
  render();
  openSheet('Version history', [h('p', { style: { fontSize: '.820rem', color: 'var(--mute)' } }, 'Versions are kept on this device. Automatic ones are saved when you close the file; the oldest are cleared after 30.'),
    h('button', { class: 'btn pri wide', html: ic('plus') + '<span>Save a version now</span>', onclick: async () => { const t = await dialog({ title: 'Save a version', body: 'Give it a name you will recognise later.', input: 'Before changes', ok: 'Save' }); if (t == null || t === false) return; await verSave(d, String(t).trim().slice(0, 40) || 'Saved by you', false); L = await verList(d.id); render(); toast('Version saved', { check: true }); } }), list], { full: true });
}

/* ---------- replace one page with a page from another file ---------- */
async function replacePage(k) {
  const doc = ED.doc, [f] = await pickFiles(ACCEPT_ALL); if (!f) return false; let pages;
  try { pages = await busy('Reading the new page', async step => addSource(doc, new Uint8Array(await fileToPdf(f, step)))); } catch (e) { await dialog({ title: 'That file could not be used', body: e.message, cancel: null }); return false; }
  let pick = 0; if (pages.length > 1) { const v = await dialog({ title: 'Which page should go in?', body: `“${f.name}” has ${pages.length} pages. Type the number of the one to use.`, input: '1', ok: 'Replace' }); if (v == null || v === false) return false; pick = parseInt(v, 10) - 1; if (!(pick >= 0 && pick < pages.length)) { toast(`Choose a number from 1 to ${pages.length}`); return false; } }
  const old = doc.pages[k], np = pages[pick]; snapshot(); np.pid = pid(old); doc.pages[k] = np; changed(); buildViewer(true); toast(`Page ${k + 1} replaced. The other pages were not touched.`, { check: true, action: undo, label: 'Undo', ms: 6000 }); return true;
}
{ const ps = pagesSheet; pagesSheet = async function () { const r = await ps(); const bar = sheetEl && sheetEl.querySelector('.pbar'); if (!bar || bar.querySelector('[data-rp]')) return r;
  bar.append(h('button', { class: 'btn', 'data-rp': '1', html: ic('swap') + '<span>Replace</span>', onclick: async () => { const on = $$('.th.on', sheetEl); if (on.length !== 1) return toast('Tap one page to select it, then Replace'); if (await replacePage(+on[0].dataset.k)) pagesSheet(); } })); return r; }; }

/* ---------- bookmarks, including ones found from the headings ---------- */
async function findHeadings(step) {
  const d = ED.doc, rows = [], sizes = new Map();
  for (let k = 0; k < d.pages.length; k++) { const p = d.pages[k]; step && step(`Page ${k + 1} of ${d.pages.length}`, (k + 1) / d.pages.length); if (p.s < 0) continue;
    for (const l of await pdfTextLines(await d.sources[p.s].pdf.getPage(p.i + 1))) { const fh = Math.round(l.fh * 2) / 2; sizes.set(fh, (sizes.get(fh) || 0) + l.text.length); rows.push({ k, fh, text: l.text.replace(/\s+/g, ' ').trim() }); } }
  if (!rows.length) return []; const body = [...sizes].sort((a, b) => b[1] - a[1])[0][0];
  const heads = rows.filter(r => r.text.length >= 3 && r.text.length <= 90 && /\p{L}{2}/u.test(r.text) && (r.fh >= body * 1.18 || (r.fh >= body * 1.04 && /^((chapter|section|part|appendix)\s+\S+|\d+(\.\d+)*\.?\s+\p{Lu})/iu.test(r.text) && r.text.length <= 60 && !/[.;,]$/.test(r.text))));
  const ranks = [...new Set(heads.map(r => r.fh))].sort((a, b) => b - a), seen = new Set(), out = [];
  for (const r of heads) { const key = r.k + '|' + r.text.toLowerCase(); if (seen.has(key)) continue; seen.add(key); out.push({ title: r.text.slice(0, 80), pid: pid(d.pages[r.k]), lvl: Math.min(3, ranks.indexOf(r.fh) + 1), auto: true }); if (out.length >= 300) break; }
  return out;
}
bookmarkSheet = function () {
  const d = ED.doc; d.marks = d.marks || []; const list = h('div', { class: 'list' }), order = m => d.pages.findIndex(p => p.pid === m.pid);
  const render = () => { list.innerHTML = ''; const live = d.marks.filter(m => order(m) >= 0);
    if (!live.length) list.append(h('div', { class: 'empty' }, 'No bookmarks yet. Add one yourself, or let the app find the headings and build a contents list. Bookmarks are saved into the exported PDF.'));
    live.forEach(m => { const k = order(m);
      list.append(h('div', { class: 'bm', style: { marginLeft: ((m.lvl || 1) - 1) * 14 + 'px' } }, h('button', { class: 'go2', 'aria-label': `Go to ${m.title}, page ${k + 1}`, onclick: () => { closeSheet(); ED.els[k].outer.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); } }, h('span', { class: 'pgn' }, String(k + 1)), h('span', { style: { minWidth: 0 } }, h('b', {}, m.title), m.auto ? h('small', {}, 'Found from a heading') : null)),
        h('button', { class: 'ibtn', 'aria-label': 'Rename bookmark ' + m.title, html: ic('edit'), onclick: async () => { const t = await dialog({ title: 'Rename bookmark', input: m.title, ok: 'Save' }); if (!t) return; m.title = String(t).slice(0, 80); delete m.auto; changed(); render(); } }),
        h('button', { class: 'ibtn', 'aria-label': 'Make ' + m.title + (m.lvl > 1 ? ' a main heading' : ' a sub-heading'), html: ic(m.lvl > 1 ? 'up' : 'down'), style: { transform: 'rotate(-90deg)' }, onclick: () => { m.lvl = m.lvl > 1 ? m.lvl - 1 : 2; changed(); render(); } }),
        h('button', { class: 'ibtn', style: { color: 'var(--danger)' }, 'aria-label': 'Delete bookmark ' + m.title, html: ic('trash'), onclick: () => { const was = d.marks.slice(); d.marks = d.marks.filter(x => x !== m); changed(); render(); toast('Bookmark removed', { action: () => { d.marks = was; changed(); render(); }, label: 'Undo', ms: 5000 }); } }))); });
    clear.hidden = !d.marks.some(m => m.auto); };
  const sort = () => d.marks.sort((a, b) => order(a) - order(b));
  const clear = h('button', { class: 'btn wide', onclick: async () => { if (!await confirmDel('Remove the found bookmarks?', 'Bookmarks you added or renamed yourself stay.', 'Remove')) return; d.marks = d.marks.filter(m => !m.auto); changed(); render(); } }, 'Clear found ones');
  render();
  openSheet('Bookmarks', [h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn pri', style: { flex: 1 }, html: ic('plus') + `<span>Page ${ED.cur + 1}</span>`, 'aria-label': `Bookmark page ${ED.cur + 1}`, onclick: async () => { const t = await dialog({ title: 'Name this bookmark', input: 'Page ' + (ED.cur + 1), ok: 'Add' }); if (!t) return; d.marks.push({ title: String(t).slice(0, 80), pid: pid(d.pages[ED.cur]), lvl: 1 }); sort(); changed(); render(); } }),
      h('button', { class: 'btn ink', style: { flex: 1.300 }, html: ic('list') + '<span>Find headings</span>', onclick: async () => { let found; try { found = await busy('Looking for headings', step => findHeadings(step)); } catch (e) { return toast('The headings could not be read'); }
        if (!found.length) return dialog({ title: 'No headings found', body: 'Headings are spotted by their larger text. Scanned pages have no readable text until you run Scan text (OCR).', cancel: null });
        const mine = d.marks.filter(m => !m.auto), have = new Set(mine.map(m => m.pid + '|' + m.title.toLowerCase())); d.marks = [...mine, ...found.filter(m => !have.has(m.pid + '|' + m.title.toLowerCase()))]; sort(); changed(); bookmarkSheet(); toast(`${found.length} ${found.length === 1 ? 'heading' : 'headings'} turned into bookmarks`, { check: true }); } })), clear, list], { full: true });
};

/* ---------- More menu entries ---------- */
{ const ms = moreSheet; moreSheet = function () { ms(); const b = sheetEl && sheetEl.querySelector('.body'); if (!b) return; const grids = $$('.tgrid', b), file = grids[grids.length - 1]; if (!file) return;
  file.prepend(optRow('clock', 'Version history', 'Go back, compare, keep named versions', versionSheet)); }; }
