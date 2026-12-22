'use strict';
/* extras 11: lasso actions, Ask your files (offline search with page citations, key points, dates, amounts), compare two files. */
Object.assign(ICONS, {
  ask: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M8 10h8M8 13.500h5"/>',
  cmp: '<rect x="3" y="4" width="7.500" height="16" rx="1.500"/><rect x="13.500" y="4" width="7.500" height="16" rx="1.500"/><path d="M5.500 9h2.500M5.500 12h2.500M16 9h2.500M16 15h2.500"/>',
  send: '<path d="M5 12h13M13 6l6 6-6 6"/>',
});
document.body.append(h('style', {}, `
.askscope{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px}.askscope::-webkit-scrollbar{display:none}
.askscope .chip,.askquick .chip{background:var(--bg);min-height:36px;padding:0 14px;font-size:.780rem}
.askscope .chip[aria-pressed=true]{background:var(--ink);color:var(--bg)}
.askquick{display:flex;gap:6px;flex-wrap:wrap}
.askbar{display:flex;gap:8px;position:sticky;bottom:-18px;background:var(--sf);padding:10px 0 18px;margin-bottom:-18px;z-index:2}
.askbar input{flex:1;min-width:0}
.askbar .btn{min-width:52px;padding:0 14px}
.qa{display:flex;flex-direction:column;gap:8px;animation:fadeup calc(var(--k)*.300s) var(--out)}
.qa .q{align-self:flex-end;max-width:86%;background:var(--ink);color:var(--bg);padding:10px 14px;border-radius:16px 16px 4px 16px;font-size:.880rem;font-weight:600}
.qa .a{background:var(--bg);border-radius:4px 16px 16px 16px;padding:12px;display:flex;flex-direction:column;gap:8px}
.qa .a>b{font-size:.900rem;line-height:1.400}
.qa .a>small{color:var(--mute);font-size:.760rem}
.cite{display:flex;gap:10px;align-items:flex-start;text-align:left;width:100%;padding:9px 10px;border-radius:12px;background:var(--sf);transition:transform calc(var(--k)*.150s) var(--ease)}
.cite:active{transform:scale(.980)}
.cite .pg2{flex:none;min-width:44px;padding:4px 6px;border-radius:9px;background:var(--acc);color:var(--on);font-size:.680rem;font-weight:800;text-align:center;line-height:1.250}
.cite span{min-width:0}.cite b{display:block;font-size:.760rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cite small{display:block;color:var(--mute);font-size:.780rem;line-height:1.400}
.cite mark,.dline mark,.qa mark{background:color-mix(in srgb,var(--acc) 22%,transparent);color:inherit;border-radius:3px;padding:0 1px}
.pickrow{display:flex;align-items:center;gap:10px;min-height:50px;padding:0 12px;border-radius:14px;background:var(--bg);width:100%;text-align:left;font-weight:600;font-size:.860rem}
.pickrow i{width:22px;height:22px;border-radius:7px;border:2px solid var(--mute);flex:none;display:grid;place-items:center}
.pickrow[aria-pressed=true] i{background:var(--acc);border-color:var(--acc)}
.pickrow[aria-pressed=true] i::after{content:"";width:10px;height:5px;border-left:2px solid var(--on);border-bottom:2px solid var(--on);transform:rotate(-45deg) translateY(-1px)}
.dline{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:var(--bg);width:100%;text-align:left}
.dline i{flex:none;width:24px;height:24px;border-radius:8px;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:.900rem;color:#fff}
.dline i.add{background:#16794C}.dline i.del{background:#C62B2B}.dline i.chg{background:#B26A00}
.dline span{min-width:0;font-size:.820rem;line-height:1.400}.dline small{display:block;color:var(--mute);font-size:.720rem;margin-top:2px}
.dline del{background:rgba(198,43,43,.160);text-decoration:line-through;border-radius:3px}.dline ins{background:rgba(22,121,76,.180);text-decoration:none;border-radius:3px}
.dline .flag{display:inline-block;font-size:.640rem;font-weight:800;letter-spacing:.050em;text-transform:uppercase;padding:2px 6px;border-radius:6px;background:var(--sf2);margin-right:6px}
`));

