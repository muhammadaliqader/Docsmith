'use strict';
/* extras 8: reading mode and editing mode, and a files-first home layout. */
Object.assign(ICONS, { moon: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>', glasses: '<circle cx="7" cy="14" r="3.500"/><circle cx="17" cy="14" r="3.500"/><path d="M10.500 14h3M3.500 13l2-7M20.500 13l-2-7"/>' });
document.body.append(h('style', {}, `
.readbar{display:none;align-items:center;gap:6px;background:var(--sf);border-top:1px solid var(--line);padding:8px 10px calc(8px + env(safe-area-inset-bottom));transition:margin-bottom calc(var(--k)*.280s) var(--out)}
.readbar button{min-height:50px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:.680rem;font-weight:600;flex:1;transition:transform calc(var(--k)*.150s) var(--ease),background calc(var(--k)*.200s)}
.readbar button:active{transform:scale(.930)}
.readbar button[aria-pressed=true]{background:var(--sf2)}
.readbar .go{flex:1.700;flex-direction:row;gap:8px;background:var(--acc);color:var(--on);font-size:.880rem;font-weight:700}
#editor[data-mode=read] .readbar{display:flex;animation:rise calc(var(--k)*.300s) var(--out)}
#editor[data-mode=read] .dock,#editor[data-mode=read] #btnUndo,#editor[data-mode=read] #btnRedo,#editor[data-mode=read] #btnRead,#editor[data-mode=edit] #btnFind{display:none}
#editor[data-mode=edit] .dock{animation:rise calc(var(--k)*.300s) var(--out)}
#editor[data-mode=read] .an{pointer-events:none}
#editor[data-mode=read] .an a{pointer-events:auto}
#editor.imm .readbar{margin-bottom:-90px}
.modetag{font-size:.680rem;font-weight:700;letter-spacing:.050em;text-transform:uppercase;color:var(--acc)}
/* home: files first */
body[data-home=files] #hello{display:none}
body[data-home=files] #greet{font-size:1.350rem;font-weight:700;color:var(--ink);letter-spacing:-.010em}
body[data-home=files] #tab-home>*{order:5}
body[data-home=files] #tab-home>.top{order:0}
body[data-home=files] #tab-home>div:has(#greet){order:1}
body[data-home=files] #tab-home>.open2{order:2;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
body[data-home=files] .sides{display:contents}
body[data-home=files] .cta,body[data-home=files] .side{min-height:92px;border-radius:20px;flex-direction:column;align-items:flex-start;justify-content:space-between;padding:12px;font-size:.820rem;gap:8px}
body[data-home=files] .cta .plus{width:34px;height:34px}
body[data-home=files] .cta b{font-size:.860rem}body[data-home=files] .cta small{display:none}
body[data-home=files] .side svg{width:34px;height:34px;padding:7px;border-radius:50%;background:var(--bg)}
body[data-home=files] #resume{display:none}
body[data-home=files] #tab-home>.sec:has(#btnBin){order:3}
body[data-home=files] #recents{order:4}
body[data-home=files] #recents:empty::after{content:"Files you open will appear here.";display:block;padding:22px 14px;border-radius:18px;background:var(--sf);color:var(--mute);font-size:.850rem;text-align:center}
body[data-home=files] .feat{display:flex;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px;gap:8px}
body[data-home=files] .feat::-webkit-scrollbar{display:none}
body[data-home=files] .fc{flex:none;min-height:0;width:132px;border-radius:18px;padding:12px;gap:10px}
body[data-home=files] .fc small{display:none}body[data-home=files] .fc b{margin-top:8px;font-size:.860rem}
body[data-home=files] #cats,body[data-home=files] #tiles{display:none}
`));

/* ---------- reading and editing modes ---------- */
function setMode(m, quiet) {
  const e = $('#editor'); if (!ED.doc || e.dataset.mode === m) return; ED.mode = m; e.dataset.mode = m;
  if (m === 'read') { endEdit(); if (ED.tool) setTool(null); if (ED.sel) select(null); if (typeof clearMulti === 'function' && ED.multi) clearMulti(); }
  e.classList.remove('imm'); const n = $('.readbar [data-a=night]'); if (n) n.setAttribute('aria-pressed', String(!!SET.night));
  if (!quiet) toast(m === 'read' ? 'Reading mode. Nothing can be moved by accident.' : 'Editing mode', { ms: 1800 });
}
{ const st = setTool; setTool = function (t) { if (t && ED.doc && ED.mode === 'read') setMode('edit', true); return st(t); }; }
{ const aa = addAnnot; addAnnot = function (i, a, sel) { if (ED.doc && ED.mode === 'read') setMode('edit', true); return aa(i, a, sel); }; }
{ const ls = loadStored; loadStored = async function (meta) { const d = await ls(meta); d._stored = true; return d; }; }
{ const oe = openEditor; openEditor = async function (doc, after) { $('#editor').dataset.mode = ''; const want = !after && doc._stored && (SET.openIn || 'read') === 'read' ? 'read' : 'edit'; ED.mode = null;
  const r = await oe(doc, after); if (ED.doc === doc && !ED.mode) setMode(ED.tool ? 'edit' : want, true); return r; }; }
window.BOOT.then(() => {
  const act = (a, icn, label, on) => h('button', { 'data-a': a, 'aria-label': label, html: ic(icn) + `<span>${label}</span>`, onclick: on });
  const bar = h('div', { class: 'readbar', role: 'toolbar', 'aria-label': 'Reading tools' },
    act('find', 'search', 'Find', () => findSheet()), act('goto', 'pages', 'Go to', () => gotoPage()), act('view', 'book', 'Text view', () => readingSheet()),
    act('night', 'moon', 'Night', e => { SET.night = !SET.night; saveSettings(); $('#viewer').classList.toggle('night', SET.night); e.currentTarget.setAttribute('aria-pressed', String(SET.night)); }),
    h('button', { class: 'go', 'data-a': 'edit', 'aria-label': 'Switch to editing mode', html: ic('edit') + '<span>Edit</span>', onclick: () => setMode('edit') }));
  $('.dock').before(bar);
  $('#btnUndo').before(h('button', { class: 'ibtn', id: 'btnRead', 'aria-label': 'Switch to reading mode', title: 'Reading mode', html: ic('glasses'), onclick: () => setMode('read') }));
});

/* ---------- settings: how files open, home layout ---------- */
{ const as = applySettings; applySettings = function () { as(); document.body.dataset.home = SET.home || 'tools'; }; }
{ const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'), anchor = $$('.sec', S).find(x => x.textContent === 'Text size');
  const add = [h('div', { class: 'sec' }, 'Home layout'), segPick('Home layout', [['tools', 'Tools first'], ['files', 'Files first']], SET.home || 'tools', v => { SET.home = v; applySettings(); saveSettings(); }),
    h('div', { class: 'sec' }, 'Saved files open in'), segPick('Saved files open in', [['read', 'Reading mode'], ['edit', 'Editing mode']], SET.openIn || 'read', v => { SET.openIn = v; saveSettings(); })];
  add.forEach(e => anchor ? S.insertBefore(e, anchor) : S.append(e)); }; }
window.BOOT.then(() => applySettings());
/* the editor frame itself must never scroll: only the page area does */
window.BOOT.then(() => { const e = $('#editor'); e.addEventListener('scroll', () => { if (e.scrollTop || e.scrollLeft) e.scrollTo(0, 0); }); });
