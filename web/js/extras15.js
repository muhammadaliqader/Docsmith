'use strict';
/* extras 15: the Assistant works as a chat even with no files (opens tools, makes documents and slides),
   files it makes are labelled and kept in Files, folders and tags survive edits, chats can be cleared. */
document.body.append(h('style', {}, `
.askhello{display:flex;flex-direction:column;gap:10px;padding:6px 0 2px;animation:fadeup calc(var(--k)*.300s) var(--out)}
.askhello h3{font-size:1.350rem;letter-spacing:-.010em;line-height:1.200}
.askhello p{color:var(--mute);font-size:.860rem;line-height:1.450}
.askhello .eg{display:flex;flex-direction:column;gap:8px}
.askhello .eg button{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 14px;border-radius:16px;background:var(--bg);text-align:left;font-weight:600;font-size:.880rem;transition:transform calc(var(--k)*.150s) var(--ease)}
.askhello .eg button:active{transform:scale(.980)}
.askhello .eg small{display:block;font-weight:400;color:var(--mute);font-size:.760rem}
.qa .acts2{display:flex;gap:8px;flex-wrap:wrap}
.qa .acts2 button{min-height:42px;padding:0 14px;border-radius:14px;background:var(--sf);font-weight:700;font-size:.820rem;display:inline-flex;align-items:center;gap:8px}
.qa .acts2 button svg{width:18px;height:18px}
.madetag{display:inline-flex;align-items:center;gap:4px;font-size:.640rem;font-weight:800;letter-spacing:.050em;text-transform:uppercase;color:var(--acc);margin-left:6px;vertical-align:middle}
.madetag svg{width:12px;height:12px}
`));

/* ---------- folders, tags and the "made by Assistant" label survive every save ---------- */
{ const pp = persist; persist = async function () { const d = ED.doc; let old = null; if (d) { try { old = await DB.get('meta', d.id); } catch (e) {} } await pp(); if (!d) return;
  try { const m = await DB.get('meta', d.id); if (!m) return; let ch = false; for (const k of ['folder', 'tags', 'made']) if (old && old[k] != null && m[k] == null) { m[k] = old[k]; ch = true; }
    if (d._made && !m.made) { m.made = d._made; m.tags = [...new Set([...(m.tags || []), 'assistant'])]; ch = true; } if (ch) await DB.put('meta', m); } catch (e) {} }; }
{ const df = docFromOutline; docFromOutline = async function (O, kind) { const doc = await df(O, kind); doc._made = kind === 'slides' ? 'slides' : 'document'; return doc; }; }
{ const rl = renderLibrary; renderLibrary = async function (...a) { const r = await rl(...a); try { const made = new Map((await DB.all('meta')).filter(m => m.made).map(m => [m.name, m.made]));
    $$('#tab-files .row .open').forEach(b => { const nm = (b.getAttribute('aria-label') || '').replace(/^Open /, ''), t = b.querySelector('b'); if (t && made.has(nm) && !t.querySelector('.madetag')) t.append(h('span', { class: 'madetag', html: ic('spark') + 'Assistant' })); }); } catch (e) {} return r; }; }

/* ---------- making something about a topic when the phone has no AI: a laid-out draft to fill in ---------- */
{ const md = makeDoc; makeDoc = async function (request, kind, topic) {
  if (!topic || (window.DocsmithAI && await DocsmithAI.ready().catch(() => false))) return md(request, kind, topic);
  const title = topic.replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase()).slice(0, 80), O = { title, sub: new Date().toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }), ai: false,
    sections: [{ h: 'Overview', bullets: ['What this is about, in one or two sentences.', 'Who it is for and why it matters.'] }, { h: 'Key points', bullets: ['First point', 'Second point', 'Third point'] }, { h: 'Details', bullets: ['Facts, figures or examples that support the key points.'] }, { h: 'Next steps', bullets: ['What should happen next, and who does it.'] }] };
  let doc; try { doc = await busy(kind === 'slides' ? 'Laying out your slides' : 'Laying out your document', () => docFromOutline(O, kind)); } catch (e) { return toast('That could not be made'); }
  madeCard(request, `${kind === 'slides' ? 'Slides' : 'Document'} laid out: “${O.title}”`, `${doc.pages.length} ${doc.pages.length === 1 ? 'page' : 'pages'} · headings and placeholder lines for you to replace · saved in Files`, doc.id);
  closeSheet(); if (ED.doc) await closeEditor(); await openEditor(doc); await persist();
  toast('Laid out and ready. Tap any line to replace it with your own words.', { check: true, ms: 7000 }); }; }