/* ---------- lasso: the same actions a layer has ---------- */
multiBar = function () {
  const m = ED.multi, items = multiItems(), i = m.i, inks = items.filter(a => a.type === 'ink'), ids = new Set(m.ids), pg = ED.doc.pages[i], n = items.length;
  const done = () => { clearMulti(); selectionBar(); };
  const order = front => { snapshot(); const sel = pg.annots.filter(a => ids.has(a.id)), rest = pg.annots.filter(a => !ids.has(a.id)); pg.annots = front ? [...rest, ...sel] : [...sel, ...rest]; layerSync(i); ED.els[i].layer.append(m.box); changed(); toast(front ? 'Brought to the front' : 'Sent to the back', { check: true, ms: 1600 }); };
  const flag = (key, say) => { snapshot(); items.forEach(a => { a[key] = true; drawAnnot(i, a); }); done(); changed(); toast(`${n} ${say}. Change it back in Layers.`, { action: undo, label: 'Undo', ms: 5000 }); };
  bar([{ ic: 'check', label: 'Done', on: done }, '|', { note: `${n} selected` },
    inks.length ? { ic: 'text', text: 'To text', label: 'Turn handwriting into typed text', on: () => inkToText(i, inks) } : null,
    { sw: (items.find(a => a.color) || {}).color || '#14171F', label: 'Colour for all', on: () => colorSheet('Colour', INKS, '', c => { snapshot(); items.forEach(a => { if (a.type !== 'image' && !(a.type === 'rect' && a.kind === 'redact')) { a.color = c; drawAnnot(i, a); } }); placeMulti(); changed(); multiBar(); }) },
    'br',
    { ic: 'up', label: 'Bring to the front', on: () => order(true) }, { ic: 'down', label: 'Send to the back', on: () => order(false) },
    { ic: 'eyeoff', label: 'Hide', on: () => flag('hide', 'hidden') }, { ic: 'lock', label: 'Lock in place', on: () => flag('lock', 'locked') },
    { ic: 'dup', label: 'Duplicate', on: () => { snapshot(); const nw = []; items.forEach(a => { const c = JSON.parse(JSON.stringify(a)); c.id = uid(); shift(c, 14, 14); pg.annots.push(c); drawAnnot(i, c); nw.push(c.id); }); m.ids = nw; placeMulti(); changed(); multiBar(); } },
    { ic: 'trash', label: 'Delete', on: () => { snapshot(); pg.annots = pg.annots.filter(a => !ids.has(a.id)); m.ids.forEach(id => { const e = annotEl(i, id); if (e) e.remove(); }); done(); changed(); toast(`${n} removed`, { action: undo, label: 'Undo' }); } },
    '|', { ic: 'layers', label: 'Open Layers', on: () => { const first = m.ids[0]; clearMulti(); selectionBar(); layersSheet(i, first); } }].filter(Boolean));
};

/* ---------- text of every file, page by page (cached on the device) ---------- */
async function pageTexts(doc) { const out = [];
  for (const p of doc.pages) { let t = ''; if (p.s >= 0) { try { t = (await pdfTextLines(await doc.sources[p.s].pdf.getPage(p.i + 1))).map(l => l.text).join('\n'); } catch (e) {} }
    if (p.ocr && p.ocr.length && t.length < 20) t += '\n' + p.ocr.map(w => w.t).join(' ');
    const an = p.annots.filter(a => !a.hide && (a.type === 'text' || a.type === 'note') && a.id !== 'hf').map(a => a.text).join('\n'); if (an) t += '\n' + an; out.push(t.trim()); }
  return out; }
