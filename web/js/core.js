'use strict';
/* core: helpers, storage, dialogs, sheets, loader, toasts, fonts. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ICONS = {
  back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  sign: '<path d="M3 17c3-8 5-10 6-8s-2 8 0 8 3-5 5-5 1 4 3 4 3-2 4-3M3 21h18"/>',
  pages: '<rect x="8" y="3" width="12" height="15" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h9"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
  mark: '<path d="M4 20h6M14 4l6 6-9 9H6v-5z"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
  undo: '<path d="M8 7L4 11l4 4M4 11h10a5 5 0 0 1 0 10h-3"/>', redo: '<path d="M16 7l4 4-4 4M20 11H10a5 5 0 0 0 0 10h3"/>',
  merge: '<path d="M6 3v6a6 6 0 0 0 6 6v6M18 3v6a6 6 0 0 1-6 6"/>',
  split: '<path d="M12 3v6M12 9a6 6 0 0 0-6 6v6M12 9a6 6 0 0 1 6 6v6"/>',
  convert: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  compress: '<path d="M12 3v7M9 7l3 3 3-3M12 21v-7M9 17l3-3 3 3M4 12h16"/>',
  cut: '<path d="M4 4h4v4H4zM16 16h4v4h-4zM8 6h8a2 2 0 0 1 2 2v8M16 18H8a2 2 0 0 1-2-2V8"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pen: '<path d="M4 20c2-1 3-1 4-2L19 7a2.1 2.1 0 0 0-3-3L5 15c-1 1-1 2-1 5z"/>',
  hl: '<path d="M9 14l7-9 4 3-7 9zM9 14l-2 5 6-2M4 21h8"/>',
  white: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 12h10"/>',
  redact: '<rect x="3" y="7" width="18" height="10" rx="2" fill="currentColor"/>',
  edit: '<path d="M4 6h10M4 12h6M4 18h5M14 19l1-4 6-6 3 3-6 6z"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  rotate: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"/>',
  pin: '<path d="M12 17v4M8 3h8l-1 6 3 4H6l3-4z"/>',
  water: '<path d="M4 18L14 4M10 20L20 6"/><rect x="3" y="3" width="18" height="18" rx="3"/>',
  num: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M10 17h4"/>',
  find: '<circle cx="10" cy="10" r="5"/><path d="M19 19l-5-5M8 10h4"/>',
  speak: '<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/>',
  word: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 9l1.5 6L12 10l2.5 5L16 9"/>',
  jpg: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M4 17l5-5 4 4 3-3 4 4"/>',
  file: '<path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5"/>',
  blank: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 9v6M9 12h6"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>', date: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 9h10M7 12h10M7 15h6"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="1.5"/>', oval: '<ellipse cx="12" cy="12" rx="8" ry="6"/>',
  line: '<path d="M5 19L19 5"/>', arrow: '<path d="M5 19L19 5M10 5h9v9"/>',
  under: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>', strike: '<path d="M4 12h16M8 7a4 3 0 0 1 8 0M16 17a4 3 0 0 1-8 0"/>',
  note: '<path d="M5 4h14v11l-5 5H5zM14 20v-5h5"/>', stamp: '<path d="M9 3h6v5l3 4v3H6v-3l3-4zM5 20h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', next: '<path d="M9 5l7 7-7 7"/>',
  width: '<path d="M4 7h16" stroke-width="1.2"/><path d="M4 12h16" stroke-width="2.4"/><path d="M4 18h16" stroke-width="4"/>',
  wand: '<path d="M5 19L16 8M14 6l4 4M18 3v3M21 6h-3M7 4v2M6 5h2M19 14v2M18 15h2"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const hydrate = (root = document) => $$('i[data-ic]', root).forEach(i => { i.outerHTML = ic(i.dataset.ic); });

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) sk.startsWith('--') ? e.style.setProperty(sk, sv) : (e.style[sk] = sv); }
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}

/* ---------- storage (IndexedDB with an in-memory fallback) ---------- */
const DB = {
  db: null, mem: { meta: new Map(), data: new Map(), kv: new Map() },
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('sahifa', 1);
        r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('meta', { keyPath: 'id' }); d.createObjectStore('data', { keyPath: 'id' }); d.createObjectStore('kv'); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
      });
    } catch (e) { this.db = null; }
  },
  run(store, mode, fn) {
    return new Promise((res, rej) => {
      const tx = this.db.transaction(store, mode); const rq = fn(tx.objectStore(store));
      tx.oncomplete = () => res(rq && rq.result); tx.onerror = tx.onabort = () => rej(tx.error);
    });
  },
  async get(store, key) { if (!this.db) return this.mem[store].get(key); try { return await this.run(store, 'readonly', s => s.get(key)); } catch (e) { return this.mem[store].get(key); } },
  async put(store, val, key) {
    this.mem[store].set(key ?? val.id, val);
    if (!this.db) return; try { await this.run(store, 'readwrite', s => key === undefined ? s.put(val) : s.put(val, key)); this.mem[store].delete(key ?? val.id); } catch (e) { /* kept in memory */ }
  },
  async del(store, key) { this.mem[store].delete(key); if (!this.db) return; try { await this.run(store, 'readwrite', s => s.delete(key)); } catch (e) {} },
  async all(store) { const m = [...this.mem[store].values()]; if (!this.db) return m; try { const a = await this.run(store, 'readonly', s => s.getAll()); const ids = new Set(a.map(x => x.id)); return a.concat(m.filter(x => !ids.has(x.id))); } catch (e) { return m; } },
};

