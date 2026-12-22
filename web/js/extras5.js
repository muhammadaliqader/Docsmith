'use strict';
/* extras 5: zoom that keeps its place, precise eraser, OCR into the file, text to handwriting,
   export sheet, font page, document details, grouped tool menus, more themes. */
Object.assign(ICONS, {
  hand: '<path d="M3 17c2.500-5 4.500-9 6-9 2 0-1.500 8 .500 8 1.600 0 2.500-4 4-4 1.400 0 .600 3.500 2.200 3.500 1.300 0 2.300-1.500 5.300-1.500"/><path d="M3 20.500h18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.600v.200"/>',
  txt: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.500 8h7M8.500 12h7M8.500 16h4"/>',
});
document.body.append(h('style', {}, `
/* themes */
[data-theme=paper]{--bg:#F2F1ED;--sf:#FFFFFF;--sf2:#E6E4DE;--ink:#16181D;--mute:#535864;--line:#D8D5CD;--acc:#2344E0;--on:#fff}
[data-theme=ivory]{--bg:#F6F1E7;--sf:#FFFDF8;--sf2:#EAE2D2;--ink:#1F1B16;--mute:#665C4F;--line:#DDD3C0;--acc:#0F5C4A;--on:#fff;--tile:28%}
[data-theme=blush]{--bg:#F7EEEE;--sf:#FFFAFA;--sf2:#EEDCDD;--ink:#2A1A1E;--mute:#6B5358;--line:#E3CFD1;--acc:#A3264E;--on:#fff;--tile:28%}
[data-theme=slate]{--bg:#E9EDF0;--sf:#F9FBFC;--sf2:#D9E0E5;--ink:#17212B;--mute:#4C5B68;--line:#CAD3DA;--acc:#0B6480;--on:#fff;--tile:26%}
[data-theme=graphite]{--bg:#17181A;--sf:#202225;--sf2:#2E3135;--ink:#EDEEF0;--mute:#A9ADB4;--line:#3A3D42;--acc:#F2B544;--on:#1A1405;--danger:#FF8A7A;--ondanger:#1A0D0B;--ok:#8ADFA9;--shadow:0 10px 30px rgba(0,0,0,.5);--tile:20%}
[data-theme=midnight]{--bg:#000000;--sf:#0E0F12;--sf2:#1B1D22;--ink:#F2F3F5;--mute:#A6ABB7;--line:#2A2D35;--acc:#8AA5FF;--on:#06102E;--danger:#FF8A7A;--ondanger:#1A0D0B;--ok:#8ADFA9;--shadow:0 10px 30px rgba(0,0,0,.6);--tile:18%}
[data-theme=forest]{--bg:#0F1A16;--sf:#16241F;--sf2:#21332C;--ink:#E7EFEA;--mute:#A3B7AD;--line:#2C4138;--acc:#E3C16F;--on:#1A1405;--danger:#FF8A7A;--ondanger:#1A0D0B;--ok:#8ADFA9;--shadow:0 10px 30px rgba(0,0,0,.5);--tile:20%}
[data-theme=plum]{--bg:#1A1320;--sf:#241A2C;--sf2:#33263D;--ink:#F0E9F5;--mute:#B9AAC4;--line:#40304C;--acc:#F29AB8;--on:#2A0B18;--danger:#FF8A7A;--ondanger:#1A0D0B;--ok:#8ADFA9;--shadow:0 10px 30px rgba(0,0,0,.5);--tile:20%}
[data-theme=graphite] .tick path,[data-theme=midnight] .tick path,[data-theme=forest] .tick path,[data-theme=plum] .tick path{stroke:#0b1a10}
/* calmer favourites on the newer themes */
[data-theme=ivory] .fc,[data-theme=slate] .fc,[data-theme=blush] .fc,[data-theme=graphite] .fc,[data-theme=midnight] .fc,[data-theme=forest] .fc,[data-theme=plum] .fc{background:var(--sf);box-shadow:inset 0 0 0 1px var(--line)}
[data-theme=ivory] .fc .bd,[data-theme=slate] .fc .bd,[data-theme=blush] .fc .bd,[data-theme=graphite] .fc .bd,[data-theme=midnight] .fc .bd,[data-theme=forest] .fc .bd,[data-theme=plum] .fc .bd{background:var(--acc);color:var(--on)}
/* zoom: pages centre when they fit and scroll fully when they do not */
#viewer{align-items:flex-start}
.pg{margin-inline:auto}
#zoomer{opacity:0;pointer-events:none;transform:translateY(8px)}
#editor.zshow #zoomer{opacity:1;pointer-events:auto;transform:none}
#zLabel{cursor:pointer}
.ering{position:absolute;border-radius:50%;border:1.500px solid rgba(20,23,31,.75);background:rgba(255,255,255,.55);pointer-events:none;transform:translate(-50%,-50%);z-index:5}
/* sheets: quieter headers, grouped grids */
.sheet header h2{font-size:1.200rem;letter-spacing:-.010em}
.fgroup{margin-top:4px}
.list.grouped{gap:10px}
.tgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.tgrid .opt{min-height:54px;padding:4px 8px 4px 10px;border-radius:14px;gap:10px;animation:fadeup calc(var(--k)*.280s) var(--out) both}
.tgrid .opt small,.tgrid .star{display:none}
.tgrid .opt b{font-size:.840rem;line-height:1.200}
.tgrid .opt .oi{width:34px;height:34px;flex:none}
.tgrid .opt>button{gap:10px!important}
.tgrid .wide2{grid-column:1/-1}.tgrid .wide2 small{display:block}
.tgrid .opt:active{transform:scale(.970)}
/* export */
.xgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.xf{flex-direction:column;justify-content:center;gap:6px;min-height:78px;padding:8px 4px;text-align:center;border:1.500px solid transparent;transition:border-color calc(var(--k)*.200s),background calc(var(--k)*.200s),transform calc(var(--k)*.150s) var(--ease)}
.xf b{font-size:.800rem}
.xf[aria-pressed=true]{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 9%,var(--bg))}
.xf[aria-pressed=true] .oi{background:var(--acc);color:var(--on)}
.xf:active{transform:scale(.950)}
.xnote{font-size:.820rem;color:var(--mute);min-height:2.400em}
.xbar{display:flex;align-items:center;gap:12px;position:sticky;bottom:-18px;background:var(--sf);padding:10px 0 18px;margin-bottom:-18px}
.xbar small{flex:1;color:var(--mute);font-size:.780rem}
/* fonts */
.fchipsrow{flex:none;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px}.fchipsrow::-webkit-scrollbar{display:none}
.fchipsrow .chip{background:var(--bg);min-height:36px;padding:0 14px}
.fchipsrow .chip[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.fontrow{content-visibility:auto;contain-intrinsic-size:auto 52px;gap:10px}
.fontrow .nm{flex:1;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fontrow .smp{font-size:1.250rem;color:var(--mute);flex:none}
/* handwriting */
.hprev{background:#fff;border-radius:14px;border:1.500px solid var(--line);min-height:120px;max-height:30dvh;overflow:auto;padding:8px}
.hprev canvas{display:block;max-width:100%}
.hfonts{flex:none;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:2px 16px}.hfonts::-webkit-scrollbar{display:none}
.hfonts button{flex:none;min-width:104px;height:64px;border-radius:14px;background:var(--bg);border:1.500px solid transparent;padding:0 10px;font-size:1.350rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.hfonts button small{font:600 .620rem 'Schibsted Grotesk',sans-serif;color:var(--mute);white-space:nowrap}
.hfonts button[aria-pressed=true]{border-color:var(--acc)}
.inks{display:flex;gap:10px;align-items:center}
.inks button{width:38px;height:38px;border-radius:50%;border:3px solid var(--sf);box-shadow:0 0 0 1.500px var(--line)}
.inks button[aria-pressed=true]{box-shadow:0 0 0 2.500px var(--acc)}
.facts{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;font-size:.850rem}.facts span{color:var(--mute)}.facts b{font-weight:600;text-align:right}
`));