async function textsFor(meta) {
  if (ED.doc && ED.doc.id === meta.id) return pageTexts(ED.doc);
  const c = await DB.get('kv', 'tx:' + meta.id); if (c && c.t === meta.time) return c.p;
  const doc = await loadStored(meta); try { const p = await pageTexts(doc); await DB.put('kv', { t: meta.time, p }, 'tx:' + meta.id); return p; } finally { for (const s of doc.sources) { try { s.pdf.destroy(); } catch (e) {} } }
}
const STOP = new Set('a an the of and or to in on at for from by with as is are was were be been it its this that these those i you he she we they my your our their me us them do does did what which who whom when where why how much many can could should would will shall may might have has had not no yes if then than so also about into over under per each any all some more most other such only own same too very just there here'.split(' '));
const stem = w => w.length > 4 ? w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '') : w;
const toks = s => (String(s).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(stem).filter(w => w && !STOP.has(w));
const RX_DATE = /\b(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/gi;
const RX_MONEY = /(?:SAR|SR|USD|AED|LKR|Rs\.?|\$|€|£)\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:SAR|SR|USD|AED|LKR|riyals?|dollars?|%)/gi;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function markUp(text, terms) { let out = esc(text); if (!terms.size) return out; return out.replace(/[\p{L}\p{N}]+/gu, w => terms.has(stem(w.toLowerCase())) ? `<mark>${w}</mark>` : w); }
function passages(files) { const out = [];
  files.forEach(f => f.pages.forEach((t, k) => { const lines = t.split(/\n+/).map(s => s.trim()).filter(Boolean); let buf = [], len = 0;
    const flush = () => { if (buf.length) out.push({ f, k, text: buf.join(' '), tk: toks(buf.join(' ')) }); };
    for (const l of lines) { if (len + l.length > 340 && buf.length) { flush(); buf = [buf[buf.length - 1]]; len = buf[0].length; } buf.push(l); len += l.length; } flush(); }));
  return out; }
function rank(P, q) {
  const qt = [...new Set(toks(q))]; if (!qt.length || !P.length) return []; const N = P.length, avg = P.reduce((t, p) => t + p.tk.length, 0) / N || 1, df = new Map();
  for (const p of P) for (const w of new Set(p.tk)) df.set(w, (df.get(w) || 0) + 1);
  const wantDate = /\b(when|date|deadline|due|expire|expiry|start|end|until)\b/i.test(q), wantNum = /\b(how much|how many|amount|total|price|cost|pay|rent|fee|salary|number|percent|sar|riyal)\b/i.test(q), phrase = q.toLowerCase().replace(/[?!.]/g, '').trim();
  return P.map(p => { let s = 0; const tf = new Map(); for (const w of p.tk) tf.set(w, (tf.get(w) || 0) + 1); let hit = 0;
    for (const w of qt) { const f = tf.get(w); if (!f) continue; hit++; const idf = Math.log(1 + (N - (df.get(w) || 0) + .5) / ((df.get(w) || 0) + .5)); s += idf * f * 2.2 / (f + 1.2 * (.25 + .75 * p.tk.length / avg)); }
    if (!s) return null; s *= .6 + .4 * hit / qt.length; if (phrase.length > 6 && p.text.toLowerCase().includes(phrase)) s += 3;
    if (wantDate && (RX_DATE.lastIndex = 0, RX_DATE.test(p.text))) s *= 1.3; if (wantNum && /\d/.test(p.text)) s *= 1.2; return { p, s }; }).filter(Boolean).sort((a, b) => b.s - a.s);
}
function bestSentence(text, q) { const qt = new Set(toks(q)), parts = text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d])/u); let best = parts[0], bs = -1; for (const s of parts) { const sc = toks(s).filter(w => qt.has(w)).length / Math.sqrt(toks(s).length + 1); if (sc > bs) { bs = sc; best = s; } } return best.length > 260 ? best.slice(0, 257) + '…' : best; }
function keyPoints(file, n = 6) { const S = [], tf = new Map();
  file.pages.forEach((t, k) => t.split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}\d])/u).forEach(s => { s = s.trim(); if (s.length >= 40 && s.length <= 320 && /\p{L}{3}/u.test(s)) { const tk = toks(s); if (tk.length >= 5) { S.push({ s, k, tk }); for (const w of new Set(tk)) tf.set(w, (tf.get(w) || 0) + 1); } } }));
  if (!S.length) return []; const sc = S.map((x, idx) => ({ ...x, idx, v: [...new Set(x.tk)].reduce((t, w) => t + Math.log(1 + tf.get(w)), 0) / Math.sqrt(x.tk.length) * (/\d/.test(x.s) ? 1.15 : 1) * (x.k === 0 ? 1.1 : 1) })).sort((a, b) => b.v - a.v), pick = [];
  for (const c of sc) { const A = new Set(c.tk); if (pick.every(p => { const B = new Set(p.tk); let inter = 0; for (const w of A) if (B.has(w)) inter++; return inter / (A.size + B.size - inter) < .55; })) pick.push(c); if (pick.length >= n) break; }
  return pick.sort((a, b) => a.idx - b.idx); }
