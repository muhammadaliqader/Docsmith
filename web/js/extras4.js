'use strict';
/* extras 4: reader-style editor, back navigation, Insert menu, page scrubber, Files filter box. */
Object.assign(ICONS, {
  insert: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.500v7M8.500 12h7"/>',
  filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
});
document.body.append(h('style', {}, `
#editor{--canvas:color-mix(in srgb,var(--ink) 11%,var(--bg))}
#editor .bar{background:var(--sf);border-bottom:1px solid var(--line);padding:8px 8px;gap:2px;transition:margin-top calc(var(--k)*.28s) var(--out);position:relative;z-index:9}
#editor .bar .ibtn{background:none;border-radius:12px}
#editor .bar #docName{padding:0 6px}
#btnUndo:disabled,#btnRedo:disabled{display:none}
#btnExport{margin-left:4px;min-height:40px;padding:0 16px;border-radius:12px}
#viewer{background:var(--canvas);padding:14px 12px 96px;gap:12px}
.pg{box-shadow:0 1px 2px rgba(0,0,0,.18),0 6px 18px rgba(0,0,0,.12);border-radius:2px}
.dock{transition:margin-bottom calc(var(--k)*.28s) var(--out);border-radius:0;padding-top:6px}
.dock button{min-height:54px;border-radius:14px}
#editor.imm .bar{margin-top:-62px}#editor.imm .dock{margin-bottom:-90px}
#zoomer{top:auto;bottom:calc(88px + env(safe-area-inset-bottom));right:auto;left:12px;border-radius:12px;transition:opacity calc(var(--k)*.2s),transform calc(var(--k)*.25s) var(--out)}
#zoomer button{width:38px;height:34px}#zoomer span{min-width:44px}
#editor.imm #zoomer,#editor:has(#ctx:not([hidden])) #zoomer{opacity:0;pointer-events:none;transform:translateY(8px)}
#scrub{position:absolute;right:2px;z-index:7;width:44px;pointer-events:none}
#scrub .th2{position:absolute;right:0;width:30px;height:46px;border-radius:15px;background:var(--sf);box-shadow:var(--shadow);pointer-events:auto;touch-action:none;display:grid;place-items:center;opacity:0;transform:translateX(10px);transition:opacity calc(var(--k)*.25s),transform calc(var(--k)*.25s) var(--out)}
#scrub .th2::before{content:"";width:12px;height:2px;border-radius:1px;background:var(--mute);box-shadow:0 5px 0 var(--mute),0 -5px 0 var(--mute)}
#scrub .lb{position:absolute;right:38px;top:9px;background:var(--ink);color:var(--bg);font-size:.76rem;font-weight:700;padding:6px 10px;border-radius:10px;white-space:nowrap;pointer-events:none}
#scrub.show .th2{opacity:1;transform:none}
.srow{display:flex;gap:8px;align-items:center}.srow input{flex:1;min-width:0}
.fbtn{position:relative;width:48px;height:48px;border-radius:14px;background:var(--sf);display:grid;place-items:center;flex:none;transition:transform calc(var(--k)*.15s) var(--ease)}
.fbtn:active{transform:scale(.94)}.fbtn[data-on="1"]{background:var(--ink);color:var(--bg)}
.fsum{display:flex;align-items:center;gap:8px;font-size:.8rem;color:var(--mute);animation:fadeup calc(var(--k)*.25s) var(--out)}
.fsum button{min-height:36px;padding:0 12px;border-radius:18px;background:var(--sf);font-weight:700;color:var(--ink)}
.radio{display:flex;align-items:center;gap:12px;min-height:52px;padding:0 14px;border-radius:14px;background:var(--bg);width:100%;text-align:left;font-weight:600;font-size:.9rem}
.radio i{width:20px;height:20px;border-radius:50%;border:2px solid var(--mute);flex:none;display:grid;place-items:center;transition:border-color calc(var(--k)*.2s)}
.radio i::after{content:"";width:10px;height:10px;border-radius:50%;background:var(--acc);transform:scale(0);transition:transform calc(var(--k)*.25s) var(--ease)}
.radio[aria-checked=true] i{border-color:var(--acc)}.radio[aria-checked=true] i::after{transform:none}
.strip{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;padding:2px}.strip::-webkit-scrollbar{display:none}
.strip button{flex:none;width:76px;height:76px;border-radius:16px;background:#fff center/contain no-repeat;border:1.5px solid var(--line);transition:transform calc(var(--k)*.15s) var(--ease)}
.strip button:active{transform:scale(.93)}
.igrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.igrid button{min-height:76px;border-radius:16px;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:.72rem;font-weight:600;text-align:center;padding:4px;transition:transform calc(var(--k)*.15s) var(--ease);animation:fadeup calc(var(--k)*.3s) var(--out) both}
.igrid button:active{transform:scale(.93)}
`));