function nudgeInto(el, box) { if (!el || !box) return; const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop += r.top - b.top - (b.height - r.height) / 2; box.scrollLeft += r.left - b.left - (b.width - r.width) / 2; }
/* ---------- more themes ---------- */
THEMES[0] = ['auto', 'Match phone', '#F2F1ED', '#131410', '#2344E0']; THEMES[1] = ['paper', 'Paper', '#F2F1ED', '#FFFFFF', '#2344E0'];
THEMES.splice(THEMES.length - 1, 0, ['ivory', 'Ivory', '#F6F1E7', '#FFFDF8', '#0F5C4A'], ['slate', 'Slate', '#E9EDF0', '#F9FBFC', '#0B6480'], ['blush', 'Blush', '#F7EEEE', '#FFFAFA', '#A3264E'],
  ['graphite', 'Graphite', '#17181A', '#2E3135', '#F2B544'], ['midnight', 'Midnight', '#000000', '#1B1D22', '#8AA5FF'], ['forest', 'Forest', '#0F1A16', '#21332C', '#E3C16F'], ['plum', 'Plum', '#1A1320', '#33263D', '#F29AB8']);

/* ---------- zoom: stay on the spot being looked at ---------- */
let FOCAL = null, zT = 0;
function zoomFlash(ms = 2400) { const e = $('#editor'); e.classList.add('zshow'); clearTimeout(zT); zT = setTimeout(() => e.classList.remove('zshow'), ms); }
{ const sz = setZoom; setZoom = function (z) {
  const v = $('#viewer'); if (!ED.doc || !ED.els.length) return sz(z);
  const vr = v.getBoundingClientRect(), f = FOCAL || { x: vr.left + vr.width / 2, y: vr.top + vr.height / 2 };
  const E = ED.els.find(E => { const r = E.outer.getBoundingClientRect(); return f.y >= r.top - 14 && f.y <= r.bottom; }) || ED.els[ED.cur] || ED.els[0];
  const r = E.outer.getBoundingClientRect(), fx = (f.x - r.left) / r.width, fy = (f.y - r.top) / r.height;
  sz(z); const r2 = E.outer.getBoundingClientRect();
  v.scrollLeft += r2.left + fx * r2.width - f.x; v.scrollTop += r2.top + fy * r2.height - f.y; updateCur(); zoomFlash();
}; }
function dblZoom(e) { if (!ED.doc) return; FOCAL = { x: e.clientX, y: e.clientY }; setZoom(ED.zoom > 1.05 ? 1 : 2.2); FOCAL = null; }
window.BOOT.then(() => {
  const v = $('#viewer'); let P2 = null; const mid = e => ({ x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 });
  v.addEventListener('touchstart', e => { if (e.touches.length === 2 && ED.doc) { P2 = mid(e); FOCAL = P2; } }, { passive: true });
  v.addEventListener('touchmove', e => { if (!P2 || e.touches.length !== 2) return; const m = mid(e); v.scrollLeft -= m.x - P2.x; v.scrollTop -= m.y - P2.y; P2 = m; FOCAL = m; }, { passive: true });
  v.addEventListener('touchend', e => { if (e.touches.length < 2 && P2) { P2 = null; setTimeout(() => { FOCAL = null; }, 80); } }, { passive: true });
  v.addEventListener('scroll', () => { if (ED.doc && ED.zoom !== 1) zoomFlash(1600); }, { passive: true });
  $('#zLabel').addEventListener('click', () => { if (ED.doc && ED.zoom !== 1) setZoom(1); }); $('#zLabel').title = 'Back to 100%';
});
{ const oe = openEditor; openEditor = async function (doc, after) { const r = await oe(doc, after); zoomFlash(3000); return r; }; }

