'use strict';
/* extras 9: rotate any item, replace a picture in place, and the Layers panel (rename, duplicate, delete, drag to reorder). */
Object.assign(ICONS, {
  rot: '<path d="M20 12a8 8 0 1 1-2.600-5.900"/><path d="M20 4v5h-5"/>',
  grip: '<path d="M9 6v.010M15 6v.010M9 12v.010M15 12v.010M9 18v.010M15 18v.010"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
});
document.body.append(h('style', {}, `
.rh{position:absolute;left:50%;top:-40px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#1F4FFF;border:2px solid #fff;touch-action:none;box-shadow:0 2px 6px rgba(0,0,0,.280);cursor:grab}
.rh::after{content:"";position:absolute;left:50%;top:100%;width:1.500px;height:15px;margin-left:-.750px;background:#1F4FFF}
.rh::before{content:"";position:absolute;inset:5px;border-radius:50%;border:1.800px solid #fff;border-right-color:transparent}
.bighandles .rh{width:34px;height:34px;margin-left:-17px;top:-52px}
#rotchip{position:absolute;left:50%;top:70px;transform:translateX(-50%);z-index:12;background:var(--ink);color:var(--bg);font-weight:700;font-size:.820rem;padding:7px 14px;border-radius:14px;pointer-events:none;opacity:0;transition:opacity calc(var(--k)*.150s)}
#rotchip.on{opacity:1}
.rotrow{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
.rotrow button{min-height:48px;border-radius:14px;background:var(--bg);font-weight:700;font-size:.820rem;transition:transform calc(var(--k)*.150s) var(--ease)}
.rotrow button:active{transform:scale(.930)}
.rotnow{font-size:2rem;font-weight:700;text-align:center;letter-spacing:-.020em;font-variant-numeric:tabular-nums}
input[type=range].rots{width:100%;accent-color:var(--acc);height:36px}
/* layers */
.lyr-w{display:flex;flex-direction:column;gap:6px;transition:transform calc(var(--k)*.180s) var(--out)}
.lyr-w.drag{transition:none;z-index:3;position:relative}
.lyr-w.drag .lyr{box-shadow:var(--shadow);background:var(--sf)}
.lyr .grip{width:30px;height:48px;display:grid;place-items:center;color:var(--mute);touch-action:none;cursor:grab;flex:none;margin-left:-6px}
.lyr .mini{width:36px}
.lyrmore{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:0 2px 4px;animation:fadeup calc(var(--k)*.220s) var(--out)}
.lyrmore::-webkit-scrollbar{display:none}
.lyrmore button{flex:none;min-height:40px;padding:0 12px;border-radius:12px;background:var(--bg);font-weight:600;font-size:.780rem;display:flex;align-items:center;gap:6px}
.lyrmore button svg{width:16px;height:16px}
.lyrmore .del{color:var(--danger)}
.lyrpg{display:flex;align-items:center;gap:8px;justify-content:space-between}
.lyrpg b{font-size:.880rem}
.lyrpg .ibtn{width:40px;height:40px;background:var(--bg)}
.lyrpg .ibtn:disabled{opacity:.300}
.dock button{font-size:.640rem}
`));

