'use strict';
/* extras: pen presets, shapes, eraser, tooltips, scanner, stickers, paper, PowerPoint, backup, navigation. */
Object.assign(ICONS, {
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  eraser: '<path d="M4 16l9-10 7 6-7 8H8zM9 20h11M10 9.5l6.5 6"/>',
  marker: '<path d="M14 4l6 6-8 8H7l-1-5zM4 21h7"/>',
  tri: '<path d="M12 4l9 16H3z"/>', diamond: '<path d="M12 3l8 9-8 9-8-9z"/>',
  sticker: '<path d="M5 4h14a1 1 0 0 1 1 1v8l-7 7H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM20 13h-6a1 1 0 0 0-1 1v6"/>',
  ppt: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M12 17v3M8 20h8M9 13V9h2.5a1.5 1.5 0 0 1 0 3H9"/>',
  backup: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9.5 4.2 4.2 0 0 1 17.5 18M12 20v-8M9 15l3-3 3 3"/>',
  crop: '<path d="M7 3v14h14M3 7h14v14"/>', allpages: '<rect x="7" y="3" width="13" height="14" rx="2"/><path d="M4 8v11a2 2 0 0 0 2 2h9M11 10h5M13.500 7.500v5"/>',
});
document.head.append(h('style', {}, `
#ctx .in{flex-direction:column;align-items:stretch;gap:4px;overflow:visible;border-radius:20px}
#ctx .r{display:flex;align-items:center;gap:4px;overflow-x:auto;scrollbar-width:none}#ctx .r::-webkit-scrollbar{display:none}
#ctx button.chip2{height:36px;min-width:0;padding:0 11px;border-radius:18px;font-size:.76rem}
#ctx .dot{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;border:2px solid transparent}
#ctx button[aria-pressed=true] .dot{border-color:var(--on)}
#ctx .dot i{display:block;border-radius:50%}
#tip{position:fixed;z-index:95;background:var(--ink);color:var(--bg);font-size:.78rem;font-weight:700;padding:7px 11px;border-radius:10px;pointer-events:none;opacity:0;transform:translateY(6px);transition:opacity calc(var(--k)*.16s),transform calc(var(--k)*.2s) var(--ease);box-shadow:var(--shadow);white-space:nowrap}
#tip.on{opacity:1;transform:none}
.wheel{position:relative;height:52px;border-radius:16px;display:flex;align-items:center;gap:12px;padding:0 14px;background:var(--bg);font-weight:700;font-size:.9rem}
.wheel i{width:34px;height:34px;border-radius:50%;background:conic-gradient(red,#ff0,#0f0,#0ff,#00f,#f0f,red);flex:none;border:3px solid var(--sf)}
.wheel input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
.stage{position:relative;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none;line-height:0}
.stage canvas{max-width:100%;max-height:50dvh;border-radius:10px}
.stage svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.cnr{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:#fff;border:3px solid #1F4FFF;touch-action:none;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.cnr::after{content:"";position:absolute;inset:-10px}
.stk{width:calc(33.33% - 8px);aspect-ratio:1;border-radius:16px;background:#fff center/contain no-repeat;border:1.5px solid var(--line);position:relative}
`));

/* ---------- settings: animation speed and pen presets ---------- */
const PALETTE = ['#14171F', '#4D5464', '#8A93A6', '#FFFFFF', '#C62B2B', '#E8590C', '#F2A900', '#FFE14A', '#16794C', '#2FB380', '#0E9AA7', '#1F4FFF', '#4263EB', '#7A5CFF', '#C2255C', '#F06595', '#8B5E34', '#B4690E', '#0B7285', '#2B8A3E'];
const pens = () => SET.pens || (SET.pens = [{ color: '#14171F', width: 2.4 }, { color: '#1F4FFF', width: 2.4 }, { color: '#C62B2B', width: 3.6 }]);
const marks = () => SET.marks || (SET.marks = [{ color: '#FFE14A', width: 14 }, { color: '#9BE89B', width: 14 }, { color: '#FFB3D1', width: 14 }]);
ED.pi = 0; ED.mi = 0; ED.last = {};
const _applySettings = applySettings;
applySettings = function () { _applySettings(); document.documentElement.style.setProperty('--k', SET.speed || 1.1); };
function usePen(k) { ED.pi = k; ED.pen = { ...pens()[k] }; }