/* ---------- eraser: rub out part of a stroke ---------- */
const ER = { size: 'm', whole: false };
function eraserItems(items) {
  if (items[items.length - 1] === '|') items.pop(); items.push('br');
  [['s', 'Small', 3], ['m', 'Medium', 5.5], ['l', 'Large', 8.5]].forEach(([k, n, w]) => items.push({ dot: { color: '#B9BEC8', width: w }, label: n + ' eraser', pressed: ER.size === k, on: () => { ER.size = k; toolBar(); } }));
  items.push('|', { chip: 'Whole stroke', label: 'Erase a whole stroke at once', pressed: ER.whole, on: () => { ER.whole = !ER.whole; toolBar(); } });
}
function denser(path, step) { const out = [path[0]]; for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / step); for (let j = 1; j <= n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } return out; }
erase = function (i) {
  let did = false; const pg = ED.doc.pages[i], E = ED.els[i], rad = { s: 5, m: 10, l: 20 }[ER.size] / ED.s;
  const ring = h('div', { class: 'ering', style: { width: rad * 2 + 'px', height: rad * 2 + 'px', borderWidth: 1.5 / ED.s + 'px' } }); E.layer.append(ring);
  const first = () => { if (!did) { did = true; snapshot(); } };
  const drop = a => { pg.annots = pg.annots.filter(x => x !== a); const n = E.layer.querySelector(`[data-id="${a.id}"]`); if (n) n.remove(); };
  const at = P => { ring.style.left = P.x + 'px'; ring.style.top = P.y + 'px';
    for (const a of [...pg.annots]) {
      if (a.type === 'ink') { const lim = rad + a.width / 2, out = []; let touched = false;
        for (const path of a.paths) { let hit = path.length === 1 && Math.hypot(P.x - path[0][0], P.y - path[0][1]) < lim;
          for (let k = 1; k < path.length && !hit; k++) hit = segDist(P, path[k - 1], path[k]) < lim;
          if (!hit) { out.push(path); continue; } touched = true; if (ER.whole || path.length === 1) continue;
          let run = []; for (const pt of denser(path, Math.max(.8, lim / 2.5))) { if (Math.hypot(pt[0] - P.x, pt[1] - P.y) < lim) { if (run.length > 1) out.push(run); run = []; } else run.push(pt); }
          if (run.length > 1) out.push(run); }
        if (!touched) continue; first();
        if (ER.whole || !out.length) drop(a); else { a.paths = out; drawAnnot(i, a); } }
      else if (a.type === 'rect' && a.kind === 'hl' && P.x > a.x && P.x < a.x + a.w && P.y > a.y && P.y < a.y + a.h) { first(); drop(a); }
    } };
  return { at, end: () => { ring.remove(); if (did) changed(); } };
};