function harvest(files, rx) { const seen = new Set(), out = []; for (const f of files) f.pages.forEach((t, k) => { for (const line of t.split(/\n+/)) { rx.lastIndex = 0; let m; while ((m = rx.exec(line))) { const key = f.meta.id + '|' + k + '|' + m[0]; if (seen.has(key)) continue; seen.add(key); out.push({ f, k, hit: m[0], text: line.length > 170 ? line.slice(Math.max(0, m.index - 70), m.index + 100) : line }); if (out.length >= 80) return; } } }); return out; }
async function openAt(id, k) { closeSheet(); const go = () => { if (ED.els[k]) ED.els[k].outer.scrollIntoView({ block: 'start' }); };
  if (ED.doc && ED.doc.id === id) return go(); if (ED.doc) await closeEditor(); const m = (await DB.all('meta')).find(x => x.id === id); if (!m) return toast('That file is no longer on this device'); await openRecent(m); await sleep(350); go(); }

const ASK = { scope: null, thread: [] };
async function askSheet() {
  const metas = (await DB.all('meta')).filter(m => !m.deleted).sort((a, b) => b.time - a.time); if (ED.doc) await persist();
  const all = ED.doc && !metas.some(m => m.id === ED.doc.id) ? [{ id: ED.doc.id, name: ED.doc.name, time: Date.now() }, ...metas] : metas;
  if (!all.length) return dialog({ title: 'No files yet', body: 'Open or scan a file first. Then you can ask questions about it here.', cancel: null });
  if (!ASK.scope || ![...ASK.scope].every(id => all.some(m => m.id === id))) ASK.scope = new Set(ED.doc ? [ED.doc.id] : all.map(m => m.id));
  if (ED.doc && !ASK.keep) ASK.scope = new Set([ED.doc.id]); ASK.keep = false;
  const thread = h('div', { class: 'list' }), inp = h('input', { type: 'text', placeholder: 'Ask about your files…', 'aria-label': 'Your question', enterkeyhint: 'send' }), scope = h('div', { class: 'askscope', role: 'group', 'aria-label': 'Which files to look in' }), note = h('small', { style: { color: 'var(--mute)' } });
  let cache = null, ckey = '';
  const load = async () => { const key = [...ASK.scope].sort().join(); if (cache && key === ckey) return cache; const files = [], list = all.filter(m => ASK.scope.has(m.id));
    await busy('Reading your files', async step => { for (let n = 0; n < list.length; n++) { step(list[n].name, (n + 1) / list.length); try { files.push({ meta: list[n], pages: await textsFor(list[n]) }); } catch (e) {} } });
    cache = files; ckey = key; return files; };
  const drawScope = () => { const n = ASK.scope.size, one = n === 1 ? all.find(m => ASK.scope.has(m.id)) : null; scope.replaceChildren(...[
      ED.doc ? h('button', { class: 'chip', 'aria-pressed': String(n === 1 && ASK.scope.has(ED.doc.id)), onclick: () => { ASK.scope = new Set([ED.doc.id]); drawScope(); } }, 'This file') : null,
      h('button', { class: 'chip', 'aria-pressed': String(n === all.length && all.length > 1), onclick: () => { ASK.scope = new Set(all.map(m => m.id)); drawScope(); } }, `All ${all.length} files`),
      h('button', { class: 'chip', 'aria-pressed': String(n > 1 && n < all.length || (n === 1 && !(ED.doc && ASK.scope.has(ED.doc.id)) && all.length > 1)), onclick: pickScope }, n > 1 && n < all.length ? `${n} chosen` : 'Choose files')].filter(Boolean));
    note.textContent = `Looking in ${one ? '“' + one.name + '”' : n + ' files'}. Everything is read on this device; nothing is uploaded.`; };
  const pickScope = () => { const sel = new Set(ASK.scope), rows = all.map(m => h('button', { class: 'pickrow', 'aria-pressed': String(sel.has(m.id)), onclick: e => { sel.has(m.id) ? sel.delete(m.id) : sel.add(m.id); e.currentTarget.setAttribute('aria-pressed', String(sel.has(m.id))); } }, h('i'), h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, m.name)));
    openSheet('Choose files', [h('div', { class: 'list' }, ...rows), h('button', { class: 'btn pri wide', onclick: () => { if (!sel.size) return toast('Choose at least one file'); ASK.scope = sel; ASK.keep = true; askSheet(); } }, 'Use these files')], { full: true }); };
  const cite = (f, k, html, terms) => h('button', { class: 'cite', 'data-fid': f.meta.id, 'data-k': k, 'aria-label': `Open ${f.meta.name}, page ${k + 1}`, onclick: () => openAt(f.meta.id, k) }, h('span', { class: 'pg2' }, 'Page', h('br'), String(k + 1)), h('span', {}, h('b', {}, f.meta.name), h('small', { html })));
  const card = (q, kids) => { const c = h('div', { class: 'qa' }, h('div', { class: 'q' }, q), h('div', { class: 'a' }, ...kids)); ASK.thread.push(c); thread.append(c); setTimeout(() => nudgeInto(c, thread.closest('.body')), 60); };
  const noText = files => !files.some(f => f.pages.some(p => p.length > 20));
  const blank = q => card(q, [h('b', {}, 'These files have no readable text yet.'), h('small', {}, 'Scanned pages are pictures. Open the file, tap More, then Scan text (OCR), and ask again.')]);
  const ask = async q => { q = q.trim(); if (!q) return; inp.value = ''; const files = await load(); if (noText(files)) return blank(q);
    const seenPg = new Set(), R = rank(passages(files), q).filter(r => { const key = r.p.f.meta.id + '|' + r.p.k; if (seenPg.has(key)) return false; seenPg.add(key); return true; }).slice(0, 4), terms = new Set(toks(q));
    if (!R.length) return card(q, [h('b', {}, 'Nothing in these files matches that.'), h('small', {}, 'Try the exact words used in the document, such as a name, a number or a heading.')]);
    let kids; const brain = window.DocsmithAI && typeof DocsmithAI.answer === 'function' ? DocsmithAI : null;
    if (brain) { try { const txt = await busy('Thinking on this device', () => brain.answer(q, R.map((r, n) => ({ n: n + 1, file: r.p.f.meta.name, page: r.p.k + 1, text: r.p.text })))); kids = [h('b', {}, String(txt)), h('small', {}, 'Written by the on-device assistant from these passages:')]; } catch (e) { kids = null; } }
    if (!kids) kids = [h('b', { html: markUp(bestSentence(R[0].p.text, q), terms) }), h('small', {}, files.length > 1 ? `Best matches across ${files.length} files:` : 'Where this comes from:')];
    card(q, [...kids, ...R.map(r => cite(r.p.f, r.p.k, markUp(r.p.text.length > 230 ? r.p.text.slice(0, 227) + '…' : r.p.text, terms)))]); };
  const quick = { 'Key points': async () => { const files = await load(); if (noText(files)) return blank('Key points'); for (const f of files.slice(0, 4)) { const K = keyPoints(f); card(files.length > 1 ? `Key points: ${f.meta.name}` : 'Key points', K.length ? [h('small', {}, 'The most informative sentences, picked from the text as written:'), ...K.map(x => cite(f, x.k, esc(x.s)))] : [h('b', {}, 'Not enough text to pick key points from.')]); } },
    'Dates': async () => { const files = await load(), D = harvest(files, RX_DATE); card('Dates', D.length ? [h('small', {}, `${D.length} found:`), ...D.slice(0, 30).map(x => cite(x.f, x.k, esc(x.text).replace(esc(x.hit), `<mark>${esc(x.hit)}</mark>`)))] : [h('b', {}, 'No dates found in the readable text.')]); },
    'Amounts': async () => { const files = await load(), D = harvest(files, RX_MONEY); card('Amounts', D.length ? [h('small', {}, `${D.length} found:`), ...D.slice(0, 30).map(x => cite(x.f, x.k, esc(x.text).replace(esc(x.hit), `<mark>${esc(x.hit)}</mark>`)))] : [h('b', {}, 'No amounts found in the readable text.')]); } };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') ask(inp.value); });
  ASK.thread = ASK.thread.filter(c => c.isConnected || true); thread.append(...ASK.thread); drawScope();
  openSheet('Ask your files', [scope, note, h('div', { class: 'askquick', role: 'group', 'aria-label': 'Quick questions' }, ...Object.keys(quick).map(k => h('button', { class: 'chip', onclick: quick[k] }, k)), ASK.thread.length ? h('button', { class: 'chip', onclick: () => { ASK.thread = []; thread.innerHTML = ''; } }, 'Clear') : null),
    thread, h('div', { class: 'askbar' }, inp, h('button', { class: 'btn pri', 'aria-label': 'Ask', html: ic('send'), onclick: () => ask(inp.value) }))], { full: true });
}
TOOLS.push({ id: 'ask', cat: 'read', ic: 'ask', name: 'Ask your files', sub: 'Find answers with page numbers, across files', t: '#2344E0', run: () => askSheet() });