/* ---------- chat that works with or without files ---------- */
const liveFiles = async () => (await DB.all('meta')).filter(m => !m.deleted).length + (ED.doc ? 1 : 0);
function chatCard(q, kids) { const c = h('div', { class: 'qa' }, h('div', { class: 'q' }, q), h('div', { class: 'a' }, ...kids)), thread = sheetEl && sheetEl.querySelector('.body > .list'); ASK.thread.push(c); if (thread) { thread.append(c); setTimeout(() => nudgeInto(c, thread.closest('.body')), 60); } saveChat(); return c; }
const VERBS = /\b(open|merge|join|combine|split|compress|shrink|scan|sign|convert|rotate|protect|lock|unlock|crop|resize|watermark|number|stamp|highlight|annotate|fill|translate|compare|organi[sz]e|extract|template|templates|qr|new|blank|create|add|edit|draw|write|photo|photos|picture|pictures|password)\b/i;
function toolIntent(q) { const words = (q.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !['the', 'and', 'for', 'with', 'you', 'can', 'please', 'want', 'need', 'make', 'file', 'files', 'pdf', 'pdfs', 'document', 'this', 'that', 'into', 'from', 'some', 'how'].includes(w)); if (!words.length) return [];
  return TOOLS.map(t => { const name = t.name.toLowerCase(), hay = (name + ' ' + t.sub).toLowerCase(); let sc = 0; for (const w of words) { const stem = w.replace(/(ing|s)$/, ''); if (name.includes(stem)) sc += 3; else if (hay.includes(stem)) sc += 1; } return { t, sc }; }).filter(x => x.sc >= 3).sort((a, b) => b.sc - a.sc).slice(0, 3).map(x => x.t); }