const SET = { theme: 'auto', text: 1, motion: false, handles: false, pins: [], night: false };
async function saveSettings() { await DB.put('kv', { ...SET }, 'settings'); }
function applySettings() {
  const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const t = SET.theme === 'auto' ? (sysDark ? 'studio' : 'paper') : SET.theme;
  document.documentElement.dataset.theme = t;
  document.documentElement.style.setProperty('--fs', (16 * SET.text) + 'px');
  document.body.classList.toggle('nomotion', !!SET.motion);
  document.body.classList.toggle('bighandles', !!SET.handles);
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  $('meta[name=theme-color]').content = bg;
}
const calm = () => SET.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- text decode animation ---------- */
/* Letters settle one by one inside fixed-width slots, so nothing around them moves. */
function decode(el, text, ms = 520) {
  el.textContent = text; if (calm() || !text || text.length > 40) return;
  el.setAttribute('aria-label', text); el.textContent = '';
  const spans = [...text].map(ch => { const s = document.createElement('span'); s.textContent = ch; s.style.cssText = 'display:inline-block;white-space:pre;text-align:center'; el.append(s); return s; });
  const ws = spans.map(s => s.getBoundingClientRect().width); spans.forEach((s, i) => { s.style.width = ws[i] + 'px'; s.style.overflow = 'hidden'; s.style.verticalAlign = 'bottom'; s.style.opacity = '0'; });
  const lo = 'aceomnrsuvxz', up = 'ABDEHKMNPRSUXZ', nu = '0123456789', t0 = performance.now(), step = ms / (spans.length + 4); let live = true;
  (function tick(now) {
    if (!el.isConnected || spans[0].parentNode !== el) return;
    let done = true;
    spans.forEach((s, i) => { const t = (now - t0) - i * step, ch = text[i];
      if (t < 0) { done = false; return; }
      if (t > step * 4 || /\s/.test(ch)) { if (s.textContent !== ch || s.style.opacity !== '1') { s.textContent = ch; s.style.opacity = '1'; } return; }
      done = false; const pool = /[0-9]/.test(ch) ? nu : /[A-Z]/.test(ch) ? up : /[a-z]/.test(ch) ? lo : ch;
      if (((now / 55) | 0) !== s._f) { s._f = (now / 55) | 0; s.textContent = pool[(Math.random() * pool.length) | 0]; } s.style.opacity = '.4'; });
    if (!done) requestAnimationFrame(tick); else { el.textContent = text; el.removeAttribute('aria-label'); }
  })(t0);
}
/* Words rise into place one after another. */
function reveal(el, text) {
  el.textContent = text; if (calm()) return; el.setAttribute('aria-label', text); el.textContent = '';
  text.split(' ').forEach((w, i, a) => { const o = document.createElement('span'); o.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:bottom;padding-bottom:.08em';
    const n = document.createElement('span'); n.textContent = w; n.className = 'wrise'; n.style.animationDelay = (i * 70) + 'ms'; o.append(n); el.append(o); if (i < a.length - 1) el.append(' '); });
}