/* ---------- compare two files, line by line ---------- */
async function linesOfBytes(bytes) { const pdf = await loadPdfjs(new Uint8Array(bytes)), out = []; try { for (let n = 1; n <= pdf.numPages; n++) for (const l of await pdfTextLines(await pdf.getPage(n))) out.push({ k: n - 1, t: l.text.replace(/\s+/g, ' ').trim() }); } finally { pdf.destroy(); } return out.filter(x => x.t); }
async function linesOfDoc(doc) { const P = await pageTexts(doc), out = []; P.forEach((t, k) => t.split(/\n+/).forEach(s => { s = s.replace(/\s+/g, ' ').trim(); if (s) out.push({ k, t: s }); })); return out; }
function lcsPairs(a, b) { const n = a.length, m = b.length, pairs = [];
  if (n * m <= 4e6) { const W = m + 1, T = new Uint16Array((n + 1) * W); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = a[i] === b[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]);
    let i = 0, j = 0; while (i < n && j < m) { if (a[i] === b[j]) { pairs.push([i, j]); i++; j++; } else if (T[(i + 1) * W + j] >= T[i * W + j + 1]) i++; else j++; } }
  else { const pos = new Map(); b.forEach((s, j) => { if (!pos.has(s)) pos.set(s, []); pos.get(s).push(j); }); let last = -1; a.forEach((s, i) => { const L = pos.get(s); if (!L) return; const j = L.find(x => x > last); if (j != null && j - last < 400) { pairs.push([i, j]); last = j; } }); }
  return pairs; }