/* ---------- back navigation: a tool opened from Tools returns to Tools ---------- */
const NAV = { fromTools: false, t: 0 };
function backToTools() { clearTimeout(NAV.t); NAV.t = setTimeout(() => { if (!NAV.fromTools) return; if (sheetEl || busyDepth > 0 || ED.doc || $('#dlg').classList.contains('on')) return; NAV.fromTools = false; searchSheet(); }, 620); }
{ const ss = searchSheet; searchSheet = function (fav) { ss(fav); const s = sheetEl; if (!s) return; s._tools = true; NAV.fromTools = false; if (fav) return;
  s.querySelector('.body').addEventListener('click', e => { if (e.target.closest('.opt')) NAV.fromTools = true; }, true); groupTools(s); }; }
{ const cs = closeSheet; closeSheet = function (instant) { const s = sheetEl; cs(instant); if (s && !s._tools && NAV.fromTools) backToTools(); }; }
{ const pf = pickFiles; pickFiles = async function (a, m) { const r = await pf(a, m); if (!r.length && NAV.fromTools) backToTools(); return r; }; }
{ const bz = busy; busy = async function (label, fn) { try { return await bz(label, fn); } finally { if (NAV.fromTools) backToTools(); } }; }
{ const oe = openEditor; openEditor = async function (doc, after) { if (NAV.fromTools) { doc._from = 'tools'; NAV.fromTools = false; clearTimeout(NAV.t); } return oe(doc, after); }; }
{ const ce = closeEditor; closeEditor = async function () { const from = ED.doc && ED.doc._from; $('#editor').classList.remove('imm'); await ce(); if (from === 'tools') searchSheet(); }; }
document.addEventListener('pointerdown', e => { if (!sheetEl && e.target.closest('#home')) { NAV.fromTools = false; clearTimeout(NAV.t); } }, true);

/* ---------- Insert menu (pictures, stickers, stamps, codes) ---------- */
async function insertSheet() {
  const stickers = (await DB.get('kv', 'stickers')) || [], run = fn => () => { closeSheet(); fn(); };
  const pic = async () => { const [f] = await pickFiles('image/*'); if (!f) return; try { await busy('Adding the picture', async () => placeImage(await normalizeImage(f), f.name)); } catch (e) { toast(e.message || 'That picture could not be added'); } };
  const items = [['image', 'Picture', run(pic)], ['sticker', 'Stickers', () => stickerSheet()], ['sign', 'Signature', () => signSheet()], ['stamp', 'Word stamp', () => stampSheet()], ['qr', 'QR code', () => qrSheet()], ['date', 'Date', run(() => setTool('date'))], ['check', 'Tick', run(() => setTool('check'))], ['note', 'Note', run(() => setTool('note'))], ['link', 'Web link', run(() => setTool('link'))], ['hand', 'Handwriting', () => handSheet()], ['rect', 'Shape', run(() => setTool('box'))], ['text', 'Text', run(() => setTool('text'))]];
  const strip = h('div', { class: 'strip', role: 'group', 'aria-label': 'Your stickers' }, ...stickers.slice(0, 12).map((u, n) => h('button', { class: 'chk', style: { backgroundImage: `url(${u})` }, 'aria-label': 'Place sticker ' + (n + 1), onclick: async () => { closeSheet(); await placeImage(u, 'Sticker', 150); } })));
  openSheet('Insert', [h('div', { class: 'igrid' }, ...items.map(([icn, t, on], n) => h('button', { style: { animationDelay: `calc(var(--k)*${n * .025}s)` }, onclick: on, html: ic(icn) + `<span>${t}</span>` }))),
    h('div', { class: 'sec' }, h('span', {}, 'Your stickers'), h('button', { class: 'lnk', onclick: () => stickerSheet() }, stickers.length ? 'See all' : 'Make one')),
    stickers.length ? strip : h('div', { class: 'empty' }, 'Stickers you make from logos, stamps or pictures appear here for one-tap use.')]);
}
{ const dt = dockTool; dockTool = async function (t) { $('#editor').classList.remove('imm'); if (t === 'image') { setTool(null); return insertSheet(); } return dt(t); }; }

/* ---------- reader behaviour: page scrubber, tap to hide the bars ---------- */
const SC = { el: null, th: null, lb: null, t: 0 };
function scrubLayout() { const v = $('#viewer'); if (!SC.el || !ED.doc) return; SC.el.style.top = v.offsetTop + 8 + 'px'; SC.el.style.height = Math.max(60, v.clientHeight - 104) + 'px';
  const max = v.scrollHeight - v.clientHeight, r = max > 0 ? v.scrollTop / max : 0; SC.th.style.top = r * (SC.el.clientHeight - 46) + 'px'; SC.lb.style.top = r * (SC.el.clientHeight - 46) + 9 + 'px'; SC.lb.textContent = `${ED.cur + 1} / ${ED.els.length}`; SC.el.hidden = max < 40; }