/* ---------- toast with drawn check mark ---------- */
function toast(msg, o = {}) {
  const t = h('div', { class: 'toast', role: 'status' });
  if (o.check) t.insertAdjacentHTML('beforeend', '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.4 3.4L17 9"/></svg>');
  t.append(h('span', {}, msg));
  let done = false; const close = () => { if (done) return; done = true; t.classList.add('out'); setTimeout(() => t.remove(), 260); };
  if (o.action) t.append(h('button', { onclick: () => { close(); o.action(); } }, o.label || 'Undo'));
  $('#toasts').append(t); setTimeout(close, o.ms || (o.action ? 6000 : 2600));
  return close;
}

/* ---------- confirm / prompt dialog ---------- */
let dlgResolve = null, dlgFocus = null;
function dialog({ title, body = '', ok = 'OK', cancel = 'Cancel', danger = false, input = null }) {
  return new Promise(res => {
    dlgFocus = document.activeElement;
    $('#dlgT').textContent = title; $('#dlgP').textContent = body;
    const x = $('#dlgX'); x.innerHTML = '';
    let inp = null;
    if (input != null) { inp = h('input', { type: 'text', value: input, 'aria-label': title }); x.append(inp); }
    const yes = $('#dlgYes'); yes.textContent = ok; yes.className = 'btn ' + (danger ? 'danger' : 'pri');
    $('#dlgNo').textContent = cancel; $('#dlgNo').hidden = cancel === null;
    $('#dlg').classList.add('on');
    setTimeout(() => (inp || (danger ? $('#dlgNo') : yes)).focus(), 60);
    if (inp) { inp.select(); inp.onkeydown = e => { if (e.key === 'Enter') finish(true); }; }
    dlgResolve = finish;
    function finish(v) { $('#dlg').classList.remove('on'); dlgResolve = null; if (dlgFocus && dlgFocus.focus) dlgFocus.focus(); res(input != null ? (v ? inp.value.trim() : null) : v); }
  });
}
const confirmDel = (title, body, ok = 'Delete') => dialog({ title, body, ok, danger: true });

/* ---------- bottom sheets ---------- */
let sheetEl = null, sheetOnClose = null;
function openSheet(title, body, o = {}) {
  closeSheet(true);
  const s = h('div', { class: 'sheet' + (o.full ? ' full' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'grab' }),
    h('header', {}, h('h2', {}, title), o.head, h('button', { class: 'ibtn', 'aria-label': 'Close', html: ic('close'), onclick: () => closeSheet() })),
    h('div', { class: 'body' }, body), o.foot);
  if (o.full) s.querySelector('.body').style.flex = '1';
  $('#sheets').append(s); sheetEl = s; sheetOnClose = o.onClose || null;
  $('#scrim').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('on')));
  setTimeout(() => { const f = s.querySelector('[autofocus]') || s.querySelector('header .ibtn'); if (f) f.focus({ preventScroll: true }); }, 80);
  return s;
}
function closeSheet(instant) {
  if (!sheetEl) return; const s = sheetEl, cb = sheetOnClose; sheetEl = null; sheetOnClose = null;
  s.classList.remove('on'); $('#scrim').classList.remove('on');
  setTimeout(() => s.remove(), instant ? 0 : 420); if (cb) cb();
}

/* ---------- loader: only appears when work is slow ---------- */
let busyDepth = 0;
async function busy(label, fn) {
  const L = $('#loader'); let shown = false, shownAt = 0;
  const step = (sub, frac) => { $('#ldS').textContent = sub || ''; if (frac != null) $('#ldP').style.width = Math.round(clamp(frac, 0, 1) * 100) + '%'; };
  $('#ldT').textContent = label; step('', 0); busyDepth++;
  const timer = setTimeout(() => { shown = true; shownAt = performance.now(); L.classList.add('on'); }, 350);
  try { return await fn(step); }
  finally {
    clearTimeout(timer); busyDepth--;
    if (shown) { const left = 500 - (performance.now() - shownAt); if (left > 0) await sleep(left); }
    if (!busyDepth) L.classList.remove('on');
  }
}