function wordDiff(x, y) { const A = x.split(' '), B = y.split(' '), P = lcsPairs(A, B); let i = 0, j = 0, out = '', nums = false, dates = false; const flush = (ei, ej) => { const d = A.slice(i, ei).join(' '), a = B.slice(j, ej).join(' '); if (d) out += `<del>${esc(d)}</del> `; if (a) out += `<ins>${esc(a)}</ins> `; if (/\d/.test(d + a)) nums = true; RX_DATE.lastIndex = 0; if (RX_DATE.test(d) || (RX_DATE.lastIndex = 0, RX_DATE.test(a))) dates = true; i = ei; j = ej; };
  for (const [pi, pj] of P) { flush(pi, pj); out += esc(A[pi]) + ' '; i = pi + 1; j = pj + 1; } flush(A.length, B.length); return { html: out.trim(), nums, dates, same: P.length / Math.max(A.length, B.length) }; }
const hasDate = t => { RX_DATE.lastIndex = 0; return RX_DATE.test(t); };
function diffLines(A, B) { const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), P = lcsPairs(A.map(x => norm(x.t)), B.map(x => norm(x.t))), out = []; let i = 0, j = 0;
  const gap = (ei, ej) => { const del = A.slice(i, ei), add = B.slice(j, ej), used = new Set();
    for (const d of del) { let best = null, bw = null; add.forEach((a, n) => { if (used.has(n)) return; const w = wordDiff(d.t, a.t); if (w.same >= .45 && (!bw || w.same > bw.same)) { best = n; bw = w; } });
      if (best != null) { used.add(best); out.push({ k: 'chg', ka: d.k, kb: add[best].k, html: bw.html, nums: bw.nums, dates: bw.dates }); } else out.push({ k: 'del', ka: d.k, kb: null, html: esc(d.t), dates: hasDate(d.t) }); }
    add.forEach((a, n) => { if (!used.has(n)) out.push({ k: 'add', ka: null, kb: a.k, html: esc(a.t), dates: hasDate(a.t) }); }); i = ei; j = ej; };
  for (const [pi, pj] of P) { gap(pi, pj); i = pi + 1; j = pj + 1; } gap(A.length, B.length); return out; }