function swatchGrid(colors, cur, on) {
  const g = h('div', { class: 'sws' }, ...colors.map(c => h('button', { style: { background: c }, 'aria-label': 'Colour ' + c, 'aria-pressed': String(c.toLowerCase() === String(cur).toLowerCase()), onclick: e => { $$('button', g).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); on(c); } })));
  return g;
}
function wheel(cur, on) {
  const inp = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(cur) ? cur : '#000000', 'aria-label': 'Colour wheel' });
  inp.addEventListener('input', e => on(e.target.value, true)); inp.addEventListener('change', e => { const c = e.target.value; SET.recent = [c, ...(SET.recent || []).filter(x => x !== c)].slice(0, 6); saveSettings(); on(c); });
  return h('label', { class: 'wheel' }, h('i'), 'Colour wheel: pick any colour', inp);
}
colorSheet = function (title, colors, cur, on) {
  const all = [...new Set([...colors, ...PALETTE].map(c => c.toUpperCase()))], rec = (SET.recent || []);
  const pick = (c, live) => { on(c); if (!live) closeSheet(); };
  openSheet(title, [swatchGrid(all, cur, c => pick(c)), rec.length ? h('b', { style: { fontSize: '.8rem', color: 'var(--mute)' } }, 'Your recent colours') : null, rec.length ? swatchGrid(rec, cur, c => pick(c)) : null, wheel(cur, (c, live) => { if (!live) pick(c); })]);
};
function penSheet(kind, k) {
  const list = kind === 'pen' ? pens() : marks(), p = list[k];
  const prev = h('canvas', { width: 640, height: 130, 'aria-hidden': 'true', style: { width: '100%', height: '64px', background: '#fff', borderRadius: '14px', border: '1.5px solid var(--line)' } });
  const val = h('span', {}, '');
  const draw = () => { const g = prev.getContext('2d'); g.clearRect(0, 0, 640, 130); g.lineCap = 'round'; g.strokeStyle = p.color; g.globalAlpha = kind === 'pen' ? 1 : .45; g.lineWidth = p.width * 2.2; g.beginPath(); g.moveTo(50, 80); g.bezierCurveTo(190, 0, 330, 150, 590, 50); g.stroke(); g.globalAlpha = 1; val.textContent = p.width.toFixed(1) + ' pt'; };
  const commit = () => { saveSettings(); if (kind === 'pen' && ED.pi === k) ED.pen = { ...p }; draw(); };
  const range = h('input', { type: 'range', min: kind === 'pen' ? .5 : 6, max: kind === 'pen' ? 12 : 30, step: kind === 'pen' ? .1 : 1, value: p.width, 'aria-label': 'Thickness', oninput: e => { p.width = +e.target.value; commit(); } });
  openSheet(kind === 'pen' ? `Pen ${k + 1}` : `Highlighter ${k + 1}`, [prev,
    h('label', { class: 'f' }, h('span', { style: { display: 'flex', justifyContent: 'space-between' } }, 'Thickness', val), range),
    swatchGrid(kind === 'pen' ? PALETTE : [...HLS, '#FFC078', '#C3B5FF', '#A5F3E4', ...PALETTE.slice(4, 12)], p.color, c => { p.color = c; commit(); }),
    wheel(p.color, c => { p.color = c; commit(); }),
    h('button', { class: 'btn pri', onclick: () => closeSheet() }, 'Done')], { onClose: () => { if (ED.tool) toolBar(); } });
  draw();
}

/* ---------- context bar with rows and sections ---------- */
bar = function (items) {
  const c = $('#ctx'), box = $('#ctx .in'); box.innerHTML = '';
  if (!items || !items.length) { c.hidden = true; return; }
  let row = h('div', { class: 'r' }); box.append(row);
  for (const it of items) {
    if (!it) continue;
    if (it === 'br') { row = h('div', { class: 'r' }); box.append(row); continue; }
    if (it === '|') { row.append(h('span', { class: 'sep' })); continue; }
    if (it.note) { row.append(h('span', { style: { padding: '0 10px', fontSize: '.8rem', fontWeight: 600, whiteSpace: 'nowrap' } }, it.note)); continue; }
    const b = h('button', { 'aria-label': it.label, 'aria-pressed': it.pressed == null ? null : String(!!it.pressed), class: it.chip ? 'chip2' : null, onclick: it.on });
    if (it.dot) { const d = clamp(it.dot.width * (it.dot.mark ? .9 : 2.6), 6, 22); b.append(h('span', { class: 'dot' }, h('i', { style: { width: d + 'px', height: d + 'px', background: it.dot.color, opacity: it.dot.mark ? .75 : 1, boxShadow: '0 0 0 1px rgba(128,128,128,.5)' } }))); }
    if (it.sw) b.append(h('span', { class: 'sw', style: { background: it.sw } }));
    if (it.ic) b.insertAdjacentHTML('beforeend', ic(it.ic));
    if (it.text || it.chip) b.append(it.text || it.chip);
    row.append(b);
  }
  c.hidden = false;
};
const GROUPS = [['draw', 'Draw', ['pen', 'marker', 'eraser']], ['shape', 'Shapes', ['arrow', 'line', 'box', 'oval', 'tri', 'diamond']], ['marks', 'Marks', ['hl', 'under', 'strike', 'note']], ['stamps', 'Stamps', ['check', 'cross', 'date', 'stamp', 'sticker']], ['cover', 'Cover', ['white', 'redact']]];
const TOOLINFO = { pen: ['pen', 'Pen'], marker: ['marker', 'Highlighter pen'], eraser: ['eraser', 'Eraser'], arrow: ['arrow', 'Arrow'], line: ['line', 'Line'], box: ['rect', 'Rectangle'], oval: ['oval', 'Ellipse'], tri: ['tri', 'Triangle'], diamond: ['diamond', 'Diamond'],
  hl: ['hl', 'Highlight'], under: ['under', 'Underline'], strike: ['strike', 'Strike through'], note: ['note', 'Sticky note'], stamp: ['stamp', 'Word stamp'], sticker: ['sticker', 'My stickers'], check: ['check', 'Tick stamp'], cross: ['cross', 'Cross stamp'], date: ['date', 'Date stamp'], white: ['white', 'Whiteout'], redact: ['redact', 'Redact'] };