/* ---------- rotation ---------- */
const canRotate = a => a && a.kind !== 'link';
function addRotHandle(i, id) { const a = findAnnot(i, id), n = annotEl(i, id); if (!n || !canRotate(a) || n.querySelector('.rh') || (ED.editing && ED.editing.n === n)) return; n.append(h('span', { class: 'rh', 'aria-hidden': 'true' })); }
{ const da = drawAnnot; drawAnnot = function (i, a) { const r = da(i, a), n = annotEl(i, a.id); if (n) { n.style.rotate = a.rot && a.type !== 'ink' ? a.rot + 'deg' : ''; if (ED.sel && ED.sel.id === a.id) addRotHandle(i, a.id); } return r; }; }
{ const se = select; select = function (i, id) { $$('#viewer .rh').forEach(x => x.remove()); se(i, id); if (id && ED.sel) addRotHandle(i, id); }; }
{ const be = beginEdit; beginEdit = function (i, a, fresh) { const r = be(i, a, fresh); $$('#viewer .rh').forEach(x => x.remove()); return r; }; }
function bakeInk(a, c, deg) { const t = deg * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t); a.paths = a.paths.map(p => p.map(([x, y]) => [c.x + (x - c.x) * cs - (y - c.y) * sn, c.y + (x - c.x) * sn + (y - c.y) * cs])); }
const normDeg = d => ((d + 540) % 360) - 180;
function rotChip(v) { let c = $('#rotchip'); if (!c) { c = h('div', { id: 'rotchip', 'aria-hidden': 'true' }); $('#editor').append(c); } if (v == null) return c.classList.remove('on'); c.textContent = Math.round(v) + '°'; c.classList.add('on'); }
function startRotate(e) {
  const { i, id } = ED.sel, a = findAnnot(i, id), n = annotEl(i, id); if (!a || !n) return; const c = annotCenter(a), ink = a.type === 'ink';
  const ang = P => Math.atan2(P.y - c.y, P.x - c.x) * 180 / Math.PI, a0 = ang(toPage(i, e)), base = ink ? 0 : (a.rot || 0); let did = false, cur = base;
  gesture(ev => { cur = normDeg(base + ang(toPage(i, ev)) - a0); for (const s of [-180, -135, -90, -45, 0, 45, 90, 135, 180]) if (Math.abs(cur - s) < 4) cur = s;
    if (!did) { did = true; snapshot(); } n.style.rotate = cur + 'deg'; rotChip(ink ? cur : cur); },
  () => { rotChip(null); if (!did) return; if (ink) bakeInk(a, c, cur); else if (Math.abs(cur) < .5) delete a.rot; else a.rot = Math.round(cur * 10) / 10; drawAnnot(i, a); changed(); selectionBar(); });
}
/* resizing a turned item: read the finger in the item's own, unturned frame */
let RSZ = null;
{ const tp = toPage; toPage = function (i, e) { const P = tp(i, e); if (!RSZ) return P; const t = -RSZ.rot * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t), dx = P.x - RSZ.c.x, dy = P.y - RSZ.c.y; return { ...P, x: RSZ.c.x + dx * cs - dy * sn, y: RSZ.c.y + dx * sn + dy * cs }; }; }
{ const sr = startResize; startResize = function (i, a, n) { if (a.rot && a.type !== 'ink') { RSZ = { c: annotCenter(a), rot: a.rot }; const end = () => setTimeout(() => { RSZ = null; }, 0); window.addEventListener('pointerup', end, { once: true, capture: true }); window.addEventListener('pointercancel', end, { once: true, capture: true }); } return sr(i, a, n); }; }
window.BOOT.then(() => { $('#viewer').addEventListener('pointerdown', e => { const r = e.target.closest && e.target.closest('.rh'); if (!r || !ED.sel || e.button > 0) return; e.preventDefault(); e.stopPropagation(); startRotate(e); }, true); });
function rotateSheet() {
  if (!ED.sel) return; const { i, id } = ED.sel, a = findAnnot(i, id); if (!canRotate(a)) return; const ink = a.type === 'ink'; let did = false, total = 0;
  const now = h('div', { class: 'rotnow', 'aria-live': 'polite' }), sl = h('input', { type: 'range', class: 'rots', min: -180, max: 180, step: 1, 'aria-label': 'Angle' });
  const show = () => { const v = ink ? total : (a.rot || 0); now.textContent = (ink && v > 0 ? '+' : '') + Math.round(v) + '°'; sl.value = String(Math.round(a.rot || 0)); };
  const first = () => { if (!did) { did = true; snapshot(); } };
  const by = d => { first(); if (ink) { bakeInk(a, annotCenter(a), d); total = normDeg(total + d); } else { const v = normDeg((a.rot || 0) + d); if (Math.abs(v) < .5) delete a.rot; else a.rot = v; } drawAnnot(i, a); changed(); show(); };
  sl.addEventListener('input', () => { first(); const v = +sl.value; if (!v) delete a.rot; else a.rot = v; const n = annotEl(i, id); if (n) n.style.rotate = v ? v + 'deg' : ''; now.textContent = v + '°'; });
  sl.addEventListener('change', () => { drawAnnot(i, a); changed(); });
  openSheet('Rotate', [now, ink ? null : sl, h('div', { class: 'rotrow', role: 'group', 'aria-label': 'Turn by steps' }, ...[[-90, '−90°'], [-15, '−15°'], [-1, '−1°'], [1, '+1°'], [15, '+15°'], [90, '+90°']].map(([d, t]) => h('button', { 'aria-label': `Turn ${t}`, onclick: () => by(d) }, t))),
    ink ? h('small', { style: { color: 'var(--mute)' } }, 'Drawings and shapes turn in steps. Use Undo to go back.') : h('button', { class: 'btn wide', onclick: () => { if (!a.rot) return; first(); delete a.rot; drawAnnot(i, a); changed(); show(); } }, 'Make it straight')]);
  show();
}
async function replacePicture() {
  if (!ED.sel) return; const { i, id } = ED.sel, a = findAnnot(i, id); if (!a || a.type !== 'image') return; const [f] = await pickFiles('image/*'); if (!f) return;
  try { await busy('Replacing the picture', async () => { const url = await normalizeImage(f), im = await loadImage(url), r = im.naturalHeight / im.naturalWidth, cx = a.x + a.w / 2, cy = a.y + a.h / 2, w = Math.min(a.w, a.h / r), hh = w * r;
      snapshot(); const k = uid(); ED.doc.images[k] = url; Object.assign(a, { img: k, alt: f.name, x: cx - w / 2, y: cy - hh / 2, w, h: hh }); delete a.name; drawAnnot(i, a); changed(); });
    toast('Picture replaced in the same place', { check: true }); } catch (e) { toast(e.message || 'That picture could not be used'); }
}
{ const sb = selectionBar; selectionBar = function () { sb(); if (ED.tool || !ED.sel || ED.editing || ED.multi) return; const row = $('#ctx .r:last-child'), a = findAnnot(ED.sel.i, ED.sel.id); if (!row || !a) return; const at = row.querySelector('.sep') || null;
  if (canRotate(a)) row.insertBefore(h('button', { 'aria-label': 'Rotate', title: 'Rotate', html: ic('rot'), onclick: rotateSheet }), at);
  if (a.type === 'image') row.insertBefore(h('button', { 'aria-label': 'Replace picture', title: 'Replace picture', html: ic('swap'), onclick: replacePicture }), at); }; }