/* ---------- putting text into the open file ---------- */
function blankAfter(i) { const ref = ED.doc.pages[i], sw = ref.rot % 180, p = { s: -1, i: 0, rot: 0, w: sw ? ref.h : ref.w, h: sw ? ref.w : ref.h, annots: [] }; pid(p); ED.doc.pages.splice(i + 1, 0, p); return p; }
function showPage(i) { buildViewer(true); const E = ED.els[i]; if (E) E.outer.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); }
async function addTextToDoc(text, where) {
  const i = ED.cur, p = ED.doc.pages[i], base = { type: 'text', font: 'schibsted-grotesk', size: 11, color: '#14171F', bold: false }; endEdit(); setTool(null);
  try { await document.fonts.load("400 11px 'Schibsted Grotesk'"); } catch (e) {}
  if (where === 'page') { snapshot(); const c = viewCenter(i), w = Math.min(p.w - 72, 420); addAnnot(i, { ...base, x: clamp(c.x - w / 2, 12, p.w - w - 12), y: clamp(c.y - 60, 12, p.h - 80), w, text }); return toast('Text added. Drag it where you want it.', { check: true }); }
  snapshot(); const m = 48, w = p.w - m * 2, lines = wrapText({ ...base, w, text }).lines, per = Math.max(8, Math.floor(((p.rot % 180 ? p.w : p.h) - m * 2) / (base.size * 1.3))); let at = i, n = 0;
  for (let k = 0; k < lines.length || !n; k += per) { const np = blankAfter(at); at++; n++; np.annots.push({ ...base, id: uid(), x: m, y: m, w, text: lines.slice(k, k + per).join('\n') }); }
  showPage(i + 1); changed(); toast(n === 1 ? 'Added as a new page' : `Added as ${n} new pages`, { check: true });
}
textSheet = function (title, text, note) {
  const ta = h('textarea', { class: 'ocrtext', 'aria-label': 'Text found', style: { minHeight: ED.doc ? '34dvh' : '42dvh' } }); ta.value = text;
  const copy = async () => { try { await navigator.clipboard.writeText(ta.value); toast('Copied', { check: true }); } catch (e) { ta.focus(); ta.select(); toast('Press and hold the text, then choose Copy'); } };
  const add = where => async () => { const t = ta.value.trim(); if (!t) return toast('There is no text to add'); closeSheet(); await sleep(80); await addTextToDoc(t, where); };
  const btn = (cls, icn, label, on) => h('button', { class: 'btn ' + cls, style: { flex: 1 }, onclick: on, html: ic(icn) + `<span>${label}</span>` });
  openSheet(title, [note && h('p', { style: { fontSize: '.82rem', color: 'var(--mute)' } }, note), ta,
    ED.doc ? h('div', { class: 'fgroup' }, 'Put it in this file') : null,
    ED.doc ? h('div', { style: { display: 'flex', gap: '8px' } }, btn('pri', 'text', 'On this page', add('page')), btn('ink', 'blank', 'As a new page', add('new'))) : null,
    h('div', { class: 'fgroup' }, 'Take it elsewhere'),
    h('div', { style: { display: 'flex', gap: '8px' } }, btn('', 'copy', 'Copy all', copy), btn('', 'txt', 'Save as .txt', () => saveFile(safeName(ED.doc ? ED.doc.name : 'Text') + ' text.txt', new Blob([ta.value]))))], { full: true });
};