DRAG_TOOLS.push('marker', 'eraser', 'tri', 'diamond');
const _setTool = setTool;
setTool = function (t) { if (t) { const G = GROUPS.find(G => G[2].includes(t)); if (G) ED.last[G[0]] = t; } _setTool(t); };
toolBar = function () {
  const t = ED.tool, done = { ic: 'check', label: 'Done', on: () => setTool(null) };
  if (t === 'text' || t === 'retext') return bar([done, '|',
    { ic: 'text', text: 'Add text', label: 'Tap the page to add text', pressed: t === 'text', on: () => setTool('text') },
    { ic: 'edit', text: 'Edit existing', label: 'Drag over existing text to rewrite it', pressed: t === 'retext', on: () => setTool('retext') },
    '|', { note: t === 'text' ? 'Tap the page' : 'Drag over the text' }]);
  const g = GROUPS.find(G => G[2].includes(t)) || GROUPS[0];
  const items = [done, '|', ...GROUPS.map(G => ({ chip: G[1], label: G[1], pressed: G === g, on: () => setTool(ED.last[G[0]] || G[2][0]) })), 'br'];
  for (const id of g[2]) { const [icn, label] = TOOLINFO[id];
    items.push({ ic: icn, label, pressed: t === id, on: id === 'stamp' ? stampSheet : id === 'sticker' ? stickerSheet : () => setTool(id) }); }
  items.push('|');
  if (t === 'marker') marks().forEach((p, k) => items.push({ dot: { ...p, mark: 1 }, label: `Highlighter ${k + 1}. Tap again to change it`, pressed: ED.mi === k, on: () => { if (ED.mi === k) penSheet('mark', k); else { ED.mi = k; toolBar(); } } }));
  else if (t === 'hl') items.push({ sw: ED.hl, label: 'Highlight colour', on: () => colorSheet('Highlight colour', HLS, ED.hl, c => { ED.hl = c; toolBar(); }) });
  else if (t === 'eraser') eraserItems(items);
  else if (g[0] === 'cover' || t === 'note' || t === 'date' || t === 'stamp') items.push({ note: t === 'white' ? 'Drag to cover' : t === 'redact' ? 'Drag to black out' : 'Tap the page' });
  else pens().forEach((p, k) => items.push({ dot: p, label: `Pen ${k + 1}. Tap again to change it`, pressed: ED.pi === k, on: () => { if (ED.pi === k) penSheet('pen', k); else { usePen(k); toolBar(); } } }));
  bar(items);
};