function compareFilesSheet(nameA, A, nameB, B, bIsOpen) {
  const D = diffLines(A, B), c = k => D.filter(x => x.k === k).length, list = h('div', { class: 'list' }); let filt = 'all';
  const chips = h('div', { class: 'askscope', role: 'group', 'aria-label': 'Show' }, ...[['all', `All ${D.length}`], ['add', `Added ${c('add')}`], ['del', `Removed ${c('del')}`], ['chg', `Changed ${c('chg')}`], ['num', `Numbers ${D.filter(x => x.nums).length}`], ['date', `Dates ${D.filter(x => x.dates).length}`]].map(([id, t]) => h('button', { class: 'chip', 'aria-pressed': String(id === filt), onclick: e => { filt = id; $$('button', chips).forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw(); } }, t)));
  const draw = () => { list.innerHTML = ''; const rows = D.filter(x => filt === 'all' || x.k === filt || (filt === 'num' && x.nums) || (filt === 'date' && x.dates));
    if (!rows.length) return list.append(h('div', { class: 'empty' }, D.length ? 'Nothing of that kind.' : 'The words in these two files are the same. Differences in layout, pictures or fonts are not checked.'));
    rows.slice(0, 400).forEach(x => { const where = x.k === 'add' ? `Page ${x.kb + 1} of the second file` : x.k === 'del' ? `Page ${x.ka + 1} of the first file` : `Page ${x.ka + 1} → page ${x.kb + 1}`;
      list.append(h('button', { class: 'dline', onclick: () => { if (!bIsOpen || x.kb == null) return toast(x.kb == null ? 'This line is only in the first file' : 'Open the second file to jump to its pages'); closeSheet(); if (ED.els[x.kb]) ED.els[x.kb].outer.scrollIntoView({ block: 'start' }); } }, h('i', { class: x.k }, x.k === 'add' ? '+' : x.k === 'del' ? '−' : '~'),
        h('span', {}, h('span', { html: (x.nums ? '<span class="flag">Number</span>' : '') + (x.dates ? '<span class="flag">Date</span>' : '') + x.html }), h('small', {}, where)))); });
    if (rows.length > 400) list.append(h('div', { class: 'empty' }, `Showing the first 400 of ${rows.length}.`)); };
  openSheet('Compare files', [h('p', { style: { fontSize: '.820rem', color: 'var(--mute)' } }, `First: “${nameA}”. Second: “${nameB}”. Lines that only moved or were re-spaced are treated as the same.`), chips, list], { full: true }); draw();
}
async function compareFlow() {
  const cur = ED.doc; let A, B, nameA, nameB;
  try { if (cur) { const [f] = await pickFiles(ACCEPT_ALL); if (!f) return; endEdit(); await busy('Comparing the two files', async step => { step('Reading “' + f.name + '”', .3); A = await linesOfBytes(await fileToPdf(f, () => {})); step('Reading this file', .8); B = await linesOfDoc(cur); }); nameA = f.name; nameB = cur.name; }
    else { const fs = await pickFiles(ACCEPT_ALL, true); if (!fs.length) return; if (fs.length !== 2) return dialog({ title: 'Choose exactly two files', body: 'Select the older file and the newer file together, then they are compared line by line.', cancel: null });
      await busy('Comparing the two files', async step => { step('Reading “' + fs[0].name + '”', .3); A = await linesOfBytes(await fileToPdf(fs[0], () => {})); step('Reading “' + fs[1].name + '”', .8); B = await linesOfBytes(await fileToPdf(fs[1], () => {})); }); nameA = fs[0].name; nameB = fs[1].name; }
  } catch (e) { return dialog({ title: 'Those files could not be compared', body: (e && e.message) || 'One of them could not be read.', cancel: null }); }
  if (!A.length && !B.length) return dialog({ title: 'No readable text', body: 'Both files look like scans. Run Scan text (OCR) on them first.', cancel: null });
  compareFilesSheet(nameA, A, nameB, B, !!cur);
}
TOOLS.push({ id: 'compare', cat: 'read', ic: 'cmp', name: 'Compare two files', sub: 'See added, removed and changed lines', t: '#B26A00', run: () => compareFlow() });