/* ---------- text to handwriting ---------- */
const HAND = { font: 'caveat', size: 20, color: '#1B2F8F', wobble: true, lines: false, text: '' };
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
async function handCanvas(o, maxW) {
  const f = fontById(o.font), k = 3, px = o.size * k, fam = `'${f.name}'`; try { await document.fonts.load(`${px}px ${fam}`, o.text.slice(0, 40) || 'a'); } catch (e) {}
  const m = document.createElement('canvas').getContext('2d'); m.font = `${px}px ${fam}`; const rnd = seeded(o.text.length * 131 + o.size), j = o.wobble ? 1 : 0;
  const W = maxW * k, lh = px * 1.5, sp = m.measureText(' ').width, pad = px * .5, lines = []; let used = 0;
  for (const para of (o.text || ' ').slice(0, 2400).split('\n')) { let line = [], x = 0;
    for (const w of para.split(/\s+/).filter(Boolean)) { const ww = m.measureText(w).width; if (x + ww > W && line.length) { lines.push(line); line = []; x = 0; } line.push([w, x]); used = Math.max(used, x + ww); x += ww + sp * (1 + j * (rnd() - .5) * .5); }
    lines.push(line); }
  const c = document.createElement('canvas'); c.width = Math.ceil((o.lines ? W : Math.max(used, px)) + pad * 2); c.height = Math.min(16000, Math.ceil(lines.length * lh + pad * 2)); const g = c.getContext('2d');
  if (o.lines) { g.strokeStyle = 'rgba(70,105,180,.35)'; g.lineWidth = k * .6; lines.forEach((_, n) => { const y = Math.round(pad + n * lh + px * 1.18) + .5; g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); }); }
  g.fillStyle = o.color; g.textBaseline = 'alphabetic';
  lines.forEach((line, n) => { const drift = j * (rnd() - .5) * px * .1, tilt = j * (rnd() - .5) * .012, indent = j * rnd() * px * .25;
    for (const [w, x] of line) { g.save(); g.translate(pad + indent + x, pad + n * lh + px + drift + x * tilt + j * (rnd() - .5) * px * .07); g.rotate(tilt + j * (rnd() - .5) * .035); g.font = `${px * (1 + j * (rnd() - .5) * .06)}px ${fam}`; g.fillText(w, 0, 0); g.restore(); } });
  return c;
}
async function placeHand(where) {
  const text = HAND.text.trim(); if (!text) return toast('Type something first');
  closeSheet(); endEdit(); setTool(null);
  await busy('Writing it out', async () => {
    let i = ED.cur; const p0 = ED.doc.pages[i], pw = p0.rot % 180 && where === 'new' ? p0.h : p0.w, m = 44, c = await handCanvas(HAND, pw - m * 2 - HAND.size);
    snapshot(); if (where === 'new') { blankAfter(i); i++; }
    const p = ED.doc.pages[i], w = c.width / 3, hh = c.height / 3, key = uid(); ED.doc.images[key] = c.toDataURL('image/png');
    const y = where === 'new' ? m : clamp(viewCenter(i).y - hh / 2, 8, Math.max(8, p.h - hh - 8)), a = { type: 'image', img: key, alt: 'Handwriting', x: where === 'new' || HAND.lines ? m - HAND.size / 2 : clamp(viewCenter(i).x - w / 2, 8, Math.max(8, p.w - w - 8)), y, w, h: hh };
    if (where === 'new') { a.id = uid(); p.annots.push(a); showPage(i); changed(); } else addAnnot(i, a);
  });
  toast('Handwriting added', { check: true });
}
async function handSheet() {
  if (!ED.doc) { const d = await PDFLib.PDFDocument.create(); d.addPage([595, 842]); await openEditor(await newDoc('Handwritten note', [await d.save()])); }
  const prev = h('div', { class: 'hprev', 'aria-label': 'Preview' }), ta = h('textarea', { class: 'ocrtext', style: { minHeight: '92px' }, placeholder: 'Type what you want written…', 'aria-label': 'Text to write' }); ta.value = HAND.text; let tok = 0;
  const draw = async () => { const my = ++tok, c = await handCanvas({ ...HAND, text: HAND.text || 'Your words will look like this.' }, 300); if (my !== tok) return; c.style.width = c.width / 3 + 'px'; prev.replaceChildren(c); };
  ta.addEventListener('input', () => { HAND.text = ta.value; clearTimeout(draw.t); draw.t = setTimeout(draw, 180); });
  const fonts = h('div', { class: 'hfonts', role: 'group', 'aria-label': 'Handwriting style' }, ...FONTS.filter(f => f.group === 'Handwriting').map(f => h('button', { style: { fontFamily: `'${f.name}'` }, 'aria-pressed': String(f.id === HAND.font), 'aria-label': f.name, onclick: e => { HAND.font = f.id; $$('button', fonts).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, 'Hello', h('small', {}, f.name))));
  const inks = h('div', { class: 'inks', role: 'group', 'aria-label': 'Ink colour' }, ...[['#1B2F8F', 'Blue'], ['#17181C', 'Black'], ['#0E3B6E', 'Navy'], ['#A3231C', 'Red'], ['#1C6B3C', 'Green'], ['#5B3A1E', 'Brown']].map(([c, n]) => h('button', { style: { background: c }, 'aria-label': n + ' ink', 'aria-pressed': String(c === HAND.color), onclick: e => { HAND.color = c; $$('button', inks).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } })));
  openSheet('Text to handwriting', [prev, ta, fonts, h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'space-between' } }, inks),
    segPick('Size', [[15, 'Small'], [20, 'Medium'], [27, 'Large']], HAND.size, v => { HAND.size = v; draw(); }),
    toggleRow('Natural wobble', 'Uneven letters and lines, like a real hand', HAND.wobble, v => { HAND.wobble = v; draw(); }),
    toggleRow('Ruled lines', 'Notebook lines under the writing', HAND.lines, v => { HAND.lines = v; draw(); }),
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn pri', style: { flex: 1 }, onclick: () => placeHand('page') }, 'On this page'), h('button', { class: 'btn ink', style: { flex: 1 }, onclick: () => placeHand('new') }, 'On a new page'))], { full: true });
  draw(); const cur = fonts.querySelector('[aria-pressed=true]'); if (cur) setTimeout(() => nudgeInto(cur, fonts), 350);
}
TOOLS.push({ id: 'handwrite', cat: 'edit', ic: 'hand', name: 'Text to handwriting', sub: 'Typed words in a handwritten look', t: '#1B2F8F', run: () => handSheet() });

/* ---------- document details ---------- */
{ const pp = persist; persist = async function () { const d = ED.doc; await pp(); if (!d || !d.info) return; try { const rec = await DB.get('data', d.id); if (rec) { rec.info = d.info; await DB.put('data', rec); } } catch (e) {} }; }
{ const ls = loadStored; loadStored = async function (meta) { const doc = await ls(meta); try { const rec = await DB.get('data', meta.id); if (rec && rec.info) doc.info = rec.info; } catch (e) {} return doc; }; }
let EXPORT_IDXS = null;
{ const bp = buildPdf; buildPdf = async function (doc, idxs, step) {
  let bytes = await bp(doc, idxs || (EXPORT_IDXS && doc === ED.doc ? EXPORT_IDXS : null), step); const n = doc.info;
  if (n && (n.title || n.author || n.subject)) { try { const d = await PDFLib.PDFDocument.load(bytes); if (n.title) d.setTitle(n.title); if (n.author) d.setAuthor(n.author); if (n.subject) d.setSubject(n.subject); bytes = await d.save(); } catch (e) {} }
  return bytes; }; }
function infoSheet() {
  const d = ED.doc, n = d.info || {}, p = d.pages[ED.cur], mm = v => Math.round(v / 72 * 25.4), size = d.sources.reduce((t, s) => t + s.bytes.length, 0), marks = d.pages.reduce((t, x) => t + x.annots.length, 0);
  const f = (label, key, ph) => { const i = h('input', { type: 'text', value: n[key] || '', placeholder: ph, 'aria-label': label }); i.dataset.k = key; return h('label', { class: 'f' }, label, i); };
  const body = [f('Title', 'title', d.name), f('Author', 'author', 'Who wrote it'), f('Subject', 'subject', 'What it is about')];
  const kind = (() => { const w = Math.min(p.w, p.h), hh = Math.max(p.w, p.h); return Math.abs(w - 595) < 4 && Math.abs(hh - 842) < 4 ? 'A4' : Math.abs(w - 612) < 4 && Math.abs(hh - 792) < 4 ? 'Letter' : Math.abs(w - 420) < 4 && Math.abs(hh - 595) < 4 ? 'A5' : 'Custom'; })();
  openSheet('Document details', [h('p', { style: { fontSize: '.82rem', color: 'var(--mute)' } }, 'These are saved inside every PDF you export from this file.'), ...body,
    h('div', { class: 'card', style: { padding: '14px' } }, h('div', { class: 'facts' }, h('span', {}, 'Pages'), h('b', {}, String(d.pages.length)), h('span', {}, `Page ${ED.cur + 1} size`), h('b', {}, `${kind} · ${mm(p.w)} × ${mm(p.h)} mm`), h('span', {}, 'Things you added'), h('b', {}, String(marks)), h('span', {}, 'Stored on this device'), h('b', {}, fmtSize(size)))),
    h('button', { class: 'btn pri wide', onclick: () => { const o = {}; $$('input', sheetEl).forEach(i => { if (i.dataset.k && i.value.trim()) o[i.dataset.k] = i.value.trim(); }); d.info = Object.keys(o).length ? o : null; persistSoon(); closeSheet(); toast('Details saved', { check: true }); } }, 'Save details')]);
}

/* ---------- export: choose pages, choose a format, one button ---------- */
async function exportTxt(name) {
  endEdit();
  try { const blob = await busy('Collecting the words', async step => { const pdf = await loadPdfjs(new Uint8Array(await buildPdf(ED.doc, null, null))), out = [];
      try { for (let n = 1; n <= pdf.numPages; n++) { step(`Page ${n} of ${pdf.numPages}`, n / pdf.numPages); out.push((await pdfTextLines(await pdf.getPage(n))).map(l => l.text).join('\n')); } } finally { pdf.destroy(); }
      if (!out.some(Boolean)) throw new Error('This file has no selectable text. Use Scan text (OCR) in More first, then try again.'); return new Blob([out.join('\n\n')]); });
    return saveFile(name + '.txt', blob); }
  catch (e) { await dialog({ title: 'Could not save the text', body: e.message, cancel: null }); }
}
function parsePages(str, N) { const set = new Set(); for (const part of str.split(/[,;\s]+/).filter(Boolean)) { const m = part.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; if (a < 1 || b > N || a > b) return null; for (let k = a; k <= b; k++) set.add(k - 1); } return set.size ? [...set].sort((x, y) => x - y) : null; }
exportSheet = function (focus) {
  const N = ED.doc.pages.length; let fmt = focus === 'small' ? 'small' : 'pdf', level = 'medium', scope = 'all';
  const name = h('input', { type: 'text', value: ED.doc.name, 'aria-label': 'File name' }), nm = () => safeName(name.value || ED.doc.name);
  const FM = [['pdf', 'file', 'PDF', 'Full quality, with everything you added.', n => exportPdf(n)], ['small', 'compress', 'Small PDF', 'Best for scans and photos. Text becomes part of the picture.', n => exportSmall(n, level)], ['lock', 'lock', 'Locked PDF', 'Asks for a password every time it is opened.', n => exportLocked(n)],
    ['word', 'word', 'Word', 'Text and headings. The layout is simplified.', n => exportWord(n)], ['ppt', 'ppt', 'PowerPoint', 'Each page becomes a slide.', n => exportPpt(n)], ['xls', 'table', 'Excel', 'Tables and lists as rows and columns.', n => exportXlsx(n)],
    ['jpg', 'jpg', 'JPG', 'One picture per page.', n => exportImages(n, 'image/jpeg')], ['png', 'image', 'PNG', 'Sharper pictures, larger files.', n => exportImages(n, 'image/png')], ['txt', 'txt', 'Text', 'Only the words, as a plain .txt file.', n => exportTxt(n)]];
  const note = h('p', { class: 'xnote', 'aria-live': 'polite' }), sum = h('small'), go = h('button', { class: 'btn pri', id: 'xGo', style: { minWidth: '150px' } });
  const seg = segPick('Compression strength', [['small', 'Smallest'], ['medium', 'Balanced'], ['high', 'Sharper']], level, v => { level = v; });
  const rng = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'For example 1-3, 5', 'aria-label': 'Pages to export', hidden: true });
  const pages = () => scope === 'all' ? ED.doc.pages.map((_, i) => i) : scope === 'cur' ? [ED.cur] : parsePages(rng.value, N);
  const sync = () => { const F = FM.find(f => f[0] === fmt); note.textContent = F[3]; seg.hidden = fmt !== 'small'; go.textContent = 'Export ' + F[2]; const p = pages(); sum.textContent = p ? `${p.length} of ${N} ${N === 1 ? 'page' : 'pages'}` : 'Choose the pages'; $$('.xf', grid).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === fmt))); };
  const grid = h('div', { class: 'xgrid', role: 'group', 'aria-label': 'Format' }, ...FM.map(([id, icn, label]) => h('button', { class: 'opt xf', 'data-f': id, onclick: () => { fmt = id; sync(); } }, h('span', { class: 'oi', html: ic(icn) }), h('b', {}, label))));
  rng.addEventListener('input', sync);
  go.onclick = async () => { const p = pages(); if (!p) { rng.focus(); return toast('Type page numbers like 1-3, 5'); } const F = FM.find(f => f[0] === fmt), n = nm(); closeSheet(); await sleep(60);
    EXPORT_IDXS = p.length === N ? null : p; try { await F[4](n); } catch (e) { dialog({ title: 'Export failed', body: (e && e.message) || 'Something went wrong while exporting.', cancel: null }); } finally { EXPORT_IDXS = null; } };
  openSheet('Export', [h('label', { class: 'f' }, 'File name', name),
    N > 1 ? h('div', { class: 'fgroup' }, 'Pages') : null, N > 1 ? segPick('Pages', [['all', `All ${N}`], ['cur', `Page ${ED.cur + 1}`], ['pick', 'Choose']], scope, v => { scope = v; rng.hidden = v !== 'pick'; if (v === 'pick') rng.focus(); sync(); }) : null, N > 1 ? rng : null,
    h('div', { class: 'fgroup' }, 'Format'), grid, note, seg, h('div', { class: 'xbar' }, sum, go)]);
  sync();
};