/* ---------- freehand, snapping, eraser, extra shapes ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function snapStroke(pts) {
  let L = 0; for (let k = 1; k < pts.length; k++) L += dist(pts[k], pts[k - 1]); const a = pts[0], b = pts[pts.length - 1], d = dist(a, b);
  if (L < 24) return null;
  if (d > L * .88) return [[a, b]];
  if (d < L * .22) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 || 1, ry = (y1 - y0) / 2 || 1; let m = 0;
    for (const [x, y] of pts) m += ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; m /= pts.length;
    if (m < 1.2) { const o = []; for (let k = 0; k <= 56; k++) { const q = k / 56 * Math.PI * 2; o.push([cx + Math.cos(q) * rx, cy + Math.sin(q) * ry]); } return [o]; }
    return [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
  }
  return null;
}
function freehand(i, P0, t) {
  const E = ED.els[i], p = ED.doc.pages[i], st = t === 'marker' ? { ...marks()[ED.mi], op: .42 } : { ...ED.pen };
  const pts = [[P0.x, P0.y]], NS = 'http://www.w3.org/2000/svg'; let lastMove = performance.now();
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`); Object.assign(svg.style, { position: 'absolute', left: 0, top: 0, width: p.w + 'px', height: p.h + 'px', pointerEvents: 'none', opacity: st.op || 1, mixBlendMode: st.op ? 'multiply' : '' });
  const path = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ fill: 'none', stroke: st.color, 'stroke-width': st.width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: pathD(pts) })) path.setAttribute(k, v);
  svg.append(path); E.layer.append(svg);
  gesture(ev => { const P = toPage(i, ev), l = pts[pts.length - 1]; if (Math.hypot(P.x - l[0], P.y - l[1]) < .7) return; if (Math.hypot(P.x - l[0], P.y - l[1]) > 2.5 / ED.s) lastMove = performance.now(); pts.push([P.x, P.y]); path.setAttribute('d', pathD(pts)); },
    () => { svg.remove(); snapshot(); let paths = [pts]; const held = performance.now() - lastMove > 480;
      if (held && t === 'pen') { const s = snapStroke(pts); if (s) { paths = s; toast('Straightened'); } }
      const a = { type: 'ink', color: st.color, width: st.width, paths }; if (st.op) a.op = st.op; addAnnot(i, a, false); });
}
function segDist(P, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy; let u = l2 ? ((P.x - a[0]) * vx + (P.y - a[1]) * vy) / l2 : 0; u = clamp(u, 0, 1); return Math.hypot(P.x - a[0] - u * vx, P.y - a[1] - u * vy); }
function erase(i) {
  let did = false; const pg = ED.doc.pages[i], reach = Math.max(5, 9 / ED.s);
  const at = P => { for (const a of [...pg.annots]) { let hit = false;
      if (a.type === 'ink') { for (const path of a.paths) { if (path.length === 1 && Math.hypot(P.x - path[0][0], P.y - path[0][1]) < reach + a.width) hit = true; for (let k = 1; k < path.length && !hit; k++) if (segDist(P, path[k - 1], path[k]) < reach + a.width / 2) hit = true; if (hit) break; } }
      else if (a.type === 'rect' && a.kind === 'hl') hit = P.x > a.x && P.x < a.x + a.w && P.y > a.y && P.y < a.y + a.h;
      if (hit) { if (!did) { did = true; snapshot(); } pg.annots = pg.annots.filter(x => x !== a); const n = annotEl(i, a.id); if (n) n.remove(); } } };
  return { at, end: () => { if (did) changed(); } };
}
const _startDraw = startDraw;
startDraw = function (i, P0) {
  const t = ED.tool;
  if (t === 'pen' || t === 'marker') return freehand(i, P0, t);
  if (t === 'eraser') { const e = erase(i); e.at(P0); return gesture(ev => e.at(toPage(i, ev)), e.end); }
  if (t === 'tri' || t === 'diamond') {
    const E = ED.els[i], box = h('div', { class: 'drawbox' }); E.layer.append(box); let R = { x: P0.x, y: P0.y, w: 0, h: 0 };
    return gesture(ev => { const P = toPage(i, ev); R = { x: Math.min(P.x, P0.x), y: Math.min(P.y, P0.y), w: Math.abs(P.x - P0.x), h: Math.abs(P.y - P0.y) }; Object.assign(box.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px' }); },
      () => { box.remove(); if (R.w < 6 || R.h < 6) return; snapshot(); const { x, y, w, h: hh } = R;
        const pts = t === 'tri' ? [[x + w / 2, y], [x + w, y + hh], [x, y + hh], [x + w / 2, y]] : [[x + w / 2, y], [x + w, y + hh / 2], [x + w / 2, y + hh], [x, y + hh / 2], [x + w / 2, y]];
        addAnnot(i, { type: 'ink', color: ED.pen.color, width: ED.pen.width, paths: [pts], free: true }, false); });
  }
  return _startDraw(i, P0);
};

/* ---------- selection extras: on every page, save as sticker ---------- */
const _selectionBar = selectionBar;
selectionBar = function () {
  _selectionBar(); if (ED.tool || !ED.sel || ED.editing) return;
  const { i, id } = ED.sel, a = findAnnot(i, id), row = $('#ctx .r:last-child'); if (!a || !row) return;
  const add = (icn, label, on) => { const b = h('button', { 'aria-label': label, onclick: on, html: ic(icn) }); row.insertBefore(b, row.querySelector('.sep') || null); };
  if (['image', 'stamp', 'text', 'note'].includes(a.type) && ED.doc.pages.length > 1) add('allpages', 'Put this on every page', () => {
    snapshot(); const p0 = ED.doc.pages[i]; ED.doc.pages.forEach((p, j) => { if (j === i) return; const c = JSON.parse(JSON.stringify(a)); c.id = uid(); c.x = a.x / p0.w * p.w; c.y = a.y / p0.h * p.h; p.annots.push(c); drawAnnot(j, c); });
    changed(); toast(`Added to all ${ED.doc.pages.length} pages`, { check: true, action: undo }); });
  if (a.type === 'image') add('sticker', 'Save as a sticker', async () => { await saveSticker(ED.doc.images[a.img]); toast('Saved to My stickers', { check: true }); });
};

/* ---------- press-and-hold names ---------- */
(() => {
  const tip = h('div', { id: 'tip', role: 'tooltip' }); document.body.append(tip); let timer = 0, kill = false, x0 = 0, y0 = 0, hideT = 0;
  const SEL = '#ctx button, .dock button, #editor .bar button, .pbar button, #zoomer button, .sheet header .ibtn, #home .ibtn';
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest(SEL); kill = false; clearTimeout(timer); if (!b) return; x0 = e.clientX; y0 = e.clientY;
    const label = b.getAttribute('aria-label') || b.textContent.trim(); if (!label) return;
    timer = setTimeout(() => { kill = true; tip.textContent = label; tip.classList.add('on'); const r = b.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 10) + 'px';
      clearTimeout(hideT); hideT = setTimeout(() => tip.classList.remove('on'), 2200); }, 460);
  }, true);
  document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clearTimeout(timer); }, true);
  const up = () => { clearTimeout(timer); if (kill) { clearTimeout(hideT); hideT = setTimeout(() => tip.classList.remove('on'), 1300); } };
  document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', () => { clearTimeout(timer); kill = false; }, true);
  document.addEventListener('click', e => { if (kill) { kill = false; e.stopPropagation(); e.preventDefault(); } }, true);
})();