/* ---------- where these live in the menus ---------- */
{ const ms = moreSheet; moreSheet = function () { ms(); const b = sheetEl && sheetEl.querySelector('.body'); if (!b) return; const grids = $$('.tgrid', b), text = grids[1], file = grids[grids.length - 1];
  if (text) text.prepend(optRow('ask', 'Ask this file', 'Answers, with the page they are on', () => { ASK.keep = false; askSheet(); })); if (file) file.append(optRow('cmp', 'Compare with a file', 'See what is different in another version', compareFlow)); }; }
window.BOOT.then(() => { const rb = $('.readbar'); if (rb) { const b = h('button', { 'data-a': 'ask', 'aria-label': 'Ask this file', html: ic('ask') + '<span>Ask</span>', onclick: () => askSheet() }); rb.querySelector('[data-a=view]').replaceWith(b); } });
{ const rl = renderLibrary; renderLibrary = async function () { const r = await rl(); const T = $('#tab-files'), inp = T && T.querySelector('#libQ'); if (!inp || T.querySelector('#libAsk')) return r; const row = inp.closest('.srow');
  if (row) row.after(h('button', { class: 'opt', id: 'libAsk', onclick: () => { ASK.scope = null; askSheet(); } }, h('span', { class: 'oi', html: ic('ask') }), h('span', { class: 'grow' }, h('b', {}, 'Ask your files'), h('small', {}, 'Search inside every file and get the page it is on')))); return r; }; }