/* ---------- file picking and saving ---------- */
function pickFiles(accept, multiple = false) {
  return new Promise(res => {
    const p = $('#picker'); p.value = ''; p.accept = accept; p.multiple = multiple;
    let settled = false; const fin = v => { if (settled) return; settled = true; p.onchange = null; res(v); };
    p.onchange = () => fin([...p.files]);
    p.addEventListener('cancel', () => fin([]), { once: true });
    if (window.__testFiles) { const f = window.__testFiles; window.__testFiles = null; return fin(f); }
    p.click();
  });
}
let dlApi;
async function saveFile(filename, data) {
  const blob = data instanceof Blob ? data : new Blob([data]);
  if (window.__saved) { window.__saved.push({ filename, blob }); toast('Saved ' + filename, { check: true }); return true; }
  if (dlApi === undefined && window.claude && claude.use) {
    dlApi = await Promise.race([claude.use('downloads').catch(() => null), sleep(4000).then(() => null)]);
  }
  if (dlApi) {
    try { await dlApi.save({ filename, data: blob }); toast('Saved ' + filename, { check: true }); return true; }
    catch (e) {
      if (e && e.code === 'declined') { toast('Save cancelled'); return false; }
      if (e && e.code === 'host_unavailable') { await dialog({ title: 'Saving is not available here', body: 'This app view cannot save files. Open this app in a browser to save.', cancel: null }); return false; }
      if (e && e.code === 'rate_limited') { toast('Another save is still open. Try again in a moment.'); return false; }
    }
  }
  try {
    const a = h('a', { href: URL.createObjectURL(blob), download: filename }); document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    toast('Saved ' + filename, { check: true }); return true;
  } catch (e) { toast('Could not save the file here'); return false; }
}

/* ---------- lazy libraries ---------- */
const libs = {};
function loadLib(file, grab) {
  return libs[file] || (libs[file] = new Promise((res, rej) => {
    const s = h('script', { src: 'lib/' + file }); s.onload = () => res(grab ? grab() : true); s.onerror = () => { delete libs[file]; rej(new Error('Could not load ' + file)); };
    document.head.append(s);
  }));
}
const libZip = () => loadLib('jszip.min.js', () => window.JSZip);
const libH2C = () => loadLib('html2canvas.min.js', () => window.html2canvas);
const libDocxView = async () => { await libZip(); return loadLib('docx-preview.min.js', () => { const d = window.docx; return d; }); };
const libDocxWrite = async () => { await libDocxView(); return loadLib('docx.iife.js', () => window.docx); };
const libPptx = () => loadLib('pptx-preview.umd.js', () => window.pptxPreview);