/* ---------- fonts: one searchable page ---------- */
const FONT_GROUPS = [['Official', 'Official documents'], ['Sans', 'Sans'], ['Serif', 'Serif'], ['Display', 'Display'], ['Handwriting', 'Handwriting'], ['Typewriter', 'Typewriter'], ['Arabic', 'Arabic and Urdu']];
let fontGrp = 'All';
fontSheet = function (a, on) {
  const list = h('div', { class: 'list' }), q = h('input', { type: 'search', placeholder: 'Search fonts', 'aria-label': 'Search fonts' });
  const chips = h('div', { class: 'fchipsrow', role: 'group', 'aria-label': 'Font kind' }, ...[['All', 'All'], ...FONT_GROUPS].map(([id, t]) => h('button', { class: 'chip', 'aria-pressed': String(id === fontGrp), onclick: e => { fontGrp = id; $$('button', chips).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, t === 'Official documents' ? 'Official' : t === 'Arabic and Urdu' ? 'Arabic' : t)));
  const row = f => h('button', { class: 'fontrow', 'aria-pressed': String(f.id === a.font), 'aria-label': f.name, onclick: () => { on(f.id); closeSheet(); } }, h('span', { class: 'nm', style: { fontFamily: `'${f.name}'` } }, f.name), f.ar ? h('span', { class: 'smp', dir: 'rtl', style: { fontFamily: `'${f.name}'` } }, f.id === 'noto-nastaliq-urdu' ? 'اردو' : 'أبجد') : null);
  const draw = () => { const s = q.value.trim().toLowerCase(); list.innerHTML = '';
    for (const [g, title] of FONT_GROUPS) { if (fontGrp !== 'All' && fontGrp !== g) continue; const fs = FONTS.filter(f => f.group === g && (!s || f.name.toLowerCase().includes(s))); if (!fs.length) continue; if (fontGrp === 'All') list.append(h('div', { class: 'fgroup' }, title)); fs.forEach(f => list.append(row(f))); }
    if (!list.children.length) list.append(h('div', { class: 'empty' }, 'No font matches that.')); };
  q.addEventListener('input', draw); openSheet('Fonts', [q, chips, list], { full: true }); draw();
  const cur = list.querySelector('[aria-pressed=true]'); if (cur) setTimeout(() => nudgeInto(cur, list.closest('.body')), 380);
};

/* ---------- tool menus in groups ---------- */
function groupTools(s) {
  const body = s.querySelector('.body'), list = body.querySelector('.list'), inp = body.querySelector('input[type=search]'); if (!list || !inp) return;
  const regroup = () => { if (inp.value.trim()) return list.classList.remove('grouped'); const rows = [...list.children]; if (rows.length !== TOOLS.length) return; const out = [];
    for (const [id, name] of CATS) { const g = h('div', { class: 'tgrid' }); TOOLS.forEach((t, k) => { if (t.cat === id) g.append(rows[k]); }); if (g.children.length) out.push(h('div', { class: 'fgroup' }, name), g); }
    const rest = rows.filter(r => r.parentNode === list); list.replaceChildren(...out, ...rest); list.classList.add('grouped'); };
  inp.addEventListener('input', regroup); regroup(); inp.blur(); inp.placeholder = 'Search tools';
}
const MORE_GROUPS = [['View', ['Reading view', 'Find text', 'Go to page', 'Bookmarks', 'Read this page aloud', 'Night reading']], ['Text', ['Scan text (OCR)', 'Copy text', 'Text to handwriting']], ['On every page', ['Watermark', 'Page numbers', 'Header and footer']],
  ['Pages and forms', ['Layers', 'Everything you added', 'Crop and resize', 'Fill form']], ['This file', ['Document details', 'Save as template', 'Make the file smaller', 'Move to recycle bin']]];
{ const ms = moreSheet; moreSheet = function () { ms(); const b = sheetEl && sheetEl.querySelector('.body'); if (!b) return;
  b.append(optRow('layers', 'Layers', 'Put items in front or behind, hide or lock them', () => layersSheet()), optRow('pages', 'Go to page', 'Jump straight to a page number', gotoPage), optRow('hand', 'Text to handwriting', 'Typed words in a handwritten look', handSheet), optRow('info', 'Document details', 'Title, author, size and pages', infoSheet));
  const kids = [...b.children], title = e => (e.querySelector('b') || {}).textContent, out = [];
  for (const [name, names] of MORE_GROUPS) { const g = h('div', { class: 'tgrid' }); for (const t of names) { const e = kids.find(k => title(k) === t); if (e) { if (e.querySelector('.tg')) e.classList.add('wide2'); g.append(e); } } if (g.children.length) out.push(h('div', { class: 'fgroup' }, name), g); }
  b.replaceChildren(...out, ...kids.filter(k => k.parentNode === b)); }; }
