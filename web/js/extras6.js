'use strict';
/* extras 6: template previews, reopen where you stopped, go to page. */
document.body.append(h('style', {}, `
.sheet .body>*{flex-shrink:0}
.tpl button{padding:8px 8px 10px;min-height:0;justify-content:flex-start;gap:8px}
.tpl .tpv{width:100%;aspect-ratio:1/1.150;background:#fff;border-radius:11px;box-shadow:inset 0 0 0 1px var(--line);overflow:hidden;display:grid;place-items:center;position:relative}
.tpl .tpv img{width:100%;height:100%;object-fit:cover;object-position:top;display:block;animation:fade calc(var(--k)*.300s) var(--out)}
.tpl .tpv.land img{object-fit:contain;object-position:center}
.tpl .tpv.wait::after{content:"";width:34%;height:3px;border-radius:2px;background:#D9DCE3;animation:tpw calc(var(--k)*1.100s) ease-in-out infinite alternate}
.tpl .tpv::before{content:"";position:absolute;inset:0;box-shadow:inset 0 0 0 1px rgba(20,23,31,.120);border-radius:11px;pointer-events:none}
.tpl .cap{padding:0 4px;display:flex;flex-direction:column;gap:2px}
@keyframes tpw{from{transform:translateX(-60%)}to{transform:translateX(60%)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
`));

/* ---------- template previews ---------- */
const TPV = new Map(); let tpvQ = Promise.resolve();
async function tplThumb(key, getBytes) {
  if (TPV.has(key)) return TPV.get(key);
  const job = tpvQ.then(async () => { const pdf = await loadPdfjs(new Uint8Array(await getBytes()));
    try { const pg = await pdf.getPage(1), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 420 / v1.width }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: g, viewport: vp }).promise; const u = c.toDataURL('image/jpeg', .82); c.width = c.height = 1; return u; } finally { pdf.destroy(); } });
  tpvQ = job.catch(() => {}); TPV.set(key, job); job.catch(() => TPV.delete(key)); return job;
}
function tplCard(name, sub, land, key, getBytes, n) {
  const pv = h('div', { class: 'tpv wait' + (land ? ' land' : '') }), b = h('button', { style: { animationDelay: `calc(var(--k)*${n * .04}s)`, width: '100%' }, 'aria-label': `${name}. ${sub}` }, pv, h('span', { class: 'cap' }, h('b', {}, name), h('small', {}, sub)));
  tplThumb(key, getBytes).then(u => { pv.classList.remove('wait'); pv.append(h('img', { src: u, alt: '' })); }).catch(() => pv.classList.remove('wait'));
  return b;
}
templateSheet = async function (cat) {
  let mine = (await DB.get('kv', 'templates')) || []; cat = cat || 'Kids'; const cats = ['Kids', 'Home', 'Work', 'Mine'], grid = h('div', { class: 'tpl' });
  const label = c => c === 'Mine' ? `My templates (${mine.length})` : c;
  const chips = h('div', { class: 'fchips', role: 'group', 'aria-label': 'Template groups' }, ...cats.map(c => h('button', { 'data-c': c, 'aria-pressed': String(c === cat), onclick: () => show(c) }, label(c))));
  const fill = () => { grid.innerHTML = '';
    if (cat === 'Mine') { if (!mine.length) grid.append(h('div', { class: 'empty', style: { gridColumn: '1 / -1' } }, 'Nothing saved yet. Open any file, tap More, then Save as template.'));
      mine.forEach((t, n) => { const card = tplCard(t.name, `${t.n} page${t.n === 1 ? '' : 's'} · saved by you`, false, `mine:${t.name}:${t.n}:${t.bytes.byteLength || t.bytes.length}`, async () => t.bytes, n); card.onclick = () => useTemplate(t.name, t.bytes);
        grid.append(h('div', { style: { position: 'relative' } }, card, h('button', { class: 'ibtn', style: { position: 'absolute', right: '12px', top: '12px', width: '36px', height: '36px', background: 'var(--sf)', color: 'var(--danger)', boxShadow: 'var(--shadow)' }, 'aria-label': 'Delete template ' + t.name, html: ic('trash'), onclick: async () => { if (!await confirmDel('Delete this template?', `"${t.name}" will be removed from your templates. Files made from it stay.`)) return; mine.splice(n, 1); await DB.put('kv', mine, 'templates'); if (!sheetEl || !grid.isConnected) return templateSheet('Mine'); $$('button', chips).forEach(b => { b.textContent = label(b.dataset.c); }); fill(); } }))); }); }
    else TEMPLATES.filter(t => t[0] === cat).forEach((t, n) => { const card = tplCard(t[1], t[2], !!t[3], 'tpl:' + t[1], () => tplDoc(t[4], !!t[3]), n); card.onclick = async () => useTemplate(t[1], await tplDoc(t[4], !!t[3])); grid.append(card); }); };
  /* switching groups swaps the cards in place: the sheet itself stays put */
  const show = async c => { if (c === cat) return; cat = c; $$('button', chips).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === c)));
    if (!calm()) { try { await grid.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out' }).finished; } catch (e) {} }
    fill(); const body = grid.closest('.body'); if (body) body.scrollTop = 0; };
  fill(); openSheet('Templates', [chips, grid, h('small', { style: { color: 'var(--mute)' } }, 'Tap one to open it as a new file. Type into it with Text, or export it and write by hand.')], { full: true });
};

/* ---------- reopen a file at the page you stopped on ---------- */
{ const ce = closeEditor; closeEditor = async function () { const d = ED.doc; if (d) { try { const pos = (await DB.get('kv', 'pos')) || {}; if (ED.cur > 0) pos[d.id] = ED.cur; else delete pos[d.id]; const ks = Object.keys(pos); if (ks.length > 300) delete pos[ks[0]]; await DB.put('kv', pos, 'pos'); } catch (e) {} } return ce(); }; }
{ const oe = openEditor; openEditor = async function (doc, after) { const r = await oe(doc, after);
  try { const k = ((await DB.get('kv', 'pos')) || {})[doc.id]; if (k > 0 && k < doc.pages.length && ED.doc === doc && ED.els[k]) { ED.els[k].outer.scrollIntoView({ block: 'start' }); updateCur(); if (!after) toast(`Back on page ${k + 1}, where you stopped`, { ms: 2600 }); } } catch (e) {}
  return r; }; }

/* ---------- go to page ---------- */
async function gotoPage() {
  const N = ED.doc.pages.length; closeSheet(); const v = await dialog({ title: 'Go to page', body: `Type a page number from 1 to ${N}.`, input: String(ED.cur + 1), ok: 'Go' }); if (v == null || v === false) return;
  const k = parseInt(v, 10); if (!(k >= 1 && k <= N)) return toast(`This file has ${N} ${N === 1 ? 'page' : 'pages'}`);
  ED.els[k - 1].outer.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
}
window.BOOT.then(() => { const th = $('#scrub .th2'); if (!th) return; let d = null;
  th.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  window.addEventListener('pointerup', e => { if (!d) return; const tap = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6 && Date.now() - d.t < 400; d = null; if (tap && ED.doc) gotoPage(); }); });