function scrubShow(keep) { if (!SC.el) return; SC.el.classList.add('show'); SC.lb.hidden = false; clearTimeout(SC.t); if (!keep) SC.t = setTimeout(() => { SC.el.classList.remove('show'); SC.lb.hidden = true; }, 1500); }
{ const uc = updateCur; updateCur = function () { uc(); $('#zLabel').textContent = Math.round(ED.zoom * 100) + '%'; scrubLayout(); }; }
{ const st = setTool; setTool = function (t) { if (t) $('#editor').classList.remove('imm'); st(t); }; }
window.BOOT.then(() => {
  $('#btnBack').innerHTML = ic('back'); $('#btnBack').setAttribute('aria-label', 'Back');
  const find = h('button', { class: 'ibtn', id: 'btnFind', 'aria-label': 'Find text', html: ic('search'), onclick: () => findSheet() }); $('#btnUndo').before(find);
  const ins = $('.dock [data-tool=image]'); ins.innerHTML = ic('insert') + 'Insert';
  SC.el = h('div', { id: 'scrub', hidden: true }, SC.lb = h('div', { class: 'lb', hidden: true }), SC.th = h('div', { class: 'th2', role: 'slider', tabindex: '0', 'aria-label': 'Scroll through pages' })); $('#editor').append(SC.el);
  const v = $('#viewer'); let hadSel = false, down = null;
  v.addEventListener('scroll', () => { if (ED.doc) scrubShow(); }, { passive: true });
  SC.th.addEventListener('pointerdown', e => { e.preventDefault(); const r0 = SC.el.getBoundingClientRect(); scrubShow(true);
    gesture(ev => { const r = clamp((ev.clientY - r0.top - 23) / (r0.height - 46), 0, 1); v.scrollTop = r * (v.scrollHeight - v.clientHeight); scrubShow(true); }, () => scrubShow()); });
  SC.th.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key]; if (!d || !ED.doc) return; e.preventDefault(); const k = clamp(ED.cur + d, 0, ED.els.length - 1); ED.els[k].outer.scrollIntoView({ block: 'start' }); scrubShow(); });
  v.addEventListener('pointerdown', e => { hadSel = !!(ED.sel || ED.multi || ED.editing); down = [e.clientX, e.clientY]; }, true);
  v.addEventListener('click', e => { if (!ED.doc || ED.tool || ED.editing || ED.multi || ED.sel || hadSel) return; if (e.target.closest('.an, .lassobox')) return; if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; if (v._tapT) { clearTimeout(v._tapT); v._tapT = 0; return dblZoom(e); } v._tapT = setTimeout(() => { v._tapT = 0; $('#editor').classList.toggle('imm'); setTimeout(scrubLayout, 320); }, 270); });
  window.addEventListener('resize', () => setTimeout(scrubLayout, 300));
});

/* ---------- Files: one filter box instead of sort tabs ---------- */
const SORTS = [['recent', 'Newest first'], ['old', 'Oldest first'], ['name', 'Name, A to Z'], ['size', 'Largest first']];
const filtersOn = () => (LIB.sort && LIB.sort !== 'recent') || LIB.pinned;
function filterBtn() { return h('button', { class: 'fbtn', 'data-on': filtersOn() ? '1' : '0', 'aria-label': filtersOn() ? 'Sort and filter, active' : 'Sort and filter', html: ic('filter'), onclick: filterSheet }); }
function filterSummary() { if (!filtersOn()) return null; const parts = []; if (LIB.sort && LIB.sort !== 'recent') parts.push(SORTS.find(s => s[0] === LIB.sort)[1]); if (LIB.pinned) parts.push('Pinned only');
  return h('div', { class: 'fsum' }, h('span', { style: { flex: 1 } }, parts.join(' · ')), h('button', { onclick: () => { LIB.sort = 'recent'; LIB.pinned = false; renderLibrary(); } }, 'Clear')); }
function filterSheet() {
  const radios = SORTS.map(([v, t]) => h('button', { class: 'radio', role: 'radio', 'aria-checked': String((LIB.sort || 'recent') === v), onclick: e => { LIB.sort = v; radios.forEach(r => r.setAttribute('aria-checked', String(r === e.currentTarget))); renderLibrary(); } }, h('i'), t));
  openSheet('Sort and filter', [h('b', {}, 'Sort by'), h('div', { role: 'radiogroup', 'aria-label': 'Sort by', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, ...radios), h('b', {}, 'Show'),
    toggleRow('Pinned files only', '', LIB.pinned, v => { LIB.pinned = v; renderLibrary(); }),
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', style: { flex: 1 }, onclick: () => { LIB.sort = 'recent'; LIB.pinned = false; closeSheet(); renderLibrary(); } }, 'Reset'), h('button', { class: 'btn pri', style: { flex: 2 }, onclick: () => closeSheet() }, 'Done'))]);
}