/* ---------- layers panel ---------- */
function layerName(a) {
  if (a.name) return a.name; const cut = s => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 26 ? s.slice(0, 25) + '…' : s; };
  if (a.type === 'text') return cut(a.text) || 'Empty text'; if (a.type === 'note') return 'Note: ' + (cut(a.text) || 'empty'); if (a.type === 'stamp') return 'Stamp: ' + cut(a.text);
  if (a.type === 'image') return a.alt && a.alt !== 'Image' ? cut(a.alt.replace(/\.[a-z0-9]+$/i, '')) : 'Picture';
  if (a.type === 'rect') return ({ hl: 'Highlight', white: 'Whiteout', redact: 'Redaction', under: 'Underline', strike: 'Strike-through', link: 'Link: ' + cut((a.url || '').replace(/^https?:\/\//, '')) })[a.kind] || 'Box';
  if (a.type === 'ink') return a.op ? 'Highlighter stroke' : a.paths.every(p => p.length <= 6) ? 'Shape' : 'Drawing';
  return 'Item';
}
const layerKind = a => ({ text: ['text', 'Text'], ink: ['pen', a.op ? 'Highlighter' : 'Drawing'], rect: ['rect', 'Mark'], image: ['image', 'Picture'], note: ['note', 'Note'], stamp: ['stamp', 'Stamp'] })[a.type] || ['file', 'Item'];
layersSheet = function (i, focus) {
  if (!ED.doc) return; if (i == null || typeof i !== 'number') { i = ED.sel ? ED.sel.i : ED.cur; focus = ED.sel ? ED.sel.id : null; }
  if (ED.mode === 'read' && typeof setMode === 'function') setMode('edit', true);
  const list = h('div', { class: 'list' }), pgName = h('b'), prev = h('button', { class: 'ibtn', 'aria-label': 'Previous page', html: ic('back') }), next = h('button', { class: 'ibtn', 'aria-label': 'Next page', html: ic('back'), style: { transform: 'scaleX(-1)' } }); let open = null, moved = null;
  const mini = (icn, label, on, o = {}) => h('button', { class: 'mini', 'aria-label': label, title: label, 'aria-pressed': o.pressed == null ? null : String(o.pressed), html: ic(icn), onclick: on });
  const chip = (icn, label, on, cls) => h('button', { class: cls || null, onclick: on, html: ic(icn) + `<span>${label}</span>` });
  const go = k => { i = clamp(k, 0, ED.doc.pages.length - 1); focus = null; open = null; if (ED.sel) select(null); ED.els[i].outer.scrollIntoView({ block: 'start' }); render(); };
  prev.onclick = () => go(i - 1); next.onclick = () => go(i + 1);
  const flip = (a, key) => { snapshot(); a[key] = !a[key]; if (!a[key]) delete a[key]; if (ED.sel && ED.sel.id === a.id) select(null); drawAnnot(i, a); layerSync(i); changed(); render(); };
  const render = () => { const L = ED.doc.pages[i].annots, N = ED.doc.pages.length; list.innerHTML = ''; pgName.textContent = `Page ${i + 1} of ${N} · ${L.length} ${L.length === 1 ? 'layer' : 'layers'}`; prev.disabled = i === 0; next.disabled = i === N - 1;
    if (!L.length) return list.append(h('div', { class: 'empty' }, 'Nothing on this page yet. Text, pictures, drawings and stamps you add each become a layer here.'));
    [...L].reverse().forEach((a, r) => { const k = L.length - 1 - r, [icn, kind] = layerKind(a), name = layerName(a), state = [kind, r === 0 && L.length > 1 ? 'in front' : k === 0 && L.length > 1 ? 'at the back' : '', a.rot ? Math.round(a.rot) + '°' : '', a.hide ? 'hidden' : '', a.lock ? 'locked' : ''].filter(Boolean).join(' · ');
      const grip = h('span', { class: 'grip', role: 'button', 'aria-label': `Drag to reorder ${name}`, html: ic('grip') });
      const row = h('div', { class: 'lyr' + (a.id === focus ? ' cur' : '') + (a.hide ? ' off' : '') + (a.id === moved ? ' moved' : '') }, grip,
        h('button', { class: 'who', 'aria-label': `Select ${name}`, onclick: () => { if (a.hide || a.lock) return toast(a.hide ? 'Show it first to select it' : 'Unlock it first to select it'); setTool(null); const n = annotEl(i, a.id); if (n) n.scrollIntoView({ block: 'center' }); select(i, a.id); focus = a.id; render(); } }, h('span', { class: 'oi', html: ic(icn) }), h('span', { style: { minWidth: 0 } }, h('b', {}, name), h('small', {}, state))),
        mini(a.hide ? 'eyeoff' : 'eye', a.hide ? 'Show' : 'Hide', () => flip(a, 'hide')), mini(a.lock ? 'lock' : 'unlock', a.lock ? 'Unlock' : 'Lock in place', () => flip(a, 'lock'), { pressed: !!a.lock }),
        mini('more', 'More for ' + name, () => { open = open === a.id ? null : a.id; render(); }, { pressed: open === a.id }));
      const wrap = h('div', { class: 'lyr-w', 'data-id': a.id }, row);
      if (open === a.id) wrap.append(h('div', { class: 'lyrmore', role: 'group', 'aria-label': 'Layer actions' },
        chip('edit', 'Rename', async () => { const t = await dialog({ title: 'Name this layer', input: name, ok: 'Save' }); if (t == null || t === false) return; snapshot(); if (String(t).trim()) a.name = String(t).trim().slice(0, 40); else delete a.name; changed(); render(); }),
        chip('copy', 'Duplicate', () => { snapshot(); const c = JSON.parse(JSON.stringify(a)); c.id = uid(); shift(c, 12, 12); if (a.name) c.name = a.name + ' copy'; L.splice(k + 1, 0, c); drawAnnot(i, c); layerSync(i); changed(); moved = c.id; open = null; render(); }),
        chip('up', 'Forward', () => { if (layerMove(i, a.id, 1)) { moved = a.id; render(); } }), chip('down', 'Back', () => { if (layerMove(i, a.id, -1)) { moved = a.id; render(); } }),
        chip('trash', 'Delete', () => { snapshot(); if (ED.sel && ED.sel.id === a.id) select(null); ED.doc.pages[i].annots = L.filter(x => x !== a); const n = annotEl(i, a.id); if (n) n.remove(); changed(); open = null; render(); toast('Layer deleted', { action: undo, label: 'Undo', ms: 5000 }); }, 'del')));
      grip.addEventListener('pointerdown', e => { e.preventDefault(); let y0 = e.clientY; const ids = () => $$('.lyr-w', list).map(x => x.dataset.id), before = ids().join(); wrap.classList.add('drag'); if (navigator.vibrate) { try { navigator.vibrate(8); } catch (x) {} }
        const mv = ev => { const pr = wrap.previousElementSibling, nx = wrap.nextElementSibling;
          if (pr && ev.clientY < pr.getBoundingClientRect().top + pr.offsetHeight / 2) { y0 -= pr.offsetHeight + 8; list.insertBefore(wrap, pr); }
          else if (nx && ev.clientY > nx.getBoundingClientRect().top + nx.offsetHeight / 2) { y0 += nx.offsetHeight + 8; list.insertBefore(nx, wrap); }
          wrap.style.transform = `translateY(${ev.clientY - y0}px) scale(1.015)`; };
        const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); wrap.classList.remove('drag'); wrap.style.transform = '';
          const now = ids(); if (now.join() === before) return; snapshot(); const A = ED.doc.pages[i].annots, by = new Map(A.map(x => [x.id, x])); A.splice(0, A.length, ...now.reverse().map(d => by.get(d)).filter(Boolean)); layerSync(i); changed(); moved = a.id; render(); };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); });
      list.append(wrap); }); moved = null; };
  render();
  openSheet('Layers', [h('div', { class: 'lyrpg' }, prev, pgName, next), list, h('small', { style: { color: 'var(--mute)' } }, 'The top of the list sits in front. Drag the dots to reorder. Hidden layers are left out when you export.')]);
  const cur = list.querySelector('.cur'); if (cur) setTimeout(() => nudgeInto(cur, list.closest('.body')), 380);
};
window.BOOT.then(() => { const pages = $('.dock [data-tool=pages]'); if (!pages) return; const b = h('button', { 'data-tool': 'layers', 'aria-label': 'Layers', html: ic('layers') + 'Layers' }); pages.before(b); b.onclick = () => { $('#editor').classList.remove('imm'); setTool(null); layersSheet(); }; });
{ const ms = moreSheet; moreSheet = function () { ms(); if (!sheetEl) return; for (const e of $$('.opt', sheetEl)) { const t = (e.querySelector('b') || {}).textContent; if (t === 'Everything you added') e.remove(); } }; }