/* ---------- stickers ---------- */
async function saveSticker(url) { const s = (await DB.get('kv', 'stickers')) || []; if (!s.includes(url)) { s.unshift(url); await DB.put('kv', s.slice(0, 30), 'stickers'); } }
async function stickerSheet() {
  const list = (await DB.get('kv', 'stickers')) || [];
  const grid = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px' } });
  if (!list.length) grid.append(h('div', { class: 'empty', style: { width: '100%' } }, 'No stickers yet. Make one from a logo, a company stamp or any picture, with or without its background.'));
  list.forEach((u, n) => grid.append(h('div', { class: 'stk chk', style: { backgroundImage: `url(${u})` } },
    h('button', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%' }, 'aria-label': 'Use sticker ' + (n + 1), onclick: async () => { closeSheet(); if (!ED.doc) return; await placeImage(u, 'Sticker', 150); } }),
    h('button', { class: 'ibtn', style: { position: 'absolute', right: '-8px', top: '-8px', width: '32px', height: '32px', borderRadius: '50%', background: 'var(--sf2)' }, 'aria-label': 'Delete sticker ' + (n + 1), html: ic('close'), onclick: async () => { if (!await confirmDel('Delete this sticker?', 'It will be removed from this device. Stickers already on pages stay.')) return; list.splice(n, 1); await DB.put('kv', list, 'stickers'); stickerSheet(); } }))));
  const make = async () => { const [f] = await pickFiles('image/*'); if (!f) return;
    try { const url = await normalizeImage(f, 1200); const fin = async out => { await saveSticker(out); toast('Sticker saved', { check: true }); if (ED.doc) await placeImage(out, 'Sticker', 150); else stickerSheet(); };
      if (await dialog({ title: 'Remove the background?', body: 'Good for logos, stamps and signatures. Keep it for photos.', ok: 'Remove it', cancel: 'Keep it' })) cutoutSheet(url, fin, { title: 'Make a sticker', done: 'Save sticker' }); else { closeSheet(); fin(url); } }
    catch (e) { dialog({ title: 'That picture could not be used', body: e.message, cancel: null }); } };
  openSheet('My stickers', [grid, h('button', { class: 'btn pri', onclick: make, html: ic('plus') + '<span>New sticker from a picture</span>' }), h('small', { style: { color: 'var(--mute)' } }, 'Tip: select a sticker on the page and use “Put this on every page” to make it a logo watermark.')]);
}

/* ---------- scanner: straighten, crop, filter ---------- */
function solve8(A, b) { const n = 8; for (let c = 0; c < n; c++) { let m = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r; [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]]; const pv = A[c][c] || 1e-12;
    for (let r = c + 1; r < n; r++) { const f = A[r][c] / pv; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
  const x = new Array(n); for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / (A[r][r] || 1e-12); } return x; }
function warpQuad(src, q) {
  let W = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), H = Math.max(dist(q[0], q[3]), dist(q[1], q[2])); const k = Math.min(1, 2200 / Math.max(W, H)); W = Math.max(8, Math.round(W * k)); H = Math.max(8, Math.round(H * k));
  const D = [[0, 0], [W, 0], [W, H], [0, H]], A = [], b = [];
  D.forEach(([x, y], n) => { const [u, v] = q[n]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); });
  const m = solve8(A, b), sw = src.width, sh = src.height, sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const den = m[6] * x + m[7] * y + 1, u = (m[0] * x + m[1] * y + m[2]) / den, v = (m[3] * x + m[4] * y + m[5]) / den, o = (y * W + x) * 4;
    const x0 = clamp(Math.floor(u), 0, sw - 2), y0 = clamp(Math.floor(v), 0, sh - 2), fx = clamp(u - x0, 0, 1), fy = clamp(v - y0, 0, 1), p = (y0 * sw + x0) * 4;
    for (let c = 0; c < 3; c++) d[o + c] = (sd[p + c] * (1 - fx) + sd[p + 4 + c] * fx) * (1 - fy) + (sd[p + sw * 4 + c] * (1 - fx) + sd[p + sw * 4 + 4 + c] * fx) * fy;
    d[o + 3] = 255; }
  g.putImageData(im, 0, 0); return out;
}
const SCAN_FILTERS = [['orig', 'Original'], ['doc', 'Document'], ['bw', 'Black & white'], ['grey', 'Grey'], ['vivid', 'Vivid']];
function filterCanvas(c, name) {
  if (name === 'orig') return c; const w = c.width, hh = c.height, g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, w, hh), d = im.data; let bg = null;
  if (name === 'doc' || name === 'bw') { const s = document.createElement('canvas'); s.width = Math.max(6, Math.round(w / 30)); s.height = Math.max(6, Math.round(hh / 30)); const sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, s.width, s.height);
    const b = document.createElement('canvas'); b.width = w; b.height = hh; const bx = b.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(s, 0, 0, w, hh); bg = bx.getImageData(0, 0, w, hh).data; }
  const cv = v => v < 0 ? 0 : v > 255 ? 255 : v;
  for (let i = 0; i < d.length; i += 4) { let r = d[i], gg = d[i + 1], b = d[i + 2];
    if (bg) { r = r / Math.max(50, bg[i]) * 232; gg = gg / Math.max(50, bg[i + 1]) * 232; b = b / Math.max(50, bg[i + 2]) * 232; r = cv((r - 128) * 1.35 + 150); gg = cv((gg - 128) * 1.35 + 150); b = cv((b - 128) * 1.35 + 150);
      if (name === 'bw') { const l = .299 * r + .587 * gg + .114 * b, v = l > 175 ? 255 : l < 105 ? 0 : (l - 105) / 70 * 255; r = gg = b = v; } }
    else if (name === 'grey') { r = gg = b = .299 * r + .587 * gg + .114 * b; }
    else if (name === 'vivid') { const l = .299 * r + .587 * gg + .114 * b; r = cv(((l + (r - l) * 1.4) - 128) * 1.12 + 132); gg = cv(((l + (gg - l) * 1.4) - 128) * 1.12 + 132); b = cv(((l + (b - l) * 1.4) - 128) * 1.12 + 132); }
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; }
  g.putImageData(im, 0, 0); return c;
}
function scanEdit(url, n, total) {
  return new Promise(async res => {
    let done = false; const fin = v => { if (done) return; done = true; closeSheet(); res(v); };
    const im = await loadImage(url), k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight));
    let src = document.createElement('canvas'); src.width = Math.round(im.naturalWidth * k); src.height = Math.round(im.naturalHeight * k); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height);
    let filter = window.__scanFilter || 'doc', q = [[.04, .04], [.96, .04], [.96, .96], [.04, .96]];
    const view = h('canvas', { 'aria-label': 'Scan preview' }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    poly.setAttribute('fill', 'rgba(31,79,255,.12)'); poly.setAttribute('stroke', '#1F4FFF'); poly.setAttribute('stroke-width', '2'); poly.setAttribute('vector-effect', 'non-scaling-stroke'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.append(poly);
    const stage = h('div', { class: 'stage' }, view, svg), hs = q.map((_, c) => h('div', { class: 'cnr', role: 'slider', tabindex: '0', 'aria-label': ['Top left', 'Top right', 'Bottom right', 'Bottom left'][c] + ' corner' }));
    stage.append(...hs);
    const place = () => { poly.setAttribute('points', q.map(p => p[0] * 100 + ',' + p[1] * 100).join(' ')); hs.forEach((hd, c) => { hd.style.left = q[c][0] * 100 + '%'; hd.style.top = q[c][1] * 100 + '%'; }); };
    const paint = () => { const pk = Math.min(1, 900 / Math.max(src.width, src.height)); view.width = Math.round(src.width * pk); view.height = Math.round(src.height * pk); view.getContext('2d').drawImage(src, 0, 0, view.width, view.height); filterCanvas(view, filter); place(); };
    hs.forEach((hd, c) => { hd.addEventListener('pointerdown', e => { e.preventDefault(); gesture(ev => { const r = view.getBoundingClientRect(); q[c] = [clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)]; place(); }, () => {}); });
      hd.addEventListener('keydown', e => { const d = { ArrowLeft: [-.01, 0], ArrowRight: [.01, 0], ArrowUp: [0, -.01], ArrowDown: [0, .01] }[e.key]; if (!d) return; e.preventDefault(); q[c] = [clamp(q[c][0] + d[0], 0, 1), clamp(q[c][1] + d[1], 0, 1)]; place(); }); });
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filter', style: { overflowX: 'auto' } }, ...SCAN_FILTERS.map(([id, t]) => h('button', { style: { flex: 'none', padding: '0 12px' }, 'aria-pressed': String(id === filter), onclick: e => { filter = id; $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); paint(); } }, t)));
    const rotate = () => { const r = document.createElement('canvas'); r.width = src.height; r.height = src.width; const g = r.getContext('2d'); g.translate(r.width, 0); g.rotate(Math.PI / 2); g.drawImage(src, 0, 0); src = r; q = [[.04, .04], [.96, .04], [.96, .96], [.04, .96]]; paint(); };
    const use = async () => { const out = await busy('Cleaning up the scan', async () => { await sleep(20); const w = warpQuad(src, q.map(p => [p[0] * src.width, p[1] * src.height])); filterCanvas(w, filter); return w.toDataURL('image/jpeg', .9); }); fin(out); };
    openSheet(total > 1 ? `Scan ${n} of ${total}` : 'Scan', [stage,
      h('small', { style: { color: 'var(--mute)' } }, 'Drag the four corners onto the edges of the paper. The page is straightened when you continue.'), seg,
      h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', onclick: rotate, html: ic('rotate') + '<span>Rotate</span>' }), h('button', { class: 'btn', onclick: () => { q = [[0, 0], [1, 0], [1, 1], [0, 1]]; place(); }, html: ic('crop') + '<span>Whole picture</span>' }), h('button', { class: 'btn pri', style: { flex: 1 }, onclick: use }, n < total ? 'Next' : 'Done'))],
      { full: true, onClose: () => fin(null) });
    paint();
  });
}
async function urlToPdfPage(out, url) { const im = await loadImage(url), e = await out.embedJpg(dataURLBytes(url)); const s = Math.min(595 / im.naturalWidth, 842 / im.naturalHeight, 1) || 1, land = im.naturalWidth > im.naturalHeight, f = Math.min((land ? 842 : 595) / im.naturalWidth, (land ? 595 : 842) / im.naturalHeight); out.addPage([im.naturalWidth * f, im.naturalHeight * f]).drawImage(e, { x: 0, y: 0, width: im.naturalWidth * f, height: im.naturalHeight * f }); }
async function scanFlow() {
  const files = await pickFiles('image/*', true); if (!files.length) return; const shots = [];
  try {
    for (let n = 0; n < files.length; n++) { const url = await busy('Opening picture', () => normalizeImage(files[n], 2400)); const r = await scanEdit(url, n + 1, files.length); if (r) shots.push(r); await sleep(calm() ? 0 : 380); }
    if (!shots.length) return;
    await busy('Making your document', async () => { const out = await PDFLib.PDFDocument.create(); for (const u of shots) await urlToPdfPage(out, u); const doc = await newDoc('Scan ' + new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }), [new Uint8Array(await out.save())]); await openEditor(doc); });
    toast(shots.length > 1 ? `${shots.length} pages scanned` : 'Scanned. Use Scan text in More to read the words.', { check: true, ms: 4200 });
  } catch (e) { dialog({ title: 'That picture could not be scanned', body: (e && e.message) || 'Please try another picture.', cancel: null }); }
}