function toolButtons(tools) { return h('div', { class: 'acts2' }, ...tools.map(t => h('button', { 'data-tool': t.id, onclick: () => { closeSheet(); t.run(); }, html: ic(t.ic) + `<span>${t.name}</span>` }))); }
function reviveTools(card) { card.querySelectorAll('.acts2 button[data-tool]').forEach(b => { const t = TOOLS.find(x => x.id === b.dataset.tool); if (t) b.onclick = () => { closeSheet(); t.run(); }; }); }
{ const rc = reviveCard; reviveCard = function (html) { const c = rc(html); if (c) reviveTools(c); return c; }; }
async function chatRoute(q) {   /* returns true when it has answered */
  const n = await liveFiles(), tools = VERBS.test(q) ? toolIntent(q) : [];
  if (/^(hi|hello|hey|salam|assalam|help|what can you do)\b/i.test(q.trim())) { chatCard(q, [h('b', {}, 'I can find answers inside your files, make documents and slides, quiz you, and open any tool.'), h('small', {}, 'Try “make slides about our menu”, “merge files”, “scan a document”, or ask a question about a file you have opened.'), toolButtons(['scan', 'templates', 'merge', 'blank'].map(id => TOOLS.find(t => t.id === id)).filter(Boolean))]); return true; }
  if (tools.length && (!n || /^(open|merge|join|combine|split|compress|scan|sign|convert|rotate|protect|lock|crop|resize|new|create|add)\b/i.test(q.trim()))) { chatCard(q, [h('b', {}, tools.length === 1 ? `I can open ${tools[0].name} for you.` : 'These tools do that:'), toolButtons(tools)]); return true; }
  if (!n) { chatCard(q, [h('b', {}, 'There are no files to look in yet.'), h('small', {}, 'Open or scan one and I can answer questions about it. I can also make something new: say “make a PDF about…” or “make slides about…”.'), toolButtons(['edit', 'scan', 'blank', 'templates'].map(id => TOOLS.find(t => t.id === id)).filter(Boolean))]); return true; }
  return false;
}
{ const as = askSheet; askSheet = async function () { await as(); const s = sheetEl; if (!s || !/^(Ask your files|Assistant)$/.test(s.getAttribute('aria-label') || '')) return; const body = s.querySelector('.body'), thread = body.querySelector(':scope > .list'), barEl = body.querySelector('.askbar'), inp = barEl && barEl.querySelector('input'), quick = body.querySelector('.askquick'), scope = body.querySelector('.askscope'); if (!thread || !inp || body.querySelector('.askhello')) return;
  const n = await liveFiles(), note = scope && scope.nextElementSibling && scope.nextElementSibling.tagName === 'SMALL' ? scope.nextElementSibling : null;
  if (!n) { if (scope) scope.hidden = true; if (note) note.hidden = true; if (quick) quick.querySelectorAll('.chip').forEach(c => { if (!/History/.test(c.textContent)) c.hidden = true; }); }
  inp.placeholder = n ? 'Ask, or say “make slides about…”' : 'Say “make a PDF about…” or “scan”';
  const say = t => { inp.value = t; inp.focus(); inp.setSelectionRange(t.length, t.length); };
  const eg = (icn, t, sub, on) => h('button', { onclick: on }, h('span', { class: 'oi', html: ic(icn) }), h('span', {}, t, h('small', {}, sub)));
  const hello = h('div', { class: 'askhello' }, h('h3', {}, n ? 'What do you need from your files?' : 'What shall we make?'), h('p', {}, n ? 'Ask a question, or pick one of these.' : 'You have no files yet. I can make one with you, or open a tool.'),
    h('div', { class: 'eg' }, eg('file', 'Make a PDF about…', 'A laid-out document on any subject', () => say('Make a PDF about ')), eg('ppt', 'Make slides about…', 'A presentation you can save as PowerPoint', () => say('Make slides about ')),
      n ? eg('check', 'Test me on a file', 'Quiz questions with the page each answer is on', () => quizSheet()) : eg('camera', 'Scan a document', 'Photos of pages become a clean PDF', () => { closeSheet(); const t = TOOLS.find(x => x.id === 'scan'); t ? t.run() : $('#btnScan').click(); }),
      eg('template', 'Start from a template', 'Invoices, planners, letters and more', () => { closeSheet(); templateSheet(); })));
  barEl.before(hello); const sync = () => { hello.hidden = thread.children.length > 0; }; sync(); new MutationObserver(sync).observe(thread, { childList: true });
  let busyRoute = false; const route = async e => { const q = inp.value.trim(); if (!q || busyRoute || MAKE_RX.test(q)) return; e.preventDefault(); e.stopPropagation(); busyRoute = true; try { if (await chatRoute(q)) inp.value = ''; else { busyRoute = false; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return; } } finally { busyRoute = false; } };
  barEl.addEventListener('keydown', e => { if (e.key === 'Enter' && e.isTrusted !== false && !e._routed) route(e); }, true); barEl.addEventListener('click', e => { if (e.target.closest('button')) route(e); }, true); }; }

/* ---------- chat history: clear everything ---------- */
{ const hs = historySheet; historySheet = async function () { await hs(); const s = sheetEl; if (!s || s.getAttribute('aria-label') !== 'Chat history' || s.querySelector('#chatClear')) return; const L = (await DB.get('kv', 'chats')) || []; if (!L.length) return;
  s.querySelector('.body').append(h('button', { class: 'btn wide', id: 'chatClear', style: { color: 'var(--danger)' }, html: ic('trash') + '<span>Delete all chats</span>', onclick: async () => { if (!await confirmDel('Delete every chat?', `All ${L.length} saved chats are removed. Files the assistant made stay in Files.`, 'Delete all')) return; await DB.put('kv', [], 'chats'); ASK.thread = []; ASK.cid = null; historySheet(); toast('Chat history cleared', { check: true }); } })); }; }
