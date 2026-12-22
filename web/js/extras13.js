'use strict';
/* extras 13: the Assistant takes the place of Tools in the bottom bar, "Test me" quizzes made from your files, and the update link. */
const REPO_URL = 'https://github.com/muhammadaliqader/docsmith';
document.body.append(h('style', {}, `
.quiz{display:flex;flex-direction:column;gap:12px}
.quiz .prog{height:4px;border-radius:2px;background:var(--sf2);overflow:hidden}
.quiz .prog i{display:block;height:100%;background:var(--acc);border-radius:2px;transition:width calc(var(--k)*.350s) var(--out)}
.quiz .qn{font-size:.720rem;font-weight:800;letter-spacing:.080em;text-transform:uppercase;color:var(--mute)}
.quiz .qt{font-size:1.050rem;line-height:1.450;font-weight:600}
.quiz .opts{display:flex;flex-direction:column;gap:8px}
.quiz .opts button{min-height:54px;border-radius:16px;background:var(--bg);padding:10px 14px;text-align:left;font-weight:600;font-size:.920rem;border:1.500px solid transparent;display:flex;align-items:center;gap:12px;transition:transform calc(var(--k)*.150s) var(--ease),border-color calc(var(--k)*.200s),background calc(var(--k)*.200s)}
.quiz .opts button:active{transform:scale(.980)}
.quiz .opts button i{flex:none;width:26px;height:26px;border-radius:50%;border:1.500px solid var(--line);display:grid;place-items:center;font-style:normal;font-size:.740rem;font-weight:800;color:var(--mute)}
.quiz .opts button.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,var(--bg))}
.quiz .opts button.ok i{background:var(--ok);border-color:var(--ok);color:#fff}
.quiz .opts button.no{border-color:var(--danger);background:color-mix(in srgb,var(--danger) 10%,var(--bg));animation:qshake calc(var(--k)*.300s)}
.quiz .opts button.no i{background:var(--danger);border-color:var(--danger);color:#fff}
.quiz .why{font-size:.820rem;color:var(--mute);line-height:1.450;animation:fadeup calc(var(--k)*.250s) var(--out)}
.quiz .score{font-size:3rem;font-weight:700;text-align:center;letter-spacing:-.030em;font-variant-numeric:tabular-nums}
.quiz .score small{display:block;font-size:.900rem;font-weight:600;color:var(--mute);letter-spacing:0}
@keyframes qshake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
`));

/* ---------- bottom bar: Assistant where Tools was (Tools stay one tap away on Home) ---------- */
window.BOOT.then(() => { const b = $('.nav [data-act=tools]'); if (!b) return; b.dataset.act = 'ask'; b.innerHTML = ic('spark') + 'Assistant'; b.setAttribute('aria-label', 'Assistant');
  b.onclick = () => { ASK.scope = null; ASK.keep = false; askSheet(); }; const all = $('#btnAll'); if (all) all.textContent = 'All tools'; });

/* ---------- Test me: questions made from the words of your own files ---------- */
const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function quizFiles() { if (ED.doc) await persist(); const metas = (await DB.all('meta')).filter(m => !m.deleted), ids = ASK.scope && ASK.scope.size ? ASK.scope : new Set(ED.doc ? [ED.doc.id] : metas.map(m => m.id)), out = [];
  for (const m of metas.filter(x => ids.has(x.id))) { try { out.push({ meta: m, pages: await textsFor(m) }); } catch (e) {} } return out; }