/* ---------- new document with paper styles ---------- */
function segPick(label, opts, cur, on) { const s = h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...opts.map(([v, t]) => h('button', { 'aria-pressed': String(v === cur), onclick: e => { $$('button', s).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); on(v); } }, t))); return s; }
function newDocSheet() {
  const o = { paper: 'blank', size: 'a4', land: false, n: 1 }; const num = h('input', { type: 'number', min: 1, max: 60, value: 1, 'aria-label': 'Number of pages' });
  const make = async () => { closeSheet(); o.n = clamp(parseInt(num.value) || 1, 1, 60);
    const { PDFDocument, rgb } = PDFLib, out = await PDFDocument.create(); let [W, H] = o.size === 'a4' ? [595.28, 841.89] : [612, 792]; if (o.land) [W, H] = [H, W]; const col = rgb(.78, .82, .88);
    for (let k = 0; k < o.n; k++) { const p = out.addPage([W, H]);
      if (o.paper === 'lined') for (let y = H - 72; y > 40; y -= 24) p.drawLine({ start: { x: 40, y }, end: { x: W - 40, y }, thickness: .6, color: col });
      if (o.paper === 'grid') { for (let y = H - 36; y > 30; y -= 20) p.drawLine({ start: { x: 30, y }, end: { x: W - 30, y }, thickness: .4, color: col }); for (let x = 30; x < W - 29; x += 20) p.drawLine({ start: { x, y: H - 36 }, end: { x, y: 30 + ((H - 66) % 20) }, thickness: .4, color: col }); }
      if (o.paper === 'dots') for (let y = H - 40; y > 30; y -= 20) for (let x = 36; x < W - 30; x += 20) p.drawCircle({ x, y, size: .8, color: col }); }
    await openEditor(await newDoc('Untitled', [new Uint8Array(await out.save())])); };
  openSheet('New document', [h('b', {}, 'Paper'), segPick('Paper', [['blank', 'Blank'], ['lined', 'Lined'], ['grid', 'Grid'], ['dots', 'Dotted']], o.paper, v => { o.paper = v; }),
    h('b', {}, 'Size'), segPick('Size', [['a4', 'A4'], ['letter', 'Letter']], o.size, v => { o.size = v; }), segPick('Direction', [[false, 'Upright'], [true, 'Sideways']], o.land, v => { o.land = v; }),
    h('label', { class: 'f' }, 'Pages', num), h('button', { class: 'btn pri', onclick: make }, 'Create')]);
}