/* ---------- fonts (same files drive the screen and the exported PDF) ---------- */
const FONTS = [
  ['schibsted-grotesk', 'Schibsted Grotesk', 1, 'Sans'], ['dm-sans', 'DM Sans', 1, 'Sans'], ['manrope', 'Manrope', 1, 'Sans'], ['outfit', 'Outfit', 1, 'Sans'], ['sora', 'Sora', 1, 'Sans'],
  ['plus-jakarta-sans', 'Plus Jakarta Sans', 1, 'Sans'], ['montserrat', 'Montserrat', 1, 'Sans'], ['space-grotesk', 'Space Grotesk', 1, 'Sans'], ['bricolage-grotesque', 'Bricolage Grotesque', 1, 'Sans'], ['inter', 'Inter', 1, 'Sans'], ['poppins', 'Poppins', 1, 'Sans'], ['lato', 'Lato', 1, 'Sans'], ['roboto', 'Roboto', 1, 'Sans'], ['open-sans', 'Open Sans', 1, 'Sans'], ['nunito', 'Nunito', 1, 'Sans'], ['raleway', 'Raleway', 1, 'Sans'], ['work-sans', 'Work Sans', 1, 'Sans'], ['quicksand', 'Quicksand', 1, 'Sans'], 
  ['fraunces', 'Fraunces', 1, 'Serif'], ['playfair-display', 'Playfair Display', 1, 'Serif'], ['libre-baskerville', 'Libre Baskerville', 1, 'Serif'], ['eb-garamond', 'EB Garamond', 1, 'Serif'],
  ['cormorant-garamond', 'Cormorant Garamond', 1, 'Serif'], ['merriweather', 'Merriweather', 1, 'Serif'], ['roboto-slab', 'Roboto Slab', 1, 'Serif'], ['dm-serif-display', 'DM Serif Display', 0, 'Serif'], ['instrument-serif', 'Instrument Serif', 0, 'Serif'], ['lora', 'Lora', 1, 'Serif'],
  ['oswald', 'Oswald', 1, 'Display'], ['bebas-neue', 'Bebas Neue', 0, 'Display'], ['anton', 'Anton', 0, 'Display'], ['archivo-black', 'Archivo Black', 0, 'Display'],
  ['caveat', 'Caveat', 1, 'Handwriting'], ['dancing-script', 'Dancing Script', 1, 'Handwriting'], ['great-vibes', 'Great Vibes', 0, 'Handwriting'], ['satisfy', 'Satisfy', 0, 'Handwriting'], ['pacifico', 'Pacifico', 0, 'Handwriting'], ['permanent-marker', 'Permanent Marker', 0, 'Handwriting'], ['sacramento', 'Sacramento', 0, 'Handwriting'], ['kalam', 'Kalam', 1, 'Handwriting'],
  ['jetbrains-mono', 'JetBrains Mono', 1, 'Typewriter'], ['courier-prime', 'Courier Prime', 1, 'Typewriter'], 
  ['amiri', 'Amiri', 1, 'Arabic', 1], ['noto-naskh-arabic', 'Noto Naskh Arabic', 1, 'Arabic', 1], ['cairo', 'Cairo', 1, 'Arabic', 1], ['tajawal', 'Tajawal', 1, 'Arabic', 1], ['almarai', 'Almarai', 1, 'Arabic', 1],
  ['tinos', 'Tinos · like Times New Roman', 1, 'Official'], ['arimo', 'Arimo · like Arial', 1, 'Official'], ['carlito', 'Carlito · like Calibri', 1, 'Official'], ['caladea', 'Caladea · like Cambria', 1, 'Official'], ['gelasio', 'Gelasio · like Georgia', 1, 'Official'], ['cousine', 'Cousine · like Courier New', 1, 'Official'],
  ['public-sans', 'Public Sans', 1, 'Official'], ['source-sans-3', 'Source Sans 3', 1, 'Official'], ['source-serif-4', 'Source Serif 4', 1, 'Official'], ['ibm-plex-sans', 'IBM Plex Sans', 1, 'Official'], ['ibm-plex-serif', 'IBM Plex Serif', 1, 'Official'], ['noto-sans', 'Noto Sans', 1, 'Official'], ['noto-serif', 'Noto Serif', 1, 'Official'],
  ['libre-franklin', 'Libre Franklin', 1, 'Sans'], ['rubik', 'Rubik', 1, 'Sans', 1], ['barlow', 'Barlow', 1, 'Sans'], ['karla', 'Karla', 1, 'Sans'], ['ubuntu', 'Ubuntu', 1, 'Sans'], ['pt-sans', 'PT Sans', 1, 'Sans'], ['figtree', 'Figtree', 1, 'Sans'], ['josefin-sans', 'Josefin Sans', 1, 'Sans'],
  ['pt-serif', 'PT Serif', 1, 'Serif'], ['crimson-pro', 'Crimson Pro', 1, 'Serif'], ['spectral', 'Spectral', 1, 'Serif'], ['bodoni-moda', 'Bodoni Moda', 1, 'Serif'], ['libre-caslon-text', 'Libre Caslon Text', 1, 'Serif'], ['old-standard-tt', 'Old Standard TT', 1, 'Serif'], ['zilla-slab', 'Zilla Slab', 1, 'Serif'], ['cinzel', 'Cinzel', 1, 'Serif'],
  ['abril-fatface', 'Abril Fatface', 0, 'Display'], ['alfa-slab-one', 'Alfa Slab One', 0, 'Display'],
  ['shadows-into-light', 'Shadows Into Light', 0, 'Handwriting'], ['indie-flower', 'Indie Flower', 0, 'Handwriting'], ['patrick-hand', 'Patrick Hand', 0, 'Handwriting'], ['homemade-apple', 'Homemade Apple', 0, 'Handwriting'], ['gloria-hallelujah', 'Gloria Hallelujah', 0, 'Handwriting'], ['reenie-beanie', 'Reenie Beanie', 0, 'Handwriting'], ['nothing-you-could-do', 'Nothing You Could Do', 0, 'Handwriting'], ['cedarville-cursive', 'Cedarville Cursive', 0, 'Handwriting'], ['la-belle-aurore', 'La Belle Aurore', 0, 'Handwriting'], ['covered-by-your-grace', 'Covered By Your Grace', 0, 'Handwriting'],
  ['ibm-plex-mono', 'IBM Plex Mono', 1, 'Typewriter'], ['special-elite', 'Special Elite', 0, 'Typewriter'],
  ['scheherazade-new', 'Scheherazade New', 1, 'Arabic', 1], ['lateef', 'Lateef', 1, 'Arabic', 1], ['markazi-text', 'Markazi Text', 1, 'Arabic', 1], ['harmattan', 'Harmattan', 1, 'Arabic', 1], ['ibm-plex-sans-arabic', 'IBM Plex Sans Arabic', 1, 'Arabic', 1], ['noto-sans-arabic', 'Noto Sans Arabic', 1, 'Arabic', 1], ['noto-kufi-arabic', 'Noto Kufi Arabic', 1, 'Arabic', 1], ['readex-pro', 'Readex Pro', 1, 'Arabic', 1], ['el-messiri', 'El Messiri', 1, 'Arabic', 1], ['changa', 'Changa', 1, 'Arabic', 1], ['mada', 'Mada', 1, 'Arabic', 1], ['reem-kufi', 'Reem Kufi', 1, 'Arabic', 1], ['aref-ruqaa', 'Aref Ruqaa', 1, 'Arabic', 1], ['rakkas', 'Rakkas', 0, 'Arabic', 1], ['katibeh', 'Katibeh', 0, 'Arabic', 1], ['lalezar', 'Lalezar', 0, 'Arabic', 1], ['noto-nastaliq-urdu', 'Noto Nastaliq Urdu', 1, 'Arabic', 1],
].map(([id, name, bold, group, ar]) => ({ id, name, bold: !!bold, group, ar: !!ar }));
const DARK_THEMES = ['studio', 'harbor', 'contrast', 'graphite', 'midnight', 'forest', 'plum'];
const fontById = id => FONTS.find(f => f.id === id) || FONTS[0];
function installFonts() {
  let css = '';
  for (const f of FONTS) for (const w of f.bold ? [400, 700] : [400]) {
    css += `@font-face{font-family:'${f.name}';font-weight:${w};font-display:swap;src:url(fonts/${f.id}-latin-${w}-normal.ttf) format('truetype')}`;
    if (f.ar) css += `@font-face{font-family:'${f.name}';font-weight:${w};font-display:swap;src:url(fonts/${f.id}-arabic-${w}-normal.ttf) format('truetype');unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF}`;
  }
  document.head.append(h('style', {}, css));
}
const fontBytes = {};
async function getFontBytes(id, bold) {
  const key = `${id}-latin-${bold && fontById(id).bold ? 700 : 400}-normal.ttf`;
  if (!fontBytes[key]) fontBytes[key] = fetch('fonts/' + key).then(r => { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); });
  return fontBytes[key];
}
const cssFont = a => `${a.bold && fontById(a.font).bold ? 700 : 400} ${a.size}px '${fontById(a.font).name}'`;
const isComplex = s => /[^\u0000-\u024F\u2010-\u2027\u20AC]/.test(s);
const isRTL = s => /[\u0590-\u08FF\uFB1D-\uFEFC]/.test(s);

const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'Just now'; if (m < 60) return m + ' min ago'; const hr = Math.round(m / 60);
  if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago'); const d = Math.round(hr / 24);
  return d === 1 ? 'Yesterday' : d + ' days ago';
}
const baseName = n => n.replace(/\.[a-z0-9]+$/i, '');
const safeName = n => (n.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'Document');
const dataURLBytes = u => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const canvasBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That image could not be read')); i.src = src; }); }
const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); });

window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (dlgResolve) dlgResolve(false); else if (sheetEl) closeSheet();
});
