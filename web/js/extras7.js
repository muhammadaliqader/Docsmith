'use strict';
/* extras 7: layers. Put items in front of or behind each other, hide them, lock them. */
Object.assign(ICONS, {
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  eye: '<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.600 5.200A10 10 0 0 1 12 5c6.400 0 10 7 10 7a17 17 0 0 1-3.200 4M6.300 6.400C3.600 8.300 2 12 2 12s3.600 7 10 7c1.600 0 3-.400 4.300-1"/><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.500-2"/>',
});
document.body.append(h('style', {}, `
.an.lk{pointer-events:none}
.lyr{display:flex;align-items:center;gap:4px;min-height:58px;padding:4px 4px 4px 10px;border-radius:16px;background:var(--bg);border:1.500px solid transparent;transition:border-color calc(var(--k)*.250s),transform calc(var(--k)*.250s) var(--ease),opacity calc(var(--k)*.200s)}
.lyr.cur{border-color:var(--acc)}
.lyr.off .who{opacity:.450}
.lyr.moved{animation:lyrpop calc(var(--k)*.320s) var(--ease)}
.lyr .who{display:flex;align-items:center;gap:10px;flex:1;min-width:0;text-align:left;min-height:48px}
.lyr .who small{display:block;color:var(--mute);font-size:.740rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lyr .who b{font-size:.880rem}
.lyr .mini{width:38px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none;color:var(--ink)}
.lyr .mini:disabled{opacity:.250}
.lyr .mini[aria-pressed=true]{color:var(--acc)}
.lyr .mini:active{transform:scale(.880)}
@keyframes lyrpop{0%{transform:scale(.970)}60%{transform:scale(1.015)}100%{transform:none}}
`));
{ const da = drawAnnot; drawAnnot = function (i, a) { const r = da(i, a), E = ED.els[i], n = E && E.layer.querySelector(`[data-id="${a.id}"]`); if (n) { if (a.hide) n.style.display = 'none'; n.classList.toggle('lk', !!a.lock); } return r; }; }
{ const bp = buildPdf; buildPdf = function (doc, idxs, step) { const list = idxs || (EXPORT_IDXS && doc === ED.doc ? EXPORT_IDXS : null);
  if (!doc.pages.some(p => p.annots.some(a => a.hide))) return bp(doc, list, step);
  return bp({ ...doc, pages: doc.pages.map(p => p.annots.some(a => a.hide) ? { ...p, annots: p.annots.filter(a => !a.hide) } : p) }, list, step); }; }
function layerSync(i) { const E = ED.els[i]; if (!E) return; for (const a of ED.doc.pages[i].annots) { const n = E.layer.querySelector(`[data-id="${a.id}"]`); if (n) E.layer.append(n); } }
function layerMove(i, id, d) {
  const L = ED.doc.pages[i].annots, k = L.findIndex(a => a.id === id), j = d === 'top' ? L.length - 1 : d === 'bottom' ? 0 : k + d;
  if (k < 0 || j < 0 || j >= L.length || j === k) return false; snapshot(); const [a] = L.splice(k, 1); L.splice(j, 0, a); layerSync(i); changed(); return true;
}
function layersSheet(i, focus) {
  if (i == null || typeof i !== 'number') { i = ED.sel ? ED.sel.i : ED.cur; focus = ED.sel ? ED.sel.id : null; }
  const NAMES = { text: ['text', 'Text'], ink: ['pen', 'Drawing'], rect: ['rect', 'Box'], image: ['image', 'Picture'], note: ['note', 'Note'], stamp: ['stamp', 'Stamp'] }, KIND = { hl: 'Highlight', white: 'Whiteout', redact: 'Redaction', link: 'Web link' };
  const list = h('div', { class: 'list' }); let moved = null;
  const mini = (icn, label, on, o = {}) => h('button', { class: 'mini', 'aria-label': label, 'aria-pressed': o.pressed == null ? null : String(o.pressed), disabled: o.off ? '' : null, html: ic(icn), onclick: on });
  const render = () => { const L = ED.doc.pages[i].annots; list.innerHTML = '';
    if (!L.length) return list.append(h('div', { class: 'empty' }, 'Nothing on this page yet. Text, pictures, drawings and stamps you add will be listed here.'));
    [...L].reverse().forEach((a, r) => { const k = L.length - 1 - r, T = NAMES[a.type] || ['file', 'Item'], name = KIND[a.kind] || a.alt || T[1], where = r === 0 ? 'In front' : k === 0 ? 'At the back' : '';
      const row = h('div', { class: 'lyr' + (a.id === focus ? ' cur' : '') + (a.hide ? ' off' : '') + (a.id === moved ? ' moved' : '') },
        h('button', { class: 'who', 'aria-label': `Select ${name}`, onclick: () => { if (a.hide || a.lock) return toast(a.hide ? 'Show it first to select it' : 'Unlock it first to select it'); closeSheet(); setTool(null); ED.els[i].outer.scrollIntoView({ block: 'nearest' }); select(i, a.id); } }, h('span', { class: 'oi', html: ic(T[0]) }), h('span', { style: { minWidth: 0 } }, h('b', {}, name), h('small', {}, a.text ? a.text.slice(0, 40) : [where, a.hide ? 'Hidden' : '', a.lock ? 'Locked' : ''].filter(Boolean).join(' · ') || 'Layer ' + (k + 1)))),
        mini(a.hide ? 'eyeoff' : 'eye', a.hide ? 'Show' : 'Hide', () => { snapshot(); a.hide = !a.hide; if (!a.hide) delete a.hide; if (ED.sel && ED.sel.id === a.id) select(null); drawAnnot(i, a); layerSync(i); changed(); render(); }),
        mini(a.lock ? 'lock' : 'unlock', a.lock ? 'Unlock' : 'Lock in place', () => { snapshot(); a.lock = !a.lock; if (!a.lock) delete a.lock; if (ED.sel && ED.sel.id === a.id) select(null); drawAnnot(i, a); layerSync(i); changed(); render(); }, { pressed: !!a.lock }),
        mini('up', 'Bring forward', () => { if (layerMove(i, a.id, 1)) { moved = a.id; render(); } }, { off: r === 0 }),
        mini('down', 'Send backward', () => { if (layerMove(i, a.id, -1)) { moved = a.id; render(); } }, { off: k === 0 }));
      list.append(row); }); moved = null; };
  render();
  openSheet(`Layers · page ${i + 1}`, [h('p', { style: { fontSize: '.820rem', color: 'var(--mute)' } }, 'The top of this list sits in front. Hidden items are left out when you export.'), list], { full: ED.doc.pages[i].annots.length > 5 });
  const cur = list.querySelector('.cur'); if (cur) setTimeout(() => nudgeInto(cur, list.closest('.body')), 380);
}