/* ---------- PowerPoint export ---------- */
async function exportPpt(name) {
  endEdit();
  const blob = await busy('Converting to PowerPoint', async step => {
    const PG = await loadLib('pptxgen.bundle.js', () => window.PptxGenJS), bytes = await buildPdf(ED.doc, null, null), P = new PG(); let W = 0, H = 0;
    await renderPdfPages(bytes, 2, async (c, n, N, v1) => { step(`Slide ${n} of ${N}`, n / N);
      if (!W) { W = v1.width / 72; H = v1.height / 72; P.defineLayout({ name: 'page', width: W, height: H }); P.layout = 'page'; }
      const s = P.addSlide(), f = Math.min(W / (v1.width / 72), H / (v1.height / 72)), w = v1.width / 72 * f, hh = v1.height / 72 * f;
      s.addImage({ data: c.toDataURL('image/jpeg', .9), x: (W - w) / 2, y: (H - hh) / 2, w, h: hh }); });
    return P.write({ outputType: 'blob' });
  });
  return saveFile(name + '.pptx', blob);
}

/* ---------- backup and restore ---------- */
async function backupAll() {
  const blob = await busy('Backing up your files', async step => {
    const Z = await libZip(), zip = new Z(), metas = (await DB.all('meta')).filter(m => m && m.id);
    for (let n = 0; n < metas.length; n++) { const m = metas[n], d = await DB.get('data', m.id); step(m.name, n / Math.max(1, metas.length)); if (!d) continue;
      zip.file(`docs/${m.id}/meta.json`, JSON.stringify(m)); zip.file(`docs/${m.id}/data.json`, JSON.stringify({ pages: d.pages, images: d.images, wm: d.wm, pn: d.pn, x: d.x, n: d.sources.length }));
      d.sources.forEach((b, k) => zip.file(`docs/${m.id}/src${k}.pdf`, b)); }
    zip.file('kv.json', JSON.stringify({ settings: { ...SET }, sigs: (await DB.get('kv', 'sigs')) || [], stickers: (await DB.get('kv', 'stickers')) || [] }));
    return zip.generateAsync({ type: 'blob' });
  });
  const ok = await saveFile(`Docsmith backup ${new Date().toISOString().slice(0, 10)}.zip`, blob); if (ok) { SET.lastBackup = Date.now(); saveSettings(); renderSettings(); }
}
async function restoreBackup() {
  const [f] = await pickFiles('.zip,application/zip'); if (!f) return;
  try {
    const count = await busy('Restoring your files', async step => {
      const Z = await libZip(), zip = await Z.loadAsync(await f.arrayBuffer()), ids = [...new Set(Object.keys(zip.files).map(p => (p.match(/^docs\/([^/]+)\//) || [])[1]).filter(Boolean))]; let n = 0;
      if (!ids.length && !zip.file('kv.json')) throw new Error('This file is not a backup made by this app.');
      for (const id of ids) { step(`File ${n + 1} of ${ids.length}`, n / ids.length); const mf = zip.file(`docs/${id}/meta.json`), df = zip.file(`docs/${id}/data.json`); if (!mf || !df) continue;
        const m = JSON.parse(await mf.async('string')), d = JSON.parse(await df.async('string')), sources = [];
        for (let k = 0; k < d.n; k++) { const s = zip.file(`docs/${id}/src${k}.pdf`); if (s) sources.push(await s.async('uint8array')); }
        if (sources.length !== d.n) continue; await DB.put('meta', m); await DB.put('data', { id, sources, pages: d.pages, images: d.images, wm: d.wm, pn: d.pn, x: d.x }); n++; }
      const kv = zip.file('kv.json'); if (kv) { const o = JSON.parse(await kv.async('string')); if (o.sigs) await DB.put('kv', o.sigs, 'sigs'); if (o.stickers) await DB.put('kv', o.stickers, 'stickers'); }
      return n;
    });
    renderHome(); toast(`Restored ${count} file${count === 1 ? '' : 's'}`, { check: true });
  } catch (e) { dialog({ title: 'That backup could not be restored', body: (e && e.message) || 'The file may be damaged.', cancel: null }); }
}

/* ---------- settings additions ---------- */
const _renderSettings = renderSettings;
renderSettings = function () {
  _renderSettings(); const S = $('#settings'), last = S.lastElementChild;
  const o = (icn, t, s, on) => h('button', { class: 'opt', onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', { class: 'grow' }, h('b', {}, t), h('small', {}, s)));
  const extra = [h('div', { class: 'sec' }, 'Animation speed'), segPick('Animation speed', [[1.5, 'Relaxed'], [1.1, 'Balanced'], [.8, 'Quick']], SET.speed || 1.1, v => { SET.speed = v; applySettings(); saveSettings(); }),
    h('div', { class: 'sec' }, 'Files'), h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      o('trash', 'Recycle bin', 'Deleted files wait here for 30 days', () => showTab('bin')),
      o('backup', 'Back up everything', SET.lastBackup ? 'Last backup ' + ago(SET.lastBackup).toLowerCase() : 'Save all files, signatures and stickers as one file', backupAll),
      o('restore', 'Restore from a backup', 'Bring files back from a backup file', restoreBackup))];
  extra.forEach(e => S.insertBefore(e, last));
};

/* ---------- wiring after start-up ---------- */
TOOLS.push(
  { id: 'scanphotos', cat: 'read', ic: 'camera', name: 'Scan photos', sub: 'Straighten, crop and clean up paper photos', t: '#18A5B5', run: scanFlow },
  { id: 'stickers', cat: 'edit', ic: 'sticker', name: 'Stickers', sub: 'Your logos, stamps and cut-outs', t: '#F0508A', run: () => stickerSheet() },
  { id: 'pdf2ppt', cat: 'convert', ic: 'ppt', name: 'PDF to PowerPoint', sub: 'Each page becomes a slide', t: '#E8590C', run: () => openFlow(() => exportSheet()) },
  { id: 'backup', cat: 'protect', ic: 'backup', name: 'Backup', sub: 'Save everything as one file', t: '#2F7BFF', run: backupAll });
{ const b = TOOLS.find(t => t.id === 'blank'); if (b) { b.run = newDocSheet; b.name = 'New document'; b.sub = 'Blank, lined, grid or dotted paper'; } }
window.BOOT.then(() => {
  usePen(0); applySettings();
  $$('.nav button').forEach(b => { b.onclick = () => b.dataset.act === 'tools' ? searchSheet() : showTab(b.dataset.tab); });
  $('#btnBin').onclick = () => showTab('bin'); $('#btnBinBack').onclick = () => showTab('home');
  $('#btnScan').onclick = scanFlow; $('#btnNew').onclick = newDocSheet;
  { const tb = $('.nav [data-act=tools]'); tb.innerHTML = ic('grid') + 'Tools'; }
  renderHome();
});