function quizOffline(files, want = 8) {
  const S = [], df = new Map(), seen = new Set();
  for (const f of files) f.pages.forEach((t, k) => { for (let s of t.split(/(?<=[.!?])\s+|\n+/)) { s = s.replace(/\s+/g, ' ').replace(/^\d+[.)]\s+/, '').trim(); const key = s.toLowerCase(); if (s.length < 40 || s.length > 230 || s.split(' ').length < 7 || seen.has(key)) continue; seen.add(key); S.push({ f, k, s });
      for (const w of new Set(key.match(/\p{L}{5,}/gu) || [])) df.set(w, (df.get(w) || 0) + 1); } });
  const Q = [], nums = [], words = [];
  for (const x of shuffled(S)) { let ans = null, kind = 'word';
    const num = x.s.match(/\b\d[\d,]*(?:\.\d+)?(?:\s?%)?\b/g); if (num) { const pick = num.filter(n => n.replace(/\D/g, '').length >= 2 || /%/.test(n)); if (pick.length) { ans = pick[Math.floor(Math.random() * pick.length)]; kind = 'num'; } }
    if (!ans) { const caps = (x.s.slice(1).match(/\b\p{Lu}\p{L}{3,}(?:\s\p{Lu}\p{L}{2,})*\b/gu) || []); if (caps.length) ans = caps.sort((a, b) => b.length - a.length)[0]; }
    if (!ans) { const ws = (x.s.match(/\p{L}{6,}/gu) || []).sort((a, b) => (df.get(a.toLowerCase()) || 0) - (df.get(b.toLowerCase()) || 0) || b.length - a.length); ans = ws[0]; }
    if (!ans) continue; (kind === 'num' ? nums : words).push(ans); Q.push({ ...x, ans, kind }); }
  const out = [];
  for (const q of Q) { if (out.length >= want) break; let pool = [...new Set((q.kind === 'num' ? nums : words).filter(a => a.toLowerCase() !== q.ans.toLowerCase()))];
    if (q.kind === 'num' && pool.length < 3) { const v = parseFloat(q.ans.replace(/,/g, '')), pct = /%/.test(q.ans) ? '%' : '', fmt = n => (Number.isInteger(v) ? Math.round(n).toLocaleString('en-US') : n.toFixed(2)) + pct; pool = [...new Set([...pool, fmt(v * 2), fmt(v / 2), fmt(v * 1.5), fmt(v + 10)])].filter(a => a !== q.ans); }
    if (pool.length < 3) continue; const opts = shuffled([q.ans, ...shuffled(pool).slice(0, 3)]);
    out.push({ q: q.s.replace(q.ans, '_____'), opts, right: opts.indexOf(q.ans), why: q.s, f: q.f, k: q.k }); }
  return out;
}
async function quizAI(files, want = 5) {
  const P = shuffled(passages(files).filter(p => p.text.length > 160)).slice(0, want), out = [];
  for (const p of P) { try { const t = String(await DocsmithAI.write(`Write one multiple-choice question that tests understanding of the text below. Use exactly this format and nothing else:\nQ: <question>\nA) <choice>\nB) <choice>\nC) <choice>\nD) <choice>\nANSWER: <letter>\n\nText: ${p.text.slice(0, 1200)}`, { temp: .4, max: 220 }));
      const q = (t.match(/Q:\s*(.+)/) || [])[1], opts = ['A', 'B', 'C', 'D'].map(L => (t.match(new RegExp('^\\s*' + L + '[).:]\\s*(.+)$', 'm')) || [])[1]), a = (t.match(/ANSWER:\s*\(?([A-D])/i) || [])[1];
      if (q && a && opts.every(Boolean)) out.push({ q: q.trim(), opts: opts.map(o => o.trim()), right: 'ABCD'.indexOf(a.toUpperCase()), why: p.text.slice(0, 220) + (p.text.length > 220 ? '…' : ''), f: p.f, k: p.k, ai: true }); } catch (e) {} }
  return out;
}
async function quizSheet() {
  let files; try { files = await busy('Reading your files', () => quizFiles()); } catch (e) { return toast('The files could not be read'); }
  if (!files.some(f => f.pages.some(p => p.length > 60))) return dialog({ title: 'Nothing to make questions from', body: 'These files have no readable text yet. For scanned pages, open the file, tap More, then Scan text (OCR).', cancel: null });
  let Q = []; const smart = window.DocsmithAI && await DocsmithAI.ready().catch(() => false);
  if (smart) { try { Q = await busy('Writing questions on this device', () => quizAI(files)); } catch (e) { Q = []; } }
  if (Q.length < 3) Q = quizOffline(files);
  if (Q.length < 2) return dialog({ title: 'Not enough to test you on', body: 'There are too few full sentences in these files to make questions from.', cancel: null });
  let n = 0, score = 0; const box = h('div', { class: 'quiz' });
  const end = () => { const pct = Math.round(score / Q.length * 100); box.replaceChildren(h('div', { class: 'score' }, `${score} / ${Q.length}`, h('small', {}, pct >= 80 ? 'Well done' : pct >= 50 ? 'Good start. Another round will help.' : 'Read it once more, then try again.')),
    h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'btn', style: { flex: 1 }, onclick: () => closeSheet() }, 'Finish'), h('button', { class: 'btn pri', style: { flex: 1.400 }, onclick: () => quizSheet() }, 'New questions'))); };
  const show = () => { const x = Q[n]; let done = false; const why = h('div'), next = h('button', { class: 'btn pri wide', hidden: true, onclick: () => { n++; n < Q.length ? show() : end(); } }, n === Q.length - 1 ? 'See my score' : 'Next question');
    const opts = h('div', { class: 'opts', role: 'group', 'aria-label': 'Answers' }, ...x.opts.map((o, k) => h('button', { onclick: e => { if (done) return; done = true; const ok = k === x.right; if (ok) score++; e.currentTarget.classList.add(ok ? 'ok' : 'no'); opts.children[x.right].classList.add('ok'); if (navigator.vibrate) { try { navigator.vibrate(ok ? 10 : [20, 40, 20]); } catch (er) {} }
        why.replaceChildren(h('div', { class: 'why' }, h('b', { style: { color: ok ? 'var(--ok)' : 'var(--danger)' } }, ok ? 'Correct. ' : 'Not quite. '), x.why), h('button', { class: 'cite', style: { marginTop: '8px' }, onclick: () => openAt(x.f.meta.id, x.k) }, h('span', { class: 'pg2' }, 'Page', h('br'), String(x.k + 1)), h('span', {}, h('b', {}, x.f.meta.name), h('small', {}, 'Open the page this comes from')))); next.hidden = false; } }, h('i', {}, 'ABCD'[k]), h('span', {}, o))));
    box.replaceChildren(h('div', { class: 'prog' }, h('i', { style: { width: (n / Q.length * 100) + '%' } })), h('div', { class: 'qn' }, `Question ${n + 1} of ${Q.length}` + (x.ai ? '' : ' · fill the gap')), h('div', { class: 'qt' }, x.q), opts, why, next); const b = box.closest('.body'); if (b) b.scrollTop = 0; };
  openSheet('Test me', [box, h('small', { style: { color: 'var(--mute)' } }, Q[0].ai ? 'Questions written on this device from your files.' : 'Questions are sentences from your files with one part hidden.')], { full: true }); show();
}
TOOLS.push({ id: 'quiz', cat: 'read', ic: 'check', name: 'Test me', sub: 'Quiz questions made from a file', t: '#16794C', run: () => openFlow(() => { ASK.scope = new Set([ED.doc.id]); quizSheet(); }) });
{ const as = askSheet; askSheet = async function () { await as(); const s = sheetEl; if (!s || s.getAttribute('aria-label') !== 'Ask your files') return; const quick = s.querySelector('.askquick'); if (!quick || quick.querySelector('[data-quiz]')) return;
  s.querySelector('header h2').textContent = 'Assistant';
  const b = h('button', { class: 'chip', 'data-quiz': '1', onclick: () => quizSheet(), html: ic('check') + '<span>Test me</span>', style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }); quick.insertBefore(b, quick.children[3] || null); }; }

/* ---------- updates: opens the app's release page ---------- */
{ const rs = renderSettings; renderSettings = function () { rs(); const S = $('#settings'); if (!S || !(window.DocsmithNative && DocsmithNative.openLink)) return; const about = S.querySelector('.about'); if (!about || S.querySelector('#btnUpdate')) return;
  about.after(h('button', { class: 'opt', id: 'btnUpdate', onclick: () => { try { DocsmithNative.openLink(REPO_URL + '/releases/latest'); } catch (e) { toast('The update page could not be opened'); } } }, h('span', { class: 'oi', html: ic('rot') }), h('span', { class: 'grow' }, h('b', {}, 'Check for updates'), h('small', {}, 'Opens the download page. Compare it with your version above.')))); }; }
